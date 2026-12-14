// Admin Webinar Umum (migrasi 133): buat/edit webinar, peserta, konfirmasi
// pembayaran manual, kirim tautan masuk, kehadiran, sertifikat acara,
// ekspor CSV, instruksi pembayaran.
import { useCallback, useEffect, useState } from 'react'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import {
  adminConfirmWebinarPayment,
  adminDeleteWebinar,
  adminUploadWebinarPoster,
  adminIssueWebinarCertificate,
  adminListWebinarRegistrations,
  adminListWebinars,
  adminMarkWebinarAttendance,
  adminSendWebinarJoinLink,
  adminUpsertWebinar,
  adminWebinarSettings,
  formatRupiah,
  formatWebinarDate,
  type AdminWebinar,
  type WebinarFormInput,
  type WebinarRegistration,
} from '../lib/webinars'

const EMPTY_FORM: WebinarFormInput = {
  title: '',
  speaker: '',
  description: '',
  starts_at: '',
  ends_at: '',
  price_idr: 0,
  quota: '',
  poster_url: '',
  join_url: '',
  status: 'draft',
}

function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows
    .map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(','))
    .join('\n')
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export default function AdminWebinarsPage() {
  const { user } = useAuth()
  const [webinars, setWebinars] = useState<AdminWebinar[]>([])
  const [form, setForm] = useState<WebinarFormInput>(EMPTY_FORM)
  const [instructions, setInstructions] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [registrations, setRegistrations] = useState<WebinarRegistration[]>([])
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [posterFile, setPosterFile] = useState<File | null>(null)
  const [posterPreview, setPosterPreview] = useState('')
  const [posterRemoved, setPosterRemoved] = useState(false)

  const load = useCallback(async () => {
    const [rows, setting] = await Promise.all([adminListWebinars(), adminWebinarSettings()])
    setWebinars(rows)
    setInstructions(setting)
  }, [])

  const loadRegistrations = useCallback(async (webinarId: string) => {
    setRegistrations(await adminListWebinarRegistrations(webinarId))
  }, [])

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : 'Gagal memuat webinar.'))
  }, [load])

  useEffect(() => {
    if (selectedId) {
      loadRegistrations(selectedId).catch((err) =>
        setError(err instanceof Error ? err.message : 'Gagal memuat peserta.'))
    }
  }, [selectedId, loadRegistrations])

  async function run(label: string, action: () => Promise<string>) {
    setBusy(label)
    setError('')
    setNotice('')
    try {
      setNotice(await action())
      await load()
      if (selectedId) await loadRegistrations(selectedId)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tindakan gagal.')
    } finally {
      setBusy('')
    }
  }

  function editWebinar(w: AdminWebinar) {
    setForm({
      id: w.id,
      title: w.title,
      speaker: w.speaker,
      description: w.description,
      starts_at: toLocalInput(w.starts_at),
      ends_at: toLocalInput(w.ends_at),
      price_idr: w.price_idr,
      quota: w.quota === null ? '' : String(w.quota),
      poster_url: w.poster_url ?? '',
      join_url: w.join_url ?? '',
      status: w.status,
    })
    setPosterFile(null)
    setPosterPreview('')
    setPosterRemoved(false)
    setSelectedId(w.id)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const selected = webinars.find((w) => w.id === selectedId) ?? null

  return (
    <div className="page">
      <PageHeader
        icon="event"
        title="Webinar Umum"
        subtitle="Webinar berbayar untuk umum tanpa akun. Pembayaran manual dikonfirmasi di sini, tautan masuk dikirim lewat email."
      />
      {error && <p className="error-box">{error}</p>}
      {notice && <p className="notice-box" role="status">{notice}</p>}

      <section className="card" style={{ padding: '1.25rem', marginBottom: '1rem' }}>
        <h2 style={{ marginTop: 0 }}>{form.id ? 'Edit Webinar' : 'Buat Webinar'}</h2>
        <form
          className="form"
          onSubmit={(event) => {
            event.preventDefault()
            void run('save', async () => {
              let posterUrl = posterRemoved ? '' : form.poster_url
              if (posterFile) {
                if (!user) throw new Error('Sesi admin tidak ditemukan. Masuk lagi lalu coba.')
                posterUrl = await adminUploadWebinarPoster(user.id, posterFile)
              }
              const id = await adminUpsertWebinar({
                ...form,
                poster_url: posterUrl,
                starts_at: new Date(form.starts_at).toISOString(),
                ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : '',
              })
              setForm((current) => ({ ...current, id, poster_url: posterUrl }))
              setPosterFile(null)
              setPosterPreview('')
              setPosterRemoved(false)
              setSelectedId(id)
              return form.status === 'published'
                ? 'Webinar tersimpan dan terbit di halaman publik /webinar.'
                : 'Webinar tersimpan sebagai draf, belum tampil publik.'
            })
          }}
        >
          <label>
            Judul
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </label>
          <label>
            Pembicara
            <input value={form.speaker} onChange={(e) => setForm({ ...form, speaker: e.target.value })} />
          </label>
          <label>
            Deskripsi
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={4}
            />
          </label>
          <label>
            Mulai (WIB perangkat ini)
            <input
              type="datetime-local"
              value={form.starts_at}
              onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
              required
            />
          </label>
          <label>
            Selesai (boleh kosong)
            <input
              type="datetime-local"
              value={form.ends_at}
              onChange={(e) => setForm({ ...form, ends_at: e.target.value })}
            />
          </label>
          <label>
            Harga (Rp, 0 = gratis)
            <input
              type="number"
              min={0}
              step={1000}
              value={form.price_idr}
              onChange={(e) => setForm({ ...form, price_idr: Number(e.target.value) })}
            />
          </label>
          <label>
            Kuota (kosong = tanpa batas)
            <input
              type="number"
              min={1}
              value={form.quota}
              onChange={(e) => setForm({ ...form, quota: e.target.value })}
            />
          </label>
          <div>
            <span style={{ display: 'block', fontWeight: 600, marginBottom: '0.35rem' }}>
              Poster webinar
            </span>
            {(posterPreview || (!posterRemoved && form.poster_url)) && (
              <img
                src={posterPreview || form.poster_url}
                alt="Pratinjau poster webinar"
                style={{
                  display: 'block', width: '100%', maxWidth: 420, maxHeight: 320,
                  objectFit: 'contain', borderRadius: 12, border: '1px solid #dfe6ee',
                  marginBottom: '0.6rem', background: '#f5f7fa',
                }}
              />
            )}
            <input
              type="file"
              accept="image/*"
              aria-label="Upload gambar poster webinar"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null
                if (posterPreview) URL.revokeObjectURL(posterPreview)
                setPosterFile(file)
                setPosterPreview(file ? URL.createObjectURL(file) : '')
                setPosterRemoved(false)
              }}
            />
            <p className="muted" style={{ margin: '0.35rem 0' }}>
              Upload gambar langsung dari perangkat, tanpa batas MB. Gambar besar
              dikompres dan diperkecil otomatis sebelum disimpan.
              {posterFile ? ` Dipilih: ${posterFile.name}.` : ''}
            </p>
            {(posterFile || (!posterRemoved && form.poster_url)) && (
              <button
                type="button"
                className="btn btn-secondary btn-small"
                onClick={() => {
                  if (posterPreview) URL.revokeObjectURL(posterPreview)
                  setPosterFile(null)
                  setPosterPreview('')
                  setPosterRemoved(true)
                }}
              >
                Hapus Poster
              </button>
            )}
          </div>
          <label>
            Tautan masuk (rahasia, hanya dikirim ke peserta terkonfirmasi)
            <input value={form.join_url} onChange={(e) => setForm({ ...form, join_url: e.target.value })} />
          </label>
          <label>
            Status
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as WebinarFormInput['status'] })}
            >
              <option value="draft">Draf (belum tampil publik)</option>
              <option value="published">Terbit (tampil di /webinar)</option>
              <option value="closed">Pendaftaran ditutup</option>
              <option value="cancelled">Dibatalkan</option>
            </select>
          </label>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary" disabled={busy === 'save'}>
              {busy === 'save' ? 'Menyimpan…' : 'Simpan Webinar'}
            </button>
            {form.id && (
              <button type="button" className="btn btn-secondary" onClick={() => {
                  setForm(EMPTY_FORM)
                  setPosterFile(null)
                  setPosterPreview('')
                  setPosterRemoved(false)
                }}>
                Buat Baru
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="card" style={{ padding: '1.25rem', marginBottom: '1rem' }}>
        <h2 style={{ marginTop: 0 }}>Instruksi Pembayaran</h2>
        <p className="muted">
          Tampil ke pendaftar setelah daftar dan di email konfirmasi. Isi bank,
          nomor rekening, atas nama, dan cara kirim bukti transfer.
        </p>
        <form
          className="form"
          onSubmit={(event) => {
            event.preventDefault()
            void run('settings', async () => {
              await adminWebinarSettings(instructions)
              return 'Instruksi pembayaran tersimpan.'
            })
          }}
        >
          <label>
            Instruksi
            <textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              rows={4}
            />
          </label>
          <button type="submit" className="btn btn-primary" disabled={busy === 'settings'}>
            Simpan Instruksi
          </button>
        </form>
      </section>

      <section className="card" style={{ padding: '1.25rem', marginBottom: '1rem' }}>
        <h2 style={{ marginTop: 0 }}>Daftar Webinar</h2>
        <p className="muted">
          Webinar dapat dihapus permanen selama belum ada peserta terkonfirmasi
          atau sertifikat terkait. Bila sudah ada, gunakan status Dibatalkan
          agar riwayat pembayaran dan sertifikat tetap tersimpan.
        </p>
        {webinars.length === 0 && <p className="muted">Belum ada webinar.</p>}
        <div style={{ display: 'grid', gap: '0.75rem' }}>
          {webinars.map((w) => (
            <article key={w.id} style={{ border: '1px solid #dfe6ee', borderRadius: 12, padding: '1rem' }}>
              <strong>{w.title}</strong>
              <p className="muted" style={{ margin: '0.3rem 0' }}>
                {formatWebinarDate(w.starts_at)} · {formatRupiah(w.price_idr)} · status {w.status}
              </p>
              <p style={{ margin: '0.3rem 0' }}>
                Pendaftar {w.registrants} · menunggu {w.waiting} · terkonfirmasi {w.confirmed} ·
                hadir {w.attended_count} · pendapatan {formatRupiah(w.revenue_idr)}
              </p>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-secondary btn-small" onClick={() => editWebinar(w)}>
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-small"
                  onClick={() => setSelectedId(w.id)}
                >
                  Lihat Peserta
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-small"
                  disabled={busy !== ''}
                  onClick={() => {
                    const ok = window.confirm(
                      `Hapus webinar "${w.title}" secara permanen? Pendaftar yang belum terkonfirmasi juga akan terhapus. Tindakan ini tidak dapat dibatalkan.`,
                    )
                    if (!ok) return
                    void run(`delete-${w.id}`, async () => {
                      const title = await adminDeleteWebinar(w.id)
                      if (selectedId === w.id) {
                        setSelectedId(null)
                        setRegistrations([])
                      }
                      if (form.id === w.id) setForm(EMPTY_FORM)
                      return `Webinar "${title}" sudah dihapus.`
                    })
                  }}
                >
                  Hapus Webinar
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {selected && (
        <section className="card" style={{ padding: '1.25rem' }}>
          <h2 style={{ marginTop: 0 }}>Peserta: {selected.title}</h2>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            disabled={registrations.length === 0}
            onClick={() =>
              downloadCsv(`peserta-webinar-${selected.id}.csv`, [
                ['Nama', 'Email', 'WhatsApp', 'Nominal', 'Status pembayaran', 'Bukti', 'Hadir', 'Sertifikat', 'Tautan terkirim', 'Daftar'],
                ...registrations.map((r) => [
                  r.name, r.email, r.whatsapp, String(r.amount_idr), r.payment_status,
                  r.proof_note, r.attended ? 'ya' : 'tidak', r.certificate_serial ?? '',
                  r.join_email_sent_at ?? '', r.created_at,
                ]),
              ])
            }
          >
            Ekspor CSV
          </button>
          {registrations.length === 0 && <p className="muted">Belum ada peserta.</p>}
          <div style={{ display: 'grid', gap: '0.75rem', marginTop: '1rem' }}>
            {registrations.map((r) => (
              <article key={r.id} style={{ border: '1px solid #dfe6ee', borderRadius: 12, padding: '1rem' }}>
                <strong>{r.name}</strong>
                <p className="muted" style={{ margin: '0.3rem 0' }}>
                  {r.email} · {r.whatsapp} · {formatRupiah(r.amount_idr)}
                </p>
                <p style={{ margin: '0.3rem 0' }}>
                  Pembayaran: <strong>{r.payment_status}</strong>
                  {r.attended ? ' · hadir' : ' · belum ditandai hadir'}
                  {r.certificate_serial ? ` · sertifikat ${r.certificate_serial}` : ''}
                  {r.join_email_sent_at ? ' · tautan sudah dikirim' : ''}
                </p>
                {r.proof_note && <p className="muted">Bukti: {r.proof_note}</p>}
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {r.payment_status !== 'terkonfirmasi' && (
                    <button
                      type="button"
                      className="btn btn-primary btn-small"
                      disabled={busy !== ''}
                      onClick={() => void run(r.id, async () => {
                        await adminConfirmWebinarPayment(r.id, true)
                        return `Pembayaran ${r.name} terkonfirmasi, email terkirim.`
                      })}
                    >
                      Konfirmasi Bayar
                    </button>
                  )}
                  {r.payment_status === 'menunggu' && (
                    <button
                      type="button"
                      className="btn btn-danger btn-small"
                      disabled={busy !== ''}
                      onClick={() => void run(r.id, async () => {
                        await adminConfirmWebinarPayment(r.id, false)
                        return `Pembayaran ${r.name} ditolak, email terkirim.`
                      })}
                    >
                      Tolak
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    disabled={busy !== '' || r.payment_status !== 'terkonfirmasi'}
                    onClick={() => void run(r.id, async () => {
                      await adminSendWebinarJoinLink(r.id)
                      return `Tautan masuk dikirim ke ${r.email}.`
                    })}
                  >
                    Kirim Tautan Masuk
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    disabled={busy !== ''}
                    onClick={() => void run(r.id, async () => {
                      await adminMarkWebinarAttendance(r.id, !r.attended)
                      return r.attended ? `${r.name} ditandai tidak hadir.` : `${r.name} ditandai hadir.`
                    })}
                  >
                    {r.attended ? 'Batalkan Hadir' : 'Tandai Hadir'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    disabled={busy !== '' || !r.attended || r.payment_status !== 'terkonfirmasi'}
                    onClick={() => void run(r.id, async () => {
                      const serial = await adminIssueWebinarCertificate(r.id)
                      return `Sertifikat acara ${serial} terbit untuk ${r.name}, email terkirim.`
                    })}
                  >
                    Terbitkan Sertifikat
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
