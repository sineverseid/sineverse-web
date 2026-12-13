// Ruang Founder (13 Des 2026): halaman publik pesan Founder.
// Isi dari founder_content kunci ruang_founder {title, body, photo_url},
// diatur Founder lewat Peralatan Founder. CTA menyesuaikan peran:
// tamu = Daftar Gratis, siswa = Lanjut Belajar, mentor = Workspace,
// Founder/admin = Edit Ruang Founder. Dilengkapi quote harian,
// statistik ringkas, Pilihan Founder, dan pengumuman terbaru.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { getDailyQuote, getFounderContent, listFounderPicks } from '../lib/founder'
import { listAnnouncements } from '../lib/announcements'
import type { Announcement, Film } from '../lib/types'

const DEFAULT_TITLE = 'Ruang Founder'
const DEFAULT_BODY =
  'SINEVERSE lahir dari keyakinan sederhana: pelajar Indonesia bisa belajar membuat film secara gratis, dari mana pun mereka berada.\n\nDi sini kamu belajar, berkarya, dan berkolaborasi dengan pembuat film muda dari seluruh Indonesia. Mulai dari kursus pertamamu, lalu tunjukkan karyamu di Etalase.'
const DEFAULT_QUOTE = 'Cerita besarmu dimulai dari satu adegan kecil. Berani mulai, itu separuh filmnya.'
const STATS = [
  { value: '11', label: 'Kursus' },
  { value: '122', label: 'Pelajaran' },
  { value: '2', label: 'Jalur belajar' },
  { value: 'Gratis', label: 'Biaya belajar' },
]

const tgl = (iso: string) => new Date(iso).toLocaleDateString('id-ID', {
  day: 'numeric', month: 'long', year: 'numeric',
})

export default function RuangFounderPage() {
  const { user, profile, profileLoading } = useAuth()
  const [title, setTitle] = useState(DEFAULT_TITLE)
  const [body, setBody] = useState(DEFAULT_BODY)
  const [photo, setPhoto] = useState<string | null>(null)
  const [quote, setQuote] = useState(DEFAULT_QUOTE)
  const [picks, setPicks] = useState<Film[]>([])
  const [announcements, setAnnouncements] = useState<Announcement[]>([])

  useEffect(() => {
    let alive = true
    getFounderContent('ruang_founder')
      .then((v: unknown) => {
        if (!alive || !v || typeof v !== 'object') return
        const rec = v as Record<string, unknown>
        if (typeof rec.title === 'string' && rec.title.trim()) setTitle(rec.title.trim())
        if (typeof rec.body === 'string' && rec.body.trim()) setBody(rec.body.trim())
        if (typeof rec.photo_url === 'string' && rec.photo_url.trim()) setPhoto(rec.photo_url.trim())
      })
      .catch(() => undefined)
    getDailyQuote()
      .then((q) => { if (alive && q?.text) setQuote(q.text) })
      .catch(() => undefined)
    listFounderPicks()
      .then(async (rows) => {
        if (!alive || rows.length === 0) return
        const { data } = await supabase.from('films').select('*')
          .in('id', rows.map((r) => r.film_id))
          .eq('status', 'published').eq('visibility', 'public')
        if (!alive || !data) return
        const byId = new Map((data as Film[]).map((f) => [f.id, f]))
        setPicks(rows.map((r) => byId.get(r.film_id)).filter((f): f is Film => !!f).slice(0, 4))
      })
      .catch(() => undefined)
    listAnnouncements()
      .then((rows) => {
        if (alive) setAnnouncements(rows.filter((a) => a.scope === 'platform').slice(0, 3))
      })
      .catch(() => undefined)
    return () => { alive = false }
  }, [])

  const role = profile?.role
  const cta = !user && !profileLoading
    ? { to: '/register', label: 'Daftar Gratis' }
    : role === 'founder'
      ? { to: '/founder/peralatan', label: 'Edit Ruang Founder' }
      : role === 'admin'
        ? { to: '/admin', label: 'Buka Panel Admin' }
        : role === 'mentor'
          ? { to: '/mentor', label: 'Buka Workspace Mentor' }
          : { to: '/akademi', label: 'Lanjut Belajar' }

  return (
    <div className="page rf-page">
      <section className="rf-hero">
        <div className="rf-hero-text">
          <p className="rf-eyebrow">RUANG FOUNDER</p>
          <h1 className="rf-title">{title}</h1>
          <p className="rf-byline">Arif Hidayat · Founder SINEVERSE</p>
          <blockquote className="rf-quote">“{quote}”</blockquote>
        </div>
        <img className="rf-hero-img" alt="Pelajar Indonesia membuat film bersama"
          src={photo ?? './illustrations/course-11-membuat-film-pertamaku.svg'} />
      </section>

      <section className="rf-stats" aria-label="SINEVERSE dalam angka">
        {STATS.map((s) => (
          <div key={s.label} className="rf-stat">
            <strong>{s.value}</strong>
            <span>{s.label}</span>
          </div>
        ))}
      </section>

      <article className="rf-body">
        {body.split(/\n{2,}/).map((para, i) => (
          <p key={i} className="rf-para">{para}</p>
        ))}
        <p className="rf-sign">— Arif Hidayat, Founder SINEVERSE</p>
      </article>

      {picks.length > 0 ? (
        <section className="rf-section" aria-label="Pilihan Founder">
          <div className="rf-section-head">
            <h2>★ Pilihan Founder</h2>
            <Link to="/showcase">Lihat Etalase ›</Link>
          </div>
          <div className="rf-picks">
            {picks.map((f) => (
              <Link key={f.id} to={`/showcase/${f.id}`} className="rf-pick">
                {f.poster_url
                  ? <img src={f.poster_url} alt="" loading="lazy" />
                  : <span className="rf-pick-noimg" aria-hidden="true">★</span>}
                <strong>{f.title}</strong>
                <span className="rf-pick-badge">★ Pilihan Founder</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {announcements.length > 0 ? (
        <section className="rf-section" aria-label="Pengumuman terbaru">
          <div className="rf-section-head">
            <h2>Pengumuman Terbaru</h2>
            <Link to="/pengumuman">Semua pengumuman ›</Link>
          </div>
          <ul className="rf-ann">
            {announcements.map((a) => (
              <li key={a.id}>
                <Link to="/pengumuman">
                  <strong>{a.title}</strong>
                  <span>{tgl(a.created_at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="rf-cta">
        <Link to={cta.to} className="btn btn-primary rf-cta-btn">{cta.label}</Link>
        <Link to="/showcase" className="btn btn-ghost rf-cta-btn">Lihat Etalase</Link>
      </div>
    </div>
  )
}
