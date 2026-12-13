// SINEVERSE — Office hours (008): mentor membuat sesi konsultasi dengan
// kapasitas; siswa memesan / membatalkan. Pendaftaran ditolak bila
// kapasitas sudah penuh.
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import MigrationNotice from '../components/MigrationNotice'
import { useAuth } from '../context/AuthContext'
import { fmtDate, isMissingTableError } from '../lib/guarded'
import { fetchProfileNames, supabase } from '../lib/supabase'
import type { OfficeHour, OfficeHourBooking } from '../lib/types'
import WorkspaceNav from '../components/WorkspaceNav'
import { MENTOR_NAV } from '../lib/workspaceNav'
import { friendlyError } from '../lib/friendlyError'

export default function OfficeHoursPage() {
  const { user, profile } = useAuth()
  const [hours, setHours] = useState<OfficeHour[] | null>(null)
  const [bookings, setBookings] = useState<OfficeHourBooking[]>([])
  const [names, setNames] = useState<Map<string, string>>(new Map())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [starts, setStarts] = useState('')
  const [ends, setEnds] = useState('')
  const [capacity, setCapacity] = useState('')
  // B55: kunci klik ganda "Pesan Slot" per sesi (double-click = 2 kursi).
  const [bookingId, setBookingId] = useState<string | null>(null)
  // B54: pesan validasi form buat office hour (bukan notice umum).
  const [formError, setFormError] = useState<string | null>(null)

  const isMentor = profile?.role === 'mentor' || profile?.role === 'admin'
  const canCreate =
    profile?.role === 'admin' ||
    (profile?.role === 'mentor' &&
      (profile.jenjang_diampu ?? []).some((j) => j === 'sma' || j === 'smk'))

  async function load() {
    try {
      // office_hours dan bookings independen — dimuat paralel.
      // B37: acara mendatang dulu — sesi yang sudah lewat tidak lagi
      // menumpuk di atas; yang akan datang diurutkan paling dekat dulu,
      // sesi lewat diurutkan paling baru dulu di bawahnya.
      const [{ data, error: qErr }, { data: bData }] = await Promise.all([
        supabase.from('office_hours').select('*').order('starts_at', { ascending: true }),
        supabase.from('office_hour_bookings').select('*').eq('status', 'booked'),
      ])
      if (qErr) {
        if (isMissingTableError(qErr)) setHours(null)
        else throw qErr
        return
      }
      const now = Date.now()
      const sorted = ((data ?? []) as OfficeHour[]).sort((a, b) => {
        const aPast = a.starts_at ? new Date(a.starts_at).getTime() < now : false
        const bPast = b.starts_at ? new Date(b.starts_at).getTime() < now : false
        if (aPast !== bPast) return aPast ? 1 : -1
        const cmp = (a.starts_at ?? '').localeCompare(b.starts_at ?? '')
        return aPast ? -cmp : cmp
      })
      setHours(sorted)
      const bRows = (bData ?? []) as OfficeHourBooking[]
      setBookings(bRows)
      // B56: gagal memuat nama peserta tidak boleh meruntuhkan halaman —
      // nama fallback "Siswa" dipakai bila lookup gagal.
      setNames(await fetchProfileNames([...new Set(bRows.map((b) => b.user_id))]).catch(() => new Map()))
    } catch (err) {
      setError(friendlyError(err, 'Gagal memuat jam konsultasi.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (loading) return <div className="page"><p className="muted">Memuat jam konsultasi…</p></div>
  if (error) return <div className="page"><p className="error-box">{error}</p></div>
  if (hours === null) return <div className="page"><h1>Jam Konsultasi</h1><MigrationNotice migration="008" /></div>

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    if (!user || !title.trim() || !starts || !ends) return
    // B54: validasi sama seperti Buat Acara — selesai harus sesudah mulai,
    // kapasitas bila diisi minimal 1 (kosong = tanpa batas).
    if (new Date(ends) <= new Date(starts)) {
      setFormError('Waktu selesai harus sesudah waktu mulai.')
      return
    }
    const cap = capacity ? Number(capacity) : null
    if (cap !== null && (!Number.isInteger(cap) || cap < 1)) {
      setFormError('Kapasitas minimal 1 (kosong = tanpa batas).')
      return
    }
    setFormError(null)
    const { error: insErr } = await supabase.from('office_hours').insert({
      mentor_id: user.id,
      title: title.trim(),
      starts_at: new Date(starts).toISOString(),
      ends_at: new Date(ends).toISOString(),
      capacity: cap,
    })
    if (insErr) setNotice(friendlyError(insErr, 'Gagal membuat jam konsultasi.', { context: true }))
    else {
      setNotice('Jam konsultasi dibuat.')
      setTitle('')
      setStarts('')
      setEnds('')
      setCapacity('')
      await load()
    }
  }

  async function handleBook(oh: OfficeHour) {
    // B55: kunci per sesi + cek sudah-terdaftar sebelum insert — klik
    // ganda tidak lagi memesan dua kursi untuk satu orang.
    if (!user || bookingId) return
    if (bookings.some((b) => b.office_hour_id === oh.id && b.user_id === user.id)) {
      setNotice('Kamu sudah terdaftar di jam konsultasi ini.')
      return
    }
    const booked = bookings.filter((b) => b.office_hour_id === oh.id).length
    if (oh.capacity !== null && booked >= oh.capacity) {
      setNotice('Pendaftaran ditolak: kapasitas jam konsultasi ini sudah penuh.')
      return
    }
    setBookingId(oh.id)
    try {
      const { error: insErr } = await supabase.from('office_hour_bookings').insert({
        office_hour_id: oh.id,
        user_id: user.id,
        status: 'booked',
      })
      if (insErr) setNotice(friendlyError(insErr, 'Gagal memesan jam konsultasi.', { context: true }))
      else {
        setNotice('Kamu terdaftar di jam konsultasi ini.')
        await load()
      }
    } finally {
      setBookingId(null)
    }
  }

  async function handleCancel(oh: OfficeHour) {
    if (!user) return
    const { error: updErr } = await supabase
      .from('office_hour_bookings')
      .update({ status: 'cancelled' })
      .eq('office_hour_id', oh.id)
      .eq('user_id', user.id)
      .eq('status', 'booked')
    if (updErr) setNotice(friendlyError(updErr, 'Gagal membatalkan pemesanan jam konsultasi.', { context: true }))
    else {
      setNotice('Pemesanan dibatalkan.')
      await load()
    }
  }

  return (
    <div className="page">
      <h1>Jam Konsultasi</h1>
      {isMentor && <WorkspaceNav entries={MENTOR_NAV} />}
      {notice && <p className="notice-box">{notice}</p>}
      {hours.length === 0 ? (
        <p className="empty">Belum ada jam konsultasi yang dijadwalkan. Jadwal baru akan tampil di sini.</p>
      ) : (
        <ul className="discussion-list">
          {hours.map((oh) => {
            const booked = bookings.filter((b) => b.office_hour_id === oh.id)
            const mine = booked.some((b) => b.user_id === user?.id)
            const full = oh.capacity !== null && booked.length >= oh.capacity
            return (
              <li key={oh.id} className="discussion-item">
                <h3>{oh.title}</h3>
                <p className="muted">
                  {fmtDate(oh.starts_at)} s.d. {fmtDate(oh.ends_at)}
                  {oh.capacity !== null ? ` · Terisi ${booked.length} / ${oh.capacity}` : ` · Terisi ${booked.length}`}
                  {full ? ' · Penuh' : ''}
                </p>
                {isMentor && oh.mentor_id === user?.id && booked.length > 0 && (
                  <p className="muted">Peserta: {booked.map((b) => names.get(b.user_id) ?? 'Siswa').join(', ')}</p>
                )}
                {user && !mine && (
                  <button type="button" className="btn btn-primary btn-small" onClick={() => void handleBook(oh)} disabled={full || bookingId === oh.id}>
                    {bookingId === oh.id ? 'Memesan…' : full ? 'Penuh' : 'Pesan Slot'}
                  </button>
                )}
                {user && mine && (
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => void handleCancel(oh)}>
                    Batalkan Pemesanan
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {canCreate && (
        <section className="section">
          <h2>Buat Jam Konsultasi</h2>
          <form className="form" onSubmit={handleCreate}>
            {formError && <p className="error-box">{formError}</p>}
            <label>Judul<input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Mis. Konsultasi naskah" /></label>
            <label>Mulai<input type="datetime-local" value={starts} onChange={(e) => setStarts(e.target.value)} required /></label>
            <label>Selesai<input type="datetime-local" value={ends} onChange={(e) => setEnds(e.target.value)} required /></label>
            <label>Kapasitas (kosong = tanpa batas)<input type="number" min={1} value={capacity} onChange={(e) => setCapacity(e.target.value)} /></label>
            <button type="submit" className="btn btn-primary">Buat Jam Konsultasi</button>
          </form>
        </section>
      )}
    </div>
  )
}
