// SINEVERSE — Sertifikat: render + unduh PNG (22 Nov 2026).
//
// ATM (Amati, Tiru, Modifikasi) dari dua referensi yang dikirim Arif:
//  - Completion: bingkai diagonal navy/mint, segel emas, CERTIFICATE OF
//    COMPLETION, 4 kotak syarat (Course/Exam/Practice/Project), pill
//    course, barcode verifikasi Code 39 (pengganti tanda tangan),
//    QR verifikasi kanan bawah (hanya mengodekan tautan; tanpa teks URL).
//  - Mentor: CERTIFICATE OF APPRECIATION, laurel, pill "SINEVERSE
//    Mentor", tanpa kotak syarat, segel berpusat navy, "Given on ..."
//    kiri bawah (tanpa kota hardcode), barcode verifikasi Code 39 di
//    tengah bawah, QR verifikasi kanan bawah (audit 14 Des 2026).
//  - Ujian (exam): desain lama, judul OF COMPETENCY, pil = nama ujian
//    (title/program_name/note), baris kursus + skor di bawah pil —
//    beberapa ujian di kursus sama tampak beda (audit 14 Des 2026).
//  - SMP (13 Des 2026, perintah Founder; master prompt redesign
//    14 Des 2026 mengikuti referensi baru Founder): desain KHUSUS
//    Sineas Cilik — bahasa Indonesia, gelombang teal/hijau tua
//    membentang di tepi atas/bawah berlapis pita mint + emerald,
//    latar off-white, border teal tipis, filmstrip mint samar,
//    badge perisai emerald berlaurel + bintang emas aksen kecil
//    kanan atas, 4 kotak pencapaian (Semua Tugas Terkumpul, Sineas
//    Cilik Selesai, Jurnal Proses Terkumpul, Film Pertama Terkumpul —
//    hanya klaim yang diverifikasi syarat server; angka pertemuan/
//    badge dihapus 14 Des 2026 karena tidak terverifikasi data), pil
//    kursus mint muda. Tanpa Exam Passed, tanpa nilai, tanpa persen;
//    emas hanya aksen kecil bintang/badge. Dipilih lewat
//    args.jenjang === 'smp' (fallback: judul kursus SMP).
//  - Sineas Muda (14 Des 2026, referensi Founder "Harusnya ini"):
//    sertifikat penyelesaian kursus SMA/SMK memakai latar premium
//    hasil generate AI (gelombang teal atas/bawah, filmstrip kiri/
//    kanan, badge perisai emerald ikon filmstrip-play + laurel +
//    pita kanan atas bertuliskan SINEVERSE) + logo wordmark
//    SINEVERSE "LEARN. CREATE. COLLABORATE." di area kosong bawah
//    tengah (antara slogan dan footer verifikasi, perintah Founder
//    14 Des 2026); teks dinamis digambar di atasnya. Panel mint berisi 4
//    pencapaian. Desain ini sertifikat penyelesaian SEMUA kursus:
//    tipe 'academy' (kelulusan Akademi) pilnya "All SINEVERSE
//    Courses" + kalimat "all courses"; tipe 'course' per kursus
//    pilnya nama kursus + kalimat menyebut kursus itu. Jenis
//    sertifikat lain tetap desain lama.
// Teks dokumen SMA/SMK berbahasa Inggris persis seperti referensi; yang berubah
// hanya datanya (nama, course, serial SVS-CRS-... / SVS-MNT-...,
// tanggal terbit).
//
// SATU fungsi render `renderCertificate(canvas, args)` menggambar ke
// canvas apa pun pada ukuran piksel berapa pun (semua koordinat ditulis
// dalam ruang dasar 1754x1240 lalu diskalakan): dipakai untuk pratinjau
// di dalam kartu sertifikat (CertificatesPage) dan untuk unduh PNG
// resolusi penuh 1754x1240 lewat `downloadCertificatePng`.
// Tidak ada dependensi baru: QR dari pustaka `qrcode` yang sudah
// terpasang, font Plus Jakarta Sans sudah dimuat via @fontsource.
import QRCode from 'qrcode'
import { appBaseUrl } from './supabase'
import type { Certificate, GraduationTranscriptRow } from './types'

export const CERT_WIDTH = 1754
export const CERT_HEIGHT = 1240

const NAVY = '#172438'
const NAVY_DARK = '#0E1A2B'
const TEAL = '#16865E'
const TEAL_LIGHT = '#1FA37C'
const MINT = '#A3E6C4'
const MINT_BG = '#DFF5EA'
const MINT_PILL = '#BFEED9'
const MINT_FRAME = '#63C7A5'
const GOLD = '#C9A227'
const GOLD_DARK = '#B8860B'
const MUTED = '#5A6472'
const FONT = '"Plus Jakarta Sans", sans-serif'

export interface RenderCertificateArgs {
  cert: Certificate
  ownerName: string
  courseTitle: string | null
  mentorName: string | null
  /** Jenjang kursus sertifikat ini. 'smp' memakai desain khusus SMP
   *  (bahasa Indonesia, ramah anak); selain itu desain lama. */
  jenjang?: 'smp' | 'sma' | 'smk' | null
  /** Baris transkrip halaman belakang sertifikat kelulusan (academy).
   *  Bila kosong, snapshot di baris sertifikat yang dipakai. */
  graduationRows?: GraduationTranscriptRow[]
  /** Snapshot coretan tanda tangan Founder (data URL) untuk academy. */
  founderSignatureImage?: string | null
  /** Batas lulus ujian kompetensi (competency_exams.passing_score). */
  examPassingScore?: number | null
  /** Tanggal + lokasi acara (events) untuk sertifikat acara. */
  eventStartsAt?: string | null
  eventEndsAt?: string | null
  eventLocation?: string | null
  /** Judul karya pemenang (final_projects.title) untuk sertifikat karya. */
  workTitle?: string | null
}

function verificationLink(cert: Certificate): string {
  // 024: QR di dalam PNG mengodekan URL verifikasi token
  // (?token=<hash>). Fallback ke URL serial hanya bila hash belum ada
  // (baris pra-024 yang belum di-backfill — setelah migrasi 024 semua
  // baris punya hash). appBaseUrl() sudah mencakup segmen
  // /sineverse-web/ dan rute hash (#/).
  if (cert.verification_token_hash) {
    return `${appBaseUrl()}#/sertifikat/verifikasi?token=${cert.verification_token_hash}`
  }
  return `${appBaseUrl()}#/sertifikat/verifikasi?serial=${cert.serial}`
}

/** Teks bersih atau null (string kosong/spasi saja = tidak ada). */
function cleanText(value: string | null | undefined): string | null {
  const t = value?.trim()
  return t ? t : null
}

/** Skor dari teks bebas ("Skor: 92", "score 87.5") bila kolom score kosong. */
function scoreFromText(value: string | null | undefined): number | null {
  const m = value?.match(/(?:skor|score|nilai)\s*[:=]?\s*(\d{1,3}(?:[.,]\d+)?)/i)
  if (!m) return null
  const n = Number(m[1].replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

/** Skor sertifikat: kolom score, fallback teks note/achievement. */
function certScore(cert: Certificate): number | null {
  if (cert.score !== null && cert.score !== undefined && Number.isFinite(cert.score)) {
    return cert.score
  }
  return scoreFromText(cert.note) ?? scoreFromText(cert.achievement_description)
}

function formatScore(score: number): string {
  const shown = Number.isInteger(score) ? String(score) : score.toFixed(1)
  return score >= 0 && score <= 100 ? `${shown} / 100` : shown
}

/**
 * Nama ujian kompetensi, defensif terhadap kolom yang dipakai server:
 * title → program_name → note pendek → achievement_description pendek →
 * nama kursus (baris lama). Fragmen "Skor: NN" dibuang dari nama.
 */
function examTitleFor(cert: Certificate, courseTitle: string | null): string {
  const short = (v: string | null | undefined): string | null => {
    const t = cleanText(v)?.replace(/[\s·|,-]*(?:skor|score|nilai)\s*[:=]?\s*\d{1,3}(?:[.,]\d+)?\s*$/i, '').trim()
    return t && t.length <= 90 ? t : null
  }
  return (
    cleanText(cert.title) ??
    cleanText(cert.program_name) ??
    short(cert.note) ??
    short(cert.achievement_description) ??
    cleanText(courseTitle) ??
    'SINEVERSE Competency Exam'
  )
}

/** Kata bilangan Inggris untuk jumlah kursus (1–20), selain itu numeral. */
function englishCount(n: number): string {
  const words = [
    'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight',
    'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen',
    'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty',
  ]
  return Number.isInteger(n) && n >= 0 && n < words.length ? words[n] : String(n)
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Gagal memuat gambar QR.'))
    img.src = src
  })
}

/** Bagi teks menjadi baris-baris yang muat dalam maxWidth. */
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width <= maxWidth || !line) {
      line = test
    } else {
      lines.push(line)
      line = word
    }
  }
  if (line) lines.push(line)
  return lines
}

/** Lebar teks dengan spasi antar huruf (tracking) manual. */
function trackedWidth(ctx: CanvasRenderingContext2D, text: string, tracking: number): number {
  let w = 0
  for (const ch of text) w += ctx.measureText(ch).width + tracking
  return w - tracking
}

/** Gambar teks ber-tracking, rata kiri/tengah/kanan pada posisi x. */
function drawTracked(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  tracking: number,
  align: 'left' | 'center' | 'right',
): void {
  const w = trackedWidth(ctx, text, tracking)
  const startX = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x
  const prevAlign = ctx.textAlign
  ctx.textAlign = 'left'
  let cx = startX
  for (const ch of text) {
    ctx.fillText(ch, cx, y)
    cx += ctx.measureText(ch).width + tracking
  }
  ctx.textAlign = prevAlign
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.arcTo(x + w, y, x + w, y + r, r)
  ctx.lineTo(x + w, y + h - r)
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r)
  ctx.lineTo(x + r, y + h)
  ctx.arcTo(x, y + h, x, y + h - r, r)
  ctx.lineTo(x, y + r)
  ctx.arcTo(x, y, x + r, y, r)
  ctx.closePath()
}

/** Garis tebal diagonal (pita) dari (x1,y1) ke (x2,y2). */
function stripe(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width: number,
): void {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineCap = 'butt'
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
  ctx.restore()
}

// ---------------------------------------------------------------------------
// Bingkai + latar
// ---------------------------------------------------------------------------

/** Motif latar yang sangat samar: film strip kiri, kamera video kanan. */
function drawBackgroundMotifs(ctx: CanvasRenderingContext2D): void {
  ctx.save()
  // Film strip: pita miring di kiri dengan bingkai film + lubang sprocket.
  ctx.translate(110, 600)
  ctx.rotate(-0.30)
  ctx.strokeStyle = 'rgba(140, 165, 195, 0.22)'
  ctx.fillStyle = 'rgba(190, 208, 226, 0.07)'
  ctx.lineWidth = 3
  roundRectPath(ctx, -280, -70, 620, 140, 12)
  ctx.fill()
  ctx.stroke()
  // Bingkai film di tengah pita.
  ctx.strokeStyle = 'rgba(140, 165, 195, 0.22)'
  ctx.lineWidth = 2.5
  for (let i = 0; i < 4; i++) {
    const x = -232 + i * 132
    roundRectPath(ctx, x, -34, 100, 68, 6)
    ctx.stroke()
  }
  // Lubang sprocket atas + bawah.
  ctx.fillStyle = 'rgba(140, 165, 195, 0.22)'
  for (let i = 0; i < 9; i++) {
    const x = -252 + i * 62
    roundRectPath(ctx, x, -58, 34, 16, 4)
    ctx.fill()
    roundRectPath(ctx, x, 42, 34, 16, 4)
    ctx.fill()
  }
  ctx.restore()

  // Kamera video: siluet geometris di kanan (badan + lensa + viewfinder).
  ctx.save()
  ctx.translate(1490, 810)
  ctx.fillStyle = 'rgba(140, 165, 195, 0.09)'
  ctx.strokeStyle = 'rgba(140, 165, 195, 0.14)'
  ctx.lineWidth = 3
  // Badan kamera.
  roundRectPath(ctx, -170, -95, 300, 190, 20)
  ctx.fill()
  ctx.stroke()
  // Laras lensa menonjol ke kanan.
  roundRectPath(ctx, 110, -48, 62, 96, 10)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(172, 0, 32, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(172, 0, 16, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(140, 165, 195, 0.14)'
  ctx.fill()
  // Viewfinder kiri atas + pegangan atas: menempel pada badan (tumpang
  // tindih ~15px) supaya tidak terlihat melayang terpisah.
  ctx.fillStyle = 'rgba(140, 165, 195, 0.09)'
  roundRectPath(ctx, -170, -112, 95, 42, 8)
  ctx.fill()
  ctx.stroke()
  roundRectPath(ctx, -45, -108, 115, 28, 8)
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

/** Sudut navy + pita diagonal mint/teal + bingkai tipis mint. */
function drawFrame(ctx: CanvasRenderingContext2D): void {
  ctx.save()
  ctx.fillStyle = NAVY
  // Segitiga sudut: kiri atas, kanan atas, kiri bawah, kanan bawah.
  // Sudut bawah dibuat kecil seperti referensi supaya barcode, tanggal,
  // dan keterangan QR tidak tertutup navy.
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(760, 0)
  ctx.lineTo(0, 300)
  ctx.closePath()
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(CERT_WIDTH, 0)
  ctx.lineTo(1010, 0)
  ctx.lineTo(CERT_WIDTH, 260)
  ctx.closePath()
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(0, CERT_HEIGHT)
  ctx.lineTo(0, 1113)
  ctx.lineTo(280, CERT_HEIGHT)
  ctx.closePath()
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(CERT_WIDTH, CERT_HEIGHT)
  ctx.lineTo(CERT_WIDTH, 1000)
  ctx.lineTo(1500, CERT_HEIGHT)
  ctx.closePath()
  ctx.fill()

  // Pita diagonal di dalam tiap sudut navy (mint lebar + teal tipis).
  // Pita kiri atas digeser supaya tidak memotong tagline merek;
  // pita kanan atas dimulai di bawah "Certificate No.".
  stripe(ctx, 700, 10, 240, 205, MINT, 34)
  stripe(ctx, 730, 30, 250, 195, TEAL_LIGHT, 20)
  stripe(ctx, 1340, 110, 1720, 248, MINT, 34)
  stripe(ctx, 1400, 110, CERT_WIDTH, 260, TEAL_LIGHT, 20)
  stripe(ctx, 0, 1157, 184, CERT_HEIGHT, MINT, 34)
  stripe(ctx, 0, 1195, 99, CERT_HEIGHT, TEAL_LIGHT, 20)
  stripe(ctx, CERT_WIDTH, 1062, 1566, CERT_HEIGHT, MINT, 34)
  stripe(ctx, CERT_WIDTH, 1110, 1616, CERT_HEIGHT, TEAL_LIGHT, 20)

  // Bingkai tipis mint di dalam.
  ctx.strokeStyle = MINT_FRAME
  ctx.lineWidth = 2
  ctx.strokeRect(40, 40, CERT_WIDTH - 80, CERT_HEIGHT - 80)
  ctx.restore()
}

/** Logo play-triangle SINEVERSE (kiri atas, di atas sudut navy). */
function drawBrand(ctx: CanvasRenderingContext2D): void {
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#2BB673'
  ctx.lineWidth = 9
  ctx.beginPath()
  ctx.moveTo(60, 40)
  ctx.lineTo(140, 80)
  ctx.lineTo(60, 120)
  ctx.closePath()
  ctx.stroke()
  ctx.fillStyle = MINT
  ctx.beginPath()
  ctx.moveTo(84, 62)
  ctx.lineTo(84, 98)
  ctx.lineTo(112, 80)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#FFFFFF'
  ctx.textAlign = 'left'
  ctx.font = `700 36px ${FONT}`
  ctx.fillText('S I N E V E R S E', 160, 88)
  ctx.font = `400 14px ${FONT}`
  drawTracked(ctx, 'LEARN. CREATE. COLLABORATE.', 162, 114, 1, 'left')
  ctx.restore()
}

/** "Certificate No. <serial>" kanan atas + garis bawah.
 *  Di referensi teks ini berwarna PUTIH di atas sudut navy. */
function drawCertNo(ctx: CanvasRenderingContext2D, serial: string): void {
  ctx.save()
  ctx.textAlign = 'right'
  ctx.fillStyle = '#FFFFFF'
  ctx.font = `700 22px ${FONT}`
  const serialW = ctx.measureText(serial).width
  ctx.font = `400 22px ${FONT}`
  const labelW = ctx.measureText('Certificate No. ').width
  ctx.fillText('Certificate No. ', 1670 - serialW, 84)
  ctx.font = `700 22px ${FONT}`
  ctx.fillText(serial, 1670, 84)
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(1670 - labelW - serialW, 100)
  ctx.lineTo(1670, 100)
  ctx.stroke()
  ctx.restore()
}

// ---------------------------------------------------------------------------
// Segel emas + laurel + tanda tangan
// ---------------------------------------------------------------------------

/** Roset bergerigi emas. */
function drawRosette(ctx: CanvasRenderingContext2D, cx: number, cy: number, rOuter: number): void {
  ctx.save()
  ctx.beginPath()
  const n = 28
  for (let i = 0; i <= n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2
    const r = i % 2 === 0 ? rOuter : rOuter - 12
    const x = cx + Math.cos(a) * r
    const y = cy + Math.sin(a) * r
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  const grad = ctx.createRadialGradient(cx - 20, cy - 25, 10, cx, cy, rOuter)
  grad.addColorStop(0, '#F9DE7C')
  grad.addColorStop(0.55, '#E9B949')
  grad.addColorStop(1, '#C9930A')
  ctx.fillStyle = grad
  ctx.fill()
  ctx.strokeStyle = '#A87B0A'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.restore()
}

/** Dua pita navy di bawah segel. */
function drawRibbons(ctx: CanvasRenderingContext2D, cx: number, topY: number): void {
  ctx.save()
  const ribbons = [
    { x0: cx - 58, x1: cx - 8 },
    { x0: cx + 8, x1: cx + 58 },
  ]
  for (const rb of ribbons) {
    const midX = (rb.x0 + rb.x1) / 2
    const y1 = topY + 118
    ctx.fillStyle = NAVY
    ctx.beginPath()
    ctx.moveTo(rb.x0, topY)
    ctx.lineTo(rb.x1, topY)
    ctx.lineTo(rb.x1 - 6, y1)
    ctx.lineTo(midX, y1 - 24)
    ctx.lineTo(rb.x0 + 6, y1)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = MINT
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(midX, topY + 6)
    ctx.lineTo(midX, y1 - 28)
    ctx.stroke()
  }
  ctx.restore()
}

/** Daun runcing untuk laurel: bentuk lensa dari pangkal ke ujung. */
function drawLeaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  len: number,
  wid: number,
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(len * 0.45, -wid, len, 0)
  ctx.quadraticCurveTo(len * 0.45, wid, 0, 0)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/**
 * Cabang laurel di sepanjang busur: tangkai tipis + daun runcing yang
 * menempel bergantian di kiri/kanan tangkai dan mengarah ke ujung cabang
 * (seperti referensi), bukan rantai elips.
 */
function drawLaurelArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fromAngle: number,
  toAngle: number,
  leaves: number,
  color: string,
  leafLen: number,
  leafWid: number,
  stemWidth = 2,
): void {
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = stemWidth
  ctx.beginPath()
  ctx.arc(cx, cy, r, fromAngle, toAngle)
  ctx.stroke()
  const dir = toAngle > fromAngle ? 1 : -1
  for (let i = 0; i < leaves; i++) {
    const a = fromAngle + ((toAngle - fromAngle) * i) / (leaves - 1)
    const px = cx + Math.cos(a) * r
    const py = cy + Math.sin(a) * r
    // Arah daun: searah singgung busur, dimiringkan bergantian ±37°.
    const tangent = a + (Math.PI / 2) * dir
    const tilt = (i % 2 === 0 ? 0.65 : -0.65) * dir
    drawLeaf(ctx, px, py, tangent + tilt, leafLen, leafWid)
  }
  ctx.restore()
}

/**
 * Karangan bunga (wreath) di dalam segel: dua cabang padat yang simetris,
 * mengikuti referensi — daun besar, rapat, berjarak merata, mengapit isi
 * segel. Cabang berhenti di ~9:30 dan ~2:30: bagian bawah lingkaran
 * sengaja kosong lebar supaya daun TIDAK menyentuh teks di bawahnya
 * ("SINEVERSE" / "APPRECIATION") — daun paling bawah harus bersih dari
 * semua huruf.
 */
function drawSealWreath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color: string,
): void {
  // Cabang berhenti di ~9:30 dan ~2:30: bagian bawah lingkaran tetap
  // kosong seperti referensi (teks di bawah tidak tertutup daun).
  drawLaurelArc(ctx, cx, cy, 64, Math.PI * 0.88, Math.PI * 1.13, 10, color, 26, 8)
  drawLaurelArc(ctx, cx, cy, 64, Math.PI * 0.12, -Math.PI * 0.13, 10, color, 26, 8)
}

/** Segel emas kanan atas; variant 'mentor' memakai lingkaran tengah navy. */
function drawSeal(ctx: CanvasRenderingContext2D, variant: 'completion' | 'mentor'): void {
  const cx = 1505
  const cy = 262
  drawRibbons(ctx, cx, 356)
  drawRosette(ctx, cx, cy, 112)

  ctx.save()
  if (variant === 'completion') {
    const grad = ctx.createRadialGradient(cx - 15, cy - 20, 8, cx, cy, 92)
    grad.addColorStop(0, '#F9DE7C')
    grad.addColorStop(1, '#E9B949')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(cx, cy, 92, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = GOLD_DARK
    ctx.lineWidth = 2
    ctx.stroke()
    // Cincin tipis di dalam lingkaran (seperti referensi).
    ctx.strokeStyle = GOLD_DARK
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(cx, cy, 80, 0, Math.PI * 2)
    ctx.stroke()
    // Karangan bunga laurel padat di dalam lingkaran, mengapit segitiga play
    // (seperti referensi: dua cabang simetris, daun besar dan rapat).
    drawSealWreath(ctx, cx, cy, GOLD_DARK)
    // Segitiga play: outline tebal + segitiga kecil terisi di dalam
    // (seperti referensi), bukan segitiga padat.
    ctx.strokeStyle = NAVY
    ctx.lineWidth = 7
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(cx - 20, cy - 40)
    ctx.lineTo(cx - 20, cy + 8)
    ctx.lineTo(cx + 26, cy - 16)
    ctx.closePath()
    ctx.stroke()
    ctx.fillStyle = NAVY
    ctx.beginPath()
    ctx.moveTo(cx - 12, cy - 28)
    ctx.lineTo(cx - 12, cy - 4)
    ctx.lineTo(cx + 11, cy - 16)
    ctx.closePath()
    ctx.fill()
    ctx.textAlign = 'center'
    ctx.font = `700 17px ${FONT}`
    ctx.fillText('SINEVERSE', cx, cy + 44)
  } else {
    const grad = ctx.createRadialGradient(cx - 15, cy - 20, 8, cx, cy, 92)
    grad.addColorStop(0, '#22344F')
    grad.addColorStop(1, NAVY_DARK)
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(cx, cy, 92, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = GOLD
    ctx.lineWidth = 2
    ctx.stroke()
    // Cincin tipis di dalam lingkaran navy (seperti referensi).
    ctx.strokeStyle = GOLD
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(cx, cy, 80, 0, Math.PI * 2)
    ctx.stroke()
    // Segitiga play emas di atas: outline tebal + segitiga kecil terisi
    // di dalam (seperti referensi).
    ctx.strokeStyle = GOLD
    ctx.lineWidth = 5
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(cx - 15, cy - 66)
    ctx.lineTo(cx + 15, cy - 66)
    ctx.lineTo(cx, cy - 36)
    ctx.closePath()
    ctx.stroke()
    ctx.fillStyle = GOLD
    ctx.beginPath()
    ctx.moveTo(cx - 8, cy - 61)
    ctx.lineTo(cx + 8, cy - 61)
    ctx.lineTo(cx, cy - 46)
    ctx.closePath()
    ctx.fill()
    // Karangan bunga laurel emas padat di dalam lingkaran (seperti
    // referensi: dua cabang simetris, daun besar dan rapat).
    drawSealWreath(ctx, cx, cy, GOLD)
    // Teks diperkecil + dinaikkan supaya "APPRECIATION" tidak lagi
    // menempel tepi lingkaran navy (dulu 17px di cy+48, tali busur
    // di titik itu hanya ~147px sementara teks ~160px).
    ctx.fillStyle = '#F6D365'
    ctx.textAlign = 'center'
    ctx.font = `700 17px ${FONT}`
    ctx.fillText('SINEVERSE', cx, cy - 2)
    // Garis tipis emas antara SINEVERSE dan MENTOR (seperti referensi).
    ctx.strokeStyle = GOLD
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(cx - 38, cy + 8)
    ctx.lineTo(cx + 38, cy + 8)
    ctx.stroke()
    ctx.font = `700 16px ${FONT}`
    ctx.fillText('MENTOR', cx, cy + 22)
    ctx.font = `700 13px ${FONT}`
    ctx.fillText('APPRECIATION', cx, cy + 44)
    // Bintang emas kecil.
    drawStar(ctx, cx, cy + 64, 7, GOLD)
  }
  ctx.restore()
}

/** Bintang 5 sudut. */
function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string | CanvasGradient): void {
  ctx.save()
  ctx.fillStyle = color
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2
    const rad = i % 2 === 0 ? r : r * 0.45
    const x = cx + Math.cos(a) * rad
    const y = cy + Math.sin(a) * rad
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/** Cabang laurel besar mengapit judul (sertifikat mentor): ranting
 *  laurel asli — daun runcing di sepanjang tangkai — seperti referensi. */
function drawTitleLaurel(ctx: CanvasRenderingContext2D, mirror: boolean): void {
  const arcCx = mirror ? 1235 : 520
  const arcCy = 262
  const r = 115
  if (mirror) {
    drawLaurelArc(ctx, arcCx, arcCy, r, -Math.PI * 0.42, Math.PI * 0.42, 9, TEAL, 36, 7.5)
  } else {
    drawLaurelArc(ctx, arcCx, arcCy, r, Math.PI * 0.58, Math.PI * 1.42, 9, TEAL, 36, 7.5)
  }
}

/**
 * Barcode Code 39 (tanpa dependensi baru): mengodekan serial sertifikat
 * (huruf besar + angka + tanda hubung) agar bisa dipindai. Pola 9 elemen
 * per karakter (5 bar, 4 spasi; 3 lebar + 6 sempit), rasio lebar 3:1,
 * diawali dan diakhiri karakter start/stop '*'. Elemen genap = bar.
 */
const CODE39: Record<string, string> = {
  '0': '000110100',
  '1': '100100001',
  '2': '001100001',
  '3': '101100000',
  '4': '000110001',
  '5': '100110000',
  '6': '001110000',
  '7': '000100101',
  '8': '100100100',
  '9': '001100100',
  A: '100001001',
  B: '001001001',
  C: '101001000',
  D: '000011001',
  E: '100011000',
  F: '001011000',
  G: '000001101',
  H: '100001100',
  I: '001001100',
  J: '000011100',
  K: '100000011',
  L: '001000011',
  M: '101000010',
  N: '000010011',
  O: '100010010',
  P: '001010010',
  Q: '000000111',
  R: '100000110',
  S: '001000110',
  T: '000010110',
  U: '110000001',
  V: '011000001',
  W: '111000000',
  X: '010010001',
  Y: '110010000',
  Z: '011010000',
  '-': '010000101',
  '.': '110000100',
  ' ': '011000100',
  '*': '010010100',
  $: '010101000',
  '/': '010100010',
  '+': '010001010',
  '%': '000101010',
}

/**
 * Gambar barcode Code 39 dari `text` (serial sertifikat), rata tengah di
 * cx: label "Verification Code" di atas, bar di tengah, serial terbaca
 * manusia di bawah bar. Mengembalikan baseline bawah (serial).
 */
function drawBarcode(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  topY: number,
  barHeight: number,
  label = 'Verification Code',
): number {
  const narrow = 1.1
  const wide = narrow * 3
  // P15 (audit 23 Nov 2026): barcode mengodekan string yang SAMA dengan
  // yang tercetak di bawahnya. Huruf kecil dinormalisasi ke kapital
  // (Code 39 tidak punya huruf kecil); karakter di luar alfabet Code 39
  // dilempar — diam-diam melewatinya membuat barcode mengodekan string
  // yang berbeda dari serial yang tercetak.
  const encoded = text.toUpperCase()
  for (const ch of encoded) {
    if (!CODE39[ch]) {
      throw new Error(
        `Nomor serial sertifikat mengandung karakter yang tidak didukung barcode Code 39: "${ch}".`,
      )
    }
  }
  const data = `*${encoded}*`
  let total = 0
  for (const ch of data) {
    const pat = CODE39[ch]
    if (!pat) continue
    for (let i = 0; i < 9; i++) total += pat[i] === '1' ? wide : narrow
    total += narrow
  }
  total -= narrow

  ctx.save()
  ctx.textAlign = 'center'
  ctx.fillStyle = MUTED
  ctx.font = `400 16px ${FONT}`
  ctx.fillText(label, cx, topY + 16)

  ctx.fillStyle = NAVY
  let x = cx - total / 2
  const barTop = topY + 28
  for (const ch of data) {
    const pat = CODE39[ch]
    if (!pat) continue
    for (let i = 0; i < 9; i++) {
      const w = pat[i] === '1' ? wide : narrow
      if (i % 2 === 0) ctx.fillRect(x, barTop, w, barHeight)
      x += w
    }
    x += narrow
  }

  ctx.font = `700 20px ${FONT}`
  // Cetak string yang sama dengan yang di-barcode (sudah dinormalisasi ke kapital).
  ctx.fillText(encoded, cx, barTop + barHeight + 28)
  ctx.restore()
  return barTop + barHeight + 28
}

/**
 * Baris petunjuk verifikasi di bawah blok barcode/QR — tanpa URL apa pun
 * (tautan GitHub Pages tidak pernah dicetak di sertifikat). Barcode hanya
 * menampilkan nomor serial, jadi pemeriksa perlu tahu kode itu untuk apa.
 * Completion: maks. lebar 800px supaya tidak menyentuh barcode kiri
 * maupun keterangan QR kanan; baris terakhir di `lastBaseline`, baris
 * sebelumnya naik 28px. Mentor: satu baris di bawah barcode tengah.
 */
function drawVerifyInstruction(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  lastBaseline: number,
): void {
  ctx.save()
  ctx.textAlign = 'center'
  ctx.fillStyle = NAVY
  ctx.font = `400 19px ${FONT}`
  const lines = wrapText(ctx, text, maxWidth)
  const startY = lastBaseline - (lines.length - 1) * 28
  lines.forEach((line, i) => ctx.fillText(line, CERT_WIDTH / 2, startY + i * 28))
  ctx.restore()
}

// ---------------------------------------------------------------------------
// Ikon kotak syarat (completion)
// ---------------------------------------------------------------------------

function drawIconCourse(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.save()
  ctx.fillStyle = TEAL
  roundRectPath(ctx, cx - 30 * s, cy - 30 * s, 60 * s, 60 * s, 12 * s)
  ctx.fill()
  ctx.fillStyle = '#FFFFFF'
  ctx.beginPath()
  ctx.moveTo(cx - 10 * s, cy - 14 * s)
  ctx.lineTo(cx - 10 * s, cy + 14 * s)
  ctx.lineTo(cx + 16 * s, cy)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawIconExam(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.save()
  ctx.fillStyle = '#FFFFFF'
  ctx.strokeStyle = TEAL
  ctx.lineWidth = 3 * s
  roundRectPath(ctx, cx - 22 * s, cy - 24 * s, 44 * s, 54 * s, 6 * s)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = TEAL
  roundRectPath(ctx, cx - 10 * s, cy - 31 * s, 20 * s, 12 * s, 4 * s)
  ctx.fill()
  ctx.strokeStyle = NAVY
  ctx.lineWidth = 3.5 * s
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(cx - 12 * s, cy - 4 * s)
  ctx.lineTo(cx - 2 * s, cy + 6 * s)
  ctx.lineTo(cx + 14 * s, cy - 14 * s)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(cx - 12 * s, cy + 14 * s)
  ctx.lineTo(cx + 12 * s, cy + 14 * s)
  ctx.stroke()
  ctx.restore()
}

function drawIconPractice(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.save()
  ctx.fillStyle = TEAL
  roundRectPath(ctx, cx - 26 * s, cy - 12 * s, 52 * s, 36 * s, 5 * s)
  ctx.fill()
  ctx.save()
  ctx.translate(cx, cy - 20 * s)
  ctx.rotate(-0.12)
  ctx.fillStyle = NAVY
  roundRectPath(ctx, -26 * s, -8 * s, 52 * s, 16 * s, 4 * s)
  ctx.fill()
  ctx.fillStyle = '#FFFFFF'
  for (let i = 0; i < 3; i++) {
    ctx.save()
    ctx.translate((-19 + i * 16) * s, 0)
    ctx.rotate(0.5)
    ctx.fillRect(-3.5 * s, -8 * s, 7 * s, 16 * s)
    ctx.restore()
  }
  ctx.restore()
  ctx.fillStyle = '#FFFFFF'
  ctx.beginPath()
  ctx.arc(cx - 12 * s, cy + 6 * s, 3 * s, 0, Math.PI * 2)
  ctx.arc(cx + 12 * s, cy + 6 * s, 3 * s, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawIconProject(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.save()
  ctx.fillStyle = TEAL
  ctx.beginPath()
  ctx.moveTo(cx - 20 * s, cy - 26 * s)
  ctx.lineTo(cx + 20 * s, cy - 26 * s)
  ctx.quadraticCurveTo(cx + 18 * s, cy + 2 * s, cx, cy + 6 * s)
  ctx.quadraticCurveTo(cx - 18 * s, cy + 2 * s, cx - 20 * s, cy - 26 * s)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = TEAL
  ctx.lineWidth = 4 * s
  ctx.beginPath()
  ctx.arc(cx - 22 * s, cy - 14 * s, 9 * s, Math.PI * 0.5, Math.PI * 1.5, true)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx + 22 * s, cy - 14 * s, 9 * s, -Math.PI * 0.5, Math.PI * 0.5)
  ctx.stroke()
  ctx.fillRect(cx - 3 * s, cy + 6 * s, 6 * s, 12 * s)
  ctx.fillRect(cx - 14 * s, cy + 18 * s, 28 * s, 6 * s)
  ctx.restore()
}

/** Empat kotak syarat: Course/Exam/Practice/Project. */
function drawRequirementBoxes(ctx: CanvasRenderingContext2D, y: number, boxH: number): void {
  const boxes = [
    { label: 'Course', sub: 'Completed', icon: drawIconCourse },
    { label: 'Exam', sub: 'Passed', icon: drawIconExam },
    { label: 'Practice', sub: 'Completed', icon: drawIconPractice },
    { label: 'Project', sub: 'Submitted', icon: drawIconProject },
  ]
  const boxW = 240
  const gap = 30
  const x0 = (CERT_WIDTH - (boxes.length * boxW + (boxes.length - 1) * gap)) / 2
  boxes.forEach((b, i) => {
    const x = x0 + i * (boxW + gap)
    const cx = x + boxW / 2
    ctx.save()
    ctx.fillStyle = MINT_BG
    ctx.strokeStyle = '#BFE8D4'
    ctx.lineWidth = 1.5
    roundRectPath(ctx, x, y, boxW, boxH, 24)
    ctx.fill()
    ctx.stroke()
    b.icon(ctx, cx, y + boxH * 0.35, 1)
    ctx.fillStyle = NAVY
    ctx.textAlign = 'center'
    ctx.font = `700 26px ${FONT}`
    ctx.fillText(b.label, cx, y + boxH * 0.74)
    ctx.fillStyle = MUTED
    ctx.font = `400 22px ${FONT}`
    ctx.fillText(b.sub, cx, y + boxH * 0.91)
    ctx.restore()
  })
  // Pembatas tipis antar kotak seperti referensi.
  ctx.save()
  ctx.strokeStyle = TEAL
  ctx.lineWidth = 2
  for (let i = 1; i < boxes.length; i++) {
    const x = x0 + i * (boxW + gap) - gap / 2
    ctx.beginPath()
    ctx.moveTo(x, y + 30)
    ctx.lineTo(x, y + boxH - 30)
    ctx.stroke()
  }
  ctx.restore()
}

/** Gambar satu baris kaya (segmen tebal/normal) rata tengah. */
function drawRichLine(
  ctx: CanvasRenderingContext2D,
  segments: { text: string; bold: boolean }[],
  cx: number,
  y: number,
  fontSize: number,
): void {
  const widths = segments.map((seg) => {
    ctx.font = `${seg.bold ? 700 : 400} ${fontSize}px ${FONT}`
    return ctx.measureText(seg.text).width
  })
  const total = widths.reduce((a, b) => a + b, 0)
  let x = cx - total / 2
  const prevAlign = ctx.textAlign
  ctx.textAlign = 'left'
  segments.forEach((seg, i) => {
    ctx.font = `${seg.bold ? 700 : 400} ${fontSize}px ${FONT}`
    ctx.fillText(seg.text, x, y)
    x += widths[i]
  })
  ctx.textAlign = prevAlign
}

/**
 * Offset tengah-TINTA sebuah baris teks pada font aktif: canvas
 * memusatkan lebar advance (termasuk side bearing), sementara mata
 * menilai tengah dari tinta yang terlihat. Untuk "Rizky Pratama" pada
 * Plus Jakarta Sans 700, bearing kiri "R" (~7px) jauh lebih besar dari
 * bearing kanan "a" (~1px), sehingga tinta bergeser +3px ke kanan walau
 * advance-nya sudah tepat di tengah. Diukur lewat canvas lepas layar
 * supaya hasilnya benar pada font apa pun; gagal ukur → 0 (kembali ke
 * pemusatan advance).
 */
function inkCenterOffset(ctx: CanvasRenderingContext2D, text: string): number {
  try {
    const m = document.createElement('canvas').getContext('2d')
    if (!m) return 0
    const W = 1600
    const H = 220
    m.canvas.width = W
    m.canvas.height = H
    m.font = ctx.font
    m.textAlign = 'center'
    m.textBaseline = 'alphabetic'
    m.fillStyle = '#000'
    m.fillText(text, W / 2, 140)
    const data = m.getImageData(0, 0, W, H).data
    let lo = W
    let hi = -1
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 10) {
        const x = (i / 4) % W
        if (x < lo) lo = x
        if (x > hi) hi = x
      }
    }
    if (hi < 0) return 0
    return (lo + hi) / 2 - W / 2
  } catch {
    return 0
  }
}

/** Nama penerima (mengecil bila panjang), mengembalikan baseline
 *  BARIS TERAKHIR (bukan bawah kotak font) supaya garis teal di bawah
 *  nama bisa duduk rapat seperti referensi (~52px di bawah baseline).
 *  Tiap baris dipusatkan pada TINTA-nya (bukan advance), supaya nama
 *  benar-benar di tengah secara visual apa pun font-nya. */
function drawRecipientName(ctx: CanvasRenderingContext2D, ownerName: string, startY: number): number {
  ctx.save()
  ctx.fillStyle = NAVY
  ctx.textAlign = 'center'
  let size = 96
  let lines: string[] = [ownerName]
  for (const s of [96, 84, 72, 60]) {
    ctx.font = `700 ${s}px ${FONT}`
    lines = wrapText(ctx, ownerName, 1250)
    size = s
    if (lines.length <= 2) break
  }
  let y = startY
  let lastBaseline = startY
  for (const line of lines) {
    const offset = inkCenterOffset(ctx, line)
    ctx.fillText(line, CERT_WIDTH / 2 - offset, y)
    lastBaseline = y
    y += size + 8
  }
  ctx.restore()
  return lastBaseline
}


// ---------------------------------------------------------------------------
// Desain khusus SMP (13 Des 2026): bahasa Indonesia, ramah anak.
// Beda total dari SMA/SMK: bingkai membulat navy/mint, bintang-bintang,
// segel perisai bintang, 4 kotak pencapaian. Tanpa nilai/persen/ujian.
// ---------------------------------------------------------------------------

function formatDateId(value: string): string {
  return new Date(value).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  })
}

/** Bintang kilau 4 titik (pengganti bintang emas referensi). */
function drawSparkle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  ctx.save()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(cx, cy - r)
  ctx.quadraticCurveTo(cx, cy, cx + r, cy)
  ctx.quadraticCurveTo(cx, cy, cx, cy + r)
  ctx.quadraticCurveTo(cx, cy, cx - r, cy)
  ctx.quadraticCurveTo(cx, cy, cx, cy - r)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/** Filmstrip samar miring (sisi kiri/kanan seperti referensi). */
function drawSmpFilmstrip(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  len: number,
): void {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(angle)
  ctx.strokeStyle = 'rgba(22, 134, 94, 0.20)'
  ctx.fillStyle = 'rgba(223, 245, 234, 0.35)'
  ctx.lineWidth = 3
  roundRectPath(ctx, -len / 2, -62, len, 124, 14)
  ctx.fill()
  ctx.stroke()
  ctx.lineWidth = 2.5
  const frames = Math.floor(len / 128)
  for (let i = 0; i < frames; i++) {
    const x = -len / 2 + 26 + i * 128
    roundRectPath(ctx, x, -30, 96, 60, 7)
    ctx.stroke()
  }
  ctx.fillStyle = 'rgba(22, 134, 94, 0.20)'
  const holes = Math.floor(len / 58)
  for (let i = 0; i < holes; i++) {
    const x = -len / 2 + 18 + i * 58
    roundRectPath(ctx, x, -52, 30, 14, 4)
    ctx.fill()
    roundRectPath(ctx, x, 38, 30, 14, 4)
    ctx.fill()
  }
  ctx.restore()
}

/**
 * Bingkai SMP meniru referensi master prompt Founder (14 Des 2026):
 * latar off-white, gelombang TEAL/HIJAU TUA besar membentang di tepi
 * atas dan bawah (paling tebal/gelap di sudut kiri atas dan kanan
 * bawah), berlapis pita mint terang + emerald mengikuti lengkung,
 * border rounded rectangle garis teal tipis, filmstrip mint samar,
 * bintang kecil emas + hijau, titik dekoratif hijau.
 */
const SMP_TEAL_DARK = '#064E3B'
const SMP_TEAL_DEEP = '#0B5C46'
const SMP_EMERALD = '#0E7A54'
const SMP_GOLD = '#D9A62E'
const SMP_GOLD_LIGHT = '#F2C14E'

function drawSmpFrame(ctx: CanvasRenderingContext2D): void {
  ctx.save()
  const bg = ctx.createRadialGradient(CERT_WIDTH / 2, CERT_HEIGHT * 0.42, 200, CERT_WIDTH / 2, CERT_HEIGHT / 2, 1250)
  bg.addColorStop(0, '#FFFEF9')
  bg.addColorStop(0.65, '#FBFDF8')
  bg.addColorStop(1, '#EFF8F1')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, CERT_WIDTH, CERT_HEIGHT)

  drawSmpFilmstrip(ctx, 30, 330, -0.32, 600)
  drawSmpFilmstrip(ctx, 90, 760, -0.42, 520)
  drawSmpFilmstrip(ctx, 1690, 850, 0.94, 820)

  const topCurve = (dy: number) => {
    ctx.beginPath()
    ctx.moveTo(-20, 122 + dy)
    ctx.bezierCurveTo(150, 30 + dy, 420, 6 + dy, 720, 28 + dy)
    ctx.bezierCurveTo(1000, 36 + dy, 1260, 4 + dy, 1490, 22 + dy)
    ctx.bezierCurveTo(1630, 42 + dy, 1720, 70 + dy, CERT_WIDTH + 20, 104 + dy)
  }
  const topFill = (dy: number, fill: string | CanvasGradient) => {
    ctx.fillStyle = fill
    topCurve(dy)
    ctx.lineTo(CERT_WIDTH + 20, -20)
    ctx.lineTo(-20, -20)
    ctx.closePath()
    ctx.fill()
  }
  const mintGradTop = ctx.createLinearGradient(0, 0, CERT_WIDTH, 0)
  mintGradTop.addColorStop(0, '#8FD8B8')
  mintGradTop.addColorStop(0.5, MINT)
  mintGradTop.addColorStop(1, '#CFF5E2')
  topFill(30, mintGradTop)
  topFill(17, SMP_EMERALD)
  const tealGradTop = ctx.createLinearGradient(0, 0, CERT_WIDTH, 90)
  tealGradTop.addColorStop(0, SMP_TEAL_DARK)
  tealGradTop.addColorStop(0.55, SMP_TEAL_DEEP)
  tealGradTop.addColorStop(1, '#0E6B4F')
  topFill(0, tealGradTop)
  ctx.lineCap = 'round'
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)'
  ctx.lineWidth = 3.5
  topCurve(24)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(163, 230, 196, 0.9)'
  ctx.lineWidth = 2.5
  topCurve(38)
  ctx.stroke()

  const botCurve = (dy: number) => {
    ctx.beginPath()
    ctx.moveTo(-20, 1046 + dy)
    ctx.bezierCurveTo(200, 1152 + dy, 520, 1214 + dy, 880, 1200 + dy)
    ctx.bezierCurveTo(1210, 1186 + dy, 1490, 1096 + dy, CERT_WIDTH + 20, 1018 + dy)
  }
  const botFill = (dy: number, fill: string | CanvasGradient) => {
    ctx.fillStyle = fill
    botCurve(dy)
    ctx.lineTo(CERT_WIDTH + 20, CERT_HEIGHT + 20)
    ctx.lineTo(-20, CERT_HEIGHT + 20)
    ctx.closePath()
    ctx.fill()
  }
  const mintGradBot = ctx.createLinearGradient(0, 0, CERT_WIDTH, 0)
  mintGradBot.addColorStop(0, '#CFF5E2')
  mintGradBot.addColorStop(0.5, MINT)
  mintGradBot.addColorStop(1, '#8FD8B8')
  botFill(-32, mintGradBot)
  botFill(-18, SMP_EMERALD)
  const tealGradBot = ctx.createLinearGradient(0, CERT_HEIGHT - 160, CERT_WIDTH, CERT_HEIGHT)
  tealGradBot.addColorStop(0, '#0E6B4F')
  tealGradBot.addColorStop(0.5, SMP_TEAL_DEEP)
  tealGradBot.addColorStop(1, SMP_TEAL_DARK)
  botFill(0, tealGradBot)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)'
  ctx.lineWidth = 3.5
  botCurve(-26)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(163, 230, 196, 0.9)'
  ctx.lineWidth = 2.5
  botCurve(-40)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(14, 122, 84, 0.55)'
  ctx.lineWidth = 2.5
  roundRectPath(ctx, 18, 18, CERT_WIDTH - 36, CERT_HEIGHT - 36, 30)
  ctx.stroke()

  const stars: [number, number, number, string][] = [
    [212, 428, 20, SMP_EMERALD], [1288, 196, 15, SMP_GOLD],
    [1668, 566, 15, SMP_GOLD], [160, 664, 16, SMP_GOLD],
    [1436, 782, 12, TEAL_LIGHT], [1120, 452, 12, MINT_FRAME],
  ]
  for (const [x, y, r, c] of stars) drawStar(ctx, x, y, r, c)
  const sparkles: [number, number, number, string][] = [
    [306, 238, 15, SMP_GOLD], [118, 512, 13, SMP_GOLD_LIGHT],
    [1626, 914, 16, SMP_GOLD], [1548, 986, 11, SMP_GOLD_LIGHT],
    [300, 640, 12, TEAL_LIGHT], [1352, 420, 11, SMP_GOLD],
  ]
  for (const [x, y, r, c] of sparkles) drawSparkle(ctx, x, y, r, c)
  ctx.fillStyle = 'rgba(22, 134, 94, 0.5)'
  for (const [x, y] of [[352, 330], [1306, 330], [210, 560], [1580, 700], [420, 880], [1330, 880]] as [number, number][]) {
    ctx.beginPath()
    ctx.arc(x, y, 4, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/** Merek SMP: logo play hijau + SINEVERSE navy + tagline (aset logo
 *  yang sama dengan yang dipakai kode sertifikat). */
function drawSmpBrand(ctx: CanvasRenderingContext2D): void {
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.strokeStyle = SMP_EMERALD
  ctx.lineWidth = 8
  ctx.beginPath()
  ctx.moveTo(98, 116)
  ctx.lineTo(168, 150)
  ctx.lineTo(98, 184)
  ctx.closePath()
  ctx.stroke()
  ctx.fillStyle = TEAL_LIGHT
  ctx.beginPath()
  ctx.moveTo(119, 134)
  ctx.lineTo(119, 166)
  ctx.lineTo(144, 150)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = NAVY
  ctx.textAlign = 'left'
  ctx.font = `700 37px ${FONT}`
  drawTracked(ctx, 'SINEVERSE', 186, 152, 5, 'left')
  ctx.font = `700 14.5px ${FONT}`
  drawTracked(ctx, 'BELAJAR. BERKARYA. BERSAMA.', 188, 178, 1.2, 'left')
  ctx.restore()
}

/** "No. Sertifikat <serial>" kanan atas (navy, di atas latar terang). */
function drawSmpCertNo(ctx: CanvasRenderingContext2D, serial: string): void {
  ctx.save()
  ctx.textAlign = 'right'
  ctx.fillStyle = NAVY
  ctx.font = `700 21px ${FONT}`
  const serialW = ctx.measureText(serial).width
  ctx.font = `400 21px ${FONT}`
  const labelW = ctx.measureText('No. Sertifikat ').width
  ctx.fillText('No. Sertifikat ', 1656 - serialW, 73)
  ctx.font = `700 21px ${FONT}`
  ctx.fillText(serial, 1656, 73)
  ctx.strokeStyle = TEAL
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(1656 - labelW - serialW, 88)
  ctx.lineTo(1656, 88)
  ctx.stroke()
  ctx.restore()
}

/**
 * Badge Sineas Cilik kanan atas (master prompt 14 Des 2026): perisai
 * hijau tua/emerald, bingkai mint + garis emas tipis, bintang emas
 * besar + dua kecil, SINEVERSE putih / SINEAS CILIK, laurel mint di
 * kedua sisi, dua pita hijau menjuntai bergaris emas tipis. Badge
 * menyatu dengan sertifikat dan tidak menutupi judul/nomor.
 * Parameter badgeImg dipertahankan agar pemanggil tidak berubah.
 */
function drawSmpSeal(ctx: CanvasRenderingContext2D, badgeImg: HTMLImageElement | null): void {
  void badgeImg
  const cx = 1564
  const top = 122
  const w = 240
  const h = 278
  ctx.save()

  for (const side of [-1, 1] as const) {
    const lx = cx + side * 138
    ctx.strokeStyle = '#57B98F'
    ctx.fillStyle = '#57B98F'
    ctx.lineWidth = 3.5
    ctx.beginPath()
    ctx.moveTo(lx - side * 16, top + 252)
    ctx.quadraticCurveTo(lx + side * 14, top + 150, lx - side * 4, top + 52)
    ctx.stroke()
    for (let i = 0; i < 9; i++) {
      const t = i / 8
      const y = top + 246 - t * 188
      const x = lx - side * 14 + Math.sin(t * Math.PI) * side * 22
      drawLeaf(ctx, x, y, side > 0 ? -0.85 + t * 0.35 : Math.PI + 0.85 - t * 0.35, 40, 11)
      drawLeaf(ctx, x, y - 6, side > 0 ? -2.25 + t * 0.3 : Math.PI + 2.25 - t * 0.3, 32, 9)
    }
  }

  ctx.shadowColor = 'rgba(6, 78, 59, 0.30)'
  ctx.shadowBlur = 20
  ctx.shadowOffsetY = 7
  const ribbons = [
    { x0: cx - 82, x1: cx - 12 },
    { x0: cx + 12, x1: cx + 82 },
  ]
  for (const rb of ribbons) {
    const midX = (rb.x0 + rb.x1) / 2
    const y0 = top + h - 52
    const y1 = top + h + 132
    const rg = ctx.createLinearGradient(rb.x0, y0, rb.x1, y0)
    rg.addColorStop(0, SMP_TEAL_DARK)
    rg.addColorStop(0.5, SMP_EMERALD)
    rg.addColorStop(1, SMP_TEAL_DARK)
    ctx.fillStyle = rg
    ctx.beginPath()
    ctx.moveTo(rb.x0, y0)
    ctx.lineTo(rb.x1, y0)
    ctx.lineTo(rb.x1 - 5, y1)
    ctx.lineTo(midX, y1 - 34)
    ctx.lineTo(rb.x0 + 5, y1)
    ctx.closePath()
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0
    ctx.shadowOffsetY = 0
    ctx.strokeStyle = SMP_GOLD
    ctx.lineWidth = 3.5
    for (const lx of [rb.x0 + 13, rb.x1 - 13]) {
      ctx.beginPath()
      ctx.moveTo(lx, y0 + 8)
      ctx.lineTo(lx + (lx < midX ? 2 : -2), y1 - 22)
      ctx.stroke()
    }
  }

  const shieldPath = (inset: number) => {
    const x0 = cx - w / 2 + inset
    const x1 = cx + w / 2 - inset
    const y0 = top + inset
    const hh = h - inset * 1.6
    ctx.beginPath()
    ctx.moveTo(x0, y0 + 30)
    ctx.quadraticCurveTo(cx, y0 - 16, x1, y0 + 30)
    ctx.lineTo(x1, y0 + hh * 0.54)
    ctx.quadraticCurveTo(x1, y0 + hh * 0.84, cx, y0 + hh)
    ctx.quadraticCurveTo(x0, y0 + hh * 0.84, x0, y0 + hh * 0.54)
    ctx.closePath()
  }
  const grad = ctx.createLinearGradient(cx - w / 2, top, cx + w / 2, top + h)
  grad.addColorStop(0, '#0E7A54')
  grad.addColorStop(0.45, SMP_TEAL_DEEP)
  grad.addColorStop(1, SMP_TEAL_DARK)
  shieldPath(0)
  ctx.fillStyle = grad
  ctx.fill()
  const frameGrad = ctx.createLinearGradient(cx - w / 2, top, cx + w / 2, top + h)
  frameGrad.addColorStop(0, MINT)
  frameGrad.addColorStop(0.5, '#57B98F')
  frameGrad.addColorStop(1, SMP_EMERALD)
  ctx.strokeStyle = frameGrad
  ctx.lineWidth = 13
  ctx.stroke()
  shieldPath(11)
  ctx.strokeStyle = SMP_GOLD
  ctx.lineWidth = 2.5
  ctx.stroke()
  shieldPath(19)
  ctx.strokeStyle = 'rgba(163, 230, 196, 0.75)'
  ctx.lineWidth = 2
  ctx.stroke()

  const starGrad = ctx.createLinearGradient(cx, top + 44, cx, top + 146)
  starGrad.addColorStop(0, '#FFE9A8')
  starGrad.addColorStop(0.55, SMP_GOLD_LIGHT)
  starGrad.addColorStop(1, SMP_GOLD)
  drawStar(ctx, cx, top + 98, 52, starGrad)
  drawStar(ctx, cx - 78, top + 110, 17, starGrad)
  drawStar(ctx, cx + 78, top + 110, 17, starGrad)

  ctx.strokeStyle = MINT
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.moveTo(cx - 84, top + 164)
  ctx.lineTo(cx + 84, top + 164)
  ctx.stroke()
  ctx.fillStyle = '#FFFFFF'
  ctx.textAlign = 'center'
  ctx.font = `700 31px ${FONT}`
  ctx.fillText('SINEVERSE', cx, top + 204)
  ctx.fillStyle = MINT
  ctx.font = `700 17px ${FONT}`
  drawTracked(ctx, 'SINEAS CILIK', cx, top + 232, 3, 'center')
  ctx.restore()
}

/** Ikon kotak pencapaian SMP. */
function drawIconSmpCalendar(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save()
  ctx.fillStyle = SMP_TEAL_DEEP
  roundRectPath(ctx, cx - 30, cy - 26, 60, 56, 10)
  ctx.fill()
  ctx.fillStyle = '#FFFFFF'
  roundRectPath(ctx, cx - 30, cy - 26, 60, 16, 8)
  ctx.fillRect(cx - 30, cy - 18, 60, 8)
  ctx.fillStyle = SMP_TEAL_DEEP
  ctx.fillRect(cx - 18, cy - 34, 7, 14)
  ctx.fillRect(cx + 11, cy - 34, 7, 14)
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(cx - 13, cy + 8)
  ctx.lineTo(cx - 3, cy + 18)
  ctx.lineTo(cx + 15, cy - 2)
  ctx.stroke()
  ctx.restore()
}

function drawIconSmpBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(cx - 26, cy - 32)
  ctx.lineTo(cx + 26, cy - 32)
  ctx.lineTo(cx + 26, cy + 2)
  ctx.quadraticCurveTo(cx + 26, cy + 26, cx, cy + 36)
  ctx.quadraticCurveTo(cx - 26, cy + 26, cx - 26, cy + 2)
  ctx.closePath()
  ctx.fillStyle = SMP_TEAL_DEEP
  ctx.fill()
  ctx.strokeStyle = MINT
  ctx.lineWidth = 3
  ctx.stroke()
  drawStar(ctx, cx, cy - 4, 17, SMP_GOLD_LIGHT)
  ctx.restore()
}

function drawIconSmpJournal(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save()
  ctx.fillStyle = SMP_TEAL_DEEP
  roundRectPath(ctx, cx - 24, cy - 32, 48, 64, 7)
  ctx.fill()
  ctx.fillStyle = '#FFFFFF'
  roundRectPath(ctx, cx - 15, cy - 23, 30, 46, 4)
  ctx.fill()
  ctx.strokeStyle = SMP_TEAL_DEEP
  ctx.lineWidth = 3.5
  ctx.lineCap = 'round'
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    ctx.moveTo(cx - 8, cy - 12 + i * 13)
    ctx.lineTo(cx + 8, cy - 12 + i * 13)
    ctx.stroke()
  }
  ctx.restore()
}

function drawIconSmpFilm(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save()
  ctx.fillStyle = SMP_TEAL_DEEP
  roundRectPath(ctx, cx - 32, cy - 8, 64, 40, 7)
  ctx.fill()
  ctx.save()
  ctx.translate(cx, cy - 18)
  ctx.rotate(-0.14)
  ctx.fillStyle = TEAL
  roundRectPath(ctx, -32, -10, 64, 18, 5)
  ctx.fill()
  ctx.fillStyle = '#FFFFFF'
  for (let i = 0; i < 3; i++) {
    ctx.save()
    ctx.translate(-21 + i * 19, -1)
    ctx.rotate(0.5)
    ctx.fillRect(-4, -9, 8, 18)
    ctx.restore()
  }
  ctx.restore()
  ctx.fillStyle = '#FFFFFF'
  ctx.beginPath()
  ctx.moveTo(cx - 8, cy + 2)
  ctx.lineTo(cx - 8, cy + 22)
  ctx.lineTo(cx + 12, cy + 12)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/**
 * Empat kotak pencapaian SMP (tanpa nilai/persen). Audit 14 Des 2026:
 * hanya klaim yang benar-benar diverifikasi syarat server (semua tugas
 * terkumpul + jurnal proses terkumpul + film pertama terkumpul).
 * Klaim lama "12 Pertemuan / 6 Badge / Jurnal Lengkap" dihapus karena
 * data sertifikat tidak membuktikannya.
 */
function drawSmpBoxes(ctx: CanvasRenderingContext2D, y: number, boxH: number): void {
  const boxes = [
    { label: 'Semua Tugas', sub: 'Terkumpul', icon: drawIconSmpCalendar },
    { label: 'Sineas Cilik', sub: 'Selesai', icon: drawIconSmpBadge },
    { label: 'Jurnal Proses', sub: 'Terkumpul', icon: drawIconSmpJournal },
    { label: 'Film Pertama', sub: 'Terkumpul', icon: drawIconSmpFilm },
  ]
  const boxW = 288
  const gap = 30
  const x0 = (CERT_WIDTH - (boxes.length * boxW + (boxes.length - 1) * gap)) / 2
  boxes.forEach((b, i) => {
    const x = x0 + i * (boxW + gap)
    const cx = x + boxW / 2
    ctx.save()
    ctx.shadowColor = 'rgba(23, 36, 56, 0.10)'
    ctx.shadowBlur = 14
    ctx.shadowOffsetY = 5
    ctx.fillStyle = '#FFFFFF'
    ctx.strokeStyle = MINT_FRAME
    ctx.lineWidth = 2.5
    roundRectPath(ctx, x, y, boxW, boxH, 26)
    ctx.fill()
    ctx.stroke()
    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0
    ctx.shadowOffsetY = 0
    b.icon(ctx, cx, y + boxH * 0.32)
    ctx.fillStyle = NAVY
    ctx.textAlign = 'center'
    ctx.font = `700 27px ${FONT}`
    ctx.fillText(b.label, cx, y + boxH * 0.72)
    ctx.fillStyle = TEAL
    ctx.font = `700 22px ${FONT}`
    ctx.fillText(b.sub, cx, y + boxH * 0.89)
    ctx.restore()
  })
}

/** Isi sertifikat SMP lengkap (dipanggil dari renderCertificate).
 *  Tata letak mengikuti referensi master prompt Founder 14 Des 2026:
 *  gelombang teal membentang, badge emerald berlaurel, pil mint,
 *  subjudul emerald, emas hanya aksen bintang/badge. */
function drawSmpCertificate(
  ctx: CanvasRenderingContext2D,
  cert: Certificate,
  ownerName: string,
  courseTitle: string | null,
  qrImg: HTMLImageElement | null,
  bgImg: HTMLImageElement | null,
  logoImg: HTMLImageElement | null,
  iconImg: HTMLImageElement | null,
): void {
  const cx = CERT_WIDTH / 2
  // Latar premium hasil generate AI (gelombang teal-mint, filmstrip,
  // bintang, badge perisai emerald berlaurel kanan atas) ditanam
  // sebagai SVG berisi JPEG base64. Teks dinamis digambar di atasnya.
  // Bila latar gagal dimuat: fallback bingkai canvas + segel manual,
  // sertifikat tetap utuh dan terbaca.
  if (bgImg) {
    ctx.drawImage(bgImg, 0, 0, CERT_WIDTH, CERT_HEIGHT)
  } else {
    drawSmpFrame(ctx)
    drawSmpSeal(ctx, null)
  }
  // Logo wordmark Founder "LEARN. CREATE. COLLABORATE." kiri atas
  // (perintah Founder 14 Des 2026); bila gagal dimuat, merek lama.
  if (logoImg) {
    // Ikon filmstrip-play (ubin navy membulat) + wordmark sejajar.
    if (iconImg) ctx.drawImage(iconImg, 78, 101, 76, 76)
    const logoW = 308
    const logoH = (logoW * logoImg.naturalHeight) / logoImg.naturalWidth
    ctx.drawImage(logoImg, iconImg ? 170 : 84, 139 - logoH / 2, logoW, logoH)
  } else {
    drawSmpBrand(ctx)
  }
  drawSmpCertNo(ctx, cert.serial)

  ctx.textAlign = 'center'
  ctx.fillStyle = NAVY
  ctx.font = `700 94px ${FONT}`
  ctx.fillText('SERTIFIKAT', cx, 232)

  // Garis hijau + bintang tengah di bawah judul.
  ctx.strokeStyle = TEAL_LIGHT
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(cx - 485, 262)
  ctx.lineTo(cx - 36, 262)
  ctx.moveTo(cx + 36, 262)
  ctx.lineTo(cx + 485, 262)
  ctx.stroke()
  drawStar(ctx, cx, 262, 15, TEAL_LIGHT)

  ctx.fillStyle = SMP_TEAL_DEEP
  ctx.font = `700 39px ${FONT}`
  drawTracked(ctx, 'PENYELESAIAN • SINEAS CILIK', cx, 302, 8, 'center')
  ctx.fillStyle = NAVY

  ctx.font = `400 35px ${FONT}`
  ctx.fillText('Diberikan dengan bangga kepada', cx, 386)

  const nameBase = drawRecipientName(ctx, ownerName, 472)
  // Nama dua baris menggeser isi ke bawah; rapatkan jarak sesudahnya
  // supaya blok bawah (barcode/QR/verifikasi) tidak tertabrak.
  const tight = nameBase > 520
  const ruleY = nameBase + (tight ? 30 : 42)
  ctx.strokeStyle = TEAL_LIGHT
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(cx - 430, ruleY)
  ctx.lineTo(cx - 36, ruleY)
  ctx.moveTo(cx + 36, ruleY)
  ctx.lineTo(cx + 430, ruleY)
  ctx.stroke()
  drawStar(ctx, cx, ruleY, 16, TEAL_LIGHT)

  const bodyY = ruleY + (tight ? 38 : 50)
  ctx.fillStyle = NAVY
  drawRichLine(
    ctx,
    [
      { text: 'yang telah menyelesaikan kursus ', bold: false },
      { text: 'SINEVERSE', bold: true },
      { text: ' Sineas Cilik dengan pencapaian:', bold: false },
    ],
    cx,
    bodyY,
    30,
  )

  const boxesY = bodyY + (tight ? 22 : 30)
  const boxH = tight ? 132 : 158
  drawSmpBoxes(ctx, boxesY, boxH)

  // Pil nama kursus: mint muda gradasi, teks navy tebal (referensi baru).
  const pillText = courseTitle ?? 'Membuat Film Pertamaku'
  ctx.font = `700 38px ${FONT}`
  const pillW = Math.max(ctx.measureText(pillText).width + 120, 540)
  const pillY = boxesY + boxH + (tight ? 14 : 24)
  const pillGrad = ctx.createLinearGradient(cx - pillW / 2, pillY, cx + pillW / 2, pillY + 64)
  pillGrad.addColorStop(0, '#D8F6E7')
  pillGrad.addColorStop(0.55, MINT_PILL)
  pillGrad.addColorStop(1, '#9FE3C6')
  ctx.fillStyle = pillGrad
  roundRectPath(ctx, cx - pillW / 2, pillY, pillW, 64, 32)
  ctx.fill()
  ctx.strokeStyle = MINT_FRAME
  ctx.lineWidth = 2.5
  roundRectPath(ctx, cx - pillW / 2, pillY, pillW, 64, 32)
  ctx.stroke()
  ctx.fillStyle = NAVY
  ctx.fillText(pillText, cx, pillY + 44)

  const givenY = pillY + 64 + 74
  ctx.fillStyle = NAVY
  ctx.font = `700 31px ${FONT}`
  ctx.fillText(`Diterbitkan pada ${formatDateId(cert.issued_at)}`, cx, givenY)

  ctx.font = `700 27px ${FONT}`
  drawTracked(ctx, 'TERUS BELAJAR, TERUS BERKARYA!', cx, givenY + 72, 5, 'center')

  // Bawah: barcode kiri, QR kanan (bahasa Indonesia), posisi seperti
  // referensi (di atas gelombang sudut bawah).
  drawBarcode(ctx, cert.serial, 258, 904, 60, 'Kode Verifikasi')

  if (qrImg) ctx.drawImage(qrImg, 1462, 878, 146, 146)
  ctx.fillStyle = NAVY
  ctx.font = `700 21px ${FONT}`
  ctx.fillText('Pindai untuk Verifikasi', 1535, 1053)
  ctx.font = `700 20px ${FONT}`
  ctx.fillText(cert.serial, 1535, 1080)

  // Kalimat verifikasi kecil tengah bawah + garis hijau pengapit.
  drawVerifyInstruction(
    ctx,
    'Untuk memastikan sertifikat ini asli, pindai kode QR atau masukkan Kode Verifikasi di halaman Verifikasi Sertifikat SINEVERSE.',
    760,
    1128,
  )
  ctx.strokeStyle = TEAL_LIGHT
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.moveTo(330, 1100)
  ctx.lineTo(470, 1100)
  ctx.moveTo(1284, 1100)
  ctx.lineTo(1424, 1100)
  ctx.stroke()
}


/** Sertifikat Sineas Muda per kursus — alternatif B pilihan Founder
 *  (14 Des 2026): bingkai tipis navy-mint, ikon kecil tengah atas,
 *  teks klasik rata tengah, perforasi filmstrip samar sisi kiri-kanan,
 *  pil kursus navy. Tanpa tanda tangan siapa pun; Date of Issue di
 *  tengah baris bawah. */
function drawSineasMudaCourseAltB(
  ctx: CanvasRenderingContext2D,
  cert: Certificate,
  ownerName: string,
  courseTitle: string | null,
  qrImg: HTMLImageElement | null,
  iconImg: HTMLImageElement | null,
): void {
  const cx = CERT_WIDTH / 2
  ctx.fillStyle = '#F8FAF9'
  ctx.fillRect(0, 0, CERT_WIDTH, CERT_HEIGHT)
  // Perforasi filmstrip samar sisi kiri-kanan.
  ctx.fillStyle = 'rgba(22, 134, 94, 0.16)'
  for (const x of [92, CERT_WIDTH - 126]) {
    for (let y = 150; y < CERT_HEIGHT - 150; y += 64) {
      roundRectPath(ctx, x, y, 34, 24, 8)
      ctx.fill()
    }
  }
  // Bingkai tipis navy + mint.
  ctx.strokeStyle = NAVY
  ctx.lineWidth = 4
  ctx.strokeRect(36, 36, CERT_WIDTH - 72, CERT_HEIGHT - 72)
  ctx.strokeStyle = '#78C8AA'
  ctx.lineWidth = 2
  ctx.strokeRect(54, 54, CERT_WIDTH - 108, CERT_HEIGHT - 108)
  // Ikon logo asli kecil tengah atas.
  if (iconImg) {
    ctx.save()
    roundRectPath(ctx, cx - 66, 84, 132, 132, 30)
    ctx.clip()
    ctx.drawImage(iconImg, cx - 66, 84, 132, 132)
    ctx.restore()
  }

  ctx.textAlign = 'center'
  ctx.fillStyle = TEAL
  ctx.font = `700 31px ${FONT}`
  drawTracked(ctx, 'CERTIFICATE OF COMPLETION  \u2022  SINEAS MUDA', cx, 277, 5, 'center')
  const dy = 308
  ctx.strokeStyle = '#C6D8D0'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(cx - 300, dy); ctx.lineTo(cx - 26, dy)
  ctx.moveTo(cx + 26, dy); ctx.lineTo(cx + 300, dy)
  ctx.stroke()
  ctx.fillStyle = TEAL
  ctx.beginPath()
  ctx.moveTo(cx, dy - 9); ctx.lineTo(cx + 9, dy); ctx.lineTo(cx, dy + 9); ctx.lineTo(cx - 9, dy)
  ctx.closePath(); ctx.fill()

  ctx.fillStyle = '#606E80'
  ctx.font = 'italic 400 37px Georgia, "Times New Roman", serif'
  ctx.fillText('Proudly presented to', cx, 378)

  ctx.fillStyle = NAVY
  let nameSize = 96
  ctx.font = `800 ${nameSize}px ${FONT}`
  while (nameSize > 44 && ctx.measureText(ownerName).width > 1300) {
    nameSize -= 4
    ctx.font = `800 ${nameSize}px ${FONT}`
  }
  ctx.fillText(ownerName, cx - inkCenterOffset(ctx, ownerName), 475)

  // Batang gradasi mint ke hijau di bawah nama.
  const barW = 232
  const grad = ctx.createLinearGradient(cx - barW / 2, 0, cx + barW / 2, 0)
  grad.addColorStop(0, MINT)
  grad.addColorStop(1, TEAL)
  ctx.fillStyle = grad
  roundRectPath(ctx, cx - barW / 2, 520, barW, 7, 3)
  ctx.fill()

  ctx.fillStyle = '#1E2A3C'
  ctx.font = `400 32px ${FONT}`
  ctx.fillText('for successfully completing the following course', cx, 584)
  ctx.fillText('in the SINEVERSE Sineas Muda program:', cx, 630)

  // Pil kursus navy rata tengah.
  const pillText = courseTitle ?? 'SINEVERSE Course'
  let pillSize = 38
  ctx.font = `700 ${pillSize}px ${FONT}`
  while (pillSize > 24 && ctx.measureText(pillText).width + 150 > 1300) {
    pillSize -= 2
    ctx.font = `700 ${pillSize}px ${FONT}`
  }
  const pillW = ctx.measureText(pillText).width + 150
  const pillY = 668
  ctx.fillStyle = NAVY
  roundRectPath(ctx, cx - pillW / 2, pillY, pillW, 76, 38)
  ctx.fill()
  ctx.fillStyle = MINT
  ctx.beginPath()
  ctx.moveTo(cx - pillW / 2 + 44, pillY + 23)
  ctx.lineTo(cx - pillW / 2 + 44, pillY + 53)
  ctx.lineTo(cx - pillW / 2 + 70, pillY + 38)
  ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#F5F8FA'
  ctx.fillText(pillText, cx + 23, pillY + 51)

  // Baris bawah: barcode kiri, Date of Issue tengah, QR kanan.
  const y = 852
  ctx.fillStyle = '#606E80'
  ctx.font = `700 20px ${FONT}`
  drawTracked(ctx, 'CERTIFICATE NO.', 362, y + 16, 5, 'center')
  drawTracked(ctx, 'DATE OF ISSUE', cx, y + 16, 5, 'center')
  drawTracked(ctx, 'SCAN TO VERIFY', 1392, y + 16, 4, 'center')
  drawBarcode(ctx, cert.serial, 362, y + 20, 66, '')
  ctx.fillStyle = NAVY
  ctx.font = `600 36px ${FONT}`
  ctx.fillText(formatDateEn(cert.issued_at), cx, y + 101)
  if (qrImg) ctx.drawImage(qrImg, 1318, y + 40, 148, 148)

  ctx.fillStyle = TEAL
  ctx.font = `800 26px ${FONT}`
  drawTracked(ctx, 'KEEP LEARNING, KEEP CREATING!', cx, 1112, 4, 'center')
  ctx.fillStyle = '#606E80'
  ctx.font = `500 23px ${FONT}`
  ctx.fillText('Verify this certificate at sineverse.online', cx, 1149)
}

// ---------------------------------------------------------------------------
// Sertifikat kelulusan Sineas Muda v6 (14 Des 2026, disetujui Founder):
// depan bersih OF GRADUATION + tanda tangan Founder lega tanpa segel,
// belakang Transcript of Learning tanpa badge. Tanpa plakat putih.
// ---------------------------------------------------------------------------

const TEAL_DARK = '#0F6B4C'
const GOLD_LINE = '#B98F26'

/** Wordmark asli dengan tinta navy menjadi putih (bentuk tidak diubah),
 *  aksen mint dipertahankan, untuk di atas gelombang gelap. */
function lightWordmark(img: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = img.naturalWidth
  c.height = img.naturalHeight
  const x = c.getContext('2d')
  if (!x) return c
  x.drawImage(img, 0, 0)
  try {
    const data = x.getImageData(0, 0, c.width, c.height)
    const px = data.data
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i]
      const g = px[i + 1]
      const b = px[i + 2]
      if (px[i + 3] > 0 && !(g > r + 25 && g >= b)) {
        px[i] = 255
        px[i + 1] = 255
        px[i + 2] = 255
      }
    }
    x.putImageData(data, 0, 0)
  } catch {
    // Canvas tainted: pakai wordmark asli apa adanya.
  }
  return c
}

function drawLogoLockup(
  ctx: CanvasRenderingContext2D,
  iconImg: HTMLImageElement | null,
  logoImg: HTMLImageElement,
  x: number,
  y: number,
  scale: number,
  light: boolean,
): void {
  if (iconImg) {
    const size = 84 * scale
    ctx.save()
    roundRectPath(ctx, x, y, size, size, 19 * scale)
    ctx.clip()
    ctx.drawImage(iconImg, x, y, size, size)
    ctx.restore()
    if (light) {
      ctx.save()
      ctx.strokeStyle = 'rgba(163,230,196,0.65)'
      ctx.lineWidth = 2
      roundRectPath(ctx, x, y, size, size, 19 * scale)
      ctx.stroke()
      ctx.restore()
    }
  }
  const word = light ? lightWordmark(logoImg) : logoImg
  ctx.drawImage(word, x + 102 * scale, y + 16 * scale, 272 * scale, 52 * scale)
}

// Stempel resmi SINEVERSE di blok tanda tangan Founder (14 Des 2026
// malam, permintaan Founder): bulat tinta navy-teal, teks melingkar
// SINEVERSE / PLATFORM BELAJAR FILM, ikon asli di tengah, miring -8 derajat dan
// menimpa sebagian coretan seperti stempel dokumen resmi. Nama di
// bawah garis tidak tertutup (dasar stempel berhenti di atas garis).
function drawFounderStamp(
  ctx: CanvasRenderingContext2D,
  iconImg: HTMLImageElement | null,
  cx: number,
  cy: number,
): void {
  const INK = '#14424f'
  const R = 108
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate((-8 * Math.PI) / 180)
  ctx.globalAlpha = 0.88
  ctx.strokeStyle = INK
  ctx.fillStyle = INK
  const ring = (r: number, w: number, alpha: number) => {
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.lineWidth = w
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }
  ring(R, 5, 0.92)
  ring(R - 9, 2, 0.86)
  ring(R - 34, 3, 0.92)

  const arcText = (
    text: string,
    radius: number,
    fontPx: number,
    centerDeg: number,
    flip: boolean,
    tracking: number,
  ) => {
    ctx.save()
    ctx.font = `800 ${fontPx}px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const widths = [...text].map((ch) => ctx.measureText(ch).width + tracking)
    const total = widths.reduce((a, b) => a + b, 0) / radius
    let cursor = -total / 2
    ;[...text].forEach((ch, i) => {
      const mid = cursor + widths[i] / radius / 2
      cursor += widths[i] / radius
      const ang = ((centerDeg * Math.PI) / 180) + (flip ? -mid : mid)
      ctx.save()
      ctx.translate(radius * Math.sin(ang), -radius * Math.cos(ang))
      ctx.rotate(flip ? ang + Math.PI : ang)
      ctx.fillText(ch, 0, 0)
      ctx.restore()
    })
    ctx.restore()
  }
  arcText('SINEVERSE', R - 21, 25, 0, false, 3)
  arcText('PLATFORM BELAJAR FILM', R - 21, 16, 180, true, 2)

  // Bintang pemisah kiri-kanan.
  for (const sx of [-(R - 21), R - 21]) {
    ctx.beginPath()
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5
      const rr = i % 2 === 0 ? 11 : 4.5
      const px = sx + rr * Math.cos(ang)
      const py = rr * Math.sin(ang)
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.fill()
  }

  if (iconImg && iconImg.naturalWidth > 0) {
    // Ikon versi stempel: siluet satu warna tinta navy-teal diturunkan
    // piksel demi piksel dari logo asli (bentuk tidak diubah, tanpa
    // gradasi/warna penuh, tanpa kotak latar) seperti cap tinta resmi.
    const S = 320
    const off = document.createElement('canvas')
    off.width = S
    off.height = S
    const octx = off.getContext('2d')
    if (octx) {
      octx.drawImage(iconImg, 0, 0, S, S)
      const data = octx.getImageData(0, 0, S, S)
      const px = data.data
      for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
          const i = (y * S + x) * 4
          const r = px[i]
          const g = px[i + 1]
          const b = px[i + 2]
          const mx = Math.max(r, g, b)
          const emblem =
            x >= 18 && x < S - 18 && y >= 18 && y < S - 18 &&
            ((g > 90 && g > r + 15) || mx > 170)
          px[i] = 20
          px[i + 1] = 66
          px[i + 2] = 79
          px[i + 3] = emblem ? 235 : 0
        }
      }
      octx.putImageData(data, 0, 0)
      const size = 156
      ctx.drawImage(off, -size / 2 - 5, -size / 2 + 2, size, size)
    }
  }
  ctx.restore()
}

function drawGraduationFront(
  ctx: CanvasRenderingContext2D,
  cert: Certificate,
  ownerName: string,
  qrImg: HTMLImageElement | null,
  bgImg: HTMLImageElement,
  logoImg: HTMLImageElement,
  iconImg: HTMLImageElement | null,
  signatureImg: HTMLImageElement | null = null,
  rows: GraduationTranscriptRow[] = [],
): void {
  const cx = 877
  ctx.drawImage(bgImg, 0, 0, CERT_WIDTH, CERT_HEIGHT)
  drawLogoLockup(ctx, iconImg, logoImg, 64, 56, 1, true)

  ctx.save()
  ctx.fillStyle = '#FFFFFF'
  ctx.textAlign = 'right'
  ctx.font = `700 25px ${FONT}`
  const certNo = `Certificate No. ${cert.serial}`
  ctx.fillText(certNo, 1690, 63)
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(1245, 80)
  ctx.lineTo(1690, 80)
  ctx.stroke()
  ctx.restore()

  ctx.textAlign = 'center'
  ctx.fillStyle = NAVY
  ctx.font = `800 92px ${FONT}`
  ctx.fillText('CERTIFICATE', cx, 215)
  ctx.font = `700 30px ${FONT}`
  const sub = 'OF GRADUATION • SINEAS MUDA'
  const subW = trackedWidth(ctx, sub, 7)
  ctx.strokeStyle = TEAL
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(cx - subW / 2 - 80, 250)
  ctx.lineTo(cx - subW / 2 - 24, 250)
  ctx.moveTo(cx + subW / 2 + 24, 250)
  ctx.lineTo(cx + subW / 2 + 80, 250)
  ctx.stroke()
  ctx.fillStyle = TEAL_DARK
  drawTracked(ctx, sub, cx, 261, 7, 'center')

  ctx.fillStyle = NAVY
  ctx.font = `400 34px ${FONT}`
  ctx.fillText('SINEVERSE proudly confers upon', cx, 334)

  let nameSize = 100
  ctx.font = `800 ${nameSize}px ${FONT}`
  while (nameSize > 52 && ctx.measureText(ownerName).width > 1100) {
    nameSize -= 4
    ctx.font = `800 ${nameSize}px ${FONT}`
  }
  ctx.fillText(ownerName, cx - inkCenterOffset(ctx, ownerName), 446)

  ctx.strokeStyle = TEAL
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(cx - 400, 472)
  ctx.lineTo(cx - 40, 472)
  ctx.moveTo(cx + 40, 472)
  ctx.lineTo(cx + 400, 472)
  ctx.stroke()
  ctx.save()
  ctx.fillStyle = TEAL
  ctx.beginPath()
  ctx.moveTo(cx - 13, 457)
  ctx.lineTo(cx - 13, 487)
  ctx.lineTo(cx + 19, 472)
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  ctx.fillStyle = TEAL_DARK
  ctx.font = `800 44px ${FONT}`
  ctx.fillText('Sineas Muda Graduate', cx, 528)
  ctx.fillStyle = NAVY
  ctx.font = `700 29px ${FONT}`
  // Audit 14 Des 2026: jumlah kursus dinamis dari transkrip (baris
  // transkrip / required), bukan hardcode "ten"; tanpa data jumlah,
  // kalimat tanpa angka. "Outstanding performance" hanya untuk
  // predikat With Distinction (snapshot distinction / rata-rata ≥ 90).
  const transcript = cert.graduation_transcript
  const courseCount =
    rows.length > 0
      ? rows.length
      : transcript && transcript.required > 0
        ? transcript.required
        : transcript && transcript.completed > 0
          ? transcript.completed
          : null
  const finalAverage = cert.final_average ?? transcript?.final_average ?? null
  const distinction =
    transcript?.distinction ?? (finalAverage !== null && finalAverage >= 90)
  ctx.fillText(
    courseCount === null
      ? 'for completing all courses of the SINEVERSE filmmaking program'
      : `for completing all ${englishCount(courseCount)} courses of the SINEVERSE filmmaking program`,
    cx,
    580,
  )
  ctx.fillText(
    distinction
      ? 'with dedication, creativity, and outstanding performance.'
      : 'with dedication and creativity.',
    cx,
    616,
  )
  ctx.font = `700 31px ${FONT}`
  ctx.fillText(`Given on ${formatDateEn(cert.issued_at)}`, cx, 668)

  // Tanda tangan Founder lega, sejajar barcode/QR, tanpa segel.
  // Coretan tersimpan menempel otomatis di atas garis nama.
  if (signatureImg && signatureImg.naturalWidth > 0) {
    // 14 Des 2026 malam: Founder minta coretan diperbesar ±1,8x
    // (sebelumnya tinggi maks 132, tampil sempit karena gambarnya
    // nyaris persegi). Blok teks di atas digeser naik dan garis
    // nama sedikit turun supaya coretan besar tidak menabrak teks.
    const maxW = 560
    const maxH = 238
    const scale = Math.min(maxW / signatureImg.naturalWidth, maxH / signatureImg.naturalHeight)
    const w = signatureImg.naturalWidth * scale
    const h = signatureImg.naturalHeight * scale
    ctx.drawImage(signatureImg, cx - w / 2, 912 - h, w, h)
  }
  ctx.strokeStyle = NAVY
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(cx - 290, 916)
  ctx.lineTo(cx + 290, 916)
  ctx.stroke()
  ctx.fillStyle = NAVY
  ctx.font = `800 30px ${FONT}`
  ctx.fillText('Arif Hidayat', cx, 958)
  ctx.fillStyle = MUTED
  ctx.font = `400 23px ${FONT}`
  ctx.fillText('Founder, SINEVERSE', cx, 986)
  if (cert.founder_signed_at) {
    ctx.font = `400 20px ${FONT}`
    ctx.fillText(`Digitally signed on ${formatDateEn(cert.founder_signed_at)}`, cx, 1012)
  }
  // Stempel resmi menimpa sebagian coretan, di kanan blok tanda tangan.
  drawFounderStamp(ctx, iconImg, cx + 163, 800)

  drawBarcode(ctx, cert.serial, 312, 970, 82)
  ctx.fillStyle = MUTED
  ctx.font = `400 21px ${FONT}`
  ctx.fillText('Verify Certificate', 1418, 990)
  if (qrImg) ctx.drawImage(qrImg, 1418 - 41, 1004, 82, 82)
  ctx.fillStyle = NAVY
  ctx.font = `700 23px ${FONT}`
  ctx.fillText(cert.serial, 1418, 1118)

  ctx.font = `400 23px ${FONT}`
  ctx.fillText('Verify this certificate at sineverse.online', cx, 1044)
  ctx.fillText('using the QR code or Verification Code.', cx, 1076)
  ctx.fillStyle = TEAL_DARK
  ctx.font = `700 22px ${FONT}`
  drawTracked(ctx, 'KEEP LEARNING, KEEP CREATING!', cx, 1186, 4, 'center')
}

function graduationRowsFor(args: RenderCertificateArgs): GraduationTranscriptRow[] {
  if (args.graduationRows && args.graduationRows.length > 0) return args.graduationRows
  return args.cert.graduation_transcript?.rows ?? []
}

function drawGraduationBack(
  ctx: CanvasRenderingContext2D,
  cert: Certificate,
  ownerName: string,
  rows: GraduationTranscriptRow[],
  qrImg: HTMLImageElement | null,
  bgImg: HTMLImageElement,
  logoImg: HTMLImageElement,
  iconImg: HTMLImageElement | null,
): void {
  // Latar sama dilembutkan; badge kanan atas dihapus dengan cermin
  // gelombang kiri, lalu dicuci putih transparan. Tanpa panel putih.
  ctx.drawImage(bgImg, 0, 0, CERT_WIDTH, CERT_HEIGHT)
  ctx.save()
  ctx.translate(CERT_WIDTH, 0)
  ctx.scale(-1, 1)
  ctx.drawImage(bgImg, 0, 0, 560, 640, 0, 0, 560, 640)
  ctx.restore()
  ctx.fillStyle = 'rgba(255,255,255,0.62)'
  ctx.fillRect(0, 0, CERT_WIDTH, CERT_HEIGHT)

  drawLogoLockup(ctx, iconImg, logoImg, 150, 64, 0.82, false)
  ctx.fillStyle = NAVY
  ctx.textAlign = 'right'
  ctx.font = `700 24px ${FONT}`
  ctx.fillText(`Certificate No. ${cert.serial}`, 1604, 100)
  ctx.strokeStyle = TEAL
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(1180, 118)
  ctx.lineTo(1604, 118)
  ctx.stroke()

  ctx.textAlign = 'center'
  ctx.font = `800 58px ${FONT}`
  ctx.fillText('Transcript of Learning', 877, 225)
  ctx.font = `700 25px ${FONT}`
  const sub = 'COMPLETED COURSES • SINEAS MUDA'
  const subW = trackedWidth(ctx, sub, 6)
  ctx.strokeStyle = TEAL
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(877 - subW / 2 - 120, 262)
  ctx.lineTo(877 - subW / 2 - 20, 262)
  ctx.moveTo(877 + subW / 2 + 20, 262)
  ctx.lineTo(877 + subW / 2 + 120, 262)
  ctx.stroke()
  ctx.fillStyle = TEAL_DARK
  drawTracked(ctx, sub, 877, 271, 6, 'center')

  const info: [string, string, number, CanvasTextAlign][] = [
    ['GRADUATE', ownerName, 150, 'left'],
    ['CERTIFICATE NO.', cert.serial, 877, 'center'],
    ['GRADUATION DATE', formatDateEn(cert.issued_at), 1604, 'right'],
  ]
  for (const [label, value, x, align] of info) {
    ctx.fillStyle = TEAL_DARK
    ctx.font = `700 19px ${FONT}`
    drawTracked(ctx, label, x, 321, 2, align === 'left' ? 'left' : align === 'right' ? 'right' : 'center')
    ctx.textAlign = align
    ctx.fillStyle = NAVY
    ctx.font = `700 28px ${FONT}`
    ctx.fillText(value, x, 356)
  }

  const tx0 = 150
  const tx1 = 1604
  const ty = 388
  const hh = 52
  // Tinggi baris menyusut bila kursus > 10 supaya semua baris transkrip
  // tetap tampil (jumlah kursus dinamis, audit 14 Des 2026).
  const rh = Math.max(32, Math.min(48, Math.floor(480 / Math.max(rows.length, 1))))
  const cols: [number, number][] = [[150, 230], [230, 810], [810, 1160], [1160, 1370], [1370, 1604]]
  const headers = ['No', 'Course', 'Mentor', 'Grade', 'Status']
  ctx.fillStyle = NAVY
  roundRectPath(ctx, tx0, ty, tx1 - tx0, hh, 14)
  ctx.fill()
  ctx.fillRect(tx0, ty + hh - 14, tx1 - tx0, 14)
  headers.forEach((h, i) => {
    const left = h === 'Course' || h === 'Mentor'
    ctx.textAlign = left ? 'left' : 'center'
    ctx.fillStyle = '#FFFFFF'
    ctx.font = `700 24px ${FONT}`
    ctx.fillText(h, left ? cols[i][0] + 24 : (cols[i][0] + cols[i][1]) / 2, ty + 34)
  })

  const shown = rows
  shown.forEach((row, i) => {
    const y = ty + hh + i * rh
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(223,245,234,0.85)'
      ctx.fillRect(tx0, y, tx1 - tx0, rh)
    }
    ctx.strokeStyle = 'rgba(90,160,130,0.55)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(tx0, y + rh)
    ctx.lineTo(tx1, y + rh)
    ctx.stroke()
    const baseline = y + rh / 2 + 9
    ctx.fillStyle = NAVY
    ctx.textAlign = 'center'
    ctx.font = `400 25px ${FONT}`
    ctx.fillText(String(i + 1), (cols[0][0] + cols[0][1]) / 2, baseline)
    ctx.textAlign = 'left'
    ctx.font = `400 26px ${FONT}`
    ctx.fillText(row.course, cols[1][0] + 24, baseline)
    ctx.fillText(row.mentor, cols[2][0] + 24, baseline)
    ctx.textAlign = 'center'
    ctx.font = `700 27px ${FONT}`
    ctx.fillText(row.grade === null || row.grade === undefined ? '—' : String(Math.round(row.grade)), (cols[3][0] + cols[3][1]) / 2, baseline)
    ctx.fillStyle = TEAL_DARK
    ctx.font = `700 24px ${FONT}`
    ctx.fillText(row.status || 'Passed', (cols[4][0] + cols[4][1]) / 2, baseline)
  })
  const tableBottom = ty + hh + Math.max(shown.length, 1) * rh
  ctx.strokeStyle = 'rgba(90,160,130,0.65)'
  ctx.lineWidth = 2
  roundRectPath(ctx, tx0, ty, tx1 - tx0, tableBottom - ty, 14)
  ctx.stroke()
  ctx.lineWidth = 1
  for (const [x] of cols.slice(1)) {
    ctx.beginPath()
    ctx.moveTo(x, ty + hh)
    ctx.lineTo(x, tableBottom)
    ctx.stroke()
  }

  const grades = shown.map((r) => r.grade).filter((g): g is number => g !== null && g !== undefined)
  const average =
    cert.final_average ??
    cert.graduation_transcript?.final_average ??
    (grades.length > 0 ? Math.round((grades.reduce((a, b) => a + b, 0) / grades.length) * 10) / 10 : null)
  const by = tableBottom + 24
  ctx.strokeStyle = GOLD_LINE
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(tx0, by)
  ctx.lineTo(tx1, by)
  ctx.stroke()
  ctx.textAlign = 'left'
  ctx.fillStyle = NAVY
  ctx.font = `800 28px ${FONT}`
  ctx.fillText('Final Average', tx0, by + 46)
  ctx.fillStyle = TEAL_DARK
  ctx.font = `800 32px ${FONT}`
  ctx.fillText(average === null ? '—' : average.toFixed(1), 430, by + 46)
  if (average !== null && average >= 90) {
    ctx.textAlign = 'right'
    ctx.fillStyle = NAVY
    ctx.font = `800 28px ${FONT}`
    ctx.fillText('With Distinction', tx1, by + 46)
  }

  const ny = by + 92
  ctx.textAlign = 'left'
  ctx.fillStyle = MUTED
  ctx.font = `400 21px ${FONT}`
  ctx.fillText('Grades are taken from each course gradebook and reviewed by the Founder.', tx0, ny + 8)
  ctx.fillText('Verify this transcript with the QR code or certificate number on the front page.', tx0, ny + 40)
  if (qrImg) ctx.drawImage(qrImg, tx1 - 92, ny - 16, 92, 92)
  ctx.textAlign = 'center'
  ctx.fillStyle = TEAL_DARK
  ctx.font = `700 21px ${FONT}`
  drawTracked(ctx, 'KEEP LEARNING, KEEP CREATING!', 877, 1180, 4, 'center')
}

// ---------------------------------------------------------------------------
// Empat tipe final (14 Des 2026, disetujui Founder): mentor, ujian
// kompetensi, acara, karya. Ornamen v2 presisi mengikuti pratinjau
// sertifikat-*-final.png: kanvas 1754x1240, tengah 877, pusat barcode
// 362 dan pusat QR 1392 (tepat ±515 dari tengah), Date of Issue tepat
// tengah. Semua koordinat teks di bawah adalah posisi ATAS teks
// (textBaseline 'top'), sama seperti skrip pratinjau PIL.
// Data selalu nyata: nama penerima, snapshot program/achievement/note
// dari server, skor + batas lulus ujian, tanggal + lokasi acara, judul
// karya + kategori/peringkat, serial + barcode Code 39 + QR verifikasi
// token. Logo memakai berkas asli public/illustrations (tidak digambar
// ulang). Tipe lain (Sineas Cilik, per kursus alternatif B, kelulusan
// 2 halaman) tidak berubah.
// ---------------------------------------------------------------------------

const FINAL_LIGHT = '#F5F8FA'
const FINAL_TEAL = '#0D5C54'
const FINAL_GOLD = '#D4AF37'
const FINAL_INK = '#1E2A3C'
const FINAL_GRAY = '#606E80'
const SERIF_FONT = 'Georgia, "Times New Roman", serif'
const MONO_FONT = 'ui-monospace, "DejaVu Sans Mono", monospace'

interface FinalAssets {
  iconImg: HTMLImageElement | null
  wordmarkImg: HTMLImageElement | null
}

/** RNG deterministik (confetti/bintang simetris sama di tiap render). */
function seededRandom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function finalGradient(
  ctx: CanvasRenderingContext2D,
  top: string,
  bottom: string,
): void {
  const grad = ctx.createLinearGradient(0, 0, 0, CERT_HEIGHT)
  grad.addColorStop(0, top)
  grad.addColorStop(1, bottom)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, CERT_WIDTH, CERT_HEIGHT)
}

function finalDotGrid(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  cols: number,
  rows: number,
  color: string,
): void {
  ctx.fillStyle = color
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      ctx.beginPath()
      ctx.arc(x0 + i * 34, y0 + j * 34, 4, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

/** Gelombang sinus berlapis samar (ornamen v2), diburamkan bila bisa. */
function finalWaves(
  ctx: CanvasRenderingContext2D,
  baseY: number,
  amp: number,
  layers: number,
  rgb: string,
  alpha: number,
): void {
  ctx.save()
  try {
    ctx.filter = 'blur(6px)'
  } catch {
    // Browser tanpa canvas filter: gelombang tetap digambar tajam samar.
  }
  ctx.lineCap = 'round'
  for (let k = 0; k < layers; k++) {
    ctx.strokeStyle = `rgba(${rgb}, ${Math.max(18, alpha - k * 12) / 255})`
    ctx.lineWidth = 34 - k * 5
    ctx.beginPath()
    for (let x = 0; x <= CERT_WIDTH; x += 8) {
      const y = baseY - k * 46 - amp * Math.sin((x / CERT_WIDTH) * Math.PI * 1.4 + k * 0.9)
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  ctx.restore()
}

function finalDiamond(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x, y - r)
  ctx.lineTo(x + r, y)
  ctx.lineTo(x, y + r)
  ctx.lineTo(x - r, y)
  ctx.closePath()
  ctx.fill()
}

/** Garis aksen kiri-kanan subjudul + belah ketupat di ujung luar. */
function finalAccentLines(
  ctx: CanvasRenderingContext2D,
  y: number,
  half: number,
  gap: number,
  color: string,
): void {
  const cx = CERT_WIDTH / 2
  ctx.strokeStyle = color
  ctx.lineWidth = 3
  ctx.beginPath()
  for (const sgn of [-1, 1]) {
    ctx.moveTo(cx + sgn * gap, y)
    ctx.lineTo(cx + sgn * half, y)
  }
  ctx.stroke()
  for (const sgn of [-1, 1]) finalDiamond(ctx, cx + sgn * (half + 22), y, 8, color)
}

interface FinalTextOpts {
  weight?: number
  style?: 'normal' | 'italic'
  family?: string
  tracking?: number
  maxWidth?: number
  minSize?: number
}

/** Teks rata tengah di cx=877, `top` = atas teks; menyusut agar muat. */
function finalText(
  ctx: CanvasRenderingContext2D,
  text: string,
  top: number,
  size: number,
  color: string,
  opts: FinalTextOpts = {},
): void {
  const weight = opts.weight ?? 400
  const style = opts.style ?? 'normal'
  const family = opts.family ?? FONT
  const tracking = opts.tracking ?? 0
  const maxWidth = opts.maxWidth ?? 1400
  const minSize = opts.minSize ?? 18
  let s = size
  ctx.font = `${style} ${weight} ${s}px ${family}`
  while (s > minSize && trackedWidth(ctx, text, tracking) > maxWidth) {
    s -= 2
    ctx.font = `${style} ${weight} ${s}px ${family}`
  }
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  if (tracking > 0) drawTracked(ctx, text, CERT_WIDTH / 2, top, tracking, 'center')
  else ctx.fillText(text, CERT_WIDTH / 2, top)
}

/** Barcode Code 39 selebar tepat `width` (pusat 362 pada blok bawah). */
function finalBarcodeBars(
  ctx: CanvasRenderingContext2D,
  serial: string,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
): void {
  const encoded = serial.toUpperCase()
  for (const ch of encoded) {
    if (!CODE39[ch]) {
      throw new Error(
        `Nomor serial sertifikat mengandung karakter yang tidak didukung barcode Code 39: "${ch}".`,
      )
    }
  }
  const data = `*${encoded}*`
  let total = 0
  for (const ch of data) {
    const pat = CODE39[ch]
    for (let i = 0; i < 9; i++) total += pat[i] === '1' ? 3 : 1
    total += 1
  }
  total -= 1
  const unit = width / total
  ctx.fillStyle = color
  let cur = x
  for (const ch of data) {
    const pat = CODE39[ch]
    for (let i = 0; i < 9; i++) {
      const w = (pat[i] === '1' ? 3 : 1) * unit
      if (i % 2 === 0) ctx.fillRect(cur, y, Math.max(w - 0.6, 0.6), height)
      cur += w
    }
    cur += unit
  }
}

/**
 * Blok bawah presisi: CERTIFICATE NO. + barcode (pusat 362), DATE OF
 * ISSUE tepat tengah (877), SCAN TO VERIFY + QR (pusat 1392).
 * `y` = atas label. Varian gelap memakai tinta terang di atas navy.
 */
function finalBottom(
  ctx: CanvasRenderingContext2D,
  cert: Certificate,
  qrImg: HTMLImageElement | null,
  y: number,
  dark: boolean,
): void {
  const cx = CERT_WIDTH / 2
  const fg = dark ? '#EBF4F0' : NAVY
  const sub = dark ? '#EBF4F0' : FINAL_GRAY
  ctx.textAlign = 'center'
  ctx.font = `700 19px ${FONT}`
  ctx.fillStyle = sub
  drawTracked(ctx, 'CERTIFICATE NO.', cx - 515, y, 5, 'center')
  finalBarcodeBars(ctx, cert.serial, cx - 515 - 152, y + 44, 304, 62, fg)
  ctx.font = `400 24px ${MONO_FONT}`
  ctx.fillStyle = fg
  drawTracked(ctx, cert.serial.toUpperCase(), cx - 515, y + 122, 2, 'center')

  ctx.font = `700 19px ${FONT}`
  ctx.fillStyle = sub
  drawTracked(ctx, 'DATE OF ISSUE', cx, y, 5, 'center')
  ctx.font = `600 34px ${FONT}`
  ctx.fillStyle = fg
  ctx.fillText(formatDateEn(cert.issued_at), cx, y + 62)

  ctx.font = `700 19px ${FONT}`
  ctx.fillStyle = sub
  drawTracked(ctx, 'SCAN TO VERIFY', cx + 515, y, 4, 'center')
  if (qrImg) {
    // QR digambar 152px (termasuk quiet zone margin) supaya area modul
    // ±140px seperti pratinjau, pusat tetap tepat 1392.
    ctx.drawImage(qrImg, cx + 515 - 76, y + 30, 152, 152)
  }
}

/** Ikon logo asli (berkas public/illustrations, tidak digambar ulang). */
function finalIcon(
  ctx: CanvasRenderingContext2D,
  assets: FinalAssets,
  x: number,
  y: number,
  size: number,
): void {
  if (assets.iconImg) ctx.drawImage(assets.iconImg, x, y, size, size)
}

function drawMentorFinal(
  ctx: CanvasRenderingContext2D,
  args: RenderCertificateArgs,
  qrImg: HTMLImageElement | null,
  assets: FinalAssets,
): void {
  const { cert, ownerName, courseTitle } = args
  const cx = CERT_WIDTH / 2
  ctx.textBaseline = 'top'
  finalGradient(ctx, '#1B2C44', '#0D1626')
  finalWaves(ctx, CERT_HEIGHT + 110, 70, 6, '22,134,94', 80)
  finalWaves(ctx, 150, 40, 3, '13,92,84', 55)
  finalDotGrid(ctx, 110, 120, 6, 4, 'rgba(163,230,196,0.31)')
  finalDotGrid(ctx, CERT_WIDTH - 110 - 5 * 34, 120, 6, 4, 'rgba(163,230,196,0.31)')
  ctx.fillStyle = 'rgba(163,230,196,0.16)'
  for (let yy = 300; yy < 830; yy += 86) {
    for (const x of [86, CERT_WIDTH - 86 - 30]) {
      roundRectPath(ctx, x, yy, 30, 44, 7)
      ctx.fill()
    }
  }
  ctx.strokeStyle = MINT
  ctx.lineWidth = 3
  ctx.strokeRect(40, 40, CERT_WIDTH - 80, CERT_HEIGHT - 80)
  ctx.strokeStyle = '#46786E'
  ctx.lineWidth = 1
  ctx.strokeRect(58, 58, CERT_WIDTH - 116, CERT_HEIGHT - 116)
  for (const [x, y] of [[40, 40], [CERT_WIDTH - 40, 40], [40, CERT_HEIGHT - 40], [CERT_WIDTH - 40, CERT_HEIGHT - 40]] as const) {
    finalDiamond(ctx, x, y, 13, MINT)
    finalDiamond(ctx, x, y, 6, NAVY)
  }
  finalIcon(ctx, assets, cx - 64, 92, 128)
  ctx.strokeStyle = MINT
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(cx, 156, 82, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = '#468C78'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(cx, 156, 94, 0, Math.PI * 2)
  ctx.stroke()

  finalText(ctx, 'CERTIFICATE OF MENTORSHIP', 252, 54, FINAL_LIGHT, { weight: 800, tracking: 6, maxWidth: 1300 })
  finalAccentLines(ctx, 344, 560, 400, MINT)
  finalText(ctx, 'MENTOR SINEAS  •  SINEVERSE', 330, 26, MINT, { weight: 700, tracking: 7 })
  finalText(ctx, 'Proudly presented to', 410, 38, '#BECDD7', { style: 'italic', family: SERIF_FONT })
  finalText(ctx, ownerName, 466, 88, FINAL_LIGHT, { weight: 800, maxWidth: 1280, minSize: 40 })
  ctx.strokeStyle = MINT
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(cx - 280, 592)
  ctx.lineTo(cx + 280, 592)
  ctx.stroke()
  finalDiamond(ctx, cx - 312, 592, 8, MINT)
  finalDiamond(ctx, cx + 312, 592, 8, MINT)
  finalText(ctx, 'in appreciation of dedicated mentorship in the course', 626, 33, '#D7E2E9')
  const course = cleanText(cert.program_name) ?? cleanText(courseTitle) ?? 'SINEVERSE'
  finalText(ctx, course, 682, 44, MINT, { weight: 800, maxWidth: 1250, minSize: 26 })
  // Periode nyata dari data mengampu (migrasi 127), bukan Jan–Des tahun
  // terbit. Sertifikat lama tanpa periode tercatat tidak mengarang
  // periode: barisnya diganti tanggal terbit.
  const fmtPeriodDate = (v: string | null | undefined) =>
    v
      ? new Date(`${v.slice(0, 10)}T00:00:00+07:00`).toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          timeZone: 'Asia/Jakarta',
        })
      : null
  const periodStart = fmtPeriodDate(cert.period_start)
  const periodEnd = fmtPeriodDate(cert.period_end)
  finalText(
    ctx,
    periodStart && periodEnd
      ? `Mentoring period: ${periodStart} – ${periodEnd}`
      : `Issued: ${fmtPeriodDate(cert.issued_at) ?? ''}`,
    744,
    31,
    '#D7E2E9',
    { weight: 500, maxWidth: 1250, minSize: 22 },
  )
  // Angka KPI nyata saat terbit (snapshot server). Rating kosong tampil
  // apa adanya, tidak dikarang.
  const kpi = cert.mentor_kpi
  if (kpi) {
    const ratingText = kpi.rating_no_data
      ? 'Student rating: no data yet'
      : `Student rating: ${kpi.rating_avg}/5 (${kpi.rating_count} ratings)`
    finalText(
      ctx,
      `${kpi.active_students} active students mentored  •  ${kpi.graded_pct ?? '—'}% of assignments graded  •  ${ratingText}`,
      788,
      26,
      MINT,
      { weight: 600, maxWidth: 1400, minSize: 18 },
    )
  }
  // Tanpa coretan tanda tangan: baris penyaji teks saja.
  finalText(ctx, 'Presented by Arif Hidayat, Founder of SINEVERSE', 830, 28, '#AABEC8')
  const note = cleanText(cert.note)
  if (note) {
    finalText(ctx, note.slice(0, 140), 868, 24, '#8FA6B5', {
      style: 'italic',
      maxWidth: 1150,
      minSize: 18,
    })
  }
  finalBottom(ctx, cert, qrImg, 920, true)
}

function drawExamFinal(
  ctx: CanvasRenderingContext2D,
  args: RenderCertificateArgs,
  qrImg: HTMLImageElement | null,
  assets: FinalAssets,
): void {
  const { cert, ownerName, courseTitle } = args
  const cx = CERT_WIDTH / 2
  ctx.textBaseline = 'top'
  finalGradient(ctx, '#FAFCFB', '#E8F4EF')
  // Pita gelombang sisi kiri-kanan.
  ctx.save()
  try {
    ctx.filter = 'blur(3px)'
  } catch {
    // Tanpa filter: pita tetap samar.
  }
  ctx.lineCap = 'round'
  for (const [sgn, x0] of [[-1, 0], [1, CERT_WIDTH]] as const) {
    for (let k = 0; k < 4; k++) {
      ctx.strokeStyle = `rgba(22,134,94,${(66 - k * 13) / 255})`
      ctx.lineWidth = 22 - k * 4
      ctx.beginPath()
      for (let y = 0; y <= CERT_HEIGHT; y += 10) {
        const x = x0 + sgn * (30 + k * 36 + 46 * Math.sin((y / CERT_HEIGHT) * Math.PI * 2 + k))
        if (y === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
  }
  ctx.restore()
  finalDotGrid(ctx, 170, 752, 6, 4, 'rgba(22,134,94,0.22)')
  finalDotGrid(ctx, CERT_WIDTH - 170 - 5 * 34, 752, 6, 4, 'rgba(22,134,94,0.22)')
  ctx.fillStyle = TEAL
  ctx.fillRect(0, 0, CERT_WIDTH, 18)
  ctx.fillStyle = MINT
  ctx.fillRect(0, 18, CERT_WIDTH, 6)
  ctx.strokeStyle = TEAL
  ctx.lineWidth = 4
  for (const [x, y, sx, sy] of [
    [52, 64, 1, 1],
    [CERT_WIDTH - 52, 64, -1, 1],
    [52, CERT_HEIGHT - 52, 1, -1],
    [CERT_WIDTH - 52, CERT_HEIGHT - 52, -1, -1],
  ] as const) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + sx * 90, y)
    ctx.moveTo(x, y)
    ctx.lineTo(x, y + sy * 90)
    ctx.stroke()
  }
  // Logo asli kiri atas: ikon + wordmark.
  finalIcon(ctx, assets, 130, 84, 104)
  if (assets.wordmarkImg) {
    const wm = assets.wordmarkImg
    const wmH = Math.round((340 * wm.naturalHeight) / wm.naturalWidth)
    ctx.drawImage(wm, 256, 84 + (104 - wmH) / 2, 340, wmH)
  } else {
    ctx.textAlign = 'left'
    ctx.fillStyle = NAVY
    ctx.font = `800 44px ${FONT}`
    ctx.fillText('SINEVERSE', 256, 104)
  }
  ctx.textAlign = 'center'
  ctx.fillStyle = TEAL
  ctx.font = `700 26px ${FONT}`
  drawTracked(ctx, args.jenjang === 'smp' ? 'SINEAS CILIK' : 'SINEAS MUDA', 1490, 104, 6, 'center')

  finalText(ctx, 'CERTIFICATE OF COMPETENCY', 238, 58, NAVY, { weight: 800, tracking: 4, maxWidth: 1350 })
  finalAccentLines(ctx, 336, 620, 470, TEAL)
  finalText(ctx, 'COMPETENCY EXAMINATION  •  SINEVERSE', 322, 25, TEAL, { weight: 700, tracking: 6 })
  finalText(ctx, 'This is to certify that', 404, 38, FINAL_GRAY, { style: 'italic', family: SERIF_FONT })
  finalText(ctx, ownerName, 458, 88, NAVY, { weight: 800, maxWidth: 1250, minSize: 40 })
  ctx.strokeStyle = MINT
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(cx - 200, 574)
  ctx.lineTo(cx + 200, 574)
  ctx.stroke()
  finalText(ctx, 'has passed the competency examination', 596, 33, FINAL_INK)
  finalText(ctx, examTitleFor(cert, courseTitle), 642, 40, FINAL_TEAL, {
    weight: 800,
    maxWidth: 1280,
    minSize: 24,
  })
  // Lingkaran skor.
  const ccy = 796
  const r = 66
  ctx.strokeStyle = MINT
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(cx, ccy, r + 14, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = TEAL
  ctx.lineWidth = 3
  ctx.beginPath()
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2
    ctx.moveTo(cx + (r + 20) * Math.cos(a), ccy + (r + 20) * Math.sin(a))
    ctx.lineTo(cx + (r + 30) * Math.cos(a), ccy + (r + 30) * Math.sin(a))
  }
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, ccy, r, 0, Math.PI * 2)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = TEAL
  ctx.lineWidth = 5
  ctx.stroke()
  finalText(ctx, 'SCORE', ccy - 46, 20, FINAL_GRAY, { weight: 700, tracking: 5 })
  const score = certScore(cert)
  const scoreText = score === null ? '—' : Number.isInteger(score) ? String(score) : score.toFixed(1)
  finalText(ctx, scoreText, ccy - 16, 62, NAVY, { weight: 800, maxWidth: 118, minSize: 34 })
  const detailParts: string[] = []
  if (args.examPassingScore !== null && args.examPassingScore !== undefined) {
    detailParts.push(`Passing score: ${args.examPassingScore}`)
  }
  const course = cleanText(courseTitle)
  if (course) detailParts.push(`Course: ${course}`)
  if (detailParts.length > 0) {
    finalText(ctx, detailParts.join('  •  '), 908, 27, FINAL_GRAY, { weight: 500, maxWidth: 1250, minSize: 20 })
  }
  finalBottom(ctx, cert, qrImg, 970, false)
}

/** Rentang tanggal acara Inggris (WIB): "12–14 December 2026". */
function formatEventRange(startsAt: string, endsAt: string | null | undefined): string {
  const fmt = (v: string, opts: Intl.DateTimeFormatOptions) =>
    new Date(v).toLocaleDateString('en-GB', { ...opts, timeZone: 'Asia/Jakarta' })
  const startDay = fmt(startsAt, { day: 'numeric' })
  const startMonthYear = fmt(startsAt, { month: 'long', year: 'numeric' })
  if (!endsAt) return `${startDay} ${startMonthYear}`
  const endDay = fmt(endsAt, { day: 'numeric' })
  const endMonthYear = fmt(endsAt, { month: 'long', year: 'numeric' })
  if (startDay === endDay && startMonthYear === endMonthYear) return `${startDay} ${startMonthYear}`
  if (startMonthYear === endMonthYear) return `${startDay}–${endDay} ${startMonthYear}`
  return `${startDay} ${startMonthYear} – ${endDay} ${endMonthYear}`
}

function drawEventFinal(
  ctx: CanvasRenderingContext2D,
  args: RenderCertificateArgs,
  qrImg: HTMLImageElement | null,
  assets: FinalAssets,
): void {
  const { cert, ownerName, courseTitle } = args
  const cx = CERT_WIDTH / 2
  ctx.textBaseline = 'top'
  finalGradient(ctx, '#FAFCFB', '#EAF6F1')
  // Pita teal bergelombang di atas.
  ctx.fillStyle = FINAL_TEAL
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(CERT_WIDTH, 0)
  for (let x = CERT_WIDTH; x >= 0; x -= 8) {
    ctx.lineTo(x, 250 + 46 * Math.sin((x / CERT_WIDTH) * Math.PI * 2))
  }
  ctx.closePath()
  ctx.fill()
  const waveLine = (base: number, amp: number, phase: number, color: string, width: number) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    for (let x = 0; x <= CERT_WIDTH; x += 8) {
      const y = base + amp * Math.sin((x / CERT_WIDTH) * Math.PI * 2 + phase)
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  waveLine(268, 46, 0, 'rgba(163,230,196,0.86)', 10)
  waveLine(292, 40, 0.5, 'rgba(22,134,94,0.47)', 5)
  // Confetti + bintang emas simetris cermin kiri-kanan.
  const rand = seededRandom(7)
  ctx.fillStyle = 'rgba(22,134,94,0.31)'
  for (let i = 0; i < 46; i++) {
    const x = 90 + rand() * 240
    const y = 360 + rand() * 490
    const r = 3 + rand() * 4
    for (const xx of [x, CERT_WIDTH - x]) {
      ctx.beginPath()
      ctx.arc(xx, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.fillStyle = 'rgba(212,175,55,0.78)'
  for (const [x, y] of [[180, 440], [CERT_WIDTH - 180, 440], [240, 780], [CERT_WIDTH - 240, 780], [150, 620], [CERT_WIDTH - 150, 620]] as const) {
    ctx.beginPath()
    const pts: [number, number][] = [
      [x, y - 16], [x + 5, y - 5], [x + 16, y], [x + 5, y + 5],
      [x, y + 16], [x - 5, y + 5], [x - 16, y], [x - 5, y - 5],
    ]
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)))
    ctx.closePath()
    ctx.fill()
  }
  // Perforasi tiket sisi.
  ctx.fillStyle = 'rgba(13,92,84,0.27)'
  for (let yy = 360; yy < 850; yy += 64) {
    for (const x of [44, CERT_WIDTH - 44]) {
      ctx.beginPath()
      ctx.arc(x, yy, 13, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  finalIcon(ctx, assets, cx - 56, 52, 112)
  finalText(ctx, 'SINEVERSE', 182, 34, FINAL_LIGHT, { weight: 800, tracking: 10 })
  finalAccentLines(ctx, 396, 700, 590, TEAL)
  finalText(ctx, 'CERTIFICATE OF PARTICIPATION', 368, 56, NAVY, { weight: 800, tracking: 3, maxWidth: 1320 })
  finalText(ctx, 'Proudly presented to', 466, 38, FINAL_GRAY, { style: 'italic', family: SERIF_FONT })
  finalText(ctx, ownerName, 524, 84, NAVY, { weight: 800, maxWidth: 1200, minSize: 40 })
  ctx.strokeStyle = MINT
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(cx - 260, 636)
  ctx.lineTo(cx + 260, 636)
  ctx.stroke()
  finalText(ctx, 'for participating in', 656, 33, FINAL_INK)
  const eventName = cleanText(cert.program_name) ?? cleanText(courseTitle) ?? 'SINEVERSE Event'
  // Nama acara panjang: menyusut, lalu dua baris bila tetap tidak muat.
  let eventSize = 46
  ctx.font = `800 ${eventSize}px ${FONT}`
  while (eventSize > 34 && ctx.measureText(eventName).width > 1250) {
    eventSize -= 2
    ctx.font = `800 ${eventSize}px ${FONT}`
  }
  let heldTop = 788
  if (ctx.measureText(eventName).width <= 1250) {
    finalText(ctx, eventName, 710, eventSize, FINAL_TEAL, { weight: 800, maxWidth: 1250, minSize: 34 })
  } else {
    ctx.font = `800 36px ${FONT}`
    const lines = wrapText(ctx, eventName, 1200).slice(0, 2)
    lines.forEach((line, i) =>
      finalText(ctx, line, 700 + i * 46, 36, FINAL_TEAL, { weight: 800, maxWidth: 1200, minSize: 28 }),
    )
    heldTop = 700 + lines.length * 46 + 14
  }
  const heldParts: string[] = []
  if (args.eventStartsAt) {
    heldParts.push(`Held on ${formatEventRange(args.eventStartsAt, args.eventEndsAt)}`)
  }
  const location = cleanText(args.eventLocation)
  if (location) heldParts.push(location)
  if (heldParts.length > 0) {
    finalText(ctx, heldParts.join('  •  '), heldTop, 30, FINAL_GRAY, { weight: 500, maxWidth: 1250, minSize: 20 })
  }
  finalBottom(ctx, cert, qrImg, 918, false)
}

function drawWorkFinal(
  ctx: CanvasRenderingContext2D,
  args: RenderCertificateArgs,
  qrImg: HTMLImageElement | null,
  assets: FinalAssets,
): void {
  const { cert, ownerName, courseTitle } = args
  const cx = CERT_WIDTH / 2
  ctx.textBaseline = 'top'
  finalGradient(ctx, '#162236', '#0A101C')
  // Bintang halus simetris cermin + titik emas.
  const rand = seededRandom(11)
  ctx.fillStyle = 'rgba(245,248,250,0.27)'
  for (let i = 0; i < 60; i++) {
    const x = 60 + rand() * (CERT_WIDTH / 2 - 60)
    const y = 140 + rand() * (CERT_HEIGHT - 300)
    const r = 2 + rand() * 2
    for (const xx of [x, CERT_WIDTH - x]) {
      ctx.beginPath()
      ctx.arc(xx, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  finalDotGrid(ctx, 150, 300, 5, 3, 'rgba(212,175,55,0.31)')
  finalDotGrid(ctx, CERT_WIDTH - 150 - 4 * 34, 300, 5, 3, 'rgba(212,175,55,0.31)')
  finalWaves(ctx, CERT_HEIGHT + 70, 55, 4, '13,92,84', 75)
  // Filmstrip atas-bawah terpusat (21 lubang, x0=95..1659).
  const n = 21
  const fw = 44
  const gap = 32
  const x0 = (CERT_WIDTH - (n * fw + (n - 1) * gap)) / 2
  ctx.fillStyle = 'rgba(163,230,196,0.43)'
  for (const yy of [54, CERT_HEIGHT - 54 - 30]) {
    for (let i = 0; i < n; i++) {
      roundRectPath(ctx, x0 + i * (fw + gap), yy, fw, 30, 7)
      ctx.fill()
    }
  }
  ctx.strokeStyle = FINAL_GOLD
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(x0, 112)
  ctx.lineTo(CERT_WIDTH - x0, 112)
  ctx.moveTo(x0, CERT_HEIGHT - 112)
  ctx.lineTo(CERT_WIDTH - x0, CERT_HEIGHT - 112)
  ctx.stroke()
  // Logo asli kiri atas + nama + tagline.
  finalIcon(ctx, assets, 130, 130, 96)
  ctx.textAlign = 'left'
  ctx.fillStyle = FINAL_LIGHT
  ctx.font = `800 40px ${FONT}`
  ctx.fillText('SINEVERSE', 248, 140)
  ctx.fillStyle = MINT
  ctx.font = `700 17px ${FONT}`
  drawTracked(ctx, 'LEARN. CREATE. COLLABORATE.', 250, 190, 3, 'left')
  ctx.textAlign = 'center'
  ctx.font = `700 25px ${FONT}`
  drawTracked(ctx, 'SINEVERSE AWARDS', 1450, 158, 6, 'center')

  finalText(ctx, 'CERTIFICATE OF ACHIEVEMENT', 300, 56, FINAL_LIGHT, { weight: 800, tracking: 4, maxWidth: 1320 })
  finalAccentLines(ctx, 388, 560, 430, FINAL_GOLD)
  // Laurel emas kiri-kanan nama.
  for (const sgn of [-1, 1] as const) {
    const arcCx = cx + sgn * 600
    ctx.strokeStyle = FINAL_GOLD
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.ellipse(
      arcCx,
      555,
      110,
      125,
      0,
      sgn < 0 ? (105 * Math.PI) / 180 : (-75 * Math.PI) / 180,
      sgn < 0 ? (255 * Math.PI) / 180 : (75 * Math.PI) / 180,
    )
    ctx.stroke()
    ctx.fillStyle = FINAL_GOLD
    for (let i = 0; i < 6; i++) {
      const t = ((sgn < 0 ? 125 + i * 22 : 55 - i * 22) * Math.PI) / 180
      const x = arcCx + 110 * Math.cos(t)
      const y = 555 + 125 * Math.sin(t)
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(t + Math.PI / 2)
      ctx.beginPath()
      ctx.ellipse(0, 0, 16, 6.5, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  }
  finalText(ctx, 'Proudly presented to', 404, 38, '#BECDD7', { style: 'italic', family: SERIF_FONT })
  finalText(ctx, ownerName, 462, 80, FINAL_LIGHT, { weight: 800, maxWidth: 980, minSize: 38 })
  finalText(ctx, 'for the award-winning work', 592, 33, '#D7E2E9')
  const program = cleanText(cert.program_name) ?? cleanText(courseTitle) ?? 'SINEVERSE Competition'
  const workTitle = cleanText(args.workTitle)
  finalText(ctx, `“${workTitle ?? program}”`, 648, 52, MINT, {
    style: 'italic',
    family: SERIF_FONT,
    maxWidth: 1050,
    minSize: 30,
  })
  // Piala kecil emas.
  const tx = cx
  const ty = 724
  ctx.fillStyle = FINAL_GOLD
  ctx.beginPath()
  ctx.moveTo(tx - 26, ty)
  ctx.lineTo(tx + 26, ty)
  ctx.lineTo(tx + 18, ty + 34)
  ctx.lineTo(tx - 18, ty + 34)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = FINAL_GOLD
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.ellipse(tx - 29, ty + 14, 15, 16, 0, Math.PI / 2, Math.PI * 1.5)
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(tx + 29, ty + 14, 15, 16, 0, -Math.PI / 2, Math.PI / 2)
  ctx.stroke()
  ctx.fillRect(tx - 5, ty + 34, 10, 14)
  ctx.fillRect(tx - 20, ty + 48, 40, 8)
  // Kategori/peringkat dari snapshot achievement server + festival.
  const achievement = cleanText(cert.achievement_description) ?? ''
  const rank = achievement.match(/peringkat\s+(\d+)/i)?.[1]
  const category = achievement.match(/kategori\s+(.+)$/i)?.[1]?.trim()
  const bottomParts: string[] = []
  if (rank) bottomParts.push(`Rank ${rank}`)
  if (category) bottomParts.push(category)
  if (workTitle) bottomParts.push(program)
  if (bottomParts.length === 0) bottomParts.push('Winner')
  finalText(ctx, bottomParts.join('  •  '), 800, 32, FINAL_LIGHT, {
    weight: 700,
    tracking: 2,
    maxWidth: 1250,
    minSize: 20,
  })
  finalBottom(ctx, cert, qrImg, 880, true)
}

// ---------------------------------------------------------------------------
// Render utama
// ---------------------------------------------------------------------------

function formatDateEn(value: string): string {
  // P13 (audit 23 Nov 2026): format dalam WIB, bukan timezone lokal
  // browser — tanggal terbit bisa bergeser satu hari di sekitar tengah
  // malam UTC bila issued_at (UTC) diformat tanpa timeZone.
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  })
}

async function ensureFonts(): Promise<void> {
  try {
    await document.fonts.ready
    await Promise.all(
      [
        '700 108px "Plus Jakarta Sans"',
        '700 96px "Plus Jakarta Sans"',
        '700 40px "Plus Jakarta Sans"',
        '700 38px "Plus Jakarta Sans"',
        '700 36px "Plus Jakarta Sans"',
        '700 28px "Plus Jakarta Sans"',
        '700 26px "Plus Jakarta Sans"',
        '700 24px "Plus Jakarta Sans"',
        '700 22px "Plus Jakarta Sans"',
        '700 20px "Plus Jakarta Sans"',
        '700 18px "Plus Jakarta Sans"',
        '700 17px "Plus Jakarta Sans"',
        '400 34px "Plus Jakarta Sans"',
        '400 30px "Plus Jakarta Sans"',
        '400 28px "Plus Jakarta Sans"',
        '400 22px "Plus Jakarta Sans"',
        '400 20px "Plus Jakarta Sans"',
        '400 19px "Plus Jakarta Sans"',
        '400 18px "Plus Jakarta Sans"',
        '400 16px "Plus Jakarta Sans"',
        '400 14px "Plus Jakarta Sans"',
        'italic 700 32px "Plus Jakarta Sans"',
        'italic 400 26px "Plus Jakarta Sans"',
      ].map((f) => document.fonts.load(f).catch(() => undefined)),
    )
  } catch {
    // Font gagal dimuat: lanjut dengan sans-serif fallback.
  }
}

/**
 * Gambar sertifikat ke canvas apa pun (pratinjau di kartu maupun PNG
 * resolusi penuh). Semua koordinat ditulis dalam ruang dasar 1754x1240
 * lalu diskalakan ke ukuran canvas. `cert.type === 'mentor'` memakai
 * desain apresiasi; jenis lain memakai desain completion.
 */
export async function renderCertificate(
  canvas: HTMLCanvasElement,
  args: RenderCertificateArgs,
): Promise<void> {
  const { cert, ownerName, courseTitle } = args
  const isMentor = cert.type === 'mentor'
  // Desain khusus SMP: jenjang dari kursus; fallback judul kursus SMP
  // bila pemanggil lama belum mengirim jenjang.
  const isSmp =
    !isMentor &&
    cert.type === 'course' &&
    (args.jenjang === 'smp' ||
      (args.jenjang == null && courseTitle === 'Membuat Film Pertamaku'))

  await ensureFonts()

  // QR untuk semua tipe, termasuk mentor (audit 14 Des 2026), selama
  // token/serial verifikasi tersedia. P14 (audit 23 Nov 2026):
  // kegagalan QR tidak lagi ditelan — sertifikat tanpa QR verifikasi
  // tidak boleh terunduh diam-diam. Pratinjau (CertificatesPage) sudah
  // menangkap throw ini dan tetap menampilkan kartu info teks; unduhan
  // menampilkan pesan error ini ke pengguna.
  let qrImg: HTMLImageElement | null = null
  if (cert.verification_token_hash || cert.serial) {
    try {
      const dataUrl = await QRCode.toDataURL(verificationLink(cert), {
        width: 360,
        margin: 1,
        // Kelulusan + empat tipe final: tanpa plakat putih. Mentor/karya
        // berlatar navy memakai modul terang seperti pratinjau final.
        ...(cert.type === 'academy' || cert.type === 'exam' || cert.type === 'event'
          ? { color: { dark: '#172438', light: '#00000000' } }
          : cert.type === 'mentor' || cert.type === 'work'
            ? { color: { dark: '#EBF4F0', light: '#00000000' } }
            : {}),
      })
      qrImg = await loadImage(dataUrl)
    } catch {
      throw new Error('Kode QR verifikasi gagal dibuat. Coba unduh ulang sertifikat.')
    }
  }

  // Latar Sineas Cilik: gambar premium hasil generate AI (SVG berisi
  // JPEG base64, pola yang sama dengan sampul kursus SMP). Kegagalan
  // memuat tidak menggagalkan sertifikat: drawSmpCertificate memakai
  // bingkai canvas cadangan.
  let smpBgImg: HTMLImageElement | null = null
  let smpLogoImg: HTMLImageElement | null = null
  let smpIconImg: HTMLImageElement | null = null
  if (isSmp) {
    try {
      smpBgImg = await loadImage(
        `${import.meta.env.BASE_URL}illustrations/sertifikat-sineas-cilik-latar.svg`,
      )
    } catch {
      smpBgImg = null
    }
    try {
      smpLogoImg = await loadImage(
        `${import.meta.env.BASE_URL}illustrations/logo-sineverse-wordmark.svg`,
      )
    } catch {
      smpLogoImg = null
    }
    try {
      smpIconImg = await loadImage(
        `${import.meta.env.BASE_URL}illustrations/logo-sineverse-ikon.svg`,
      )
    } catch {
      smpIconImg = null
    }
  }

  // Latar premium + logo wordmark Sineas Muda: sertifikat penyelesaian
  // semua kursus (tipe 'academy' = kelulusan Akademi) dan sertifikat
  // per kursus SMA/SMK (tipe 'course', wording menyesuaikan kursus).
  // Bila salah satu gagal dimuat, desain lama dipakai utuh (fallback).
  const isSineasMuda =
    !isMentor && !isSmp && (cert.type === 'course' || cert.type === 'academy')
  let mudaBgImg: HTMLImageElement | null = null
  let mudaLogoImg: HTMLImageElement | null = null
  let mudaIconImg: HTMLImageElement | null = null
  if (isSineasMuda) {
    // Per kursus (alternatif B) latarnya digambar canvas; hanya
    // kelulusan yang memakai latar premium hasil generate.
    try {
      mudaLogoImg = await loadImage(
        `${import.meta.env.BASE_URL}illustrations/logo-sineverse-wordmark.svg`,
      )
    } catch {
      mudaLogoImg = null
    }
    if (cert.type === 'academy') {
      try {
        mudaBgImg = await loadImage(
          `${import.meta.env.BASE_URL}illustrations/sertifikat-sineas-muda-latar.svg`,
        )
      } catch {
        mudaBgImg = null
      }
    }
    try {
      mudaIconImg = await loadImage(
        `${import.meta.env.BASE_URL}illustrations/logo-sineverse-ikon.svg`,
      )
    } catch {
      mudaIconImg = null
    }
  }

  // Empat tipe final memakai logo asli (ikon semua tipe, wordmark ujian).
  const isFinalFour =
    cert.type === 'mentor' || cert.type === 'exam' || cert.type === 'event' || cert.type === 'work'
  const finalAssets: FinalAssets = { iconImg: null, wordmarkImg: null }
  if (isFinalFour) {
    try {
      finalAssets.iconImg = await loadImage(
        `${import.meta.env.BASE_URL}illustrations/logo-sineverse-ikon.svg`,
      )
    } catch {
      finalAssets.iconImg = null
    }
    try {
      finalAssets.wordmarkImg = await loadImage(
        `${import.meta.env.BASE_URL}illustrations/logo-sineverse-wordmark.svg`,
      )
    } catch {
      finalAssets.wordmarkImg = null
    }
  }

  let signatureImg: HTMLImageElement | null = null
  if (cert.type === 'academy' && args.founderSignatureImage) {
    try { signatureImg = await loadImage(args.founderSignatureImage) } catch { signatureImg = null }
  }

  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas tidak didukung di browser ini.')
  const s = canvas.width / CERT_WIDTH
  ctx.save()
  ctx.scale(s, s)

  const cx = CERT_WIDTH / 2
  if (cert.type === 'mentor') {
    drawMentorFinal(ctx, args, qrImg, finalAssets)
  } else if (cert.type === 'exam') {
    drawExamFinal(ctx, args, qrImg, finalAssets)
  } else if (cert.type === 'event') {
    drawEventFinal(ctx, args, qrImg, finalAssets)
  } else if (cert.type === 'work') {
    drawWorkFinal(ctx, args, qrImg, finalAssets)
  } else if (isSmp) {
    drawSmpCertificate(ctx, cert, ownerName, courseTitle, qrImg, smpBgImg, smpLogoImg, smpIconImg)
  } else if (cert.type === 'academy' && mudaBgImg && mudaLogoImg) {
    // Kelulusan v6 dua halaman: renderCertificate = halaman depan.
    drawGraduationFront(ctx, cert, ownerName, qrImg, mudaBgImg, mudaLogoImg, mudaIconImg, signatureImg, graduationRowsFor(args))
  } else if (cert.type === 'course' && !isMentor && !isSmp) {
    // Sineas Muda per kursus: alternatif B (14 Des 2026).
    drawSineasMudaCourseAltB(ctx, cert, ownerName, courseTitle, qrImg, mudaIconImg)
  } else {
  // Latar + bingkai + merek + nomor + segel (desain SMA/SMK + mentor).
  ctx.fillStyle = '#FDFEFF'
  ctx.fillRect(0, 0, CERT_WIDTH, CERT_HEIGHT)
  drawBackgroundMotifs(ctx)
  drawFrame(ctx)
  drawBrand(ctx)
  drawCertNo(ctx, cert.serial)
  drawSeal(ctx, isMentor ? 'mentor' : 'completion')

  ctx.textAlign = 'center'
  ctx.fillStyle = NAVY

  if (!isMentor) {
    // ---- CERTIFICATE (course / academy / exam / event / work) ----
    // B5: tiap jenis punya isi yang jujur — hanya course yang mengklaim
    // kelulusan course (4 kotak syarat). Jenis lain memakai bingkai dan
    // bahasa yang sama, tapi tanpa klaim course: academy = kelulusan
    // Academy, exam = lulus ujian kompetensi, event = partisipasi,
    // work = prestasi produksi film di kompetisi.
    const program = cleanText(cert.program_name) ?? cleanText(courseTitle) ?? 'SINEVERSE'
    // Empat tipe final sudah dirutekan ke desain baru di atas; cabang
    // lama ini kini hanya cadangan course/academy.
    const isCourse = cert.type === 'course'
    const isAcademy = cert.type === 'academy'
    const isEvent = false
    const isWork = false
    const isExam = false
    // Ujian: pil mencetak NAMA UJIAN (bukan nama kursus) + baris detail
    // kursus/skor di bawah pil, supaya beberapa ujian di kursus yang
    // sama tampak beda (audit 14 Des 2026).
    const examTitle = isExam ? examTitleFor(cert, courseTitle) : null
    const examScore = isExam ? certScore(cert) : null
    const detailParts: string[] = []
    if (isExam) {
      if (courseTitle && courseTitle !== examTitle) detailParts.push(`Course: ${courseTitle}`)
      if (examScore !== null) detailParts.push(`Score: ${formatScore(examScore)}`)
    } else if (isWork || isEvent) {
      const achievement = cleanText(cert.achievement_description)
      if (achievement && achievement !== program) detailParts.push(achievement)
    }
    const detailText = detailParts.length > 0 ? detailParts.join('  •  ') : null
    const title2 = isEvent
      ? 'OF PARTICIPATION'
      : isWork
        ? 'OF ACHIEVEMENT'
        : isExam
          ? 'OF COMPETENCY'
          : 'OF COMPLETION'
    const titleTracking = title2 === 'OF COMPLETION' ? 16 : 14
    const showBoxes = isCourse
    const pillText = isCourse
      ? (courseTitle ?? 'SINEVERSE')
      : isAcademy
        ? 'SINEVERSE Academy'
        : isExam
          ? (examTitle as string)
          : program
    const bodySegments: { text: string; bold: boolean }[] = isCourse
      ? [
          { text: 'for successfully completing the ', bold: false },
          { text: 'SINEVERSE', bold: true },
          { text: ' program as a member, by fulfilling all requirements:', bold: false },
        ]
      : isAcademy
        ? [
            { text: 'for successfully completing the ', bold: false },
            { text: 'SINEVERSE Academy', bold: true },
            { text: ' program', bold: false },
          ]
        : isEvent
          ? [
              // Acara diterbitkan hanya untuk yang ditandai hadir.
              { text: 'for attending ', bold: false },
              { text: program, bold: true },
            ]
          : isWork
            ? [
                // Karya diterbitkan hanya untuk pemenang kompetisi.
                { text: 'for the winning film production in the competition ', bold: false },
                { text: program, bold: true },
              ]
            : [
                { text: 'for successfully passing the competency exam:', bold: false },
              ]
    ctx.font = `700 108px ${FONT}`
    ctx.fillText('CERTIFICATE', cx, 230)
    ctx.font = `700 38px ${FONT}`
    drawTracked(ctx, title2, cx, 292, titleTracking, 'center')
    const subW = trackedWidth(ctx, title2, titleTracking)
    ctx.strokeStyle = TEAL
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(cx - subW / 2 - 150, 280)
    ctx.lineTo(cx - subW / 2 - 30, 280)
    ctx.moveTo(cx + subW / 2 + 30, 280)
    ctx.lineTo(cx + subW / 2 + 150, 280)
    ctx.stroke()

    ctx.fillStyle = NAVY
    ctx.font = `400 34px ${FONT}`
    ctx.fillText('This certificate is proudly presented to', cx, 372)

    const nameBase = drawRecipientName(ctx, ownerName, 470)

    // Alur vertikal mengikuti baseline nama (nama 2 baris menggeser
    // semua ke bawah); bila barcode akan keluar bingkai, rapatkan.
    // Proporsi mengikuti referensi: garis teal ~52px di bawah baseline
    // nama, baris syarat ~60px di bawah garis, kotak ~54px di bawahnya.
    // B5: tanpa kotak syarat (bukan course), pill naik mengisi ruangnya.
    let boxH = 165
    let ruleY = nameBase + 52
    let reqY = ruleY + 60
    let boxesY = reqY + 54
    let pillY = showBoxes ? boxesY + boxH + 28 : reqY + 54
    // Baris detail (kursus/skor ujian, capaian karya/acara) di bawah pil
    // menggeser tanggal/barcode/slogan ke bawah.
    const detailOffset = detailText ? 46 : 0
    let givenY = pillY + 72 + 42 + detailOffset
    let barcodeTop = givenY + 10
    let barH = 64
    let keepY = givenY + 70
    if (barcodeTop + 28 + barH + 28 > 1196) {
      boxH = 150
      ruleY = nameBase + 48
      reqY = ruleY + 56
      boxesY = reqY + 48
      pillY = showBoxes ? boxesY + boxH + 22 : reqY + 48
      givenY = pillY + 72 + 34 + detailOffset
      barcodeTop = givenY + 8
      barH = 56
      keepY = givenY + 62
    }

    ctx.strokeStyle = TEAL
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(cx - 480, ruleY)
    ctx.lineTo(cx + 480, ruleY)
    ctx.stroke()

    ctx.fillStyle = NAVY
    drawRichLine(ctx, bodySegments, cx, reqY, 28)

    if (showBoxes) drawRequirementBoxes(ctx, boxesY, boxH)

    // Pill: nama course (course), "SINEVERSE Academy" (academy), nama
    // ujian (exam), atau nama program/event/kompetisi (event/work).
    // Nama panjang diperkecil supaya pil tidak keluar bingkai.
    let pillSize = 38
    ctx.font = `700 ${pillSize}px ${FONT}`
    while (pillSize > 22 && ctx.measureText(pillText).width + 100 > 1280) {
      pillSize -= 2
      ctx.font = `700 ${pillSize}px ${FONT}`
    }
    const pillW = ctx.measureText(pillText).width + 100
    ctx.fillStyle = MINT_PILL
    roundRectPath(ctx, cx - pillW / 2, pillY, pillW, 72, 36)
    ctx.fill()
    ctx.fillStyle = NAVY
    ctx.fillText(pillText, cx, pillY + 48)

    if (detailText) {
      ctx.fillStyle = NAVY
      let detailSize = 30
      ctx.font = `700 ${detailSize}px ${FONT}`
      while (detailSize > 20 && ctx.measureText(detailText).width > 1200) {
        detailSize -= 2
        ctx.font = `700 ${detailSize}px ${FONT}`
      }
      ctx.fillText(detailText, cx, pillY + 72 + 40)
    }

    ctx.font = `400 30px ${FONT}`
    ctx.fillText(`Given on ${formatDateEn(cert.issued_at)}`, cx, givenY)

    // Bawah: barcode verifikasi kiri, slogan tengah, QR kanan.
    // (Tidak ada tanda tangan: barcode Code 39 mengodekan serial.)
    drawBarcode(ctx, cert.serial, 270, barcodeTop, barH)

    ctx.fillStyle = NAVY
    ctx.font = `700 24px ${FONT}`
    drawTracked(ctx, 'KEEP LEARNING. KEEP CREATING.', cx, keepY, 6, 'center')
    const keepW = trackedWidth(ctx, 'KEEP LEARNING. KEEP CREATING.', 6)
    ctx.strokeStyle = TEAL
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(cx - keepW / 2 - 130, keepY - 8)
    ctx.lineTo(cx - keepW / 2 - 30, keepY - 8)
    ctx.moveTo(cx + keepW / 2 + 30, keepY - 8)
    ctx.lineTo(cx + keepW / 2 + 130, keepY - 8)
    ctx.stroke()

    if (qrImg) {
      ctx.drawImage(qrImg, 1400, 920, 140, 140)
    }
    ctx.fillStyle = NAVY
    ctx.font = `700 20px ${FONT}`
    ctx.fillText('Verify Certificate', 1470, 1100)
    ctx.font = `700 18px ${FONT}`
    ctx.fillText(cert.serial, 1470, 1126)

    // Petunjuk verifikasi (tanpa URL): barcode hanya menampilkan nomor,
    // jadi pemeriksa perlu tahu kode itu untuk apa. Dua baris di bawah
    // blok barcode/QR; lebar maks. 800px supaya tidak menyentuh barcode
    // kiri maupun keterangan QR kanan.
    drawVerifyInstruction(
      ctx,
      'To verify this certificate is genuine, scan the QR code or enter the Verification Code on the SINEVERSE Certificate Verification page.',
      800,
      1168,
    )
  } else {
    // ---- CERTIFICATE OF APPRECIATION (mentor) ----
    drawTitleLaurel(ctx, false)
    drawTitleLaurel(ctx, true)
    ctx.font = `700 108px ${FONT}`
    ctx.fillText('CERTIFICATE', cx, 230)
    ctx.font = `700 38px ${FONT}`
    drawTracked(ctx, 'OF APPRECIATION', cx, 292, 14, 'center')
    const subW = trackedWidth(ctx, 'OF APPRECIATION', 14)
    ctx.strokeStyle = TEAL
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(cx - subW / 2 - 150, 280)
    ctx.lineTo(cx - subW / 2 - 30, 280)
    ctx.moveTo(cx + subW / 2 + 30, 280)
    ctx.lineTo(cx + subW / 2 + 150, 280)
    ctx.stroke()

    ctx.fillStyle = NAVY
    ctx.font = `400 34px ${FONT}`
    ctx.fillText('This certificate is proudly presented to', cx, 372)

    const nameBase = drawRecipientName(ctx, ownerName, 470)

    // Garis teal rapat di bawah baseline nama seperti referensi (~52px).
    const ruleY = nameBase + 52
    ctx.strokeStyle = TEAL
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(cx - 480, ruleY)
    ctx.lineTo(cx + 480, ruleY)
    ctx.stroke()

    // Pill "SINEVERSE Mentor" + garis teal di sampingnya.
    ctx.font = `700 36px ${FONT}`
    const pillText = 'SINEVERSE Mentor'
    const pillW = ctx.measureText(pillText).width + 100
    const pillY = ruleY + 60
    ctx.strokeStyle = TEAL
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(cx - pillW / 2 - 170, pillY + 36)
    ctx.lineTo(cx - pillW / 2 - 30, pillY + 36)
    ctx.moveTo(cx + pillW / 2 + 30, pillY + 36)
    ctx.lineTo(cx + pillW / 2 + 170, pillY + 36)
    ctx.stroke()
    ctx.fillStyle = MINT_PILL
    roundRectPath(ctx, cx - pillW / 2, pillY, pillW, 72, 36)
    ctx.fill()
    ctx.fillStyle = NAVY
    ctx.fillText(pillText, cx, pillY + 48)

    // Isi: apresiasi + kalimat italic. Lebar 1080 supaya barisnya pecah
    // seperti referensi (3 baris, "SINEVERSE." sendiri di baris terakhir).
    ctx.font = `400 30px ${FONT}`
    const body =
      'In sincere appreciation for your dedication, expertise, and valuable contribution in guiding and inspiring our community throughout the learning journey at SINEVERSE.'
    const bodyLines = wrapText(ctx, body, 1080)
    let y = pillY + 72 + 92
    for (const line of bodyLines) {
      ctx.fillText(line, cx, y)
      y += 44
    }
    y += 12
    ctx.font = `italic 700 32px ${FONT}`
    const italicLines = wrapText(ctx, 'Together, we learn more, create more, and grow together.', 1150)
    for (const line of italicLines) {
      ctx.fillText(line, cx, y)
      y += 46
    }
    // B10: alasan apresiasi dipotong di 140 karakter (sama seperti
    // batas textarea di AdminCertificatesPage) supaya tidak meluber.
    const noteText = cert.note ? cert.note.slice(0, 140) : null
    if (noteText) {
      y += 6
      ctx.fillStyle = MUTED
      ctx.font = `italic 400 26px ${FONT}`
      const noteLines = wrapText(ctx, noteText, 1000)
      for (const line of noteLines) {
        ctx.fillText(line, cx, y)
        y += 36
      }
    }

    // Bawah: tanggal kiri (tanpa kota hardcode — audit 14 Des 2026),
    // barcode verifikasi tengah, QR verifikasi + slogan kanan.
    // (Tidak ada tanda tangan: barcode Code 39 mengodekan serial.)
    ctx.textAlign = 'left'
    ctx.fillStyle = NAVY
    ctx.font = `400 28px ${FONT}`
    ctx.fillText(`Given on ${formatDateEn(cert.issued_at)}`, 150, 1059)
    ctx.strokeStyle = TEAL
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(150, 1077)
    ctx.lineTo(480, 1077)
    ctx.stroke()

    const bcTop = Math.min(Math.max(1032, y + 4), 1084)
    drawBarcode(ctx, cert.serial, cx, bcTop, 56)

    // QR verifikasi kanan bawah, sejajar blok QR desain completion;
    // slogan turun ke bawah keterangan QR supaya tidak bertabrakan.
    if (qrImg) {
      ctx.drawImage(qrImg, 1428, 852, 124, 124)
      ctx.textAlign = 'center'
      ctx.fillStyle = NAVY
      ctx.font = `700 20px ${FONT}`
      ctx.fillText('Verify Certificate', 1490, 1004)
      ctx.font = `700 18px ${FONT}`
      ctx.fillText(cert.serial, 1490, 1030)
    }
    ctx.fillStyle = NAVY
    ctx.font = `700 22px ${FONT}`
    drawTracked(ctx, 'INSPIRE • MENTOR • EMPOWER', 1604, 1078, 4, 'right')

    // Petunjuk verifikasi (tanpa URL). Satu baris di bawah barcode
    // tengah; klausul QR hanya bila QR benar-benar tercetak.
    drawVerifyInstruction(
      ctx,
      qrImg
        ? 'To verify this certificate is genuine, scan the QR code or enter the Verification Code on the SINEVERSE Certificate Verification page.'
        : 'To verify this certificate is genuine, enter the Verification Code on the SINEVERSE Certificate Verification page.',
      1400,
      1178,
    )
  }

  }

  // B6: sertifikat yang dicabut/tidak aktif ditandai jelas di dalam
  // dokumen — pita diagonal merah melintang, supaya pratinjau maupun PNG
  // yang sudah terlanjur diunduh pun terlihat tidak berlaku.
  if (cert.status === 'revoked' || cert.status === 'inactive') {
    const label = cert.status === 'revoked' ? 'DICABUT  •  REVOKED' : 'TIDAK AKTIF  •  INACTIVE'
    ctx.save()
    ctx.translate(cx, CERT_HEIGHT / 2)
    ctx.rotate(-0.32)
    ctx.fillStyle = 'rgba(192, 57, 43, 0.88)'
    ctx.fillRect(-1100, -52, 2200, 104)
    ctx.fillStyle = '#FFFFFF'
    ctx.font = `700 64px ${FONT}`
    ctx.textAlign = 'center'
    ctx.fillText(label, 0, 22)
    ctx.restore()
  }

  ctx.restore()
}

/** Unduh sertifikat sebagai PNG resolusi penuh (1754x1240). */
export async function downloadCertificatePng(args: RenderCertificateArgs): Promise<void> {
  const canvas = document.createElement('canvas')
  canvas.width = CERT_WIDTH
  canvas.height = CERT_HEIGHT
  await renderCertificate(canvas, args)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Gagal membuat file PNG.')
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `Sertifikat-${args.cert.serial}.png`
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Gambar halaman belakang (transkrip) sertifikat kelulusan. */
export async function renderGraduationBack(
  canvas: HTMLCanvasElement,
  args: RenderCertificateArgs,
): Promise<void> {
  await ensureFonts()
  const [bgImg, logoImg, iconImg, qrImg] = await Promise.all([
    loadImage(`${import.meta.env.BASE_URL}illustrations/sertifikat-sineas-muda-latar.svg`),
    loadImage(`${import.meta.env.BASE_URL}illustrations/logo-sineverse-wordmark.svg`),
    loadImage(`${import.meta.env.BASE_URL}illustrations/logo-sineverse-ikon.svg`).catch(() => null),
    QRCode.toDataURL(verificationLink(args.cert), {
      width: 360,
      margin: 1,
      color: { dark: '#172438', light: '#00000000' },
    }).then(loadImage),
  ])
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas tidak didukung di browser ini.')
  ctx.save()
  ctx.scale(canvas.width / CERT_WIDTH, canvas.width / CERT_WIDTH)
  drawGraduationBack(ctx, args.cert, args.ownerName, graduationRowsFor(args), qrImg, bgImg, logoImg, iconImg)
  ctx.restore()
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? ''
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/** PDF dari gambar JPEG penuh A4 landscape, tanpa dependensi baru. */
function buildCertificatePdf(images: Uint8Array[]): Blob {
  const pageW = 841.89
  const pageH = 595.28
  const objects: (string | Uint8Array)[][] = []
  const addObject = (parts: (string | Uint8Array)[]) => {
    objects.push(parts)
    return objects.length
  }
  // 1 katalog, 2 halaman; lalu per halaman: page, content, image.
  const pageIds = images.map((_, i) => 3 + i * 3)
  addObject([`<< /Type /Catalog /Pages 2 0 R >>`])
  addObject([`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${images.length} >>`])
  images.forEach((jpeg, i) => {
    const pageId = pageIds[i]
    const contentId = pageId + 1
    const imageId = pageId + 2
    const content = `q ${pageW} 0 0 ${pageH} 0 0 cm /Im${i} Do Q`
    addObject([
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] ` +
        `/Resources << /XObject << /Im${i} ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`,
    ])
    addObject([`<< /Length ${content.length} >>\nstream\n${content}\nendstream`])
    addObject([
      `<< /Type /XObject /Subtype /Image /Width ${CERT_WIDTH} /Height ${CERT_HEIGHT} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
      jpeg,
      `\nendstream`,
    ])
  })

  const encoder = new TextEncoder()
  const chunks: Uint8Array[] = []
  let length = 0
  const push = (part: string | Uint8Array) => {
    const bytes = typeof part === 'string' ? encoder.encode(part) : part
    chunks.push(bytes)
    length += bytes.length
  }
  push('%PDF-1.4\n')
  const offsets: number[] = []
  objects.forEach((parts, i) => {
    offsets.push(length)
    push(`${i + 1} 0 obj\n`)
    parts.forEach(push)
    push('\nendobj\n')
  })
  const xrefAt = length
  push(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`)
  offsets.forEach((offset) => push(`${String(offset).padStart(10, '0')} 00000 n \n`))
  push(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF`)

  return new Blob(chunks as BlobPart[], { type: 'application/pdf' })
}

function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Unduh sertifikat satu halaman sebagai PDF (mentor/ujian/acara/karya). */
export async function downloadCertificatePdf(args: RenderCertificateArgs): Promise<void> {
  const canvas = document.createElement('canvas')
  canvas.width = CERT_WIDTH
  canvas.height = CERT_HEIGHT
  await renderCertificate(canvas, args)
  const images = [dataUrlToBytes(canvas.toDataURL('image/jpeg', 0.92))]
  saveBlob(buildCertificatePdf(images), `Sertifikat-${args.cert.serial}.pdf`)
}

/** PDF dua halaman (depan + transkrip) sertifikat kelulusan. */
export async function downloadGraduationPdf(args: RenderCertificateArgs): Promise<void> {
  const front = document.createElement('canvas')
  front.width = CERT_WIDTH
  front.height = CERT_HEIGHT
  await renderCertificate(front, args)
  const back = document.createElement('canvas')
  back.width = CERT_WIDTH
  back.height = CERT_HEIGHT
  await renderGraduationBack(back, args)
  const images = [front, back].map((c) => dataUrlToBytes(c.toDataURL('image/jpeg', 0.92)))
  saveBlob(buildCertificatePdf(images), `Sertifikat-Kelulusan-${args.cert.serial}.pdf`)
}
