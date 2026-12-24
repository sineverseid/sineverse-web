// Portofolio publik siswa (migrasi 221) — sesuai mockup 24 Des 2026.
// Data hanya dari RPC get_public_portfolio(slug): tampil hanya bila
// siswa memilih tampil; Sineas Cilik nama depan saja tanpa sekolah/foto.
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import QrCode from '../components/QrCode'
import SignedImg from '../components/SignedImg'
import { supabase } from '../lib/supabase'
import { fmtDateOnly } from '../lib/guarded'

interface PublicPortfolio {
  slug: string
  jenjang: 'smp' | 'sma_smk'
  name: string
  photo_url: string | null
  city: string | null
  province: string | null
  bio: string | null
  stats: { films: number; courses_done: number; certificates: number }
  films: {
    id: string
    title: string
    description: string | null
    poster_url: string | null
    film_url: string | null
    trailer_url: string | null
    created_at: string
  }[]
  certificates: { serial: string; type: string; program_name: string | null; issued_at: string }[]
  badges: { badge_key: string; earned_at: string }[]
  items: { kind: string; title: string; description: string | null }[]
}

const BADGE_LABELS: Record<string, string> = {
  'mata-film': 'Mata Film',
  'penulis-cerita': 'Penulis Cerita',
  'juru-kamera-hp': 'Juru Kamera HP',
  'penyunting-hebat': 'Penyunting Hebat',
  'pembuat-film': 'Pembuat Film',
  'film-pertamaku-selesai': 'Film Pertamaku Selesai',
}

const CERT_LABELS: Record<string, string> = {
  course: 'Sertifikat Kursus',
  exam: 'Sertifikat Ujian Kompetensi',
  work: 'Sertifikat Karya',
  mentor: 'Sertifikat Mentor Sineas',
  academy: 'Sertifikat Akademi',
  event: 'Sertifikat Acara',
  graduation: 'Sertifikat Kelulusan',
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export default function PublicPortfolioPage() {
  const { slug } = useParams<{ slug: string }>()
  const [data, setData] = useState<PublicPortfolio | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'missing' | 'error'>('loading')
  const [photoBroken, setPhotoBroken] = useState(false)
  const [shared, setShared] = useState(false)

  useEffect(() => {
    if (!slug) return
    let cancelled = false
    void supabase.rpc('get_public_portfolio', { p_slug: slug }).then(({ data: row, error }) => {
      if (cancelled) return
      if (error) {
        setState('error')
        return
      }
      if (!row) {
        setState('missing')
        return
      }
      setData(row as PublicPortfolio)
      setState('ok')
    })
    return () => {
      cancelled = true
    }
  }, [slug])

  if (state === 'loading') return <div className="page"><p className="muted">Memuat portofolio…</p></div>
  if (state === 'error') return <div className="page"><p className="error-box">Gagal memuat portofolio. Coba lagi nanti.</p></div>
  if (state === 'missing' || !data) {
    return (
      <div className="page">
        <p className="empty">Portofolio tidak ditemukan atau sedang disembunyikan pemiliknya.</p>
        <Link to="/">Kembali ke Beranda</Link>
      </div>
    )
  }

  const isSmp = data.jenjang === 'smp'
  const place = [data.city, data.province && !/^\d+$/.test(data.province) ? data.province : null].filter(Boolean).join(', ')
  const verifyBase = `${window.location.origin}${window.location.pathname}#/sertifikat/verifikasi`

  return (
    <div className="page pub-portfolio">
      <section className="pub-hero">
        <div className="pub-prof">
          {data.photo_url && !photoBroken ? (
            <SignedImg src={data.photo_url} alt="" className="pub-avatar-img" onError={() => setPhotoBroken(true)} />
          ) : (
            <div className="pub-avatar" aria-hidden="true">{initials(data.name)}</div>
          )}
          <div>
            <p className="pub-eyebrow">PORTOFOLIO SISWA · {isSmp ? 'SINEAS CILIK' : 'SINEAS MUDA'}</p>
            <h1>{data.name}</h1>
            <p className="pub-meta">
              {isSmp ? 'Pelajar SMP' : 'Pelajar SMA/SMK'}
              {place ? ` · ${place}` : ''}
              {data.bio ? <><br />{data.bio}</> : null}
            </p>
          </div>
        </div>
        <div className="pub-stats">
          <div className="pub-stat"><b>{data.stats.films}</b><span>Film karya</span></div>
          <div className="pub-stat"><b>{data.stats.courses_done}</b><span>Kursus selesai</span></div>
          <div className="pub-stat"><b>{data.stats.certificates}</b><span>Sertifikat QR</span></div>
        </div>
        <div className="pub-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              void navigator.clipboard?.writeText(window.location.href)
              setShared(true)
            }}
          >
            {shared ? 'Tautan Disalin' : 'Bagikan Portofolio'}
          </button>
          <a className="btn btn-ghost pub-ghost" href="#/sertifikat/verifikasi">Verifikasi Sertifikat</a>
        </div>
        <p className="pub-privacy">
          Halaman ini tampil karena siswa memilih menampilkannya. Siswa bisa menyembunyikannya kapan saja dari profil.
        </p>
      </section>

      <h2 className="pub-sec">Film Karya</h2>
      <p className="pub-sub">Karya publik siswa di SINEVERSE.</p>
      {data.films.length === 0 ? (
        <p className="empty">Belum ada film publik.</p>
      ) : (
        <div className="pub-grid">
          {data.films.map((f) => (
            <article className="pub-card" key={f.id}>
              <Link to={`/showcase/${f.id}`} className="pub-thumb">
                {f.poster_url ? (
                  <SignedImg src={f.poster_url} alt="" />
                ) : (
                  <span className="pub-thumb-empty" aria-hidden="true">▶</span>
                )}
                <span className="pub-play" aria-hidden="true"><span>▶</span></span>
              </Link>
              <div className="pub-body">
                <span className="pub-tag">FILM KARYA</span>
                <h3>{f.title}</h3>
                {f.description && <p>{f.description}</p>}
              </div>
            </article>
          ))}
        </div>
      )}

      {data.items.length > 0 && (
        <>
          <h2 className="pub-sec">Karya &amp; Prestasi</h2>
          <div className="pub-grid">
            {data.items.map((it, i) => (
              <article className="pub-card" key={`${it.title}-${i}`}>
                <div className="pub-body">
                  <span className="pub-tag">{it.kind.toUpperCase()}</span>
                  <h3>{it.title}</h3>
                  {it.description && <p>{it.description}</p>}
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      <div className="pub-split">
        <div>
          <h2 className="pub-sec">Sertifikat Terverifikasi</h2>
          <p className="pub-sub">Scan QR untuk cek keaslian di sineverse.online.</p>
          {data.certificates.length === 0 ? (
            <p className="empty">Belum ada sertifikat.</p>
          ) : (
            data.certificates.map((c) => (
              <section className="pub-cert" key={c.serial}>
                <div className="pub-certhead">
                  <div className="pub-qr">
                    <QrCode value={`${verifyBase}?serial=${encodeURIComponent(c.serial)}`} size={96} />
                  </div>
                  <div>
                    <span className="pub-asli">✓ ASLI</span>
                    <h3>{c.program_name ?? CERT_LABELS[c.type] ?? 'Sertifikat SINEVERSE'}</h3>
                    <p>No. {c.serial} · Terbit {fmtDateOnly(c.issued_at)}</p>
                  </div>
                </div>
              </section>
            ))
          )}
        </div>
        <div>
          <h2 className="pub-sec">Badge</h2>
          <p className="pub-sub">Pencapaian selama belajar.</p>
          {data.badges.length === 0 ? (
            <p className="empty">Belum ada badge.</p>
          ) : (
            <div className="pub-badges">
              {data.badges.map((b) => (
                <span className="pub-badge" key={`${b.badge_key}-${b.earned_at}`}>
                  <i aria-hidden="true">★</i>
                  {BADGE_LABELS[b.badge_key] ?? b.badge_key}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
