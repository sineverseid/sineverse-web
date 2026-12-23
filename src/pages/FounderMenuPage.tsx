// Halaman khusus tiap menu Founder (18 menu A–E, 13 Des 2026).
// Data nyata platform dari get_founder_overview(); bagian yang belum
// punya data (NPS, alumni, sponsor, roadmap, dll) berupa form CRUD
// Founder (founder_records) — kosong sampai diisi, tanpa data palsu.
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import FounderNav from '../components/FounderNav'
import MentorKpiPanel from '../components/MentorKpiPanel'
import PresenceReadOnlyPanel from '../components/PresenceReadOnlyPanel'
import RegistrationGateToggle from '../components/RegistrationGateToggle'
import FounderWebinarReport from '../components/FounderWebinarReport'
import FounderWebinarFinance from '../components/FounderWebinarFinance'
import FounderTools from '../components/FounderTools'
import DindingSemangatModeration from '../components/DindingSemangatModeration'
import Icon from '../components/icons'
import { getFounderContent, saveFounderContent } from '../lib/founder'
import {
  FOUNDER_MENU_FLAT,
  deleteFounderRecord,
  founderSetRole,
  getFounderOverview,
  listFounderRecords,
  saveFounderRecord,
  type FounderOverview,
  type FounderRecord,
} from '../lib/founderMenu'
import {
  REPORT_CSS, buildModel, downloadMonthlyXlsx, downloadText, getFounderMonthlyReport,
  monthlyReportCsv, printMonthlyReport, reportHtml, type ReportModel,
} from '../lib/founderReport'
import { friendlyError } from '../lib/friendlyError'
import { getFounderAutomation } from '../lib/automation'
import {
  fetchSchoolInterests,
  schoolInterestStatusLabel,
  setSchoolInterestPilot,
} from '../lib/schoolInterest'
import type { SchoolPartnerInterest } from '../lib/types'
import { fetchCourses, fetchProfileNames, supabase } from '../lib/supabase'
import {
  fetchGraduationRequests,
  founderReviewGraduation,
  getMyFounderSignature,
  saveFounderSignature,
  type GraduationRequest,
} from '../lib/certificates'

const TIKET_STATUS: Record<string, string> = {
  open: 'Terbuka', baru: 'Baru', in_progress: 'Diproses', diproses: 'Diproses',
  waiting: 'Menunggu', resolved: 'Selesai', closed: 'Ditutup', selesai: 'Selesai',
}
const TIKET_KATEGORI: Record<string, string> = {
  akun: 'Akun', teknis: 'Teknis', materi: 'Materi', pembayaran: 'Pembayaran',
  lainnya: 'Lainnya', other: 'Lainnya', bug: 'Bug', fitur: 'Usulan fitur',
}
const TIKET_PRIORITAS: Record<string, string> = {
  low: 'rendah', normal: 'normal', medium: 'sedang', high: 'tinggi', urgent: 'mendesak',
  rendah: 'rendah', sedang: 'sedang', tinggi: 'tinggi',
}
const fmt = (n: unknown) => new Intl.NumberFormat('id-ID').format(Number(n ?? 0))
const pct = (a: unknown, b: unknown) =>
  Number(b ?? 0) > 0 ? `${Math.round((Number(a ?? 0) / Number(b)) * 100)}%` : '—'
const tgl = (v: unknown) =>
  v ? new Date(String(v)).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'

function Stats({ items }: { items: [string, string, string?][] }) {
  return (
    <div className="fd-mini-grid fm-stats">
      {items.map(([label, value, sub]) => (
        <div key={label} className="fd-mini">
          <strong>{value}</strong>
          <span>{label}{sub ? <><br /><small>{sub}</small></> : null}</span>
        </div>
      ))}
    </div>
  )
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="fd-panel">
      <div className="fd-panel-head"><h2>{title}</h2></div>
      {children}
    </section>
  )
}

function BarList({ rows, unit }: { rows: { nama: string; nilai: number; meta?: string }[]; unit?: string }) {
  if (!rows.length) return <p className="muted">Belum ada data.</p>
  const max = Math.max(1, ...rows.map((r) => r.nilai))
  return (
    <ul className="fd-rank-list">
      {rows.map((r, i) => (
        <li key={`${r.nama}-${i}`} className="fd-rank">
          <span className="fd-rank-no">{i + 1}</span>
          <span className="fd-rank-main">
            <span className="fd-rank-name">{r.nama}</span>
            {r.meta ? <span className="fd-rank-meta">{r.meta}</span> : null}
            <span className="fd-bar"><span style={{ width: `${Math.round((r.nilai / max) * 100)}%` }} /></span>
          </span>
          <strong className="fd-rank-val">{fmt(r.nilai)}{unit ? <small> {unit}</small> : null}</strong>
        </li>
      ))}
    </ul>
  )
}

/* ---------- CRUD catatan Founder ---------- */

interface FieldDef { key: string; label: string; type?: 'text' | 'textarea' | 'number' | 'date' | 'select'; options?: string[]; min?: number; max?: number; step?: string; placeholder?: string }

function RecordCrud({ category, title, emptyText, fields, statuses, titleLabel, readOnly, approveStatus }: {
  category: string
  title: string
  emptyText: string
  fields: FieldDef[]
  statuses?: string[]
  titleLabel?: string
  readOnly?: boolean
  approveStatus?: string
}) {
  const [rows, setRows] = useState<FounderRecord[]>([])
  const [editing, setEditing] = useState<FounderRecord | null>(null)
  const [formTitle, setFormTitle] = useState('')
  const [formStatus, setFormStatus] = useState(statuses?.[0] ?? '')
  const [formData, setFormData] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  const load = useCallback(async () => {
    try { setRows(await listFounderRecords(category)) }
    catch (e) { setMsg(friendlyError(e, 'Catatan gagal dimuat.')) }
  }, [category])
  useEffect(() => { void load() }, [load])

  const reset = () => { setEditing(null); setFormTitle(''); setFormStatus(statuses?.[0] ?? ''); setFormData({}) }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!formTitle.trim() || busy) return
    setBusy(true); setMsg(null)
    try {
      await saveFounderRecord({ id: editing?.id, category, title: formTitle, status: formStatus, data: formData })
      reset(); await load(); setMsg('Tersimpan.')
    } catch (err) { setMsg(friendlyError(err, 'Gagal menyimpan.')) }
    finally { setBusy(false) }
  }

  async function remove(row: FounderRecord) {
    if (!window.confirm(`Hapus "${row.title}"?`)) return
    try { await deleteFounderRecord(row.id); await load() }
    catch (err) { setMsg(friendlyError(err, 'Gagal menghapus.')) }
  }

  return (
    <Panel title={title}>
      {rows.length === 0 ? <p className="muted">{emptyText}</p> : (
        <ul className="fm-records">
          {rows.map((r) => (
            <li key={r.id}>
              <div className="fm-record-main">
                <strong>{r.title}</strong>
                {r.status ? <span className="fd-status is-clear">{r.status}</span> : null}
                <small>
                  {fields.map((f) => r.data?.[f.key] ? `${f.label}: ${r.data[f.key]}` : null)
                    .filter(Boolean).join(' · ') || tgl(r.created_at)}
                </small>
              </div>
              <div className="fm-record-actions">
                {approveStatus && r.status !== approveStatus ? (
                  <button type="button" className="btn btn-primary btn-small" onClick={() => void (async () => {
                    try {
                      await saveFounderRecord({ id: r.id, category, title: r.title, status: approveStatus, data: r.data ?? {} })
                      await load(); setMsg('Disetujui Founder.')
                    } catch (err) { setMsg(friendlyError(err, 'Gagal menyetujui.')) }
                  })()}>Setujui</button>
                ) : null}
                {readOnly ? null : (<>
                <button type="button" className="btn btn-ghost btn-small" onClick={() => {
                  setEditing(r); setFormTitle(r.title); setFormStatus(r.status ?? statuses?.[0] ?? '')
                  setFormData(r.data ?? {})
                  window.setTimeout(() => formRef.current?.querySelector('input')?.focus(), 50)
                }}>Ubah</button>
                <button type="button" className="btn btn-ghost btn-small" onClick={() => void remove(r)}>Hapus</button>
                </>)}
              </div>
            </li>
          ))}
        </ul>
      )}
      {readOnly ? <p className="fd-note">Dikelola Admin; Founder memantau{approveStatus ? ' dan menyetujui' : ''}.</p> : null}
      {msg && readOnly ? <p className="fm-msg" role="status">{msg}</p> : null}
      {readOnly ? null : (
      <form className="fm-form" onSubmit={submit} ref={formRef}>
        <h3>{editing ? 'Ubah catatan' : 'Tambah catatan'}</h3>
        <label>{titleLabel ?? 'Judul / nama'}
          <input value={formTitle} onChange={(e) => setFormTitle(e.target.value)} required maxLength={200} />
        </label>
        {statuses ? (
          <label>Status
            <select value={formStatus} onChange={(e) => setFormStatus(e.target.value)}>
              {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
        ) : null}
        {fields.map((f) => (
          <label key={f.key}>{f.label}
            {f.type === 'textarea' ? (
              <textarea rows={3} value={formData[f.key] ?? ''}
                onChange={(e) => setFormData({ ...formData, [f.key]: e.target.value })} />
            ) : f.type === 'select' ? (
              <select value={formData[f.key] ?? ''}
                onChange={(e) => setFormData({ ...formData, [f.key]: e.target.value })}>
                <option value="">— pilih —</option>
                {(f.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            ) : (
              <input type={f.type ?? 'text'} value={formData[f.key] ?? ''}
                min={f.min} max={f.max} step={f.step} placeholder={f.placeholder}
                onChange={(e) => setFormData({ ...formData, [f.key]: e.target.value })} />
            )}
          </label>
        ))}
        <div className="fm-form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Menyimpan…' : editing ? 'Simpan perubahan' : 'Tambah'}
          </button>
          {editing ? <button type="button" className="btn btn-ghost" onClick={reset}>Batal</button> : null}
        </div>
        {msg ? <p className="fm-msg" role="status">{msg}</p> : null}
      </form>
      )}
    </Panel>
  )
}

/* ---------- Persetujuan ---------- */

// Antrean operasional: admin memutuskan, Founder memantau (migrasi 128).
const QUEUES: { key: string; label: string; owner: string }[] = [
  { key: 'lamaran_mentor', label: 'Lamaran mentor', owner: 'admin' },
  { key: 'klaim_kursus', label: 'Klaim mengampu kursus', owner: 'admin' },
  { key: 'karya_menunggu', label: 'Karya menunggu tayang', owner: 'admin' },
  { key: 'usulan_komunitas', label: 'Usulan komunitas', owner: 'admin' },
  { key: 'postingan_moderasi', label: 'Postingan menunggu moderasi', owner: 'admin / mentor moderator SMP' },
  { key: 'laporan_keamanan', label: 'Laporan keamanan', owner: 'admin' },
  { key: 'persetujuan_orang_tua', label: 'Persetujuan orang tua', owner: 'orang tua/wali' },
  { key: 'permintaan_data_orang_tua', label: 'Permintaan data orang tua', owner: 'admin (hapus data: persetujuan akhir Founder/DPO di bawah)' },
]

/* ---------- Sertifikat Kelulusan (antrean otomatis ke Founder) ---------- */


/* ---------- Kolom coretan tanda tangan Founder (125) ---------- */

function trimSignature(source: HTMLCanvasElement): string | null {
  const ctx = source.getContext('2d')
  if (!ctx) return null
  const { width, height } = source
  const img = ctx.getImageData(0, 0, width, height)
  const d = img.data
  // Putih nyaris penuh (hasil unggah JPG) jadi transparan.
  for (let i = 0; i < d.length; i += 4) {
    if (d[i] > 242 && d[i + 1] > 242 && d[i + 2] > 242) d[i + 3] = 0
  }
  let minX = width, minY = height, maxX = -1, maxY = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (d[(y * width + x) * 4 + 3] > 12) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  if (maxX < 0) return null
  ctx.putImageData(img, 0, 0)
  const padPx = 14
  minX = Math.max(0, minX - padPx); minY = Math.max(0, minY - padPx)
  maxX = Math.min(width - 1, maxX + padPx); maxY = Math.min(height - 1, maxY + padPx)
  const out = document.createElement('canvas')
  out.width = maxX - minX + 1
  out.height = maxY - minY + 1
  out.getContext('2d')?.drawImage(source, minX, minY, out.width, out.height, 0, 0, out.width, out.height)
  return out.toDataURL('image/png')
}

function FounderSignaturePad({ onSavedChange }: { onSavedChange: (has: boolean) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const last = useRef<{ x: number; y: number } | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    void getMyFounderSignature()
      .then((r) => { setSaved(r.image_data); onSavedChange(Boolean(r.image_data)) })
      .catch(() => { /* panel tetap bisa dipakai menggambar */ })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function pos(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    }
  }
  function start(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId)
    drawing.current = true
    last.current = pos(e)
  }
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current || !last.current) return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const p = pos(e)
    ctx.strokeStyle = '#172438'
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(last.current.x, last.current.y)
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
    last.current = p
    setDirty(true)
  }
  function end() { drawing.current = false; last.current = null }
  function clear() {
    const canvas = canvasRef.current
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
    setDirty(false)
  }
  async function save() {
    const canvas = canvasRef.current
    if (!canvas || busy) return
    const data = trimSignature(canvas)
    if (!data) { setMsg('Coret dulu tanda tanganmu di kolom ini, atau unggah gambarnya.'); return }
    setBusy(true); setMsg(null)
    try {
      await saveFounderSignature(data)
      setSaved(data); setDirty(false); onSavedChange(true)
      setMsg('Tanda tangan tersimpan. Coretan ini otomatis menempel di setiap sertifikat kelulusan yang kamu setujui.')
    } catch (err) {
      setMsg(friendlyError(err, 'Tanda tangan gagal disimpan.'))
    } finally { setBusy(false) }
  }
  function upload(file: File | undefined) {
    if (!file) return
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const canvas = canvasRef.current
      const ctx = canvas?.getContext('2d')
      if (canvas && ctx) {
        clear()
        const scale = Math.min(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight)
        const w = img.naturalWidth * scale
        const h = img.naturalHeight * scale
        ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h)
        setDirty(true)
        setMsg('Gambar dimuat. Tekan Simpan Tanda Tangan untuk menyimpannya.')
      }
      URL.revokeObjectURL(url)
    }
    img.src = url
  }

  return (
    <div id="kolom-tanda-tangan-founder" style={{ border: '1px dashed var(--light-grey, #cbd5e1)', borderRadius: 12, padding: '0.9rem', marginBottom: '1rem' }}>
      <strong>Tanda Tangan Coretan Founder</strong>
      <p className="fd-note" style={{ margin: '0.35rem 0 0.7rem' }}>
        Coret dengan jari/mouse atau unggah gambar tanda tangan, lalu simpan sekali.
        Coretan tersimpan otomatis menempel di sertifikat kelulusan saat kamu menekan
        Setujui &amp; Tanda Tangani. Hanya kamu yang bisa melihat dan mengubahnya.
      </p>
      {saved && !dirty ? (
        <div style={{ marginBottom: '0.7rem' }}>
          <span className="muted">Tanda tangan tersimpan:</span><br />
          <img src={saved} alt="Tanda tangan Founder tersimpan" style={{ maxWidth: 320, maxHeight: 110, width: 'auto' }} />
        </div>
      ) : null}
      <canvas
        ref={canvasRef}
        width={720}
        height={240}
        aria-label="Kolom coretan tanda tangan Founder"
        style={{ width: '100%', maxWidth: 560, height: 'auto', aspectRatio: '3 / 1', background: '#fff', border: '1px solid var(--light-grey, #cbd5e1)', borderRadius: 8, touchAction: 'none', display: 'block' }}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onPointerLeave={end}
      />
      <div className="fm-form-actions" style={{ marginTop: '0.7rem' }}>
        <button type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => void save()}>
          {busy ? 'Menyimpan…' : 'Simpan Tanda Tangan'}
        </button>
        <button type="button" className="btn btn-ghost btn-small" onClick={clear}>Hapus Coretan</button>
        <label className="btn btn-ghost btn-small" style={{ cursor: 'pointer' }}>
          Unggah Gambar
          <input type="file" accept="image/png,image/jpeg" hidden
            onChange={(e) => upload(e.target.files?.[0])} />
        </label>
      </div>
      {msg ? <p className="fm-msg" role="status">{msg}</p> : null}
    </div>
  )
}

/** Deadline review + sisa/lewat hari dari deadline_at server. */
function deadlineLabel(deadlineAt: string | null | undefined): string {
  if (!deadlineAt) return 'deadline belum ditetapkan sistem'
  const deadline = new Date(deadlineAt)
  if (Number.isNaN(deadline.getTime())) return 'deadline belum ditetapkan sistem'
  const days = Math.ceil((deadline.getTime() - Date.now()) / 86_400_000)
  if (days > 1) return `deadline ${tgl(deadlineAt)} (${days} hari lagi)`
  if (days === 1) return `deadline ${tgl(deadlineAt)} (besok)`
  if (days === 0) return `deadline hari ini (${tgl(deadlineAt)})`
  return `LEWAT deadline ${Math.abs(days)} hari (${tgl(deadlineAt)})`
}

function SertifikatKelulusanQueue() {
  const [rows, setRows] = useState<GraduationRequest[]>([])
  const [names, setNames] = useState<Map<string, string>>(new Map())
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [hasSignature, setHasSignature] = useState(false)
  // Jumlah kursus SMA/SMK dinamis dari data, bukan angka tetap di UI.
  const [requiredCourses, setRequiredCourses] = useState<number | null>(null)
  const load = useCallback(async () => {
    try {
      const data = await fetchGraduationRequests()
      setRows(data)
      setNames(await fetchProfileNames(data.map((r) => r.user_id)))
      try {
        const courseList = await fetchCourses()
        setRequiredCourses(
          courseList.filter((c) => (c.jenjang ?? []).some((j) => j === 'sma' || j === 'smk')).length,
        )
      } catch {
        // Jumlah kursus opsional: teks memakai snapshot pengajuan.
      }
    } catch (e) {
      setMsg(friendlyError(e, 'Antrean sertifikat kelulusan gagal dimuat.'))
    }
  }, [])
  useEffect(() => { void load() }, [load])

  async function review(row: GraduationRequest, action: 'approve' | 'reject') {
    const nama = names.get(row.user_id) ?? 'siswa ini'
    let reason: string | null = null
    if (action === 'approve') {
      if (!hasSignature) {
        setMsg('Isi kolom Tanda Tangan Coretan Founder dulu, lalu tekan Simpan Tanda Tangan. Sertifikat kelulusan tidak terbit tanpa coretanmu.')
        document.getElementById('kolom-tanda-tangan-founder')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        return
      }
      if (!window.confirm(`Setujui dan tanda tangani sertifikat kelulusan ${nama}? Coretan tanda tanganmu otomatis menempel dan sertifikat langsung terbit resmi.`)) return
    } else {
      reason = window.prompt(`Alasan menolak sertifikat kelulusan ${nama}:`)
      if (!reason?.trim()) return
    }
    setBusy(row.id); setMsg(null)
    try {
      const result = await founderReviewGraduation(row.id, action, reason)
      await load()
      setMsg(action === 'approve'
        ? `Sertifikat kelulusan ${nama} terbit${result.serial ? `: ${result.serial}` : ''}. Siswa menerima notifikasi.`
        : `Pengajuan ${nama} ditolak. Siswa menerima notifikasi beserta alasannya.`)
    } catch (e) {
      setMsg(friendlyError(e, 'Keputusan gagal disimpan.'))
    } finally {
      setBusy(null)
    }
  }

  const pending = rows.filter((r) => r.status === 'pending')
  const decided = rows.filter((r) => r.status !== 'pending').slice(-5).reverse()
  return (
    <Panel title={`Sertifikat Kelulusan (${fmt(pending.length)} menunggu review)`}>
      {/* Kotak tanda tangan SELALU tampil, termasuk saat antrean 0,
          agar Founder bisa mengisi coretan sebelum ada pengajuan. */}
      <FounderSignaturePad onSavedChange={setHasSignature} />
      <p className="fd-note">
        Siswa yang menyelesaikan seluruh{requiredCourses !== null ? ` ${fmt(requiredCourses)}` : ''} kursus
        SMA/SMK otomatis masuk antrean ini. Review nilai transkripnya sebelum deadline
        tiap pengajuan, lalu Setujui &amp; Tanda Tangani agar sertifikat terbit resmi.
      </p>
      {msg ? <p className="fm-msg" role="status">{msg}</p> : null}
      {pending.length === 0 ? <p className="muted">Beres, tidak ada pengajuan kelulusan yang menunggu.</p> : (
        <ul className="fm-records">
          {pending.map((row) => (
            <li key={row.id}>
              <div className="fm-record-main">
                <strong>{names.get(row.user_id) ?? row.user_id}</strong>
                <small>
                  {row.transcript_snapshot?.completed ?? '—'} dari {row.transcript_snapshot?.required ?? requiredCourses ?? '—'} kursus
                  {' · '}rata-rata {row.final_average ?? row.transcript_snapshot?.final_average ?? '—'}
                  {row.transcript_snapshot?.distinction ? ' · With Distinction' : ''}
                  {' · '}masuk {tgl(row.requested_at)}
                  {' · '}<strong>{deadlineLabel(row.deadline_at)}</strong>
                </small>
                <details>
                  <summary>Lihat transkrip nilai</summary>
                  <ul className="fd-rank-list">
                    {(row.transcript_snapshot?.rows ?? []).map((r, i) => (
                      <li key={r.course} className="fd-rank">
                        <span className="fd-rank-no">{i + 1}</span>
                        <span className="fd-rank-main">
                          <span className="fd-rank-name">{r.course}</span>
                          <span className="fd-rank-meta">Mentor: {r.mentor} · {r.status}</span>
                        </span>
                        <strong className="fd-rank-val">{r.grade ?? '—'}</strong>
                      </li>
                    ))}
                  </ul>
                </details>
              </div>
              <div className="fm-record-actions">
                <button type="button" className="btn btn-primary btn-small" disabled={busy === row.id}
                  onClick={() => void review(row, 'approve')}>Setujui &amp; Tanda Tangani</button>
                <button type="button" className="btn btn-ghost btn-small" disabled={busy === row.id}
                  onClick={() => void review(row, 'reject')}>Tolak</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {decided.length > 0 ? (
        <p className="fd-note">
          Terakhir diputuskan: {decided.map((r) => `${names.get(r.user_id) ?? 'Siswa'} (${r.status === 'approved' ? 'disetujui' : 'ditolak'} ${tgl(r.reviewed_at)})`).join(' · ')}
        </p>
      ) : null}
    </Panel>
  )
}

function Persetujuan() {
  const [antrean, setAntrean] = useState<Record<string, any[]>>({})
  const [keputusan, setKeputusan] = useState<Record<string, number>>({})
  const [totalLain, setTotalLain] = useState<Record<string, number>>({})
  const [msg, setMsg] = useState<string | null>(null)
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('get_founder_dashboard')
    if (error) { setMsg(friendlyError(error, 'Antrean gagal dimuat.')); return }
    setAntrean((data as any)?.antrean ?? {})
    setKeputusan((data as any)?.keputusan ?? {})
    setTotalLain({
      postingan_moderasi: (data as any)?.karya?.postingan_menunggu_moderasi ?? 0,
      laporan_keamanan: (data as any)?.keamanan?.laporan_terbuka ?? 0,
    })
  }, [])
  useEffect(() => { void load() }, [load])

  return (
    <>
      <SertifikatKelulusanQueue />
      <FounderFinalPanels />
      {msg ? <p className="fm-msg" role="status">{msg}</p> : null}
      <Panel title="Antrean operasional — pantauan Founder">
        <p className="fd-note">
          Antrean di bawah diputuskan admin (persetujuan orang tua oleh orang tua/wali).
          Founder memantau jumlah dan menerima eskalasi kasus berat dari admin — bukan
          memutuskan buta dari sini.
        </p>
      </Panel>
      {QUEUES.map((q) => {
        const items = antrean[q.key] ?? []
        const total = keputusan[q.key] ?? totalLain[q.key] ?? items.length
        return (
          <Panel key={q.key} title={`${q.label} (${fmt(total)} menunggu)`}>
            <p className="fd-note">Penanggung jawab keputusan: {q.owner}. Founder memantau saja.</p>
            {items.length === 0 ? <p className="muted">Beres, tidak ada yang menunggu.</p> : (
              <>
              <ul className="fm-records">
                {items.map((it: any, i: number) => (
                  <li key={it.id ?? i}>
                    <div className="fm-record-main">
                      <strong>{it.nama ?? it.judul ?? it.kursus ?? it.komunitas ?? it.jenis ?? 'Item antrean'}</strong>
                      <small>{[it.keahlian, it.jenjang ? String(it.jenjang).toUpperCase() : null, tgl(it.tanggal)].filter(Boolean).join(' · ')}</small>
                      {q.key === 'karya_menunggu' && it.id ? (
                        <Link to={`/showcase/${it.id}`} className="fd-inline-btn">Tonton/pratinjau karya dulu</Link>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
              {total > items.length ? (
                <p className="fd-note">Menampilkan {fmt(items.length)} terlama dari {fmt(total)} antrean.</p>
              ) : null}
              </>
            )}
          </Panel>
        )
      })}
    </>
  )
}

/* Keputusan akhir Founder: usulan RPS, usulan provider SINEBOT, dan
   penyelesaian hapus akun/data anak (migrasi 128). */
function FounderFinalPanels() {
  const [rpsProps, setRpsProps] = useState<any[]>([])
  const [settingProps, setSettingProps] = useState<any[]>([])
  const [deletions, setDeletions] = useState<any[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const load = useCallback(async () => {
    const [a, b, c] = await Promise.all([
      supabase.from('rps_change_proposals').select('*').eq('status', 'menunggu').order('created_at'),
      supabase.from('sinebot_setting_proposals').select('*').eq('status', 'menunggu').order('created_at'),
      supabase.rpc('founder_list_data_deletion_requests'),
    ])
    setRpsProps((a.data ?? []) as any[])
    setSettingProps((b.data ?? []) as any[])
    setDeletions((c.data ?? []) as any[])
  }, [])
  useEffect(() => { void load() }, [load])

  async function decide(rpc: string, id: string, action: 'approve' | 'reject', label: string) {
    if (!window.confirm(`${action === 'approve' ? 'Setujui' : 'Tolak'} ${label}?`)) return
    setBusy(id); setMsg(null)
    try {
      const { error } = await supabase.rpc(rpc, rpc === 'founder_decide_data_deletion'
        ? { p_request_id: id, p_action: action }
        : { p_proposal_id: id, p_action: action })
      if (error) throw error
      await load()
      setMsg('Keputusan Founder tersimpan.')
    } catch (e) { setMsg(friendlyError(e, 'Keputusan gagal disimpan.')) }
    finally { setBusy(null) }
  }

  const checklistLabel = (cl: any) => [
    ['profil_dihapus', 'profil'], ['akun_auth_dihapus', 'akun Auth'],
    ['storage_dibersihkan', 'storage'], ['sertifikat_ditangani', 'sertifikat'],
  ].map(([k, label]) => `${label}: ${cl?.[k] ? 'sudah' : 'BELUM'}`).join(' · ')

  return (
    <>
      {msg ? <p className="fm-msg" role="status">{msg}</p> : null}
      <Panel title={`Usulan RPS global dari admin (${fmt(rpsProps.length)} menunggu)`}>
        {rpsProps.length === 0 ? <p className="muted">Tidak ada usulan bobot/ambang RPS. Admin mengusulkan dari Editor RPS; hanya Founder yang memberlakukan.</p> : (
          <ul className="fm-records">
            {rpsProps.map((r) => (
              <li key={r.id}>
                <div className="fm-record-main">
                  <strong>{r.title ?? r.code}</strong>
                  <small>
                    Bobot {JSON.stringify(r.weights)} · nilai lulus {r.passing_grade} · diajukan {tgl(r.created_at)}
                    {r.note ? ` · ${r.note}` : ''}
                  </small>
                </div>
                <div className="fm-record-actions">
                  <button type="button" className="btn btn-primary btn-small" disabled={busy === r.id}
                    onClick={() => void decide('founder_decide_rps_proposal', r.id, 'approve', 'usulan RPS ini')}>Setujui &amp; Berlakukan</button>
                  <button type="button" className="btn btn-ghost btn-small" disabled={busy === r.id}
                    onClick={() => void decide('founder_decide_rps_proposal', r.id, 'reject', 'usulan RPS ini')}>Tolak</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title={`Usulan provider/model SINEBOT dari admin (${fmt(settingProps.length)} menunggu)`}>
        {settingProps.length === 0 ? <p className="muted">Tidak ada usulan provider/model. Parameter teknis lain tetap diatur admin.</p> : (
          <ul className="fm-records">
            {settingProps.map((r) => (
              <li key={r.id}>
                <div className="fm-record-main">
                  <strong>{r.key}</strong>
                  <small>{JSON.stringify(r.value)} · diajukan {tgl(r.created_at)} · belum berlaku</small>
                </div>
                <div className="fm-record-actions">
                  <button type="button" className="btn btn-primary btn-small" disabled={busy === r.id}
                    onClick={() => void decide('founder_decide_setting_proposal', r.id, 'approve', 'usulan provider SINEBOT ini')}>Setujui &amp; Berlakukan</button>
                  <button type="button" className="btn btn-ghost btn-small" disabled={busy === r.id}
                    onClick={() => void decide('founder_decide_setting_proposal', r.id, 'reject', 'usulan provider SINEBOT ini')}>Tolak</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title={`Hapus akun/data anak — persetujuan akhir Founder/DPO (${fmt(deletions.length)} menunggu)`}>
        {deletions.length === 0 ? <p className="muted">Tidak ada penghapusan menunggu persetujuan. Admin mengeksekusi + mengisi checklist dulu; tanpa itu status tidak bisa selesai.</p> : (
          <ul className="fm-records">
            {deletions.map((r) => (
              <li key={r.id}>
                <div className="fm-record-main">
                  <strong>Hapus akun &amp; data anak</strong>
                  <small>
                    {checklistLabel(r.execution_checklist)} · profil masih ada: {r.profil_masih_ada ? 'YA — belum terbukti terhapus' : 'tidak'} · diminta {tgl(r.created_at)}
                    {r.execution_note ? ` · ${r.execution_note}` : ''}
                  </small>
                </div>
                <div className="fm-record-actions">
                  <button type="button" className="btn btn-primary btn-small" disabled={busy === r.id || r.profil_masih_ada}
                    onClick={() => void decide('founder_decide_data_deletion', r.id, 'approve', 'penyelesaian hapus data ini')}>Setujui Selesai</button>
                  <button type="button" className="btn btn-ghost btn-small" disabled={busy === r.id}
                    onClick={() => void decide('founder_decide_data_deletion', r.id, 'reject', 'penyelesaian hapus data ini')}>Kembalikan ke Admin</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  )
}

/* Keputusan pilot kemitraan sekolah — hanya Founder (migrasi 128).
   Admin menghubungi sekolah dan mencatat tindak lanjut di panel admin;
   memasang/mencabut status pilot dari sini, tercatat di audit log. */
function PilotSekolahPanel() {
  const [rows, setRows] = useState<SchoolPartnerInterest[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const load = useCallback(async () => {
    try {
      const data = await fetchSchoolInterests()
      // Sekolah pilot tampil paling atas, sisanya urutan masuk terbaru.
      setRows(data ? [...data].sort((a, b) =>
        Number(b.status === 'pilot') - Number(a.status === 'pilot')) : null)
    } catch (e) { setMsg(friendlyError(e, 'Daftar minat sekolah gagal dimuat.')) }
  }, [])
  useEffect(() => { void load() }, [load])

  async function toggle(row: SchoolPartnerInterest) {
    const pilot = row.status !== 'pilot'
    const tanya = pilot
      ? `Jadikan ${row.school_name} (${row.city}) sekolah pilot kemitraan?\n\nAdmin tetap menghubungi dan mencatat tindak lanjut; keputusan pilot ini tercatat atas nama Founder.`
      : `Cabut status pilot ${row.school_name} (${row.city})?\n\nStatusnya kembali ke "Sudah dihubungi" dan admin melanjutkan tindak lanjut.`
    if (!window.confirm(tanya)) return
    setBusy(row.id); setMsg(null)
    try {
      await setSchoolInterestPilot(row.id, pilot)
      await load()
      setMsg(pilot
        ? `${row.school_name} sekarang berstatus pilot kemitraan.`
        : `Status pilot ${row.school_name} dicabut; kembali ke tindak lanjut admin.`)
    } catch (e) { setMsg(friendlyError(e, 'Status pilot gagal diubah.')) }
    finally { setBusy(null) }
  }

  const pilotCount = (rows ?? []).filter((r) => r.status === 'pilot').length
  return (
    <Panel title={`Pilot kemitraan sekolah — keputusan Founder (${fmt(pilotCount)} pilot dari ${fmt(rows?.length ?? 0)} sekolah berminat)`}>
      <p className="fd-note">
        Admin menghubungi sekolah dan mencatat tindak lanjut; hanya Founder yang
        memasang atau mencabut status pilot. Setiap pemasangan pilot tercatat di audit log.
      </p>
      {msg ? <p className="fm-msg" role="status">{msg}</p> : null}
      {rows === null ? (
        <p className="muted">Daftar minat sekolah belum tersedia.</p>
      ) : rows.length === 0 ? (
        <p className="muted">Belum ada sekolah yang menyatakan minat kemitraan.</p>
      ) : (
        <ul className="fm-records">
          {rows.map((r) => (
            <li key={r.id}>
              <div className="fm-record-main">
                <strong>{r.school_name}</strong>
                <span className={`fd-status ${r.status === 'pilot' ? 'is-clear' : 'is-waiting'}`}>
                  {schoolInterestStatusLabel(r.status)}
                </span>
                <small>
                  Jenjang SMP · {r.city} · masuk {tgl(r.created_at)}
                  {r.estimated_students ? ` · perkiraan ${fmt(r.estimated_students)} siswa` : ''}
                </small>
                <small>
                  Kontak: {r.contact_name}{r.contact_role ? ` (${r.contact_role})` : ''} · {r.email}
                  {r.phone ? ` · ${r.phone}` : ''}
                </small>
                {r.admin_note ? <small>Catatan admin: {r.admin_note}</small> : null}
              </div>
              <div className="fm-record-actions">
                {r.status === 'pilot' ? (
                  <button type="button" className="btn btn-ghost btn-small" disabled={busy === r.id}
                    onClick={() => void toggle(r)}>Cabut Pilot</button>
                ) : (
                  <button type="button" className="btn btn-primary btn-small" disabled={busy === r.id}
                    onClick={() => void toggle(r)}>Jadikan Pilot</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

/* ---------- Tim & Akses ---------- */

const PERAN_LABEL: Record<string, string> = { siswa: 'Siswa', mentor: 'Mentor', admin: 'Admin', founder: 'Founder' }

function Tim({ ov, reload }: { ov: FounderOverview; reload: () => void }) {
  const [msg, setMsg] = useState<string | null>(null)
  const [saya, setSaya] = useState<string | null>(null)
  useEffect(() => { void supabase.auth.getUser().then(({ data }) => setSaya(data.user?.id ?? null)) }, [])
  const tim: any[] = ov.tim ?? []
  async function change(id: string, role: string, nama: string, el: HTMLSelectElement, lama: string) {
    if (!window.confirm(`Ubah peran ${nama} menjadi ${PERAN_LABEL[role] ?? role}?`)) { el.value = lama; return }
    try { await founderSetRole(id, role); setMsg('Peran diubah.'); reload() }
    catch (e) { setMsg(friendlyError(e, 'Peran gagal diubah.')) }
  }
  return (
    <Panel title="Staf, mentor, dan hak akses">
      {msg ? <p className="fm-msg" role="status">{msg}</p> : null}
      <ul className="fm-records">
        {tim.map((t) => (
          <li key={t.id}>
            <div className="fm-record-main">
              <strong>{t.nama}</strong>
              <span className="fd-status is-clear">{PERAN_LABEL[t.peran] ?? t.peran}{t.id === saya ? ' (kamu)' : ''}</span>
              <small>{t.email ?? ''} · bergabung {tgl(t.bergabung)}</small>
            </div>
            <select aria-label={`Peran ${t.nama}`} value={t.peran} className="fm-role-select"
              disabled={t.id === saya}
              onChange={(e) => void change(t.id, e.target.value, t.nama, e.target, t.peran)}>
              <option value="siswa">Siswa</option>
              <option value="mentor">Mentor</option>
              <option value="admin">Admin</option>
              <option value="founder">Founder</option>
            </select>
          </li>
        ))}
      </ul>
      <p className="fd-note">Peranmu sendiri terkunci. Daftar ini hanya staf/mentor/admin/Founder — siswa tidak ditampilkan, jadi menaikkan siswa jadi mentor lewat lamaran mentor di Persetujuan. Setiap perubahan tercatat di audit log.</p>
    </Panel>
  )
}

/* ---------- Pengaturan dokumen ---------- */

function DokumenEditor({ contentKey, label, publishKey }: { contentKey: string; label: string; publishKey: string }) {
  const [text, setText] = useState('')
  const [published, setPublished] = useState<{ text: string; published_at?: string } | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => {
    Promise.all([getFounderContent(contentKey), getFounderContent(publishKey)])
      .then(([draft, pub]: any[]) => {
        setText(typeof draft?.text === 'string' ? draft.text : '')
        setPublished(pub && typeof pub.text === 'string' && pub.text.trim() ? pub : null)
        setLoaded(true)
      })
      .catch(() => setMsg('Dokumen gagal dimuat — jangan simpan dulu, muat ulang halaman.'))
  }, [contentKey, publishKey])
  async function save() {
    if (!loaded) return
    try { await saveFounderContent(contentKey, { text }); setMsg('Draf tersimpan (belum berlaku di halaman publik).') }
    catch (e) { setMsg(friendlyError(e, 'Gagal menyimpan.')) }
  }
  async function publish() {
    if (!loaded || !text.trim()) { setMsg('Isi draf dulu sebelum menerbitkan.'); return }
    if (!window.confirm(`Terbitkan ${label} ini ke halaman publik? Versi terbit sebelumnya digantikan.`)) return
    try {
      const value = { text, published_at: new Date().toISOString() }
      await saveFounderContent(contentKey, { text })
      await saveFounderContent(publishKey, value)
      setPublished(value)
      setMsg(`${label} terbit ke halaman publik.`)
    } catch (e) { setMsg(friendlyError(e, 'Gagal menerbitkan.')) }
  }
  return (
    <div className="fm-form">
      <label>{label} (draf Founder)
        <textarea rows={6} value={text} disabled={!loaded} onChange={(e) => setText(e.target.value)}
          placeholder="Belum diisi. Tulis draf di sini, simpan, lalu Terbitkan bila sudah final." />
      </label>
      <p className="fd-note">
        {published
          ? `Versi berlaku di halaman publik diterbitkan ${published.published_at ? tgl(published.published_at) : ''} (${published.text.length} karakter).`
          : 'Belum ada versi terbit dari Founder — halaman publik memakai teks bawaan.'}
      </p>
      <div className="fm-form-actions">
        <button type="button" className="btn btn-ghost" disabled={!loaded} onClick={() => void save()}>Simpan Draf</button>
        <button type="button" className="btn btn-primary" disabled={!loaded} onClick={() => void publish()}>Terbitkan ke Halaman Publik</button>
        {msg ? <span className="fm-msg" role="status">{msg}</span> : null}
      </div>
    </div>
  )
}

function DpoEditor() {
  const [nama, setNama] = useState('')
  const [kontak, setKontak] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => {
    getFounderContent('dpo')
      .then((v: any) => {
        setNama(typeof v?.nama === 'string' ? v.nama : '')
        setKontak(typeof v?.kontak === 'string' ? v.kontak : '')
        setLoaded(true)
      })
      .catch(() => setMsg('Data DPO gagal dimuat.'))
  }, [])
  async function save() {
    if (!loaded) return
    try {
      await saveFounderContent('dpo', { nama: nama.trim(), kontak: kontak.trim() })
      setMsg('Identitas DPO tersimpan dan tampil di /privasi.')
    } catch (e) { setMsg(friendlyError(e, 'Gagal menyimpan.')) }
  }
  return (
    <div className="fm-form">
      <label>Nama DPO / penanggung jawab data
        <input value={nama} disabled={!loaded} onChange={(e) => setNama(e.target.value)} placeholder="Nama yang ditunjuk Founder" />
      </label>
      <label>Kontak DPO (email)
        <input value={kontak} disabled={!loaded} onChange={(e) => setKontak(e.target.value)} placeholder="mis. admin@sineverse.online" />
      </label>
      <div className="fm-form-actions">
        <button type="button" className="btn btn-primary" disabled={!loaded} onClick={() => void save()}>Simpan DPO</button>
        {msg ? <span className="fm-msg" role="status">{msg}</span> : null}
      </div>
    </div>
  )
}


/* ---------- Laporan Bulanan Founder 9 bagian ---------- */

function LaporanBulanan() {
  const now = new Date()
  const [month, setMonth] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`)
  const [model, setModel] = useState<ReportModel | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const load = useCallback(async (bulan: string) => {
    setBusy(true); setMsg(null)
    try { setModel(buildModel(await getFounderMonthlyReport(bulan))) }
    catch (e) { setMsg(friendlyError(e, 'Laporan bulanan gagal dimuat.')); setModel(null) }
    finally { setBusy(false) }
  }, [])
  useEffect(() => { void load(month) }, [load, month])

  return (
    <>
      <Panel title="Laporan Bulanan Founder (9 bagian)">
        <div className="fm-form">
          <label>Bulan laporan
            <input type="month" value={month} max={`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`}
              onChange={(e) => { if (e.target.value) setMonth(e.target.value) }} />
          </label>
        </div>
        <div className="fd-report-btns" style={{ marginTop: '.8rem' }}>
          <button type="button" className="btn btn-primary" disabled={!model || busy}
            onClick={() => { if (model) { try { printMonthlyReport(model) } catch (e) { setMsg(friendlyError(e, 'Jendela cetak gagal dibuka.')) } } }}>
            <Icon name="download" size={16} /> Unduh PDF
          </button>
          <button type="button" className="btn btn-secondary" disabled={!model || busy}
            onClick={() => { if (model) downloadMonthlyXlsx(model) }}>
            <Icon name="download" size={16} /> Unduh Excel
          </button>
          <button type="button" className="btn btn-secondary" disabled={!model || busy}
            onClick={() => {
              if (model) downloadText(`laporan-bulanan-founder-${month}.csv`,
                monthlyReportCsv(model), 'text/csv;charset=utf-8')
            }}>
            <Icon name="download" size={16} /> Unduh CSV
          </button>
        </div>
        <p className="fd-note">
          PDF lewat jendela cetak (pilih Simpan sebagai PDF). Excel 8 sheet dengan rumus dan grafik hidup:
          biru = data nyata, hitam = rumus, hijau = tautan antar-sheet.
          Antrean keputusan & status tiket/laporan adalah kondisi saat laporan dibuat, bukan akhir bulan terpilih. Bagian yang belum ada datanya (sumber pendaftar, NPS, rating, uptime/storage, target)
          tampil kosong jujur sampai dicatat di menu masing-masing.
        </p>
        {msg ? <p className="fm-msg" role="alert">{msg}</p> : null}
        {busy && !model ? <p className="muted">Memuat laporan…</p> : null}
      </Panel>
      {model ? (
        <>
          <style>{REPORT_CSS}</style>
          <div dangerouslySetInnerHTML={{ __html: reportHtml(model) }} />
        </>
      ) : null}
    </>
  )
}


/* ---------- Panel otomatis (migrasi 149) ---------- */
function AutoNote({ children }: { children: ReactNode }) {
  return <p className="fd-note">{children}</p>
}
function AutoList({ rows, empty }: { rows: { nama: string; meta?: string; nilai?: number; unit?: string }[]; empty: string }) {
  if (!rows.length) return <p className="muted">{empty}</p>
  return (
    <ul className="fm-records">
      {rows.map((r, i) => (
        <li key={`${r.nama}-${i}`}><div className="fm-record-main">
          <strong>{r.nama}</strong>
          {r.nilai !== undefined ? <span className="fd-status is-clear">{fmt(r.nilai)}{r.unit ? ` ${r.unit}` : ''}</span> : null}
          {r.meta ? <small>{r.meta}</small> : null}
        </div></li>
      ))}
    </ul>
  )
}
const gb = (bytes: unknown) => `${(Number(bytes ?? 0) / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 })} GB`

/* ---------- Isi per menu ---------- */

function SectionBody({ slug, ov, reload }: { slug: string; ov: FounderOverview; reload: () => void }) {
  const p = ov.pertumbuhan ?? {}; const e = ov.engagement ?? {}
  const d = ov.dampak ?? {}; const k = ov.komunitas ?? {}; const s = ov.sistem ?? {}; const m = ov.moderasi ?? {}
  const a = ov.auto ?? {}
  switch (slug) {
    case 'pertumbuhan': return (<>
      <Panel title="Pendaftar baru (siswa + mentor)">
        <Stats items={[
          ['7 hari terakhir', fmt(p.pendaftar_7)], ['30 hari terakhir', fmt(p.pendaftar_30)],
          ['90 hari terakhir', fmt(p.pendaftar_90)], ['Daftar tunggu kelas', fmt(p.daftar_tunggu)],
        ]} />
        <p className="fd-note">Grafik tren pendaftaran per jenjang ada di <Link to="/founder">Ringkasan</Link>.</p>
      </Panel>
      <Panel title="Rasio daftar → mulai belajar">
        <Stats items={[
          ['Total siswa', fmt(p.siswa_total)],
          ['Sudah daftar kelas', fmt(p.siswa_daftar_kelas), pct(p.siswa_daftar_kelas, p.siswa_total)],
          ['Sudah mulai belajar', fmt(p.siswa_mulai_belajar), pct(p.siswa_mulai_belajar, p.siswa_total)],
        ]} />
      </Panel>
      <Panel title="Sebaran wilayah">
        <h3 className="fd-subhead">Provinsi</h3>
        <BarList rows={(p.sebaran_provinsi ?? []).map((x: any) => ({ nama: x.provinsi, nilai: x.siswa }))} unit="siswa" />
        <h3 className="fd-subhead">Kabupaten/Kota</h3>
        <BarList rows={(p.sebaran_kabupaten ?? []).map((x: any) => ({ nama: x.kabupaten, nilai: x.siswa }))} unit="siswa" />
      </Panel>
      <Panel title="Sumber trafik (otomatis dari formulir daftar)">
        <h3 className="fd-subhead">Pendaftar akun</h3>
        <BarList rows={(a.sumber_trafik ?? []).map((x: any) => ({ nama: x.sumber, nilai: x.jumlah }))} unit="pendaftar" />
        <h3 className="fd-subhead">Daftar tunggu peluncuran</h3>
        <BarList rows={(a.sumber_daftar_tunggu ?? []).map((x: any) => ({ nama: x.sumber, nilai: x.jumlah }))} unit="orang" />
        <AutoNote>Kolom “Tahu SINEVERSE dari mana?” di formulir pendaftaran dan daftar tunggu mengisi panel ini otomatis.</AutoNote>
      </Panel>
    </>)
    case 'engagement': return (<>
      <Panel title="Siswa aktif">
        <Stats items={[
          ['Aktif 1 hari', fmt(e.aktif_1_hari)], ['Aktif 7 hari', fmt(e.aktif_7_hari)],
          ['Aktif 30 hari', fmt(e.aktif_30_hari)],
          ['Berhenti 30 hari', fmt(e.berhenti_30_hari), 'daftar kelas, tanpa progres'],
        ]} />
        <p className="fd-note">Aktif = progres pelajaran, tugas, diskusi, postingan, atau kuis.</p>
      </Panel>
      <Panel title="Completion rate">
        <Stats items={[
          ['Pendaftaran kelas', fmt(e.pendaftaran_kelas)],
          ['Sertifikat kelas', fmt(e.sertifikat_kelas), pct(e.sertifikat_kelas, e.pendaftaran_kelas)],
          ['Pertemuan selesai', fmt(e.pertemuan_selesai)],
          ['Tugas terkumpul', fmt(e.tugas_terkumpul)],
        ]} />
      </Panel>
      <Panel title="NPS & survei kepuasan (otomatis dari siswa & mentor)">
        <Stats items={[
          ['Skor NPS bulan ini', a.nps?.skor === null || a.nps?.skor === undefined ? '—' : fmt(a.nps.skor)],
          ['Responden', fmt(a.nps?.responden)],
          ['Rata-rata skor 0–10', a.nps?.rata_rata === null || a.nps?.rata_rata === undefined ? '—' : String(a.nps.rata_rata)],
          ['NPS bulan lalu', a.nps_lalu?.skor === null || a.nps_lalu?.skor === undefined ? '—' : fmt(a.nps_lalu.skor)],
        ]} />
        <AutoNote>Siswa dan mentor mengisi survei bulanan di menu Suara Siswa &amp; Mentor; skor NPS terhitung otomatis.</AutoNote>
      </Panel>
    </>)
    case 'mentor': {
      const daftar: any[] = ov.mentor?.daftar ?? []; const pipe = ov.mentor?.pipeline ?? {}
      return (<>
        <Panel title="Mentor per kelas & siswa">
          <BarList rows={daftar.map((x) => ({
            nama: x.nama, nilai: x.siswa,
            meta: `${fmt(x.kelas)} kelas · ${fmt(x.tugas_dinilai)} tugas dinilai · terakhir ${tgl(x.aktivitas_terakhir)}`,
          }))} unit="siswa" />
          <p className="fd-note">Mentor tanpa aktivitas penilaian tampil dengan tanggal terakhir kosong — itu sinyal jarang aktif.</p>
        </Panel>
        <Panel title="Sertifikat Mentor Berbasis KPI">
          <MentorKpiPanel mode="founder" />
        </Panel>
        {/* Keaktifan & teguran (migrasi 129): Founder baca saja, tanpa
            form teguran — mengirim teguran tugas admin. */}
        <Panel title="Keaktifan & Teguran (baca saja)">
          <PresenceReadOnlyPanel />
        </Panel>
        <Panel title="Pipeline rekrutmen mentor">
          <Stats items={[
            ['Menunggu', fmt(pipe.menunggu)], ['Disetujui', fmt(pipe.disetujui)],
            ['Revisi', fmt(pipe.revisi)], ['Ditolak', fmt(pipe.ditolak)],
          ]} />
          <p className="fd-note">Putuskan lamaran di menu <Link to="/founder/menu/persetujuan">Persetujuan</Link>.</p>
        </Panel>
        <Panel title="Rating mentor (otomatis dari rating siswa)">
          <AutoList empty="Belum ada rating siswa untuk mentor."
            rows={(a.mentor_rating ?? []).map((x: any) => ({
              nama: x.nama, nilai: Number(x.rating), unit: '/ 5',
              meta: `${fmt(x.responden)} rating siswa`,
            }))} />
        </Panel>
      </>)
    }
    case 'kelas': {
      const daftar: any[] = ov.kelas?.daftar ?? []
      return (<>
        <Panel title="Kelas terpopuler → sepi peminat">
          <BarList rows={daftar.map((x) => ({
            nama: x.judul, nilai: x.peserta,
            meta: `${(x.jenjang ?? []).join('/').toUpperCase()} · ${fmt(x.sertifikat)} sertifikat · ${fmt(x.daftar_tunggu)} daftar tunggu`,
          }))} unit="peserta" />
        </Panel>
        <Panel title="Permintaan kelas & usulan fitur (otomatis + voting siswa)">
          <AutoList empty="Belum ada permintaan kelas atau usulan fitur dari siswa/mentor."
            rows={(a.permintaan ?? []).map((x: any) => ({
              nama: x.nama, nilai: x.jumlah, unit: 'suara',
              meta: `${x.kind === 'permintaan_kelas' ? 'Permintaan kelas' : 'Usulan fitur'} · ${x.status} · oleh ${x.pengusul ?? '—'}${x.detail ? ` · ${x.detail}` : ''}`,
            }))} />
          <AutoNote>Siswa dan mentor mengajukan serta memberi suara di menu Suara Siswa &amp; Mentor; Admin menindaklanjuti statusnya.</AutoNote>
        </Panel>
      </>)
    }
    case 'dampak': return (<>
      <Panel title="Dampak platform">
        <Stats items={[
          ['Lulusan', fmt(d.lulusan)], ['Sertifikat terbit', fmt(d.sertifikat_total)],
          ['Badge SMP diraih', fmt(d.badge_smp)], ['Film tayang', fmt(d.film_tayang)],
          ['Proyek', fmt(d.proyek)],
        ]} />
        <h3 className="fd-subhead">Sertifikat per jenis</h3>
        <BarList rows={(d.sertifikat_per_jenis ?? []).map((x: any) => ({ nama: x.jenis, nilai: x.jumlah }))} />
      </Panel>
      <RecordCrud readOnly category="testimoni" title="Testimoni (dikelola Admin)"
        emptyText="Belum ada testimoni tercatat."
        fields={[{ key: 'nama', label: 'Nama' }, { key: 'asal', label: 'Sekolah / asal' },
          { key: 'isi', label: 'Isi testimoni', type: 'textarea' }]} />
    </>)
    case 'alumni': return (
      <Panel title="Data alumni (otomatis dari sertifikat kelulusan)">
        <AutoList empty="Belum ada lulusan dengan sertifikat kelulusan valid."
          rows={(a.alumni ?? []).map((x: any) => ({
            nama: x.nama,
            meta: `Lulus ${x.tahun}${x.sekolah ? ` · ${x.sekolah}` : ''}${x.status ? ` · ${x.status}` : ''}${x.perkembangan ? ` · ${x.perkembangan}` : ''}`,
          }))} />
        <AutoNote>Daftar alumni terisi otomatis saat sertifikat kelulusan terbit. Admin melengkapi perkembangan sekarang; Founder memantau.</AutoNote>
      </Panel>
    )
    case 'kemitraan': return (<>
      <Panel title="Minat sekolah mitra (dari formulir platform)">
        <Stats items={[['Sekolah asal siswa terdaftar', fmt(ov.kemitraan?.sekolah_terdaftar)]]} />
        {(ov.kemitraan?.minat_sekolah ?? []).length === 0
          ? <p className="muted">Belum ada sekolah yang mengisi minat kemitraan.</p>
          : <BarList rows={(ov.kemitraan.minat_sekolah).map((x: any) => ({
              nama: x.nama, nilai: x.perkiraan_siswa ?? 0,
              meta: `${x.kota ?? ''} · ${x.status ?? ''} · ${tgl(x.tanggal)}`,
            }))} unit="perkiraan siswa" />}
      </Panel>
      <PilotSekolahPanel />
      <RecordCrud readOnly approveStatus="Sepakat" category="kemitraan" title="Partner & sponsor (dikelola Admin, Founder menyetujui)"
        emptyText="Belum ada partner/sponsor tercatat."
        statuses={['Prospek', 'Proposal terkirim', 'Negosiasi', 'Sepakat', 'Berjalan', 'Selesai', 'Ditolak']}
        fields={[{ key: 'jenis', label: 'Jenis', type: 'select', options: ['Sekolah', 'Komunitas', 'Sponsor', 'Pemerintah', 'Media', 'Lainnya'] },
          { key: 'kontak', label: 'Kontak' }, { key: 'nilai', label: 'Nilai / dukungan' },
          { key: 'catatan', label: 'Catatan', type: 'textarea' }]} />
    </>)
    case 'target': return (<>
      <Panel title="Angka saat ini (otomatis dari sistem)">
        <Stats items={[
          ['Total siswa', fmt(a.target_otomatis?.total_siswa)],
          ['Siswa aktif 30 hari', fmt(a.target_otomatis?.siswa_aktif_30)],
          ['Total mentor', fmt(a.target_otomatis?.total_mentor)],
          ['Total kelas', fmt(a.target_otomatis?.total_kelas)],
          ['Lulusan', fmt(a.target_otomatis?.lulusan)],
          ['Sertifikat valid', fmt(a.target_otomatis?.sertifikat)],
          ['Daftar tunggu', fmt(a.target_otomatis?.daftar_tunggu)],
        ]} />
        <AutoNote>Founder hanya menetapkan angka target; angka saat ini tidak diketik lagi.</AutoNote>
      </Panel>
      <RecordCrud category="target" title="Target per kuartal"
        emptyText="Belum ada target tercatat. Tetapkan target kuartal di sini."
        statuses={['Berjalan', 'Tercapai', 'Meleset', 'Dibatalkan']}
        fields={[{ key: 'kuartal', label: 'Kuartal (mis. Q1 2027)' }, { key: 'angka_target', label: 'Angka target', type: 'number', min: 0 },
          { key: 'catatan', label: 'Catatan', type: 'textarea' }]} />
      <RecordCrud category="roadmap" title="Roadmap pengembangan fitur"
        emptyText="Belum ada roadmap tercatat."
        statuses={['Rencana', 'Dikerjakan', 'Uji coba', 'Selesai', 'Ditunda']}
        fields={[{ key: 'target_waktu', label: 'Target waktu' }, { key: 'progres', label: 'Progres %', type: 'number', min: 0, max: 100 },
          { key: 'catatan', label: 'Catatan', type: 'textarea' }]} />
    </>)
    case 'persetujuan': return <Persetujuan />
    case 'feedback': {
      const f = ov.feedback ?? {}
      return (<>
        <Panel title="Tiket bantuan siswa/mentor">
          <h3 className="fd-subhead">Per status</h3>
          <BarList rows={(f.tiket_per_status ?? []).map((x: any) => ({ nama: TIKET_STATUS[x.status] ?? x.status, nilai: x.jumlah }))} />
          <h3 className="fd-subhead">Per kategori</h3>
          <BarList rows={(f.tiket_per_kategori ?? []).map((x: any) => ({ nama: TIKET_KATEGORI[x.kategori] ?? x.kategori, nilai: x.jumlah }))} />
          <h3 className="fd-subhead">Terbaru</h3>
          {(f.tiket_terbaru ?? []).length === 0 ? <p className="muted">Belum ada tiket.</p> : (
            <ul className="fm-records">
              {f.tiket_terbaru.map((t: any, i: number) => (
                <li key={i}><div className="fm-record-main">
                  <strong>{t.subjek}</strong><span className="fd-status is-clear">{TIKET_STATUS[t.status] ?? t.status}</span>
                  <small>{TIKET_KATEGORI[t.kategori] ?? t.kategori} · prioritas {TIKET_PRIORITAS[t.prioritas] ?? t.prioritas} · {tgl(t.tanggal)}</small>
                </div></li>
              ))}
            </ul>
          )}
          <p className="fd-note">Umpan balik jawaban SINEBOT terkumpul: {fmt(f.umpan_balik_ai)}.</p>
        </Panel>
        <Panel title="Survei kepuasan (otomatis)">
          <Stats items={[
            ['Skor NPS bulan ini', a.nps?.skor === null || a.nps?.skor === undefined ? '—' : fmt(a.nps.skor)],
            ['Responden', fmt(a.nps?.responden)],
            ['Promoter', fmt(a.nps?.promoter)], ['Detractor', fmt(a.nps?.detractor)],
          ]} />
          <AutoNote>Masukan luar tiket diarahkan Admin masuk tiket bantuan; survei diisi siswa/mentor di menu Suara Siswa &amp; Mentor.</AutoNote>
        </Panel>
      </>)
    }
    case 'catatan-keputusan': return (
      <RecordCrud category="keputusan" title="Catatan & keputusan strategis"
        emptyText="Belum ada keputusan tercatat. Simpan keputusan penting beserta alasannya sebagai arsip."
        statuses={['Berlaku', 'Diganti', 'Dibatalkan']}
        fields={[{ key: 'tanggal', label: 'Tanggal keputusan', type: 'date' },
          { key: 'alasan', label: 'Alasan', type: 'textarea' },
          { key: 'dampak', label: 'Dampak / tindak lanjut', type: 'textarea' }]} />
    )
    case 'komunitas': return (<>
      <Panel title="Aktivitas komunitas & acara">
        <Stats items={[
          ['Komunitas', fmt(k.komunitas)], ['Postingan forum', fmt(k.postingan)],
          ['Postingan 30 hari', fmt(k.postingan_30_hari)], ['Acara', fmt(k.acara)],
          ['Acara mendatang', fmt(k.acara_mendatang)], ['Pendaftar acara', fmt(k.pendaftar_acara)],
          ['Pengumuman terbit', fmt(k.pengumuman_terbit)],
        ]} />
        <p className="fd-note">
          Kirim pengumuman dari <Link to="/founder/pengumuman">Pengumuman Founder</Link>.
        </p>
      </Panel>
      <Panel title="Kirim pengumuman ke siswa & mentor">
        <FounderTools onlyTab="pengumuman" />
      </Panel>
    </>)
    case 'sistem': {
      // Baris terbaru hampir selalu 'memeriksa' (hasil ping baru terkumpul
      // pada pemeriksaan jam berikutnya): status/HTTP/respons yang ditampilkan
      // adalah pemeriksaan SELESAI terakhir, bukan baris yang sedang jalan.
      const riwayat: any[] = a.sistem?.riwayat ?? []
      const selesai = riwayat.find((x) => x.site_status === 'sehat' || x.site_status === 'bermasalah')
      const terakhirAt = a.sistem?.terakhir?.checked_at
      const basi = terakhirAt
        ? Date.now() - new Date(terakhirAt).getTime() > 2 * 3_600_000
        : false
      return (<>
      <Panel title="Kondisi platform">
        <Stats items={[
          ['Pengguna total', fmt(s.pengguna_total)], ['Pelajaran', fmt(s.pelajaran)],
          ['Film total', fmt(s.film_total)], ['Film tayang', fmt(s.film_tayang)],
          ['Materi pustaka', fmt(s.materi_pustaka)], ['Tiket terbuka', fmt(s.tiket_terbuka)],
        ]} />
      </Panel>
      <Panel title="Kesehatan sistem (pemeriksaan otomatis tiap jam)">
        <Stats items={[
          ['Status situs terakhir', selesai?.site_status ?? 'memeriksa',
            selesai?.http_status ? `HTTP ${selesai.http_status}` : undefined],
          ['Uptime 30 hari', a.sistem?.uptime_30_hari === null || a.sistem?.uptime_30_hari === undefined
            ? '—' : `${a.sistem.uptime_30_hari}%`],
          ['Storage terpakai', gb(a.sistem?.terakhir?.storage_bytes),
            `${fmt(a.sistem?.terakhir?.storage_objects)} file`],
          ['Error tercatat 24 jam', fmt(a.sistem?.terakhir?.error_count_24h)],
          ['Pemeriksaan terakhir', tgl(a.sistem?.terakhir?.checked_at)],
          ['Respons situs', selesai?.response_ms === null || selesai?.response_ms === undefined
            ? '—' : `${fmt(selesai.response_ms)} ms`],
        ]} />
        {basi ? (
          <p className="fm-msg" role="alert">
            Pemeriksaan otomatis terakhir lebih dari 2 jam lalu ({tgl(terakhirAt)}).
            Jadwal pemeriksaan per jam mungkin berhenti; status di atas belum tentu kondisi sekarang.
          </p>
        ) : null}
        <AutoList empty="Pemeriksaan otomatis pertama sedang berjalan."
          rows={riwayat.slice(0, 8).map((x: any) => ({
            nama: `${tgl(x.checked_at)} · ${x.site_status}`,
            meta: `HTTP ${x.http_status ?? '—'} · storage ${gb(x.storage_bytes)} · error 24 jam ${fmt(x.error_count_24h)}`,
          }))} />
      </Panel>
    </>)
    }
    case 'moderasi': return (<>
      <Panel title="Moderasi & keamanan">
        <Stats items={[
          ['Laporan terbuka', fmt(m.laporan_terbuka)], ['Laporan selesai', fmt(m.laporan_selesai)],
          ['Laporan ditolak', fmt(m.laporan_ditolak)],
          ['Postingan menunggu', fmt(m.postingan_menunggu)],
          ['Postingan disembunyikan', fmt(m.postingan_disembunyikan)],
          ['Diskusi menunggu', fmt(m.diskusi_menunggu)],
        ]} />
        <p className="fd-note">Laporan &amp; postingan diputuskan admin / mentor moderator SMP; Founder memantau angka di sini dan antreannya di menu <Link to="/founder/menu/persetujuan">Persetujuan</Link>. Pesan Dinding Semangat bisa Founder sembunyikan atau hapus langsung di bawah ini.</p>
      </Panel>
      <Panel title="Dinding Semangat">
        <DindingSemangatModeration />
      </Panel>
      <Panel title="Akun ter-flag (otomatis dari laporan moderasi)">
        <AutoList empty="Belum ada akun yang dilaporkan."
          rows={(a.akun_flag ?? []).map((x: any) => ({
            nama: x.nama, nilai: x.jumlah, unit: 'laporan',
            meta: `${x.status} · terakhir ${tgl(x.tanggal)}${x.alasan ? ` · ${x.alasan}` : ''}`,
          }))} />
      </Panel>
    </>)
    case 'tim': return <Tim ov={ov} reload={reload} />
    case 'keuangan-webinar': return (
      <Panel title="Keuangan Webinar Umum">
        <FounderWebinarFinance />
      </Panel>
    )
    case 'laporan': return (<>
      <Panel title="Laporan Webinar Umum">
        <FounderWebinarReport />
      </Panel>
      <LaporanBulanan />
      <Panel title="Export ringkasan dashboard (arsip cepat)">
        <FounderTools onlyTab="laporan" />
        <p className="fd-note">CSV/PDF ringkas kondisi dashboard saat ini, di luar laporan bulanan 9 bagian di atas.</p>
      </Panel>
    </>)
    case 'pengaturan': return (<>
      <Panel title="Pendaftaran publik">
        <RegistrationGateToggle />
        <p className="fd-note">Pra-launching pendaftaran ditutup di tampilan dan server. Buka sakelar ini saat launching agar siswa dan mentor baru bisa mendaftar.</p>
      </Panel>
      <Panel title="Dokumen resmi Founder">
        <DokumenEditor contentKey="syarat_ketentuan" label="Syarat & Ketentuan" publishKey="syarat_terbit" />
        <DokumenEditor contentKey="kebijakan_privasi" label="Kebijakan Privasi" publishKey="privasi_terbit" />
        <DokumenEditor contentKey="hak_cipta" label="Hak Cipta Konten" publishKey="hak_cipta_terbit" />
        <DpoEditor />
        <p className="fd-note">
          Halaman publik yang berlaku sekarang: <Link to="/syarat">/syarat</Link> ·{' '}
          <Link to="/privasi">/privasi</Link> · <Link to="/kebijakan-perlindungan-anak">perlindungan anak</Link>.
          Draf hanya berlaku setelah Founder menekan Terbitkan; halaman publik membaca versi terbit (fallback teks bawaan bila belum ada). Admin tidak punya akses tulis dokumen ini.
        </p>
      </Panel>
      <Panel title="Audit log (riwayat perubahan penting)">
        {(ov.audit ?? []).length === 0 ? <p className="muted">Belum ada catatan audit.</p> : (
          <ul className="fm-records">
            {ov.audit.map((a: any, i: number) => (
              <li key={i}><div className="fm-record-main">
                <strong>{a.aksi}</strong>
                <small>{a.pelaku} · {a.sasaran} · {tgl(a.tanggal)}
                  {a.rincian && typeof a.rincian === 'object'
                    ? ` · ${Object.entries(a.rincian)
                        .filter(([k2, v2]) => v2 !== null && !['user_id', 'email', 'actor_id'].includes(k2))
                        .map(([k2, v2]) => `${k2.replace(/_/g, ' ')}: ${String(v2)}`).join(', ')}`
                    : ''}</small>
              </div></li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="Kelola Founder lain">
        <p className="fd-note">
          <Link to="/founder/catatan">Catatan badge SMP</Link> ·{' '}
          <Link to="/founder/peralatan">Quote harian & peralatan</Link> ·{' '}
          <Link to="/showcase">Founder's Picks di Etalase</Link>
        </p>
      </Panel>
    </>)
    default: return <p className="muted">Menu tidak ditemukan.</p>
  }
}

export default function FounderMenuPage() {
  const { slug } = useParams()
  const [ov, setOv] = useState<FounderOverview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [showNav, setShowNav] = useState(false)

  const load = useCallback(async () => {
    try { const [ov, auto] = await Promise.all([getFounderOverview(), getFounderAutomation().catch(() => ({}))]); setOv({ ...ov, auto }); setError(null) }
    catch (e) { setError(friendlyError(e, 'Data Founder gagal dimuat.')) }
  }, [])
  useEffect(() => { void load() }, [load])

  if (!slug) {
    return (
      <div className="page fm-page">
        <header className="page-header fd-tool-head">
          <span className="page-header-icon"><Icon name="admin" size={26} /></span>
          <div className="page-header-text">
            <h1>Menu Founder</h1>
            <p className="muted">19 menu lengkap akun Founder, berkelompok A–E. Ketuk satu menu untuk membuka halamannya.</p>
          </div>
        </header>
        <FounderNav />
      </div>
    )
  }
  if (slug === 'ringkasan') return <Navigate to="/founder" replace />
  const item = FOUNDER_MENU_FLAT.find((i) => i.slug === slug)
  if (!item) return <Navigate to="/founder/menu" replace />

  return (
    <div className="page fm-page">
      <p className="fd-back-row">
        <Link to="/founder/menu" className="fd-back-link">← Menu Founder</Link>
        <button type="button" className="btn btn-ghost btn-small" onClick={() => setShowNav(!showNav)}>
          {showNav ? 'Tutup daftar menu' : 'Semua menu A–E'}
        </button>
      </p>
      {showNav ? <FounderNav active={slug} /> : null}
      <header className="page-header fd-tool-head">
        <span className="page-header-icon"><Icon name={item.icon} size={26} /></span>
        <div className="page-header-text">
          <h1>{item.label}</h1>
          <p className="muted">{item.desc}</p>
        </div>
      </header>
      {slug === 'persetujuan' || slug === 'laporan' || slug === 'keuangan-webinar' ? (
        <div className="fd fm-body">
          <SectionBody slug={slug} ov={ov ?? {}} reload={() => void load()} />
        </div>
      ) : (
        <>
          {error ? <p className="fm-msg" role="alert">{error}</p> : null}
          {!ov && !error ? <p className="muted">Memuat data…</p> : null}
          {ov ? (
            <div className="fd fm-body">
              <SectionBody slug={slug} ov={ov} reload={() => void load()} />
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
