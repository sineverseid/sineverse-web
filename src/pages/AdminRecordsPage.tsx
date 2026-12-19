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
import { getFounderAutomation } from '../lib/automation'
import { supabase } from '../lib/supabase'

// P4 (migrasi 149): Admin mengelola kemitraan, testimoni, feedback.
// NPS, sumber trafik, rating, sistem, akun flag, permintaan/usulan kini
// otomatis dari sistem/siswa — tidak diketik Admin lagi.
const OPERATIONAL: { category: string; label: string }[] = [
  { category: 'kemitraan', label: 'Kemitraan & sponsor' },
  { category: 'testimoni', label: 'Testimoni' },
  { category: 'feedback', label: 'Feedback & keluhan' },
]

// Status kemitraan yang boleh dipilih Admin. 'Sepakat'/'Berjalan' hanya
// persetujuan Founder (trigger migrasi 149) — tidak ditawarkan di sini,
// kecuali catatan lama sudah berstatus itu (tetap tampil, tidak diubah Admin).
const KEMITRAAN_STATUS = ['Prospek', 'Proposal terkirim', 'Negosiasi', 'Selesai', 'Ditolak']

const STRATEGIC: { category: string; label: string }[] = [
  { category: 'target', label: 'Target (Founder)' },
  { category: 'roadmap', label: 'Roadmap (Founder)' },
  { category: 'keputusan', label: 'Keputusan strategis (Founder)' },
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
  const [auto, setAuto] = useState<Record<string, any>>({})
  const [alumniEdit, setAlumniEdit] = useState<Record<string, { status: string; perkembangan: string }>>({})
  const [msg, setMsg] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setRows(await listFounderRecords(category))
      const entries = await Promise.all(
        STRATEGIC.map(async (c) => [c.category, await listFounderRecords(c.category).catch(() => [])] as const),
      )
      setStrategic(Object.fromEntries(entries))
      setAuto(await getFounderAutomation().catch(() => ({})))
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
        subtitle="Admin mengelola kemitraan, testimoni, alumni, dan status usulan siswa; Founder memantau dan menyetujui kemitraan. Data lain terisi otomatis dari sistem."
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
          {category === 'kemitraan' ? (
            <label>Status
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">— pilih —</option>
                {[...KEMITRAAN_STATUS, ...(status && !KEMITRAAN_STATUS.includes(status) ? [status] : [])]
                  .map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
              <small className="muted">Status Sepakat/Berjalan hanya disetujui Founder di menu Persetujuan/Kemitraan.</small>
            </label>
          ) : (
            <label>Status<input value={status} onChange={(e) => setStatus(e.target.value)} placeholder="Opsional" /></label>
          )}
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
        <h2>Alumni (otomatis dari sertifikat kelulusan)</h2>
        {(auto.alumni ?? []).length === 0 ? <p className="empty">Belum ada alumni.</p> : (
          <ul className="discussion-list">
            {(auto.alumni ?? []).map((x: any) => (
              <li key={x.user_id} className="discussion-item">
                <p><strong>{x.nama}</strong> · lulus {x.tahun}{x.sekolah ? ` · ${x.sekolah}` : ''}</p>
                <label>Status sekarang
                  <select value={alumniEdit[x.user_id]?.status ?? x.status ?? 'Belum diketahui'}
                    onChange={(e) => setAlumniEdit({ ...alumniEdit, [x.user_id]: {
                      status: e.target.value,
                      perkembangan: alumniEdit[x.user_id]?.perkembangan ?? x.perkembangan ?? '',
                    } })}>
                    {['Kerja','Freelance','Kuliah lanjut','Wirausaha','Belum diketahui']
                      .map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </label>
                <label>Perkembangan sekarang
                  <textarea rows={2}
                    value={alumniEdit[x.user_id]?.perkembangan ?? x.perkembangan ?? ''}
                    onChange={(e) => setAlumniEdit({ ...alumniEdit, [x.user_id]: {
                      status: alumniEdit[x.user_id]?.status ?? x.status ?? 'Belum diketahui',
                      perkembangan: e.target.value,
                    } })} />
                </label>
                <button type="button" className="btn btn-primary btn-small"
                  onClick={() => void (async () => {
                    const v = alumniEdit[x.user_id] ?? { status: x.status ?? 'Belum diketahui', perkembangan: x.perkembangan ?? '' }
                    const { data: auth } = await supabase.auth.getUser()
                    const { error } = await supabase.from('alumni_profiles').upsert({
                      user_id: x.user_id, status: v.status,
                      perkembangan: v.perkembangan || null,
                      updated_by: auth.user?.id ?? null, updated_at: new Date().toISOString(),
                    })
                    setMsg(error ? friendlyError(error, 'Alumni gagal disimpan.') : 'Perkembangan alumni tersimpan.')
                    if (!error) await load()
                  })()}>Simpan Perkembangan</button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="section">
        <h2>Permintaan Kelas &amp; Usulan Fitur (dari siswa, voting otomatis)</h2>
        {(auto.permintaan ?? []).length === 0 ? <p className="empty">Belum ada usulan siswa.</p> : (
          <ul className="discussion-list">
            {(auto.permintaan ?? []).map((x: any) => (
              <li key={x.id} className="discussion-item">
                <p><strong>{x.nama}</strong> · {x.jumlah} suara · oleh {x.pengusul ?? '—'}</p>
                {x.detail && <p>{x.detail}</p>}
                <label>Status tindak lanjut
                  <select value={x.status}
                    onChange={(e) => void (async () => {
                      const { data: updated, error } = await supabase.from('feature_requests')
                        .update({ status: e.target.value, updated_at: new Date().toISOString() })
                        .eq('id', x.id)
                        .select('id')
                      const ok = !error && (updated?.length ?? 0) > 0
                      setMsg(ok ? 'Status usulan diperbarui.' : friendlyError(error, 'Status gagal diubah.'))
                      if (ok) await load()
                    })()}>
                    {['Baru','Dipertimbangkan','Divoting','Dikerjakan','Dibuat','Selesai','Ditolak']
                      .map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </label>
              </li>
            ))}
          </ul>
        )}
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
