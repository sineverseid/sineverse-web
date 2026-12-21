import { useEffect, useState } from 'react'
import { getDailyQuote } from '../lib/founder'

/** Pesan Founder (founder_content daily_quote).
    Sembunyi bila belum diisi Founder. */
export default function DailyQuoteCard({ variant = 'guest' }: { variant?: 'guest' | 'muda' } = {}) {
  const [quote, setQuote] = useState<{ text: string; author: string } | null>(
    variant === 'muda'
      ? {
          text: 'Film pertamamu tidak harus sempurna. Yang penting kamu berani mulai, menyelesaikannya, lalu belajar dari hasilnya.',
          author: 'Arif Hidayat, Founder SINEVERSE',
        }
      : null,
  )
  useEffect(() => {
    if (variant === 'muda') return
    let alive = true
    getDailyQuote()
      .then((v: unknown) => {
        if (!alive || !v || typeof v !== 'object') return
        const rec = v as Record<string, unknown>
        const text = typeof rec.text === 'string' ? rec.text.trim() : ''
        if (text) {
          setQuote({ text, author: typeof rec.author === 'string' ? rec.author.trim() : '' })
        }
      })
      .catch(() => undefined)
    return () => { alive = false }
  }, [])
  if (!quote) return null
  return (
    <figure
      style={{
        margin: '0 0 1rem', padding: '1rem 1.15rem', borderRadius: 16,
        background: 'linear-gradient(120deg, #172438 55%, #14532d 130%)', color: '#fff',
      }}
      aria-label={variant === 'muda' ? 'Semangat hari ini, pesan Founder' : 'Kenapa SINEVERSE ada, pesan Founder'}
    >
      <figcaption style={{
        fontSize: '.68rem', fontWeight: 800, letterSpacing: '.16em',
        color: '#A3E6C4', marginBottom: '.4rem',
      }}>
        {variant === 'muda' ? 'SEMANGAT HARI INI' : 'KENAPA SINEVERSE ADA'}
      </figcaption>
      <blockquote style={{ margin: 0, fontSize: '1.05rem', lineHeight: 1.55, fontWeight: 700 }}>
        “{quote.text}”
      </blockquote>
      {quote.author ? (
        <p style={{ margin: '.45rem 0 0', color: '#c9d6e4', fontSize: '.88rem' }}>— {quote.author}</p>
      ) : null}
    </figure>
  )
}
