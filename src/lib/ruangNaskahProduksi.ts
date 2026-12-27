// Ruang Naskah SINEVERSE — produksi & revisi (28 Des 2026):
// breakdown per adegan, jadwal syuting, anggaran, call sheet,
// shot list/storyboard teks, revisi berwarna. Semua data tinggal di
// baris screenplays (production/shots/revisions jsonb, migrasi 232),
// PDF dibuat langsung di browser (gratis, tanpa watermark).

import {
  baseCharacterName,
  pdfEscape,
  pdfSafeText,
  sceneNumbersByElementId,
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

export interface BudgetSummary {
  subtotal: number
  /** Cadangan tak terduga 10% dari subtotal (baris tersendiri). */
  contingency: number
  total: number
}

/** Ringkasan anggaran: subtotal + cadangan 10% + total akhir. */
export function budgetSummary(items: BudgetItem[]): BudgetSummary {
  const subtotal = budgetTotal(items)
  const contingency = Math.round(subtotal * 0.1)
  return { subtotal, contingency, total: subtotal + contingency }
}

const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

/**
 * Tanggal ISO (2027-01-05) -> format Indonesia (5 Januari 2027).
 * Format lain yang tidak dikenali dikembalikan apa adanya.
 */
export function formatTanggalIndonesia(value: string): string {
  const text = (value ?? '').trim()
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (iso) {
    const month = MONTHS_ID[Number(iso[2]) - 1]
    if (month) return `${Number(iso[3])} ${month} ${iso[1]}`
  }
  const slash = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (slash) {
    const month = MONTHS_ID[Number(slash[2]) - 1]
    if (month) return `${Number(slash[1])} ${month} ${slash[3]}`
  }
  return text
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
  // Nomor dari penomoran bersama: Kepala Adegan kosong bukan adegan
  // dan tidak mengonsumsi nomor (konsisten laporan/statistik).
  const sceneNumbers = sceneNumbersByElementId(elements)
  let current: SceneInfo | null = null
  for (const e of elements) {
    if (e.type === 'scene' && e.text.trim()) {
      const heading = e.text.trim().toUpperCase()
      const loc = heading
        .replace(/^(INT\.?\/EXT\.?|EXT\.?\/INT\.?|INT\.?|EXT\.?)\s*/i, '')
        .split(/\s+-\s+/)[0]
        .trim()
      current = {
        number: sceneNumbers.get(e.id) ?? scenes.length + 1,
        heading,
        location: loc,
        characters: [],
      }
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

/** Lebar perkiraan satu karakter Helvetica (fraksi ukuran font). */
function helveticaCharFactor(ch: string, bold: boolean): number {
  let f: number
  if (ch === ' ') f = 0.278
  else if ('ilj.,:;\'|!'.includes(ch)) f = 0.278
  else if ('ftr()[]-'.includes(ch)) f = 0.36
  else if (ch === 'W') f = 0.944
  else if (ch === 'M') f = 0.833
  else if (ch === 'w') f = 0.722
  else if (ch === 'm') f = 0.833
  else if (ch >= 'A' && ch <= 'Z') f = 0.68
  else if (ch >= '0' && ch <= '9') f = 0.556
  else f = 0.52
  return bold ? f * 1.04 : f
}

function textWidthPt(text: string, size: number, bold: boolean): number {
  let w = 0
  for (const ch of text) w += helveticaCharFactor(ch, bold) * size
  return w
}

/**
 * Bungkus teks sel ke lebar kolom (pt): kata yang lebih panjang dari
 * kolom dipotong per karakter supaya tidak pernah keluar kertas.
 * Teks disanitasi WinAnsi dulu (é utuh, emoji jadi "[emoji]") supaya
 * lebar penanda ikut terhitung.
 */
function wrapCell(text: string, widthPt: number, size = 10, bold = false): string[] {
  const clean = pdfSafeText(text ?? '').trim()
  if (!clean) return ['']
  const out: string[] = []
  let line = ''
  const fits = (t: string) => textWidthPt(t, size, bold) <= widthPt
  for (const word of clean.split(/\s+/)) {
    let rest = word
    // Kata raksasa: potong jadi potongan selebar kolom.
    while (!fits(rest)) {
      if (line) {
        out.push(line)
        line = ''
      }
      let cut = rest.length
      while (cut > 1 && !fits(rest.slice(0, cut))) cut -= 1
      out.push(rest.slice(0, cut))
      rest = rest.slice(cut)
    }
    if (!rest) continue
    if (line && !fits(`${line} ${rest}`)) {
      out.push(line)
      line = rest
    } else {
      line = line ? `${line} ${rest}` : rest
    }
  }
  if (line) out.push(line)
  return out.length ? out : ['']
}

export interface TablePdfSection {
  heading: string
  columns: { label: string; width: number }[]
  rows: string[][]
  /** Data URL gambar per baris (storyboard), sejajar dengan rows. */
  rowImages?: (string | undefined)[]
  /** Indeks kolom tempat gambar digambar. */
  imageColumn?: number
}

interface PdfImageData {
  width: number
  height: number
  colorSpace: string
  bitsPerComponent: number
  filter: string
  decodeParms: string
  data: Uint8Array
}

function base64Bytes(b64: string): Uint8Array | null {
  try {
    const bin = atob(b64.replace(/\s/g, ''))
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i)
    return bytes
  } catch {
    return null
  }
}

/** Dimensi + komponen JPEG dari marker SOF; data ditanam apa adanya. */
function parseJpeg(bytes: Uint8Array): PdfImageData | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null
  let pos = 2
  while (pos + 9 < bytes.length) {
    if (bytes[pos] !== 0xff) return null
    const marker = bytes[pos + 1]
    const len = (bytes[pos + 2] << 8) | bytes[pos + 3]
    if (marker >= 0xc0 && marker <= 0xc3) {
      const bits = bytes[pos + 4]
      const height = (bytes[pos + 5] << 8) | bytes[pos + 6]
      const width = (bytes[pos + 7] << 8) | bytes[pos + 8]
      const components = bytes[pos + 9]
      if (!width || !height || bits !== 8) return null
      const colorSpace =
        components === 1 ? '/DeviceGray' : components === 3 ? '/DeviceRGB' : null
      if (!colorSpace) return null
      return {
        width,
        height,
        colorSpace,
        bitsPerComponent: 8,
        filter: '/DCTDecode',
        decodeParms: '',
        data: bytes,
      }
    }
    if (marker === 0xda) break
    pos += 2 + len
  }
  return null
}

/**
 * PNG non-interlaced tanpa alpha ditanam lewat trik Predictor 15:
 * stream IDAT (zlib) dipakai apa adanya sebagai FlateDecode PDF.
 * PNG ber-alpha/interlaced tidak ditanam (pemanggil menulis
 * keterangan jujur "gambar storyboard tidak tercetak").
 */
function parsePng(bytes: Uint8Array): PdfImageData | null {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10]
  if (bytes.length < 8 || signature.some((b, i) => bytes[i] !== b)) return null
  let pos = 8
  let width = 0
  let height = 0
  let bitDepth = 0
  let colorType = -1
  let interlace = 0
  let palette: Uint8Array | null = null
  const idat: Uint8Array[] = []
  while (pos + 12 <= bytes.length) {
    const len =
      (bytes[pos] << 24) | (bytes[pos + 1] << 16) | (bytes[pos + 2] << 8) | bytes[pos + 3]
    const type = String.fromCharCode(bytes[pos + 4], bytes[pos + 5], bytes[pos + 6], bytes[pos + 7])
    const data = bytes.slice(pos + 8, pos + 8 + len)
    if (type === 'IHDR' && data.length >= 13) {
      width = (data[0] << 24) | (data[1] << 16) | (data[2] << 8) | data[3]
      height = (data[4] << 24) | (data[5] << 16) | (data[6] << 8) | data[7]
      bitDepth = data[8]
      colorType = data[9]
      interlace = data[12]
    } else if (type === 'PLTE') {
      palette = data
    } else if (type === 'IDAT') {
      idat.push(data)
    } else if (type === 'IEND') {
      break
    }
    pos += 12 + len
  }
  if (!width || !height || interlace !== 0 || idat.length === 0) return null
  if (bitDepth !== 8 && bitDepth !== 16) return null
  const colors = colorType === 0 || colorType === 3 ? 1 : colorType === 2 ? 3 : 0
  if (!colors) return null // 4/6 = ber-alpha, tidak ditanam
  let colorSpace: string
  if (colorType === 0) colorSpace = '/DeviceGray'
  else if (colorType === 2) colorSpace = '/DeviceRGB'
  else {
    if (!palette || palette.length < 3) return null
    const hex = [...palette].map((b) => b.toString(16).padStart(2, '0')).join('')
    colorSpace = `[/Indexed /DeviceRGB ${palette.length / 3 - 1} <${hex}>]`
  }
  const total = idat.reduce((s, c) => s + c.length, 0)
  const data = new Uint8Array(total)
  let offset = 0
  for (const chunk of idat) {
    data.set(chunk, offset)
    offset += chunk.length
  }
  return {
    width,
    height,
    colorSpace,
    bitsPerComponent: bitDepth,
    filter: '/FlateDecode',
    decodeParms:
      ` /DecodeParms << /Predictor 15 /Colors ${colors} ` +
      `/BitsPerComponent ${bitDepth} /Columns ${width} >>`,
    data,
  }
}

/** Data URL gambar -> data tanam PDF, atau null bila tidak bisa. */
function parseDataUrlImage(dataUrl: string | undefined): PdfImageData | null {
  if (!dataUrl) return null
  const m = dataUrl.match(/^data:image\/(jpeg|jpg|png);base64,([\s\S]+)$/i)
  if (!m) return null
  const bytes = base64Bytes(m[2])
  if (!bytes) return null
  return m[1].toLowerCase() === 'png' ? parsePng(bytes) : parseJpeg(bytes)
}

/**
 * PDF dokumen produksi (A4 landscape bila tabel lebar): judul dan
 * subjudul di-wrap, bagian-bagian tabel berkepala hijau SINEVERSE,
 * header kolom berulang di setiap halaman, baris raksasa dipecah
 * antarhalaman, gambar storyboard (JPEG/PNG sederhana) ditanam.
 * Helvetica bawaan PDF, tanpa dependensi, tanpa watermark.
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
  const lineH = 13

  interface Op {
    x: number
    y: number
    text: string
    size: number
    bold: boolean
    color: string
  }
  interface ImageOp {
    image: PdfImageData
    x: number
    y: number
    w: number
    h: number
  }
  const pages: { ops: Op[]; images: ImageOp[] }[] = []
  let ops: Op[] = []
  let imageOps: ImageOp[] = []
  let y = pageH - margin
  const newPage = () => {
    pages.push({ ops, images: imageOps })
    ops = []
    imageOps = []
    y = pageH - margin
  }
  const linesFit = () => Math.floor((y - margin) / lineH) + 1

  for (const line of wrapCell(title, usable, 18, true)) {
    if (linesFit() < 1) newPage()
    ops.push({ x: margin, y, text: line, size: 18, bold: true, color: '0.09 0.14 0.22' })
    y -= 20
  }
  if (subtitle) {
    for (const line of wrapCell(subtitle, usable, 10)) {
      if (linesFit() < 1) newPage()
      ops.push({ x: margin, y, text: line, size: 10, bold: false, color: '0.35 0.42 0.50' })
      y -= 14
    }
    y -= 10
  }

  for (const section of sections) {
    const totalW = section.columns.reduce((s, c) => s + c.width, 0) || 1
    const colX: number[] = []
    const colW: number[] = []
    let cx = margin
    for (const c of section.columns) {
      colX.push(cx)
      const w = (c.width / totalW) * usable
      colW.push(w)
      cx += w
    }
    const headingLines = wrapCell(section.heading, usable, 13, true)
    // Kepala bagian + header kolom + minimal satu baris isi harus
    // muat; kalau tidak, bagian mulai di halaman baru.
    if (y - (headingLines.length * 16 + 18 + lineH) < margin) newPage()
    for (const line of headingLines) {
      ops.push({ x: margin, y, text: line, size: 13, bold: true, color: '0.09 0.53 0.37' })
      y -= 16
    }
    y -= 2

    const drawHeader = () => {
      const wrapped = section.columns.map((c, i) => wrapCell(c.label, colW[i] - 8, 10, true))
      const h = Math.max(...wrapped.map((w) => w.length), 1)
      wrapped.forEach((lines, i) => {
        lines.forEach((line, li) => {
          if (line) {
            ops.push({
              x: colX[i] + 4,
              y: y - li * lineH,
              text: line,
              size: 10,
              bold: true,
              color: '0.09 0.14 0.22',
            })
          }
        })
      })
      y -= h * lineH + 4
    }
    drawHeader()

    const drawRow = (cells: string[], image: PdfImageData | null) => {
      const wrapped = cells.map((cell, i) => wrapCell(cell ?? '', colW[i] - 8))
      const textLines = Math.max(...wrapped.map((w) => w.length), 1)
      const imageCol = section.imageColumn ?? -1
      let imageW = 0
      let imageH = 0
      if (image && imageCol >= 0) {
        const boxW = colW[imageCol] - 8
        const scale = Math.min(boxW / image.width, 64 / image.height)
        imageW = Math.max(8, image.width * scale)
        imageH = Math.max(8, image.height * scale)
      }
      // Baris bergambar yang tidak muat utuh di sisa halaman pindah
      // halaman (gambar tidak dipecah), header diulang.
      if (imageH > 0 && y - imageH < margin && y < pageH - margin) {
        newPage()
        drawHeader()
      }
      let offset = 0
      let firstSlice = true
      while (offset < textLines || firstSlice) {
        if (linesFit() < 1) {
          newPage()
          drawHeader()
          continue
        }
        const take = Math.min(textLines - offset, Math.max(1, linesFit()))
        if (firstSlice && image && imageCol >= 0) {
          imageOps.push({ image, x: colX[imageCol] + 4, y: y - imageH + 10, w: imageW, h: imageH })
        }
        wrapped.forEach((lines, i) => {
          if (i === imageCol && image) return
          lines.slice(offset, offset + take).forEach((line, li) => {
            if (line) {
              ops.push({
                x: colX[i] + 4,
                y: y - li * lineH,
                text: line,
                size: 10,
                bold: false,
                color: '0.13 0.18 0.25',
              })
            }
          })
        })
        const sliceH = Math.max(take * lineH, firstSlice ? imageH + 2 : 0)
        y -= sliceH
        offset += take
        firstSlice = false
        if (offset < textLines) {
          newPage()
          drawHeader()
        }
      }
      y -= 4
    }

    if (section.rows.length === 0) {
      const cells = section.columns.map((_, i) => (i === 0 ? '(belum diisi)' : ''))
      drawRow(cells, null)
    }
    section.rows.forEach((row, rowIdx) => {
      const image = parseDataUrlImage(section.rowImages?.[rowIdx])
      drawRow(row, image)
    })
    y -= 14
  }
  pages.push({ ops, images: imageOps })

  // Rakit PDF sebagai byte (gambar biner tidak boleh lewat string).
  const enc = new TextEncoder()
  const objects: (string | Uint8Array)[][] = []
  const add = (body: (string | Uint8Array)[]) => {
    objects.push(body)
    return objects.length
  }
  const fontId = add([
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  ])
  const fontBoldId = add([
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  ])
  const imageIds = new Map<PdfImageData, number>()
  for (const page of pages) {
    for (const op of page.images) {
      if (imageIds.has(op.image)) continue
      const img = op.image
      const id = add([
        `<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} ` +
          `/ColorSpace ${img.colorSpace} /BitsPerComponent ${img.bitsPerComponent} ` +
          `/Filter ${img.filter}${img.decodeParms} /Length ${img.data.length} >>\nstream\n`,
        img.data,
        '\nendstream',
      ])
      imageIds.set(img, id)
    }
  }
  const pageIds: number[] = []
  pages.forEach((page, p) => {
    const lines: string[] = []
    const footer = `SINEVERSE - Ruang Naskah - halaman ${p + 1} dari ${pages.length}`
    lines.push(`BT /F1 8 Tf 0.55 0.60 0.66 rg ${margin} 26 Td (${pdfEscape(footer)}) Tj ET`)
    for (const op of page.ops) {
      lines.push(
        `BT /${op.bold ? 'F2' : 'F1'} ${op.size} Tf ${op.color} rg ` +
          `${op.x.toFixed(1)} ${op.y.toFixed(1)} Td (${pdfEscape(op.text)}) Tj ET`,
      )
    }
    page.images.forEach((op, idx) => {
      lines.push(
        `q ${op.w.toFixed(1)} 0 0 ${op.h.toFixed(1)} ${op.x.toFixed(1)} ${op.y.toFixed(1)} cm ` +
          `/Im${idx} Do Q`,
      )
    })
    const stream = lines.join('\n')
    const contentId = add([`<< /Length ${enc.encode(stream).length} >>\nstream\n${stream}\nendstream`])
    const xobjects = page.images
      .map((op, idx) => `/Im${idx} ${imageIds.get(op.image)} 0 R`)
      .join(' ')
    const pageId = add([
      `<< /Type /Page /Parent PAGES_ID /MediaBox [0 0 ${pageW} ${pageH}] ` +
        `/Resources << /Font << /F1 ${fontId} 0 R /F2 ${fontBoldId} 0 R >>` +
        (xobjects ? ` /XObject << ${xobjects} >>` : '') +
        ` >> /Contents ${contentId} 0 R >>`,
    ])
    pageIds.push(pageId)
  })
  const pagesId = add([
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`,
  ])
  for (const id of pageIds) {
    objects[id - 1] = objects[id - 1].map((part) =>
      typeof part === 'string' ? part.replace('PAGES_ID', `${pagesId} 0 R`) : part,
    )
  }
  const catalogId = add([`<< /Type /Catalog /Pages ${pagesId} 0 R >>`])

  const parts: Uint8Array[] = []
  let length = 0
  const push = (part: string | Uint8Array) => {
    const bytes = typeof part === 'string' ? enc.encode(part) : part
    parts.push(bytes)
    length += bytes.length
  }
  push('%PDF-1.4\n')
  const offsets: number[] = []
  objects.forEach((body, idx) => {
    offsets.push(length)
    push(`${idx + 1} 0 obj\n`)
    body.forEach(push)
    push('\nendobj\n')
  })
  const xrefAt = length
  let tail = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const off of offsets) tail += `${String(off).padStart(10, '0')} 00000 n \n`
  tail += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefAt}\n%%EOF`
  push(tail)
  return new Blob(parts as BlobPart[], { type: 'application/pdf' })
}

export function buildProductionPdf(
  title: string,
  author: string,
  production: ProductionData,
): Blob {
  const budget = budgetSummary(production.budget)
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
        rows: production.schedule.map((s) => [
          s.day,
          formatTanggalIndonesia(s.date),
          s.location,
          s.scenes,
          s.callTime,
          s.note,
        ]),
      },
      {
        heading: `Anggaran - Total akhir ${rupiah(budget.total)} (termasuk cadangan 10%)`,
        columns: [
          { label: 'Item', width: 3 },
          { label: 'Jumlah', width: 1 },
          { label: 'Harga Satuan', width: 1.4 },
          { label: 'Subtotal', width: 1.4 },
          { label: 'Catatan', width: 2 },
        ],
        rows: [
          ...production.budget.map((b) => [
            b.item,
            String(b.qty),
            rupiah(b.price),
            rupiah((Number(b.qty) || 0) * (Number(b.price) || 0)),
            b.note,
          ]),
          ['Subtotal', '', '', rupiah(budget.subtotal), ''],
          ['Cadangan 10%', '', '', rupiah(budget.contingency), 'Untuk kebutuhan tak terduga'],
          ['Total akhir', '', '', rupiah(budget.total), 'Subtotal + cadangan 10%'],
        ],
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
          ['Tanggal', formatTanggalIndonesia(cs.date) || '-'],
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
        rows: production.schedule.map((s) => [
          s.day,
          formatTanggalIndonesia(s.date),
          s.location,
          s.scenes,
          s.callTime,
          s.note,
        ]),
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
  const hasImages = shots.some((s) => s.image)
  const columns = [
    { label: 'Adegan', width: 2.2 },
    { label: 'Shot', width: 0.8 },
    { label: 'Jenis Shot', width: 1.6 },
    { label: 'Sudut', width: 1.2 },
    { label: 'Gerakan', width: 1.2 },
    { label: 'Durasi (dtk)', width: 1 },
    { label: 'Catatan Visual', width: 2.6 },
    ...(hasImages ? [{ label: 'Storyboard', width: 1.8 }] : []),
  ]
  return buildTablePdf(
    `Shot List - ${title}`,
    `Penulis: ${author} - ${shots.length} shot, perkiraan total ${totalSec} detik - Ruang Naskah SINEVERSE`,
    [
      {
        heading: 'Daftar Shot per Adegan',
        columns,
        rows: shots.map((s) => {
          const row = [s.scene, s.number, s.type, s.angle, s.movement, s.duration, s.note]
          if (hasImages) {
            // Gambar yang tidak bisa ditanam (mis. WebP/PNG ber-alpha)
            // diberi keterangan jujur, bukan diam-diam hilang.
            row.push(
              !s.image
                ? '-'
                : parseDataUrlImage(s.image)
                  ? ''
                  : 'gambar storyboard tidak tercetak',
            )
          }
          return row
        }),
        rowImages: hasImages ? shots.map((s) => s.image) : undefined,
        imageColumn: hasImages ? columns.length - 1 : undefined,
      },
    ],
  )
}
