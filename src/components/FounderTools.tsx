// Peralatan Founder (13 Des 2026): pengumuman, catatan badge SMP,
// quote harian, Ruang Founder, dan unduh laporan dashboard.
// Semua tulis lewat lib/founder (gerbang is_founder() di server).
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  createFounderAnnouncement,
  downloadFounderCsv,
  downloadFounderPdf,
  getBadgeNotes,
  getFounderContent,
  getFounderReport,
  saveFounderContent,
} from '../lib/founder'
import { SMP_BADGE_CATALOG, SMP_BADGE_FOUNDER_NOTES } from '../lib/smpBadges'
import { friendlyError } from '../lib/friendlyError'
import Icon from './icons'

type Tab = 'pengumuman' | 'badge' | 'quote' | 'ruang' | 'laporan'
type Audience = 'semua' | 'siswa' | 'mentor'

const TABS: { key: Tab; label: string }[] = [
  { key: 'pengumuman', label: 'Pengumuman' },
  { key: 'badge', label: 'Catatan Badge' },
  { key: 'quote', label: 'Quote Harian' },
  { key: 'ruang', label: 'Ruang Founder' },
  { key: 'laporan', label: 'Laporan' },
]

/** Sebagian helper lib mengembalikan { error }, sebagian melempar. */
function checkResult(res: unknown): void {
  if (res && typeof res === 'object' && 'error' in res) {
    const err = (res as { error: unknown }).error
    if (err) throw err
  }
}

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {}
}
const asText = (v: unknown) => (typeof v === 'string' ? v : '')

const tabBtn = (active: boolean): React.CSSProperties => ({
  cursor: 'pointer',
  font: 'inherit',
  fontWeight: 800,
  minHeight: 44,
  whiteSpace: 'nowrap',
  borderRadius: 999,
  border: `1px solid ${active ? '#16865E' : 'var(--light-grey)'}`,
  background: active ? '#16865E' : '#F5F7FA',
  color: active ? '#fff' : '#172438',
})

export default function FounderTools({
  dashboard,
  onBadgeNotesSaved,
  onlyTab,
}: {
  dashboard?: unknown
  onBadgeNotesSaved?: (notes: Record<string, string>) => void
  /** Halaman khusus satu fungsi: tab lain disembunyikan. */
  onlyTab?: Tab
}) {
  const [tab, setTab] = useState<Tab>(onlyTab ?? 'pengumuman')
  const [busy, setBusy] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null)

  const [annTitle, setAnnTitle] = useState('')
  const [annBody, setAnnBody] = useState('')
  const [annAudience, setAnnAudience] = useState<Audience>('semua')

  const [notes, setNotes] = useState<Record<string, string>>({ ...SMP_BADGE_FOUNDER_NOTES })
  const [quoteText, setQuoteText] = useState('')
  const [quoteAuthor, setQuoteAuthor] = useState('')
  const [ruangTitle, setRuangTitle] = useState('Ruang Founder')
  const [ruangBody, setRuangBody] = useState('')

  useEffect(() => {
    let alive = true
    getBadgeNotes()
      .then((v: unknown) => {
        if (!alive) return
        const rec = asRecord(v)
        setNotes((cur) => {
          const next = { ...cur }
          for (const b of SMP_BADGE_CATALOG) {
            const t = asText(rec[b.key]).trim()
            if (t) next[b.key] = t
          }
          return next
        })
      })
      .catch(() => undefined)
    getFounderContent('daily_quote')
      .then((v: unknown) => {
        if (!alive) return
        const rec = asRecord(v)
        setQuoteText(asText(rec.text))
        setQuoteAuthor(asText(rec.author))
      })
      .catch(() => undefined)
    getFounderContent('ruang_founder')
      .then((v: unknown) => {
        if (!alive) return
        const rec = asRecord(v)
        if (asText(rec.title).trim()) setRuangTitle(asText(rec.title))
        setRuangBody(asText(rec.body))
      })
      .catch(() => undefined)
    return () => { alive = false }
  }, [])

  async function run(key: string, okText: string, fn: () => Promise<unknown>) {
    if (busy) return
    setBusy(key)
    setFeedback(null)
    try {
      checkResult(await fn())
      setFeedback({ ok: true, text: okText })
    } catch (e) {
      setFeedback({ ok: false, text: friendlyError(e, 'Gagal menyimpan. Coba lagi.') })
    } finally {
      setBusy(null)
    }
  }

  const submitAnnouncement = (e: FormEvent) => {
    e.preventDefault()
    if (!annTitle.trim() || !annBody.trim()) return
    void run('pengumuman', 'Pengumuman diterbitkan.', async () => {
      const res = await createFounderAnnouncement({
        title: annTitle.trim(),
        body: annBody.trim(),
        audience: annAudience,
      })
      setAnnTitle('')
      setAnnBody('')
      return res
    })
  }

  const submitNotes = (e: FormEvent) => {
    e.preventDefault()
    const value: Record<string, string> = {}
    for (const b of SMP_BADGE_CATALOG) value[b.key] = (notes[b.key] ?? '').trim()
    void run('badge', 'Catatan badge tersimpan.', async () => {
      const res = await saveFounderContent('badge_notes', value)
      onBadgeNotesSaved?.(value)
      return res
    })
  }

  const submitQuote = (e: FormEvent) => {
    e.preventDefault()
    void run('quote', quoteText.trim() ? 'Quote harian tersimpan.' : 'Quote harian dikosongkan.', () =>
      saveFounderContent('daily_quote', { text: quoteText.trim(), author: quoteAuthor.trim() }),
    )
  }

  const submitRuang = (e: FormEvent) => {
    e.preventDefault()
    if (!ruangTitle.trim() || !ruangBody.trim()) return
    void run('ruang', 'Ruang Founder tersimpan.', () =>
      saveFounderContent('ruang_founder', { title: ruangTitle.trim(), body: ruangBody.trim() }),
    )
  }

  const reportData = async () => dashboard ?? (await getFounderReport())

  return (
    <section className="fd-panel fd-panel-wide fd-tools" aria-label="Peralatan Founder">
      {!onlyTab && (
        <>
          <header className="fd-panel-head">
            <span className="fd-panel-icon"><Icon name="settings" size={17} /></span>
            <h2>Peralatan Founder</h2>
          </header>

          <div role="tablist" aria-label="Peralatan Founder" className="fd-tabs">
            {TABS.map((t) => (
              <button key={t.key} type="button" role="tab" aria-selected={tab === t.key}
                style={tabBtn(tab === t.key)} onClick={() => { setTab(t.key); setFeedback(null) }}>
                {t.label}
              </button>
            ))}
          </div>
        </>
      )}

      {feedback ? (
        <p className={feedback.ok ? 'notice-box' : 'error-box'} role="status">{feedback.text}</p>
      ) : null}

      {tab === 'pengumuman' && (
        <form className="form" onSubmit={submitAnnouncement}>
          <label>
            Judul pengumuman
            <input value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} required maxLength={160} />
          </label>
          <label>
            Isi pengumuman
            <textarea value={annBody} onChange={(e) => setAnnBody(e.target.value)} required rows={4} />
          </label>
          <label>
            Untuk siapa
            <select value={annAudience} onChange={(e) => setAnnAudience(e.target.value as Audience)}>
              <option value="semua">Semua pengguna</option>
              <option value="siswa">Siswa saja</option>
              <option value="mentor">Mentor saja</option>
            </select>
          </label>
          <button type="submit" className="btn btn-primary" disabled={busy !== null}>
            {busy === 'pengumuman' ? 'Menerbitkan…' : 'Terbitkan Pengumuman'}
          </button>
        </form>
      )}

      {tab === 'badge' && (
        <form className="form" onSubmit={submitNotes}>
          <p className="muted" style={{ margin: 0 }}>
            Surat singkat untuk siswa SMP yang meraih tiap badge.
          </p>
          {SMP_BADGE_CATALOG.map((b) => (
            <label key={b.key}>
              <span className="fd-badge-label">
                <img src={b.image} alt="" width={34} height={34} loading="lazy" />
                {b.label}
              </span>
              <textarea
                value={notes[b.key] ?? ''}
                onChange={(e) => setNotes((cur) => ({ ...cur, [b.key]: e.target.value }))}
                rows={7}
              />
            </label>
          ))}
          <button type="submit" className="btn btn-primary" disabled={busy !== null}>
            {busy === 'badge' ? 'Menyimpan…' : 'Simpan Catatan Badge'}
          </button>
        </form>
      )}

      {tab === 'quote' && (
        <form className="form" onSubmit={submitQuote}>
          <p className="muted" style={{ margin: 0 }}>
            Tampil di Beranda siswa. Kosongkan teks untuk menyembunyikan.
          </p>
          <label>
            Quote
            <textarea value={quoteText} onChange={(e) => setQuoteText(e.target.value)} rows={3} maxLength={280} />
          </label>
          <label>
            Penulis
            <input value={quoteAuthor} onChange={(e) => setQuoteAuthor(e.target.value)} maxLength={80} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={busy !== null}>
            {busy === 'quote' ? 'Menyimpan…' : 'Simpan Quote'}
          </button>
        </form>
      )}

      {tab === 'ruang' && (
        <form className="form" onSubmit={submitRuang}>
          <p className="muted" style={{ margin: 0 }}>
            Halaman publik dari Founder. <Link to="/ruang-founder">Lihat halaman</Link>
          </p>
          <label>
            Judul
            <input value={ruangTitle} onChange={(e) => setRuangTitle(e.target.value)} required maxLength={120} />
          </label>
          <label>
            Isi pesan
            <textarea value={ruangBody} onChange={(e) => setRuangBody(e.target.value)} required rows={7} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={busy !== null}>
            {busy === 'ruang' ? 'Menyimpan…' : 'Simpan Ruang Founder'}
          </button>
        </form>
      )}

      {tab === 'laporan' && (
        <div>
          <p className="muted">Unduh ringkasan dashboard saat ini untuk arsip.</p>
          <div className="fd-report-btns">
            <button type="button" className="btn btn-primary" disabled={busy !== null}
              onClick={() => void run('csv', 'Laporan CSV diunduh.', async () => downloadFounderCsv(await reportData()))}>
              <Icon name="download" size={16} /> {busy === 'csv' ? 'Menyiapkan…' : 'Unduh CSV'}
            </button>
            <button type="button" className="btn btn-secondary" disabled={busy !== null}
              onClick={() => void run('pdf', 'Laporan PDF diunduh.', async () => downloadFounderPdf(await reportData()))}>
              <Icon name="download" size={16} /> {busy === 'pdf' ? 'Menyiapkan…' : 'Unduh PDF'}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
