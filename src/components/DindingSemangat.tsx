// SINEVERSE — Dinding Semangat di landing (migrasi 218, mockup pilihan 3
// kartu geser + pilihan Umum, disetujui Arif 23 Des 2026).
// Tanpa akun/email/nomor HP. Pesan langsung tampil setelah lolos filter.
// Kartu contoh tidak dikarang: bila belum ada pesan tampil, yang muncul
// ajakan jujur untuk jadi yang pertama.
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import {
  DINDING_CATEGORIES,
  fetchDindingSemangat,
  reportDindingSemangat,
  submitDindingSemangat,
} from '../lib/dindingSemangat'
import type { DindingCard, DindingCategory } from '../lib/dindingSemangat'
import { friendlyError } from '../lib/friendlyError'

const CARD_GRADIENTS = [
  'linear-gradient(150deg,#16865E,#0e5c40)',
  'linear-gradient(150deg,#172438,#24365a)',
  'linear-gradient(150deg,#E4572E,#b93c17)',
  'linear-gradient(150deg,#6C4AB6,#4a2f86)',
]

export default function DindingSemangat() {
  const [cards, setCards] = useState<DindingCard[]>([])
  const [active, setActive] = useState(0)
  const [reported, setReported] = useState<Set<string>>(new Set())
  const rowRef = useRef<HTMLDivElement>(null)

  const [name, setName] = useState('')
  const [category, setCategory] = useState<DindingCategory>('Pelajar SMA/SMK')
  const [message, setMessage] = useState('')
  const [anonymous, setAnonymous] = useState(false)
  const [sending, setSending] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Honeypot anti-bot: manusia tidak melihat/mengisinya.
  const [website, setWebsite] = useState('')

  useEffect(() => {
    let alive = true
    void fetchDindingSemangat()
      .then((rows) => {
        if (alive) setCards(rows)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [])

  function onRowScroll() {
    const row = rowRef.current
    if (!row || cards.length === 0) return
    const first = row.querySelector<HTMLElement>('.dinding-card')
    if (!first) return
    const step = first.offsetWidth + 14
    setActive(
      Math.min(cards.length - 1, Math.max(0, Math.round(row.scrollLeft / step))),
    )
  }

  async function onReport(card: DindingCard) {
    if (reported.has(card.id)) return
    setReported((prev) => new Set(prev).add(card.id))
    try {
      await reportDindingSemangat(card.id)
    } catch {
      // Laporan gagal terkirim: kembalikan tombolnya.
      setReported((prev) => {
        const next = new Set(prev)
        next.delete(card.id)
        return next
      })
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (sending) return
    setError(null)
    setNotice(null)
    if (website.trim() !== '') {
      // Bot mengisi honeypot: pura-pura berhasil, tidak dikirim.
      setNotice('Terima kasih! Pesanmu langsung tampil di sini.')
      return
    }
    if (!anonymous && name.trim() === '') {
      setError('Isi nama panggilan singkat, atau pilih tampil sebagai anonim.')
      return
    }
    if (message.trim().length < 3) {
      setError('Tulis pesan semangatmu dulu.')
      return
    }
    setSending(true)
    try {
      await submitDindingSemangat({
        name: name.trim(),
        category,
        message: message.trim(),
        anonymous,
      })
      setNotice(
        'Terima kasih! Pesanmu sudah tampil di Dinding Semangat.',
      )
      setMessage('')
      setCards(await fetchDindingSemangat())
      setActive(0)
      rowRef.current?.scrollTo({ left: 0, behavior: 'smooth' })
    } catch (err) {
      setError(friendlyError(err, 'Pesan gagal terkirim. Coba lagi nanti.'))
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="landing-dinding" aria-label="Dinding Semangat">
      <span className="dinding-pill">TANPA BUAT AKUN</span>
      <h2>
        Semangat dari
        <br />
        pelajar Indonesia
      </h2>
      <p className="dinding-sub">
        Geser kartunya. Kamu juga bisa tampil di sini tanpa daftar, pesan
        langsung tampil di sini.
      </p>

      {cards.length > 0 ? (
        <>
          <div
            className="dinding-row"
            ref={rowRef}
            onScroll={onRowScroll}
            aria-label="Kartu semangat, geser untuk melihat lainnya"
          >
            {cards.map((card, i) => (
              <article
                key={card.id}
                className="dinding-card"
                style={{ background: CARD_GRADIENTS[i % CARD_GRADIENTS.length] }}
              >
                <span className="dinding-quote" aria-hidden="true">
                  &ldquo;
                </span>
                <p>{card.message}</p>
                <strong>{card.display_name}</strong>
                <small>
                  {card.category} ·{' '}
                  {reported.has(card.id) ? (
                    'Sudah dilaporkan'
                  ) : (
                    <button
                      type="button"
                      className="dinding-report"
                      onClick={() => void onReport(card)}
                    >
                      Laporkan
                    </button>
                  )}
                </small>
              </article>
            ))}
          </div>
          <div className="dinding-dots" aria-hidden="true">
            {cards.slice(0, 8).map((card, i) => (
              <i key={card.id} className={i === active ? 'on' : ''} />
            ))}
          </div>
          <p className="dinding-swipe">Geser untuk lihat lainnya ›</p>
        </>
      ) : (
        <div className="dinding-row">
          <article
            className="dinding-card"
            style={{ background: CARD_GRADIENTS[0] }}
          >
            <span className="dinding-quote" aria-hidden="true">
              &ldquo;
            </span>
            <p>
              Dinding ini masih kosong. Jadilah yang pertama menulis
              semangat untuk pelajar Indonesia.
            </p>
            <strong>SINEVERSE</strong>
            <small>Menunggu pesan pertamamu</small>
          </article>
        </div>
      )}

      <form className="dinding-form" onSubmit={(e) => void onSubmit(e)}>
        <h3>Tulis semangatmu</h3>
        <p className="dinding-form-sub">
          Cukup nama panggilan dan pesan singkat, maks 280 karakter.
        </p>
        {notice && <p className="notice-box">{notice}</p>}
        {error && <p className="error-box">{error}</p>}
        <label htmlFor="dinding-name">Nama panggilan</label>
        <input
          id="dinding-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          placeholder="Nama panggilanmu"
          autoComplete="off"
          disabled={anonymous}
        />
        <span className="dinding-label" id="dinding-category-label">
          Kamu siapa?
        </span>
        <div
          className="dinding-chips"
          role="group"
          aria-labelledby="dinding-category-label"
        >
          {DINDING_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`dinding-chip${cat === category ? ' on' : ''}`}
              aria-pressed={cat === category}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
        <label htmlFor="dinding-message">Pesan semangat</label>
        <textarea
          id="dinding-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={280}
          placeholder="Tulis semangatmu untuk pelajar Indonesia…"
        />
        <p className="dinding-count">{message.length}/280</p>
        <label className="dinding-anon">
          <input
            type="checkbox"
            checked={anonymous}
            onChange={(e) => setAnonymous(e.target.checked)}
          />
          <span>Tampilkan sebagai anonim</span>
        </label>
        <input
          type="text"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="dinding-honeypot"
        />
        <button type="submit" className="dinding-btn" disabled={sending}>
          {sending ? 'Mengirim…' : 'Kirim Semangat'}
        </button>
        <p className="dinding-note">
          Tanpa akun, tanpa email, tanpa nomor HP. Jangan tulis data pribadi.
        </p>
      </form>
    </section>
  )
}
