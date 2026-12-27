// Ruang Naskah SINEVERSE (27 Des 2026) — logika naskah film:
// elemen format standar, template, Fountain, PDF, Word (.docx),
// pemeriksa format, statistik. Tanpa dependensi baru: PDF dan DOCX
// dibuat langsung di browser supaya gratis tanpa watermark.

export type ElementType =
  | 'scene'
  | 'action'
  | 'character'
  | 'dialogue'
  | 'parenthetical'
  | 'transition'

export interface ScriptElement {
  id: string
  type: ElementType
  text: string
  act: 1 | 2 | 3
}

export interface SceneCard {
  id: string
  act: 1 | 2 | 3
  title: string
  summary: string
}

export interface Screenplay {
  id: string
  owner_id: string
  title: string
  author_name: string | null
  template: string
  mode: 'muda' | 'cilik'
  elements: ScriptElement[]
  cards: SceneCard[]
  notes: string
  shared_with_mentor: boolean
  assignment_id: string | null
  final_project_id: string | null
  created_at: string
  updated_at: string
}

export interface ScreenplayVersion {
  id: string
  screenplay_id: string
  owner_id: string
  label: string
  snapshot: { title: string; elements: ScriptElement[]; cards: SceneCard[]; notes: string }
  created_at: string
}

export interface ScreenplayComment {
  id: string
  screenplay_id: string
  author_id: string
  element_id: string | null
  quote: string | null
  body: string
  resolved: boolean
  created_at: string
}

export const ELEMENT_LABELS: Record<ElementType, string> = {
  scene: 'Kepala Adegan',
  action: 'Aksi',
  character: 'Tokoh',
  dialogue: 'Dialog',
  parenthetical: 'Keterangan',
  transition: 'Transisi',
}

export const CILIK_TYPES: ElementType[] = ['scene', 'action', 'character', 'dialogue']
export const MUDA_TYPES: ElementType[] = [
  'scene',
  'action',
  'character',
  'dialogue',
  'parenthetical',
  'transition',
]

let counter = 0
export function uid(): string {
  counter += 1
  return `e${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 7)}`
}

export function el(type: ElementType, text: string, act: 1 | 2 | 3 = 1): ScriptElement {
  return { id: uid(), type, text, act }
}

export function card(act: 1 | 2 | 3, title: string, summary: string): SceneCard {
  return { id: uid(), act, title, summary }
}

export interface TemplateDef {
  key: string
  label: string
  desc: string
  title: string
  elements: () => ScriptElement[]
  cards: () => SceneCard[]
}

export const TEMPLATES: TemplateDef[] = [
  {
    key: 'film-pendek',
    label: 'Film Pendek 5 Menit',
    desc: 'Struktur 3 babak untuk film ±5 halaman.',
    title: 'Film Pendek Pertamaku',
    elements: () => [
      el('scene', 'INT. KAMAR TOKOH - SIANG', 1),
      el('action', 'Tokoh utama menatap benda penting di tangannya. Hari ini ia harus memutuskan sesuatu.', 1),
      el('character', 'TOKOH', 1),
      el('dialogue', 'Kalau bukan hari ini, kapan lagi?', 1),
      el('scene', 'EXT. JALAN DEPAN RUMAH - SORE', 2),
      el('action', 'Tokoh berangkat. Di tengah jalan, rintangan pertama muncul.', 2),
      el('scene', 'INT. KAMAR TOKOH - MALAM', 3),
      el('action', 'Tokoh pulang membawa keputusan baru. Benda penting itu kini punya arti berbeda.', 3),
      el('transition', 'TAMAT', 3),
    ],
    cards: () => [
      card(1, 'Pembuka', 'Tokoh, keinginan, dan masalah pertama dikenalkan.'),
      card(2, 'Rintangan', 'Tokoh mencoba, gagal, lalu mencoba cara lain.'),
      card(3, 'Penutup', 'Tokoh berubah dan cerita selesai.'),
    ],
  },
  {
    key: 'tugas-kursus',
    label: 'Tugas Kursus',
    desc: 'Untuk tugas Penulisan Skenario, siap dikirim ke Penugasan.',
    title: 'Tugas Penulisan Skenario',
    elements: () => [
      el('scene', 'INT. RUANG KELAS - SIANG', 1),
      el('action', 'Dua siswa berdebat pelan tentang ide film mereka.', 1),
      el('character', 'SISWA SATU', 1),
      el('dialogue', 'Ceritanya harus jujur. Itu saja kuncinya.', 1),
      el('character', 'SISWA DUA', 1),
      el('parenthetical', '(tersenyum)', 1),
      el('dialogue', 'Setuju. Kita mulai dari adegan pertama.', 1),
    ],
    cards: () => [card(1, 'Adegan tugas', 'Tulis tujuan adegan ini sebelum menulis dialognya.')],
  },
  {
    key: 'proyek-akhir',
    label: 'Proyek Akhir',
    desc: 'Naskah film kelulusan, bisa dikaitkan ke Proyek Akhir.',
    title: 'Naskah Proyek Akhir',
    elements: () => [
      el('scene', 'EXT. HALAMAN SEKOLAH - PAGI', 1),
      el('action', 'Suasana pagi. Tokoh utama datang membawa tas dan tekad.', 1),
      el('character', 'TOKOH', 1),
      el('dialogue', 'Ini film pertamaku. Harus selesai.', 1),
      el('transition', 'CUT TO:', 1),
    ],
    cards: () => [
      card(1, 'Awal', 'Dunia tokoh dan tujuan film.'),
      card(2, 'Tengah', 'Konflik terbesar dan pilihan sulit.'),
      card(3, 'Akhir', 'Penyelesaian dan perubahan tokoh.'),
    ],
  },
  {
    key: 'cilik',
    label: 'Sineas Cilik Sederhana',
    desc: '4 elemen saja: adegan, aksi, tokoh, dialog. Benda Wajib: SENDOK.',
    title: 'Film Sendokku',
    elements: () => [
      el('scene', 'INT. DAPUR RUMAH - SIANG', 1),
      el('action', 'Sebuah SENDOK berkilau di atas meja. Tokoh menatapnya penasaran.', 1),
      el('character', 'AKU', 1),
      el('dialogue', 'Sendok ini akan jadi bintang filmku!', 1),
    ],
    cards: () => [
      card(1, 'Awal', 'Sendok ditemukan.'),
      card(2, 'Tengah', 'Sendok dipakai berpetualang di rumah.'),
      card(3, 'Akhir', 'Sendok kembali, tokoh senang.'),
    ],
  },
  {
    key: 'kosong',
    label: 'Mulai Kosong',
    desc: 'Satu kepala adegan, sisanya bebas.',
    title: 'Naskah Baru',
    elements: () => [el('scene', 'INT. TEMPAT - SIANG', 1), el('action', '', 1)],
    cards: () => [],
  },
]

/** Elemen berikutnya yang wajar setelah Enter (pola software naskah). */
export function nextType(current: ElementType, mode: 'muda' | 'cilik'): ElementType {
  const map: Record<ElementType, ElementType> = {
    scene: 'action',
    action: 'character',
    character: 'dialogue',
    dialogue: 'character',
    parenthetical: 'dialogue',
    transition: 'scene',
  }
  const next = map[current]
  if (mode === 'cilik' && !CILIK_TYPES.includes(next)) return 'action'
  return next
}

export function charactersOf(elements: ScriptElement[]): { name: string; dialogues: number }[] {
  const counts = new Map<string, number>()
  elements.forEach((e, i) => {
    if (e.type !== 'character') return
    const name = e.text.trim().toUpperCase()
    if (!name) return
    const next = elements[i + 1]
    const add = next && (next.type === 'dialogue' || next.type === 'parenthetical') ? 1 : 0
    counts.set(name, (counts.get(name) ?? 0) + add)
  })
  return [...counts.entries()]
    .map(([name, dialogues]) => ({ name, dialogues }))
    .sort((a, b) => b.dialogues - a.dialogues || a.name.localeCompare(b.name))
}

export function locationsOf(elements: ScriptElement[]): string[] {
  const set = new Set<string>()
  for (const e of elements) {
    if (e.type !== 'scene') continue
    const m = e.text.toUpperCase().match(/^(?:INT\.|EXT\.|INT\/EXT\.|I\/E\.)\s*(.+?)(?:\s+-\s+.*)?$/)
    if (m && m[1].trim()) set.add(m[1].trim())
  }
  return [...set].sort()
}

/** Perkiraan halaman: baris terbungkus per elemen, 55 baris/halaman. */
export function scriptStats(elements: ScriptElement[]): {
  pages: number
  minutes: number
  words: number
  scenes: number
} {
  const width: Record<ElementType, number> = {
    scene: 60,
    action: 60,
    character: 33,
    dialogue: 33,
    parenthetical: 25,
    transition: 60,
  }
  let lines = 0
  let words = 0
  let scenes = 0
  for (const e of elements) {
    const text = e.text.trim()
    words += text ? text.split(/\s+/).length : 0
    if (e.type === 'scene') scenes += 1
    const wrapped = Math.max(1, Math.ceil(Math.max(text.length, 1) / width[e.type]))
    lines += wrapped + 1
  }
  const pages = Math.max(elements.length ? 1 : 0, Math.ceil(lines / 55))
  return { pages, minutes: pages, words, scenes }
}

export interface FormatIssue {
  elementId: string
  message: string
}

/** Pemeriksa format: menjelaskan, tidak mengubah kata siswa. */
export function checkFormat(elements: ScriptElement[]): FormatIssue[] {
  const issues: FormatIssue[] = []
  elements.forEach((e, i) => {
    const text = e.text.trim()
    if (!text) {
      issues.push({ elementId: e.id, message: `Baris ${ELEMENT_LABELS[e.type]} masih kosong.` })
      return
    }
    if (e.type === 'scene') {
      if (!/^(INT\.|EXT\.|INT\/EXT\.|I\/E\.)\s/i.test(text)) {
        issues.push({
          elementId: e.id,
          message: 'Kepala Adegan biasanya diawali INT. (di dalam) atau EXT. (di luar).',
        })
      }
      if (!/-\s*(PAGI|SIANG|SORE|MALAM|SUBUH|TENGAH MALAM)\s*$/i.test(text)) {
        issues.push({
          elementId: e.id,
          message: 'Kepala Adegan biasanya ditutup waktu, misalnya "- SIANG" atau "- MALAM".',
        })
      }
    }
    if (e.type === 'character') {
      const next = elements[i + 1]
      if (!next || (next.type !== 'dialogue' && next.type !== 'parenthetical')) {
        issues.push({
          elementId: e.id,
          message: `Tokoh "${text}" belum diikuti Dialog. Tambahkan baris Dialog setelahnya.`,
        })
      }
    }
    if (e.type === 'dialogue') {
      const prev = elements[i - 1]
      if (!prev || (prev.type !== 'character' && prev.type !== 'parenthetical')) {
        issues.push({
          elementId: e.id,
          message: 'Dialog ini belum jelas siapa yang berbicara. Tambahkan baris Tokoh sebelumnya.',
        })
      }
    }
    if (e.type === 'parenthetical' && !/^\(.*\)$/.test(text)) {
      issues.push({
        elementId: e.id,
        message: 'Keterangan biasanya ditulis dalam tanda kurung, misalnya (pelan).',
      })
    }
    if (e.type === 'action' && text.length > 600) {
      issues.push({
        elementId: e.id,
        message: 'Aksi ini sangat panjang. Pecah jadi beberapa paragraf supaya mudah dibaca.',
      })
    }
  })
  if (!elements.some((e) => e.type === 'scene')) {
    issues.push({ elementId: elements[0]?.id ?? '', message: 'Naskah belum punya Kepala Adegan.' })
  }
  return issues
}

// ---------------------------------------------------------------- Fountain
export function toFountain(title: string, author: string, elements: ScriptElement[]): string {
  const head = [`Title: ${title}`, author ? `Author: ${author}` : '', ''].filter(Boolean).join('\n')
  const body = elements
    .map((e) => {
      const t = e.text.trim()
      if (!t) return ''
      switch (e.type) {
        case 'scene':
          return `\n${t.toUpperCase()}\n`
        case 'character':
          return `\n${t.toUpperCase()}`
        case 'dialogue':
        case 'parenthetical':
          return t
        case 'transition':
          return `\n> ${t.toUpperCase()}\n`
        default:
          return `\n${t}\n`
      }
    })
    .join('\n')
  return `${head}\n${body}\n`
}

export function parseFountain(raw: string): { title: string | null; elements: ScriptElement[] } {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n')
  let title: string | null = null
  const elements: ScriptElement[] = []
  let act: 1 | 2 | 3 = 1
  let i = 0
  // Blok judul Fountain di awal.
  while (i < lines.length && /^[A-Za-z ]+:\s/.test(lines[i]) && !/^(INT|EXT)/i.test(lines[i])) {
    const m = lines[i].match(/^Title:\s*(.+)$/i)
    if (m) title = m[1].trim()
    i += 1
  }
  let prevType: ElementType | null = null
  for (; i < lines.length; i += 1) {
    const line = lines[i].trim()
    if (!line) continue
    if (/^#/.test(line)) continue
    if (/^(INT\.|EXT\.|INT\/EXT\.|I\/E\.)\s/i.test(line) || /^\.[A-Z]/.test(line)) {
      elements.push(el('scene', line.replace(/^\./, '').toUpperCase(), act))
      prevType = 'scene'
      continue
    }
    if (/^>\s*/.test(line) || /^(CUT TO:|FADE OUT\.?|TAMAT|SELESAI)$/i.test(line)) {
      elements.push(el('transition', line.replace(/^>\s*/, '').toUpperCase(), act))
      prevType = 'transition'
      continue
    }
    if (/^\(.*\)$/.test(line) && (prevType === 'character' || prevType === 'dialogue')) {
      elements.push(el('parenthetical', line, act))
      prevType = 'parenthetical'
      continue
    }
    const isUpper = line === line.toUpperCase() && /[A-Z]/.test(line) && line.length <= 40
    const next = (lines[i + 1] ?? '').trim()
    if (isUpper && next && prevType !== 'character') {
      elements.push(el('character', line, act))
      prevType = 'character'
      continue
    }
    if (prevType === 'character' || prevType === 'parenthetical' || prevType === 'dialogue') {
      // Baris dialog lanjutan digabung ke dialog sebelumnya bila ada.
      const last = elements[elements.length - 1]
      if (last && last.type === 'dialogue' && prevType === 'dialogue') {
        last.text = `${last.text} ${line}`
      } else {
        elements.push(el('dialogue', line, act))
      }
      prevType = 'dialogue'
      continue
    }
    elements.push(el('action', line, act))
    prevType = 'action'
  }
  if (elements.length === 0) elements.push(el('scene', 'INT. TEMPAT - SIANG', 1), el('action', '', 1))
  return { title, elements }
}

// ------------------------------------------------------------------- unduh
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

export function safeFilename(title: string): string {
  const base = title
    .trim()
    .replace(/[^\p{L}\p{N} _-]+/gu, '')
    .replace(/\s+/g, '-')
    .slice(0, 60)
  return base || 'naskah-sineverse'
}

// --------------------------------------------------------------------- PDF
function wrapText(text: string, width: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length === 0) return ['']
  const out: string[] = []
  let line = ''
  for (const w of words) {
    if (line && line.length + 1 + w.length > width) {
      out.push(line)
      line = w
    } else {
      line = line ? `${line} ${w}` : w
    }
    while (line.length > width) {
      out.push(line.slice(0, width))
      line = line.slice(width)
    }
  }
  if (line) out.push(line)
  return out
}

function pdfEscape(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
}

export type PaperSize = 'A4' | 'Letter'

/** PDF naskah standar: Courier 12, margin kiri 1,5 inci, halaman judul. */
export function buildScriptPdf(
  title: string,
  author: string,
  elements: ScriptElement[],
  paper: PaperSize,
): Blob {
  const pageW = paper === 'A4' ? 595 : 612
  const pageH = paper === 'A4' ? 842 : 792
  const left = 108 // 1,5 inci
  const top = pageH - 72
  const bottom = 72
  const lineH = 14
  type Line = { x: number; text: string; bold?: boolean }
  const pages: Line[][] = []

  // Halaman judul
  const titleLines: Line[] = []
  const center = (text: string, yFromTop: number, bold = false) => {
    titleLines.push({ x: Math.max(72, (pageW - text.length * 7.2) / 2), text, bold })
    titleLines[titleLines.length - 1] = { ...titleLines[titleLines.length - 1] }
    ;(titleLines[titleLines.length - 1] as Line & { y?: number }).y = top - yFromTop
  }
  wrapText(title.toUpperCase(), 45).forEach((t, idx) => center(t, 220 + idx * lineH, true))
  center('ditulis oleh', 300)
  center(author || 'Siswa SINEVERSE', 330)
  center('SINEVERSE', 430)
  center(new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }), 458)
  pages.push(titleLines)

  let current: Line[] = []
  let y = top
  const pushLine = (x: number, text: string, bold = false) => {
    if (y < bottom) {
      pages.push(current)
      current = []
      y = top
    }
    const line: Line & { y?: number } = { x, text, bold }
    line.y = y
    current.push(line)
    y -= lineH
  }
  const blank = () => {
    y -= lineH
    if (y < bottom) {
      pages.push(current)
      current = []
      y = top
    }
  }

  for (const e of elements) {
    const text = e.text.trim()
    if (!text) continue
    if (e.type === 'scene') {
      blank()
      wrapText(text.toUpperCase(), 60).forEach((t) => pushLine(left, t, true))
    } else if (e.type === 'action') {
      blank()
      wrapText(text, 60).forEach((t) => pushLine(left, t))
    } else if (e.type === 'character') {
      blank()
      pushLine(left + 158, text.toUpperCase())
    } else if (e.type === 'dialogue') {
      wrapText(text, 33).forEach((t) => pushLine(left + 72, t))
    } else if (e.type === 'parenthetical') {
      wrapText(text, 25).forEach((t) => pushLine(left + 115, t))
    } else if (e.type === 'transition') {
      blank()
      const t = text.toUpperCase()
      pushLine(Math.max(left, pageW - 72 - t.length * 7.2), t)
    }
  }
  if (current.length || pages.length === 1) pages.push(current)

  const objects: string[] = []
  const add = (body: string) => {
    objects.push(body)
    return objects.length // nomor objek (1-based)
  }
  const fontId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>')
  const fontBoldId = add(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>',
  )
  const pageIds: number[] = []
  for (let p = 0; p < pages.length; p += 1) {
    const ops: string[] = []
    if (p > 0) {
      // Nomor halaman kanan atas, mulai halaman naskah pertama = 1.
      ops.push(`BT /F1 12 Tf ${pageW - 96} ${pageH - 48} Td (${p}.) Tj ET`)
    }
    for (const line of pages[p] as (Line & { y?: number })[]) {
      ops.push(
        `BT /${line.bold ? 'F2' : 'F1'} 12 Tf ${line.x.toFixed(1)} ${(line.y ?? top).toFixed(1)} Td (${pdfEscape(line.text)}) Tj ET`,
      )
    }
    const stream = ops.join('\n')
    const contentId = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`)
    const pageId = add(
      `<< /Type /Page /Parent PAGES_ID /MediaBox [0 0 ${pageW} ${pageH}] ` +
        `/Resources << /Font << /F1 ${fontId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`,
    )
    pageIds.push(pageId)
  }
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

// -------------------------------------------------------------------- DOCX
const CRC_TABLE = (() => {
  const table = new Int32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c
  }
  return table
})()

function crc32(data: Uint8Array): number {
  let crc = -1
  for (let i = 0; i < data.length; i += 1) {
    crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ data[i]) & 0xff]
  }
  return (crc ^ -1) >>> 0
}

/** ZIP tanpa kompresi (stored) — cukup untuk .docx yang sah. */
function zipStored(files: { name: string; data: Uint8Array }[]): Blob {
  const enc = new TextEncoder()
  const chunks: Uint8Array[] = []
  const central: Uint8Array[] = []
  let offset = 0
  for (const f of files) {
    const nameBytes = enc.encode(f.name)
    const crc = crc32(f.data)
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true)
    local.setUint16(4, 20, true)
    local.setUint16(8, 0, true)
    local.setUint32(14, crc, true)
    local.setUint32(18, f.data.length, true)
    local.setUint32(22, f.data.length, true)
    local.setUint16(26, nameBytes.length, true)
    chunks.push(new Uint8Array(local.buffer), nameBytes, f.data)

    const cen = new DataView(new ArrayBuffer(46))
    cen.setUint32(0, 0x02014b50, true)
    cen.setUint16(4, 20, true)
    cen.setUint16(6, 20, true)
    cen.setUint32(16, crc, true)
    cen.setUint32(20, f.data.length, true)
    cen.setUint32(24, f.data.length, true)
    cen.setUint16(28, nameBytes.length, true)
    cen.setUint32(42, offset, true)
    central.push(new Uint8Array(cen.buffer), nameBytes)
    offset += 30 + nameBytes.length + f.data.length
  }
  const centralSize = central.reduce((s, c) => s + c.length, 0)
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)
  end.setUint16(8, files.length, true)
  end.setUint16(10, files.length, true)
  end.setUint32(12, centralSize, true)
  end.setUint32(16, offset, true)
  return new Blob([...chunks, ...central, new Uint8Array(end.buffer)] as BlobPart[], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  })
}

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Word (.docx): Courier New 12, indentasi elemen seperti naskah standar. */
export function buildScriptDocx(
  title: string,
  author: string,
  elements: ScriptElement[],
  paper: PaperSize,
): Blob {
  const para = (text: string, indentTwips: number, opts: { bold?: boolean; center?: boolean; right?: boolean; spaceBefore?: number } = {}) => {
    const jc = opts.center ? '<w:jc w:val="center"/>' : opts.right ? '<w:jc w:val="right"/>' : ''
    const ind = indentTwips ? `<w:ind w:left="${indentTwips}"/>` : ''
    const spacing = `<w:spacing w:before="${opts.spaceBefore ?? 0}" w:after="0" w:line="240" w:lineRule="auto"/>`
    const bold = opts.bold ? '<w:b/>' : ''
    return (
      `<w:p><w:pPr>${spacing}${ind}${jc}</w:pPr>` +
      `<w:r><w:rPr><w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/>${bold}<w:sz w:val="24"/></w:rPr>` +
      `<w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r></w:p>`
    )
  }
  const body: string[] = []
  body.push(para('', 0, { spaceBefore: 4320 }))
  body.push(para(title.toUpperCase(), 0, { bold: true, center: true }))
  body.push(para('ditulis oleh', 0, { center: true, spaceBefore: 480 }))
  body.push(para(author || 'Siswa SINEVERSE', 0, { center: true }))
  body.push(para('SINEVERSE', 0, { center: true, spaceBefore: 1440 }))
  body.push(
    para(
      new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
      0,
      { center: true },
    ),
  )
  body.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>')
  for (const e of elements) {
    const t = e.text.trim()
    if (!t) continue
    if (e.type === 'scene') body.push(para(t.toUpperCase(), 0, { bold: true, spaceBefore: 240 }))
    else if (e.type === 'action') body.push(para(t, 0, { spaceBefore: 240 }))
    else if (e.type === 'character') body.push(para(t.toUpperCase(), 3168, { spaceBefore: 240 }))
    else if (e.type === 'dialogue') body.push(para(t, 1440))
    else if (e.type === 'parenthetical') body.push(para(t, 2304))
    else body.push(para(t.toUpperCase(), 0, { right: true, spaceBefore: 240 }))
  }
  const pageW = paper === 'A4' ? 11906 : 12240
  const pageH = paper === 'A4' ? 16838 : 15840
  const documentXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>` +
    body.join('') +
    `<w:sectPr><w:pgSz w:w="${pageW}" w:h="${pageH}"/>` +
    `<w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="2160"/></w:sectPr>` +
    `</w:body></w:document>`
  const contentTypes =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
    `</Types>`
  const rels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>` +
    `</Relationships>`
  const enc = new TextEncoder()
  return zipStored([
    { name: '[Content_Types].xml', data: enc.encode(contentTypes) },
    { name: '_rels/.rels', data: enc.encode(rels) },
    { name: 'word/document.xml', data: enc.encode(documentXml) },
  ])
}

/** Baca teks dari .docx (zip) untuk impor — tanpa pustaka. */
export async function readDocxText(file: File): Promise<string> {
  const buf = new Uint8Array(await file.arrayBuffer())
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  // Cari End of Central Directory.
  let eocd = -1
  for (let i = buf.length - 22; i >= 0; i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new Error('File Word tidak terbaca. Coba ekspor ulang sebagai .docx.')
  const count = view.getUint16(eocd + 10, true)
  let pos = view.getUint32(eocd + 16, true)
  for (let n = 0; n < count; n += 1) {
    if (view.getUint32(pos, true) !== 0x02014b50) break
    const method = view.getUint16(pos + 10, true)
    const compSize = view.getUint32(pos + 20, true)
    const nameLen = view.getUint16(pos + 28, true)
    const extraLen = view.getUint16(pos + 30, true)
    const commentLen = view.getUint16(pos + 32, true)
    const localAt = view.getUint32(pos + 42, true)
    const name = new TextDecoder().decode(buf.slice(pos + 46, pos + 46 + nameLen))
    if (name === 'word/document.xml') {
      const lNameLen = view.getUint16(localAt + 26, true)
      const lExtraLen = view.getUint16(localAt + 28, true)
      const dataAt = localAt + 30 + lNameLen + lExtraLen
      const comp = buf.slice(dataAt, dataAt + compSize)
      let xml: string
      if (method === 0) {
        xml = new TextDecoder().decode(comp)
      } else if (method === 8) {
        const stream = new Blob([comp as BlobPart])
          .stream()
          .pipeThrough(new DecompressionStream('deflate-raw'))
        xml = await new Response(stream).text()
      } else {
        throw new Error('Kompresi file Word ini belum didukung. Simpan ulang sebagai .docx biasa.')
      }
      return xml
        .replace(/<w:p[ >][\s\S]*?<\/w:p>/g, (p) => {
          const texts = [...p.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g)].map((m) => m[1])
          return `${texts.join('')}\n`
        })
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&amp;/g, '&')
    }
    pos += 46 + nameLen + extraLen + commentLen
  }
  throw new Error('Isi dokumen Word tidak ditemukan di file ini.')
}
