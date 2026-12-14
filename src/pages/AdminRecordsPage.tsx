// SINEVERSE — Catatan operasional admin (migrasi 128).
// founder_records kategori operasional (feedback, survei, testimoni,
// alumni, sistem, akun ter-flag, dll) diinput/dikelola admin; Founder
// membaca dan memutuskan tindak lanjut strategis. Kategori strategis
// (target/roadmap/keputusan/kemitraan) hanya dibaca admin di sini —
// tulisnya hanya Founder.
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import { friendlyError } from '../lib/friendlyError'
import {
  deleteFounderRecord,
  listFounderRecords,
  saveFounderRecord,
  type FounderRecord,
} from '../lib/founderMenu'

const OPERATIONAL: { category: string; label: string }[] = [
  { category: 'feedback', label: 'Feedback & keluhan' },
  { category: 'survei', label: 'Survei kepuasan' },
  { category: 'nps', label: 'NPS' },
  { category: 'testimoni', label: 'Testimoni' },
  { category: 'alumni', label: 'Alumni' },
  { category: 'permintaan_kelas', label: 'Permintaan kelas' },
  { category: 'usulan_fitur', label: 'Usulan fitur' },
  { category: 'sumber_trafik', label: 'Sumber trafik' },
  { category: 'mentor_rating', label: 'Rating mentor' },
  { category: 'sistem', label: 'Catatan sistem' },
  { category: 'akun_flag', label: 'Akun ter-flag' },
]

const STRATEGIC: { category: string; label: string }[] = [
  { category: 'target', label: 'Target (Founder)' },
  { category: 'roadmap', label: 'Roadmap (Founder)' },
  { category: 'keputusan', label: 'Keputusan strategis (Founder)' },
  { category: 'kemitraan', label: 'Kemitraan & sponsor (Founder)' },
]

export default function AdminRecordsPage() {
  const { profile } = useAuth()
  const [category, setCategory] = useState(OPERATIONAL[0].category)
  const [rows, setRows] = useState<FounderRecord[]>([])
  const [strategic, setStrategic] = useState<Record<string, FounderRecord[]>>({})
  const [title, setTitle] = useState('')
  const [status, setStatus] = useState('')
  const [note, setNote] = useState('')
  const [editing, setEditing] = useState<FounderRecord | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setRows(await listFounderRecords(category))
      const entries = await Promise.all(
        STRATEGIC.map(async (c) => [c.category, await listFounderRecords(c.category).catch(() => [])] as const),
      )
      setStrategic(Object.fromEntries(entries))
    } catch (e) {
      setMsg(friendlyError(e, 'Catatan gagal dimuat.'))
    }
  }, [category])

  useEffect(() => { void load() }, [load])

  if (profile?.role !== 'admin') {
    return (
      <div className="page">
        <h1>Catatan Operasional</h1>
        <p className="empty">Halaman ini hanya untuk admin.</p>
      </div>
    )
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim() || busy) return
    setBusy(true)
    setMsg(null)
    try {
      await saveFounderRecord({
        id: editing?.id,
        category,
        title,
        status,
        data: { ...(editing?.data ?? {}), catatan: note },
      })
      setTitle('')
      setStatus('')
      setNote('')
      setEditing(null)
      await load()
      setMsg('Catatan operasional tersimpan; Founder dapat membacanya.')
    } catch (err) {
      setMsg(friendlyError(err, 'Gagal menyimpan catatan.'))
    } finally {
      setBusy(false)
    }
  }

  async function remove(row: FounderRecord) {
    if (!window.confirm(`Hapus catatan "${row.title}"?`)) return
    try {
      await deleteFounderRecord(row.id)
      await load()
    } catch (err) {
      setMsg(friendlyError(err, 'Gagal menghapus catatan.'))
    }
  }

  return (
    <div className="page">
      <PageHeader
        icon="fileText"
        title="Catatan Operasional"
        subtitle="Admin menginput data operasional; Founder membaca dan memutuskan tindak lanjut. Catatan strategis Founder hanya dibaca di sini untuk eksekusi."
      />
      {msg && <p className="notice-box">{msg}</p>}
      <div className="pill-tabs" role="tablist" aria-label="Kategori catatan operasional">
        {OPERATIONAL.map((c) => (
          <button
            key={c.category}
            type="button"
            className={category === c.category ? 'pill-tab active' : 'pill-tab'}
            onClick={() => { setCategory(c.category); setEditing(null) }}
          >
            {c.label}
          </button>
        ))}
      </div>
      <section className="section">
        <h2>{OPERATIONAL.find((c) => c.category === category)?.label} ({rows.length})</h2>
        {rows.length === 0 ? (
          <p className="empty">Belum ada catatan kategori ini.</p>
        ) : (
          <ul className="discussion-list">
            {rows.map((r) => (
              <li key={r.id} className="discussion-item">
                <p>
                  <strong>{r.title}</strong>
                  {r.status ? ` · ${r.status}` : ''}
                </p>
                {r.data?.catatan && <p>{r.data.catatan}</p>}
                <p style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() => {
                      setEditing(r)
                      setTitle(r.title)
                      setStatus(r.status ?? '')
                      setNote(r.data?.catatan ?? '')
                    }}
                  >
                    Ubah
                  </button>
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => void remove(r)}>
                    Hapus
                  </button>
                </p>
              </li>
            ))}
          </ul>
        )}
        <form className="form" onSubmit={submit}>
          <h3>{editing ? 'Ubah catatan' : 'Tambah catatan'}</h3>
          <label>Judul / nama<input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} /></label>
          <label>Status<input value={status} onChange={(e) => setStatus(e.target.value)} placeholder="Opsional" /></label>
          <label>Catatan<textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Menyimpan…' : editing ? 'Simpan Perubahan' : 'Tambah Catatan'}
            </button>
            {editing && (
              <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>Batal</button>
            )}
          </div>
        </form>
      </section>
      <section className="section">
        <h2>Catatan Strategis Founder (baca saja untuk eksekusi)</h2>
        {STRATEGIC.map((c) => (
          <div key={c.category}>
            <h3>{c.label} ({(strategic[c.category] ?? []).length})</h3>
            {(strategic[c.category] ?? []).length === 0 ? (
              <p className="muted">Belum ada catatan.</p>
            ) : (
              <ul className="list">
                {(strategic[c.category] ?? []).map((r) => (
                  <li key={r.id}>
                    <strong>{r.title}</strong>
                    {r.status ? ` · ${r.status}` : ''}
                    {r.data?.catatan ? ` — ${r.data.catatan}` : ''}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </section>
    </div>
  )
}
