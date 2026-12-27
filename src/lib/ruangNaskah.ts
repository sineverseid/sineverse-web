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
      el('transition', 'FADE IN:', 1),
      el('scene', 'INT. KAMAR TOKOH - SIANG', 1),
      el('action', 'Tokoh utama menatap benda penting di tangannya. Hari ini ia harus memutuskan sesuatu.', 1),
      el('character', 'TOKOH', 1),
      el('dialogue', 'Kalau bukan hari ini, kapan lagi?', 1),
      el('scene', 'EXT. JALAN DEPAN RUMAH - SORE', 2),
      el('action', 'Tokoh berangkat. Di tengah jalan, rintangan pertama muncul.', 2),
      el('scene', 'INT. KAMAR TOKOH - MALAM', 3),
      el('action', 'Tokoh pulang membawa keputusan baru. Benda penting itu kini punya arti berbeda.', 3),
      el('transition', 'FADE OUT.', 3),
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
      el('transition', 'FADE IN:', 1),
      el('scene', 'INT. RUANG KELAS - SIANG', 1),
      el('action', 'Dua siswa berdebat pelan tentang ide film mereka.', 1),
      el('character', 'SISWA SATU', 1),
      el('dialogue', 'Ceritanya harus jujur. Itu saja kuncinya.', 1),
      el('character', 'SISWA DUA', 1),
      el('parenthetical', '(tersenyum)', 1),
      el('dialogue', 'Setuju. Kita mulai dari adegan pertama.', 1),
      el('transition', 'FADE OUT.', 1),
      el('transition', 'TAMAT', 1),
    ],
    cards: () => [card(1, 'Adegan tugas', 'Tulis tujuan adegan ini sebelum menulis dialognya.')],
  },
  {
    key: 'proyek-akhir',
    label: 'Proyek Akhir',
    desc: 'Naskah film kelulusan, bisa dikaitkan ke Proyek Akhir.',
    title: 'Naskah Proyek Akhir',
    elements: () => [
      el('transition', 'FADE IN:', 1),
      el('scene', 'EXT. HALAMAN SEKOLAH - PAGI', 1),
      el('action', 'Suasana pagi. Tokoh utama datang membawa tas dan tekad.', 1),
      el('character', 'TOKOH', 1),
      el('dialogue', 'Ini film pertamaku. Harus selesai.', 1),
      el('transition', 'FADE OUT.', 1),
      el('transition', 'TAMAT', 1),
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
      // Cilik tetap 4 elemen (tanpa Transisi): penutup diajarkan sebagai
      // Aksi "TAMAT", yang diekspor di tengah halaman seperti kaidah.
      el('action', 'TAMAT', 1),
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

/** Penutup naskah yang dirender di tengah: TAMAT / SELESAI. */
export function isEndMark(text: string): boolean {
  return /^(TAMAT|SELESAI)\.?$/i.test(text.trim())
}

/** Nama dasar tokoh: lepas penanda (V.O.)/(O.S.)/(CONT'D) di akhir. */
export function baseCharacterName(text: string): string {
  let name = text.trim().toUpperCase()
  while (/\s*\((?:V\.O\.|O\.S\.|CONT'D)\)\s*$/.test(name)) {
    name = name.replace(/\s*\((?:V\.O\.|O\.S\.|CONT'D)\)\s*$/, '').trim()
  }
  return name
}

export function charactersOf(elements: ScriptElement[]): { name: string; dialogues: number }[] {
  const counts = new Map<string, number>()
  elements.forEach((e, i) => {
    if (e.type !== 'character') return
    const name = baseCharacterName(e.text)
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

/**
 * Statistik konsisten cetak: memakai paginasi yang sama persis dengan PDF
 * (baris terbungkus nyata per elemen, baris kosong antar elemen, (MORE)/
 * (CONT'D), perlindungan yatim), acuan kertas Letter 55 baris/halaman
 * (1 halaman ≈ 1 menit). A4 menampung lebih banyak baris per halaman,
 * jadi cetakan A4 bisa lebih sedikit halamannya. Halaman judul tidak
 * dihitung.
 */
export function scriptStats(elements: ScriptElement[]): {
  pages: number
  minutes: number
  words: number
  scenes: number
} {
  let words = 0
  let scenes = 0
  for (const e of elements) {
    const text = e.text.trim()
    words += text ? text.split(/\s+/).length : 0
    if (e.type === 'scene') scenes += 1
  }
  const pages = elements.length ? paginateScript(elements, 'Letter').length : 0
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
      if (
        !/-\s*(TENGAH MALAM|DINI HARI|PAGI|SIANG|SORE|MALAM|SUBUH|SENJA|CONTINUOUS|LATER|DAY|NIGHT|MORNING|EVENING)\s*$/i.test(
          text,
        )
      ) {
        issues.push({
          elementId: e.id,
          message:
            'Kepala Adegan biasanya ditutup waktu, misalnya "- SIANG", "- MALAM", atau "- DAY".',
        })
      }
    }
    if (e.type === 'character') {
      // (V.O.)/(O.S.)/(CONT'D) yang ditulis benar itu sah; yang salah
      // tulis diajari bentuk bakunya.
      const hasProperMark = /\((?:V\.O\.|O\.S\.|CONT'D)\)\s*$/i.test(text)
      const hasLooseMark =
        /\(\s*(?:V\.?O\.?|O\.?S\.?)\s*\)/i.test(text) ||
        /\s(?:V\.O\.?|O\.S\.?|VO|OS)\s*$/i.test(text)
      if (hasLooseMark && !hasProperMark) {
        issues.push({
          elementId: e.id,
          message:
            'Penanda suara ditulis dalam kurung setelah nama: "NAMA (V.O.)" untuk suara narasi, "NAMA (O.S.)" untuk tokoh di luar layar.',
        })
      }
      const next = elements[i + 1]
      if (!next || (next.type !== 'dialogue' && next.type !== 'parenthetical')) {
        issues.push({
          elementId: e.id,
          message: `Tokoh "${text}" belum diikuti Dialog. Tambahkan baris Dialog setelahnya.`,
        })
      }
    }
    if (e.type === 'dialogue') {
      if (/^["“][\s\S]*["”]$/.test(text)) {
        issues.push({
          elementId: e.id,
          message: 'Dialog naskah film ditulis tanpa tanda kutip. Lepas tanda kutipnya, ya.',
        })
      }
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
    if (e.type === 'transition') {
      if (
        /^(CUT TO|DISSOLVE TO|MATCH CUT TO|SMASH CUT TO|JUMP CUT TO|FADE TO|WIPE TO|FADE IN)$/i.test(
          text,
        )
      ) {
        issues.push({
          elementId: e.id,
          message: `Transisi ini biasanya ditutup titik dua: "${text.toUpperCase()}:"`,
        })
      } else if (/^FADE OUT$/i.test(text)) {
        issues.push({
          elementId: e.id,
          message: 'Penutup ini biasanya ditulis "FADE OUT." dengan titik.',
        })
      }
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
          // Aksi TAMAT (mode Cilik) ditulis sebagai teks tengah Fountain
          // supaya terbaca kembali sebagai Aksi, bukan Transisi.
          if (isEndMark(t)) return `\n> ${t.toUpperCase()} <\n`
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
  // Blok judul Fountain di awal (hanya kunci metadata yang dikenal,
  // supaya "FADE IN:" di baris pertama tidak ikut tertelan).
  while (
    i < lines.length &&
    /^(Title|Author|Credit|Source|Draft date|Contact|Copyright|Notes):\s/i.test(lines[i])
  ) {
    const m = lines[i].match(/^Title:\s*(.+)$/i)
    if (m) title = m[1].trim()
    i += 1
  }
  let prevType: ElementType | null = null
  let prevBlank = true
  for (; i < lines.length; i += 1) {
    const line = lines[i].trim()
    if (!line) {
      prevBlank = true
      continue
    }
    const wasBlank = prevBlank
    prevBlank = false
    if (/^#/.test(line)) continue
    if (/^(INT\.|EXT\.|INT\/EXT\.|I\/E\.)\s/i.test(line) || /^\.[A-Z]/.test(line)) {
      elements.push(el('scene', line.replace(/^\./, '').toUpperCase(), act))
      prevType = 'scene'
      continue
    }
    const centered = line.match(/^>\s*(.+?)\s*<\s*$/)
    if (centered) {
      // Teks tengah Fountain: TAMAT/SELESAI kembali sebagai Aksi
      // (penutup mode Cilik), selain itu diperlakukan Transisi.
      const t = centered[1].toUpperCase()
      if (isEndMark(t)) {
        elements.push(el('action', t, act))
        prevType = 'action'
      } else {
        elements.push(el('transition', t, act))
        prevType = 'transition'
      }
      continue
    }
    if (
      /^>\s*/.test(line) ||
      /^(FADE IN:|FADE OUT\.?|TAMAT|SELESAI)$/i.test(line) ||
      /^[A-Z][A-Z ]*TO:$/i.test(line)
    ) {
      elements.push(el('transition', line.replace(/^>\s*/, '').toUpperCase(), act))
      prevType = 'transition'
      continue
    }
    if (/^\(.*\)$/.test(line) && (prevType === 'character' || prevType === 'dialogue')) {
      elements.push(el('parenthetical', line, act))
      prevType = 'parenthetical'
      continue
    }
    const isUpper = line === line.toUpperCase() && /[A-Z]/.test(line) && line.length <= 60
    const next = (lines[i + 1] ?? '').trim()
    if (
      isUpper &&
      next &&
      prevType !== 'character' &&
      (wasBlank || prevType === null || prevType === 'scene' || prevType === 'transition')
    ) {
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

// Geometri kaidah naskah (Courier 12, 1 karakter = 7,2pt):
// margin kiri 1,5", atas/bawah 1", spasi baris 12pt.
// Letter: 55 baris/halaman (1 halaman ≈ 1 menit); A4: 59 baris/halaman.
const PDF_LEFT = 108 // 1,5 inci
const PDF_LINE_H = 12
const PDF_CHAR_W = 7.2

interface PdfLine {
  x: number
  text: string
  y: number
}

interface PdfEntry {
  type: ElementType
  lines: { x: number; text: string }[]
  blankBefore: boolean
  /** Nama dasar tokoh pemilik dialog, untuk baris (CONT'D). */
  speaker: string
  endMark: boolean
}

function pdfEntries(elements: ScriptElement[], paper: PaperSize): PdfEntry[] {
  const pageW = paper === 'A4' ? 595 : 612
  const right = pageW - 72
  // Lebar karakter sama dengan lebar blok cetaknya: kepala adegan/aksi/
  // transisi 60, dialog 33 (±3,3"), keterangan 25, tokoh sampai margin
  // kanan (Letter 38, A4 35) supaya nama panjang terbungkus, tidak meluber.
  const width: Record<ElementType, number> = {
    scene: 60,
    action: 60,
    character: Math.floor((right - (PDF_LEFT + 158)) / PDF_CHAR_W),
    dialogue: 33,
    parenthetical: 25,
    transition: 60,
  }
  const entries: PdfEntry[] = []
  let speaker = ''
  for (const e of elements) {
    const text = e.text.trim()
    if (!text) continue
    const endMark = (e.type === 'transition' || e.type === 'action') && isEndMark(text)
    if (e.type === 'character') speaker = baseCharacterName(text)
    const upper =
      e.type === 'scene' || e.type === 'character' || e.type === 'transition' || endMark
    const shown = upper ? text.toUpperCase() : text
    const lines = wrapText(shown, width[e.type]).map((t) => {
      let x = PDF_LEFT
      if (e.type === 'character') x = PDF_LEFT + 158 // ±3,69" dari tepi
      else if (e.type === 'dialogue') x = PDF_LEFT + 72 // 2,5" dari tepi
      else if (e.type === 'parenthetical') x = PDF_LEFT + 115 // ±3,10" dari tepi
      else if (endMark) x = Math.max(PDF_LEFT, (pageW - t.length * PDF_CHAR_W) / 2)
      // FADE IN: pembuka rata kiri di margin; transisi lain rata kanan.
      else if (e.type === 'transition' && !/^FADE IN:?$/i.test(text))
        x = Math.max(PDF_LEFT, right - t.length * PDF_CHAR_W)
      return { x, text: t }
    })
    entries.push({
      type: e.type,
      lines,
      blankBefore: e.type !== 'dialogue' && e.type !== 'parenthetical',
      speaker,
      endMark,
    })
  }
  return entries
}

/**
 * Paginasi naskah (tanpa halaman judul) yang dipakai bersama oleh PDF
 * dan scriptStats, supaya halaman di UI sama dengan halaman tercetak.
 * Menangani (MORE)/(CONT'D) untuk dialog terpotong halaman dan
 * perlindungan yatim: kepala adegan, nama tokoh, dan keterangan tidak
 * ditinggal sendirian di dasar halaman.
 */
function paginateScript(elements: ScriptElement[], paper: PaperSize): PdfLine[][] {
  const pageH = paper === 'A4' ? 842 : 792
  const top = pageH - 72
  const capacity = Math.floor((top - 72) / PDF_LINE_H) + 1
  const entries = pdfEntries(elements, paper)
  const pages: { x: number; text: string }[][] = []
  let current: { x: number; text: string }[] = []
  const newPage = () => {
    pages.push(current)
    current = []
  }
  const contdLines = (speaker: string) =>
    speaker
      ? wrapText(`${speaker} (CONT'D)`, paper === 'A4' ? 35 : 38).map((t) => ({
          x: PDF_LEFT + 158,
          text: t,
        }))
      : []

  entries.forEach((entry, idx) => {
    const next = entries[idx + 1]
    let offset = 0
    while (offset < entry.lines.length) {
      const remaining = entry.lines.length - offset
      const blankCount = offset === 0 && entry.blankBefore && current.length > 0 ? 1 : 0
      const avail = capacity - current.length

      // Perlindungan yatim (melihat ke depan) sebelum menaruh elemen
      // utuh di dasar halaman; hanya bila elemen + kebutuhan minimum
      // berikutnya muat di halaman baru.
      if (offset === 0 && current.length > 0) {
        let need = -1
        if (entry.type === 'scene' && next) {
          need = blankCount + remaining + (next.blankBefore ? 1 : 0) + 1
        } else if (entry.type === 'character' && next) {
          const after =
            next.type === 'parenthetical'
              ? next.lines.length + 1
              : Math.min(next.lines.length, 2)
          need = blankCount + remaining + after
        } else if (entry.type === 'parenthetical' && next) {
          need = remaining + Math.min(next.lines.length, 2)
        } else if (entry.type === 'transition' && next?.endMark) {
          need = blankCount + remaining + 1 + next.lines.length
        }
        if (need > avail && need - blankCount <= capacity) {
          newPage()
          continue
        }
      }

      if (blankCount + remaining <= avail) {
        if (blankCount) current.push({ x: PDF_LEFT, text: '' })
        current.push(...entry.lines.slice(offset))
        offset = entry.lines.length
        break
      }

      if (entry.type === 'dialogue') {
        // Dialog terpotong halaman: tutup dengan (MORE) di posisi
        // keterangan, buka halaman berikut dengan nama + (CONT'D).
        if (avail <= 0) {
          newPage()
          if (offset > 0) current.push(...contdLines(entry.speaker))
          continue
        }
        if (avail === 1) {
          current.push({ x: PDF_LEFT + 115, text: '(MORE)' })
          newPage()
          current.push(...contdLines(entry.speaker))
          continue
        }
        let take = avail - 1 // sisakan 1 baris untuk (MORE)
        if (remaining - take === 1 && take > 1) take -= 1 // hindari sisa 1 baris
        current.push(...entry.lines.slice(offset, offset + take))
        offset += take
        current.push({ x: PDF_LEFT + 115, text: '(MORE)' })
        newPage()
        current.push(...contdLines(entry.speaker))
        continue
      }

      // Elemen lain yang lebih panjang dari sisa halaman: isi halaman
      // ini, lanjutkan di halaman berikut (baris kosong pembuka tidak
      // ditinggal di dasar halaman).
      const take = avail - blankCount
      if (take <= 0) {
        newPage()
        continue
      }
      if (blankCount) current.push({ x: PDF_LEFT, text: '' })
      current.push(...entry.lines.slice(offset, offset + take))
      offset += take
      if (offset < entry.lines.length) newPage()
    }
  })
  pages.push(current)
  return pages.map((page) =>
    page.map((line, i) => ({ ...line, y: top - i * PDF_LINE_H })),
  )
}

/** PDF naskah standar: Courier 12, margin kiri 1,5 inci, halaman judul. */
export function buildScriptPdf(
  title: string,
  author: string,
  elements: ScriptElement[],
  paper: PaperSize,
): Blob {
  const pageW = paper === 'A4' ? 595 : 612
  const pageH = paper === 'A4' ? 842 : 792
  const authorName = author.trim() || 'Siswa SINEVERSE'

  // Halaman judul standar: judul di tengah ±1/3 halaman (tanpa bold),
  // "ditulis oleh" + nama di bawahnya, kontak kecil kiri bawah
  // (nama penulis + SINEVERSE, tanpa tanggal).
  const titlePage: PdfLine[] = []
  const center = (text: string, y: number) => {
    titlePage.push({ x: Math.max(72, (pageW - text.length * PDF_CHAR_W) / 2), text, y })
  }
  let titleY = Math.round(pageH * (2 / 3))
  for (const t of wrapText(title.toUpperCase(), 45)) {
    center(t, titleY)
    titleY -= PDF_LINE_H
  }
  center('ditulis oleh', titleY - PDF_LINE_H * 2)
  center(authorName, titleY - PDF_LINE_H * 4)
  titlePage.push({ x: PDF_LEFT, text: authorName, y: 96 })
  titlePage.push({ x: PDF_LEFT, text: 'SINEVERSE', y: 84 })

  const pages: PdfLine[][] = [titlePage, ...paginateScript(elements, paper)]

  const objects: string[] = []
  const add = (body: string) => {
    objects.push(body)
    return objects.length // nomor objek (1-based)
  }
  const fontId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>')
  const pageIds: number[] = []
  for (let p = 0; p < pages.length; p += 1) {
    const ops: string[] = []
    if (p >= 2) {
      // Kaidah nomor halaman: halaman judul dan halaman naskah 1 tanpa
      // nomor; mulai "2." kanan atas di halaman naskah 2.
      const label = `${p}.`
      ops.push(
        `BT /F1 12 Tf ${(pageW - 72 - label.length * PDF_CHAR_W).toFixed(1)} ${pageH - 48} Td (${label}) Tj ET`,
      )
    }
    for (const line of pages[p]) {
      if (!line.text) continue
      ops.push(
        `BT /F1 12 Tf ${line.x.toFixed(1)} ${line.y.toFixed(1)} Td (${pdfEscape(line.text)}) Tj ET`,
      )
    }
    const stream = ops.join('\n')
    const contentId = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`)
    const pageId = add(
      `<< /Type /Page /Parent PAGES_ID /MediaBox [0 0 ${pageW} ${pageH}] ` +
        `/Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`,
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

/**
 * Word (.docx): Courier New 12, indentasi elemen seperti naskah standar.
 * Dua section: halaman judul (tanpa nomor) lalu naskah dengan header
 * nomor halaman kanan atas format "2." — titlePg di section naskah
 * membuat halaman naskah 1 tanpa nomor, pgNumType start=1 membuat
 * halaman naskah 2 tampil "2." lewat field PAGE.
 * Batas jujur: (MORE)/(CONT'D) otomatis tidak bisa dibuat di .docx
 * statis; yang dipakai keepNext + widowControl supaya kepala adegan/
 * nama tokoh/keterangan tidak yatim di dasar halaman.
 */
export function buildScriptDocx(
  title: string,
  author: string,
  elements: ScriptElement[],
  paper: PaperSize,
): Blob {
  const pageW = paper === 'A4' ? 11906 : 12240
  const pageH = paper === 'A4' ? 16838 : 15840
  // Lebar area teks: margin kiri 2160 (1,5"), kanan 1440 (1").
  const textWidth = pageW - 2160 - 1440
  // Dialog: mulai 2,5" dari tepi (indent kiri 1440), lebar ±3,3" (4752),
  // sisanya indent kanan (Letter 2448, A4 2114).
  const dialogueRight = textWidth - 1440 - 4752
  // Keterangan: mulai ±3,1" dari tepi (indent kiri 2304), lebar ±2"
  // (2880), sisanya indent kanan (Letter 3456, A4 3122).
  const parentheticalRight = textWidth - 2304 - 2880
  const authorName = author.trim() || 'Siswa SINEVERSE'

  interface ParaOpts {
    center?: boolean
    right?: boolean
    spaceBefore?: number
    indentRight?: number
    keepNext?: boolean
    keepLines?: boolean
  }
  const para = (text: string, indentLeft: number, opts: ParaOpts = {}) => {
    const jc = opts.center ? '<w:jc w:val="center"/>' : opts.right ? '<w:jc w:val="right"/>' : ''
    const ind =
      indentLeft || opts.indentRight
        ? `<w:ind w:left="${indentLeft}" w:right="${opts.indentRight ?? 0}"/>`
        : ''
    const spacing = `<w:spacing w:before="${opts.spaceBefore ?? 0}" w:after="0" w:line="240" w:lineRule="exact"/>`
    const keep =
      (opts.keepNext ? '<w:keepNext/>' : '') + (opts.keepLines ? '<w:keepLines/>' : '')
    return (
      `<w:p><w:pPr>${keep}<w:widowControl/>${spacing}${ind}${jc}</w:pPr>` +
      `<w:r><w:rPr><w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/><w:sz w:val="24"/></w:rPr>` +
      `<w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r></w:p>`
    )
  }
  const sectPr = (withHeader: boolean) =>
    `<w:sectPr>` +
    (withHeader ? `<w:headerReference w:type="default" r:id="rId1"/>` : '') +
    `<w:pgSz w:w="${pageW}" w:h="${pageH}"/>` +
    `<w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="2160" w:header="720" w:footer="720"/>` +
    (withHeader ? `<w:pgNumType w:start="1"/><w:titlePg/>` : '') +
    `</w:sectPr>`

  const body: string[] = []
  // Halaman judul standar: judul tengah ±1/3 halaman tanpa bold,
  // "ditulis oleh" + nama, kontak kecil kiri bawah, tanpa tanggal.
  body.push(para(title.toUpperCase(), 0, { center: true, spaceBefore: 3600, keepNext: true }))
  body.push(para('ditulis oleh', 0, { center: true, spaceBefore: 480, keepNext: true }))
  body.push(para(authorName, 0, { center: true, spaceBefore: 240 }))
  body.push(para(authorName, 0, { spaceBefore: 6480, keepNext: true }))
  body.push(para('SINEVERSE', 0))
  // Section break: section 1 = halaman judul (tanpa header/nomor).
  body.push(`<w:p><w:pPr>${sectPr(false)}</w:pPr></w:p>`)

  const shown = elements.filter((e) => e.text.trim())
  shown.forEach((e, i) => {
    const t = e.text.trim()
    const first = i === 0
    const before = first ? 0 : 240
    const next = shown[i + 1]
    if (e.type === 'scene') {
      body.push(para(t.toUpperCase(), 0, { spaceBefore: before, keepNext: true, keepLines: true }))
    } else if (e.type === 'action') {
      if (isEndMark(t)) body.push(para(t.toUpperCase(), 0, { center: true, spaceBefore: before }))
      else body.push(para(t, 0, { spaceBefore: before }))
    } else if (e.type === 'character') {
      body.push(
        para(t.toUpperCase(), 3168, { spaceBefore: before, keepNext: true, keepLines: true }),
      )
    } else if (e.type === 'dialogue') {
      body.push(para(t, 1440, { indentRight: dialogueRight }))
    } else if (e.type === 'parenthetical') {
      body.push(
        para(t, 2304, { indentRight: parentheticalRight, keepNext: true, keepLines: true }),
      )
    } else if (isEndMark(t)) {
      body.push(para(t.toUpperCase(), 0, { center: true, spaceBefore: before }))
    } else {
      body.push(
        para(t.toUpperCase(), 0, {
          // FADE IN: pembuka rata kiri; transisi lain rata kanan.
          right: !/^FADE IN:?$/i.test(t),
          spaceBefore: before,
          keepLines: true,
          keepNext: Boolean(next && isEndMark(next.text)),
        }),
      )
    }
  })

  const documentXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ` +
    `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>` +
    body.join('') +
    sectPr(true) +
    `</w:body></w:document>`
  // Header nomor halaman: kanan atas, Courier New 12, field PAGE + "."
  const headerXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ` +
    `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="exact"/>` +
    `<w:jc w:val="right"/></w:pPr>` +
    `<w:r><w:rPr><w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/><w:sz w:val="24"/></w:rPr>` +
    `<w:fldChar w:fldCharType="begin"/></w:r>` +
    `<w:r><w:rPr><w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/><w:sz w:val="24"/></w:rPr>` +
    `<w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>` +
    `<w:r><w:rPr><w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/><w:sz w:val="24"/></w:rPr>` +
    `<w:fldChar w:fldCharType="separate"/></w:r>` +
    `<w:r><w:rPr><w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/><w:sz w:val="24"/></w:rPr>` +
    `<w:t>2</w:t></w:r>` +
    `<w:r><w:rPr><w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/><w:sz w:val="24"/></w:rPr>` +
    `<w:fldChar w:fldCharType="end"/></w:r>` +
    `<w:r><w:rPr><w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/><w:sz w:val="24"/></w:rPr>` +
    `<w:t>.</w:t></w:r></w:p></w:hdr>`
  const contentTypes =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
    `<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>` +
    `</Types>`
  const rels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>` +
    `</Relationships>`
  const documentRels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>` +
    `</Relationships>`
  const enc = new TextEncoder()
  return zipStored([
    { name: '[Content_Types].xml', data: enc.encode(contentTypes) },
    { name: '_rels/.rels', data: enc.encode(rels) },
    { name: 'word/document.xml', data: enc.encode(documentXml) },
    { name: 'word/_rels/document.xml.rels', data: enc.encode(documentRels) },
    { name: 'word/header1.xml', data: enc.encode(headerXml) },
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
