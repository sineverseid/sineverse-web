// Webinar umum SINEVERSE — publik tanpa akun (migrasi 133).
// Daftar nama/email/WhatsApp, pembayaran manual dikonfirmasi admin,
// tautan masuk dikirim admin lewat email setelah pembayaran terkonfirmasi.
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import {
  formatRupiah,
  formatWebinarDate,
  listPublicWebinars,
  registerWebinar,
  type PublicWebinar,
} from '../lib/webinars'

export default function WebinarsPage() {
  const { id } = useParams()
  const [webinars, setWebinars] = useState<PublicWebinar[] | null>(null)
  const [error, setError] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(id ?? null)

  useEffect(() => {
    let alive = true
    listPublicWebinars()
      .then((rows) => {
        if (!alive) return
        setWebinars(rows)
        if (id && rows.some((w) => w.id === id)) setSelectedId(id)
      })
      .catch((err) => {
        if (alive) setError(err instanceof Error ? err.message : 'Daftar webinar gagal dimuat.')
      })
    return () => { alive = false }
  }, [id])


  return (
    <div className="page">
      <PageHeader
        icon="event"
        title="Webinar Umum"
        subtitle="Belajar film langsung dari Mentor Sineas, terbuka untuk umum tanpa akun. Daftar, bayar, tautan masuk dikirim lewat email."
      />

      {error && <p className="error-box">{error}</p>}
      {webinars === null && !error && <p className="muted">Memuat webinar…</p>}

      {webinars !== null && webinars.length === 0 && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <h2 style={{ marginTop: 0 }}>Belum ada webinar mendatang</h2>
          <p className="muted">
            Webinar umum berikutnya sedang disiapkan. Pantau halaman ini, atau
            hubungi <a href="mailto:admin@sineverse.online">admin@sineverse.online</a>.
          </p>
        </div>
      )}

      <div style={{ display: 'grid', gap: '1rem' }}>
        {webinars?.map((w) => (
          <article key={w.id} className="card" style={{ padding: '1.25rem' }}>
            {w.poster_url && (
              <img
                src={w.poster_url}
                alt=""
                style={{ width: '100%', borderRadius: 12, marginBottom: '1rem', display: 'block' }}
              />
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
              <span className="badge-outline-pass">{formatRupiah(w.price_idr)}</span>
              {w.seats_left !== null && (
                <span className="muted">
                  {w.seats_left > 0 ? `Sisa kuota ${w.seats_left}` : 'Kuota penuh'}
                </span>
              )}
            </div>
            <h2 style={{ margin: '0.6rem 0 0.3rem' }}>{w.title}</h2>
            {w.speaker && <p style={{ margin: '0 0 0.3rem' }}>Pembicara: <strong>{w.speaker}</strong></p>}
            <p className="muted" style={{ margin: '0 0 0.6rem' }}>{formatWebinarDate(w.starts_at)}</p>
            {w.description && <p style={{ whiteSpace: 'pre-wrap' }}>{w.description}</p>}
            {selectedId === w.id ? (
              <WebinarRegisterForm webinar={w} />
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                disabled={w.seats_left === 0}
                onClick={() => setSelectedId(w.id)}
              >
                {w.seats_left === 0 ? 'Kuota Penuh' : 'Daftar Webinar'}
              </button>
            )}
          </article>
        ))}
      </div>

      <p className="muted" style={{ marginTop: '1.25rem' }}>
        Peserta yang hadir menerima sertifikat acara resmi SINEVERSE yang dapat
        dicek di <Link to="/sertifikat/verifikasi">halaman verifikasi sertifikat</Link>.
      </p>
    </div>
  )
}

function WebinarRegisterForm({ webinar }: { webinar: PublicWebinar }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [proofNote, setProofNote] = useState('')
  const [consent, setConsent] = useState(false)
  const [website, setWebsite] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState<{
    already: boolean
    paymentStatus: string
    amountIdr: number
    paymentInstructions: string | null
  } | null>(null)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await registerWebinar({
        webinarId: webinar.id,
        name,
        email,
        whatsapp,
        consent,
        proofNote,
        website,
      })
      setDone(result)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pendaftaran gagal.')
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <div className="notice-box" role="status" style={{ marginTop: '1rem' }}>
        <strong>
          {done.already
            ? 'Email ini sudah terdaftar di webinar ini.'
            : 'Pendaftaran diterima. Cek email kamu untuk konfirmasinya.'}
        </strong>
        {done.amountIdr > 0 && done.paymentStatus === 'menunggu' && (
          <>
            <p>
              Total pembayaran <strong>{formatRupiah(done.amountIdr)}</strong>.
              Status: menunggu konfirmasi admin.
            </p>
            {done.paymentInstructions && (
              <p style={{ whiteSpace: 'pre-wrap' }}>{done.paymentInstructions}</p>
            )}
            <p>
              Setelah membayar, balas email konfirmasi dengan bukti transfer.
              Tautan masuk dikirim admin lewat email setelah pembayaran terkonfirmasi.
            </p>
          </>
        )}
        {done.paymentStatus === 'terkonfirmasi' && (
          <p>Tempatmu terkonfirmasi. Tautan masuk akan dikirim admin lewat email sebelum acara dimulai.</p>
        )}
      </div>
    )
  }

  return (
    <form className="form" onSubmit={handleSubmit} style={{ marginTop: '1rem' }}>
      <p className="muted" style={{ marginTop: 0 }}>
        Form ini untuk umum dewasa dan orang tua/wali. Mohon jangan mengisi
        data anak. Tautan masuk hanya dikirim ke email pendaftar yang
        pembayarannya terkonfirmasi.
      </p>
      <label>
        Nama lengkap
        <input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
      </label>
      <label>
        Email aktif
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
        />
      </label>
      <label>
        Nomor WhatsApp
        <input
          type="tel"
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          required
          autoComplete="tel"
          placeholder="08xxxxxxxxxx"
        />
      </label>
      {webinar.price_idr > 0 && (
        <label>
          Keterangan bukti transfer (bila sudah membayar)
          <textarea
            value={proofNote}
            onChange={(e) => setProofNote(e.target.value)}
            rows={2}
            placeholder="Contoh: transfer BCA atas nama …, tanggal …, jam …"
          />
        </label>
      )}
      {/* Honeypot anti-spam: manusia tidak melihat field ini. */}
      <label style={{ position: 'absolute', left: '-9999px', opacity: 0 }} aria-hidden="true">
        Website
        <input
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
        />
      </label>
      <label className="checkbox-item">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          required
        />
        Saya setuju data ini dipakai untuk pendaftaran webinar, konfirmasi
        pembayaran, pengiriman tautan masuk, dan sertifikat acara.
      </label>
      {error && <p className="error-box">{error}</p>}
      <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
        {busy
          ? 'Mengirim…'
          : webinar.price_idr > 0
            ? `Daftar — ${formatRupiah(webinar.price_idr)}`
            : 'Daftar Gratis'}
      </button>
    </form>
  )
}
