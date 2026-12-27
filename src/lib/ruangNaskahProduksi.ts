// Ruang Naskah SINEVERSE — produksi & revisi (28 Des 2026):
// breakdown per adegan, jadwal syuting, anggaran, call sheet,
// shot list/storyboard teks, revisi berwarna. Semua data tinggal di
// baris screenplays (production/shots/revisions jsonb, migrasi 232),
// PDF dibuat langsung di browser (gratis, tanpa watermark).

import {
  baseCharacterName,
  uid,
  type ScriptElement,
  type SceneCard,
} from './ruangNaskah'

// ------------------------------------------------------------ tipe data

export interface BreakdownItem {
  id: string
  scene: string
  category: string
  item: string
  note: string
}

export interface ScheduleItem {
  id: string
  day: string
  date: string
  location: string
  scenes: string
  callTime: string
  note: string
}

export interface BudgetItem {
  id: string
  item: string
  qty: number
  price: number
  note: string
}

export interface CallSheetInfo {
  date: string
  callTime: string
  location: string
  contact: string
  notes: string
}

export interface ProductionData {
  breakdown: BreakdownItem[]
  schedule: ScheduleItem[]
  budget: BudgetItem[]
  callSheet: CallSheetInfo
}

export interface ShotItem {
  id: string
  scene: string
  number: string
  type: string
  angle: string
  movement: string
  duration: string
  note: string
  /** Thumbnail unggahan siswa (data URL kecil), opsional. */
  image?: string
}

export const REVISION_COLORS = [
  { key: 'putih', label: 'Putih', hex: '#FFFFFF', soft: '#EEF3F7' },
  { key: 'biru', label: 'Biru', hex: '#2E5E8C', soft: '#DCE9F5' },
  { key: 'pink', label: 'Pink', hex: '#D96C9E', soft: '#FBE3EE' },
  { key: 'kuning', label: 'Kuning', hex: '#E3B505', soft: '#FFF3C4' },
  { key: 'hijau', label: 'Hijau', hex: '#16865E', soft: '#D8F3E6' },
] as const

export type RevisionColorKey = (typeof REVISION_COLORS)[number]['key']

export interface RevisionSnapshot {
  id: string
  color: RevisionColorKey
  label: string
  note: string
  created_at: string
  elements: ScriptElement[]
  cards: SceneCard[]
}

export const BREAKDOWN_CATEGORIES = [
  'Tokoh',
  'Lokasi',
  'Properti',
  'Kostum',
  'Rias & Rambut',
  'Peralatan',
  'Konsumsi',
  'Lainnya',
]

export const SHOT_TYPES = [
  'Extreme Long Shot',
  'Long Shot',
  'Medium Long Shot',
  'Medium Shot',
  'Medium Close Up',
  'Close Up',
  'Extreme Close Up',
  'Over the Shoulder',
  'Point of View',
  'Insert',
]

export const SHOT_ANGLES = [
  'Eye Level',
  'High Angle',
  'Low Angle',
  'Bird Eye',
  'Dutch Angle',
]

export const SHOT_MOVEMENTS = [
  'Statis',
  'Pan',
  'Tilt',
  'Dolly In',
  'Dolly Out',
  'Tracking',
  'Handheld',
  'Zoom In',
  'Zoom Out',
]

export function emptyProduction(): ProductionData {
  return {
    breakdown: [],
    schedule: [],
    budget: [],
    callSheet: { date: '', callTime: '', location: '', contact: '', notes: '' },
  }
}

export function normalizeProduction(raw: unknown): ProductionData {
  const base = emptyProduction()
  if (!raw || typeof raw !== 'object') return base
  const r = raw as Partial<ProductionData>
  return {
    breakdown: Array.isArray(r.breakdown) ? r.breakdown : [],
    schedule: Array.isArray(r.schedule) ? r.schedule : [],
    budget: Array.isArray(r.budget) ? r.budget : [],
    callSheet: { ...base.callSheet, ...(r.callSheet ?? {}) },
  }
}

export function budgetTotal(items: BudgetItem[]): number {
  return items.reduce((sum, b) => sum + (Number(b.qty) || 0) * (Number(b.price) || 0), 0)
}

export function rupiah(n: number): string {
  return `Rp${Math.round(n).toLocaleString('id-ID')}`
}

// ------------------------------------------------- breakdown dari naskah

export interface SceneInfo {
  number: number
  heading: string
  location: string
  characters: string[]
}

/** Pecah naskah jadi adegan: nomor, kepala adegan, lokasi, tokoh bicara. */
export function scenesOf(elements: ScriptElement[]): SceneInfo[] {
  const scenes: SceneInfo[] = []
  let current: SceneInfo | null = null
  for (const e of elements) {
    if (e.type === 'scene' && e.text.trim()) {
      const heading = e.text.trim().toUpperCase()
      const loc = heading
        .replace(/^(INT\.?\/EXT\.?|EXT\.?\/INT\.?|INT\.?|EXT\.?)\s*/i, '')
        .split(/\s+-\s+/)[0]
        .trim()
      current = { number: scenes.length + 1, heading, location: loc, characters: [] }
      scenes.push(current)
    } else if (e.type === 'character' && current) {
      const name = baseCharacterName(e.text)
      if (name && !current.characters.includes(name)) current.characters.push(name)
    }
  }
  return scenes
}

/**
 * Breakdown otomatis: per adegan, tokoh + lokasi terdeteksi dari naskah.
 * Properti/kostum/dll ditandai manual oleh siswa di UI.
 */
export function autoBreakdown(elements: ScriptElement[]): BreakdownItem[] {
  const items: BreakdownItem[] = []
  for (const s of scenesOf(elements)) {
    const label = `${s.number}. ${s.heading}`
    if (s.location) {
      items.push({ id: uid(), scene: label, category: 'Lokasi', item: s.location, note: '' })
    }
    for (const name of s.characters) {
      items.push({ id: uid(), scene: label, category: 'Tokoh', item: name, note: '' })
    }
  }
  return items
}

/** Jadwal awal: satu blok per lokasi, adegan dikelompokkan. */
export function autoSchedule(elements: ScriptElement[]): ScheduleItem[] {
  const byLoc = new Map<string, number[]>()
  for (const s of scenesOf(elements)) {
    const key = s.location || 'LOKASI BELUM DIISI'
    byLoc.set(key, [...(byLoc.get(key) ?? []), s.number])
  }
  return [...byLoc.entries()].map(([location, nums], i) => ({
    id: uid(),
    day: `Hari ${i + 1}`,
    date: '',
    location,
    scenes: nums.join(', '),
    callTime: '07.00',
    note: '',
  }))
}

// ------------------------------------------------------------ revisi

export function nextRevisionColor(revisions: RevisionSnapshot[]): RevisionColorKey {
  const idx = Math.min(revisions.length, REVISION_COLORS.length - 1)
  return REVISION_COLORS[idx].key
}

export function revisionColor(key: string) {
  return REVISION_COLORS.find((c) => c.key === key) ?? REVISION_COLORS[0]
}

/**
 * Id elemen yang berubah/baru dibanding snapshot revisi sebelumnya,
 * untuk tanda bintang + warna di editor dan PDF revisi.
 */
export function changedElementIds(
  current: ScriptElement[],
  previous: ScriptElement[] | null,
): Set<string> {
  const changed = new Set<string>()
  if (!previous) return changed
  const prev = new Map(previous.map((e) => [e.id, `${e.type}|${e.text.trim()}`]))
  for (const e of current) {
    if (prev.get(e.id) !== `${e.type}|${e.text.trim()}`) changed.add(e.id)
  }
  return changed
}

export interface RevisionDiff {
  added: ScriptElement[]
  changed: { before: ScriptElement; after: ScriptElement }[]
  removed: ScriptElement[]
}

export function diffRevisions(
  before: ScriptElement[],
  after: ScriptElement[],
): RevisionDiff {
  const beforeMap = new Map(before.map((e) => [e.id, e]))
  const afterIds = new Set(after.map((e) => e.id))
  const diff: RevisionDiff = { added: [], changed: [], removed: [] }
  for (const e of after) {
    const b = beforeMap.get(e.id)
    if (!b) diff.added.push(e)
    else if (b.type !== e.type || b.text.trim() !== e.text.trim()) {
      diff.changed.push({ before: b, after: e })
    }
  }
  for (const e of before) if (!afterIds.has(e.id)) diff.removed.push(e)
  return diff
}

// ------------------------------------------------- PDF tabel sederhana

function pdfEscape(s: string): string {
  return s
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
}

function wrapCell(text: string, width: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  if (!words.length) return ['']
  const out: string[] = []
  let line = ''
  for (const w of words) {
    if (line && line.length + 1 + w.length > width) {
      out.push(line)
      line = w
    } else line = line ? `${line} ${w}` : w
  }
  if (line) out.push(line)
  return out
}

export interface TablePdfSection {
  heading: string
  columns: { label: string; width: number }[]
  rows: string[][]
}

/**
 * PDF dokumen produksi (A4 landscape bila tabel lebar): judul, subjudul,
 * lalu bagian-bagian tabel berkepala hijau SINEVERSE. Helvetica bawaan
 * PDF, tanpa dependensi, tanpa watermark.
 */
export function buildTablePdf(
  title: string,
  subtitle: string,
  sections: TablePdfSection[],
  landscape = true,
): Blob {
  const pageW = landscape ? 842 : 595
  const pageH = landscape ? 595 : 842
  const margin = 42
  const usable = pageW - margin * 2
  const charW = 5.6 // Helvetica 10pt rata-rata
  const lineH = 13

  interface Op { x: number; y: number; text: string; size: number; bold: boolean; color: string }
  const pages: Op[][] = []
  let ops: Op[] = []
  let y = pageH - margin
  const newPage = () => {
    pages.push(ops)
    ops = []
    y = pageH - margin
  }
  const need = (h: number) => {
    if (y - h < margin) newPage()
  }

  ops.push({ x: margin, y, text: title, size: 18, bold: true, color: '0.09 0.14 0.22' })
  y -= 20
  if (subtitle) {
    ops.push({ x: margin, y, text: subtitle, size: 10, bold: false, color: '0.35 0.42 0.50' })
    y -= 24
  }

  for (const section of sections) {
    need(40)
    ops.push({ x: margin, y, text: section.heading, size: 13, bold: true, color: '0.09 0.53 0.37' })
    y -= 18
    const totalW = section.columns.reduce((s, c) => s + c.width, 0) || 1
    const colX: number[] = []
    let cx = margin
    for (const c of section.columns) {
      colX.push(cx)
      cx += (c.width / totalW) * usable
    }
    const colChars = section.columns.map((c) =>
      Math.max(6, Math.floor(((c.width / totalW) * usable - 8) / charW)),
    )
    const drawRow = (cells: string[], bold: boolean, color: string) => {
      const wrapped = cells.map((cell, i) => wrapCell(cell ?? '', colChars[i]))
      const h = Math.max(...wrapped.map((w) => w.length), 1) * lineH + 4
      need(h)
      wrapped.forEach((lines, i) => {
        lines.forEach((line, li) => {
          if (line) {
            ops.push({
              x: colX[i] + 4,
              y: y - li * lineH,
              text: line,
              size: 10,
              bold,
              color,
            })
          }
        })
      })
      y -= h
    }
    drawRow(section.columns.map((c) => c.label), true, '0.09 0.14 0.22')
    if (section.rows.length === 0) {
      drawRow(['(belum diisi)'], false, '0.55 0.60 0.66')
    }
    for (const row of section.rows) drawRow(row, false, '0.13 0.18 0.25')
    y -= 14
  }
  pages.push(ops)

  const objects: string[] = []
  const add = (body: string) => {
    objects.push(body)
    return objects.length
  }
  const fontId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
  const fontBoldId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')
  const pageIds: number[] = []
  pages.forEach((pageOps, p) => {
    const lines: string[] = []
    const footer = `SINEVERSE - Ruang Naskah - halaman ${p + 1} dari ${pages.length}`
    lines.push(
      `BT /F1 8 Tf 0.55 0.60 0.66 rg ${margin} 26 Td (${pdfEscape(footer)}) Tj ET`,
    )
    for (const op of pageOps) {
      lines.push(
        `BT /${op.bold ? 'F2' : 'F1'} ${op.size} Tf ${op.color} rg ${op.x.toFixed(1)} ${op.y.toFixed(1)} Td (${pdfEscape(op.text)}) Tj ET`,
      )
    }
    const stream = lines.join('\n')
    const contentId = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`)
    const pageId = add(
      `<< /Type /Page /Parent PAGES_ID /MediaBox [0 0 ${pageW} ${pageH}] ` +
        `/Resources << /Font << /F1 ${fontId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`,
    )
    pageIds.push(pageId)
  })
  const pagesId = add(
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`,
  )
  for (const id of pageIds) objects[id - 1] = objects[id - 1].replace('PAGES_ID', `${pagesId} 0 R`)
  const catalogId = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`)

  let pdf = '%PDF-1.4\n'
  const offsets: number[] = []
  objects.forEach((body, idx) => {
    offsets.push(pdf.length)
    pdf += `${idx + 1} 0 obj\n${body}\nendobj\n`
  })
  const xrefAt = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const off of offsets) pdf += `${String(off).padStart(10, '0')} 00000 n \n`
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefAt}\n%%EOF`
  return new Blob([pdf], { type: 'application/pdf' })
}

export function buildProductionPdf(
  title: string,
  author: string,
  production: ProductionData,
): Blob {
  return buildTablePdf(
    `Breakdown Produksi - ${title}`,
    `Penulis: ${author} - dibuat di Ruang Naskah SINEVERSE, gratis tanpa watermark`,
    [
      {
        heading: 'Breakdown per Adegan',
        columns: [
          { label: 'Adegan', width: 3 },
          { label: 'Kategori', width: 1.4 },
          { label: 'Kebutuhan', width: 2.4 },
          { label: 'Catatan', width: 2.4 },
        ],
        rows: production.breakdown.map((b) => [b.scene, b.category, b.item, b.note]),
      },
      {
        heading: 'Jadwal Syuting',
        columns: [
          { label: 'Hari', width: 1 },
          { label: 'Tanggal', width: 1.2 },
          { label: 'Lokasi', width: 2.2 },
          { label: 'Adegan', width: 1 },
          { label: 'Jam Kumpul', width: 1 },
          { label: 'Catatan', width: 2 },
        ],
        rows: production.schedule.map((s) => [s.day, s.date, s.location, s.scenes, s.callTime, s.note]),
      },
      {
        heading: `Anggaran - Total ${rupiah(budgetTotal(production.budget))}`,
        columns: [
          { label: 'Item', width: 3 },
          { label: 'Jumlah', width: 1 },
          { label: 'Harga Satuan', width: 1.4 },
          { label: 'Subtotal', width: 1.4 },
          { label: 'Catatan', width: 2 },
        ],
        rows: production.budget.map((b) => [
          b.item,
          String(b.qty),
          rupiah(b.price),
          rupiah((Number(b.qty) || 0) * (Number(b.price) || 0)),
          b.note,
        ]),
      },
    ],
  )
}

export function buildCallSheetPdf(
  title: string,
  author: string,
  production: ProductionData,
): Blob {
  const cs = production.callSheet
  return buildTablePdf(
    `Call Sheet - ${title}`,
    `Penulis: ${author} - Ruang Naskah SINEVERSE`,
    [
      {
        heading: 'Hari Syuting',
        columns: [
          { label: 'Keterangan', width: 2 },
          { label: 'Isi', width: 5 },
        ],
        rows: [
          ['Tanggal', cs.date || '-'],
          ['Jam kumpul (call time)', cs.callTime || '-'],
          ['Lokasi', cs.location || '-'],
          ['Kontak penanggung jawab', cs.contact || '-'],
          ['Catatan', cs.notes || '-'],
        ],
      },
      {
        heading: 'Jadwal Adegan',
        columns: [
          { label: 'Hari', width: 1 },
          { label: 'Tanggal', width: 1.2 },
          { label: 'Lokasi', width: 2.2 },
          { label: 'Adegan', width: 1 },
          { label: 'Jam Kumpul', width: 1 },
          { label: 'Catatan', width: 2 },
        ],
        rows: production.schedule.map((s) => [s.day, s.date, s.location, s.scenes, s.callTime, s.note]),
      },
      {
        heading: 'Kebutuhan Adegan (Breakdown)',
        columns: [
          { label: 'Adegan', width: 3 },
          { label: 'Kategori', width: 1.4 },
          { label: 'Kebutuhan', width: 2.4 },
          { label: 'Catatan', width: 2.4 },
        ],
        rows: production.breakdown.map((b) => [b.scene, b.category, b.item, b.note]),
      },
    ],
    false,
  )
}

export function buildShotListPdf(
  title: string,
  author: string,
  shots: ShotItem[],
): Blob {
  const totalSec = shots.reduce((sum, s) => sum + (parseFloat(s.duration) || 0), 0)
  return buildTablePdf(
    `Shot List - ${title}`,
    `Penulis: ${author} - ${shots.length} shot, perkiraan total ${totalSec} detik - Ruang Naskah SINEVERSE`,
    [
      {
        heading: 'Daftar Shot per Adegan',
        columns: [
          { label: 'Adegan', width: 2.2 },
          { label: 'Shot', width: 0.8 },
          { label: 'Jenis Shot', width: 1.6 },
          { label: 'Sudut', width: 1.2 },
          { label: 'Gerakan', width: 1.2 },
          { label: 'Durasi (dtk)', width: 1 },
          { label: 'Catatan Visual', width: 2.6 },
        ],
        rows: shots.map((s) => [
          s.scene,
          s.number,
          s.type,
          s.angle,
          s.movement,
          s.duration,
          s.note,
        ]),
      },
    ],
  )
}
