// SINEVERSE, Acara (007): daftar + detail + sesi/rundown + pendaftaran
// berkapasitas (ditolak bila penuh). Acara eksternal: hanya penyelenggara
// + tautan resmi, tanpa pendaftaran di aplikasi.
import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import MigrationNotice from '../components/MigrationNotice'
import { useAuth } from '../context/AuthContext'
import { fmtDate, isMissingTableError } from '../lib/guarded'
import { dataUrlToBlob, photoToDataUrl } from '../lib/photo'
import { supabase, uploadToBucket } from '../lib/supabase'
import type { EventRegistration, EventSession, SineEvent } from '../lib/types'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'
import { CompetitionsPage } from './CompetitionsPage'
import { CertificatesPage } from './CertificatesPage'
import { friendlyError } from '../lib/friendlyError'
import {
  formatRupiah,
  formatWebinarDate,
  listPublicWebinars,
} from '../lib/webinars'
import type { PublicWebinar } from '../lib/webinars'

/** Perkecil poster di browser lalu unggah ke bucket event-posters.
 *  Mengembalikan URL publik, atau null bila bucket belum tersedia. */
async function uploadEventPoster(userId: string, file: File): Promise<string | null> {
  const dataUrl = await photoToDataUrl(file)
  const blob = await dataUrlToBlob(dataUrl)
  const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg'
  const uploadFile = new File([blob], `poster.${ext}`, { type: blob.type || 'image/jpeg' })
  return uploadToBucket('event-posters', `${userId}/${Date.now()}.${ext}`, uploadFile)
}

// Tanggal + jam Indonesia (10 Des 2026): input native type="date"/
// "time"/"datetime-local" tampil mm/dd/yyyy + AM/PM di browser berbahasa
// Inggris — komentar LB9 lama yang mengklaim tampil dd/mm/yyyy itu
// keliru untuk browser cloud en-US. Semua input tanggal/jam di halaman
// ini memakai input teks biasa dengan format dd/mm/yyyy dan jam 24 jam
// (HH:MM), diparse dan divalidasi di bawah — tampilannya sama di semua
// browser, dan nilainya digabung ke ISO seperti sebelumnya.
/** "dd/mm/yyyy" -> "yyyy-mm-dd" (null bila tidak valid, termasuk 31/02). */
function parseDateId(value: string): string | null {
  const m = value.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (!m) return null
  const d = Number(m[1])
  const mo = Number(m[2])
  const y = Number(m[3])
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null
  const dt = new Date(y, mo - 1, d)
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/** "HH:MM" 24 jam -> bentuk yang sama bila valid, null bila tidak. */
function parseTimeId(value: string): string | null {
  const m = value.trim().match(/^(\d{1,2}):(\d{2})$/)
  if (!m) return null
  const h = Number(m[1])
  const mi = Number(m[2])
  if (h < 0 || h > 23 || mi < 0 || mi > 59) return null
  return `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`
}

/** ISO/timestamptz -> "dd/mm/yyyy" (jam lokal) untuk mengisi input teks. */
function formatDateId(value: string | null): string {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}

/** ISO/timestamptz -> "HH:MM" (jam lokal) untuk mengisi input teks. */
function formatTimeId(value: string | null): string {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Gabungkan tanggal (dd/mm/yyyy) + jam (HH:MM) menjadi ISO.
 *  Tanggal kosong = tidak ada waktu (null, tanpa error); jam kosong = 00:00. */
function combineDateTimeId(
  dateValue: string,
  timeValue: string,
): { iso: string | null; error: string | null } {
  if (!dateValue.trim()) return { iso: null, error: null }
  const date = parseDateId(dateValue)
  if (!date) {
    return { iso: null, error: 'Tanggal tidak valid — pakai format dd/mm/yyyy, mis. 10/12/2026.' }
  }
  const time = timeValue.trim() ? parseTimeId(timeValue) : '00:00'
  if (!time) {
    return { iso: null, error: 'Jam tidak valid — pakai format 24 jam HH:MM, mis. 19:00.' }
  }
  return { iso: new Date(`${date}T${time}`).toISOString(), error: null }
}

/** Placeholder netral untuk acara tanpa poster: gradasi navy (class
 *  .media-placeholder yang sudah ada) + ikon gambar. Tanpa gambar
 *  karangan dan tanpa teks karangan. */
function EventPosterPlaceholder() {
  return (
    <div className="media-placeholder" aria-hidden="true">
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="9" cy="9" r="2" />
        <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
      </svg>
    </div>
  )
}

/** URL di dalam teks deskripsi dijadikan tautan yang bisa diketuk
 *  (27 Des 2026, FSIN: tautan juknis sebelumnya teks biasa). */
const URL_RE = /(https?:\/\/[^\s)]+)/g
function linkifyText(text: string) {
  return text.split(URL_RE).map((part, i) =>
    /^https?:\/\//.test(part) ? (
      <a key={i} href={part} target="_blank" rel="noreferrer" style={{ overflowWrap: 'anywhere' }}>
        {part}
      </a>
    ) : (
      part
    ),
  )
}
function extractUrls(text: string | null): string[] {
  if (!text) return []
  return [...new Set(text.match(URL_RE) ?? [])]
}

/** Deskripsi acara dirender terstruktur (27 Des 2026, FSIN terlihat
 *  acak-acakan sebagai satu dinding teks): baris "## " jadi subjudul,
 *  baris "- " jadi poin daftar, baris kosong memisah paragraf.
 *  Deskripsi lama tanpa penanda tetap tampil sebagai paragraf biasa. */
function EventDescription({ text }: { text: string }) {
  const blocks: ReactNode[] = []
  let bullets: string[] = []
  const flushBullets = (key: string) => {
    if (bullets.length === 0) return
    const items = bullets
    bullets = []
    blocks.push(
      <ul key={key} className="event-desc-list">
        {items.map((b, i) => (
          <li key={i}>{linkifyText(b)}</li>
        ))}
      </ul>,
    )
  }
  text.split('\n').forEach((raw, i) => {
    const line = raw.trim()
    if (!line) {
      flushBullets(`ul-${i}`)
      return
    }
    if (line.startsWith('## ')) {
      flushBullets(`ul-${i}`)
      blocks.push(<h3 key={i} className="event-desc-heading">{line.slice(3)}</h3>)
    } else if (line.startsWith('- ')) {
      bullets.push(line.slice(2))
    } else {
      flushBullets(`ul-${i}`)
      blocks.push(<p key={i}>{linkifyText(line)}</p>)
    }
  })
  flushBullets('ul-end')
  return <div className="event-description">{blocks}</div>
}

/** Ringkasan kartu daftar: paragraf pertama saja, tanpa penanda
 *  struktur, supaya kartu tidak ikut jadi dinding teks. */
function descriptionExcerpt(text: string | null): string {
  if (!text) return ''
  const first = text
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith('## ') && !l.startsWith('- '))
  return first ?? ''
}

/** Bagian tanggal/jam dalam zona Asia/Jakarta, supaya tampilan sama
 *  untuk semua siswa di mana pun browser-nya berada. */
function jakartaParts(d: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(d)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return {
    day: `${get('year')}-${get('month')}-${get('day')}`,
    hour: Number(get('hour')),
    minute: Number(get('minute')),
  }
}
function fmtJakartaDateOnly(value: string): string {
  return new Date(value).toLocaleDateString('id-ID', {
    dateStyle: 'medium',
    timeZone: 'Asia/Jakarta',
  })
}

/** Rentang tanggal acara yang ringkas: acara seharian penuh
 *  (00.00–23.59 WIB di hari yang sama, mis. hari festival FSIN)
 *  cukup ditampilkan tanggalnya sekali, bukan "00.00 s.d. 23.59". */
function fmtEventRange(startsAt: string | null, endsAt: string | null): string {
  if (!startsAt) return ''
  const start = new Date(startsAt)
  const end = endsAt ? new Date(endsAt) : null
  if (end && !Number.isNaN(end.getTime())) {
    const s = jakartaParts(start)
    const e = jakartaParts(end)
    if (s.day === e.day) {
      const fullDay = s.hour === 0 && s.minute === 0 && e.hour === 23 && e.minute >= 59
      if (fullDay) return fmtJakartaDateOnly(startsAt)
      const hm = (p: { hour: number; minute: number }) =>
        `${String(p.hour).padStart(2, '0')}.${String(p.minute).padStart(2, '0')}`
      return `${fmtJakartaDateOnly(startsAt)}, ${hm(s)}–${hm(e)} WIB`
    }
    return `${fmtDate(startsAt)} s.d. ${fmtDate(endsAt)}`
  }
  return fmtDate(startsAt)
}

export function EventsPage() {
  const { user, profile } = useAuth()
  const [events, setEvents] = useState<SineEvent[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  // Tanggal/jam sebagai teks dd/mm/yyyy + HH:MM (10 Des 2026) —
  // input native menampilkan mm/dd/yyyy + AM/PM di browser en-US.
  const [startDate, setStartDate] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endDate, setEndDate] = useState('')
  const [endTime, setEndTime] = useState('')
  const [location, setLocation] = useState('')
  const [capacity, setCapacity] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [posterFile, setPosterFile] = useState<File | null>(null)
  const [posterPreview, setPosterPreview] = useState<string | null>(null)
  const [posterError, setPosterError] = useState<string | null>(null)
  const [brokenPosters, setBrokenPosters] = useState<Set<string>>(new Set())
  const [tab, setTab] = useState<'kalender' | 'kompetisi' | 'sertifikat' | 'analitik'>('kalender')
  // Webinar & seminar umum (berbayar, publik) — sumber sama dengan
  // halaman publik /webinar; dimuat terpisah agar kegagalannya tidak
  // ikut menggagalkan daftar acara internal.
  const [webinars, setWebinars] = useState<PublicWebinar[] | null>(null)
  const [webinarsError, setWebinarsError] = useState<string | null>(null)

  const canCreate = profile?.role === 'mentor' || profile?.role === 'admin'
  const isStaff = canCreate

  async function load() {
    try {
      const { data, error: qErr } = await supabase.from('events').select('*').order('starts_at', { ascending: true })
      if (qErr) {
        if (isMissingTableError(qErr)) {
          setEvents(null)
          return
        }
        throw qErr
      }
      // B37: acara mendatang dulu (paling dekat dulu); acara yang sudah
      // lewat diurutkan paling baru dulu di bawahnya, bukan menumpuk di atas.
      const now = Date.now()
      const sorted = ((data ?? []) as SineEvent[]).sort((a, b) => {
        const aPast = a.starts_at ? new Date(a.starts_at).getTime() < now : false
        const bPast = b.starts_at ? new Date(b.starts_at).getTime() < now : false
        if (aPast !== bPast) return aPast ? 1 : -1
        const cmp = (a.starts_at ?? '').localeCompare(b.starts_at ?? '')
        return aPast ? -cmp : cmp
      })
      setEvents(sorted)
    } catch {
      setError('Gagal memuat acara. Coba lagi nanti.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    void (async () => {
      if (cancelled) return
      await load()
    })()
    listPublicWebinars()
      .then((rows) => {
        if (!cancelled) setWebinars(rows)
      })
      .catch(() => {
        if (!cancelled) setWebinarsError('Webinar gagal dimuat. Coba lagi nanti.')
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function handlePosterChange(file: File | null) {
    if (!file) {
      setPosterFile(null)
      if (posterPreview) URL.revokeObjectURL(posterPreview)
      setPosterPreview(null)
      return
    }
    if (!file.type.startsWith('image/')) {
      setPosterError('Poster harus berupa gambar (JPG, PNG, atau WebP).')
      return
    }
    setPosterError(null)
    setPosterFile(file)
    if (posterPreview) URL.revokeObjectURL(posterPreview)
    setPosterPreview(URL.createObjectURL(file))
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    if (!user || !title.trim()) return
    const cap = capacity ? Number(capacity) : null
    // B36: kapasitas 0 ditolak — 0 membuat acara langsung "Penuh" untuk
    // 0 pendaftar sekalipun; kosong tetap berarti tanpa batas.
    if (cap !== null && (Number.isNaN(cap) || cap < 1)) {
      setFormError('Kapasitas minimal 1 (kosong = tanpa batas).')
      return
    }
    // Tanggal/jam teks dd/mm/yyyy + HH:MM digabung ke ISO (jam kosong = 00:00).
    const starts = combineDateTimeId(startDate, startTime)
    if (starts.error) {
      setFormError(starts.error)
      return
    }
    const ends = combineDateTimeId(endDate, endTime)
    if (ends.error) {
      setFormError(ends.error)
      return
    }
    const startsIso = starts.iso
    const endsIso = ends.iso
    if (startsIso && endsIso && new Date(endsIso) <= new Date(startsIso)) {
      setFormError('Waktu selesai harus lebih lambat dari waktu mulai.')
      return
    }
    setFormError(null)
    // Poster opsional: bila dipilih, unggah dulu; bila unggah gagal,
    // acara TIDAK dibuat supaya poster pilihan pembuat tidak hilang diam-diam.
    let posterUrl: string | null = null
    if (posterFile) {
      try {
        posterUrl = await uploadEventPoster(user.id, posterFile)
      } catch {
        setFormError('Poster tidak dapat dibaca. Pilih gambar lain.')
        return
      }
      if (!posterUrl) {
        setFormError('Poster belum terunggah: penyimpanan poster belum tersedia. Coba lagi nanti atau hubungi admin.')
        return
      }
    }
    const { error: insErr } = await supabase.from('events').insert({
      title: title.trim(),
      description: description.trim() || null,
      kind: 'internal',
      starts_at: startsIso,
      ends_at: endsIso,
      location: location.trim() || null,
      capacity: cap,
      poster_url: posterUrl,
      created_by: user.id,
    })
    if (insErr) {
      setNotice('Gagal membuat acara. Coba lagi nanti.')
      return
    }
    setNotice('Acara dibuat. Tambahkan sesi/rundown dari halaman detail acara.')
    setTitle('')
    setDescription('')
    setStartDate('')
    setStartTime('')
    setEndDate('')
    setEndTime('')
    setLocation('')
    setCapacity('')
    setPosterFile(null)
    if (posterPreview) URL.revokeObjectURL(posterPreview)
    setPosterPreview(null)
    await load()
  }

  return (
    <div className="page">
      <PageHeader
        icon="event"
        title="Acara"
        subtitle="Acara siswa, festival eksternal, & webinar umum."
      />
      <div className="about-tabs" role="tablist" aria-label="Tab Acara">
        <button type="button" role="tab" aria-selected={tab === 'kalender'} className={`about-tab${tab === 'kalender' ? ' active' : ''}`} onClick={() => setTab('kalender')}>Kalender Acara</button>
        <button type="button" role="tab" aria-selected={tab === 'kompetisi'} className={`about-tab${tab === 'kompetisi' ? ' active' : ''}`} onClick={() => setTab('kompetisi')}>Kompetisi &amp; Festival</button>
        <button type="button" role="tab" aria-selected={tab === 'sertifikat'} className={`about-tab${tab === 'sertifikat' ? ' active' : ''}`} onClick={() => setTab('sertifikat')}>Sertifikat Saya</button>
        {isStaff && (
          <button type="button" role="tab" aria-selected={tab === 'analitik'} className={`about-tab${tab === 'analitik' ? ' active' : ''}`} onClick={() => setTab('analitik')}>Analitik</button>
        )}
      </div>
      {tab === 'kalender' && (
        <>
          {loading ? (
            <p className="muted">Memuat acara…</p>
          ) : error ? (
            <p className="error-box">{error}</p>
          ) : events === null ? (
            <MigrationNotice migration="007" />
          ) : (
            <>
      {notice && <p className="notice-box">{notice}</p>}
      {canCreate && (
        <details className="bagian builder-details">
          <summary>Buat Acara</summary>
          <p className="muted">Acara internal untuk siswa.</p>
          <form className="form" onSubmit={handleCreate}>
            {formError && <p className="error-box">{formError}</p>}
            <label>
              Judul acara
              <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Mis. Workshop Sinematografi Dasar" />
            </label>
            <label>
              Deskripsi
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
            </label>
            <label>
              Tanggal mulai (dd/mm/yyyy)
              <input type="text" inputMode="numeric" value={startDate} onChange={(e) => setStartDate(e.target.value)} placeholder="dd/mm/yyyy" />
            </label>
            <label>
              Jam mulai (24 jam)
              <input type="text" inputMode="numeric" value={startTime} onChange={(e) => setStartTime(e.target.value)} placeholder="HH:MM" />
            </label>
            <label>
              Tanggal selesai (dd/mm/yyyy)
              <input type="text" inputMode="numeric" value={endDate} onChange={(e) => setEndDate(e.target.value)} placeholder="dd/mm/yyyy" />
            </label>
            <label>
              Jam selesai (24 jam)
              <input type="text" inputMode="numeric" value={endTime} onChange={(e) => setEndTime(e.target.value)} placeholder="HH:MM" />
            </label>
            <label>
              Lokasi
              <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Kota / daring" />
            </label>
            <label>
              Kapasitas peserta (kosong = tanpa batas)
              <input type="number" min={1} value={capacity} onChange={(e) => setCapacity(e.target.value)} placeholder="Mis. 50" />
            </label>
            <div>
              <span style={{ fontWeight: 700 }}>Poster acara (foto pamflet acara)</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                <label className="btn btn-secondary btn-small" style={{ cursor: 'pointer', margin: 0 }}>
                  Pilih foto
                  <input
                    type="file"
                    accept="image/*"
                    style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' }}
                    onChange={(e) => handlePosterChange(e.target.files?.[0] ?? null)}
                  />
                </label>
                <span className="muted">{posterFile ? posterFile.name : 'Belum ada file dipilih'}</span>
              </div>
            </div>
            {posterPreview && (
              <>
                <img
                  src={posterPreview}
                  alt="Pratinjau poster acara"
                  style={{ width: '100%', maxWidth: 320, borderRadius: 12 }}
                />
                <button type="button" className="btn btn-ghost" onClick={() => handlePosterChange(null)}>
                  Hapus poster
                </button>
              </>
            )}
            {posterError && <p className="error-box">{posterError}</p>}
            {!posterFile && !posterError && (
              <p className="muted">
                Opsional: unggah foto poster/pamflet acara. Foto besar diperkecil
                otomatis di browser sebelum diunggah.
              </p>
            )}
            <button type="submit" className="btn btn-primary">Buat Acara</button>
          </form>
        </details>
      )}
      <section className="section">
        <h2>Acara &amp; Festival untuk Siswa</h2>
      {events.length === 0 ? (
        (user ? (
          <EmptyState message="Belum ada acara." />
        ) : (
          <EmptyState message="Masuk untuk melihat acara SINEVERSE." actionLabel="Masuk" actionTo="/login" />
        ))
      ) : (
        <ul className="course-list">
          {events.map((e) => {
            const showPoster = e.poster_url && !brokenPosters.has(e.id)
            return (
              <li key={e.id} className="course-card">
                <Link to={`/acara/${e.id}`}>
                  {showPoster ? (
                    <img
                      src={e.poster_url ?? ''}
                      alt={`Poster ${e.title}`}
                      onError={() => setBrokenPosters((prev) => new Set(prev).add(e.id))}
                      className="event-card-poster"
                    />
                  ) : (
                    <EventPosterPlaceholder />
                  )}
                  <div className="course-card-body">
                  <h3>{e.title}</h3>
                  <p className="event-card-desc">{descriptionExcerpt(e.description)}</p>
                  <p className="muted">
                    {e.kind === 'external' ? 'Eksternal' : 'Internal'}
                    {e.starts_at ? ` · ${fmtEventRange(e.starts_at, e.ends_at)}` : ''}
                    {e.location ? ` · ${e.location}` : ''}
                    {e.capacity !== null ? ` · Kapasitas: ${e.capacity}` : ''}
                    {e.starts_at && new Date(e.starts_at).getTime() < Date.now() ? ' · Sudah berakhir' : ''}
                  </p>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      </section>
            </>
          )}
          <section className="section">
            <h2>Webinar &amp; Seminar Umum</h2>
            {webinarsError ? (
              <p className="error-box">{webinarsError}</p>
            ) : webinars === null ? (
              <p className="muted">Memuat webinar…</p>
            ) : webinars.length === 0 ? (
              <EmptyState message="Belum ada webinar umum." />
            ) : (
              <ul className="course-list">
                {webinars.map((w) => {
                  const showPoster = w.poster_url && !brokenPosters.has(`w-${w.id}`)
                  return (
                    <li key={w.id} className="course-card">
                      <Link to={`/webinar/${w.id}`}>
                        {showPoster ? (
                          <img
                            src={w.poster_url ?? ''}
                            alt={`Poster ${w.title}`}
                            onError={() => setBrokenPosters((prev) => new Set(prev).add(`w-${w.id}`))}
                            className="event-card-poster"
                          />
                        ) : (
                          <EventPosterPlaceholder />
                        )}
                        <div className="course-card-body">
                          <h3>{w.title}</h3>
                          <p className="muted">
                            {w.speaker} · {formatWebinarDate(w.starts_at)}
                          </p>
                          <p className="muted">
                            <strong>{formatRupiah(w.price_idr)}</strong>
                            {w.seats_left !== null ? ` · Sisa ${w.seats_left} kursi` : ''}
                          </p>
                        </div>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </>
      )}
      {tab === 'kompetisi' && <CompetitionsPage />}
      {tab === 'sertifikat' && <CertificatesPage />}
      {tab === 'analitik' && isStaff && <EventsAnalytics />}
    </div>
  )
}

// Analitik Events (tab ke-4, mentor/admin saja): angka nyata dari Supabase —
// jumlah acara, pendaftaran, kompetisi per status, karya masuk, pemenang.
function EventsAnalytics() {
  const [stats, setStats] = useState<{
    events: number | null
    internal: number | null
    external: number | null
    registrations: number | null
    competitions: number | null
    compOpen: number | null
    compExpired: number | null
    compJudging: number | null
    compDone: number | null
    submissions: number | null
    winners: number | null
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [partialError, setPartialError] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const [ev, reg, comp, sub, win] = await Promise.all([
          supabase.from('events').select('kind'),
          supabase.from('event_registrations').select('id', { count: 'exact', head: true }),
          supabase.from('competitions').select('status,deadline'),
          supabase.from('competition_submissions').select('id', { count: 'exact', head: true }),
          supabase.from('competition_winners').select('id', { count: 'exact', head: true }),
        ])
        if (cancelled) return
        const failed = !!(ev.error || reg.error || comp.error || sub.error || win.error)
        setPartialError(failed)
        const evRows = ev.error ? null : ((ev.data ?? []) as { kind: string }[])
        const compRows = comp.error
          ? null
          : ((comp.data ?? []) as { status: string; deadline: string | null }[])
        const now = new Date()
        const isExpired = (c: { status: string; deadline: string | null }) =>
          c.status === 'dibuka' && !!c.deadline && new Date(c.deadline) < now
        setStats({
          events: evRows ? evRows.length : null,
          internal: evRows ? evRows.filter((e) => e.kind === 'internal').length : null,
          external: evRows ? evRows.filter((e) => e.kind === 'external').length : null,
          registrations: reg.error ? null : (reg.count ?? 0),
          competitions: compRows ? compRows.length : null,
          compOpen: compRows ? compRows.filter((c) => c.status === 'dibuka' && !isExpired(c)).length : null,
          compExpired: compRows ? compRows.filter(isExpired).length : null,
          compJudging: compRows ? compRows.filter((c) => c.status === 'penjurian').length : null,
          compDone: compRows ? compRows.filter((c) => c.status === 'selesai').length : null,
          submissions: sub.error ? null : (sub.count ?? 0),
          winners: win.error ? null : (win.count ?? 0),
        })
      } catch (err) {
        if (!cancelled) setError('Gagal memuat analitik. Coba lagi nanti.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  if (loading) return <p className="muted">Memuat analitik…</p>
  if (error) return <p className="error-box">{error}</p>
  if (!stats) return <p className="empty">Tidak ada data analitik.</p>

  const show = (v: number | null) => (v === null ? '—' : v)

  return (
    <div>
      {partialError && <p className="error-box">Analitik gagal dimuat sebagian.</p>}
      <section className="section">
        <h2>Ringkasan Acara</h2>
        <dl className="profile-list">
          <div><dt>Total acara</dt><dd>{show(stats.events)}</dd></div>
          <div><dt>Internal</dt><dd>{show(stats.internal)}</dd></div>
          <div><dt>Eksternal</dt><dd>{show(stats.external)}</dd></div>
          <div><dt>Total pendaftaran</dt><dd>{show(stats.registrations)}</dd></div>
        </dl>
      </section>
      <section className="section">
        <h2>Kompetisi &amp; Festival</h2>
        <dl className="profile-list">
          <div><dt>Total kompetisi</dt><dd>{show(stats.competitions)}</dd></div>
          <div><dt>Dibuka</dt><dd>{show(stats.compOpen)}</dd></div>
          <div><dt>Tenggat lewat</dt><dd>{show(stats.compExpired)}</dd></div>
          <div><dt>Penjurian</dt><dd>{show(stats.compJudging)}</dd></div>
          <div><dt>Selesai</dt><dd>{show(stats.compDone)}</dd></div>
          <div><dt>Karya masuk</dt><dd>{show(stats.submissions)}</dd></div>
          <div><dt>Pemenang</dt><dd>{show(stats.winners)}</dd></div>
        </dl>
      </section>
    </div>
  )
}

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const [event, setEvent] = useState<SineEvent | null>(null)
  const [missing, setMissing] = useState(false)
  const [sessions, setSessions] = useState<EventSession[]>([])
  const [registered, setRegistered] = useState(false)
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [posterBroken, setPosterBroken] = useState(false)
  const [posterPreviewOpen, setPosterPreviewOpen] = useState(false)
  // Edit/hapus acara (K7): hanya pembuat acara atau admin.
  const [editing, setEditing] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  // Tanggal/jam edit sebagai teks dd/mm/yyyy + HH:MM (10 Des 2026).
  const [editStartDate, setEditStartDate] = useState('')
  const [editStartTime, setEditStartTime] = useState('')
  const [editEndDate, setEditEndDate] = useState('')
  const [editEndTime, setEditEndTime] = useState('')
  const [editLocation, setEditLocation] = useState('')
  const [editCapacity, setEditCapacity] = useState('')
  const [editOrganizer, setEditOrganizer] = useState('')
  const [editOfficialLink, setEditOfficialLink] = useState('')
  const [editError, setEditError] = useState<string | null>(null)
  // B34: form tambah sesi/rundown (pemilik/admin) — sebelumnya tidak ada
  // satu pun insert ke event_sessions di seluruh src/.
  const [sesTitle, setSesTitle] = useState('')
  const [sesDescription, setSesDescription] = useState('')
  const [sesStartDate, setSesStartDate] = useState('')
  const [sesStartTime, setSesStartTime] = useState('')
  const [sesEndDate, setSesEndDate] = useState('')
  const [sesEndTime, setSesEndTime] = useState('')
  const [sesError, setSesError] = useState<string | null>(null)
  const [sesSaving, setSesSaving] = useState(false)

  useEffect(() => {
    if (!id) return
    const eventId = id
    let cancelled = false
    async function load() {
      try {
        const { data, error: qErr } = await supabase.from('events').select('*').eq('id', eventId).maybeSingle()
        if (qErr) {
          if (isMissingTableError(qErr)) {
            setMissing(true)
            return
          }
          throw qErr
        }
        if (cancelled) return
        setEvent(data as SineEvent | null)
        setPosterBroken(false)
        // Sesi dan pendaftaran hanya butuh id acara: jalankan paralel.
        const [sRes, regRes] = await Promise.all([
          supabase.from('event_sessions').select('*').eq('event_id', eventId).order('order_index'),
          supabase
            .from('event_registrations')
            .select('id,user_id', { count: 'exact' })
            .eq('event_id', eventId),
        ])
        if (!cancelled) setSessions((sRes.data ?? []) as EventSession[])
        const regs = regRes.data
        const total = regRes.count
        if (!cancelled) {
          setCount(total ?? (regs ?? []).length)
          if (user) setRegistered(((regs ?? []) as EventRegistration[]).some((r) => r.user_id === user.id))
        }
      } catch (err) {
        if (!cancelled) setError('Gagal memuat acara. Coba lagi nanti.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [id, user])


  useEffect(() => {
    if (!posterPreviewOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPosterPreviewOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [posterPreviewOpen])

  if (loading) return <div className="page"><p className="muted">Memuat acara…</p></div>
  if (error) return <div className="page"><p className="error-box">{error}</p></div>
  if (missing) return <div className="page"><h1>Acara</h1><MigrationNotice migration="007" /></div>
  if (!event) return <div className="page"><p className="empty">Acara tidak ditemukan.</p><Link to="/acara">Kembali ke Acara</Link></div>

  const currentEvent = event
  const full = currentEvent.capacity !== null && count >= currentEvent.capacity
  const canEditEvent = profile?.role === 'admin' || currentEvent.created_by === user?.id

  function startEdit() {
    setEditTitle(currentEvent.title)
    setEditDescription(currentEvent.description ?? '')
    setEditStartDate(formatDateId(currentEvent.starts_at))
    setEditStartTime(formatTimeId(currentEvent.starts_at))
    setEditEndDate(formatDateId(currentEvent.ends_at))
    setEditEndTime(formatTimeId(currentEvent.ends_at))
    setEditLocation(currentEvent.location ?? '')
    setEditCapacity(currentEvent.capacity === null ? '' : String(currentEvent.capacity))
    setEditOrganizer(currentEvent.organizer ?? '')
    setEditOfficialLink(currentEvent.official_link ?? '')
    setEditError(null)
    setEditing(true)
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault()
    if (!user || !canEditEvent) return
    const cap = editCapacity ? Number(editCapacity) : null
    // B36: kapasitas 0 ditolak — sama seperti form buat acara.
    if (cap !== null && (Number.isNaN(cap) || cap < 1)) {
      setEditError('Kapasitas minimal 1 (kosong = tanpa batas).')
      return
    }
    const editStarts = combineDateTimeId(editStartDate, editStartTime)
    if (editStarts.error) {
      setEditError(editStarts.error)
      return
    }
    const editEnds = combineDateTimeId(editEndDate, editEndTime)
    if (editEnds.error) {
      setEditError(editEnds.error)
      return
    }
    if (editStarts.iso && editEnds.iso && new Date(editEnds.iso) <= new Date(editStarts.iso)) {
      setEditError('Waktu selesai harus lebih lambat dari waktu mulai.')
      return
    }
    setEditError(null)
    const patch = {
      title: editTitle.trim(),
      description: editDescription.trim() || null,
      starts_at: editStarts.iso,
      ends_at: editEnds.iso,
      location: editLocation.trim() || null,
      capacity: cap,
      organizer: editOrganizer.trim() || null,
      official_link: editOfficialLink.trim() || null,
    }
    const { error: updErr } = await supabase.from('events').update(patch).eq('id', currentEvent.id)
    if (updErr) {
      setEditError(friendlyError(updErr, 'Gagal menyimpan acara.', { context: true }))
      return
    }
    setEvent({ ...currentEvent, ...patch })
    setEditing(false)
    setNotice('Acara diperbarui.')
  }

  // B34: tambah satu sesi/rundown ke acara ini (pemilik/admin saja).
  async function handleAddSession(e: FormEvent) {
    e.preventDefault()
    if (!user || !canEditEvent) return
    if (!sesTitle.trim()) {
      setSesError('Isi judul sesi dulu.')
      return
    }
    const sesStarts = combineDateTimeId(sesStartDate, sesStartTime)
    if (sesStarts.error) {
      setSesError(sesStarts.error)
      return
    }
    const sesEnds = combineDateTimeId(sesEndDate, sesEndTime)
    if (sesEnds.error) {
      setSesError(sesEnds.error)
      return
    }
    if (sesStarts.iso && sesEnds.iso && new Date(sesEnds.iso) <= new Date(sesStarts.iso)) {
      setSesError('Waktu selesai sesi harus lebih lambat dari waktu mulai sesi.')
      return
    }
    setSesError(null)
    setSesSaving(true)
    try {
      const { data, error: insErr } = await supabase
        .from('event_sessions')
        .insert({
          event_id: currentEvent.id,
          title: sesTitle.trim(),
          description: sesDescription.trim() || null,
          starts_at: sesStarts.iso,
          ends_at: sesEnds.iso,
          order_index: sessions.length,
        })
        .select()
        .single()
      if (insErr) {
        setSesError(friendlyError(insErr, 'Gagal menambah sesi.', { context: true }))
        return
      }
      setSessions((prev) => [...prev, data as EventSession])
      setSesTitle('')
      setSesDescription('')
      setSesStartDate('')
      setSesStartTime('')
      setSesEndDate('')
      setSesEndTime('')
      setNotice('Sesi ditambahkan ke rundown acara ini.')
    } finally {
      setSesSaving(false)
    }
  }

  async function handleDeleteEvent() {
    if (!user || !canEditEvent) return
    if (
      !window.confirm(
        `Hapus acara "${currentEvent.title}"? Sesi/rundown dan pendaftaran ikut terhapus. Tindakan ini tidak bisa dibatalkan.`,
      )
    )
      return
    const { error: delErr } = await supabase.from('events').delete().eq('id', currentEvent.id)
    if (delErr) {
      setNotice(friendlyError(delErr, 'Gagal menghapus acara.', { context: true }))
      return
    }
    navigate('/acara')
  }

  async function handleRegister(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    if (full) {
      setNotice('Pendaftaran ditolak: kapasitas acara sudah penuh.')
      return
    }
    const { error: insErr } = await supabase.from('event_registrations').insert({
      event_id: currentEvent.id,
      user_id: user.id,
      attended: false,
    })
    if (insErr) setNotice('Gagal mendaftar acara. Coba lagi nanti.')
    else {
      setRegistered(true)
      setCount((c) => c + 1)
      setNotice('Kamu terdaftar di acara ini.')
    }
  }

  async function handleCancel() {
    if (!user) return
    const { error: delErr } = await supabase.from('event_registrations').delete().eq('event_id', currentEvent.id).eq('user_id', user.id)
    if (delErr) setNotice('Gagal membatalkan pendaftaran. Coba lagi nanti.')
    else {
      setRegistered(false)
      setCount((c) => Math.max(0, c - 1))
      setNotice('Pendaftaran dibatalkan.')
    }
  }

  return (
    <div className="page">
      <Link to="/acara" className="back-link">← Semua Acara</Link>
      {currentEvent.poster_url && !posterBroken ? (
        <figure className="event-poster-figure">
          <button
            type="button"
            className="event-poster-btn"
            onClick={() => setPosterPreviewOpen(true)}
            aria-label={`Pratinjau poster ${currentEvent.title} ukuran penuh`}
          >
            <img
              src={currentEvent.poster_url}
              alt={`Poster ${currentEvent.title}`}
              onError={() => setPosterBroken(true)}
              className="event-poster-img"
            />
            <span className="event-poster-hint">Ketuk poster untuk pratinjau penuh</span>
          </button>
          <figcaption className="muted event-poster-caption">
            Poster resmi penyelenggara, ditampilkan utuh tanpa dipotong.{' '}
            <a href={currentEvent.poster_url} target="_blank" rel="noreferrer">
              Buka poster ukuran penuh
            </a>
          </figcaption>
        </figure>
      ) : (
        <div style={{ borderRadius: 'var(--radius)', overflow: 'hidden' }}>
          <EventPosterPlaceholder />
        </div>
      )}
      <h1>{currentEvent.title}</h1>
      <p className="muted event-meta">
        {currentEvent.kind === 'external' ? 'Acara eksternal / nasional' : 'Acara internal SINEVERSE'}
        {currentEvent.starts_at ? ` · ${fmtEventRange(currentEvent.starts_at, currentEvent.ends_at)}` : ''}
        {currentEvent.location ? ` · ${currentEvent.location}` : ''}
      </p>
      <EventDescription text={currentEvent.description ?? ''} />
      {notice && <p className="notice-box">{notice}</p>}

      {canEditEvent && !editing && (
        <div className="form-actions">
          <button type="button" className="btn btn-secondary btn-small" onClick={startEdit}>
            Edit Acara
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => void handleDeleteEvent()}>
            Hapus Acara
          </button>
        </div>
      )}

      {canEditEvent && editing && (
        <section className="section">
          <h2>Edit Acara</h2>
          <form className="form" onSubmit={handleSaveEdit}>
            {editError && <p className="error-box">{editError}</p>}
            <label>
              Judul acara
              <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} required />
            </label>
            <label>
              Deskripsi
              <textarea value={editDescription} onChange={(e) => setEditDescription(e.target.value)} rows={3} />
            </label>
            <label>
              Mulai — tanggal (dd/mm/yyyy)
              <input type="text" inputMode="numeric" value={editStartDate} onChange={(e) => setEditStartDate(e.target.value)} placeholder="dd/mm/yyyy" />
            </label>
            <label>
              Mulai — jam (24 jam)
              <input type="text" inputMode="numeric" value={editStartTime} onChange={(e) => setEditStartTime(e.target.value)} placeholder="HH:MM" />
            </label>
            <label>
              Selesai — tanggal (dd/mm/yyyy)
              <input type="text" inputMode="numeric" value={editEndDate} onChange={(e) => setEditEndDate(e.target.value)} placeholder="dd/mm/yyyy" />
            </label>
            <label>
              Selesai — jam (24 jam)
              <input type="text" inputMode="numeric" value={editEndTime} onChange={(e) => setEditEndTime(e.target.value)} placeholder="HH:MM" />
            </label>
            <label>
              Lokasi
              <input value={editLocation} onChange={(e) => setEditLocation(e.target.value)} placeholder="Kota / daring" />
            </label>
            <label>
              Kapasitas peserta (kosong = tanpa batas)
              <input type="number" min={1} value={editCapacity} onChange={(e) => setEditCapacity(e.target.value)} placeholder="Mis. 50" />
            </label>
            <label>
              Penyelenggara (acara eksternal)
              <input value={editOrganizer} onChange={(e) => setEditOrganizer(e.target.value)} placeholder="Nama penyelenggara" />
            </label>
            <label>
              Tautan resmi (acara eksternal)
              <input value={editOfficialLink} onChange={(e) => setEditOfficialLink(e.target.value)} placeholder="https://…" />
            </label>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary">Simpan Perubahan</button>
              <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)}>Batal</button>
            </div>
          </form>
        </section>
      )}

      {currentEvent.kind === 'external' && (() => {
        const isFsin = currentEvent.title.includes('FSIN 2027')
        const descUrls = extractUrls(currentEvent.description).filter(
          (u) => u !== currentEvent.official_link,
        )
        return (
          <>
            <section className="section event-action-panel" aria-label="Tautan resmi acara">
              <h2>Cek &amp; Daftar Langsung di Tautan Resmi</h2>
              <p>
                Acara ini diselenggarakan oleh {currentEvent.organizer ?? 'penyelenggara eksternal'}.
                Pendaftaran dan pengiriman karya hanya dilakukan di situs penyelenggara —
                SINEVERSE meneruskan informasinya supaya kamu tidak ketinggalan.
              </p>
              {isFsin && (
                <p className="event-deadline">
                  Batas kirim karya: <strong>3 Januari 2027</strong> · Gratis · Film fiksi 5–10 menit,
                  boleh direkam pakai HP
                </p>
              )}
              <div className="event-action-buttons">
                {currentEvent.official_link && (
                  <a
                    className="btn btn-primary"
                    href={currentEvent.official_link}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {isFsin ? 'Daftar & Kirim Karya di Situs Resmi' : 'Buka Situs Resmi Penyelenggara'}
                  </a>
                )}
                {descUrls.map((u) => (
                  <a key={u} className="btn btn-secondary" href={u} target="_blank" rel="noreferrer">
                    {u.toLowerCase().includes('juknis')
                      ? 'Baca Petunjuk Teknis (Juknis)'
                      : 'Buka Tautan Pendukung'}
                  </a>
                ))}
              </div>
              <ul className="event-link-list">
                {currentEvent.official_link && (
                  <li>
                    Formulir resmi:{' '}
                    <a href={currentEvent.official_link} target="_blank" rel="noreferrer">
                      {currentEvent.official_link}
                    </a>
                  </li>
                )}
                {descUrls.map((u) => (
                  <li key={u}>
                    {u.toLowerCase().includes('juknis') ? 'Petunjuk teknis: ' : 'Tautan pendukung: '}
                    <a href={u} target="_blank" rel="noreferrer">{u}</a>
                  </li>
                ))}
              </ul>
              {!currentEvent.official_link && descUrls.length === 0 && (
                <p className="muted">Tautan pendaftaran belum tersedia.</p>
              )}
            </section>

            <section className="section event-support-box" aria-label="Penyemangat dari SINEVERSE">
              <h2>Penyemangat dari SINEVERSE</h2>
              {isFsin ? (
                <p>
                  Kamu bisa, Sineas. Jangan tunggu kamera mahal untuk mulai — film 5–10 menit
                  dari HP di rumah pun layak dikirim, asal ceritanya jujur dan selesai. Angkat
                  tema inklusi dari sekitarmu dengan hormat, cek juknisnya baik-baik, lalu kirim
                  sebelum 3 Januari 2027. Kalah atau menang, karya yang selesai adalah langkah
                  pertamamu sebagai sineas. SINEVERSE mendukungmu: satu per satu, untuk pelajar
                  Indonesia.
                </p>
              ) : (
                <p>
                  Kamu bisa, Sineas. Jangan tunggu alat mahal untuk mulai — karya dari HP di
                  rumah pun layak dikirim, asal ceritanya jujur dan selesai. Baca ketentuannya
                  baik-baik, siapkan karyamu, dan berani tampil. SINEVERSE mendukungmu: satu
                  per satu, untuk pelajar Indonesia.
                </p>
              )}
            </section>
          </>
        )
      })()}

      {(sessions.length > 0 || currentEvent.kind === 'internal' || canEditEvent) && (
      <section className="section">
        <h2>Rundown / Sesi</h2>
        {sessions.length === 0 ? (
          <p className="empty">Belum ada sesi yang dijadwalkan untuk acara ini.</p>
        ) : (
          <ol className="week-list">
            {sessions.map((s) => (
              <li key={s.id}>
                <strong>{s.title}</strong>
                {s.starts_at ? `, ${fmtDate(s.starts_at)}` : ''}
                {s.description ? <p className="muted">{s.description}</p> : null}
              </li>
            ))}
          </ol>
        )}
        {canEditEvent && (
          <form className="form" onSubmit={handleAddSession} style={{ marginTop: '1rem' }}>
            <h3>Tambah Sesi / Rundown</h3>
            {sesError && <p className="error-box">{sesError}</p>}
            <label>
              Judul sesi
              <input value={sesTitle} onChange={(e) => setSesTitle(e.target.value)} required placeholder="Mis. Pembukaan & sambutan" />
            </label>
            <label>
              Deskripsi (opsional)
              <textarea value={sesDescription} onChange={(e) => setSesDescription(e.target.value)} rows={2} />
            </label>
            <label>
              Mulai — tanggal (dd/mm/yyyy, opsional)
              <input type="text" inputMode="numeric" value={sesStartDate} onChange={(e) => setSesStartDate(e.target.value)} placeholder="dd/mm/yyyy" />
            </label>
            <label>
              Mulai — jam (24 jam, opsional)
              <input type="text" inputMode="numeric" value={sesStartTime} onChange={(e) => setSesStartTime(e.target.value)} placeholder="HH:MM" />
            </label>
            <label>
              Selesai — tanggal (dd/mm/yyyy, opsional)
              <input type="text" inputMode="numeric" value={sesEndDate} onChange={(e) => setSesEndDate(e.target.value)} placeholder="dd/mm/yyyy" />
            </label>
            <label>
              Selesai — jam (24 jam, opsional)
              <input type="text" inputMode="numeric" value={sesEndTime} onChange={(e) => setSesEndTime(e.target.value)} placeholder="HH:MM" />
            </label>
            <button type="submit" className="btn btn-primary" disabled={sesSaving}>
              {sesSaving ? 'Menambahkan…' : 'Tambah Sesi'}
            </button>
          </form>
        )}
      </section>
      )}

      {currentEvent.kind === 'internal' && (
        <section className="section">
          <h2>Pendaftaran</h2>
          <p className="muted">
            Terdaftar: {count}{currentEvent.capacity !== null ? ` / ${currentEvent.capacity}` : ' (tanpa batas kapasitas)'}
            {full ? ', Kapasitas penuh.' : ''}
          </p>
          {profile?.role === 'founder' ? (
            <p className="muted">Founder hanya memantau acara (mode lihat saja).</p>
          ) : user ? (
            registered ? (
              <>
                <p className="notice-box">Kamu sudah terdaftar di acara ini.</p>
                <button type="button" className="btn btn-ghost" onClick={handleCancel}>Batalkan Pendaftaran</button>
              </>
            ) : (
              <form onSubmit={handleRegister}>
                <button type="submit" className="btn btn-primary" disabled={full}>
                  {full ? 'Kapasitas Penuh' : 'Daftar Acara'}
                </button>
              </form>
            )
          ) : (
            <p className="muted"><Link to="/login">Masuk</Link> untuk mendaftar acara.</p>
          )}
        </section>
      )}

      {posterPreviewOpen && currentEvent.poster_url && (
        <div
          className="event-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau poster ${currentEvent.title}`}
          onClick={() => setPosterPreviewOpen(false)}
        >
          <button
            type="button"
            className="event-lightbox-close"
            onClick={() => setPosterPreviewOpen(false)}
            aria-label="Tutup pratinjau poster"
          >
            ✕ Tutup
          </button>
          <img
            src={currentEvent.poster_url}
            alt={`Poster ${currentEvent.title} ukuran penuh`}
            className="event-lightbox-img"
            onClick={(e) => e.stopPropagation()}
          />
          <a
            className="event-lightbox-open"
            href={currentEvent.poster_url}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
          >
            Buka poster ukuran penuh di tab baru
          </a>
        </div>
      )}
    </div>
  )
}
