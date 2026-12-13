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
    <div className="page">
      <section
        style={{
          background: 'linear-gradient(120deg, #172438 55%, #14532d 130%)',
          color: '#fff',
          borderRadius: 16,
          padding: '1.6rem 1.35rem',
          marginBottom: '1.1rem',
        }}
      >
        <p style={{
          margin: '0 0 .35rem', fontSize: '.7rem', fontWeight: 800,
          letterSpacing: '.18em', color: '#A3E6C4',
        }}>
          RUANG FOUNDER
        </p>
        <h1 style={{ margin: 0, color: '#fff', fontSize: '1.7rem', lineHeight: 1.2 }}>{title}</h1>
        <p style={{ margin: '.7rem 0 0', color: '#c9d6e4', fontWeight: 700 }}>
          Arif Hidayat · Founder SINEVERSE
        </p>
      </section>

      <article style={{ maxWidth: '42rem' }}>
        {body.split(/\n{2,}/).map((para, i) => (
          <p key={i} style={{ lineHeight: 1.75, fontSize: '1rem', whiteSpace: 'pre-line' }}>
            {para}
          </p>
        ))}
        <p style={{ fontWeight: 800, color: '#16865E' }}>— Arif Hidayat, Founder SINEVERSE</p>
      </article>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.6rem', marginTop: '1.2rem' }}>
        <Link to="/register" className="btn btn-primary">Daftar Gratis</Link>
        <Link to="/showcase" className="btn btn-ghost">Lihat Etalase</Link>
      </div>
    </div>
  )
}
