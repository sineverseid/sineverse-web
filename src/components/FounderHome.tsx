// Beranda Founder (13 Des 2026, interaktif): semua kartu/baris bisa
// diklik — detail dibuka di drawer, kursus menuju /course/:id, tautan
// hanya ke halaman yang bisa diakses Founder (bukan /admin/*).
// Data agregat + antrean aman dari RPC get_founder_dashboard()
// (migrasi 112–114, gerbang is_founder()).
// Tanpa data pribadi sensitif, tanpa isi chat/postingan anak.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { friendlyError } from '../lib/friendlyError'
import { SMP_BADGE_CATALOG, SMP_BADGE_FOUNDER_NOTES } from '../lib/smpBadges'
import { founderDecide, getBadgeNotes } from '../lib/founder'
import { useAuth } from '../context/AuthContext'
import Icon, { type IconName } from './icons'

type Num = Record<string, number>
interface SchoolRow {
  nama: string; jenjang?: string | null; provinsi?: string | null
  kabupaten?: string | null; siswa: number; siswa_terbaru?: string
  siswa_smp?: number; siswa_sma?: number; siswa_smk?: number; siswa_lain?: number
  pendaftaran_kursus?: number; badge_smp?: number; sertifikat?: number
}
interface RegionRow { provinsi?: string; kabupaten?: string; siswa: number; sekolah?: number }
interface CourseRow {
  id?: string; nama: string; jenjang?: string | null; jenjangs?: string[] | null
  peserta: number; tugas_terkumpul: number
}
interface Delta { baru?: number; selisih?: number; periode_lalu?: number; persen?: number | null }
interface TrendRow {
  tanggal: string; jumlah: number; siswa: number; mentor?: number
  smp?: number; sma?: number; smk?: number; siswa_lain?: number
}
interface QueueItem {
  id?: string
  nama?: string; judul?: string; kursus?: string; komunitas?: string
  jenis?: string; keahlian?: string; jenjang?: string | null
  jumlah?: number; tanggal?: string; status?: string
}
interface FounderData {
  generated_at: string
  pengguna: Num
  persetujuan_orang_tua: Num
  belajar: Num
  karya: Num
  mentor: Num
  keamanan: Num
  keputusan: Num
  antrean?: Record<string, QueueItem[]>
  sekolah_terbanyak: SchoolRow[]
  sebaran_provinsi: RegionRow[]
  sebaran_kabupaten: RegionRow[]
  sekolah_baru: SchoolRow[]
  kursus_teraktif: CourseRow[]
  delta?: Record<string, Delta>
  tren_pendaftaran?: TrendRow[]
}

const fmt = (n: number | undefined) => new Intl.NumberFormat('id-ID').format(n ?? 0)
const jenjangLabel = (j?: string | null) => (j ? j.toUpperCase() : '—')
const daerah = (s: SchoolRow) => [s.kabupaten, s.provinsi].filter(Boolean).join(', ') || 'daerah belum diisi'
const tgl = (iso?: string) => (iso
  ? new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
  : '—')

const STATUS_LABEL: Record<string, string> = {
  pending: 'Menunggu', open: 'Terbuka', baru: 'Baru', diproses: 'Diproses',
  menunggu: 'Menunggu', disetujui: 'Disetujui', approved: 'Disetujui',
}
const JENIS_LABEL: Record<string, string> = {
  hapus_akun_data: 'Hapus akun/data', akses_data: 'Akses data',
  koreksi_data: 'Koreksi data', akun: 'Persetujuan akun',
  mentor_group_message: 'Pesan grup mentor',
}
const statusLabel = (s?: string) => (s ? STATUS_LABEL[s] ?? s : 'Menunggu')
const jenisLabel = (s?: string) => (s ? JENIS_LABEL[s] ?? s.replace(/_/g, ' ') : '—')

function Chev() {
  return <span className="fd-chev" aria-hidden="true">›</span>
}

function DeltaChip({ delta, mode }: { delta?: Delta; mode?: 'baru' | 'selisih' }) {
  if (!delta) return null
  const v = mode === 'selisih' ? (delta.selisih ?? 0) : (delta.baru ?? 0)
  const sign = v > 0 ? '+' : ''
  const pct = delta.persen != null ? ` (${delta.persen > 0 ? '+' : ''}${fmt(delta.persen)}%)` : ''
  const cls = v > 0 ? 'is-up' : v < 0 ? 'is-down' : 'is-flat'
  return (
    <span className={`fd-delta ${cls}`} title="Baru dalam 7 hari terakhir">
      {v > 0 ? '▲' : v < 0 ? '▼' : '—'} {sign}{fmt(v)}{pct}
      <small> 7 hari</small>
    </span>
  )
}

function Kpi({ icon, num, label, sub, tone, delta, deltaMode, onClick }: {
  icon: IconName; num: number | undefined; label: string; sub?: string
  tone?: 'alert' | 'ok'; delta?: Delta; deltaMode?: 'baru' | 'selisih'
  onClick: () => void
}) {
  return (
    <button type="button" className={`fd-kpi fd-click${tone ? ` fd-kpi-${tone}` : ''}`}
      onClick={onClick} aria-label={`Lihat detail ${label}: ${fmt(num)}`}>
      <span className="fd-kpi-icon"><Icon name={icon} size={20} /></span>
      <span className="fd-kpi-body">
        <span className="fd-kpi-num">{fmt(num)}</span>
        <span className="fd-kpi-label">{label}</span>
        <DeltaChip delta={delta} mode={deltaMode} />
        {sub ? <span className="fd-kpi-sub">{sub}</span> : null}
      </span>
      <Chev />
    </button>
  )
}

/** Warna jenjang sama persis dengan donut Siswa per Jenjang. */
const JENJANG_COLORS = { smp: '#16865e', sma: '#172438', smk: '#57b98a', lain: '#c3cedb' }
const MENTOR_COLOR = '#d97706'
const SEMUA_COLOR = '#94a3b8'

type TrendKey = 'semua' | 'smp' | 'sma' | 'smk' | 'mentor'
const TREND_SERIES: { key: TrendKey; label: string; color: string; dash?: string; width: number }[] = [
  { key: 'semua', label: 'Semua', color: SEMUA_COLOR, width: 2 },
  { key: 'smp', label: 'SMP', color: JENJANG_COLORS.smp, width: 2.8 },
  { key: 'sma', label: 'SMA', color: JENJANG_COLORS.sma, width: 2.8 },
  { key: 'smk', label: 'SMK', color: JENJANG_COLORS.smk, width: 2.8 },
  { key: 'mentor', label: 'Mentor', color: MENTOR_COLOR, dash: '6 4', width: 2.4 },
]
const trendVal = (r: TrendRow, k: TrendKey) =>
  k === 'semua' ? r.jumlah : (r[k] ?? 0)

/** Grafik tren per jenjang: legenda bisa diketuk untuk tampil/sembunyi,
    semua titik hari bisa diklik (termasuk 0). */
function TrendChart({ rows }: { rows: TrendRow[] }) {
  const [sel, setSel] = useState(rows.length - 1)
  const [hidden, setHidden] = useState<Set<TrendKey>>(new Set())
  const toggle = (k: TrendKey) => setHidden((prev) => {
    const next = new Set(prev)
    if (next.has(k)) next.delete(k)
    else if (next.size < TREND_SERIES.length - 1) next.add(k)
    return next
  })
  const visible = TREND_SERIES.filter((s) => !hidden.has(s.key))
  const W = 640, H = 210, PAD = { l: 34, r: 10, t: 14, b: 26 }
  const max = Math.max(1, ...rows.flatMap((r) => visible.map((s) => trendVal(r, s.key))))
  const x = (i: number) => PAD.l + (i / Math.max(1, rows.length - 1)) * (W - PAD.l - PAD.r)
  const y = (v: number) => PAD.t + (1 - v / max) * (H - PAD.t - PAD.b)
  const path = (k: TrendKey) => rows.map((r, i) =>
    `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(trendVal(r, k)).toFixed(1)}`).join(' ')
  const area = `${path('semua')} L${x(rows.length - 1).toFixed(1)},${(H - PAD.b).toFixed(1)} L${x(0).toFixed(1)},${(H - PAD.b).toFixed(1)} Z`
  const total = (k: TrendKey) => rows.reduce((a, r) => a + trendVal(r, k), 0)
  const label = (t: string) => new Date(`${t}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
  const labelPanjang = (t: string) => new Date(`${t}T00:00:00`).toLocaleDateString('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })
  const ticks = [0, Math.floor((rows.length - 1) / 2), rows.length - 1]
  const r = rows[Math.min(sel, rows.length - 1)]
  const lain = Math.max(0, r.jumlah - (r.smp ?? 0) - (r.sma ?? 0) - (r.smk ?? 0)
    - (r.siswa_lain ?? 0) - (r.mentor ?? 0))
  const rincian = (row: TrendRow) =>
    `${fmt(row.jumlah)} pengguna baru: SMP ${fmt(row.smp)}, SMA ${fmt(row.sma)}, ` +
    `SMK ${fmt(row.smk)}, mentor ${fmt(row.mentor)}`
  return (
    <div>
      <div className="fd-trend-head">
        <span><strong>{fmt(total('semua'))}</strong> pengguna baru · <strong>{fmt(total('smp') + total('sma') + total('smk'))}</strong> siswa SMP/SMA/SMK</span>
        <span className="fd-trend-hint">Ketuk legenda untuk tampil/sembunyi · ketuk titik hari untuk detail</span>
      </div>
      <div className="fd-trend-chips" role="group" aria-label="Pilih garis grafik">
        {TREND_SERIES.map((s) => (
          <button key={s.key} type="button" onClick={() => toggle(s.key)}
            className={`fd-trend-chip${hidden.has(s.key) ? ' is-off' : ''}`}
            aria-pressed={!hidden.has(s.key)}
            aria-label={`${hidden.has(s.key) ? 'Tampilkan' : 'Sembunyikan'} garis ${s.label}`}>
            <span className="fd-trend-swatch" style={{ background: s.color }} />
            {s.label} <strong>{fmt(total(s.key))}</strong>
          </button>
        ))}
      </div>
      <svg className="fd-trend" viewBox={`0 0 ${W} ${H}`} role="group"
        aria-label={`Tren pendaftaran 30 hari per jenjang: SMP ${fmt(total('smp'))}, SMA ${fmt(total('sma'))}, SMK ${fmt(total('smk'))}, mentor ${fmt(total('mentor'))}. Setiap titik hari bisa dipilih.`}>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(max * f)} y2={y(max * f)} className="fd-trend-grid" />
            <text x={PAD.l - 6} y={y(max * f) + 4} textAnchor="end" className="fd-trend-axis">{fmt(Math.round(max * f))}</text>
          </g>
        ))}
        {!hidden.has('semua') ? <path d={area} className="fd-trend-area" /> : null}
        {visible.map((s) => (
          <path key={s.key} d={path(s.key)} fill="none" stroke={s.color}
            strokeWidth={s.width} strokeDasharray={s.dash}
            strokeLinejoin="round" strokeLinecap="round" />
        ))}
        <line x1={x(sel)} x2={x(sel)} y1={PAD.t} y2={H - PAD.b} className="fd-trend-sel-line" />
        {rows.map((row, i) => (
          <g key={row.tanggal}>
            {visible.filter((s) => s.key !== 'semua').map((s) => (
              <circle key={s.key} cx={x(i)} cy={y(trendVal(row, s.key))}
                r={i === sel ? 4.6 : trendVal(row, s.key) > 0 ? 3 : 0}
                fill="#fff" stroke={s.color} strokeWidth="2" />
            ))}
            <circle cx={x(i)} cy={y(row.jumlah)} r="15" className="fd-trend-hit"
              role="button" tabIndex={0}
              aria-label={`${labelPanjang(row.tanggal)}: ${rincian(row)}`}
              aria-pressed={i === sel}
              onClick={() => setSel(i)}
              onFocus={() => setSel(i)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(i) }
                if (e.key === 'ArrowRight') setSel(Math.min(rows.length - 1, i + 1))
                if (e.key === 'ArrowLeft') setSel(Math.max(0, i - 1))
              }}>
              <title>{label(row.tanggal)}: {rincian(row)}</title>
            </circle>
          </g>
        ))}
        {ticks.map((i, ti) => (
          <text key={i} x={x(i)} y={H - 6}
            textAnchor={ti === 0 ? 'start' : ti === ticks.length - 1 ? 'end' : 'middle'}
            className="fd-trend-axis">{label(rows[i].tanggal)}</text>
        ))}
      </svg>
      <div className="fd-trend-detail" aria-live="polite">
        <strong>{labelPanjang(r.tanggal)}</strong>
        <span>{fmt(r.jumlah)} pengguna baru</span>
        <span><span className="fd-dot" style={{ background: JENJANG_COLORS.smp }} /> SMP {fmt(r.smp)}</span>
        <span><span className="fd-dot" style={{ background: JENJANG_COLORS.sma }} /> SMA {fmt(r.sma)}</span>
        <span><span className="fd-dot" style={{ background: JENJANG_COLORS.smk }} /> SMK {fmt(r.smk)}</span>
        <span><span className="fd-dot" style={{ background: MENTOR_COLOR }} /> Mentor {fmt(r.mentor)}</span>
        {(r.siswa_lain ?? 0) > 0 ? <span>Siswa jenjang lain {fmt(r.siswa_lain)}</span> : null}
        {lain > 0 ? <span>{fmt(lain)} lainnya</span> : null}
        {r.jumlah === 0 ? <span className="fd-trend-zero">Tidak ada pendaftaran hari ini.</span> : null}
      </div>
    </div>
  )
}

function Panel({ title, icon, children, wide, id }: {
  title: string; icon: IconName; children: ReactNode; wide?: boolean; id?: string
}) {
  return (
    <section id={id} className={`fd-panel${wide ? ' fd-panel-wide' : ''}`} aria-label={title}>
      <header className="fd-panel-head">
        <span className="fd-panel-icon"><Icon name={icon} size={17} /></span>
        <h2>{title}</h2>
      </header>
      {children}
    </section>
  )
}

/** Baris peringkat yang bisa diklik. */
function RankRow({ rank, name, meta, value, max, unit, onClick, highlight }: {
  rank?: number; name: string; meta?: string; value: number; max: number; unit?: string
  onClick: () => void; highlight?: boolean
}) {
  const pct = value > 0 && max > 0 ? Math.max(4, Math.round((value / max) * 100)) : 0
  return (
    <li>
      <button type="button" onClick={onClick}
        className={`fd-rank fd-click${highlight ? ' is-highlight' : ''}`}
        aria-label={`Lihat detail ${name}: ${fmt(value)}${unit ? ` ${unit}` : ''}`}>
        {rank ? <span className="fd-rank-no">{rank}</span> : null}
        <span className="fd-rank-main">
          <span className="fd-rank-name">{name}</span>
          {meta ? <span className="fd-rank-meta">{meta}</span> : null}
          <span className="fd-bar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
        </span>
        <strong className="fd-rank-val">{fmt(value)}{unit ? <small> {unit}</small> : null}</strong>
        <Chev />
      </button>
    </li>
  )
}

const SEG_COLORS = [JENJANG_COLORS.smp, JENJANG_COLORS.sma, JENJANG_COLORS.smk, JENJANG_COLORS.lain]

function DonutJenjang({ parts, active, onPick }: {
  parts: { label: string; value: number; key: string }[]
  active: string | null
  onPick: (key: string) => void
}) {
  const total = parts.reduce((a, b) => a + b.value, 0)
  const R = 52
  const C = 2 * Math.PI * R
  let offset = 0
  return (
    <div className="fd-donut-wrap">
      <svg className="fd-donut" viewBox="0 0 140 140" role="group"
        aria-label={`Total ${fmt(total)} siswa. Ketuk segmen jenjang untuk memfilter.`}>
        <circle cx="70" cy="70" r={R} fill="none" stroke="#e8edf3" strokeWidth="18" />
        {total > 0 && parts.map((p, i) => {
          const frac = p.value / total
          const dash = `${Math.max(0, frac * C - 2)} ${C}`
          const el = (
            <circle key={p.label} cx="70" cy="70" r={R} fill="none"
              stroke={SEG_COLORS[i % SEG_COLORS.length]}
              strokeWidth={active === p.key ? 24 : 18}
              strokeDasharray={dash} strokeDashoffset={-offset * C}
              transform="rotate(-90 70 70)"
              className={`fd-donut-seg${active === p.key ? ' is-active' : ''}`}
              role="button" tabIndex={0} aria-pressed={active === p.key}
              aria-label={`Filter jenjang ${p.label}: ${fmt(p.value)} siswa`}
              onClick={() => onPick(p.key)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(p.key) }
              }}>
              <title>{p.label}: {fmt(p.value)} siswa — ketuk untuk filter</title>
            </circle>
          )
          offset += frac
          return el
        })}
        <text x="70" y="68" textAnchor="middle" className="fd-donut-num">{fmt(total)}</text>
        <text x="70" y="88" textAnchor="middle" className="fd-donut-cap">siswa</text>
      </svg>
      <ul className="fd-legend">
        {parts.map((p, i) => (
          <li key={p.label}>
            <button type="button" onClick={() => onPick(p.key)}
              className={`fd-legend-btn fd-click${active === p.key ? ' is-active' : ''}`}
              aria-pressed={active === p.key}
              aria-label={`Filter jenjang ${p.label}: ${fmt(p.value)} siswa`}>
              <span className="fd-dot" style={{ background: SEG_COLORS[i % SEG_COLORS.length] }} />
              <span className="fd-legend-label">{p.label}</span>
              <strong>{fmt(p.value)}</strong>
              <span className="fd-legend-pct">{total > 0 ? `${Math.round((p.value / total) * 100)}%` : '0%'}</span>
              <Chev />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ---------- Drawer detail ---------- */

interface DrawerState {
  title: string; sub?: string; content?: ReactNode
  /** Bila terisi, isi drawer dirender ulang dari data terbaru
      (antrean keputusan: konfirmasi + tombol Setujui/Tolak). */
  queueKey?: string
  /** Daftar semua antrean, dirender ulang dari data terbaru. */
  decisions?: boolean
}

function Drawer({ drawer, onClose }: { drawer: DrawerState; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fd-drawer-overlay" onClick={onClose}>
      <div className="fd-drawer" role="dialog" aria-modal="true" aria-label={drawer.title}
        onClick={(e) => e.stopPropagation()}>
        <header className="fd-drawer-head">
          <div>
            <h2>{drawer.title}</h2>
            {drawer.sub ? <p>{drawer.sub}</p> : null}
          </div>
          <button type="button" ref={closeRef} className="fd-drawer-close"
            onClick={onClose} aria-label="Tutup detail">×</button>
        </header>
        <div className="fd-drawer-body">{drawer.content}</div>
      </div>
    </div>
  )
}

function Dl({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="fd-dl">
      {rows.map(([k, v]) => (
        <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
      ))}
    </dl>
  )
}

function Actions({ links, buttons }: {
  links?: { to: string; label: string }[]
  buttons?: { label: string; onClick: () => void }[]
}) {
  if (!links?.length && !buttons?.length) return null
  return (
    <div className="fd-actions">
      {links?.map((l) => (
        <Link key={l.to + l.label} to={l.to} className="fd-action-link">{l.label} <Chev /></Link>
      ))}
      {buttons?.map((b) => (
        <button key={b.label} type="button" className="fd-action-link" onClick={b.onClick}>
          {b.label} <Chev />
        </button>
      ))}
    </div>
  )
}

/* ---------- Antrean keputusan ---------- */

type DecideKind =
  | 'mentor_application' | 'course_claim' | 'film' | 'community_proposal'
  | 'moderation_post' | 'safety_report' | 'parent_consent' | 'parent_data_request'

const QUEUES: { key: string; kind: DecideKind; label: string; desc: string }[] = [
  { key: 'lamaran_mentor', kind: 'mentor_application', label: 'Lamaran mentor', desc: 'Pelamar mentor yang menunggu keputusan.' },
  { key: 'klaim_kursus', kind: 'course_claim', label: 'Klaim mengampu kursus', desc: 'Mentor yang mengajukan diri mengampu kursus.' },
  { key: 'karya_menunggu', kind: 'film', label: 'Karya menunggu tayang', desc: 'Film yang belum tayang di Etalase.' },
  { key: 'usulan_komunitas', kind: 'community_proposal', label: 'Usulan komunitas', desc: 'Komunitas baru yang diusulkan pengguna.' },
  { key: 'permintaan_data_orang_tua', kind: 'parent_data_request', label: 'Permintaan data orang tua', desc: 'Hanya jenis dan tanggal yang ditampilkan, tanpa nama anak/orang tua.' },
  { key: 'persetujuan_orang_tua', kind: 'parent_consent', label: 'Persetujuan orang tua', desc: 'Persetujuan yang belum diputuskan orang tua/wali. Hanya jenis dan tanggal yang ditampilkan.' },
  { key: 'postingan_moderasi', kind: 'moderation_post', label: 'Postingan menunggu moderasi', desc: 'Isi postingan tidak ditampilkan di sini.' },
  { key: 'laporan_keamanan', kind: 'safety_report', label: 'Laporan keamanan terbuka', desc: 'Hanya jenis laporan dan tanggal, tanpa isi laporan.' },
]

function queueItemTitle(key: string, it: QueueItem): string {
  switch (key) {
    case 'lamaran_mentor': return it.nama ?? 'Pelamar mentor'
    case 'klaim_kursus': return it.kursus ?? 'Kursus'
    case 'karya_menunggu': return it.judul ?? 'Film'
    case 'usulan_komunitas': return it.nama ?? 'Usulan komunitas'
    case 'postingan_moderasi': return it.komunitas ?? 'Komunitas'
    default: return jenisLabel(it.jenis)
  }
}
function queueItemMeta(key: string, it: QueueItem): string {
  const parts: string[] = []
  if (key === 'lamaran_mentor' && it.keahlian) parts.push(it.keahlian)
  if (key === 'klaim_kursus' && it.nama) parts.push(`oleh ${it.nama}`)
  if (key === 'karya_menunggu' && it.jenjang) parts.push(jenjangLabel(it.jenjang))
  if (key === 'postingan_moderasi' && it.jumlah != null) parts.push(`${fmt(it.jumlah)} postingan`)
  parts.push(tgl(it.tanggal))
  return parts.join(' · ')
}

export default function FounderHome({ profileName }: { profileName: string }) {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const displayName = profile?.name ?? profileName
  const [data, setData] = useState<FounderData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [drawer, setDrawer] = useState<DrawerState | null>(null)
  const [jenjangFilter, setJenjangFilter] = useState<string | null>(null)
  const [regionFilter, setRegionFilter] = useState<{ kind: 'provinsi' | 'kabupaten'; value: string } | null>(null)
  // Keputusan antrean: konfirmasi inline per item + kunci saat proses.
  const [confirmDecide, setConfirmDecide] = useState<{
    queueKey: string; id: string; action: 'approve' | 'reject'
  } | null>(null)
  const [decidingId, setDecidingId] = useState<string | null>(null)
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null)
  const [badgeNotes, setBadgeNotes] = useState<Record<string, string>>({ ...SMP_BADGE_FOUNDER_NOTES })

  const loadDashboard = async (): Promise<boolean> => {
    const { data: d, error: e } = await supabase.rpc('get_founder_dashboard')
    if (e) {
      setError(friendlyError(e, 'Ringkasan Founder gagal dimuat.'))
      return false
    }
    setData(d as FounderData)
    return true
  }

  useEffect(() => {
    let alive = true
    supabase.rpc('get_founder_dashboard').then(({ data: d, error: e }) => {
      if (!alive) return
      if (e) setError(friendlyError(e, 'Ringkasan Founder gagal dimuat.'))
      else setData(d as FounderData)
    })
    getBadgeNotes()
      .then((v: unknown) => {
        if (!alive || !v || typeof v !== 'object' || Array.isArray(v)) return
        const rec = v as Record<string, unknown>
        setBadgeNotes((cur) => {
          const next = { ...cur }
          for (const b of SMP_BADGE_CATALOG) {
            const t = rec[b.key]
            if (typeof t === 'string' && t.trim()) next[b.key] = t
          }
          return next
        })
      })
      .catch(() => undefined)
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 4500)
    return () => window.clearTimeout(t)
  }, [toast])

  const decideQueueItem = async (queueKey: string, item: QueueItem, action: 'approve' | 'reject') => {
    const q = QUEUES.find((x) => x.key === queueKey)
    if (!q || !item.id || decidingId) return
    setDecidingId(item.id)
    try {
      const res: unknown = await founderDecide(q.kind, item.id, action)
      if (res && typeof res === 'object' && 'error' in res && (res as { error: unknown }).error) {
        throw (res as { error: unknown }).error
      }
      setConfirmDecide(null)
      await loadDashboard()
      setToast({
        ok: true,
        text: action === 'approve'
          ? `${q.label} disetujui.`
          : `${q.label} ditolak.`,
      })
    } catch (e) {
      setToast({ ok: false, text: friendlyError(e, 'Keputusan gagal disimpan. Coba lagi.') })
    } finally {
      setDecidingId(null)
    }
  }

  const firstName = displayName.trim().split(/\s+/)[0] || 'Founder'
  if (error) return <p className="error-box">{error}</p>
  if (!data) return <p className="fd-loading" role="status">Memuat Dashboard Founder…</p>

  const p = data.pengguna
  const totalSiswa = (p.siswa_smp ?? 0) + (p.siswa_sma ?? 0) + (p.siswa_smk ?? 0) + (p.siswa_lain ?? 0)
  const keputusanTotal = Object.values(data.keputusan).reduce((a, b) => a + b, 0)
    + (data.karya.postingan_menunggu_moderasi ?? 0)
    + (data.keamanan.laporan_terbuka ?? 0)
  const tanggal = new Date(data.generated_at).toLocaleDateString('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })

  const queueCount = (key: string): number => {
    switch (key) {
      case 'persetujuan_orang_tua': return data.persetujuan_orang_tua.menunggu ?? 0
      case 'postingan_moderasi': return data.karya.postingan_menunggu_moderasi ?? 0
      case 'laporan_keamanan': return data.keamanan.laporan_terbuka ?? 0
      case 'karya_menunggu': return data.keputusan.karya_menunggu ?? data.karya.film_menunggu ?? 0
      default: return data.keputusan[key] ?? 0
    }
  }

  const openQueue = (key: string) => {
    const q = QUEUES.find((x) => x.key === key)!
    const total = queueCount(key)
    setConfirmDecide(null)
    setDrawer({
      title: q.label,
      sub: total > 0 ? `${fmt(total)} menunggu` : 'Tidak ada yang menunggu',
      queueKey: key,
    })
  }

  // Isi drawer antrean dirender dari data + state terbaru setiap render,
  // supaya konfirmasi inline dan hasil keputusan langsung terlihat.
  // Item persetujuan/data orang tua hanya menampilkan field aman yang
  // sudah ada (jenis + tanggal + status), tanpa nama anak/orang tua.
  const renderQueueContent = (key: string) => {
    const q = QUEUES.find((x) => x.key === key)!
    const items = data.antrean?.[key] ?? []
    const total = queueCount(key)
    const btnStyle = (primary: boolean): React.CSSProperties => ({
      cursor: 'pointer', font: 'inherit', fontSize: '.82rem', fontWeight: 800,
      padding: '.65rem 1rem', minHeight: 44, borderRadius: 999,
      border: `1px solid ${primary ? '#16865E' : '#d7e0ea'}`,
      background: primary ? '#16865E' : '#fff',
      color: primary ? '#fff' : '#b3261e',
    })
    return (
      <>
        <p className="fd-drawer-desc">{q.desc} {key === 'persetujuan_orang_tua'
          ? 'Keputusan hanya oleh orang tua/wali lewat tautan persetujuan — Founder memantau saja.'
          : 'Founder bisa memutuskan langsung dari sini.'}</p>
        {items.length === 0 ? (
          <p className="empty">Antrean kosong — beres, tidak ada yang menunggu.</p>
        ) : (
          <ul className="fd-queue">
            {items.map((it, i) => {
              const confirming = it.id != null && confirmDecide?.queueKey === key && confirmDecide.id === it.id
              const busy = it.id != null && decidingId === it.id
              return (
                <li key={it.id ?? i} style={{ flexWrap: 'wrap' }}>
                  <span className="fd-queue-main">
                    <span className="fd-queue-title">{queueItemTitle(key, it)}</span>
                    <span className="fd-queue-meta">{queueItemMeta(key, it)}</span>
                  </span>
                  <span className="fd-status is-waiting">{statusLabel(it.status)}</span>
                  {key === 'karya_menunggu' && it.id ? (
                    <Link to={`/showcase/${it.id}`} className="fd-inline-btn">Tonton/pratinjau karya dulu</Link>
                  ) : null}
                  {it.id && key !== 'persetujuan_orang_tua' ? (
                    confirming ? (
                      <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '.45rem', width: '100%' }}>
                        <span style={{ fontSize: '.85rem', fontWeight: 700 }}>
                          {confirmDecide.action === 'approve' ? 'Setujui item ini?' : 'Tolak item ini?'}
                        </span>
                        <button type="button" style={btnStyle(confirmDecide.action === 'approve')}
                          disabled={busy || decidingId !== null}
                          onClick={() => void decideQueueItem(key, it, confirmDecide.action)}>
                          {busy ? 'Memproses…' : confirmDecide.action === 'approve' ? 'Ya, Setujui' : 'Ya, Tolak'}
                        </button>
                        <button type="button" style={{ ...btnStyle(false), color: '#172438' }}
                          disabled={busy} onClick={() => setConfirmDecide(null)}>
                          Batal
                        </button>
                      </span>
                    ) : (
                      <span style={{ display: 'flex', gap: '.45rem', width: '100%' }}>
                        <button type="button" style={btnStyle(true)}
                          disabled={decidingId !== null}
                          aria-label={`Setujui ${queueItemTitle(key, it)}`}
                          onClick={() => setConfirmDecide({ queueKey: key, id: it.id!, action: 'approve' })}>
                          Setujui
                        </button>
                        <button type="button" style={btnStyle(false)}
                          disabled={decidingId !== null}
                          aria-label={`Tolak ${queueItemTitle(key, it)}`}
                          onClick={() => setConfirmDecide({ queueKey: key, id: it.id!, action: 'reject' })}>
                          Tolak
                        </button>
                      </span>
                    )
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
        {total > items.length ? (
          <p className="fd-note">Menampilkan {fmt(items.length)} terlama dari {fmt(total)} antrean.</p>
        ) : null}
        {key === 'karya_menunggu' ? <Actions links={[{ to: '/showcase', label: 'Buka Etalase' }]} /> : null}
        {key === 'usulan_komunitas' || key === 'postingan_moderasi'
          ? <Actions links={[{ to: '/founder/menu/komunitas', label: 'Menu Komunitas & Pengumuman' }]} /> : null}
        {key === 'lamaran_mentor'
          ? <Actions links={[{ to: '/founder/menu/mentor', label: 'Menu Mentor & Kualitas' }]} /> : null}
        {key === 'klaim_kursus'
          ? <Actions links={[{ to: '/founder/menu/kelas', label: 'Menu Kelas & Konten' }]} /> : null}
      </>
    )
  }

  const openKeputusan = () => setDrawer({
    title: 'Keputusan Menunggu',
    decisions: true,
  })

  const renderDecisionsContent = () => (
    <>
      <p className="fd-drawer-desc">Ketuk satu jenis antrean untuk melihat rinciannya dan memutuskan.</p>
      <ul className="fd-decisions">
        {QUEUES.map((q) => {
          const v = queueCount(q.key)
          return (
            <li key={q.key}>
              <button type="button" className="fd-decision-btn fd-click" onClick={() => openQueue(q.key)}
                aria-label={`Lihat antrean ${q.label}: ${v > 0 ? `${fmt(v)} menunggu` : 'beres'}`}>
                <span>{q.label}</span>
                <span className={`fd-status${v > 0 ? ' is-waiting' : ' is-clear'}`}>
                  {v > 0 ? `${fmt(v)} menunggu` : 'Beres'}
                </span>
                <Chev />
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )

  const openCatatan = () => setDrawer({
    title: 'Catatan Founder',
    sub: '6 catatan badge SMP gaya D',
    content: (
      <>
        <p className="fd-drawer-desc">Surat singkat yang diterima siswa SMP saat meraih tiap badge.</p>
        <div className="fd-notes">
          {SMP_BADGE_CATALOG.map((b) => (
            <article key={b.key} className="fd-note-card">
              <header>
                <img src={b.image} alt="" width={44} height={44} loading="lazy" />
                <h3>{b.label}</h3>
              </header>
              <p>{badgeNotes[b.key] ?? SMP_BADGE_FOUNDER_NOTES[b.key]}</p>
              <p className="fd-note-sign">— Arif Hidayat, Founder SINEVERSE</p>
            </article>
          ))}
        </div>
        <Actions links={[{ to: '/founder/catatan', label: 'Ubah Catatan Founder' }]} />
      </>
    ),
  })

  const openSchool = (s: SchoolRow, baru = false) => setDrawer({
    title: s.nama,
    sub: `${jenjangLabel(s.jenjang)} · ${daerah(s)}${baru ? ' · siswa baru 30 hari' : ''}`,
    content: (
      <>
        <Dl rows={[
          ['Siswa', fmt(s.siswa)],
          ['Sineas Cilik (SMP)', fmt(s.siswa_smp)],
          ['Sineas Muda (SMA)', fmt(s.siswa_sma)],
          ['Siswa SMK', fmt(s.siswa_smk)],
          ...((s.siswa_lain ?? 0) > 0 ? [['Jenjang belum diisi', fmt(s.siswa_lain)] as [string, string]] : []),
          ['Pendaftaran kursus', fmt(s.pendaftaran_kursus)],
          ['Badge SMP diraih', fmt(s.badge_smp)],
          ['Sertifikat terbit', fmt(s.sertifikat)],
          ...(s.siswa_terbaru ? [['Siswa terbaru', tgl(s.siswa_terbaru)] as [string, string]] : []),
        ]} />
        <p className="fd-note">Agregat saja — nama siswa tidak ditampilkan.</p>
        <Actions links={[{ to: '/founder/menu/kemitraan', label: 'Menu Kemitraan & Sponsor' }]} />
      </>
    ),
  })

  const schoolMatchesRegion = (s: SchoolRow, kind: 'provinsi' | 'kabupaten', value: string) => {
    const v = kind === 'provinsi' ? s.provinsi : s.kabupaten
    return value === 'Belum diisi' ? !v : v === value
  }

  const openRegion = (kind: 'provinsi' | 'kabupaten', row: RegionRow) => {
    const value = (kind === 'provinsi' ? row.provinsi : row.kabupaten) ?? 'Belum diisi'
    setRegionFilter({ kind, value })
    const seen = new Set<string>()
    const terkait = [...data.sekolah_terbanyak, ...data.sekolah_baru].filter((s) => {
      const k = `${s.nama}|${daerah(s)}`
      if (seen.has(k) || !schoolMatchesRegion(s, kind, value)) return false
      seen.add(k)
      return true
    })
    setDrawer({
      title: value,
      sub: kind === 'provinsi' ? 'Sebaran provinsi' : `Sebaran kabupaten/kota${row.provinsi ? ` · ${row.provinsi}` : ''}`,
      content: (
        <>
          <Dl rows={[
            ['Siswa', fmt(row.siswa)],
            ['Sekolah', fmt(row.sekolah)],
            ['Porsi dari total siswa', totalSiswa > 0 ? `${Math.round((row.siswa / totalSiswa) * 100)}%` : '0%'],
          ]} />
          <h3 className="fd-subhead">Sekolah terkait di dashboard</h3>
          {terkait.length === 0 ? (
            <p className="empty">Belum ada sekolah dari daerah ini di daftar terbanyak/baru.</p>
          ) : (
            <ul className="fd-queue">
              {terkait.map((s, i) => (
                <li key={i}>
                  <button type="button" className="fd-queue-btn fd-click" onClick={() => openSchool(s)}
                    aria-label={`Lihat detail sekolah ${s.nama}`}>
                    <span className="fd-queue-main">
                      <span className="fd-queue-title">{s.nama}</span>
                      <span className="fd-queue-meta">{jenjangLabel(s.jenjang)} · {daerah(s)}</span>
                    </span>
                    <strong className="fd-rank-val">{fmt(s.siswa)}<small> siswa</small></strong>
                    <Chev />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Actions links={[{ to: '/founder/menu/kemitraan', label: 'Menu Kemitraan & Sponsor' }]} />
        </>
      ),
    })
  }

  const openTren = () => setDrawer({
    title: 'Tren Pendaftaran 30 Hari',
    sub: 'Pengguna baru per hari — ketuk titik hari untuk rincian',
    content: (data.tren_pendaftaran?.length ?? 0) > 0
      ? <TrendChart rows={data.tren_pendaftaran!} />
      : <p className="empty">Belum ada data tren.</p>,
  })

  const courseList = (rows: CourseRow[]) => rows.length === 0
    ? <p className="empty">Tidak ada kursus teraktif untuk pilihan ini.</p>
    : (
      <ul className="fd-queue">
        {rows.map((c) => (
          <li key={c.id ?? c.nama}>
            <button type="button" className="fd-queue-btn fd-click"
              onClick={() => (c.id ? navigate(`/course/${c.id}`) : undefined)}
              aria-label={`Buka kursus ${c.nama}: ${fmt(c.peserta)} peserta`}>
              <span className="fd-queue-main">
                <span className="fd-queue-title">{c.nama}</span>
                <span className="fd-queue-meta">{(c.jenjangs?.length ? c.jenjangs : c.jenjang ? [c.jenjang] : []).map(jenjangLabel).join(' · ') || 'Jenjang belum diisi'} · {fmt(c.tugas_terkumpul)} tugas terkumpul</span>
              </span>
              <strong className="fd-rank-val">{fmt(c.peserta)}<small> peserta</small></strong>
              <Chev />
            </button>
          </li>
        ))}
      </ul>
    )

  const openKursus = () => setDrawer({
    title: 'Kursus Teraktif',
    sub: 'Ketuk kursus untuk membukanya',
    content: courseList(data.kursus_teraktif),
  })

  const pickJenjang = (key: string) => {
    setJenjangFilter(key)
    const label = key === 'lain' ? 'Jenjang Belum Diisi' : key.toUpperCase()
    const siswa = key === 'smp' ? p.siswa_smp : key === 'sma' ? p.siswa_sma : key === 'smk' ? p.siswa_smk : p.siswa_lain
    const kursus = data.kursus_teraktif.filter((c) => {
      const js = c.jenjangs?.length ? c.jenjangs : c.jenjang ? [c.jenjang] : []
      return key === 'lain' ? js.length === 0 : js.includes(key)
    })
    const sekolah = data.sekolah_terbanyak.filter((x) => (key === 'lain' ? !x.jenjang : x.jenjang === key))
    setDrawer({
      title: `Siswa ${label}`,
      sub: `${fmt(siswa)} siswa · ${fmt(kursus.length)} kursus teraktif`,
      content: (
        <>
          <h3 className="fd-subhead">Kursus jenjang {label}</h3>
          {courseList(kursus)}
          <h3 className="fd-subhead">Sekolah terbanyak jenjang {label}</h3>
          {sekolah.length === 0
            ? <p className="empty">Belum ada sekolah jenjang ini di daftar terbanyak.</p>
            : (
              <ul className="fd-queue">
                {sekolah.map((x, i) => (
                  <li key={i}>
                    <button type="button" className="fd-queue-btn fd-click" onClick={() => openSchool(x)}
                      aria-label={`Lihat detail sekolah ${x.nama}`}>
                      <span className="fd-queue-main">
                        <span className="fd-queue-title">{x.nama}</span>
                        <span className="fd-queue-meta">{daerah(x)}</span>
                      </span>
                      <strong className="fd-rank-val">{fmt(x.siswa)}<small> siswa</small></strong>
                      <Chev />
                    </button>
                  </li>
                ))}
              </ul>
            )}
        </>
      ),
    })
  }

  const kursusTampil = data.kursus_teraktif.filter((c) => {
    if (!jenjangFilter) return true
    const js = c.jenjangs?.length ? c.jenjangs : c.jenjang ? [c.jenjang] : []
    return jenjangFilter === 'lain' ? js.length === 0 : js.includes(jenjangFilter)
  })

  const aktivitas: { key: string; label: string; value: number; detail: () => void }[] = [
    {
      key: 'pendaftaran', label: 'Pendaftaran kursus', value: data.belajar.pendaftaran_kursus ?? 0,
      detail: () => setDrawer({
        title: 'Pendaftaran Kursus',
        sub: `${fmt(data.belajar.pendaftaran_kursus)} pendaftaran di ${fmt(data.belajar.kursus)} kursus`,
        content: (
          <>
            <Dl rows={[
              ['Total pendaftaran', fmt(data.belajar.pendaftaran_kursus)],
              ['Kursus Sineas Cilik', fmt(data.belajar.kursus_smp)],
              ['Kursus Sineas Muda', fmt(data.belajar.kursus_sma)],
              ['Kursus jalur SMK', fmt(data.belajar.kursus_smk)],
            ]} />
            <Actions links={[{ to: '/founder/menu/kelas', label: 'Menu Kelas & Konten' }]}
              buttons={[{ label: 'Buka daftar Kursus Teraktif', onClick: openKursus }]} />
          </>
        ),
      }),
    },
    {
      key: 'pertemuan', label: 'Pertemuan selesai', value: data.belajar.pertemuan_selesai ?? 0,
      detail: () => setDrawer({
        title: 'Pertemuan Selesai',
        sub: `${fmt(data.belajar.pertemuan_selesai)} pertemuan ditandai selesai`,
        content: (
          <>
            <Dl rows={[
              ['Pertemuan selesai', fmt(data.belajar.pertemuan_selesai)],
              ['Pendaftaran kursus', fmt(data.belajar.pendaftaran_kursus)],
              ['Tugas terkumpul', fmt(data.belajar.tugas_terkumpul)],
            ]} />
            <Actions links={[{ to: '/founder/menu/kelas', label: 'Menu Kelas & Konten' }]} />
          </>
        ),
      }),
    },
    {
      key: 'tugas', label: 'Tugas terkumpul', value: data.belajar.tugas_terkumpul ?? 0,
      detail: () => setDrawer({
        title: 'Tugas Terkumpul',
        sub: `${fmt(data.belajar.tugas_terkumpul)} tugas masuk`,
        content: (
          <>
            <Dl rows={[
              ['Tugas terkumpul', fmt(data.belajar.tugas_terkumpul)],
              ['Sudah dinilai', fmt(data.belajar.tugas_dinilai)],
              ['Menunggu dinilai mentor', fmt(data.belajar.tugas_menunggu_nilai)],
            ]} />
            <Actions links={[{ to: '/founder/menu/kelas', label: 'Menu Kelas & Konten' }]} />
          </>
        ),
      }),
    },
    {
      key: 'badge', label: 'Badge SMP diraih', value: data.belajar.badge_smp ?? 0,
      detail: () => setDrawer({
        title: 'Badge SMP Diraih',
        sub: `${fmt(data.belajar.badge_smp)} badge sudah diraih Sineas Cilik`,
        content: (
          <>
            <p className="fd-drawer-desc">Setiap badge disertai Catatan Founder gaya D untuk siswa.</p>
            <Actions buttons={[{ label: 'Baca 6 Catatan Founder', onClick: openCatatan }]}
              links={[{ to: '/founder/menu/kelas', label: 'Menu Kelas & Konten' }]} />
          </>
        ),
      }),
    },
    {
      key: 'sertifikat', label: 'Sertifikat terbit', value: data.belajar.sertifikat ?? 0,
      detail: () => setDrawer({
        title: 'Sertifikat Terbit',
        sub: `${fmt(data.belajar.sertifikat)} sertifikat aktif`,
        content: (
          <>
            <Dl rows={[
              ['Sertifikat terbit', fmt(data.belajar.sertifikat)],
              ['Badge SMP diraih', fmt(data.belajar.badge_smp)],
              ['Pertemuan selesai', fmt(data.belajar.pertemuan_selesai)],
            ]} />
            <Actions links={[{ to: '/founder/menu/kelas', label: 'Menu Kelas & Konten' }]} />
          </>
        ),
      }),
    },
  ]
  const maxAktivitas = Math.max(1, ...aktivitas.map((a) => a.value))
  const maxPeserta = Math.max(1, ...data.kursus_teraktif.map((c) => c.peserta))
  const maxSekolah = Math.max(1, ...data.sekolah_terbanyak.map((s) => s.siswa))
  const maxProv = Math.max(1, ...data.sebaran_provinsi.map((r) => r.siswa))
  const maxKab = Math.max(1, ...data.sebaran_kabupaten.map((r) => r.siswa))

  const mini: { label: string; value: number; detail: () => void }[] = [
    {
      label: 'Film masuk', value: data.karya.film ?? 0,
      detail: () => setDrawer({
        title: 'Film Masuk', sub: `${fmt(data.karya.film)} film terdaftar`,
        content: (<>
          <Dl rows={[['Film masuk', fmt(data.karya.film)], ['Tayang', fmt(data.karya.film_tayang)], ['Menunggu tayang', fmt(data.karya.film_menunggu)]]} />
          <Actions links={[{ to: '/showcase', label: 'Buka Etalase' }]}
            buttons={[{ label: 'Lihat antrean karya', onClick: () => openQueue('karya_menunggu') }]} />
        </>),
      }),
    },
    {
      label: 'Tayang', value: data.karya.film_tayang ?? 0,
      detail: () => setDrawer({
        title: 'Film Tayang', sub: `${fmt(data.karya.film_tayang)} film tampil di Etalase`,
        content: (<>
          <Dl rows={[['Tayang', fmt(data.karya.film_tayang)], ['Menunggu tayang', fmt(data.karya.film_menunggu)]]} />
          <Actions links={[{ to: '/showcase', label: 'Buka Etalase' }]} />
        </>),
      }),
    },
    {
      label: 'Proyek', value: data.karya.proyek ?? 0,
      detail: () => setDrawer({
        title: 'Proyek', sub: `${fmt(data.karya.proyek)} proyek berjalan`,
        content: (<>
          <Dl rows={[['Proyek', fmt(data.karya.proyek)], ['Komunitas', fmt(data.karya.komunitas)]]} />
          <Actions links={[{ to: '/founder/menu/dampak', label: 'Menu Dampak' }]} />
        </>),
      }),
    },
    {
      label: 'Komunitas', value: data.karya.komunitas ?? 0,
      detail: () => setDrawer({
        title: 'Komunitas', sub: `${fmt(data.karya.komunitas)} komunitas aktif`,
        content: (<>
          <Dl rows={[['Komunitas', fmt(data.karya.komunitas)], ['Postingan', fmt(data.karya.postingan_komunitas)], ['Usulan menunggu', fmt(queueCount('usulan_komunitas'))]]} />
          <Actions links={[{ to: '/founder/menu/komunitas', label: 'Menu Komunitas & Pengumuman' }]}
            buttons={[{ label: 'Lihat usulan komunitas', onClick: () => openQueue('usulan_komunitas') }]} />
        </>),
      }),
    },
    {
      label: 'Postingan', value: data.karya.postingan_komunitas ?? 0,
      detail: () => setDrawer({
        title: 'Postingan Komunitas', sub: `${fmt(data.karya.postingan_komunitas)} postingan tampil`,
        content: (<>
          <Dl rows={[['Postingan tampil', fmt(data.karya.postingan_komunitas)], ['Menunggu moderasi', fmt(data.karya.postingan_menunggu_moderasi)]]} />
          <p className="fd-note">Isi postingan anak tidak ditampilkan di dashboard.</p>
          <Actions links={[{ to: '/founder/menu/komunitas', label: 'Menu Komunitas & Pengumuman' }]}
            buttons={[{ label: 'Lihat antrean moderasi', onClick: () => openQueue('postingan_moderasi') }]} />
        </>),
      }),
    },
  ]

  const schoolHighlight = (s: SchoolRow) =>
    (jenjangFilter != null && (jenjangFilter === 'lain' ? !s.jenjang : s.jenjang === jenjangFilter))
    || (regionFilter != null && schoolMatchesRegion(s, regionFilter.kind, regionFilter.value))

  return (
    <div className="fd">
      <header className="fd-header">
        <div className="fd-header-top">
          <div className="fd-header-text">
            <p className="fd-eyebrow">DASHBOARD FOUNDER</p>
            <h1>Halo, {firstName}</h1>
            <p className="fd-header-sub">{tanggal} · ringkasan platform SINEVERSE</p>
          </div>
          <button type="button" onClick={openKeputusan}
            className={`fd-header-badge fd-click${keputusanTotal > 0 ? ' is-alert' : ''}`}
            aria-label={`Lihat ${fmt(keputusanTotal)} keputusan menunggu`}>
            <strong>{fmt(keputusanTotal)}</strong>
            <span>keputusan menunggu ›</span>
          </button>
        </div>
        <div className="fd-quick">
          <Link to="/founder/menu" className="fd-quick-btn" aria-label="Buka Menu Founder 18 menu">
            <Icon name="admin" size={16} /> Menu Founder
          </Link>
          <Link to="/founder/pengumuman" className="fd-quick-btn" aria-label="Buka halaman Pengumuman Founder">
            <Icon name="announcement" size={16} /> Pengumuman
          </Link>
          <Link to="/founder/catatan" className="fd-quick-btn" aria-label="Buka halaman Catatan Founder">
            <Icon name="fileText" size={16} /> Catatan Founder
          </Link>
          <Link to="/showcase" className="fd-quick-btn" aria-label="Buka Etalase">
            <Icon name="showcase" size={16} /> Etalase
          </Link>
          <Link to="/founder/peralatan" className="fd-quick-btn" aria-label="Buka halaman Kelola Founder">
            <Icon name="settings" size={16} /> Kelola Founder
          </Link>
        </div>
      </header>

      <div className="fd-kpis">
        <Kpi icon="crew" num={totalSiswa} label="Total Siswa" delta={data.delta?.siswa}
          sub={`${fmt(p.siswa_smp)} SMP · ${fmt(p.siswa_sma)} SMA · ${fmt(p.siswa_smk)} SMK`}
          onClick={() => setDrawer({
            title: 'Total Siswa', sub: `${fmt(totalSiswa)} siswa terdaftar`,
            content: (<>
              <Dl rows={[
                ['SMP', fmt(p.siswa_smp)], ['SMA', fmt(p.siswa_sma)], ['SMK', fmt(p.siswa_smk)],
                ...((p.siswa_lain ?? 0) > 0 ? [['Jenjang belum diisi', fmt(p.siswa_lain)] as [string, string]] : []),
                ['Siswa baru 7 hari', fmt(p.siswa_baru_7_hari)],
                ['Pengguna baru 30 hari', fmt(p.baru_30_hari)],
              ]} />
              <Actions links={[
                { to: '/founder/menu/kemitraan', label: 'Menu Kemitraan' },
                { to: '/founder/menu/kelas', label: 'Menu Kelas & Konten' },
              ]} buttons={[{ label: 'Buka grafik Tren Pendaftaran', onClick: openTren }]} />
            </>),
          })} />
        <Kpi icon="mentor" num={p.mentor} label="Mentor" delta={data.delta?.mentor}
          sub={`${fmt(data.mentor.mengampu_kursus)} mengampu kursus`}
          onClick={() => setDrawer({
            title: 'Mentor Sineas', sub: `${fmt(p.mentor)} Mentor Sineas terdaftar`,
            content: (<>
              <Dl rows={[
                ['Mentor', fmt(p.mentor)],
                ['Mengampu kursus', fmt(data.mentor.mengampu_kursus)],
                ['Klaim kursus disetujui', fmt(data.mentor.klaim_disetujui)],
                ['Lamaran menunggu', fmt(data.mentor.lamaran_menunggu)],
              ]} />
              <Actions links={[{ to: '/founder/menu/kelas', label: 'Menu Kelas & Konten' }]}
                buttons={[
                  { label: 'Lihat lamaran mentor', onClick: () => openQueue('lamaran_mentor') },
                  { label: 'Lihat klaim kursus', onClick: () => openQueue('klaim_kursus') },
                ]} />
            </>),
          })} />
        <Kpi icon="growth" num={p.baru_7_hari} label="Pengguna Baru" delta={data.delta?.pengguna_baru} deltaMode="selisih"
          sub={`7 hari terakhir · sebelumnya ${fmt(data.delta?.pengguna_baru?.periode_lalu)}`}
          onClick={() => setDrawer({
            title: 'Pengguna Baru', sub: '7 hari terakhir',
            content: (<>
              <Dl rows={[
                ['7 hari terakhir', fmt(p.baru_7_hari)],
                ['7 hari sebelumnya', fmt(data.delta?.pengguna_baru?.periode_lalu)],
                ['Selisih', fmt(data.delta?.pengguna_baru?.selisih)],
                ['Siswa baru 7 hari', fmt(p.siswa_baru_7_hari)],
                ['30 hari terakhir', fmt(p.baru_30_hari)],
              ]} />
              <Actions buttons={[{ label: 'Buka grafik Tren Pendaftaran', onClick: openTren }]} />
            </>),
          })} />
        <Kpi icon="academy" num={data.belajar.kursus} label="Kursus" delta={data.delta?.kursus}
          sub={`${fmt(data.belajar.kursus_smp)} Sineas Cilik`}
          onClick={() => setDrawer({
            title: 'Kursus', sub: `${fmt(data.belajar.kursus)} kursus di Akademi`,
            content: (<>
              <Dl rows={[
                ['Total kursus', fmt(data.belajar.kursus)],
                ['Sineas Cilik', fmt(data.belajar.kursus_smp)],
                ['Sineas Muda', fmt(data.belajar.kursus_sma)],
                ['Jalur SMK', fmt(data.belajar.kursus_smk)],
                ['Pendaftaran kursus', fmt(data.belajar.pendaftaran_kursus)],
              ]} />
              <Actions links={[{ to: '/founder/menu/kelas', label: 'Menu Kelas & Konten' }]}
                buttons={[{ label: 'Buka daftar Kursus Teraktif', onClick: openKursus }]} />
            </>),
          })} />
        <Kpi icon="film" num={data.karya.film_tayang} label="Film Tayang" delta={data.delta?.film_tayang}
          sub={`${fmt(data.karya.film_menunggu)} menunggu tayang`}
          onClick={() => setDrawer({
            title: 'Film Tayang', sub: `${fmt(data.karya.film_tayang)} film di Etalase`,
            content: (<>
              <Dl rows={[
                ['Film masuk', fmt(data.karya.film)],
                ['Tayang', fmt(data.karya.film_tayang)],
                ['Menunggu tayang', fmt(data.karya.film_menunggu)],
                ['Proyek', fmt(data.karya.proyek)],
              ]} />
              <Actions links={[
                { to: '/showcase', label: 'Buka Etalase' },
                { to: '/founder/menu/dampak', label: 'Menu Dampak' },
              ]} buttons={[{ label: 'Lihat antrean karya', onClick: () => openQueue('karya_menunggu') }]} />
            </>),
          })} />
        <Kpi icon="shield" num={data.persetujuan_orang_tua.menunggu} label="Persetujuan Orang Tua"
          delta={data.delta?.persetujuan}
          sub={`${fmt(data.persetujuan_orang_tua.disetujui)} sudah disetujui`}
          tone={(data.persetujuan_orang_tua.menunggu ?? 0) > 0 ? 'alert' : 'ok'}
          onClick={() => setDrawer({
            title: 'Persetujuan Orang Tua',
            sub: `${fmt(data.persetujuan_orang_tua.menunggu)} menunggu keputusan orang tua/wali`,
            content: (<>
              <Dl rows={[
                ['Menunggu', fmt(data.persetujuan_orang_tua.menunggu)],
                ['Sudah disetujui', fmt(data.persetujuan_orang_tua.disetujui)],
                ['Permintaan data menunggu', fmt(data.persetujuan_orang_tua.permintaan_data_menunggu)],
              ]} />
              <p className="fd-note">Nama anak dan orang tua tidak ditampilkan di dashboard.</p>
              <Actions buttons={[
                { label: 'Lihat antrean persetujuan', onClick: () => openQueue('persetujuan_orang_tua') },
                { label: 'Lihat permintaan data', onClick: () => openQueue('permintaan_data_orang_tua') },
              ]} />
            </>),
          })} />
      </div>

      {(jenjangFilter || regionFilter) ? (
        <div className="fd-filter-bar" aria-live="polite">
          <span>Filter aktif:</span>
          {jenjangFilter ? (
            <button type="button" className="fd-filter-chip" onClick={() => setJenjangFilter(null)}
              aria-label={`Hapus filter jenjang ${jenjangFilter.toUpperCase()}`}>
              Jenjang {jenjangFilter === 'lain' ? 'Lainnya' : jenjangFilter.toUpperCase()} ×
            </button>
          ) : null}
          {regionFilter ? (
            <button type="button" className="fd-filter-chip" onClick={() => setRegionFilter(null)}
              aria-label={`Hapus sorotan daerah ${regionFilter.value}`}>
              {regionFilter.kind === 'provinsi' ? 'Provinsi' : 'Kabupaten/Kota'}: {regionFilter.value} ×
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="fd-grid">
        <Panel title="Tren Pendaftaran 30 Hari" icon="growth" wide id="fd-panel-tren">
          {(data.tren_pendaftaran?.length ?? 0) > 0
            ? <TrendChart rows={data.tren_pendaftaran!} />
            : <p className="empty">Belum ada data tren.</p>}
        </Panel>

        <Panel title="Siswa per Jenjang" icon="chart">
          <DonutJenjang active={jenjangFilter} onPick={pickJenjang} parts={[
            { label: 'SMP', value: p.siswa_smp ?? 0, key: 'smp' },
            { label: 'SMA', value: p.siswa_sma ?? 0, key: 'sma' },
            { label: 'SMK', value: p.siswa_smk ?? 0, key: 'smk' },
            ...((p.siswa_lain ?? 0) > 0 ? [{ label: 'Lainnya', value: p.siswa_lain ?? 0, key: 'lain' }] : []),
          ]} />
          <p className="fd-note">Ketuk segmen/legenda untuk membuka rincian siswa, kursus, dan sekolah jenjang itu.</p>
        </Panel>

        <Panel title="Aktivitas Belajar" icon="growth">
          <ul className="fd-rank-list">
            {aktivitas.map((a) => (
              <RankRow key={a.key} name={a.label} value={a.value} max={maxAktivitas} onClick={a.detail} />
            ))}
          </ul>
          <button type="button" className="fd-note-btn fd-click"
            onClick={() => aktivitas.find((a) => a.key === 'tugas')!.detail()}
            aria-label={`Lihat detail tugas menunggu dinilai: ${fmt(data.belajar.tugas_menunggu_nilai)}`}>
            {fmt(data.belajar.tugas_menunggu_nilai)} tugas menunggu dinilai mentor <Chev />
          </button>
        </Panel>

        <Panel title="Keputusan Menunggu" icon="clipboard">
          <ul className="fd-decisions">
            {QUEUES.map((q) => {
              const v = queueCount(q.key)
              return (
                <li key={q.key}>
                  <button type="button" className="fd-decision-btn fd-click" onClick={() => openQueue(q.key)}
                    aria-label={`Lihat antrean ${q.label}: ${v > 0 ? `${fmt(v)} menunggu` : 'beres'}`}>
                    <span>{q.label}</span>
                    <span className={`fd-status${v > 0 ? ' is-waiting' : ' is-clear'}`}>
                      {v > 0 ? `${fmt(v)} menunggu` : 'Beres'}
                    </span>
                    <Chev />
                  </button>
                </li>
              )
            })}
          </ul>
        </Panel>

        <Panel title="Karya & Proyek" icon="showcase">
          <div className="fd-mini-grid">
            {mini.map((m) => (
              <button key={m.label} type="button" className="fd-mini fd-click" onClick={m.detail}
                aria-label={`Lihat detail ${m.label}: ${fmt(m.value)}`}>
                <strong>{fmt(m.value)}</strong><span>{m.label} ›</span>
              </button>
            ))}
          </div>
          <p className="fd-note">Ringkasan saja — isi chat anak dan data pribadi sensitif tidak ditampilkan di sini.</p>
        </Panel>

        <Panel title="Kursus Teraktif" icon="academy" wide id="fd-panel-kursus">
          {jenjangFilter ? (
            <p className="fd-note fd-note-top">
              Menampilkan kursus jenjang {jenjangFilter === 'lain' ? 'Lainnya' : jenjangFilter.toUpperCase()} saja.
              {' '}<button type="button" className="fd-inline-btn" onClick={() => setJenjangFilter(null)}>Hapus filter</button>
            </p>
          ) : null}
          {kursusTampil.length === 0 ? (
            <p className="empty">{jenjangFilter ? 'Tidak ada kursus teraktif untuk jenjang ini.' : 'Belum ada kursus.'}</p>
          ) : (
            <div className="fd-table" role="table" aria-label="Kursus teraktif">
              <div className="fd-table-head" role="row">
                <span>Kursus</span><span>Peserta</span><span>Tugas</span><span aria-hidden="true" />
              </div>
              {kursusTampil.map((c) => (
                <button key={c.id ?? c.nama} type="button" className="fd-table-row fd-click"
                  onClick={() => (c.id ? navigate(`/course/${c.id}`) : undefined)}
                  aria-label={`Buka kursus ${c.nama}: ${fmt(c.peserta)} peserta, ${fmt(c.tugas_terkumpul)} tugas terkumpul`}>
                  <span className="fd-course">
                    <span className="fd-course-name">{c.nama}</span>
                    {(c.jenjangs?.length ? c.jenjangs : c.jenjang ? [c.jenjang] : []).map((j) => (
                      <span key={j} className={`fd-pill fd-pill-${j.toLowerCase()}`}>{jenjangLabel(j)}</span>
                    ))}
                  </span>
                  <span className="fd-course-bar">
                    <span className="fd-bar" aria-hidden="true">
                      <span style={{ width: `${c.peserta > 0 ? Math.max(4, (c.peserta / maxPeserta) * 100) : 0}%` }} />
                    </span>
                    <strong>{fmt(c.peserta)}</strong>
                  </span>
                  <span className="fd-course-tugas">{fmt(c.tugas_terkumpul)}</span>
                  <Chev />
                </button>
              ))}
            </div>
          )}
        </Panel>

        <Panel title="Sekolah Terbanyak Siswanya" icon="school" id="fd-panel-sekolah">
          {data.sekolah_terbanyak.length === 0 ? <p className="empty">Belum ada siswa dengan data sekolah.</p> : (
            <ul className="fd-rank-list">
              {data.sekolah_terbanyak.map((s, i) => (
                <RankRow key={`${s.nama}-${i}`} rank={i + 1} name={s.nama}
                  meta={`${jenjangLabel(s.jenjang)} · ${daerah(s)}`}
                  value={s.siswa} max={maxSekolah} unit="siswa"
                  highlight={schoolHighlight(s)}
                  onClick={() => openSchool(s)} />
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Sebaran Siswa" icon="chart">
          <h3 className="fd-subhead">Provinsi</h3>
          <ul className="fd-rank-list">
            {data.sebaran_provinsi.map((r, i) => (
              <RankRow key={i} name={r.provinsi ?? 'Belum diisi'} value={r.siswa} max={maxProv} unit="siswa"
                highlight={regionFilter?.kind === 'provinsi' && regionFilter.value === (r.provinsi ?? 'Belum diisi')}
                onClick={() => openRegion('provinsi', r)} />
            ))}
          </ul>
          <h3 className="fd-subhead">Kabupaten/Kota</h3>
          <ul className="fd-rank-list">
            {data.sebaran_kabupaten.map((r, i) => (
              <RankRow key={i} name={r.kabupaten ?? 'Belum diisi'}
                meta={r.provinsi} value={r.siswa} max={maxKab} unit="siswa"
                highlight={regionFilter?.kind === 'kabupaten' && regionFilter.value === (r.kabupaten ?? 'Belum diisi')}
                onClick={() => openRegion('kabupaten', r)} />
            ))}
          </ul>
        </Panel>

        <Panel title="Sekolah Baru Bergabung" icon="school" wide>
          {data.sekolah_baru.length === 0 ? <p className="empty">Belum ada sekolah baru dalam 30 hari terakhir.</p> : (
            <ul className="fd-new-schools">
              {data.sekolah_baru.map((s, i) => (
                <li key={`${s.nama}-${i}`}>
                  <button type="button" onClick={() => openSchool(s, true)}
                    className={`fd-new-btn fd-click${schoolHighlight(s) ? ' is-highlight' : ''}`}
                    aria-label={`Lihat detail sekolah baru ${s.nama}: ${fmt(s.siswa)} siswa baru`}>
                    <span className="fd-new-icon"><Icon name="school" size={18} /></span>
                    <span className="fd-rank-main">
                      <span className="fd-rank-name">{s.nama}</span>
                      <span className="fd-rank-meta">{jenjangLabel(s.jenjang)} · {daerah(s)}</span>
                    </span>
                    <strong className="fd-rank-val">{fmt(s.siswa)}<small> siswa</small></strong>
                    <Chev />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="fd-note">Sekolah yang siswa pertamanya bergabung dalam 30 hari terakhir; angka = siswa baru dari sekolah itu.</p>
        </Panel>

      </div>

      {toast ? (
        <div role="status" aria-live="polite" style={{
          position: 'fixed', left: '50%', transform: 'translateX(-50%)',
          bottom: 'calc(5.5rem + env(safe-area-inset-bottom, 0px))', zIndex: 1300,
          maxWidth: 'min(92vw, 26rem)', padding: '.7rem 1rem', borderRadius: 999,
          background: toast.ok ? '#16865E' : '#b3261e', color: '#fff',
          fontWeight: 800, fontSize: '.9rem', textAlign: 'center',
          boxShadow: '0 10px 28px rgba(23,36,56,.35)',
        }}>
          {toast.text}
        </div>
      ) : null}

      {drawer ? (
        <Drawer
          drawer={drawer.queueKey
            ? {
                ...drawer,
                sub: queueCount(drawer.queueKey) > 0
                  ? `${fmt(queueCount(drawer.queueKey))} menunggu`
                  : 'Tidak ada yang menunggu',
                content: renderQueueContent(drawer.queueKey),
              }
            : drawer.decisions
              ? {
                  ...drawer,
                  sub: `${fmt(keputusanTotal)} antrean di semua jenis`,
                  content: renderDecisionsContent(),
                }
              : drawer}
          onClose={() => { setDrawer(null); setConfirmDecide(null) }}
        />
      ) : null}
    </div>
  )
}
