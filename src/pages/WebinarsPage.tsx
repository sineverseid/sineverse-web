// Webinar & Seminar umum SINEVERSE — publik tanpa akun, full online
// (migrasi 133). Tata letak ATM referensi daftar acara: tab kartu/tabel,
// filter pencarian, kartu poster + DETAIL, halaman detail, form daftar
// Model Eksekusi Online terkunci + Syarat & Ketentuan.
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import {
  formatRupiah,
  formatWebinarDate,
  listPublicWebinars,
  registerWebinar,
  type PublicWebinar,
} from '../lib/webinars'

function fmtDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long', year: 'numeric',
  }).format(d)
}
function fmtTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit',
  }).format(d).replace(':', '.') + ' WIB'
}
function rangePill(w: PublicWebinar): string {
  const end = w.ends_at ?? w.starts_at
  return fmtDate(w.starts_at) === fmtDate(end)
    ? fmtDate(w.starts_at)
    : `${fmtDate(w.starts_at)} - ${fmtDate(end)}`
}
function quotaNow(w: PublicWebinar): number | null {
  if (w.quota === null || w.seats_left === null) return null
  return Math.max(0, w.quota - w.seats_left)
}

function Poster({ w, large }: { w: PublicWebinar; large?: boolean }) {
  if (w.poster_url) {
    return <img className={`webinar-poster${large ? ' webinar-poster--large' : ''}`} src={w.poster_url} alt={`Poster ${w.title}`} />
  }
  return (
    <div className={`webinar-poster webinar-poster--fallback${large ? ' webinar-poster--large' : ''}`} aria-hidden="true">
      <span className="webinar-poster-brand">SINEVERSE</span>
      <span className="webinar-poster-kind">WEBINAR &amp; SEMINAR ONLINE</span>
      <span className="webinar-poster-title">{w.title}</span>
      <span className="webinar-poster-meta">{fmtDate(w.starts_at)} · {fmtTime(w.starts_at)}</span>
    </div>
  )
}

export default function WebinarsPage() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const [webinars, setWebinars] = useState<PublicWebinar[] | null>(null)
  const [error, setError] = useState('')
  const [view, setView] = useState<'kartu' | 'tabel'>('kartu')
  const [query, setQuery] = useState('')

  useEffect(() => {
    let alive = true
    listPublicWebinars()
      .then((rows) => { if (alive) setWebinars(rows) })
      .catch((err) => {
        if (alive) setError(err instanceof Error ? err.message : 'Daftar webinar gagal dimuat.')
      })
    return () => { alive = false }
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!webinars) return []
    if (!q) return webinars
    return webinars.filter((w) =>
      [w.title, w.speaker, w.description].join(' ').toLowerCase().includes(q))
  }, [webinars, query])

  const selected = id ? webinars?.find((w) => w.id === id) : undefined
  const isRegister = location.pathname.endsWith('/daftar')

  if (id && webinars !== null) {
    if (!selected) {
      return (
        <div className="page">
          <PageHeader icon="event" title="Webinar tidak ditemukan" subtitle="Acara ini mungkin sudah ditutup atau tautannya berubah." />
          <Link className="btn btn-primary" to="/webinar">Lihat Daftar Webinar &amp; Seminar</Link>
        </div>
      )
    }
    return isRegister
      ? <RegisterView webinar={selected} />
      : <DetailView webinar={selected} />
  }

  return (
    <div className="page webinar-page">
      <PageHeader
        icon="event"
        title="Daftar Webinar & Seminar"
        subtitle="Full online, terbuka untuk umum tanpa akun. Daftar, bayar, tautan masuk dikirim lewat email."
      />
      {error && <p className="error-box">{error}</p>}

      <div className="webinar-tabs" role="tablist" aria-label="Tampilan daftar acara">
        <button type="button" role="tab" aria-selected={view === 'kartu'}
          className={view === 'kartu' ? 'is-active' : ''} onClick={() => setView('kartu')}>
          TAMPILAN KARTU
        </button>
        <button type="button" role="tab" aria-selected={view === 'tabel'}
          className={view === 'tabel' ? 'is-active' : ''} onClick={() => setView('tabel')}>
          TAMPILAN TABEL
        </button>
      </div>

      <div className="webinar-filter card">
        <h2>Filter Pencarian</h2>
        <label>
          Pencarian
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari judul, pembicara, atau topik…" />
        </label>
      </div>

      {webinars === null && !error && <p className="muted">Memuat webinar…</p>}
      {webinars !== null && filtered.length === 0 && (
        <div className="card webinar-empty">
          <h2>{query ? 'Tidak ada acara yang cocok' : 'Belum ada webinar mendatang'}</h2>
          <p className="muted">
            {query
              ? 'Coba kata pencarian lain.'
              : <>Webinar &amp; seminar berikutnya sedang disiapkan. Pantau halaman ini, atau hubungi <a href="mailto:admin@sineverse.online">admin@sineverse.online</a>.</>}
          </p>
        </div>
      )}

      {view === 'kartu' ? (
        <div className="webinar-grid">
          {filtered.map((w) => (
            <article key={w.id} className="card webinar-card">
              <Poster w={w} />
              <div className="webinar-card-body">
                <h2>{w.title}</h2>
                <span className="webinar-date-pill">{rangePill(w)}</span>
                <p><strong>Mulai :</strong> {formatWebinarDate(w.starts_at)}</p>
                <p><strong>Selesai :</strong> {w.ends_at ? formatWebinarDate(w.ends_at) : formatWebinarDate(w.starts_at)}</p>
                <p><strong>Harga :</strong> {formatRupiah(w.price_idr)} · <strong>Online</strong></p>
                <p><strong>Kuota :</strong> {w.quota === null ? 'Terbuka' : `${w.quota} peserta`}
                  {w.seats_left !== null && <> · Sisa {w.seats_left}</>}</p>
                <button type="button" className="btn btn-primary btn-block"
                  onClick={() => navigate(`/webinar/${w.id}`)}>
                  👁 DETAIL
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="card webinar-table-wrap">
          <table className="webinar-table">
            <thead>
              <tr><th>Acara</th><th>Jadwal</th><th>Harga</th><th>Kuota</th><th aria-label="Aksi" /></tr>
            </thead>
            <tbody>
              {filtered.map((w) => (
                <tr key={w.id}>
                  <td><strong>{w.title}</strong>{w.speaker && <span className="muted"> · {w.speaker}</span>}</td>
                  <td>{rangePill(w)}<br /><span className="muted">{fmtTime(w.starts_at)}</span></td>
                  <td>{formatRupiah(w.price_idr)}</td>
                  <td>{w.seats_left === null ? 'Terbuka' : `Sisa ${w.seats_left}`}</td>
                  <td>
                    <button type="button" className="btn btn-primary"
                      onClick={() => navigate(`/webinar/${w.id}`)}>DETAIL</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="muted webinar-note">
        Peserta yang hadir menerima sertifikat acara resmi SINEVERSE yang dapat
        dicek di <Link to="/sertifikat/verifikasi">halaman verifikasi sertifikat</Link>.
      </p>
    </div>
  )
}

function DetailView({ webinar: w }: { webinar: PublicWebinar }) {
  const navigate = useNavigate()
  const [tab, setTab] = useState<'acara' | 'poster'>('acara')
  const now = quotaNow(w)
  const full = w.seats_left === 0
  return (
    <div className="page webinar-page">
      <Link to="/webinar" className="webinar-back">← Daftar Webinar &amp; Seminar</Link>
      <Poster w={w} large />
      <p className="webinar-organizer">Diselenggarakan Oleh <strong>SINEVERSE</strong></p>

      <div className="webinar-tabs" role="tablist" aria-label="Detail acara">
        <button type="button" role="tab" aria-selected={tab === 'acara'}
          className={tab === 'acara' ? 'is-active' : ''} onClick={() => setTab('acara')}>Acara</button>
        <button type="button" role="tab" aria-selected={tab === 'poster'}
          className={tab === 'poster' ? 'is-active' : ''} onClick={() => setTab('poster')}>Poster</button>
      </div>

      {tab === 'poster' ? (
        <Poster w={w} large />
      ) : (
        <>
          <section className="card webinar-detail-card">
            <h2>Nama Acara</h2>
            <p className="webinar-detail-title">{w.title}</p>
            <div className="webinar-quota-grid">
              <div><span>Kuota</span><strong>{w.quota ?? 'Terbuka'}</strong></div>
              <div><span>Kuota Saat Ini</span><strong>{now ?? '—'}</strong></div>
              <div><span>Sisa Kuota</span><strong>{w.seats_left ?? 'Terbuka'}</strong></div>
            </div>
          </section>

          <section className="card webinar-detail-card">
            <h2>Jadwal</h2>
            <p><strong>Tanggal Acara :</strong> {formatWebinarDate(w.starts_at)}
              {w.ends_at && <> — {formatWebinarDate(w.ends_at)}</>}</p>
            <p><strong>Batas Daftar &amp; Bayar :</strong> {formatWebinarDate(w.starts_at)} (sebelum acara dimulai)</p>
            <p><strong>Tempat :</strong> Online — tautan masuk dikirim lewat email setelah pembayaran terkonfirmasi.</p>
          </section>

          <section className="card webinar-detail-card">
            <h2>Sumber / Pembicara</h2>
            <p>{w.speaker || 'Mentor Sineas'}</p>
            <h2>Deskripsi</h2>
            <p style={{ whiteSpace: 'pre-wrap' }}>{w.description || 'Webinar & seminar online SINEVERSE untuk umum.'}</p>
          </section>

          <section className="card webinar-detail-card">
            <h2>Harga Tiket Online</h2>
            <p className="webinar-price">{formatRupiah(w.price_idr)}</p>
            <button type="button" className="btn btn-primary btn-block" disabled={full}
              onClick={() => navigate(`/webinar/${w.id}/daftar`)}>
              {full ? 'KUOTA PENUH' : 'DAFTAR'}
            </button>
          </section>
        </>
      )}
    </div>
  )
}

function RegisterView({ webinar: w }: { webinar: PublicWebinar }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [proofNote, setProofNote] = useState('')
  const [agree, setAgree] = useState(false)
  const [consent, setConsent] = useState(false)
  const [website, setWebsite] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState<{
    already: boolean; paymentStatus: string; amountIdr: number; paymentInstructions: string | null
  } | null>(null)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!agree) { setError('Centang persetujuan Syarat & Ketentuan dulu.'); return }
    setBusy(true); setError('')
    try {
      setDone(await registerWebinar({
        webinarId: w.id, name, email, whatsapp, consent, proofNote, website,
      }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pendaftaran gagal.')
    } finally { setBusy(false) }
  }

  return (
    <div className="page webinar-page">
      <Link to={`/webinar/${w.id}`} className="webinar-back">← Detail Acara</Link>
      <PageHeader icon="event" title="Daftar Acara" subtitle="Full online. Isi data, lalu pembayaran manual dikonfirmasi admin." />

      {done ? (
        <div className="notice-box" role="status">
          <strong>{done.already
            ? 'Email ini sudah terdaftar di acara ini.'
            : 'Pendaftaran diterima. Cek email kamu untuk konfirmasinya.'}</strong>
          {done.amountIdr > 0 && done.paymentStatus === 'menunggu' && (
            <>
              <p>Total pembayaran <strong>{formatRupiah(done.amountIdr)}</strong>. Status: menunggu konfirmasi admin.</p>
              {done.paymentInstructions && <p style={{ whiteSpace: 'pre-wrap' }}>{done.paymentInstructions}</p>}
              <p>Setelah membayar, balas email konfirmasi dengan bukti transfer. Tautan masuk dikirim admin lewat email setelah pembayaran terkonfirmasi.</p>
            </>
          )}
          {done.paymentStatus === 'terkonfirmasi' && (
            <p>Tempatmu terkonfirmasi. Tautan masuk akan dikirim admin lewat email sebelum acara dimulai.</p>
          )}
        </div>
      ) : (
        <form className="form webinar-register" onSubmit={handleSubmit}>
          <section className="card webinar-detail-card">
            <p className="webinar-detail-title">{w.title} <span aria-hidden="true">☑</span></p>
            <label>
              Model Eksekusi *
              <input value="Online" readOnly aria-readonly="true" />
            </label>
            <label>
              Harga (Hanya Baca)
              <input value={formatRupiah(w.price_idr)} readOnly aria-readonly="true" />
            </label>
          </section>

          <label>
            Total Harga (Hanya Baca)
            <input value={formatRupiah(w.price_idr)} readOnly aria-readonly="true" />
          </label>

          <section className="card webinar-detail-card">
            <h2>Syarat &amp; Ketentuan</h2>
            <ol className="webinar-terms">
              <li>Bersedia mengikuti aturan dan ketentuan selama pelaksanaan acara SINEVERSE.</li>
              <li>Bersedia hadir online sesuai jadwal dan melakukan presensi kehadiran pada hari H acara.</li>
              <li>Siap menerima konsekuensi apabila tidak mengikuti poin 1 dan 2, yaitu tidak akan mendapatkan sertifikat pada acara ini.</li>
            </ol>
            <label className="checkbox-item">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} required />
              Setuju dengan Syarat &amp; Ketentuan
            </label>
          </section>

          <p className="muted">
            Form ini untuk umum dewasa dan orang tua/wali. Mohon jangan mengisi data anak.
          </p>
          <label>Nama lengkap
            <input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
          </label>
          <label>Email aktif
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          </label>
          <label>Nomor WhatsApp
            <input type="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)}
              required autoComplete="tel" placeholder="08xxxxxxxxxx" />
          </label>
          {w.price_idr > 0 && (
            <label>Keterangan bukti transfer (bila sudah membayar)
              <textarea value={proofNote} onChange={(e) => setProofNote(e.target.value)} rows={2}
                placeholder="Contoh: transfer atas nama …, tanggal …, jam …" />
            </label>
          )}
          <label style={{ position: 'absolute', left: '-9999px', opacity: 0 }} aria-hidden="true">
            Website
            <input value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" />
          </label>
          <label className="checkbox-item">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} required />
            Saya setuju data ini dipakai untuk pendaftaran acara, konfirmasi pembayaran,
            pengiriman tautan masuk, dan sertifikat acara.
          </label>
          {error && <p className="error-box">{error}</p>}
          <button type="submit" className="btn btn-primary webinar-kirim" disabled={busy || !agree}>
            {busy ? 'Mengirim…' : 'KIRIM'}
          </button>
        </form>
      )}
    </div>
  )
}
