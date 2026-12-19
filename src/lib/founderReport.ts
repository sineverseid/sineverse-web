// SINEVERSE — Laporan Bulanan Founder 9 bagian (13 Des 2026).
// Meniru contoh Laporan Bulanan Founder (PDF + Excel): tata letak, warna,
// urutan 9 bagian, sheet & formula Excel — hanya angkanya data nyata dari
// RPC get_founder_monthly_report (migrasi 118). Bagian yang belum punya
// data (sumber pendaftar, NPS, rating, uptime/storage, target) dibaca dari
// founder_records; kosong ditampilkan jujur, tidak diisi angka contoh.
import { friendlyError } from './friendlyError'
import { supabase } from './supabase'

export type MonthlyReport = Record<string, any>

export async function getFounderMonthlyReport(month: string): Promise<MonthlyReport> {
  const { data, error } = await supabase.rpc('get_founder_monthly_report', {
    p_month: `${month}-01`,
  })
  if (error) throw new Error(friendlyError(error, 'Laporan bulanan gagal dimuat.'))
  const { data: auto } = await supabase.rpc('get_founder_automation')
  return { ...((data ?? {}) as MonthlyReport), auto: auto ?? {} }
}

export const BULAN_SINGKAT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
export const BULAN_PENUH = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

export const fmt = (n: unknown) => new Intl.NumberFormat('id-ID').format(Number(n ?? 0))
export const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null
  const n = Number(String(v).replace(/\./g, '').replace(',', '.').replace(/[^0-9.\-]/g, ''))
  return Number.isFinite(n) ? n : null
}
export const pctText = (v: number | null, digits = 0) =>
  v === null ? '—' : `${(v * 100).toFixed(digits).replace('.', ',')}%`
export const deltaPct = (ini: number, lalu: number) =>
  lalu > 0 ? `${ini >= lalu ? '+' : ''}${(((ini - lalu) / lalu) * 100).toFixed(1).replace('.', ',')}% vs bulan lalu`
    : ini > 0 ? `+${fmt(ini)} vs bulan lalu (bulan lalu 0)` : 'tetap 0 vs bulan lalu'
export const esc = (v: unknown) =>
  String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function monthParts(iso: string) {
  const [y, m] = String(iso).slice(0, 7).split('-').map(Number)
  return { y, m }
}

/** Periode catatan bebas ("Desember 2026", "2026-12", "Des 2026") cocok bulan ini? */
function periodeCocok(periode: unknown, iso: string): boolean {
  const p = String(periode ?? '').trim().toLowerCase()
  if (!p) return true
  const { y, m } = monthParts(iso)
  const nama = BULAN_PENUH[m - 1].toLowerCase()
  const singkat = BULAN_SINGKAT[m - 1].toLowerCase()
  if (p.includes(`${y}-${String(m).padStart(2, '0')}`)) return true
  if ((p.includes(nama) || p.includes(singkat)) && (p.includes(String(y)) || !/\d{4}/.test(p))) return true
  return false
}

export interface ReportModel {
  bulanIso: string
  laluIso: string
  depanIso: string
  labelBulan: string
  labelLalu: string
  labelDepan: string
  singkat: string
  singkatLalu: string
  hariTerakhir: number
  kpiIni: Record<string, number>
  kpiLalu: Record<string, number>
  tren: { bulan: string; label: string; total: number; aktif: number; pendaftar: number }[]
  sumber: { nama: string; jumlah: number }[]
  sumberTotal: number
  mulaiPctIni: number | null
  mulaiPctLalu: number | null
  engagement: {
    mauIni: number; mauLalu: number
    completionIni: number | null; completionLalu: number | null
    berhentiIni: number | null; berhentiLalu: number | null
    npsIni: number | null; npsLalu: number | null
    targetMau: number | null; targetCompletion: number | null
    targetBerhenti: number | null; targetNps: number | null
  }
  mentor: { nama: string; bidang: string; kelas: number; siswa: number; rating: number | null; hariTidakAktif: number | null }[]
  mentorTidakAktif: number
  mentorBelumAktivitas: number
  kelas: { judul: string; peserta: number; completion: number | null; rating: number | null }[]
  permintaan: { nama: string; jumlah: number }[]
  dampak: Record<string, number>
  sistem: {
    uptime: number | null; storage: number | null; errorKritis: number | null
    catatanStatus: string; tiketTerbuka: number; tiketBaru: number; tiketSelesai: number
    laporanTerbuka: number; laporanBaru: number; postinganMenunggu: number
  }
  keputusan: string[]
  target: { nama: string; saatIni: number | null; target: number | null; tautan: string | null; persen: boolean }[]
  ringkasan: string
}

const ANTREAN_LABEL: [string, string][] = [
  ['lamaran_mentor', 'lamaran mentor menunggu keputusan'],
  ['klaim_kursus', 'klaim mengampu kursus menunggu keputusan'],
  ['karya_menunggu', 'karya menunggu tayang'],
  ['usulan_komunitas', 'usulan komunitas menunggu keputusan'],
  ['postingan_moderasi', 'postingan menunggu moderasi'],
  ['laporan_keamanan', 'laporan keamanan terbuka'],
  ['persetujuan_orang_tua', 'persetujuan orang tua menunggu'],
  ['permintaan_data_orang_tua', 'permintaan data orang tua menunggu'],
]

export function buildModel(r: MonthlyReport): ReportModel {
  const bulanIso = String(r.periode?.bulan ?? '').slice(0, 10)
  const laluIso = String(r.periode?.bulan_lalu ?? '').slice(0, 10)
  const depanIso = String(r.periode?.bulan_depan ?? '').slice(0, 10)
  const bp = monthParts(bulanIso); const lp = monthParts(laluIso); const dp = monthParts(depanIso)
  const kpiIni = r.kpi?.ini ?? {}; const kpiLalu = r.kpi?.lalu ?? {}
  const rec = r.records ?? {}

  const sumberMap = new Map<string, number>()
  for (const s of rec.sumber_trafik ?? []) {
    if (!String(s.data?.periode ?? '').trim() || !periodeCocok(s.data?.periode, bulanIso)) continue
    const nama = String(s.data?.sumber || s.title || 'Lainnya')
    sumberMap.set(nama, (sumberMap.get(nama) ?? 0) + (num(s.data?.pendaftar) ?? 0))
  }
  const auto = r.auto ?? {}
  const sumberAuto: { nama: string; jumlah: number }[] = (auto.sumber_trafik ?? [])
    .filter((x: any) => x.sumber !== 'Belum terisi')
    .map((x: any) => ({ nama: String(x.sumber), jumlah: Number(x.jumlah ?? 0) }))
  const sumber = (sumberAuto.length ? sumberAuto
    : [...sumberMap.entries()].map(([nama, jumlah]) => ({ nama, jumlah })))
    .sort((a, b) => b.jumlah - a.jumlah)

  const npsOf = (iso: string) => {
    const hit = (rec.nps ?? []).find((n: any) => periodeCocok(n.data?.periode, iso) && String(n.data?.periode ?? '').trim())
    return hit ? num(hit.data?.skor) : null
  }
  const targetRecords: any[] = (rec.target ?? []).filter((t: any) => !['Dibatalkan', 'Meleset'].includes(t.status ?? ''))
  const targetByKeyword = (words: string[]) => {
    const hit = targetRecords.find((t) => words.some((w) => String(t.title).toLowerCase().includes(w)))
    return hit ? num(hit.data?.angka_target) : null
  }
  const asRate = (v: number | null) => (v === null ? null : v > 1 ? v / 100 : v)

  const permintaanMap = new Map<string, number>()
  for (const p of rec.permintaan_kelas ?? []) {
    if (['Ditolak', 'Dibuat'].includes(p.status ?? '')) continue
    permintaanMap.set(String(p.title), (permintaanMap.get(String(p.title)) ?? 0) + (num(p.data?.jumlah) ?? 1))
  }
  const permintaanAuto: { nama: string; jumlah: number }[] = (auto.permintaan ?? [])
    .filter((x: any) => x.kind === 'permintaan_kelas' && !['Ditolak','Dibuat'].includes(x.status))
    .map((x: any) => ({ nama: String(x.nama), jumlah: Number(x.jumlah ?? 1) }))
  const permintaan = (permintaanAuto.length ? permintaanAuto
    : [...permintaanMap.entries()].map(([nama, jumlah]) => ({ nama, jumlah })))
    .sort((a, b) => b.jumlah - a.jumlah)

  const sistemRec = (rec.sistem ?? []).find((x: any) =>
    periodeCocok(x.data?.tanggal, bulanIso) && String(x.data?.tanggal ?? '').trim()
    || String(x.created_at ?? '').slice(0, 7) === bulanIso.slice(0, 7))
  const parsePct = (v: unknown) => { const n = num(v); return n === null ? null : n > 1 ? n / 100 : n }
  const errorMatch = String(sistemRec?.data?.catatan ?? '').match(/(\d+)\s*(?:kejadian\s*)?error|error[^0-9]*(\d+)/i)

  const keputusan: string[] = []
  for (const [key, label] of ANTREAN_LABEL) {
    const n = Number(r.antrean?.[key] ?? 0)
    if (n > 0) keputusan.push(`${fmt(n)} ${label} — putuskan di menu Persetujuan.`)
  }
  for (const k of rec.keputusan ?? []) {
    keputusan.push(`Keputusan berlaku: ${String(k.title)}` + (k.data?.dampak ? ` — ${k.data.dampak}` : ''))
  }

  const eng = r.engagement ?? {}
  const tautanFor = (title: string): { nilai: number | null; tautan: string | null; persen: boolean } => {
    const t = title.toLowerCase()
    if (t.includes('completion')) return { nilai: eng.completion_ini ?? null, tautan: "='Engagement & Retensi'!C6", persen: true }
    if (t.includes('total siswa')) return { nilai: Number(kpiIni.total_siswa ?? 0), tautan: '=Pertumbuhan!B10', persen: false }
    if (t.includes('siswa aktif') || t.includes('mau')) return { nilai: Number(kpiIni.siswa_aktif ?? 0), tautan: '=Pertumbuhan!C10', persen: false }
    if (t.includes('kelas')) return { nilai: Number(kpiIni.kelas_aktif ?? 0), tautan: '=Ringkasan!C9', persen: false }
    if (t.includes('mentor')) return { nilai: Number(kpiIni.mentor_aktif ?? 0), tautan: '=Ringkasan!C8', persen: false }
    if (t.includes('pendaftar')) return { nilai: Number(kpiIni.pendaftar_baru ?? 0), tautan: '=Pertumbuhan!E10', persen: false }
    return { nilai: null, tautan: null, persen: false }
  }
  const target = targetRecords.map((t) => {
    const map = tautanFor(String(t.title))
    const manual = num(t.data?.angka_saat_ini)
    return {
      nama: String(t.title),
      saatIni: map.nilai ?? manual,
      target: map.persen ? asRate(num(t.data?.angka_target)) : num(t.data?.angka_target),
      tautan: map.nilai !== null ? map.tautan : null,
      persen: map.persen,
    }
  })

  const mentor: ReportModel['mentor'] = (r.mentor ?? []).map((m: any) => ({
    nama: String(m.nama), bidang: String(m.bidang ?? '—'),
    kelas: Number(m.kelas ?? 0), siswa: Number(m.siswa ?? 0),
    rating: (auto.mentor_rating ?? []).find((x: any) => x.nama === m.nama)?.rating ?? (m.rating === null || m.rating === undefined ? null : Number(m.rating)),
    hariTidakAktif: m.hari_tidak_aktif === null || m.hari_tidak_aktif === undefined ? null : Number(m.hari_tidak_aktif),
  }))

  const totalIni = Number(kpiIni.total_siswa ?? 0); const totalLalu = Number(kpiLalu.total_siswa ?? 0)
  const aktifIni = Number(kpiIni.siswa_aktif ?? 0)
  const ringkasan =
    `Total siswa ${fmt(totalIni)} (${deltaPct(totalIni, totalLalu).replace(' vs bulan lalu', '')} dari ${fmt(totalLalu)}), ` +
    `dengan ${fmt(aktifIni)} siswa aktif dan ${fmt(kpiIni.pendaftar_baru ?? 0)} pendaftar baru bulan ini. ` +
    (eng.completion_ini === null || eng.completion_ini === undefined
      ? 'Completion rate belum terhitung karena belum ada pendaftaran kelas. '
      : `Completion rate kelas ${pctText(eng.completion_ini)} (sertifikat kelas dibanding pendaftaran kelas). `) +
    (sumber.length === 0
      ? 'Sumber pendaftar belum terisi dari formulir, jadi kanal pertumbuhan belum bisa dinilai.'
      : `Sumber pendaftar terbesar: ${sumber[0].nama}.`)

  return {
    bulanIso, laluIso, depanIso,
    labelBulan: `${BULAN_PENUH[bp.m - 1]} ${bp.y}`,
    labelLalu: `${BULAN_PENUH[lp.m - 1]} ${lp.y}`,
    labelDepan: `${BULAN_PENUH[dp.m - 1]} ${dp.y}`,
    singkat: BULAN_SINGKAT[bp.m - 1], singkatLalu: BULAN_SINGKAT[lp.m - 1],
    hariTerakhir: Number(r.periode?.hari_terakhir ?? 30),
    kpiIni, kpiLalu,
    tren: (r.tren ?? []).map((t: any) => ({
      bulan: String(t.bulan), label: BULAN_SINGKAT[monthParts(String(t.bulan)).m - 1],
      total: Number(t.total_siswa ?? 0), aktif: Number(t.siswa_aktif ?? 0),
      pendaftar: Number(t.pendaftar_baru ?? 0),
    })),
    sumber, sumberTotal: sumber.reduce((a, s) => a + s.jumlah, 0),
    mulaiPctIni: Number(kpiIni.pendaftar_baru ?? 0) > 0 ? Number(kpiIni.mulai_belajar ?? 0) / Number(kpiIni.pendaftar_baru) : null,
    mulaiPctLalu: Number(kpiLalu.pendaftar_baru ?? 0) > 0 ? Number(kpiLalu.mulai_belajar ?? 0) / Number(kpiLalu.pendaftar_baru) : null,
    engagement: {
      mauIni: Number(eng.mau_ini ?? 0), mauLalu: Number(eng.mau_lalu ?? 0),
      completionIni: eng.completion_ini ?? null, completionLalu: eng.completion_lalu ?? null,
      berhentiIni: eng.berhenti_ini ?? null, berhentiLalu: eng.berhenti_lalu ?? null,
      npsIni: auto.nps?.skor ?? npsOf(bulanIso), npsLalu: auto.nps_lalu?.skor ?? npsOf(laluIso),
      targetMau: targetByKeyword(['mau', 'siswa aktif']),
      targetCompletion: asRate(targetByKeyword(['completion'])),
      targetBerhenti: asRate(targetByKeyword(['berhenti'])),
      targetNps: targetByKeyword(['nps']),
    },
    mentor,
    mentorTidakAktif: mentor.filter((m) => m.hariTidakAktif !== null && m.hariTidakAktif > 30).length,
    mentorBelumAktivitas: mentor.filter((m) => m.hariTidakAktif === null).length,
    kelas: (r.kelas ?? []).map((k: any) => ({
      judul: String(k.judul), peserta: Number(k.peserta ?? 0),
      completion: k.completion ?? null, rating: null,
    })),
    permintaan,
    dampak: r.dampak ?? {},
    sistem: {
      uptime: auto.sistem?.uptime_30_hari === null || auto.sistem?.uptime_30_hari === undefined
        ? parsePct(sistemRec?.data?.uptime) : Number(auto.sistem.uptime_30_hari) / 100,
      storage: parsePct(sistemRec?.data?.storage),
      errorKritis: auto.sistem?.terakhir?.error_count_24h ?? (errorMatch ? Number(errorMatch[1] ?? errorMatch[2]) : null),
      catatanStatus: String(auto.sistem?.terakhir?.site_status ?? sistemRec?.status ?? ''),
      tiketTerbuka: Number(r.sistem?.tiket_terbuka ?? 0),
      tiketBaru: Number(r.sistem?.tiket_baru ?? 0),
      tiketSelesai: Number(r.sistem?.tiket_selesai ?? 0),
      laporanTerbuka: Number(r.sistem?.laporan_terbuka ?? 0),
      laporanBaru: Number(r.sistem?.laporan_baru ?? 0),
      postinganMenunggu: Number(r.sistem?.postingan_menunggu ?? 0),
    },
    keputusan, target, ringkasan,
  }
}

/* ---------- HTML laporan (tampilan menu + jendela cetak PDF) ---------- */

export const REPORT_CSS = `
.lbf { background:#fff; color:#111; font-family:'Plus Jakarta Sans',system-ui,sans-serif; padding:2.2rem 2rem; border:1px solid #d8dee7; border-radius:.6rem; }
.lbf h1 { text-align:center; font-size:2rem; margin:0; color:#000; }
.lbf .lbf-sub { text-align:center; color:#555; margin:.25rem 0 1.1rem; font-size:1rem; }
.lbf h2 { color:#23405e; font-size:1.3rem; margin:1.25rem 0 .55rem; break-after:avoid; }
.lbf h3 { font-size:1rem; margin:1.1rem 0 .5rem; break-after:avoid; }
.lbf p { line-height:1.55; margin:.6rem 0; }
.lbf .lbf-kpi { display:grid; grid-template-columns:repeat(4,1fr); border:1px solid #bbb; }
.lbf .lbf-card { background:#eef2f7; text-align:center; padding:.8rem .5rem; border-right:1px solid #bbb; }
.lbf .lbf-card:last-child { border-right:0; }
.lbf .lbf-card strong { display:block; font-size:1.7rem; color:#23405e; line-height:1.1; }
.lbf .lbf-card span { display:block; color:#555; margin-top:.2rem; }
.lbf .lbf-card em { display:block; font-style:normal; color:#1a7f37; margin-top:.15rem; font-size:.92rem; }
.lbf .lbf-card em.neg { color:#b3261e; }
.lbf table { width:100%; border-collapse:collapse; font-size:.98rem; margin:.4rem 0 .8rem; }
.lbf th { background:#23405e; color:#fff; text-align:left; padding:.45rem .65rem; border:1px solid #bbb; }
.lbf td { padding:.4rem .65rem; border:1px solid #bbb; }
.lbf tbody tr:nth-child(even) td { background:#eef2f7; }
.lbf td:first-child { font-weight:700; }
.lbf .lbf-note { color:#555; font-size:.9rem; }
.lbf .lbf-legend { display:flex; gap:2.2rem; justify-content:center; margin:.2rem 0; font-size:.95rem; }
.lbf ol { line-height:1.6; padding-left:1.4rem; margin:.4rem 0; }
.lbf .lbf-pagebreak { break-before:page; }
@media (max-width:640px){ .lbf{padding:1.2rem .9rem} .lbf h1{font-size:1.45rem} .lbf .lbf-kpi{grid-template-columns:repeat(2,1fr)} .lbf .lbf-card{border-bottom:1px solid #bbb} .lbf table{font-size:.85rem; display:block; overflow-x:auto; -webkit-overflow-scrolling:touch} .lbf th,.lbf td{white-space:nowrap} .lbf td:first-child{white-space:normal; min-width:9rem} }
@media print { .lbf{border:0;border-radius:0;padding:0} }
`

function lineChart(m: ReportModel): string {
  const W = 720, H = 205, L = 56, R = 16, T = 14, B = 38
  const max = Math.max(4, ...m.tren.map((t) => t.total))
  const step = Math.pow(10, Math.floor(Math.log10(max / 4))) * (max / 4 > 5 * Math.pow(10, Math.floor(Math.log10(max / 4))) ? 2 : 1)
  const top = Math.ceil(max / step) * step
  const x = (i: number) => L + (i * (W - L - R)) / Math.max(1, m.tren.length - 1)
  const y = (v: number) => T + (1 - v / top) * (H - T - B)
  const pts = (key: 'total' | 'aktif') => m.tren.map((t, i) => `${x(i).toFixed(1)},${y(t[key]).toFixed(1)}`).join(' ')
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step)
  return `<div class="lbf-legend"><span style="color:#23405e">Total siswa</span><span style="color:#e8910c">Siswa aktif</span></div>
  <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Grafik tren total siswa dan siswa aktif 6 bulan">
    ${ticks.map((t) => `<text x="${L - 8}" y="${y(t) + 4}" text-anchor="end" font-size="13">${fmt(t)}</text><line x1="${L - 5}" y1="${y(t)}" x2="${L}" y2="${y(t)}" stroke="#000"/>`).join('')}
    <line x1="${L}" y1="${T}" x2="${L}" y2="${H - B}" stroke="#000"/>
    <line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" stroke="#000"/>
    <polyline points="${pts('total')}" fill="none" stroke="#23405e" stroke-width="3"/>
    <polyline points="${pts('aktif')}" fill="none" stroke="#f59e0b" stroke-width="3"/>
    ${m.tren.map((t, i) => `<line x1="${x(i)}" y1="${H - B}" x2="${x(i)}" y2="${H - B + 7}" stroke="#000"/><text x="${x(i)}" y="${H - B + 26}" text-anchor="middle" font-size="13">${t.label}</text>`).join('')}
  </svg>`
}

function sourceBars(m: ReportModel): string {
  if (!m.sumber.length || m.sumberTotal === 0) {
    return `<p class="lbf-note">Sumber pendaftar belum dicatat untuk ${esc(m.labelBulan)}. Catat di menu Pertumbuhan (Sumber trafik) agar grafik ini terisi — belum ada data, bukan nol pendaftar.</p>`
  }
  const W = 720, rowH = 40, L = 150, R = 50
  const H = m.sumber.length * rowH + 34
  const maxPct = Math.max(10, ...m.sumber.map((s) => (s.jumlah / m.sumberTotal) * 100))
  const axisMax = Math.ceil(maxPct / 10) * 10
  const bw = (pct: number) => ((W - L - R) * pct) / axisMax
  const ticks = Array.from({ length: axisMax / 10 + 1 }, (_, i) => i * 10)
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Grafik batang sumber pendaftar baru">
    ${m.sumber.map((s, i) => {
      const pct = (s.jumlah / m.sumberTotal) * 100
      const yy = i * rowH + 4
      return `<text x="${L - 10}" y="${yy + 20}" text-anchor="end" font-size="14">${esc(s.nama)}</text>
      <rect x="${L}" y="${yy}" width="${Math.max(2, bw(pct)).toFixed(1)}" height="26" fill="#23405e" stroke="#000"/>
      <text x="${L + bw(pct) + 8}" y="${yy + 19}" font-size="13">${pct.toFixed(0)}%</text>`
    }).join('')}
    <line x1="${L}" y1="${m.sumber.length * rowH + 2}" x2="${W - R}" y2="${m.sumber.length * rowH + 2}" stroke="#000"/>
    ${ticks.map((t) => `<text x="${L + bw(t)}" y="${m.sumber.length * rowH + 22}" text-anchor="middle" font-size="12">${t}</text>`).join('')}
  </svg>`
}

const tbl = (head: string[], rows: string[][]) =>
  `<table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${
    rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')
  }</tbody></table>`

const poinDelta = (ini: number | null, lalu: number | null) =>
  ini === null || lalu === null ? '—' : `${ini >= lalu ? '+' : ''}${Math.round((ini - lalu) * 100)} poin`

export function reportHtml(m: ReportModel): string {
  const k = m.kpiIni; const kl = m.kpiLalu; const e = m.engagement; const d = m.dampak; const s = m.sistem
  const card = (val: number, label: string, delta: string, neg = false) =>
    `<div class="lbf-card"><strong>${fmt(val)}</strong><span>${esc(label)}</span><em class="${neg ? 'neg' : ''}">${esc(delta)}</em></div>`
  const mentorNote = m.mentorTidakAktif > 0
    ? `Mentor yang tidak aktif lebih dari 30 hari: <strong>${m.mentorTidakAktif} orang</strong> (perlu tindak lanjut).`
    : m.mentorBelumAktivitas > 0
      ? `Mentor tanpa aktivitas tercatat (menilai tugas/diskusi/postingan): <strong>${m.mentorBelumAktivitas} orang</strong> — belum bisa dinilai aktif/tidaknya dari platform.`
      : 'Semua mentor aktif dalam 30 hari terakhir.'
  const permintaanText = m.permintaan.length
    ? `Permintaan kelas baru terbanyak: ${m.permintaan.slice(0, 3).map((p) => `<strong>${esc(p.nama)}</strong> (${fmt(p.jumlah)} permintaan)`).join(', ')}.`
    : 'Permintaan kelas baru: belum ada yang tercatat (catat di menu Kelas &amp; Konten).'
  return `<div class="lbf">
  <h1>Laporan Bulanan Founder</h1>
  <p class="lbf-sub">Sineverse | Periode: 1 - ${m.hariTerakhir} ${esc(m.labelBulan)}</p>

  <h2>1. Ringkasan</h2>
  <div class="lbf-kpi">
    ${card(Number(k.total_siswa ?? 0), 'Total siswa', deltaPct(Number(k.total_siswa ?? 0), Number(kl.total_siswa ?? 0)), Number(k.total_siswa ?? 0) < Number(kl.total_siswa ?? 0))}
    ${card(Number(k.siswa_aktif ?? 0), 'Siswa aktif', deltaPct(Number(k.siswa_aktif ?? 0), Number(kl.siswa_aktif ?? 0)), Number(k.siswa_aktif ?? 0) < Number(kl.siswa_aktif ?? 0))}
    ${card(Number(k.mentor_aktif ?? 0), 'Mentor aktif', `+${fmt(k.mentor_baru ?? 0)} mentor baru`)}
    ${card(Number(k.kelas_aktif ?? 0), 'Kelas aktif', `+${fmt(k.kelas_baru ?? 0)} kelas baru`)}
  </div>
  <p>${esc(m.ringkasan)}</p>

  <h2>2. Pertumbuhan Pengguna</h2>
  ${lineChart(m)}
  <h3>Sumber pendaftar baru (%)</h3>
  ${sourceBars(m)}
  ${tbl(['Metrik', m.singkatLalu, m.singkat, 'Perubahan'], [
    ['Pendaftar baru', fmt(kl.pendaftar_baru ?? 0), fmt(k.pendaftar_baru ?? 0),
      Number(kl.pendaftar_baru ?? 0) > 0 ? deltaPct(Number(k.pendaftar_baru ?? 0), Number(kl.pendaftar_baru ?? 0)).replace(' vs bulan lalu', '') : '—'],
    ['Daftar lalu mulai belajar', pctText(m.mulaiPctLalu), pctText(m.mulaiPctIni), poinDelta(m.mulaiPctIni, m.mulaiPctLalu)],
  ])}

  <h2>3. Engagement &amp; Retensi</h2>
  ${tbl(['Metrik', m.singkatLalu, m.singkat, 'Target'], [
    ['Siswa aktif bulanan (MAU)', fmt(e.mauLalu), fmt(e.mauIni), e.targetMau === null ? '—' : fmt(e.targetMau)],
    ['Completion rate kelas', pctText(e.completionLalu), pctText(e.completionIni), pctText(e.targetCompletion)],
    ['Siswa berhenti di tengah jalan', pctText(e.berhentiLalu), pctText(e.berhentiIni),
      e.targetBerhenti === null ? '—' : `< ${pctText(e.targetBerhenti)}`],
    ['Skor NPS', e.npsLalu === null ? '—' : fmt(e.npsLalu), e.npsIni === null ? '—' : fmt(e.npsIni),
      e.targetNps === null ? '—' : fmt(e.targetNps)],
  ])}
  <p class="lbf-note">Completion rate = sertifikat kelas terbit dibanding pendaftaran kelas (kumulatif). Berhenti di tengah jalan = terdaftar kelas, belum bersertifikat, tanpa aktivitas bulan itu. NPS ${e.npsIni === null ? 'belum ada survei siswa/mentor bulan ini' : 'dari survei siswa & mentor otomatis'}.</p>

  <h2 class="lbf-pagebreak">4. Mentor &amp; Kualitas</h2>
  ${m.mentor.length ? tbl(['Mentor', 'Bidang', 'Kelas', 'Siswa', 'Rating'],
    m.mentor.map((x) => [x.nama, x.bidang, fmt(x.kelas), fmt(x.siswa),
      x.rating === null ? '—' : x.rating.toFixed(1).replace('.', ',')]))
    : '<p>Belum ada mentor terdaftar.</p>'}
  <p>${mentorNote}</p>
  <p class="lbf-note">Rating dari catatan Founder (menu Mentor &amp; Kualitas); tanda — berarti belum dinilai.</p>

  <h2>5. Kelas &amp; Konten</h2>
  ${m.kelas.length ? tbl(['Kelas', 'Peserta', 'Completion', 'Rating'],
    m.kelas.map((x) => [x.judul, fmt(x.peserta), pctText(x.completion), '—']))
    : '<p>Belum ada kelas.</p>'}
  <p>${permintaanText}</p>
  <p class="lbf-note">Rating kelas belum terkumpul di platform. Completion — berarti kelas belum punya peserta.</p>

  <h2>6. Dampak</h2>
  ${tbl(['Indikator', 'Bulan ini', 'Total'], [
    ['Siswa lulus', fmt(d.lulusan_ini ?? 0), fmt(d.lulusan_total ?? 0)],
    ['Sertifikat terbit', fmt(d.sertifikat_ini ?? 0), fmt(d.sertifikat_total ?? 0)],
    ['Testimoni baru', fmt(d.testimoni_ini ?? 0), fmt(d.testimoni_total ?? 0)],
  ])}

  <h2>7. Kesehatan Sistem</h2>
  ${tbl(['Indikator', 'Hasil', 'Status'], [
    ['Uptime website', s.uptime === null ? 'Belum dipantau otomatis' : pctText(s.uptime, 2),
      s.uptime === null ? 'Catat hasil periksa di menu Kesehatan Sistem' : s.uptime >= 0.999 ? 'Baik' : 'Periksa'],
    ['Storage video terpakai', s.storage === null ? 'Belum dipantau otomatis' : pctText(s.storage),
      s.storage === null ? 'Catat hasil periksa di menu Kesehatan Sistem' : s.storage >= 0.8 ? 'Perlu tambah kapasitas' : 'Pantau'],
    ['Error kritis', s.errorKritis === null ? 'Belum dicatat' : `${fmt(s.errorKritis)} kejadian`,
      s.catatanStatus || '—'],
    ['Tiket bantuan terbuka', `${fmt(s.tiketTerbuka)} tiket (${fmt(s.tiketBaru)} baru, ${fmt(s.tiketSelesai)} selesai bulan ini)`,
      s.tiketTerbuka > 0 ? 'Perlu ditindaklanjuti' : 'Baik'],
    ['Laporan moderasi terbuka', `${fmt(s.laporanTerbuka)} laporan (${fmt(s.laporanBaru)} baru bulan ini)`,
      s.laporanTerbuka > 0 ? 'Perlu ditindaklanjuti' : 'Baik'],
  ])}
  <p class="lbf-note">Uptime, storage, dan error belum terpantau otomatis — angka hanya tampil bila Founder mencatat hasil pemeriksaan. Tiket dan laporan adalah indikator nyata dari platform.</p>

  <h2>8. Hal yang Perlu Diputuskan</h2>
  ${m.keputusan.length
    ? `<ol>${m.keputusan.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>`
    : '<p>Tidak ada antrean persetujuan dan belum ada catatan keputusan berstatus Berlaku.</p>'}

  <h2 class="lbf-pagebreak">9. Target Bulan Depan</h2>
  ${m.target.length
    ? tbl(['Target', 'Nilai Saat Ini', `Target ${BULAN_SINGKAT[monthParts(m.depanIso).m - 1]} ${monthParts(m.depanIso).y}`],
        m.target.map((t) => [t.nama,
          t.saatIni === null ? '—' : t.persen ? pctText(t.saatIni) : fmt(t.saatIni),
          t.target === null ? '—' : t.persen ? pctText(t.target) : fmt(t.target)]))
    : `<p>Belum ada target tercatat untuk ${esc(m.labelDepan)}. Tetapkan di menu Target &amp; Roadmap agar tabel ini terisi.</p>`}
</div>`
}

/** PDF lewat jendela cetak: tata letak sama persis tampilan menu. */
export function printMonthlyReport(m: ReportModel): void {
  const win = window.open('', '_blank')
  if (!win) throw new Error('Jendela cetak diblokir peramban. Izinkan pop-up lalu coba lagi.')
  win.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8">
<title>Laporan Bulanan Founder — ${esc(m.labelBulan)}</title>
<style>@page{size:A4;margin:18mm 16mm} body{margin:0} ${REPORT_CSS}</style></head>
<body>${reportHtml(m)}
<script>window.addEventListener('load',()=>setTimeout(()=>window.print(),200))</script>
</body></html>`)
  win.document.close()
}

/* ---------- CSV 9 bagian ---------- */

export function monthlyReportCsv(m: ReportModel): string {
  const k = m.kpiIni; const kl = m.kpiLalu; const e = m.engagement; const d = m.dampak; const s = m.sistem
  const cell = (v: unknown) => {
    const t = String(v ?? '')
    return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
  }
  const rows: (string | number)[][] = [
    ['Laporan Bulanan Founder Sineverse'],
    [`Periode: 1 - ${m.hariTerakhir} ${m.labelBulan}`],
    [],
    ['1. Ringkasan'], ['KPI', m.singkatLalu, m.singkat, 'Perubahan'],
    ['Total siswa', Number(kl.total_siswa ?? 0), Number(k.total_siswa ?? 0), deltaPct(Number(k.total_siswa ?? 0), Number(kl.total_siswa ?? 0))],
    ['Siswa aktif', Number(kl.siswa_aktif ?? 0), Number(k.siswa_aktif ?? 0), deltaPct(Number(k.siswa_aktif ?? 0), Number(kl.siswa_aktif ?? 0))],
    ['Mentor aktif', Number(kl.mentor_aktif ?? 0), Number(k.mentor_aktif ?? 0), `+${fmt(k.mentor_baru ?? 0)} mentor baru`],
    ['Kelas aktif', Number(kl.kelas_aktif ?? 0), Number(k.kelas_aktif ?? 0), `+${fmt(k.kelas_baru ?? 0)} kelas baru`],
    [m.ringkasan],
    [],
    ['2. Pertumbuhan Pengguna'], ['Bulan', 'Total siswa', 'Siswa aktif', 'Pendaftar baru'],
    ...m.tren.map((t) => [t.label, t.total, t.aktif, t.pendaftar]),
    ['Sumber pendaftar', 'Jumlah', 'Persentase'],
    ...(m.sumber.length ? m.sumber.map((x) => [x.nama, x.jumlah, m.sumberTotal ? pctText(x.jumlah / m.sumberTotal, 1) : '—'])
      : [['Belum dicatat', '', '']]),
    ['Pendaftar baru', Number(kl.pendaftar_baru ?? 0), Number(k.pendaftar_baru ?? 0)],
    ['Daftar lalu mulai belajar', pctText(m.mulaiPctLalu), pctText(m.mulaiPctIni)],
    [],
    ['3. Engagement & Retensi'], ['Metrik', m.singkatLalu, m.singkat, 'Target'],
    ['Siswa aktif bulanan (MAU)', e.mauLalu, e.mauIni, e.targetMau ?? '—'],
    ['Completion rate kelas', pctText(e.completionLalu), pctText(e.completionIni), pctText(e.targetCompletion)],
    ['Siswa berhenti di tengah jalan', pctText(e.berhentiLalu), pctText(e.berhentiIni), pctText(e.targetBerhenti)],
    ['Skor NPS', e.npsLalu ?? '—', e.npsIni ?? '—', e.targetNps ?? '—'],
    [],
    ['4. Mentor & Kualitas'], ['Mentor', 'Bidang', 'Kelas', 'Siswa', 'Rating', 'Hari tidak aktif'],
    ...m.mentor.map((x) => [x.nama, x.bidang, x.kelas, x.siswa, x.rating ?? '—', x.hariTidakAktif ?? 'Belum ada aktivitas']),
    [],
    ['5. Kelas & Konten'], ['Kelas', 'Peserta', 'Completion', 'Rating'],
    ...m.kelas.map((x) => [x.judul, x.peserta, pctText(x.completion), '—']),
    ['Permintaan kelas baru', 'Jumlah'],
    ...(m.permintaan.length ? m.permintaan.map((p) => [p.nama, p.jumlah]) : [['Belum ada catatan', '']]),
    [],
    ['6. Dampak'], ['Indikator', 'Bulan ini', 'Total'],
    ['Siswa lulus', Number(d.lulusan_ini ?? 0), Number(d.lulusan_total ?? 0)],
    ['Sertifikat terbit', Number(d.sertifikat_ini ?? 0), Number(d.sertifikat_total ?? 0)],
    ['Testimoni baru', Number(d.testimoni_ini ?? 0), Number(d.testimoni_total ?? 0)],
    [],
    ['7. Kesehatan Sistem'], ['Indikator', 'Hasil', 'Status'],
    ['Uptime website', s.uptime === null ? 'Belum dipantau otomatis' : pctText(s.uptime, 2), s.catatanStatus || '—'],
    ['Storage video terpakai', s.storage === null ? 'Belum dipantau otomatis' : pctText(s.storage), ''],
    ['Error kritis', s.errorKritis === null ? 'Belum dicatat' : `${s.errorKritis} kejadian`, ''],
    ['Tiket bantuan terbuka', s.tiketTerbuka, `${s.tiketBaru} baru, ${s.tiketSelesai} selesai bulan ini`],
    ['Laporan moderasi terbuka', s.laporanTerbuka, `${s.laporanBaru} baru bulan ini`],
    [],
    ['8. Hal yang Perlu Diputuskan'],
    ...(m.keputusan.length ? m.keputusan.map((x, i) => [`${i + 1}. ${x}`]) : [['Tidak ada antrean / catatan keputusan Berlaku']]),
    [],
    ['9. Target Bulan Depan'], ['Target', 'Nilai Saat Ini', `Target ${m.labelDepan}`],
    ...(m.target.length
      ? m.target.map((t) => [t.nama, t.saatIni === null ? '—' : t.persen ? pctText(t.saatIni) : t.saatIni,
          t.target === null ? '—' : t.persen ? pctText(t.target) : t.target])
      : [['Belum ada target tercatat', '', '']]),
  ]
  return '\uFEFF' + rows.map((r) => r.map(cell).join(';')).join('\r\n')
}

export function downloadText(filename: string, text: string, type: string): void {
  const blob = new Blob([text], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = filename
  document.body.appendChild(a); a.click(); a.remove()
  URL.revokeObjectURL(url)
}

/* ---------- Excel .xlsx (OOXML ditulis sendiri, tanpa dependensi) ----------
   8 sheet meniru contoh: biru = data nyata/input, hitam = rumus,
   hijau = tautan antar-sheet, header navy teks putih. Formula + 2 chart
   (garis tren, batang sumber) hidup di Excel. */

type XCell = { v?: string | number | null; f?: string; s?: string }
type XRow = Record<string, XCell>
interface XSheet { name: string; widths: number[]; rows: Map<number, XRow>; drawing?: boolean; merges?: string[] }

const XFONTS = [
  '<font><sz val="11"/><name val="Calibri"/></font>', // 0 hitam rumus
  '<font><sz val="11"/><color rgb="FF0000FF"/><name val="Calibri"/></font>', // 1 biru input
  '<font><sz val="11"/><color rgb="FF00A651"/><name val="Calibri"/></font>', // 2 hijau tautan
  '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>', // 3 header
  '<font><b/><sz val="16"/><color rgb="FF23405E"/><name val="Calibri"/></font>', // 4 judul
  '<font><sz val="10"/><color rgb="FF666666"/><name val="Calibri"/></font>', // 5 catatan
  '<font><b/><sz val="11"/><name val="Calibri"/></font>', // 6 tebal
  '<font><b/><sz val="11"/><color rgb="FF23405E"/><name val="Calibri"/></font>', // 7 subjudul navy
]
const XFILLS = [
  '<fill><patternFill patternType="none"/></fill>',
  '<fill><patternFill patternType="gray125"/></fill>',
  '<fill><patternFill patternType="solid"><fgColor rgb="FF23405E"/></patternFill></fill>',
  '<fill><patternFill patternType="solid"><fgColor rgb="FFA3E6C4"/></patternFill></fill>',
  '<fill><patternFill patternType="solid"><fgColor rgb="FFEEF2F7"/></patternFill></fill>',
]
const XSTYLE_DEF: Record<string, [number, number, number]> = {
  // [font, fill, numFmtId]  164=#,##0 165=0.0% 166=0.0 167=0.00%
  title: [4, 0, 0], note: [5, 0, 0], sub: [7, 0, 0], head: [3, 2, 0],
  label: [6, 0, 0], text: [0, 0, 0], input: [1, 0, 164], inputPct: [1, 0, 165],
  inputDec: [1, 0, 166], formula: [0, 0, 164], formulaPct: [0, 0, 165],
  formulaDec: [0, 0, 166], formulaText: [0, 0, 0], link: [2, 0, 164],
  linkPct: [2, 0, 165], totalLabel: [6, 3, 0], total: [0, 3, 164],
  totalPct: [0, 3, 165], totalDec: [0, 3, 166], totalText: [0, 3, 0],
  zebraLabel: [6, 4, 0], zebraInput: [1, 4, 164], zebraInputPct: [1, 4, 165],
  zebraInputDec: [1, 4, 166], zebraFormula: [0, 4, 164], zebraFormulaPct: [0, 4, 165],
  zebraFormulaText: [0, 4, 0], zebraText: [0, 4, 0], zebraLink: [2, 4, 164],
}
const XSTYLE_KEYS = Object.keys(XSTYLE_DEF)
const xStyleIdx = (key?: string) => (key ? XSTYLE_KEYS.indexOf(key) + 1 : 0)

function sheet(name: string, widths: number[]): XSheet {
  return { name, widths, rows: new Map() }
}
function put(sh: XSheet, row: number, col: string, cell: XCell) {
  if (!sh.rows.has(row)) sh.rows.set(row, {})
  sh.rows.get(row)![col] = cell
}
const inp = (v: number | null, pct = false, dec = false): XCell =>
  ({ v, s: pct ? 'inputPct' : dec ? 'inputDec' : 'input' })
const frm = (f: string, pct = false, dec = false): XCell =>
  ({ f, s: pct ? 'formulaPct' : dec ? 'formulaDec' : 'formula' })
const lnk = (f: string, pct = false): XCell => ({ f, s: pct ? 'linkPct' : 'link' })

function buildSheets(m: ReportModel): XSheet[] {
  const k = m.kpiIni; const kl = m.kpiLalu; const e = m.engagement; const d = m.dampak; const s = m.sistem
  const note = 'Data nyata Sineverse. Biru = data input, hitam = rumus, hijau = tautan antar sheet.'
  const head = (sh: XSheet, row: number, labels: string[]) =>
    labels.forEach((label, i) => put(sh, row, 'ABCDEFGH'[i], { v: label, s: 'head' }))
  const titleBlock = (sh: XSheet, title: string, extra?: string) => {
    put(sh, 1, 'A', { v: title, s: 'title' })
    put(sh, 2, 'A', { v: note, s: 'note' })
    if (extra) put(sh, 3, 'A', { v: extra, s: 'note' })
  }

  /* 1 Ringkasan */
  const ring = sheet('Ringkasan', [34, 16, 16, 16, 16])
  titleBlock(ring, 'Laporan Bulanan Founder Sineverse', `Periode: 1 - ${m.hariTerakhir} ${m.labelBulan}`)
  head(ring, 5, ['KPI', m.singkatLalu, m.singkat, 'Perubahan', '% Perubahan'])
  const kpiRows: [string, XCell, XCell][] = [
    ['Total siswa', lnk('=Pertumbuhan!B9'), lnk('=Pertumbuhan!B10')],
    ['Siswa aktif', lnk('=Pertumbuhan!C9'), lnk('=Pertumbuhan!C10')],
    ['Mentor aktif', inp(Number(kl.mentor_aktif ?? 0)), inp(Number(k.mentor_aktif ?? 0))],
    ['Kelas aktif', inp(Number(kl.kelas_aktif ?? 0)), inp(Number(k.kelas_aktif ?? 0))],
    ['Pendaftar baru', lnk('=Pertumbuhan!E9'), lnk('=Pertumbuhan!E10')],
  ]
  kpiRows.forEach(([label, b, c], i) => {
    const r = 6 + i
    put(ring, r, 'A', { v: label, s: 'label' }); put(ring, r, 'B', b); put(ring, r, 'C', c)
    put(ring, r, 'D', frm(`=C${r}-B${r}`)); put(ring, r, 'E', frm(`=IFERROR(D${r}/B${r},0)`, true))
  })
  put(ring, 12, 'A', { v: 'Hal yang perlu diputuskan', s: 'sub' })
  const keputusan = m.keputusan.length ? m.keputusan : ['Tidak ada antrean persetujuan dan belum ada catatan keputusan berstatus Berlaku.']
  keputusan.forEach((x, i) => put(ring, 13 + i, 'A', { v: `${i + 1}. ${x}`, s: 'text' }))
  ring.merges = keputusan.map((_, i) => `A${13 + i}:E${13 + i}`)
  const isiRow = 14 + keputusan.length
  put(ring, isiRow, 'A', { v: 'Isi sheet lain:', s: 'sub' })
  put(ring, isiRow + 1, 'A', { v: 'Pertumbuhan | Engagement & Retensi | Mentor & Kualitas | Kelas & Konten | Dampak | Kesehatan Sistem | Target', s: 'note' })

  /* 2 Pertumbuhan */
  const tum = sheet('Pertumbuhan', [26, 16, 16, 14, 16, 4, 18, 18])
  tum.drawing = true
  titleBlock(tum, 'Pertumbuhan Pengguna')
  head(tum, 4, ['Bulan', 'Total siswa', 'Siswa aktif', 'Rasio aktif', 'Pendaftar baru'])
  m.tren.forEach((t, i) => {
    const r = 5 + i
    put(tum, r, 'A', { v: t.label, s: 'label' })
    put(tum, r, 'B', inp(t.total)); put(tum, r, 'C', inp(t.aktif))
    put(tum, r, 'D', frm(`=IFERROR(C${r}/B${r},0)`, true)); put(tum, r, 'E', inp(t.pendaftar))
  })
  const sumberRows = m.sumber.length
    ? m.sumber.map((x) => ({ nama: x.nama, jumlah: x.jumlah as number | null }))
    : [{ nama: 'Belum dicatat', jumlah: null as number | null }]
  head(tum, 12, ['Sumber pendaftar', 'Jumlah', 'Persentase'])
  const sFirst = 13; const sLast = 12 + sumberRows.length; const sTotal = sLast + 1
  sumberRows.forEach((x, i) => {
    const r = sFirst + i
    put(tum, r, 'A', { v: x.nama, s: 'label' }); put(tum, r, 'B', inp(x.jumlah))
    put(tum, r, 'C', frm(`=IFERROR(B${r}/$B$${sTotal},0)`, true))
  })
  put(tum, sTotal, 'A', { v: 'Total', s: 'totalLabel' })
  put(tum, sTotal, 'B', { f: `=SUM(B${sFirst}:B${sLast})`, s: 'total' })
  put(tum, sTotal, 'C', { f: `=SUM(C${sFirst}:C${sLast})`, s: 'totalPct' })
  put(tum, sTotal + 2, 'A', {
    v: m.sumber.length
      ? `Catatan: total sumber pendaftar harus sama dengan pendaftar baru bulan ${m.singkat}.`
      : `Sumber pendaftar ${m.labelBulan} belum dicatat — isi kolom Jumlah (biru) atau catat di menu Pertumbuhan. Total harus sama dengan pendaftar baru bulan ${m.singkat}.`,
    s: 'note',
  })
  put(tum, sTotal + 3, 'A', { v: 'Cek selisih', s: 'label' })
  put(tum, sTotal + 3, 'B', frm(`=B${sTotal}-E10`))

  /* 3 Engagement & Retensi */
  const eng = sheet('Engagement & Retensi', [34, 14, 14, 14, 16, 14, 18])
  titleBlock(eng, 'Engagement & Retensi')
  head(eng, 4, ['Metrik', m.singkatLalu, m.singkat, 'Target', 'Arah lebih baik', 'Perubahan', 'Status'])
  const engRows: [string, XCell, XCell, XCell, string, boolean][] = [
    ['Siswa aktif bulanan (MAU)', inp(e.mauLalu), inp(e.mauIni), inp(e.targetMau), 'Naik', false],
    ['Completion rate kelas', inp(e.completionLalu, true), inp(e.completionIni, true), inp(e.targetCompletion, true), 'Naik', true],
    ['Siswa berhenti di tengah jalan', inp(e.berhentiLalu, true), inp(e.berhentiIni, true), inp(e.targetBerhenti, true), 'Turun', true],
    ['Skor NPS', inp(e.npsLalu), inp(e.npsIni), inp(e.targetNps), 'Naik', false],
  ]
  engRows.forEach(([label, b, c, target, arah, pct], i) => {
    const r = 5 + i
    put(eng, r, 'A', { v: label, s: 'label' }); put(eng, r, 'B', b); put(eng, r, 'C', c)
    put(eng, r, 'D', target); put(eng, r, 'E', { v: arah, s: 'text' })
    put(eng, r, 'F', frm(`=C${r}-B${r}`, pct))
    put(eng, r, 'G', {
      f: `=IF(C${r}="","Belum ada data",IF(D${r}="","Belum ada target",IF(E${r}="Naik",IF(C${r}>=D${r},"Tercapai","Belum tercapai"),IF(C${r}<=D${r},"Tercapai","Belum tercapai"))))`,
      s: 'formulaText',
    })
  })
  put(eng, 10, 'A', { v: 'Perubahan untuk metrik persen ditampilkan dalam poin persentase. Sel kosong = belum ada data/target tercatat.', s: 'note' })

  /* 4 Mentor & Kualitas */
  const men = sheet('Mentor & Kualitas', [26, 24, 14, 14, 12, 16, 34])
  titleBlock(men, 'Mentor & Kualitas')
  put(men, 3, 'A', { v: 'Batas tidak aktif (hari)', s: 'label' }); put(men, 3, 'B', inp(30))
  head(men, 5, ['Mentor', 'Bidang', 'Jumlah kelas', 'Jumlah siswa', 'Rating', 'Hari tidak aktif', 'Status'])
  const mentorRows = m.mentor.length ? m.mentor : [{ nama: 'Belum ada mentor', bidang: '—', kelas: 0, siswa: 0, rating: null, hariTidakAktif: null }]
  mentorRows.forEach((x, i) => {
    const r = 6 + i
    put(men, r, 'A', { v: x.nama, s: 'label' }); put(men, r, 'B', { v: x.bidang, s: 'text' })
    put(men, r, 'C', inp(x.kelas)); put(men, r, 'D', inp(x.siswa))
    put(men, r, 'E', inp(x.rating, false, true)); put(men, r, 'F', inp(x.hariTidakAktif))
    put(men, r, 'G', { f: `=IF(F${r}="","Belum ada aktivitas",IF(F${r}>$B$3,"Perlu tindak lanjut","Aktif"))`, s: 'formulaText' })
  })
  const mLast = 5 + mentorRows.length; const mTotal = mLast + 1
  put(men, mTotal, 'A', { v: 'Total / rata-rata', s: 'totalLabel' })
  put(men, mTotal, 'C', { f: `=SUM(C6:C${mLast})`, s: 'total' })
  put(men, mTotal, 'D', { f: `=SUM(D6:D${mLast})`, s: 'total' })
  put(men, mTotal, 'E', { f: `=IFERROR(AVERAGE(E6:E${mLast}),"")`, s: 'totalDec' })
  put(men, mTotal, 'G', { f: `=COUNTIF(G6:G${mLast},"Perlu tindak lanjut")&" mentor perlu tindak lanjut"`, s: 'totalText' })

  /* 5 Kelas & Konten */
  const kel = sheet('Kelas & Konten', [38, 14, 18, 12, 20])
  titleBlock(kel, 'Kelas & Konten')
  put(kel, 3, 'A', { v: 'Target completion rate', s: 'label' }); put(kel, 3, 'B', inp(e.targetCompletion, true))
  head(kel, 5, ['Kelas', 'Peserta', 'Completion rate', 'Rating', 'Status'])
  const kelasRows = m.kelas.length ? m.kelas : [{ judul: 'Belum ada kelas', peserta: 0, completion: null, rating: null }]
  kelasRows.forEach((x, i) => {
    const r = 6 + i
    put(kel, r, 'A', { v: x.judul, s: 'label' }); put(kel, r, 'B', inp(x.peserta))
    put(kel, r, 'C', inp(x.completion, true)); put(kel, r, 'D', inp(x.rating, false, true))
    put(kel, r, 'E', { f: `=IF(C${r}="","Belum ada peserta",IF($B$3="","Belum ada target",IF(C${r}>=$B$3,"Sesuai target","Perlu perhatian")))`, s: 'formulaText' })
  })
  const kLast = 5 + kelasRows.length; const kTotal = kLast + 1
  put(kel, kTotal, 'A', { v: 'Total / rata-rata', s: 'totalLabel' })
  put(kel, kTotal, 'B', { f: `=SUM(B6:B${kLast})`, s: 'total' })
  put(kel, kTotal, 'C', { f: `=IFERROR(SUMPRODUCT(B6:B${kLast},C6:C${kLast})/B${kTotal},"")`, s: 'totalPct' })
  put(kel, kTotal, 'D', { f: `=IFERROR(AVERAGE(D6:D${kLast}),"")`, s: 'totalDec' })
  const pHead = kTotal + 2
  head(kel, pHead, ['Permintaan kelas baru', 'Jumlah permintaan'])
  const permRows = m.permintaan.length ? m.permintaan : [{ nama: 'Belum ada catatan permintaan', jumlah: null as number | null }]
  permRows.forEach((x, i) => {
    put(kel, pHead + 1 + i, 'A', { v: x.nama, s: 'label' })
    put(kel, pHead + 1 + i, 'B', inp(x.jumlah))
  })
  put(kel, pHead + 2 + permRows.length, 'A', { v: 'Completion rate total dihitung rata-rata tertimbang berdasarkan jumlah peserta. Rating kelas belum terkumpul di platform.', s: 'note' })

  /* 6 Dampak */
  const dam = sheet('Dampak', [38, 16, 16, 30])
  titleBlock(dam, 'Dampak')
  head(dam, 4, ['Indikator', 'Bulan ini', 'Total', 'Rasio bulan ini terhadap total'])
  const damRows: [string, number, number][] = [
    ['Siswa lulus', Number(d.lulusan_ini ?? 0), Number(d.lulusan_total ?? 0)],
    ['Sertifikat terbit', Number(d.sertifikat_ini ?? 0), Number(d.sertifikat_total ?? 0)],
    ['Testimoni baru', Number(d.testimoni_ini ?? 0), Number(d.testimoni_total ?? 0)],
  ]
  damRows.forEach(([label, b, c], i) => {
    const r = 5 + i
    put(dam, r, 'A', { v: label, s: 'label' }); put(dam, r, 'B', inp(b)); put(dam, r, 'C', inp(c))
    put(dam, r, 'D', frm(`=IFERROR(B${r}/C${r},0)`, true))
  })
  put(dam, 9, 'A', { v: 'Persentase lulusan bersertifikat', s: 'label' })
  put(dam, 9, 'B', frm('=IFERROR(C6/C5,0)', true))

  /* 7 Kesehatan Sistem */
  const sis = sheet('Kesehatan Sistem', [38, 18, 18, 36])
  titleBlock(sis, 'Kesehatan Sistem')
  put(sis, 3, 'A', { v: 'Batas peringatan storage', s: 'label' }); put(sis, 3, 'B', inp(0.8, true))
  head(sis, 5, ['Indikator', 'Hasil', 'Target / batas', 'Status'])
  put(sis, 6, 'A', { v: 'Uptime website', s: 'label' }); put(sis, 6, 'B', inp(s.uptime, true))
  put(sis, 6, 'C', inp(0.999, true))
  put(sis, 6, 'D', { f: '=IF(B6="","Belum dipantau otomatis",IF(B6>=C6,"Baik","Periksa"))', s: 'formulaText' })
  put(sis, 7, 'A', { v: 'Storage video terpakai', s: 'label' }); put(sis, 7, 'B', inp(s.storage, true))
  put(sis, 7, 'C', frm('=B3', true))
  put(sis, 7, 'D', { f: '=IF(B7="","Belum dipantau otomatis",IF(B7>=C7,"Perlu tambah kapasitas","Aman"))', s: 'formulaText' })
  put(sis, 8, 'A', { v: 'Error kritis (kejadian)', s: 'label' }); put(sis, 8, 'B', inp(s.errorKritis))
  put(sis, 8, 'C', inp(0))
  put(sis, 8, 'D', { f: '=IF(B8="","Belum dicatat",IF(B8<=C8,"Baik","Sudah diperbaiki, tetap dipantau"))', s: 'formulaText' })
  put(sis, 9, 'A', { v: 'Tiket bantuan terbuka', s: 'label' }); put(sis, 9, 'B', inp(s.tiketTerbuka))
  put(sis, 9, 'C', inp(0))
  put(sis, 9, 'D', { f: '=IF(B9<=C9,"Baik","Perlu ditindaklanjuti")', s: 'formulaText' })
  put(sis, 10, 'A', { v: 'Laporan moderasi terbuka', s: 'label' }); put(sis, 10, 'B', inp(s.laporanTerbuka))
  put(sis, 10, 'C', inp(0))
  put(sis, 10, 'D', { f: '=IF(B10<=C10,"Baik","Perlu ditindaklanjuti")', s: 'formulaText' })
  put(sis, 12, 'A', { v: 'Uptime, storage, dan error belum terpantau otomatis — isi dari catatan pemeriksaan di menu Kesehatan Sistem. Tiket & laporan adalah data nyata platform.', s: 'note' })

  /* 8 Target */
  const tar = sheet('Target', [34, 18, 18, 16, 14])
  titleBlock(tar, `Target Bulan Depan (${m.labelDepan})`)
  head(tar, 4, ['Target', 'Nilai saat ini', `Target ${BULAN_SINGKAT[monthParts(m.depanIso).m - 1]} ${monthParts(m.depanIso).y}`, 'Selisih', 'Progres'])
  const targetRows = m.target.length ? m.target : [
    { nama: 'Total siswa', saatIni: Number(k.total_siswa ?? 0), target: null, tautan: '=Pertumbuhan!B10', persen: false },
    { nama: 'Completion rate', saatIni: e.completionIni, target: null, tautan: "='Engagement & Retensi'!C6", persen: true },
    { nama: 'Kelas aktif', saatIni: Number(k.kelas_aktif ?? 0), target: null, tautan: '=Ringkasan!C9', persen: false },
  ]
  targetRows.forEach((t, i) => {
    const r = 5 + i
    put(tar, r, 'A', { v: t.nama, s: 'label' })
    put(tar, r, 'B', t.tautan ? lnk(t.tautan, t.persen) : inp(t.saatIni, t.persen))
    put(tar, r, 'C', inp(t.target, t.persen))
    put(tar, r, 'D', frm(`=IF(C${r}="","",C${r}-B${r})`, t.persen))
    put(tar, r, 'E', frm(`=IF(C${r}="","",IFERROR(B${r}/C${r},0))`, true))
  })
  if (!m.target.length) {
    put(tar, 5 + targetRows.length + 1, 'A', { v: 'Belum ada target tercatat — isi kolom target (biru) atau tetapkan di menu Target & Roadmap.', s: 'note' })
  }

  return [ring, tum, eng, men, kel, dam, sis, tar]
}

function sheetXml(sh: XSheet): string {
  const cols = sh.widths.map((w, i) =>
    `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')
  const rows = [...sh.rows.entries()].sort((a, b) => a[0] - b[0]).map(([r, cells]) => {
    const cs = Object.entries(cells).sort().map(([col, cell]) => {
      const ref = `${col}${r}`
      const style = xStyleIdx(cell.s)
      if (cell.f) return `<c r="${ref}" s="${style}"><f>${esc(cell.f.replace(/^=/, ''))}</f></c>`
      if (cell.v === null || cell.v === undefined || cell.v === '') return `<c r="${ref}" s="${style}"/>`
      if (typeof cell.v === 'number') return `<c r="${ref}" s="${style}"><v>${cell.v}</v></c>`
      return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${esc(cell.v)}</t></is></c>`
    }).join('')
    return `<row r="${r}">${cs}</row>`
  }).join('')
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
<sheetViews><sheetView workbookViewId="0"/></sheetViews>
<pageSetup orientation="landscape" paperSize="9" fitToWidth="1" fitToHeight="0"/>
<cols>${cols}</cols><sheetData>${rows}</sheetData>
${sh.merges?.length ? `<mergeCells count="${sh.merges.length}">${sh.merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}${sh.drawing ? '<drawing r:id="rId1"/>' : ''}</worksheet>`
}

function stylesXml(): string {
  const xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
    ...XSTYLE_KEYS.map((key) => {
      const [font, fill, fmtId] = XSTYLE_DEF[key]
      return `<xf numFmtId="${fmtId}" fontId="${font}" fillId="${fill}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>`
    })].join('')
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="4">
<numFmt numFmtId="164" formatCode="#,##0"/><numFmt numFmtId="165" formatCode="0.0%"/>
<numFmt numFmtId="166" formatCode="0.0"/><numFmt numFmtId="167" formatCode="0.00%"/>
</numFmts>
<fonts count="${XFONTS.length}">${XFONTS.join('')}</fonts>
<fills count="${XFILLS.length}">${XFILLS.join('')}</fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${XSTYLE_KEYS.length + 1}">${xfs}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`
}

function chartXml(kind: 'line' | 'bar', m: ReportModel): string {
  const ns = 'xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
  const strCache = (vals: string[]) =>
    `<c:strCache><c:ptCount val="${vals.length}"/>${vals.map((v, i) => `<c:pt idx="${i}"><c:v>${esc(v)}</c:v></c:pt>`).join('')}</c:strCache>`
  const numCache = (vals: (number | null)[]) =>
    `<c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${vals.length}"/>${vals.map((v, i) => `<c:pt idx="${i}"><c:v>${v ?? 0}</c:v></c:pt>`).join('')}</c:numCache>`
  const ser = (idx: number, nameRef: string, name: string, catRef: string, cats: string[], valRef: string, vals: (number | null)[], color: string) => `
    <c:ser><c:idx val="${idx}"/><c:order val="${idx}"/>
    <c:tx><c:strRef><c:f>${esc(nameRef)}</c:f>${strCache([name])}</c:strRef></c:tx>
    <c:spPr><a:ln w="28000"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></a:ln>
    <a:solidFill><a:srgbClr val="${color}"/></a:solidFill></c:spPr>
    ${kind === 'line' ? '<c:marker><c:symbol val="circle"/></c:marker><c:smooth val="0"/>' : ''}
    <c:cat><c:strRef><c:f>${esc(catRef)}</c:f>${strCache(cats)}</c:strRef></c:cat>
    <c:val><c:numRef><c:f>${esc(valRef)}</c:f>${numCache(vals)}</c:numRef></c:val></c:ser>`
  const axes = `
    <c:catAx><c:axId val="111"/><c:scaling><c:orientation val="minMax"/></c:scaling>
    <c:delete val="0"/><c:axPos val="${kind === 'bar' ? 'l' : 'b'}"/><c:crossAx val="222"/></c:catAx>
    <c:valAx><c:axId val="222"/><c:scaling><c:orientation val="minMax"/></c:scaling>
    <c:delete val="0"/><c:axPos val="b"/><c:majorGridlines/><c:crossAx val="111"/></c:valAx>`
  if (kind === 'line') {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace ${ns}><c:chart>
<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr/></a:pPr><a:r><a:rPr lang="id-ID"/><a:t>Pertumbuhan pengguna 6 bulan</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>
<c:plotArea><c:layout/><c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>
${ser(0, 'Pertumbuhan!$B$4', 'Total siswa', 'Pertumbuhan!$A$5:$A$10', m.tren.map((t) => t.label), 'Pertumbuhan!$B$5:$B$10', m.tren.map((t) => t.total), '23405E')}
${ser(1, 'Pertumbuhan!$C$4', 'Siswa aktif', 'Pertumbuhan!$A$5:$A$10', m.tren.map((t) => t.label), 'Pertumbuhan!$C$5:$C$10', m.tren.map((t) => t.aktif), 'F59E0B')}
<c:axId val="111"/><c:axId val="222"/></c:lineChart>${axes}</c:plotArea>
<c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend><c:plotVisOnly val="1"/>
</c:chart></c:chartSpace>`
  }
  const sumberRows = m.sumber.length ? m.sumber : [{ nama: 'Belum dicatat', jumlah: 0 }]
  const last = 12 + sumberRows.length
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace ${ns}><c:chart>
<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr/></a:pPr><a:r><a:rPr lang="id-ID"/><a:t>Sumber pendaftar baru</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>
<c:plotArea><c:layout/><c:barChart><c:barDir val="bar"/><c:grouping val="clustered"/><c:varyColors val="0"/>
${ser(0, 'Pertumbuhan!$B$12', 'Jumlah', `Pertumbuhan!$A$13:$A$${last}`, sumberRows.map((x) => x.nama), `Pertumbuhan!$B$13:$B$${last}`, sumberRows.map((x) => x.jumlah), '23405E')}
<c:axId val="111"/><c:axId val="222"/></c:barChart>${axes}</c:plotArea>
<c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend><c:plotVisOnly val="1"/>
</c:chart></c:chartSpace>`
}

function drawingXml(): string {
  const anchor = (id: number, fromRow: number, toRow: number) => `
  <xdr:twoCellAnchor><xdr:from><xdr:col>6</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${fromRow}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>
  <xdr:to><xdr:col>15</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${toRow}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>
  <xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${id}" name="Chart ${id}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>
  <xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>
  <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">
  <c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId${id - 1}"/>
  </a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
${anchor(2, 3, 19)}${anchor(3, 20, 36)}</xdr:wsDr>`
}

/* ZIP tanpa kompresi (store) + CRC32 — cukup untuk OOXML. */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()
function crc32(data: Uint8Array): number {
  let c = 0xffffffff
  for (const b of data) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function zipStore(files: [string, string][]): Blob {
  const enc = new TextEncoder()
  const chunks: Uint8Array[] = []
  const central: Uint8Array[] = []
  let offset = 0
  for (const [name, content] of files) {
    const nameBytes = enc.encode(name)
    const data = enc.encode(content)
    const crc = crc32(data)
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true)
    local.setUint16(6, 0x0800, true) // UTF-8
    local.setUint32(14, crc, true)
    local.setUint32(18, data.length, true); local.setUint32(22, data.length, true)
    local.setUint16(26, nameBytes.length, true)
    chunks.push(new Uint8Array(local.buffer), nameBytes, data)
    const cen = new DataView(new ArrayBuffer(46))
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true)
    cen.setUint16(8, 0x0800, true)
    cen.setUint32(16, crc, true)
    cen.setUint32(20, data.length, true); cen.setUint32(24, data.length, true)
    cen.setUint16(28, nameBytes.length, true)
    cen.setUint32(42, offset, true)
    central.push(new Uint8Array(cen.buffer), nameBytes)
    offset += 30 + nameBytes.length + data.length
  }
  const centralSize = central.reduce((a, c) => a + c.length, 0)
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)
  end.setUint16(8, files.length, true); end.setUint16(10, files.length, true)
  end.setUint32(12, centralSize, true); end.setUint32(16, offset, true)
  return new Blob([...chunks, ...central, new Uint8Array(end.buffer)] as BlobPart[],
    { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

export function monthlyReportXlsx(m: ReportModel): Blob {
  const sheets = buildSheets(m)
  const relNs = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  const files: [string, string][] = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('\n')}
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>
<Override PartName="/xl/charts/chart1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>
<Override PartName="/xl/charts/chart2.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
</Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="${relNs}/officeDocument" Target="xl/workbook.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
</Relationships>`],
    ['docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:title>Laporan Bulanan Founder Sineverse — ${esc(m.labelBulan)}</dc:title>
<dc:creator>SINEVERSE</dc:creator></cp:coreProperties>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${relNs}">
<sheets>${sheets.map((sh, i) => `<sheet name="${esc(sh.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>
<calcPr fullCalcOnLoad="1"/></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${relNs}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('\n')}
<Relationship Id="rId${sheets.length + 1}" Type="${relNs}/styles" Target="styles.xml"/>
</Relationships>`],
    ['xl/styles.xml', stylesXml()],
    ...sheets.map((sh, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(sh)]),
    ['xl/worksheets/_rels/sheet2.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="${relNs}/drawing" Target="../drawings/drawing1.xml"/>
</Relationships>`],
    ['xl/drawings/drawing1.xml', drawingXml()],
    ['xl/drawings/_rels/drawing1.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="${relNs}/chart" Target="../charts/chart1.xml"/>
<Relationship Id="rId2" Type="${relNs}/chart" Target="../charts/chart2.xml"/>
</Relationships>`],
    ['xl/charts/chart1.xml', chartXml('line', m)],
    ['xl/charts/chart2.xml', chartXml('bar', m)],
  ]
  return zipStore(files)
}

export function downloadMonthlyXlsx(m: ReportModel): void {
  const blob = monthlyReportXlsx(m)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `laporan-bulanan-founder-${m.bulanIso.slice(0, 7)}.xlsx`
  document.body.appendChild(a); a.click(); a.remove()
  URL.revokeObjectURL(url)
}
