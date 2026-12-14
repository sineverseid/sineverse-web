// SINEVERSE — Sertifikat: render + unduh PNG (22 Nov 2026).
//
// ATM (Amati, Tiru, Modifikasi) dari dua referensi yang dikirim Arif:
//  - Completion: bingkai diagonal navy/mint, segel emas, CERTIFICATE OF
//    COMPLETION, 4 kotak syarat (Course/Exam/Practice/Project), pill
//    course, barcode verifikasi Code 39 (pengganti tanda tangan),
//    QR verifikasi kanan bawah (hanya mengodekan tautan; tanpa teks URL).
//  - Mentor: CERTIFICATE OF APPRECIATION, laurel, pill "SINEVERSE
//    Mentor", tanpa kotak syarat, tanpa QR di dalam dokumen, segel
//    berpusat navy, tanggal "Tangerang, ..." kiri bawah, barcode
//    verifikasi Code 39 di tengah bawah.
//  - SMP (13 Des 2026, perintah Founder; master prompt redesign
//    14 Des 2026 mengikuti referensi baru Founder): desain KHUSUS
//    Sineas Cilik — bahasa Indonesia, gelombang teal/hijau tua
//    membentang di tepi atas/bawah berlapis pita mint + emerald,
//    latar off-white, border teal tipis, filmstrip mint samar,
//    badge perisai emerald berlaurel + bintang emas aksen kecil
//    kanan atas, 4 kotak pencapaian (12 Pertemuan Selesai, 6 Badge
//    Diraih, Jurnal Proses Lengkap, Film Pertama Terkumpul), pil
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
// tanggal terbit, tempat Tangerang pada sertifikat mentor).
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

/** Empat kotak pencapaian SMP (tanpa nilai/persen). */
function drawSmpBoxes(ctx: CanvasRenderingContext2D, y: number, boxH: number): void {
  const boxes = [
    { label: '12 Pertemuan', sub: 'Selesai', icon: drawIconSmpCalendar },
    { label: '6 Badge', sub: 'Diraih', icon: drawIconSmpBadge },
    { label: 'Jurnal Proses', sub: 'Lengkap', icon: drawIconSmpJournal },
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


/** Panel mint Sineas Muda: satu panel membulat berisi 4 pencapaian
 *  berikon hijau dipisah garis vertikal (referensi Founder 14 Des 2026). */
function drawSineasMudaBoxes(ctx: CanvasRenderingContext2D, y: number, boxH: number): void {
  const boxes = [
    { label: 'Course', sub: 'Completed', icon: drawIconCourse },
    { label: 'Exam', sub: 'Passed', icon: drawIconExam },
    { label: 'Practice', sub: 'Completed', icon: drawIconPractice },
    { label: 'Project', sub: 'Submitted', icon: drawIconProject },
  ]
  const panelW = 1122
  const x0 = (CERT_WIDTH - panelW) / 2
  const cellW = panelW / boxes.length
  ctx.save()
  const grad = ctx.createLinearGradient(x0, y, x0, y + boxH)
  grad.addColorStop(0, 'rgba(238, 250, 244, 0.96)')
  grad.addColorStop(1, 'rgba(205, 240, 224, 0.96)')
  ctx.fillStyle = grad
  ctx.strokeStyle = TEAL
  ctx.lineWidth = 2.5
  roundRectPath(ctx, x0, y, panelW, boxH, 28)
  ctx.fill()
  ctx.stroke()
  ctx.strokeStyle = 'rgba(22, 134, 94, 0.55)'
  ctx.lineWidth = 2
  for (let i = 1; i < boxes.length; i++) {
    const x = x0 + i * cellW
    ctx.beginPath()
    ctx.moveTo(x, y + 34)
    ctx.lineTo(x, y + boxH - 34)
    ctx.stroke()
  }
  boxes.forEach((b, i) => {
    const cx = x0 + i * cellW + cellW / 2
    b.icon(ctx, cx, y + boxH * 0.40, 0.80)
    ctx.fillStyle = NAVY
    ctx.textAlign = 'center'
    ctx.font = `700 28px ${FONT}`
    ctx.fillText(b.label, cx, y + boxH * 0.75)
    ctx.font = `400 24px ${FONT}`
    ctx.fillText(b.sub, cx, y + boxH * 0.92)
  })
  ctx.restore()
}

/** Sertifikat Sineas Muda (SMA/SMK) di atas latar premium hasil
 *  generate AI + logo wordmark Founder: tipe 'academy' = penyelesaian
 *  semua kursus (pil "All SINEVERSE Courses"), tipe 'course' = per
 *  kursus (pil + kalimat nama kursus). Badge perisai sudah ada di
 *  latar. Hanya dipanggil bila latar DAN logo berhasil dimuat; selain
 *  itu desain lama yang dipakai. */
function drawSineasMudaCertificate(
  ctx: CanvasRenderingContext2D,
  cert: Certificate,
  ownerName: string,
  courseTitle: string | null,
  qrImg: HTMLImageElement | null,
  bgImg: HTMLImageElement,
  logoImg: HTMLImageElement,
): void {
  const cx = CERT_WIDTH / 2
  ctx.drawImage(bgImg, 0, 0, CERT_WIDTH, CERT_HEIGHT)

  // Posisi/ukuran elemen mengikuti proporsi referensi Founder
  // (1491x1055, rasio sama dengan canvas 1754x1240), diukur sebagai
  // persen lebar/tinggi gambar lalu diterapkan ke canvas.
  // Logo wordmark digambar di area kosong bawah tengah, di antara
  // slogan dan footer verifikasi (lihat di bawah, setelah slogan).

  // Nomor sertifikat kanan atas (referensi: rata kanan 96,6% lebar,
  // baseline 5,2% tinggi), di atas gelombang gelap: putih + bayangan.
  ctx.save()
  ctx.fillStyle = '#FFFFFF'
  ctx.shadowColor = 'rgba(8, 59, 48, 0.55)'
  ctx.shadowBlur = 6
  ctx.shadowOffsetY = 1
  ctx.textAlign = 'right'
  ctx.font = `700 24px ${FONT}`
  const certNo = `Certificate No. ${cert.serial}`
  ctx.fillText(certNo, 1692, 64)
  const certNoW = ctx.measureText(certNo).width
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(1692 - certNoW, 76)
  ctx.lineTo(1692, 76)
  ctx.stroke()
  ctx.restore()

  ctx.textAlign = 'center'
  ctx.fillStyle = NAVY
  // Judul selebar ±44% canvas seperti referensi, baseline 18,7% tinggi.
  ctx.font = `700 100px ${FONT}`
  const titleScale = 780 / ctx.measureText('CERTIFICATE').width
  ctx.font = `700 ${Math.round(100 * titleScale)}px ${FONT}`
  ctx.fillText('CERTIFICATE', cx, 232)

  ctx.font = `700 38px ${FONT}`
  drawTracked(ctx, 'OF COMPLETION', cx, 284, 16, 'center')
  ctx.strokeStyle = TEAL
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(448, 271)
  ctx.lineTo(618, 271)
  ctx.moveTo(1136, 271)
  ctx.lineTo(1306, 271)
  ctx.stroke()

  ctx.fillStyle = NAVY
  ctx.font = `400 34px ${FONT}`
  ctx.fillText('This certificate is proudly presented to', cx, 344)

  // Nama selebar ±50% canvas seperti referensi (mengecil bila panjang).
  ctx.save()
  ctx.fillStyle = NAVY
  ctx.textAlign = 'center'
  let nameSize = 112
  let nameLines: string[] = [ownerName]
  for (const s of [112, 98, 84, 72, 60]) {
    ctx.font = `700 ${s}px ${FONT}`
    nameLines = wrapText(ctx, ownerName, 1180)
    nameSize = s
    if (nameLines.length <= 2 && ctx.measureText(nameLines[0]).width <= 1180) break
  }
  if (nameLines.length === 1) {
    const w = ctx.measureText(nameLines[0]).width
    if (w > 880) {
      nameSize = Math.max(56, Math.floor((nameSize * 880) / w))
      ctx.font = `700 ${nameSize}px ${FONT}`
    }
  }
  let nameY = 468
  for (const line of nameLines) {
    ctx.fillText(line, cx - inkCenterOffset(ctx, line), nameY)
    nameY += nameSize + 8
  }
  ctx.restore()
  const tight = nameLines.length > 1
  const shift = tight ? 44 : 0

  const ruleY = 502 + shift
  ctx.strokeStyle = TEAL
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(377, ruleY)
  ctx.lineTo(816, ruleY)
  ctx.moveTo(938, ruleY)
  ctx.lineTo(1377, ruleY)
  ctx.stroke()
  // Ikon play hijau kecil di tengah garis bawah nama.
  ctx.save()
  ctx.fillStyle = TEAL
  ctx.beginPath()
  ctx.moveTo(cx - 13, ruleY - 17)
  ctx.lineTo(cx - 13, ruleY + 17)
  ctx.lineTo(cx + 17, ruleY)
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  // Wording jujur per jenis (perintah Founder 14 Des 2026): desain ini
  // adalah sertifikat penyelesaian SEMUA kursus = tipe 'academy'
  // (kelulusan Akademi, syaratnya sertifikat kursus untuk seluruh
  // kursus). Sertifikat per kursus (tipe 'course') memakai desain yang
  // sama tetapi kalimatnya menyebut kursus tersebut, bukan "all
  // courses".
  const isAcademy = cert.type === 'academy'
  ctx.fillStyle = NAVY
  if (isAcademy) {
    drawRichLine(
      ctx,
      [
        { text: 'for successfully completing all courses in the ', bold: false },
        { text: 'SINEVERSE', bold: true },
        { text: ' program', bold: false },
      ],
      cx,
      554 + shift,
      31,
    )
  } else {
    const segments = [
      { text: 'for successfully completing the ', bold: false },
      { text: courseTitle ?? 'SINEVERSE', bold: true },
      { text: ' course in the SINEVERSE program', bold: false },
    ]
    // Kecilkan font bila nama kursus panjang agar baris tetap muat.
    let size = 31
    const widthAt = (s: number) =>
      segments.reduce((a, seg) => {
        ctx.font = `${seg.bold ? 700 : 400} ${s}px ${FONT}`
        return a + ctx.measureText(seg.text).width
      }, 0)
    while (size > 23 && widthAt(size) > 1400) size -= 1
    drawRichLine(ctx, segments, cx, 554 + shift, size)
  }
  ctx.font = `400 31px ${FONT}`
  ctx.fillText(
    'and demonstrating dedication, creativity, and outstanding performance.',
    cx,
    596 + shift,
  )

  const panelY = 668 + shift
  const panelH = tight ? 142 : 158
  drawSineasMudaBoxes(ctx, panelY, panelH)

  // Pil hijau tua di atas panel selebar ±37% canvas: penyelesaian
  // semua kursus (academy) selalu "All SINEVERSE Courses"; per kursus
  // berisi nama kursus tersebut.
  const pillText = isAcademy ? 'All SINEVERSE Courses' : (courseTitle ?? 'SINEVERSE Course')
  ctx.font = `700 34px ${FONT}`
  const pillW = Math.min(
    Math.max(ctx.measureText(pillText).width + 110, 520),
    1000,
  )
  const pillH = 57
  const pillY = panelY - pillH / 2
  const pillGrad = ctx.createLinearGradient(cx - pillW / 2, pillY, cx + pillW / 2, pillY + pillH)
  pillGrad.addColorStop(0, '#0B4A3A')
  pillGrad.addColorStop(0.55, '#0E6B50')
  pillGrad.addColorStop(1, '#083B30')
  ctx.save()
  ctx.shadowColor = 'rgba(8, 59, 48, 0.35)'
  ctx.shadowBlur = 14
  ctx.shadowOffsetY = 5
  ctx.fillStyle = pillGrad
  roundRectPath(ctx, cx - pillW / 2, pillY, pillW, pillH, pillH / 2)
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = '#FFFFFF'
  ctx.fillText(pillText, cx, pillY + 39)

  ctx.fillStyle = NAVY
  ctx.font = `700 34px ${FONT}`
  ctx.fillText(`Given on ${formatDateEn(cert.issued_at)}`, cx, 900 + shift)

  ctx.font = `700 27px ${FONT}`
  drawTracked(ctx, 'KEEP LEARNING, KEEP CREATING!', cx, 988 + shift, 6, 'center')
  const sloganW = trackedWidth(ctx, 'KEEP LEARNING, KEEP CREATING!', 6)
  ctx.strokeStyle = TEAL
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.moveTo(cx - sloganW / 2 - 100, 979 + shift)
  ctx.lineTo(cx - sloganW / 2 - 28, 979 + shift)
  ctx.moveTo(cx + sloganW / 2 + 28, 979 + shift)
  ctx.lineTo(cx + sloganW / 2 + 100, 979 + shift)
  ctx.stroke()

  // Logo wordmark di area kosong bawah tengah (tanda Founder):
  // tengah horizontal, di bawah slogan (baseline 988) dan di atas
  // footer verifikasi dua baris (baris pertama baseline 1152).
  // Lebar 320px (±18% canvas) -> tinggi ±61px, mengisi ruang kosong
  // tanpa menabrak slogan maupun footer.
  const logoW = 320
  const logoH = (logoW * logoImg.naturalHeight) / logoImg.naturalWidth
  ctx.drawImage(logoImg, cx - logoW / 2, 1042 + shift, logoW, logoH)

  // Bawah mengikuti referensi: barcode lebar kiri (label rata tengah
  // di atas bar), QR lebih kecil di kanan bawah, footer dua baris.
  drawBarcode(ctx, cert.serial, 276, 912 + shift, 64)
  if (qrImg) ctx.drawImage(qrImg, 1436, 908 + shift, 138, 138)
  ctx.fillStyle = NAVY
  ctx.font = `700 22px ${FONT}`
  ctx.fillText('Verify Certificate', 1505, 1078 + shift)
  ctx.font = `700 21px ${FONT}`
  ctx.fillText(cert.serial, 1505, 1108 + shift)

  drawVerifyInstruction(
    ctx,
    'To verify this certificate is genuine, scan the QR code or enter the Verification Code on the SINEVERSE Certificate Verification page.',
    820,
    1180 + shift,
  )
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

function drawGraduationFront(
  ctx: CanvasRenderingContext2D,
  cert: Certificate,
  ownerName: string,
  qrImg: HTMLImageElement | null,
  bgImg: HTMLImageElement,
  logoImg: HTMLImageElement,
  iconImg: HTMLImageElement | null,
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
  ctx.fillText('Sineas Muda Graduate', cx, 548)
  ctx.fillStyle = NAVY
  ctx.font = `700 29px ${FONT}`
  ctx.fillText('for completing all ten courses of the SINEVERSE filmmaking program', cx, 607)
  ctx.fillText('with dedication, creativity, and outstanding performance.', cx, 645)
  ctx.font = `700 31px ${FONT}`
  ctx.fillText(`Given on ${formatDateEn(cert.issued_at)}`, cx, 713)

  // Tanda tangan Founder lega, sejajar barcode/QR, tanpa segel.
  ctx.strokeStyle = NAVY
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(cx - 290, 904)
  ctx.lineTo(cx + 290, 904)
  ctx.stroke()
  ctx.fillStyle = NAVY
  ctx.font = `800 30px ${FONT}`
  ctx.fillText('Arif Hidayat', cx, 949)
  ctx.fillStyle = MUTED
  ctx.font = `400 23px ${FONT}`
  ctx.fillText('Founder, SINEVERSE', cx, 978)
  if (cert.founder_signed_at) {
    ctx.font = `400 20px ${FONT}`
    ctx.fillText(`Digitally signed on ${formatDateEn(cert.founder_signed_at)}`, cx, 1006)
  }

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
  const rh = 48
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

  const shown = rows.slice(0, 10)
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

  // QR hanya untuk completion. P14 (audit 23 Nov 2026): kegagalan QR
  // tidak lagi ditelan — sertifikat tanpa QR verifikasi tidak boleh
  // terunduh diam-diam. Pratinjau (CertificatesPage) sudah menangkap
  // throw ini dan tetap menampilkan kartu info teks; unduhan menampilkan
  // pesan error ini ke pengguna.
  let qrImg: HTMLImageElement | null = null
  if (!isMentor) {
    try {
      const dataUrl = await QRCode.toDataURL(verificationLink(cert), {
        width: 360,
        margin: 1,
        // Sertifikat kelulusan: modul terang transparan, tanpa plakat putih.
        ...(cert.type === 'academy'
          ? { color: { dark: '#172438', light: '#00000000' } }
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
    try {
      ;[mudaBgImg, mudaLogoImg] = await Promise.all([
        loadImage(`${import.meta.env.BASE_URL}illustrations/sertifikat-sineas-muda-latar.svg`),
        loadImage(`${import.meta.env.BASE_URL}illustrations/logo-sineverse-wordmark.svg`),
      ])
    } catch {
      mudaBgImg = null
      mudaLogoImg = null
    }
    try {
      mudaIconImg = await loadImage(
        `${import.meta.env.BASE_URL}illustrations/logo-sineverse-ikon.svg`,
      )
    } catch {
      mudaIconImg = null
    }
  }

  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas tidak didukung di browser ini.')
  const s = canvas.width / CERT_WIDTH
  ctx.save()
  ctx.scale(s, s)

  const cx = CERT_WIDTH / 2
  if (isSmp) {
    drawSmpCertificate(ctx, cert, ownerName, courseTitle, qrImg, smpBgImg, smpLogoImg, smpIconImg)
  } else if (cert.type === 'academy' && mudaBgImg && mudaLogoImg) {
    // Kelulusan v6 dua halaman: renderCertificate = halaman depan.
    drawGraduationFront(ctx, cert, ownerName, qrImg, mudaBgImg, mudaLogoImg, mudaIconImg)
  } else if (isSineasMuda && mudaBgImg && mudaLogoImg) {
    drawSineasMudaCertificate(ctx, cert, ownerName, courseTitle, qrImg, mudaBgImg, mudaLogoImg)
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
    const program = cert.program_name ?? courseTitle ?? 'SINEVERSE'
    const isCourse = cert.type === 'course'
    const isAcademy = cert.type === 'academy'
    const isEvent = cert.type === 'event'
    const isWork = cert.type === 'work'
    const title2 = isEvent ? 'OF PARTICIPATION' : isWork ? 'OF ACHIEVEMENT' : 'OF COMPLETION'
    const titleTracking = title2 === 'OF COMPLETION' ? 16 : 14
    const showBoxes = isCourse
    const pillText = isCourse ? (courseTitle ?? 'SINEVERSE') : isAcademy ? 'SINEVERSE Academy' : program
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
              { text: 'for participating in ', bold: false },
              { text: program, bold: true },
            ]
          : isWork
            ? [
                { text: 'for outstanding film production in the competition ', bold: false },
                { text: program, bold: true },
              ]
            : [
                { text: 'for successfully completing the competency exam in ', bold: false },
                { text: program, bold: true },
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
    let givenY = pillY + 72 + 42
    let barcodeTop = givenY + 10
    let barH = 64
    let keepY = givenY + 70
    if (barcodeTop + 28 + barH + 28 > 1196) {
      boxH = 150
      ruleY = nameBase + 48
      reqY = ruleY + 56
      boxesY = reqY + 48
      pillY = showBoxes ? boxesY + boxH + 22 : reqY + 48
      givenY = pillY + 72 + 34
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

    // Pill: nama course (course), "SINEVERSE Academy" (academy), atau
    // nama program/event/kompetisi (exam/event/work).
    ctx.font = `700 38px ${FONT}`
    const pillW = ctx.measureText(pillText).width + 100
    ctx.fillStyle = MINT_PILL
    roundRectPath(ctx, cx - pillW / 2, pillY, pillW, 72, 36)
    ctx.fill()
    ctx.fillStyle = NAVY
    ctx.fillText(pillText, cx, pillY + 48)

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

    // Bawah: tanggal kiri, barcode verifikasi tengah, slogan kanan.
    // (Tidak ada tanda tangan: barcode Code 39 mengodekan serial.)
    ctx.textAlign = 'left'
    ctx.fillStyle = NAVY
    ctx.font = `400 28px ${FONT}`
    ctx.fillText(`Tangerang, ${formatDateEn(cert.issued_at)}`, 150, 1059)
    ctx.strokeStyle = TEAL
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(150, 1077)
    ctx.lineTo(480, 1077)
    ctx.stroke()

    const bcTop = Math.min(Math.max(1032, y + 4), 1084)
    drawBarcode(ctx, cert.serial, cx, bcTop, 56)

    ctx.fillStyle = NAVY
    ctx.font = `700 22px ${FONT}`
    drawTracked(ctx, 'INSPIRE • MENTOR • EMPOWER', 1550, 1059, 4, 'right')

    // Petunjuk verifikasi (tanpa URL; sertifikat mentor tidak punya QR,
    // jadi klausul QR dihilangkan). Satu baris di bawah barcode tengah.
    drawVerifyInstruction(
      ctx,
      'To verify this certificate is genuine, enter the Verification Code on the SINEVERSE Certificate Verification page.',
      1240,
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
  // Desain Sineas Muda per kursus ditahan sementara (14 Des 2026):
  // sertifikat tetap sah/terverifikasi, unduhan desain lama ditutup
  // sampai desain baru Founder terpasang. Cilik & kelulusan aman.
  if (
    args.cert.type === 'course' &&
    args.jenjang !== 'smp' &&
    args.courseTitle !== 'Membuat Film Pertamaku'
  ) {
    throw new Error('Desain sertifikat sedang diperbarui.')
  }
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

/** PDF dua halaman (depan + transkrip) tanpa dependensi baru:
 *  tiap halaman gambar JPEG penuh A4 landscape. */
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

  const blob = new Blob(chunks as BlobPart[], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `Sertifikat-Kelulusan-${args.cert.serial}.pdf`
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
