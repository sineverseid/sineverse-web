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
  /** Ringkasan satu baris untuk tampilan ringkas; summary tetap rincian. */
  synopsis?: string
}

/** Kartu tokoh: mau apa, takut apa, berubah bagaimana, ciri bicara. */
export interface CharacterCard {
  id: string
  name: string
  want: string
  fear: string
  change: string
  voice: string
}

/** Catatan ide bebas, belum tentu jadi adegan. */
export interface IdeaNote {
  id: string
  text: string
  created_at: string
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
  archived_at?: string | null
  character_cards?: CharacterCard[]
  ideas?: IdeaNote[]
  production?: unknown
  shots?: unknown[]
  revisions?: unknown[]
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

export function characterCard(name: string): CharacterCard {
  return { id: uid(), name, want: '', fear: '', change: '', voice: '' }
}

export function ideaNote(text: string): IdeaNote {
  return { id: uid(), text, created_at: new Date().toISOString() }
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
 * Penomoran adegan bersama (satu-satunya sumber nomor adegan untuk
 * laporan tokoh/lokasi, breakdown produksi, dan statistik):
 * hanya Kepala Adegan yang TIDAK kosong yang mendapat nomor 1-based.
 * Kepala Adegan kosong adalah baris penampung, bukan adegan, jadi
 * tidak mengonsumsi nomor di mana pun. Elemen sebelum Kepala Adegan
 * pertama yang tidak kosong tidak punya nomor adegan.
 * Mengembalikan peta id elemen -> nomor adegan pemiliknya (Kepala
 * Adegan itu sendiri termasuk); elemen tanpa adegan tidak ada di peta.
 */
export function sceneNumbersByElementId(elements: ScriptElement[]): Map<string, number> {
  const map = new Map<string, number>()
  let sceneNo = 0
  for (const e of elements) {
    if (e.type === 'scene' && e.text.trim()) sceneNo += 1
    // Kepala Adegan kosong sendiri tidak dipetakan (bukan adegan);
    // elemen sesudahnya tetap milik adegan terakhir yang berjudul
    // sampai Kepala Adegan berikutnya yang tidak kosong.
    if (sceneNo >= 1 && !(e.type === 'scene' && !e.text.trim())) map.set(e.id, sceneNo)
  }
  return map
}

/**
 * Nomor adegan (1-based) untuk satu elemen, atau null bila elemen
 * berada sebelum Kepala Adegan pertama yang tidak kosong / tidak ada.
 * Untuk UI yang perlu menampilkan nomor adegan elemen terpilih.
 */
export function sceneNumberOfElement(
  elements: ScriptElement[],
  elementId: string,
): number | null {
  return sceneNumbersByElementId(elements).get(elementId) ?? null
}

/** Jumlah adegan = Kepala Adegan tidak kosong (konsisten di semua laporan). */
export function sceneCount(elements: ScriptElement[]): number {
  return elements.filter((e) => e.type === 'scene' && e.text.trim()).length
}

/**
 * Validasi ekspor kosong untuk UI: kembalikan pesan Bahasa Indonesia
 * bila naskah belum punya isi yang bisa diekspor, atau null bila aman.
 * UI menampilkan pesan ini dan membatalkan unduhan.
 */
export function validateScriptForExport(elements: ScriptElement[]): string | null {
  if (!elements.some((e) => e.text.trim())) {
    return 'Naskah masih kosong. Tulis minimal satu Kepala Adegan dan isinya dulu sebelum ekspor.'
  }
  return null
}

/** True bila ada minimal satu elemen berisi teks (layak diekspor). */
export function hasExportableContent(elements: ScriptElement[]): boolean {
  return validateScriptForExport(elements) === null
}

export interface CharacterReport {
  name: string
  dialogues: number
  /** Nomor adegan (1-based) tempat tokoh ini bicara, urut naik. */
  scenes: number[]
  firstScene: number | null
}

/**
 * Laporan per tokoh (nama dasar, tanpa (V.O.)/(O.S.)/(CONT'D)):
 * jumlah dialog dan adegan tempat ia bicara. Penghitungan dialog sama
 * dengan charactersOf: baris Tokoh yang diikuti Dialog/Keterangan.
 * Dialog sebelum Kepala Adegan pertama tidak punya nomor adegan,
 * jadi tidak masuk scenes (firstScene bisa null).
 */
export function characterReport(elements: ScriptElement[]): CharacterReport[] {
  const byName = new Map<string, CharacterReport>()
  const sceneNumbers = sceneNumbersByElementId(elements)
  elements.forEach((e, i) => {
    if (e.type !== 'character') return
    const sceneNo = sceneNumbers.get(e.id) ?? 0
    const name = baseCharacterName(e.text)
    if (!name) return
    let row = byName.get(name)
    if (!row) {
      row = { name, dialogues: 0, scenes: [], firstScene: null }
      byName.set(name, row)
    }
    const next = elements[i + 1]
    if (!next || (next.type !== 'dialogue' && next.type !== 'parenthetical')) return
    row.dialogues += 1
    if (sceneNo >= 1 && !row.scenes.includes(sceneNo)) {
      row.scenes.push(sceneNo)
      if (row.firstScene === null) row.firstScene = sceneNo
    }
  })
  return [...byName.values()].sort(
    (a, b) => b.dialogues - a.dialogues || a.name.localeCompare(b.name),
  )
}

export interface LocationReport {
  location: string
  count: number
  /** Nomor adegan (1-based) yang memakai lokasi ini, urut naik. */
  scenes: number[]
}

/**
 * Laporan lokasi dari Kepala Adegan "INT./EXT. LOKASI - WAKTU"
 * (juga INT/EXT. dan I/E.). Kepala adegan yang tidak terparse dipakai
 * apa adanya sebagai nama lokasi, supaya tidak ada adegan yang hilang
 * dari laporan. Kepala adegan kosong dilewati.
 */
export function locationReport(elements: ScriptElement[]): LocationReport[] {
  const byLocation = new Map<string, LocationReport>()
  const sceneNumbers = sceneNumbersByElementId(elements)
  for (const e of elements) {
    if (e.type !== 'scene') continue
    const text = e.text.trim()
    if (!text) continue
    const sceneNo = sceneNumbers.get(e.id) ?? 0
    const m = text.toUpperCase().match(/^(?:INT\.|EXT\.|INT\/EXT\.|I\/E\.)\s*(.+?)(?:\s+-\s+.*)?$/)
    const location = m && m[1].trim() ? m[1].trim() : text
    let row = byLocation.get(location)
    if (!row) {
      row = { location, count: 0, scenes: [] }
      byLocation.set(location, row)
    }
    row.count += 1
    row.scenes.push(sceneNo)
  }
  return [...byLocation.values()].sort(
    (a, b) => b.count - a.count || a.location.localeCompare(b.location),
  )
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
  for (const e of elements) {
    const text = e.text.trim()
    words += text ? text.split(/\s+/).length : 0
  }
  const scenes = sceneCount(elements)
  // Naskah kosong (semua elemen kosong) = 0 halaman, bukan 1 halaman
  // kosong yang menyesatkan.
  const pages = hasExportableContent(elements) ? paginateScript(elements, 'Letter').length : 0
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
        !/-\s*(TENGAH MALAM|TENGAH HARI|DINI HARI|PAGI HARI|SIANG HARI|SORE HARI|MALAM HARI|PAGI|SIANG|SORE|MALAM|SUBUH|FAJAR|SENJA|PETANG|MAGHRIB|MAGRIB|ISYA|CONTINUOUS|CONT'D|LATER|MOMENTS LATER|SEBENTAR KEMUDIAN|KEESOKAN HARINYA|BERSAMAAN|DAY|NIGHT|MORNING|AFTERNOON|EVENING|DUSK|DAWN|SUNSET|SUNRISE)(\s*-\s*(FLASHBACK|FLASH FORWARD|CONTINUOUS|CONT'D|LATER|BERSAMAAN))?\s*$/i.test(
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
    if (e.type === 'parenthetical' && text.length > 45) {
      issues.push({
        elementId: e.id,
        message:
          'Keterangan ini agak panjang. Keterangan cukup petunjuk singkat, misalnya (pelan) atau (tersenyum); sisanya lebih baik jadi Aksi.',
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
    .map((e, idx) => {
      const t = e.text.trim()
      if (!t) return ''
      switch (e.type) {
        case 'scene':
          return `\n${t.toUpperCase()}\n`
        case 'character': {
          // @ paksa hanya bila perlu: nama tidak kapital penuh atau
          // tidak diikuti dialog/keterangan (tokoh yatim), supaya
          // impor balik tidak mengubahnya jadi Aksi.
          const nextEl = elements[idx + 1]
          const followed =
            nextEl && (nextEl.type === 'dialogue' || nextEl.type === 'parenthetical')
          const upper = t.toUpperCase()
          return followed && t === upper ? `\n${upper}` : `\n@${t}`
        }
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

export interface FountainParseResult {
  title: string | null
  author: string | null
  elements: ScriptElement[]
  /**
   * Isi yang sengaja tidak jadi elemen naskah: sinopsis (=), lirik (~),
   * dan catatan [[...]] dari file Fountain asing. UI boleh
   * menampilkannya sebagai catatan impor; tidak pernah tertelan dialog.
   */
  notes: string[]
}

/** Lepas penanda tebal/miring/garis bawah Fountain dari teks elemen. */
function stripFountainEmphasis(text: string): string {
  return text
    .replace(/\\([*_~@!])/g, '$1')
    .replace(/\*\*\*([^*]+)\*\*\*/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/(^|\s)_([^_\n]+)_(?=\s|$|[.,!?;:])/g, '$1$2')
    .replace(/[ \t]{2,}/g, ' ')
}

export function parseFountain(raw: string): FountainParseResult {
  // Boneyard /* ... */ dibuang seluruhnya (boleh lintas baris dan di
  // tengah baris); diganti baris kosong supaya pemisah paragraf utuh.
  let source = raw.replace(/\r\n?/g, '\n')
  source = source.replace(/\/\*[\s\S]*?\*\//g, (m) => '\n'.repeat(m.split('\n').length - 1))
  // Catatan [[...]] dikeluarkan dari aliran elemen, dikumpulkan.
  const notes: string[] = []
  source = source.replace(/\[\[([\s\S]*?)\]\]/g, (_m, inner: string) => {
    const note = inner.replace(/\s+/g, ' ').trim()
    if (note) notes.push(note)
    return ''
  })
  const lines = source.split('\n')
  let title: string | null = null
  let author: string | null = null
  const elements: ScriptElement[] = []
  const act: 1 | 2 | 3 = 1
  let i = 0
  // Blok judul Fountain di awal (hanya kunci metadata yang dikenal,
  // supaya "FADE IN:" di baris pertama tidak ikut tertelan). Nilai
  // boleh berlanjut di baris menjorok berikutnya.
  let lastKey = ''
  while (i < lines.length) {
    const meta = lines[i].match(
      /^(Title|Author|Authors|Credit|Source|Draft date|Contact|Copyright|Notes|Revision):\s*(.*)$/i,
    )
    if (meta) {
      lastKey = meta[1].toLowerCase()
      const value = meta[2].trim()
      if (lastKey === 'title' && value) title = value
      if ((lastKey === 'author' || lastKey === 'authors') && value) author = value
      i += 1
      continue
    }
    if (lastKey && /^\s{2,}\S/.test(lines[i])) {
      const value = lines[i].trim()
      if (lastKey === 'title') title = title ? `${title} ${value}` : value
      if (lastKey === 'author' || lastKey === 'authors')
        author = author ? `${author} ${value}` : value
      i += 1
      continue
    }
    break
  }
  let prevType: ElementType | null = null
  let prevBlank = true
  for (; i < lines.length; i += 1) {
    const rawLine = lines[i]
    const line = rawLine.trim()
    if (!line) {
      prevBlank = true
      continue
    }
    const wasBlank = prevBlank
    prevBlank = false
    // Pemisah halaman ===, bagian #..., dan sinopsis = ... bukan elemen.
    if (/^={3,}$/.test(line)) {
      prevBlank = true
      continue
    }
    if (/^#{1,6}\s/.test(line) || line === '#') continue
    if (/^=\s/.test(line) || line === '=') {
      const synopsis = line.replace(/^=\s*/, '').trim()
      if (synopsis) notes.push(synopsis)
      continue
    }
    // Lirik ~ ...: dicatat sebagai catatan impor, bukan dialog.
    if (/^~\s?/.test(line)) {
      const lyric = stripFountainEmphasis(line.replace(/^~\s?/, '').trim())
      if (lyric) notes.push(`Lirik: ${lyric}`)
      continue
    }
    if (/^(INT\.|EXT\.|INT\/EXT\.|I\/E\.)\s/i.test(line) || /^\.(?=[A-Za-z0-9])/.test(line)) {
      elements.push(
        el('scene', stripFountainEmphasis(line.replace(/^\./, '')).toUpperCase(), act),
      )
      prevType = 'scene'
      continue
    }
    const centered = line.match(/^>\s*(.+?)\s*<\s*$/)
    if (centered) {
      // Teks tengah Fountain: TAMAT/SELESAI kembali sebagai Aksi
      // (penutup mode Cilik), selain itu diperlakukan Transisi.
      const t = stripFountainEmphasis(centered[1]).toUpperCase()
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
      elements.push(
        el('transition', stripFountainEmphasis(line.replace(/^>\s*/, '')).toUpperCase(), act),
      )
      prevType = 'transition'
      continue
    }
    // Tokoh paksa @Nama (boleh huruf kecil/campuran); ^ di akhir =
    // dialog ganda (dual dialogue), tandanya dibuang, tokohnya benar.
    if (/^@\S/.test(line)) {
      const name = stripFountainEmphasis(line.slice(1).replace(/\s*\^\s*$/, '').trim())
      if (name) {
        elements.push(el('character', name, act))
        prevType = 'character'
        continue
      }
    }
    // Aksi paksa !teks.
    if (/^!\S/.test(line)) {
      elements.push(el('action', stripFountainEmphasis(line.slice(1).trim()), act))
      prevType = 'action'
      continue
    }
    if (
      /^\(.*\)$/.test(line) &&
      !wasBlank &&
      (prevType === 'character' || prevType === 'dialogue')
    ) {
      elements.push(el('parenthetical', stripFountainEmphasis(line), act))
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
      // Nama tokoh boleh diakhiri ^ (dual dialogue) tanpa @.
      elements.push(el('character', line.replace(/\s*\^\s*$/, '').trim(), act))
      prevType = 'character'
      continue
    }
    // Tokoh kedua dialog ganda menempel tanpa baris kosong: "BUDI ^".
    if (isUpper && /\^\s*$/.test(line) && next && prevType === 'dialogue') {
      elements.push(el('character', line.replace(/\s*\^\s*$/, '').trim(), act))
      prevType = 'character'
      continue
    }
    if (
      !wasBlank &&
      (prevType === 'character' || prevType === 'parenthetical' || prevType === 'dialogue')
    ) {
      // Baris dialog lanjutan (tanpa baris kosong) digabung ke dialog
      // sebelumnya; baris kosong mengakhiri blok dialog.
      const text = stripFountainEmphasis(line)
      const last = elements[elements.length - 1]
      if (last && last.type === 'dialogue' && prevType === 'dialogue') {
        last.text = `${last.text} ${text}`
      } else {
        elements.push(el('dialogue', text, act))
      }
      prevType = 'dialogue'
      continue
    }
    elements.push(el('action', stripFountainEmphasis(line), act))
    prevType = 'action'
  }
  if (elements.length === 0) elements.push(el('scene', 'INT. TEMPAT - SIANG', 1), el('action', '', 1))
  return { title, author, elements, notes }
}

// --------------------------------------------------------------------- FDX
// Final Draft (.fdx) adalah XML. Struktur yang ditulis di sini sengaja
// minimal tapi sah: Content berisi Paragraph per elemen dengan Type
// baku Final Draft, TitlePage, dan ElementSettings tata letak standar
// per tipe (riset 28 Des 2026; tidak ada XSD resmi publik, jadi impor
// toleran blok tak dikenal dan ekspor minimal + round-trip diuji). Teks elemen ditulis apa adanya (tidak di-uppercase
// paksa) supaya impor balik setia pada aslinya.
const FDX_TYPES: Record<ElementType, string> = {
  scene: 'Scene Heading',
  action: 'Action',
  character: 'Character',
  dialogue: 'Dialogue',
  parenthetical: 'Parenthetical',
  transition: 'Transition',
}

function fdxParagraph(type: string | null, text: string, alignment?: string): string {
  const attrs =
    (type ? ` Type="${xmlEscape(type)}"` : '') +
    (alignment ? ` Alignment="${alignment}"` : '')
  return `    <Paragraph${attrs}><Text>${xmlEscape(text)}</Text></Paragraph>`
}

/** Ekspor Final Draft (.fdx): halaman judul + elemen naskah. */
export function buildFdx(title: string, author: string, elements: ScriptElement[]): Blob {
  const authorName = author.trim() || 'Siswa SINEVERSE'
  const shownTitle = title.trim() || 'Tanpa Judul'
  const body = elements
    .filter((e) => e.text.trim())
    .map((e) => {
      const text = e.text.trim()
      // TAMAT/SELESAI (Transisi maupun Aksi mode Cilik) jadi Transisi
      // rata tengah, seperti kaidah cetaknya.
      if ((e.type === 'transition' || e.type === 'action') && isEndMark(text)) {
        return fdxParagraph('Transition', text, 'Center')
      }
      // FADE IN: pembuka rata kiri; transisi lain mengikuti bawaan
      // Final Draft (rata kanan).
      if (e.type === 'transition' && /^FADE IN:?$/i.test(text)) {
        return fdxParagraph('Transition', text, 'Left')
      }
      return fdxParagraph(FDX_TYPES[e.type], text)
    })
  const blankCentered = fdxParagraph(null, '', 'Center')
  const titlePage = [
    ...Array.from({ length: 10 }, () => blankCentered),
    fdxParagraph(null, shownTitle, 'Center'),
    blankCentered,
    blankCentered,
    fdxParagraph(null, 'ditulis oleh', 'Center'),
    blankCentered,
    fdxParagraph(null, authorName, 'Center'),
    ...Array.from({ length: 12 }, () => blankCentered),
    fdxParagraph(null, authorName, 'Left'),
    fdxParagraph(null, 'SINEVERSE', 'Left'),
  ]
  // ElementSettings: tata letak standar per tipe elemen (Courier 12,
  // margin kiri 1,5 inci; indentasi dalam inci dari tepi kiri halaman),
  // supaya Final Draft membuka file dengan format yang sama.
  // RightIndent adalah tepi kanan blok dalam inci dari tepi kiri
  // halaman (Letter 8,5"): Dialog 2,50-6,00, Keterangan 3,10-5,10,
  // sisanya sampai margin kanan 7,50. SpaceBefore Dialog/Keterangan 0
  // (menempel ke Tokoh/Dialog di atasnya); tipe lain 12 (satu baris
  // kosong). Atribut spasi baris yang benar adalah Spacing="1".
  // PageLayout/HeaderAndFooter sengaja TIDAK ditulis: riset standar
  // hanya mendokumentasikan nama bloknya, bukan skema atributnya,
  // jadi menulisnya berarti mengarang format.
  const settings: [string, string, string, string, string][] = [
    // [Type, Alignment, LeftIndent, RightIndent, SpaceBefore]
    ['Scene Heading', 'Left', '1.50', '7.50', '12'],
    ['Action', 'Left', '1.50', '7.50', '12'],
    ['Character', 'Left', '3.70', '7.50', '12'],
    ['Parenthetical', 'Left', '3.10', '5.10', '0'],
    ['Dialogue', 'Left', '2.50', '6.00', '0'],
    ['Transition', 'Right', '1.50', '7.50', '12'],
  ]
  const elementSettings = settings.flatMap(([type, alignment, left, right, spaceBefore]) => [
    `  <ElementSettings Type="${type}">`,
    '    <FontSpec Font="Courier New" Size="12" Style=""/>',
    `    <ParagraphSpec Alignment="${alignment}" LeftIndent="${left}" FirstIndent="0.00" RightIndent="${right}" SpaceBefore="${spaceBefore}" Spacing="1" StartsNewPage="No"/>`,
    '  </ElementSettings>',
  ])
  const xml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="no" ?>',
    '<FinalDraft DocumentType="Script" Template="No" Version="5">',
    ...elementSettings,
    '  <Content>',
    ...body,
    '  </Content>',
    '  <TitlePage>',
    '    <Content>',
    ...titlePage,
    '    </Content>',
    '  </TitlePage>',
    '</FinalDraft>',
    '',
  ].join('\n')
  return new Blob([xml], { type: 'application/xml;charset=utf-8' })
}

function xmlUnescape(s: string): string {
  return s
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

interface FdxParagraph {
  type: string | null
  text: string
}

/** Ambil semua <Paragraph> dari sepotong XML FDX (regex, tanpa DOMParser). */
function fdxParagraphs(xml: string): FdxParagraph[] {
  const out: FdxParagraph[] = []
  const re = /<Paragraph\b([^>]*?)(?:\/>|>([\s\S]*?)<\/Paragraph>)/gi
  for (const m of xml.matchAll(re)) {
    const attrs = m[1] ?? ''
    const typeMatch = attrs.match(/\bType\s*=\s*(?:"([^"]*)"|'([^']*)')/i)
    const inner = m[2] ?? ''
    // Satu Paragraph bisa berisi beberapa run <Text> (mis. sebagian
    // bold); gabungkan semuanya. Tanpa <Text>, ambil teks mentahnya.
    const runs = [...inner.matchAll(/<Text\b[^>]*>([\s\S]*?)<\/Text>/gi)].map((t) => t[1])
    const raw = runs.length ? runs.join('') : inner.replace(/<[^>]+>/g, '')
    const text = xmlUnescape(raw)
      .replace(/\s*\r?\n\s*/g, ' ')
      .trim()
    out.push({ type: typeMatch ? (typeMatch[1] ?? typeMatch[2] ?? null) : null, text })
  }
  return out
}

/**
 * Impor Final Draft (.fdx): Paragraph Type dipetakan balik ke
 * ElementType, TitlePage hanya diambil judulnya (paragraf tak-kosong
 * pertama). Babak ditebak dari Paragraph "Act Break" bila ada
 * (ACT ONE/TWO/THREE atau tanpa nomor = babak berikutnya); selain itu
 * semua elemen babak 1. Tipe tak dikenal yang berisi teks diperlakukan
 * sebagai Aksi supaya tidak ada isi yang hilang.
 */
export function parseFdx(xml: string): { title: string | null; elements: ScriptElement[] } {
  let title: string | null = null
  let rest = xml
  const titlePage = xml.match(/<TitlePage\b[^>]*>([\s\S]*?)<\/TitlePage>/i)
  if (titlePage) {
    const first = fdxParagraphs(titlePage[1]).find((p) => p.text)
    if (first) title = first.text
    rest = xml.replace(titlePage[0], '')
  }
  const content = rest.match(/<Content\b[^>]*>([\s\S]*?)<\/Content>/i)
  const paragraphs = fdxParagraphs(content ? content[1] : rest)

  const typeMap: Record<string, ElementType> = {
    'scene heading': 'scene',
    action: 'action',
    character: 'character',
    dialogue: 'dialogue',
    parenthetical: 'parenthetical',
    transition: 'transition',
    general: 'action',
    shot: 'action',
  }
  const elements: ScriptElement[] = []
  let act: 1 | 2 | 3 = 1
  for (const p of paragraphs) {
    if (!p.text) continue
    const key = (p.type ?? '').trim().toLowerCase()
    if (key === 'act break') {
      if (/\b(?:one|1|satu)\b/i.test(p.text)) act = 1
      else if (/\b(?:two|2|dua)\b/i.test(p.text)) act = 2
      else if (/\b(?:three|3|tiga)\b/i.test(p.text)) act = 3
      else act = Math.min(3, act + 1) as 1 | 2 | 3
      continue
    }
    elements.push(el(typeMap[key] ?? 'action', p.text, act))
  }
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

/**
 * Bungkus teks ke lebar karakter, batasi jumlah baris; baris terakhir
 * dipotong rapi dengan "…" (WinAnsi) bila teksnya kepanjangan, untuk
 * halaman judul (judul/nama penulis sangat panjang tidak meluber).
 */
function wrapCapped(text: string, width: number, maxLines: number): string[] {
  const lines = wrapText(text, width)
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines)
  kept[maxLines - 1] = `${kept[maxLines - 1].slice(0, Math.max(1, width - 1)).trimEnd()}…`
  return kept
}

/**
 * Teks aman untuk PDF font bawaan (WinAnsiEncoding): karakter Latin
 * beraksen dan tanda baca tipografi yang ada di WinAnsi dipertahankan
 * (é è ê à á ü ö ä ç ñ, “ ” ‘ ’ — – … •, €, ™, dst.) lalu di-escape
 * oktal oleh pdfEscape. Emoji diganti penanda jujur "[emoji]" (satu
 * penanda per rangkaian emoji, termasuk ZWJ/warna kulit/bendera),
 * karena font bawaan PDF tidak punya glif emoji. Karakter lain di
 * luar WinAnsi dicoba dilatinisasi (ā -> a); yang tidak bisa dibuang.
 * Spasi ganda sisa penggantian dirapikan. Panggil SEBELUM wrap/paginasi
 * supaya lebar "[emoji]" ikut terhitung dan tidak meluber.
 */
export function pdfSafeText(s: string): string {
  const emojiRe =
    /(?:\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})*(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})*)*|[0-9#*]\uFE0F?\u20E3)/gu
  let out = s.replace(emojiRe, ' [emoji] ')
  out = [...out]
    .map((ch) => {
      const cp = ch.codePointAt(0) ?? 0
      if (cp >= 0x20 && cp <= 0x7e) return ch
      if (WINANSI_SPECIALS.has(ch)) return ch
      if (cp >= 0xa0 && cp <= 0xff) return ch
      // Latinisasi sisa: huruf berdiakritik di luar WinAnsi -> huruf dasar.
      const base = ch.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
      if (/^[\x20-\x7e]+$/.test(base)) return base
      if (/\s/.test(ch)) return ' '
      return ''
    })
    .join('')
  return out
    .replace(/\s+([.,!?;:%)\]])/g, '$1')
    .replace(/([(\[])\s+/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
}

/** Karakter WinAnsi di rentang 0x80-0x9F -> byte WinAnsi-nya. */
const WINANSI_SPECIALS = new Map<string, number>([
  ['€', 0x80],
  ['‚', 0x82],
  ['ƒ', 0x83],
  ['„', 0x84],
  ['…', 0x85],
  ['†', 0x86],
  ['‡', 0x87],
  ['ˆ', 0x88],
  ['‰', 0x89],
  ['Š', 0x8a],
  ['‹', 0x8b],
  ['Œ', 0x8c],
  ['Ž', 0x8e],
  ['‘', 0x91],
  ['’', 0x92],
  ['“', 0x93],
  ['”', 0x94],
  ['•', 0x95],
  ['–', 0x96],
  ['—', 0x97],
  ['˜', 0x98],
  ['™', 0x99],
  ['š', 0x9a],
  ['›', 0x9b],
  ['œ', 0x9c],
  ['ž', 0x9e],
  ['Ÿ', 0x9f],
])

/**
 * Escape string literal PDF: WinAnsi dipertahankan sebagai escape
 * oktal yang benar (é = \351, “ = \223, — = \227, … = \205).
 * Hasil selalu ASCII murni, jadi panjang stream = panjang byte.
 */
export function pdfEscape(s: string): string {
  let out = ''
  for (const ch of pdfSafeText(s)) {
    const cp = ch.codePointAt(0) ?? 0
    if (ch === '\\') out += '\\\\'
    else if (ch === '(') out += '\\('
    else if (ch === ')') out += '\\)'
    else if (cp >= 0x20 && cp <= 0x7e) out += ch
    else {
      const byte = WINANSI_SPECIALS.get(ch) ?? cp
      out += `\\${byte.toString(8).padStart(3, '0')}`
    }
  }
  return out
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
  /** Id elemen asal, untuk tanda bintang revisi berwarna. */
  elId?: string
}

interface PdfEntry {
  type: ElementType
  elId: string
  lines: { x: number; text: string; elId?: string }[]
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
    const shown = pdfSafeText(upper ? text.toUpperCase() : text).trim()
    const lines = wrapText(shown, width[e.type]).map((t) => {
      let x = PDF_LEFT
      if (e.type === 'character') x = PDF_LEFT + 158 // ±3,69" dari tepi
      else if (e.type === 'dialogue') x = PDF_LEFT + 72 // 2,5" dari tepi
      else if (e.type === 'parenthetical') x = PDF_LEFT + 115 // ±3,10" dari tepi
      else if (endMark) x = Math.max(PDF_LEFT, (pageW - t.length * PDF_CHAR_W) / 2)
      // FADE IN: pembuka rata kiri di margin; transisi lain rata kanan.
      else if (e.type === 'transition' && !/^FADE IN:?$/i.test(text))
        x = Math.max(PDF_LEFT, right - t.length * PDF_CHAR_W)
      return { x, text: t, elId: e.id }
    })
    entries.push({
      type: e.type,
      elId: e.id,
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
  const pages: { x: number; text: string; elId?: string }[][] = []
  let current: { x: number; text: string; elId?: string }[] = []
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
export interface RevisionPdfOptions {
  /** Label revisi, mis. "Revisi Biru - 28 Desember 2026". */
  label: string
  /** Warna revisi hex, mis. #2E5E8C. */
  hex: string
  /** Id elemen berubah sejak revisi sebelumnya: ditandai bintang. */
  changedIds: Set<string>
}

export function buildScriptPdf(
  title: string,
  author: string,
  elements: ScriptElement[],
  paper: PaperSize,
  revision?: RevisionPdfOptions,
): Blob {
  const pageW = paper === 'A4' ? 595 : 612
  const pageH = paper === 'A4' ? 842 : 792
  const authorName = pdfSafeText(author.trim() || 'Siswa SINEVERSE').trim()

  // Halaman judul standar: judul di tengah ±1/3 halaman (tanpa bold),
  // "ditulis oleh" + nama di bawahnya, kontak kecil kiri bawah
  // (nama penulis + SINEVERSE, tanpa tanggal). Judul/nama sangat
  // panjang di-wrap dan dipotong rapi supaya tidak keluar kertas.
  const titlePage: PdfLine[] = []
  const center = (text: string, y: number) => {
    titlePage.push({ x: Math.max(72, (pageW - text.length * PDF_CHAR_W) / 2), text, y })
  }
  let titleY = Math.round(pageH * (2 / 3))
  for (const t of wrapCapped(pdfSafeText(title.toUpperCase()).trim(), 45, 6)) {
    center(t, titleY)
    titleY -= PDF_LINE_H
  }
  center('ditulis oleh', titleY - PDF_LINE_H * 2)
  let authorY = titleY - PDF_LINE_H * 4
  for (const t of wrapCapped(authorName, 45, 3)) {
    center(t, authorY)
    authorY -= PDF_LINE_H
  }
  // Bila ada label revisi di kanan bawah, kontak dipersempit supaya
  // tidak bertabrakan dengannya.
  const contactWidth = revision
    ? 30
    : Math.floor((pageW - 72 - PDF_LEFT) / PDF_CHAR_W)
  const contactLines = wrapCapped(authorName, contactWidth, 2)
  contactLines.forEach((t, idx) => {
    titlePage.push({ x: PDF_LEFT, text: t, y: 84 + (contactLines.length - idx) * PDF_LINE_H })
  })
  titlePage.push({ x: PDF_LEFT, text: 'SINEVERSE', y: 84 })
  if (revision) {
    const label = wrapCapped(pdfSafeText(revision.label).trim(), 45, 1)[0] ?? ''
    titlePage.push({ x: pageW - 72 - label.length * PDF_CHAR_W, text: label, y: 96 })
  }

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
        `BT /F1 12 Tf 0 0 0 rg ${(pageW - 72 - label.length * PDF_CHAR_W).toFixed(1)} ${pageH - 48} Td (${label}) Tj ET`,
      )
    }
    for (const line of pages[p]) {
      if (!line.text) continue
      // "0 0 0 rg" di SETIAP baris normal: operator warna (rg) adalah
      // state grafis yang bertahan melewati BT/ET, jadi tanpa reset
      // ini semua baris sesudah bintang/header revisi ikut berwarna.
      ops.push(
        `BT /F1 12 Tf 0 0 0 rg ${line.x.toFixed(1)} ${line.y.toFixed(1)} Td (${pdfEscape(line.text)}) Tj ET`,
      )
      if (revision && p >= 1 && line.elId && revision.changedIds.has(line.elId)) {
        // Tanda bintang revisi di margin kanan, warna revisi.
        const hex = revision.hex.replace('#', '')
        const r = (parseInt(hex.slice(0, 2), 16) / 255).toFixed(3)
        const g = (parseInt(hex.slice(2, 4), 16) / 255).toFixed(3)
        const b = (parseInt(hex.slice(4, 6), 16) / 255).toFixed(3)
        ops.push(
          `BT /F1 12 Tf ${r} ${g} ${b} rg ${(pageW - 58).toFixed(1)} ${line.y.toFixed(1)} Td (*) Tj ET`,
        )
      }
    }
    if (revision && p >= 1) {
      const hex = revision.hex.replace('#', '')
      const r = (parseInt(hex.slice(0, 2), 16) / 255).toFixed(3)
      const g = (parseInt(hex.slice(2, 4), 16) / 255).toFixed(3)
      const b = (parseInt(hex.slice(4, 6), 16) / 255).toFixed(3)
      ops.push(
        `BT /F1 10 Tf ${r} ${g} ${b} rg ${PDF_LEFT} ${pageH - 48} Td (${pdfEscape(wrapCapped(pdfSafeText(revision.label).trim(), 60, 1)[0] ?? '')}) Tj ET`,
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

// ------------------------------------------------------------------- sides
/**
 * Sides satu tokoh (bahan latihan pemeran): untuk tiap adegan tempat
 * tokoh itu bicara, ambil Kepala Adegan, satu Aksi terdekat sebelum
 * dialog pertamanya di adegan itu sebagai petunjuk (bila ada), lalu
 * blok-blok tokoh itu saja (Tokoh + Keterangan/Dialog miliknya).
 * Dialog tokoh lain tidak ikut. Nama dicocokkan sebagai nama dasar,
 * jadi "RANI", "rani", dan "RANI (V.O.)" sama. Elemen hasil selalu
 * baru (id baru); babak dipertahankan dari elemen asal. Tokoh yang
 * tidak pernah bicara menghasilkan daftar kosong.
 */
export function sidesElements(elements: ScriptElement[], characterName: string): ScriptElement[] {
  const target = baseCharacterName(characterName)
  if (!target) return []

  // Pecah jadi segmen per adegan; segmen pertama bisa tanpa kepala
  // adegan bila dialog muncul sebelum Kepala Adegan pertama.
  interface Segment {
    heading: ScriptElement | null
    items: ScriptElement[]
  }
  const segments: Segment[] = [{ heading: null, items: [] }]
  for (const e of elements) {
    if (e.type === 'scene') segments.push({ heading: e, items: [] })
    else segments[segments.length - 1].items.push(e)
  }

  const out: ScriptElement[] = []
  for (const segment of segments) {
    const { items } = segment
    // Blok bicara tokoh sasaran: baris Tokoh miliknya yang diikuti
    // Keterangan/Dialog, beserta Keterangan/Dialog berurutan sesudahnya.
    const blocks: { start: number; items: ScriptElement[] }[] = []
    for (let i = 0; i < items.length; i += 1) {
      const e = items[i]
      if (e.type !== 'character' || baseCharacterName(e.text) !== target) continue
      const next = items[i + 1]
      if (!next || (next.type !== 'dialogue' && next.type !== 'parenthetical')) continue
      const block = [e]
      let j = i + 1
      while (
        j < items.length &&
        (items[j].type === 'dialogue' || items[j].type === 'parenthetical')
      ) {
        block.push(items[j])
        j += 1
      }
      blocks.push({ start: i, items: block })
      i = j - 1
    }
    if (blocks.length === 0) continue

    if (segment.heading && segment.heading.text.trim()) {
      out.push(el('scene', segment.heading.text, segment.heading.act))
    }
    // Petunjuk seperlunya: Aksi terdekat sebelum dialog pertama tokoh
    // ini di adegan ini, maksimal satu.
    for (let i = blocks[0].start - 1; i >= 0; i -= 1) {
      if (items[i].type === 'action' && items[i].text.trim()) {
        out.push(el('action', items[i].text, items[i].act))
        break
      }
    }
    for (const block of blocks) {
      for (const e of block.items) out.push(el(e.type, e.text, e.act))
    }
  }
  return out
}

/** PDF sides satu tokoh; judulnya yang membedakan dari naskah utuh. */
export function buildSidesPdf(
  title: string,
  author: string,
  elements: ScriptElement[],
  characterName: string,
  paper: PaperSize,
): Blob {
  return buildScriptPdf(
    `${title} — Sides ${characterName}`,
    author,
    sidesElements(elements, characterName),
    paper,
  )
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
  // Nama penulis sangat panjang dipotong rapi di halaman judul DOCX
  // supaya blok kontak kiri bawah tidak terdorong ke halaman berikut
  // (paragraf Word sendiri sudah me-wrap baris panjang).
  const rawAuthor = author.trim() || 'Siswa SINEVERSE'
  const authorName = rawAuthor.length > 100 ? `${rawAuthor.slice(0, 99).trimEnd()}…` : rawAuthor
  const rawTitle = title.trim()
  const shownTitle = rawTitle.length > 200 ? `${rawTitle.slice(0, 199).trimEnd()}…` : rawTitle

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
  body.push(para(shownTitle.toUpperCase(), 0, { center: true, spaceBefore: 3600, keepNext: true }))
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

interface DocxParagraph {
  text: string
  /** Indentasi kiri absolut dari tepi kertas (twips), margin + w:ind. */
  absLeft: number
  align: string
  style: string
  /** Paragraf ini menutup section (pPr berisi w:sectPr). */
  sectionEnd: boolean
  /** Ada page break di paragraf ini. */
  pageBreak: boolean
  pageBreakBefore: boolean
  leadingTabs: number
}

/**
 * Ekstrak HANYA paragraf <w:p> dari document.xml (bukan seluruh XML):
 * teks run <w:t> digabung berurutan, <w:tab/> dan <w:br/> jadi spasi.
 * Indentasi/jenis paragraf dibaca dari <w:pPr> untuk pemetaan tipe.
 */
function docxParagraphs(xml: string): DocxParagraph[] {
  // Margin kiri section terakhir sebagai acuan absolut; bawaan 1 inci.
  const margins = [...xml.matchAll(/<w:pgMar\b[^>]*\bw:left="(\d+)"/g)]
  const marginLeft = margins.length ? Number(margins[margins.length - 1][1]) : 1440
  const out: DocxParagraph[] = []
  const paraRe = /<w:p(?:\s[^>]*)?\/>|<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>/g
  for (const m of xml.matchAll(paraRe)) {
    const inner = m[1] ?? ''
    const pPr = inner.match(/<w:pPr>([\s\S]*?)<\/w:pPr>/)?.[1] ?? ''
    const indLeft = Number(pPr.match(/<w:ind\b[^>]*\bw:left="(-?\d+)"/)?.[1] ?? 0)
    const align = pPr.match(/<w:jc\b[^>]*\bw:val="([^"]+)"/)?.[1] ?? ''
    const style = pPr.match(/<w:pStyle\b[^>]*\bw:val="([^"]+)"/)?.[1] ?? ''
    let text = ''
    let leadingTabs = 0
    let seenText = false
    const tokenRe =
      /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\s*\/>|<w:br\b[^>]*\/>|<w:cr\s*\/>/g
    for (const t of inner.matchAll(tokenRe)) {
      if (t[1] !== undefined) {
        const decoded = xmlUnescape(t[1])
        if (decoded.trim()) seenText = true
        text += decoded
      } else {
        if (!seenText && t[0].startsWith('<w:tab')) leadingTabs += 1
        text += ' '
      }
    }
    out.push({
      text: text.replace(/\s+/g, ' ').trim(),
      absLeft: marginLeft + indLeft,
      align,
      style,
      sectionEnd: /<w:sectPr[\s>]/.test(pPr),
      pageBreak: /<w:br\b[^>]*w:type="page"/.test(inner),
      pageBreakBefore: /<w:pageBreakBefore[\s/>]/.test(pPr),
      leadingTabs,
    })
  }
  return out
}

const DOCX_STYLE_TYPES: Record<string, ElementType> = {
  sceneheading: 'scene',
  scene: 'scene',
  slugline: 'scene',
  action: 'action',
  character: 'character',
  dialogue: 'dialogue',
  dialog: 'dialogue',
  parenthetical: 'parenthetical',
  transition: 'transition',
  kepalaadegan: 'scene',
  aksi: 'action',
  tokoh: 'character',
  keterangan: 'parenthetical',
  transisi: 'transition',
}

/**
 * Tipe dari indentasi absolut DOCX naskah standar (twips dari tepi
 * kertas): Tokoh ±3,7" (5328), Keterangan ±3,1" (4464), Dialog
 * ±2,5" (3600), sisanya di margin kiri. Ini memetakan ekspor DOCX
 * SINEVERSE sendiri dan template Word naskah lain yang sekaidah.
 */
function docxIndentType(p: DocxParagraph): ElementType | null {
  if (p.absLeft >= 4900) return 'character'
  if (p.absLeft >= 4050) return 'parenthetical'
  if (p.absLeft >= 2900) return 'dialogue'
  if (p.leadingTabs >= 4) return 'character'
  if (p.leadingTabs === 3) return 'parenthetical'
  if (p.leadingTabs === 2) return 'dialogue'
  return null
}

function isDocxSceneText(text: string): boolean {
  return /^(INT\.|EXT\.|INT\/EXT\.|I\/E\.)\s/i.test(text)
}

function isDocxTransitionText(text: string): boolean {
  return (
    /^(FADE IN:|FADE OUT\.?|CUT TO:|DISSOLVE TO:|MATCH CUT TO:|SMASH CUT TO:|JUMP CUT TO:|FADE TO:|WIPE TO:)$/i.test(
      text,
    ) || /^[A-Z][A-Z ]*TO:$/i.test(text)
  )
}

function isDocxCharacterCandidate(text: string): boolean {
  return (
    text.length <= 40 &&
    text === text.toUpperCase() &&
    /[A-Z]/.test(text) &&
    !/[.!?]$/.test(text.replace(/\((?:V\.O\.|O\.S\.|CONT'D)\)$/i, '')) &&
    text.split(/\s+/).length <= 5
  )
}

/**
 * Baca .docx (zip) untuk impor — tanpa pustaka. Hasilnya teks siap
 * parseFountain: halaman judul dibuang (judulnya jadi baris
 * "Title: ..."), tipe elemen dipetakan dari gaya paragraf/indentasi
 * DOCX bila ada, sisanya ditebak dari konteks urutan paragraf
 * (Kepala Adegan, Tokoh huruf kapital diikuti Dialog, Keterangan
 * dalam kurung, Transisi) lalu ditulis sebagai Fountain berpenanda
 * paksa (@ Tokoh, ! Aksi, > Transisi) supaya tipe tidak berubah
 * saat di-parse. Paragraf kosong jadi pemisah, bukan elemen.
 */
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
      return docxToFountain(docxParagraphs(xml))
    }
    pos += 46 + nameLen + extraLen + commentLen
  }
  throw new Error('Isi dokumen Word tidak ditemukan di file ini.')
}

/** Paragraf DOCX -> Fountain berpenanda, halaman judul dibuang. */
function docxToFountain(all: DocxParagraph[]): string {
  let paras = all
  let title: string | null = null
  // Halaman judul: section pertama yang pendek dan memuat penanda
  // "ditulis oleh/written by" atau tanpa Kepala Adegan sama sekali,
  // ditutup section break (ekspor SINEVERSE) atau page break.
  const breakAt = paras.findIndex((p) => p.sectionEnd || p.pageBreak)
  const beforeAt = paras.findIndex((p, idx) => idx > 0 && p.pageBreakBefore)
  const cut =
    breakAt >= 0 && breakAt < paras.length - 1
      ? { headEnd: breakAt + 1, bodyStart: breakAt + 1 }
      : beforeAt > 0
        ? { headEnd: beforeAt, bodyStart: beforeAt }
        : null
  if (cut) {
    const head = paras.slice(0, cut.headEnd).filter((p) => p.text)
    const hasWrittenBy = head.some((p) => /^(ditulis oleh|written by)$/i.test(p.text))
    const hasScene = head.some((p) => isDocxSceneText(p.text))
    if (head.length > 0 && head.length <= 12 && (hasWrittenBy || !hasScene)) {
      title = head[0].text
      paras = paras.slice(cut.bodyStart)
    }
  }
  const filled = paras.filter((p) => p.text)

  // Klasifikasi per paragraf: gaya > indentasi > konteks urutan.
  const types: (ElementType | 'endmark')[] = []
  filled.forEach((p, idx) => {
    const styleType = DOCX_STYLE_TYPES[p.style.toLowerCase().replace(/[^a-z]/g, '')]
    const prev = types[idx - 1]
    const next = filled[idx + 1]
    let type: ElementType | 'endmark'
    if (styleType) {
      type = styleType
    } else if (isEndMark(p.text) && (p.align === 'center' || prev !== 'character')) {
      type = 'endmark'
    } else if (p.align === 'right') {
      type = 'transition'
    } else if (isDocxSceneText(p.text) && p.absLeft < 2900) {
      type = 'scene'
    } else if (isDocxTransitionText(p.text) && p.absLeft < 2900) {
      type = 'transition'
    } else {
      const indentType = docxIndentType(p)
      if (indentType) {
        type = indentType
      } else if (/^\(.*\)$/.test(p.text) && (prev === 'character' || prev === 'dialogue')) {
        type = 'parenthetical'
      } else if (
        prev !== 'character' &&
        prev !== 'parenthetical' &&
        isDocxCharacterCandidate(p.text) &&
        next &&
        !isDocxSceneText(next.text) &&
        !isDocxTransitionText(next.text) &&
        !isEndMark(next.text)
      ) {
        type = 'character'
      } else if (prev === 'character' || prev === 'parenthetical') {
        type = 'dialogue'
      } else {
        type = 'action'
      }
    }
    types.push(type)
  })

  // Tulis Fountain: baris kosong antarblok, Dialog/Keterangan menempel
  // ke Tokoh di atasnya (tanpa baris kosong) seperti kaidah Fountain.
  const out: string[] = []
  if (title) out.push(`Title: ${title}`, '')
  filled.forEach((p, idx) => {
    const type = types[idx]
    const prev = types[idx - 1]
    const attached =
      (type === 'dialogue' || type === 'parenthetical') &&
      (prev === 'character' || prev === 'parenthetical' || prev === 'dialogue')
    if (out.length && !attached) out.push('')
    switch (type) {
      case 'scene':
        out.push(p.text.toUpperCase())
        break
      case 'character':
        out.push(`@${p.text}`)
        break
      case 'parenthetical':
        out.push(/^\(.*\)$/.test(p.text) ? p.text : `(${p.text})`)
        break
      case 'transition':
        out.push(`> ${p.text.toUpperCase()}`)
        break
      case 'endmark':
        out.push(`> ${p.text.toUpperCase()} <`)
        break
      case 'dialogue':
        out.push(p.text)
        break
      default:
        out.push(`!${p.text}`)
    }
  })
  return out.join('\n')
}
