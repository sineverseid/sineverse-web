// Ruang Founder (13 Des 2026): halaman publik pesan Founder.
// Isi dari founder_content kunci ruang_founder {title, body},
// diatur Founder lewat Peralatan Founder di dashboard.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getFounderContent } from '../lib/founder'

const DEFAULT_TITLE = 'Ruang Founder'
const DEFAULT_BODY =
  'SINEVERSE lahir dari keyakinan sederhana: pelajar Indonesia bisa belajar membuat film secara gratis, dari mana pun mereka berada.\n\nDi sini kamu belajar, berkarya, dan berkolaborasi dengan pembuat film muda dari seluruh Indonesia. Mulai dari kursus pertamamu, lalu tunjukkan karyamu di Etalase.'

export default function RuangFounderPage() {
  const [title, setTitle] = useState(DEFAULT_TITLE)
  const [body, setBody] = useState(DEFAULT_BODY)

  useEffect(() => {
    let alive = true
    getFounderContent('ruang_founder')
      .then((v: unknown) => {
        if (!alive || !v || typeof v !== 'object') return
        const rec = v as Record<string, unknown>
        if (typeof rec.title === 'string' && rec.title.trim()) setTitle(rec.title.trim())
        if (typeof rec.body === 'string' && rec.body.trim()) setBody(rec.body.trim())
      })
      .catch(() => undefined)
    return () => { alive = false }
  }, [])

  return (
    <div className="page rf-page">
      <section className="rf-hero">
        <p className="rf-eyebrow">RUANG FOUNDER</p>
        <h1 className="rf-title">{title}</h1>
        <p className="rf-byline">Arif Hidayat · Founder SINEVERSE</p>
      </section>

      <article className="rf-body">
        {body.split(/\n{2,}/).map((para, i) => (
          <p key={i} className="rf-para">{para}</p>
        ))}
        <p className="rf-sign">— Arif Hidayat, Founder SINEVERSE</p>
      </article>

      <div className="rf-cta">
        <Link to="/register" className="btn btn-primary rf-cta-btn">Daftar Gratis</Link>
        <Link to="/showcase" className="btn btn-ghost rf-cta-btn">Lihat Etalase</Link>
      </div>
    </div>
  )
}
