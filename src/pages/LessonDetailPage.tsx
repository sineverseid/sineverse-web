// SINEVERSE, Halaman lesson — ALUR MENTARI 11 LANGKAH (pilot, RENCANA.md):
// Pretest → Materi Inti SINEVERSE (buatan sendiri) → Video Pendukung →
// Presentasi → Referensi Bacaan → Pendukung Lainnya → Penugasan → LINK VCON → Forum →
// Posttest. Tiap langkah terkunci sampai langkah sebelumnya
// selesai (hanya untuk siswa peserta; admin/mentor tidak dikunci).
// Embed video (YouTube/Vimeo) atau kartu tautan eksternal, navigasi
// prev/next, "Tandai Selesai", dan diskusi lesson gaya Mentari (pengantar +
// tabel Topik + tampilan thread + lampiran gambar/file).
//
// Akses: lesson hanya untuk peserta course, mentor pengampu, atau admin.
// Companion fetch (tugas, kuis, diskusi, progres) dimuat independen:
// satu gagal tidak boleh menenggelamkan lesson.
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import CourseIndexDrawer from '../components/CourseIndexDrawer'
import Icon from '../components/icons'
import { useAuth } from '../context/AuthContext'
import {
  acknowledgeLiveClass,
  fetchAssignmentsForLessons,
  fetchCourse,
  fetchCourseLessons,
  fetchDiscussionAttachments,
  fetchDiscussions,
  fetchEnrollment,
  fetchLesson,
  fetchLessonProgress,
  fetchLessonProgressFor,
  fetchLessonResources,
  fetchLessons,
  fetchLiveClassAcknowledgements,
  fetchLiveClasses,
  fetchModules,
  fetchProfileNames,
  fetchQuizAttempts,
  fetchQuizzesForLessons,
  fetchSubmissionFiles,
  fetchSubmissions,
  markLessonCompleted,
  markLessonStarted,
  postDiscussion,
  sendNotification,
  supabase,
} from '../lib/supabase'
import {
  DiscussionAttachmentError,
  formatAttachmentSize,
  isImageAttachment,
  uploadDiscussionAttachment,
} from '../lib/discussionAttachments'
import { fmtDateOnly, isMissingTableError } from '../lib/guarded'
import { smpRubricLevelLabel } from '../lib/smpBadges'
import { isSmpCourse } from '../lib/jenjang'
import SmpLessonView from '../components/SmpLessonView'
import VideoAjarPlayer from '../components/VideoAjarPlayer'
import { isSmpStudent } from '../lib/childSafety'
import { moderateDiscussion } from '../lib/moderation'
import type {
  Assignment,
  Discussion,
  DiscussionAttachment,
  Lesson,
  LessonProgressStatus,
  LessonResource,
  LiveClass,
  Quiz,
  QuizAttempt,
  Submission,
  SubmissionFile,
} from '../lib/types'
import { friendlyError } from '../lib/friendlyError'

// (Revisi 9) Judul resource yang sebenarnya nama file mentah (mis.
// "img20261201_093015.jpg") tidak ditampilkan ke siswa — diganti label
// ramah menurut jenisnya. Judul asli yang ditulis mentor tetap tampil.
function looksLikeRawFileName(title: string): boolean {
  const t = title.trim()
  if (!t) return true
  if (/\.(png|jpe?g|gif|webp|avif|svg|bmp|pdf|docx?|xlsx?|pptx?|mp4|mov|avi|mkv|mp3|wav|zip|rar|txt)$/i.test(t)) return true
  if (/^(img|dsc|pxl|screenshot|screen[-_ ]?shot|photo|image|gambar|file|document|doc|scan|vid|video)[-_ ]?\d/i.test(t)) return true
  // Satu token panjang tanpa spasi berisi angka + pemisah = nama file.
  if (!/\s/.test(t) && /\d/.test(t) && /[_-]/.test(t) && t.length >= 12) return true
  if (/^[A-Za-z0-9_-]{20,}$/.test(t)) return true
  return false
}

function resourceLabel(r: LessonResource, index?: number): string {
  if (!looksLikeRawFileName(r.title)) return r.title
  const base =
    r.kind === 'image'
      ? 'Gambar materi'
      : r.kind === 'pdf'
        ? 'Dokumen materi'
        : r.kind === 'video'
          ? 'Video materi'
          : r.kind === 'link'
            ? 'Tautan materi'
            : r.kind === 'reading'
              ? 'Bacaan materi'
              : 'Berkas materi'
  return index !== undefined ? `${base} ${index + 1}` : base
}

// Diagram buatan SINEVERSE per course Sineas Muda (public/materi-inti/).
const MATERI_DIAGRAM: Record<string, string> = {
  'Dasar Sinematografi': 'materi-inti/dasar-sinematografi.svg',
  'Penulisan Skenario': 'materi-inti/penulisan-skenario.svg',
  'Pembuatan Storyboard': 'materi-inti/pembuatan-storyboard.svg',
  Penyutradaraan: 'materi-inti/penyutradaraan.svg',
  'Editing Film': 'materi-inti/editing-film.svg',
  'Tata Suara & Musik Film': 'materi-inti/tata-suara-musik.svg',
  'Film Dokumenter': 'materi-inti/film-dokumenter.svg',
  'Mengenal Jobdesk Crew Film': 'materi-inti/jobdesk-crew.svg',
  'Produksi & Manajemen Film': 'materi-inti/produksi-manajemen.svg',
  'Akting untuk Kamera': 'materi-inti/akting-kamera.svg',
}

const MATERI_HEADINGS = [
  'Tujuan', 'Penjelasan', 'Contoh', 'Ringkasan',
  'Poin Kunci', 'Contoh Nyata', 'Latihan Cepat',
]

/** Render teks materi inti: judul bagian jadi heading, baris "- " jadi
 *  daftar, sisanya paragraf. Teks tetap apa adanya dari database. */
function MateriText({ text }: { text: string }) {
  const blocks: ReactNode[] = []
  let list: string[] = []
  const flush = (key: string) => {
    if (list.length > 0) {
      blocks.push(
        <ul key={key} className="materi-list">
          {list.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>,
      )
      list = []
    }
  }
  text.split(/\n\s*\n/).forEach((para, pi) => {
    const lines = para.split('\n').map((l) => l.trim()).filter(Boolean)
    lines.forEach((line, li) => {
      const heading = MATERI_HEADINGS.find(
        (h) => line === `${h}:` || line === h || line.startsWith(`${h}: `),
      )
      if (heading) {
        flush(`l-${pi}-${li}`)
        blocks.push(<h4 key={`h-${pi}-${li}`} className="materi-heading">{heading}</h4>)
        const rest = line.slice(heading.length + 1).trim()
        if (rest) blocks.push(<p key={`p-${pi}-${li}`}>{rest}</p>)
      } else if (line.startsWith('- ')) {
        list.push(line.slice(2))
      } else {
        flush(`l-${pi}-${li}`)
        blocks.push(<p key={`p-${pi}-${li}`}>{line}</p>)
      }
    })
  })
  flush('l-end')
  return <div className="lesson-content materi-inti">{blocks}</div>
}

// Preview presentasi PDF langsung di kartu Presentasi (pdf.js lazy,
// sama seperti Dokumen) + tombol Download yang benar-benar mengunduh
// file (fetch blob; atribut download lintas domain diabaikan browser).
const PdfPreview = lazy(() => import('../components/PdfPreview'))

function PresentasiItem({ title, url, downloadLabel = 'Download Presentasi' }: { title: string; url: string; downloadLabel?: string }) {
  const [downloading, setDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState(false)
  const fileName = (() => {
    try {
      const name = decodeURIComponent(new URL(url).pathname.split('/').pop() || '')
      return name.toLowerCase().endsWith('.pdf') ? name : 'presentasi-sineverse.pdf'
    } catch {
      return 'presentasi-sineverse.pdf'
    }
  })()
  const download = async () => {
    setDownloading(true)
    setDownloadError(false)
    try {
      const res = await fetch(url)
      if (!res.ok) throw new Error('fetch failed')
      const blob = await res.blob()
      const objectUrl = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = objectUrl
      a.download = fileName
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 4000)
    } catch {
      setDownloadError(true)
    } finally {
      setDownloading(false)
    }
  }
  return (
    <div style={{ marginBottom: 16 }}>
      <p style={{ margin: '0 0 8px' }}><strong>{title}</strong></p>
      <Suspense fallback={<p className="muted">Memuat preview presentasi…</p>}>
        <PdfPreview url={url} title={title} />
      </Suspense>
      <p style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
        <button type="button" className="btn btn-primary" disabled={downloading} onClick={() => void download()}>
          <Icon name="download" size={18} /> {downloading ? 'Mengunduh…' : downloadLabel}
        </button>
        <a className="btn btn-secondary" href={url} target="_blank" rel="noreferrer">
          Buka Penuh
        </a>
      </p>
      {downloadError ? (
        <p className="muted">Download langsung gagal di browser ini. Tekan Buka Penuh, lalu simpan filenya dari sana.</p>
      ) : null}
    </div>
  )
}

// Ruang Kendali Produksi (22 Des 2026, diperbarui 01:21 WIB):
// simulasi keputusan produksi khusus tiap pertemuan Sineas Muda di
// langkah Pendukung Lainnya, tampilan kartu sesuai contoh Arif:
// kartu adegan (brief + pilihan A/B/C) -> umpan balik langsung
// (akibat + kenapa bukan pilihan lain + tantangan berikutnya) ->
// hasil simulasi (skor /100 + penilaian per aspek + bekal).
// Setiap adegan juga ada jawaban yang dipikir sendiri dan diketik
// siswa; skor, aspek, dan jawaban ketik tersimpan di kendali_hasil
// (migrasi 210), mentor pengampu/admin bisa melihat hasil siswa.
// Datanya JSON di body baris kind 'file' berjudul "Ruang Kendali
// Produksi SINEVERSE …"; file_path-nya PDF versi cetak.
type KendaliPilihan = { teks: string; akibat: string; tepat?: boolean }
type KendaliAdegan = {
  judul: string
  situasi: string
  pilihan: KendaliPilihan[]
  penjelasan: string
  tantangan?: string
  aspek?: string
}
type KendaliData = {
  peran: string
  intro: string
  adegan: KendaliAdegan[]
  bekal: string[]
  /** Template syuting Pustaka yang benar-benar cocok dengan materi
      pertemuan ini (Arif 22 Des 01:22 WIB); kosong = tidak tampil. */
  template?: { id: string; judul: string }[]
}
type KendaliAspek = { label: string; skor: number; verdict: string }
type KendaliHasilRow = {
  id: string
  user_id: string
  lesson_id: string
  pilihan: number[]
  jawaban: string[]
  skor: number
  aspek: KendaliAspek[]
  umpan: string[]
  attempts: number
  updated_at: string
}

function parseKendali(body: string | null | undefined): KendaliData | null {
  if (!body) return null
  try {
    const d = JSON.parse(body) as KendaliData
    if (!Array.isArray(d.adegan) || d.adegan.length === 0) return null
    return d
  } catch {
    return null
  }
}

/**
 * Penilaian jawaban ketik per adegan (maks 5 poin), jujur dan
 * spesifik (Arif 22 Des 01:42 WIB: umpan balik tidak boleh sama
 * untuk semua jawaban). Dinilai dari isi jawaban terhadap
 * tantangan adegan itu sendiri:
 * - ketikan ngasal / tidak nyambung dengan tantangan: 0 poin,
 *   umpan balik menyebut bahwa jawabannya belum menjawab tantangan;
 * - singkat tapi nyambung: poin sebagian, diarahkan menambah
 *   alasan dan langkah konkret yang belum ada;
 * - lengkap (nyambung + alasan + langkah konkret): poin penuh,
 *   pujian menyebut kata kunci yang benar-benar mereka tulis.
 * Kata kunci diambil dari judul, aspek, situasi, tantangan,
 * penjelasan, dan pilihan tepat adegan tersebut, jadi tiap
 * pertemuan dinilai terhadap materinya sendiri.
 */
const KATA_UMUM = new Set(
  ('yang dan di ke dari untuk dengan adalah ini itu saya kamu kita mereka dia akan sudah belum bisa harus juga atau tetapi tapi karena supaya agar sehingga saat ketika dalam pada oleh sebagai lebih sangat hanya saja ada tidak bukan jangan mau ingin perlu tentang seperti misalnya contohnya pertama kedua lalu kemudian setelah sebelum antara setiap semua satu dua tiga apa bagaimana kenapa mengapa siapa kapan dimana mana bila jika kalau maka jadi tetap masih lagi pun lah kah nya aku kau anda kami kalian tersebut yakni yaitu antara terhadap melalui bagi para seorang sebuah suatu hal cara agar supaya demi tanpa hingga sampai sejak karena oleh sebab akibat jadi namun sedangkan padahal meskipun walaupun andaikan seandainya asalkan kecuali selain melainkan bahkan justru malah apalagi terlebih terutama khususnya umumnya biasanya seringkali kadang selalu pernah sedang tengah telah selesai mulai berhenti lanjut terus kembali datang pergi membuat melakukan menggunakan memakai mengambil memberi melihat mendengar merasa berpikir tahu kenal ingat lupa suka ingin harap coba usaha bantu ajar latih kerja main tulis baca dengar tonton buat hasil karya pilih memilih keputusan alasan langkah konkret jaga menjaga tetap sengaja hasil siap siapkan cek kerjakan rapi bagus penting pelan selesai baik benar tepat guna gunakan pakai memakai cara langkah contoh nyata langsung pelan-pelan semuanya film video adegan siswa guru mentor kelas pertemuan materi tugas penugasan rumah sekolah teman orang benda tempat waktu hari malam pagi siang sore').split(' '),
)

function akarKata(kata: string): string {
  let k = kata.toLowerCase().replace(/[^a-z0-9]/g, '')
  k = k.replace(/(nya|lah|kah|pun)$/, '')
  k = k.replace(/^(meng|meny|mem|men|me|peng|peny|pem|pen|pe|ber|ter|per|di|ke|se)/, '')
  k = k.replace(/(kan|an|i)$/, '')
  return k
}

function kataIsi(teks: string): string[] {
  return teks
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((k) => k.length >= 3 && !KATA_UMUM.has(k))
}

function kataNgasal(kata: string): boolean {
  if (kata.length < 4) return false
  const vokal = (kata.match(/[aiueo]/g) ?? []).length
  if (vokal === 0) return true
  if (vokal / kata.length < 0.18) return true
  if (/[^aiueo]{5,}/.test(kata)) return true
  if (/(.)\1\1/.test(kata)) return true
  return false
}

function nilaiJawaban(teks: string, ad: KendaliAdegan): { poin: number; umpan: string } {
  const t = teks.trim()
  const aspek = ad.aspek?.trim() || ad.judul
  if (!t) {
    return {
      poin: 0,
      umpan: `Belum ada jawaban untuk tantangan "${ad.judul}". Tulis keputusanmu sendiri soal ${aspek.toLowerCase()} dalam 2-3 kalimat.`,
    }
  }
  const kataJawaban = t.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
  const isiJawaban = kataIsi(t)
  const ngasal = kataJawaban.filter(kataNgasal).length
  const rasioNgasal = kataJawaban.length ? ngasal / kataJawaban.length : 0

  // Kata kunci adegan ini: bentuk asli untuk disebut di umpan balik,
  // akar kata untuk pencocokan.
  const sumberKunci = [
    ad.judul,
    aspek,
    ad.tantangan ?? '',
    ad.situasi,
    ad.penjelasan,
    ...ad.pilihan.flatMap((p) => [p.teks, p.akibat]),
  ].join(' ')
  const kunci = new Map<string, string>()
  for (const k of kataIsi(sumberKunci)) {
    const akar = akarKata(k)
    if (akar.length >= 3 && !kunci.has(akar)) kunci.set(akar, k)
  }
  const nyambung: string[] = []
  for (const k of isiJawaban) {
    const akar = akarKata(k)
    let asli = kunci.get(akar)
    if (!asli && akar.length >= 4) {
      // "closeup" menyentuh "close", "emosional" menyentuh "emosi".
      for (const [akarKunci, bentukAsli] of kunci) {
        if (akarKunci.length >= 4 && (akar.startsWith(akarKunci) || akarKunci.startsWith(akar))) {
          asli = bentukAsli
          break
        }
      }
    }
    if (asli && !nyambung.includes(asli)) nyambung.push(asli)
  }

  const kutipan = kataJawaban.slice(0, 7).join(' ')
  const adaAlasan = /(karena|supaya|agar|sehingga|alasannya|tujuannya|biar|demi)/i.test(t)
  const adaLangkah =
    /(pertama|kedua|lalu|kemudian|setelah itu|langkah|mulai|pakai|gunakan|menggunakan|dengan hp|di rumah|rekam|foto|tulis|buat|atur|pilih|tentukan|susun|cek|uji|coba)/i.test(t) ||
    /\d/.test(t)
  const belumSelesai = /\b(harus|dan|yang|untuk|karena|dengan|supaya|agar|di|ke|dari)$/i.test(t)

  if (rasioNgasal >= 0.3 || (nyambung.length === 0 && ngasal > 0)) {
    return {
      poin: 0,
      umpan: `Jawaban "${kutipan}..." belum menjawab tantangan "${ad.judul}", jadi belum dapat poin. Tulis keputusan nyatamu soal ${aspek.toLowerCase()}: apa yang kamu pilih, kenapa, dan langkah pertamamu.`,
    }
  }
  if (nyambung.length === 0) {
    return {
      poin: kataJawaban.length >= 12 ? 1 : 0,
      umpan: `Jawabanmu belum menyentuh inti adegan "${ad.judul}" (${aspek.toLowerCase()}). Kaitkan keputusanmu langsung dengan tantangannya, lalu beri alasan "karena..." dan satu langkah konkret.`,
    }
  }

  let poin = nyambung.length >= 2 ? 2 : 1
  if (adaAlasan) poin += 1
  if (adaLangkah) poin += 1
  if (kataJawaban.length >= 22 && nyambung.length >= 4) poin += 1
  if (belumSelesai) poin = Math.min(poin, 1)
  poin = Math.min(5, poin)

  const disebut = nyambung.slice(0, 3).join(', ')
  const kurang: string[] = []
  if (!adaAlasan) kurang.push('alasan "karena..." di balik keputusanmu')
  if (!adaLangkah) kurang.push('langkah konkret pertamamu')
  if (kataJawaban.length < 22) kurang.push('satu contoh nyata dari rumah atau HP-mu')

  let umpan: string
  if (belumSelesai) {
    umpan = `Kalimatmu berhenti di tengah ("...${kataJawaban.slice(-3).join(' ')}"), jadi maksudmu soal ${disebut} belum terbaca utuh. Selesaikan kalimatnya, lalu tambahkan ${kurang[0] ?? 'alasanmu'}.`
  } else if (poin >= 5) {
    umpan = `Kuat. Kamu menyebut ${disebut} dan mengaitkannya dengan alasan serta langkah nyata, jadi keputusanmu soal ${aspek.toLowerCase()} terasa bisa langsung dikerjakan. Bawa cara berpikir ini ke Penugasan.`
  } else if (poin >= 4) {
    umpan = `Sudah nyambung dan beralasan: ${disebut} memang inti adegan ini. Supaya makin meyakinkan, tambahkan ${kurang[0] ?? 'satu detail konkret lagi'}.`
  } else if (poin >= 3) {
    umpan = `Arahmu benar, ${disebut} sudah menyentuh tantangan "${ad.judul}". Yang masih kurang: ${kurang.join(' dan ')}. Tambahkan itu supaya keputusanmu tidak berhenti di niat.`
  } else if (poin >= 2) {
    umpan = `Baru menyentuh ${disebut}, tapi jawabanmu masih terlalu tipis untuk tantangan "${ad.judul}". Tulis 2-3 kalimat: keputusanmu, ${kurang.join(', ')}.`
  } else {
    umpan = `Kamu baru menyebut ${disebut} tanpa menjelaskan keputusanmu soal ${aspek.toLowerCase()}. Lengkapi dengan ${kurang.join(', ')} supaya jawabanmu benar-benar menjawab tantangannya.`
  }
  return { poin, umpan }
}

function verdictAspek(skor: number): string {
  if (skor >= 85) return 'Sangat kuat'
  if (skor >= 65) return 'Kuat'
  if (skor >= 45) return 'Cukup'
  return 'Perlu diperkuat'
}

function hitungHasil(data: KendaliData, dipilih: Record<number, number>, jawaban: Record<number, string>) {
  const perAdegan = data.adegan.map((ad, i) => {
    const tepat = dipilih[i] !== undefined && !!ad.pilihan[dipilih[i]]?.tepat
    const poinPilihan = tepat ? 20 : 0
    const nilai = nilaiJawaban(jawaban[i] ?? '', ad)
    const poinKetik = nilai.poin
    const skorAspek = Math.round(((poinPilihan + poinKetik) / 25) * 100)
    return {
      tepat,
      poinPilihan,
      poinKetik,
      aspek: {
        label: ad.aspek?.trim() || ad.judul,
        skor: skorAspek,
        verdict: verdictAspek(skorAspek),
      } as KendaliAspek,
      umpan: nilai.umpan,
    }
  })
  const skor = perAdegan.reduce((s, a) => s + a.poinPilihan + a.poinKetik, 0)
  return { perAdegan, skor }
}

function RuangKendaliItem({
  resource,
  lessonId,
  userId,
  role,
  onKePenugasan,
}: {
  resource: LessonResource
  lessonId: string
  userId: string | null
  role: string | null
  onKePenugasan: () => void
}) {
  const data = parseKendali(resource.body)
  const [dipilih, setDipilih] = useState<Record<number, number>>({})
  const [jawaban, setJawaban] = useState<Record<number, string>>({})
  const [adeganAktif, setAdeganAktif] = useState(0)
  const [fase, setFase] = useState<'pilih' | 'umpan' | 'hasil'>('pilih')
  const [tersimpan, setTersimpan] = useState<KendaliHasilRow | null>(null)
  const [hasilSiswa, setHasilSiswa] = useState<(KendaliHasilRow & { nama?: string })[]>([])
  const [simpanError, setSimpanError] = useState<string | null>(null)
  const [menyimpan, setMenyimpan] = useState(false)
  const [templateUrls, setTemplateUrls] = useState<Record<string, string>>({})
  const isStaf = role === 'mentor' || role === 'admin' || role === 'founder'

  useEffect(() => {
    if (!data || !userId) return
    let cancelled = false
    void (async () => {
      const { data: rows, error } = await supabase
        .from('kendali_hasil')
        .select('id,user_id,lesson_id,pilihan,jawaban,skor,aspek,umpan,attempts,updated_at')
        .eq('lesson_id', lessonId)
        .order('updated_at', { ascending: false })
      if (cancelled || error || !rows) return
      const all = rows as KendaliHasilRow[]
      const mine = all.find((r) => r.user_id === userId) ?? null
      if (mine && !isStaf) {
        setTersimpan(mine)
        setDipilih(Object.fromEntries((mine.pilihan ?? []).map((p, i) => [i, p])))
        setJawaban(Object.fromEntries((mine.jawaban ?? []).map((j, i) => [i, j])))
        setFase('hasil')
      }
      if (isStaf) {
        const siswa = all.filter((r) => r.user_id !== userId)
        const names = await fetchProfileNames(siswa.map((r) => r.user_id)).catch(() => new Map<string, string>())
        if (!cancelled) setHasilSiswa(siswa.map((r) => ({ ...r, nama: names.get(r.user_id) })))
      }
    })()
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId, userId])

  useEffect(() => {
    const ids = (data?.template ?? []).map((t) => t.id)
    if (ids.length === 0) return
    let cancelled = false
    void supabase.from('library_items').select('id,template_url').in('id', ids).then(({ data: rows }) => {
      if (cancelled || !rows) return
      setTemplateUrls(Object.fromEntries(rows.filter((r) => r.template_url).map((r) => [r.id, r.template_url as string])))
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resource.id])

  if (!data) {
    return <p>{resource.title}</p>
  }

  const total = data.adegan.length
  const ad = data.adegan[Math.min(adeganAktif, total - 1)]
  const pick = dipilih[adeganAktif]
  const hasil = hitungHasil(data, dipilih, jawaban)
  const tepatCount = hasil.perAdegan.filter((a) => a.tepat).length
  // Skor resmi = hitungan server (trigger guard_kendali_hasil,
  // migrasi 211): sesudah tersimpan dan jawaban tampil sama dengan
  // baris server, yang ditampilkan skor/aspek/umpan server, bukan
  // hitungan lokal klien (audit 22 Des 2026).
  const serverCocok =
    tersimpan !== null &&
    fase === 'hasil' &&
    data.adegan.every(
      (_, i) =>
        (tersimpan.pilihan?.[i] ?? -1) === (dipilih[i] ?? -1) &&
        (tersimpan.jawaban?.[i] ?? '').trim() === (jawaban[i] ?? '').trim(),
    )
  const tampilSkor = serverCocok ? tersimpan.skor : hasil.skor
  const tampilAspek: KendaliAspek[] =
    serverCocok && (tersimpan.aspek?.length ?? 0) > 0
      ? tersimpan.aspek
      : hasil.perAdegan.map((a) => a.aspek)
  const tampilUmpan = (i: number): string =>
    serverCocok && tersimpan.umpan?.[i]
      ? tersimpan.umpan[i]
      : hasil.perAdegan[i].umpan
  const tampilPoinKetik = (i: number): number => {
    if (!serverCocok || !tersimpan.aspek?.[i]) return hasil.perAdegan[i].poinKetik
    const poinPilihan = hasil.perAdegan[i].tepat ? 20 : 0
    return Math.max(0, Math.min(5, Math.round(tersimpan.aspek[i].skor / 4) - poinPilihan))
  }

  const simpanHasil = async (finalDipilih: Record<number, number>, finalJawaban: Record<number, string>) => {
    if (!userId || isStaf) return
    const h = hitungHasil(data, finalDipilih, finalJawaban)
    setMenyimpan(true)
    setSimpanError(null)
    const payload = {
      user_id: userId,
      lesson_id: lessonId,
      pilihan: data.adegan.map((_, i) => finalDipilih[i] ?? -1),
      jawaban: data.adegan.map((_, i) => (finalJawaban[i] ?? '').trim()),
      skor: h.skor,
      aspek: h.perAdegan.map((a) => a.aspek),
      umpan: h.perAdegan.map((a) => a.umpan),
      attempts: (tersimpan?.attempts ?? 0) + 1,
      updated_at: new Date().toISOString(),
    }
    const { data: row, error } = await supabase
      .from('kendali_hasil')
      .upsert(payload, { onConflict: 'user_id,lesson_id' })
      .select('id,user_id,lesson_id,pilihan,jawaban,skor,aspek,umpan,attempts,updated_at')
      .single()
    setMenyimpan(false)
    if (error) {
      const msg = error.message ?? ''
      setSimpanError(
        msg.includes('terkunci') || msg.includes('belum terdaftar') || msg.includes('Selesaikan dulu')
          ? msg
          : 'Hasil simulasi belum tersimpan. Periksa koneksi, lalu tekan Simpan Hasil lagi.',
      )
      return
    }
    setTersimpan(row as KendaliHasilRow)
  }

  const lanjut = () => {
    if (adeganAktif < total - 1) {
      setAdeganAktif(adeganAktif + 1)
      setFase('pilih')
    } else {
      setFase('hasil')
      void simpanHasil(dipilih, jawaban)
    }
  }

  const ulangi = () => {
    setDipilih({})
    setJawaban({})
    setAdeganAktif(0)
    setFase('pilih')
    setSimpanError(null)
  }

  return (
    <div className="rk">
      <div className="rk-head">
        <p className="rk-kicker">Ruang Kendali Produksi — Simulasi Keputusan</p>
        <p className="rk-peran">{data.peran}</p>
        <p className="rk-intro">{data.intro}</p>
        <p className="rk-progress" aria-live="polite">
          {fase === 'hasil'
            ? `Selesai · ${tepatCount} dari ${total} keputusan tepat · Skor ${tampilSkor}/100`
            : `Adegan ${adeganAktif + 1} dari ${total}`}
        </p>
      </div>

      {fase === 'pilih' && (
        <div className="rk-card">
          <div className="rk-card-head">
            <p className="rk-card-kicker">Adegan {adeganAktif + 1} dari {total}</p>
            <p className="rk-card-title">{ad.judul}</p>
          </div>
          <div className="rk-card-body">
            <p className="rk-brief">“{ad.situasi}”</p>
            <div className="rk-choices" role="radiogroup" aria-label={`Pilihan keputusan adegan ${adeganAktif + 1}`}>
              {ad.pilihan.map((p, j) => (
                <button
                  key={j}
                  type="button"
                  role="radio"
                  aria-checked={pick === j}
                  className={`rk-choice${pick === j ? ' is-picked' : ''}`}
                  onClick={() => setDipilih((prev) => ({ ...prev, [adeganAktif]: j }))}
                >
                  <span className="rk-choice-letter">{'ABC'[j]}</span>
                  <span>{p.teks}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              className="rk-btn rk-btn-green"
              disabled={pick === undefined}
              onClick={() => setFase('umpan')}
            >
              Pilih Keputusan
            </button>
          </div>
        </div>
      )}

      {fase === 'umpan' && pick !== undefined && (
        <div className="rk-card">
          <div className="rk-card-head">
            <p className="rk-card-kicker">Umpan Balik Langsung</p>
            <p className="rk-card-title">Akibat Keputusanmu</p>
          </div>
          <div className="rk-card-body">
            <div className={`rk-akibat${ad.pilihan[pick]?.tepat ? ' is-tepat' : ' is-salah'}`} aria-live="polite">
              <p className="rk-akibat-title">
                {ad.pilihan[pick]?.tepat ? '✓ Pilihan Tepat · +20 poin' : '✕ Belum Tepat · +0 poin'}
              </p>
              <p>{ad.pilihan[pick]?.akibat}</p>
            </div>
            <p className="rk-subhead">Kenapa bukan pilihan lain?</p>
            <ul className="rk-lain">
              {ad.pilihan.map((p, j) => (j === pick ? null : (
                <li key={j}><strong>{'ABC'[j]}:</strong> {p.akibat}</li>
              )))}
            </ul>
            <p className="rk-kenapa"><strong>Kenapa begitu: </strong>{ad.penjelasan}</p>
            <div className="rk-tantangan">
              <p className="rk-tantangan-title">Tantangan berikutnya — pikir dan ketik sendiri</p>
              <p>{ad.tantangan?.trim() || `Tulis keputusan versimu sendiri untuk "${ad.judul}": apa yang akan kamu lakukan, kenapa, dan langkah konkret pertamanya di rumah dengan HP?`}</p>
              <label className="rk-label" htmlFor={`rk-jawaban-${adeganAktif}`}>Jawabanmu</label>
              <textarea
                id={`rk-jawaban-${adeganAktif}`}
                className="rk-textarea"
                rows={4}
                value={jawaban[adeganAktif] ?? ''}
                placeholder="Tulis keputusan dan alasanmu sendiri (2–3 kalimat)…"
                onChange={(e) => setJawaban((prev) => ({ ...prev, [adeganAktif]: e.target.value }))}
              />
              <p className="rk-charcount" aria-live="polite">
                {(jawaban[adeganAktif] ?? '').trim().length} karakter
                {(jawaban[adeganAktif] ?? '').trim().length < 20 ? ' · tulis minimal 20 karakter' : ' · cukup, bisa lanjut'}
              </p>
            </div>
            <button
              type="button"
              className="rk-btn rk-btn-navy"
              disabled={(jawaban[adeganAktif] ?? '').trim().length < 20}
              onClick={lanjut}
            >
              {adeganAktif < total - 1 ? `Simpan Jawaban & Lanjut Adegan ${adeganAktif + 2}` : 'Simpan Jawaban & Lihat Hasil'}
            </button>
          </div>
        </div>
      )}

      {fase === 'hasil' && (
        <div className="rk-card">
          <div className="rk-card-head">
            <p className="rk-card-kicker">Selesai · {total} Keputusan</p>
            <p className="rk-card-title">Hasil Simulasi</p>
          </div>
          <div className="rk-card-body">
            <div className="rk-skor" aria-label={`Skor ${tampilSkor} dari 100`}>
              <span className="rk-skor-angka">{tampilSkor}</span>
              <span className="rk-skor-total">/ 100</span>
            </div>
            <p className="rk-skor-note">
              {tepatCount} dari {total} keputusan tepat (+20 poin tiap keputusan tepat, maks +5 poin
              tiap jawaban ketik). Nilai dihitung dari ketepatan keputusan dan isi jawaban ketikmu: kesesuaian dengan tantangan, alasan, dan langkah konkret.
            </p>
            <div className="rk-aspek-list">
              {tampilAspek.map((a, i) => (
                <div key={i} className="rk-aspek">
                  <span className="rk-aspek-label">{a.label}</span>
                  <span className={`rk-aspek-verdict${a.skor >= 65 ? ' is-kuat' : a.skor >= 45 ? ' is-cukup' : ' is-lemah'}`}>
                    {a.verdict} · {a.skor}
                  </span>
                </div>
              ))}
            </div>
            <p className="rk-subhead">Jawaban ketikmu</p>
            {data.adegan.map((a, i) => (
              <div key={i} className="rk-jawaban-hasil">
                <p className="rk-jawaban-judul">Adegan {i + 1} — {a.judul} · +{tampilPoinKetik(i)} poin</p>
                <p className="rk-jawaban-teks">{(jawaban[i] ?? '').trim() || '(belum dijawab)'}</p>
                <p className="rk-jawaban-umpan">{tampilUmpan(i)}</p>
              </div>
            ))}
            <div className="rk-bekal-box">
              <p><strong>Hasil ini jadi bekal Penugasan:</strong></p>
              <ul>
                {data.bekal.map((b, i) => <li key={i}>{b}</li>)}
              </ul>
            </div>
            {simpanError && (
              <>
                <p className="error-box">{simpanError}</p>
                <button type="button" className="rk-btn rk-btn-navy" disabled={menyimpan} onClick={() => void simpanHasil(dipilih, jawaban)}>
                  {menyimpan ? 'Menyimpan…' : 'Simpan Hasil'}
                </button>
              </>
            )}
            {!isStaf && tersimpan && !simpanError && (
              <p className="rk-tersimpan">✓ Hasil tersimpan{tersimpan.attempts > 1 ? ` · percobaan ke-${tersimpan.attempts}` : ''}. Mentor bisa melihat skor, aspek, dan jawaban ketikmu.</p>
            )}
            <div className="rk-result-actions">
              <button type="button" className="rk-btn rk-btn-green" onClick={onKePenugasan}>
                Ke Penugasan →
              </button>
              <button type="button" className="rk-btn rk-btn-ghost" onClick={ulangi}>
                Ulangi Simulasi
              </button>
            </div>
          </div>
        </div>
      )}

      {isStaf && (
        <div className="rk-card">
          <div className="rk-card-head">
            <p className="rk-card-kicker">Untuk Mentor</p>
            <p className="rk-card-title">Hasil Simulasi Siswa ({hasilSiswa.length})</p>
          </div>
          <div className="rk-card-body">
            {hasilSiswa.length === 0 ? (
              <p className="muted">Belum ada siswa yang menyelesaikan simulasi pertemuan ini.</p>
            ) : hasilSiswa.map((r) => (
              <details key={r.id} className="rk-siswa">
                <summary>
                  <strong>{r.nama ?? 'Siswa'}</strong> · Skor {r.skor}/100
                  {r.attempts > 1 ? ` · ${r.attempts}× percobaan` : ''}
                </summary>
                <div className="rk-aspek-list">
                  {(r.aspek ?? []).map((a, i) => (
                    <div key={i} className="rk-aspek">
                      <span className="rk-aspek-label">{a.label}</span>
                      <span className="rk-aspek-verdict">{a.verdict} · {a.skor}</span>
                    </div>
                  ))}
                </div>
                {(r.jawaban ?? []).map((j, i) => (
                  <div key={i} className="rk-jawaban-hasil">
                    <p className="rk-jawaban-judul">Adegan {i + 1} — {data.adegan[i]?.judul ?? ''}</p>
                    <p className="rk-jawaban-teks">{j || '(belum dijawab)'}</p>
                    {r.umpan?.[i] && <p className="rk-jawaban-umpan">{r.umpan[i]}</p>}
                  </div>
                ))}
              </details>
            ))}
          </div>
        </div>
      )}

      {(data.template ?? []).filter((t) => templateUrls[t.id]).length > 0 && (
        <div className="rk-template">
          <p className="rk-template-title">Template Syuting dari Pustaka</p>
          <p className="rk-template-note">Template ini cocok dengan materi pertemuan ini dan bisa langsung kamu pakai untuk praktik.</p>
          <div className="rk-template-actions">
            {(data.template ?? []).filter((t) => templateUrls[t.id]).map((t) => (
              <a key={t.id} className="btn btn-secondary btn-small" href={templateUrls[t.id]} target="_blank" rel="noreferrer">
                <Icon name="download" size={16} /> {t.judul}
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function videoEmbed(url: string): { kind: 'youtube' | 'vimeo' | 'link'; embedUrl?: string } {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/)
  if (yt) return { kind: 'youtube', embedUrl: `https://www.youtube-nocookie.com/embed/${yt[1]}` }
  const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/)
  if (vm) return { kind: 'vimeo', embedUrl: `https://player.vimeo.com/video/${vm[1]}` }
  return { kind: 'link' }
}

/** (D24.14) Format closes_at ala Mentari: "Sabtu, 28 November 2026,
    pukul 19.00 WIB" (id-ID, zona Asia/Jakarta). */
function formatClosesAt(iso: string): string {
  const d = new Date(iso)
  const datePart = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(d)
  const timePart = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  }).format(d).replace(':', '.')
  return `${datePart}, pukul ${timePart} WIB`
}

/** (D24.14) Nilai input datetime-local (waktu lokal perangkat) dari
    closes_at ISO. Dipakai mengisi draft editor mentor/admin. */
function toLocalInputValue(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function LessonDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user, profile } = useAuth()

  const [lesson, setLesson] = useState<Lesson | null>(null)
  const [courseId, setCourseId] = useState<string | null>(null)
  const [courseTitle, setCourseTitle] = useState<string>('')
  const [siblings, setSiblings] = useState<Lesson[]>([])
  const [status, setStatus] = useState<LessonProgressStatus>('not_started')
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [quizzes, setQuizzes] = useState<Quiz[]>([])
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([])
  const [discussions, setDiscussions] = useState<Discussion[]>([])
  const [resources, setResources] = useState<LessonResource[]>([])
  const [resourcesError, setResourcesError] = useState<string | null>(null)
  const [sequentialLocked, setSequentialLocked] = useState(false)
  // Fase 4 SMP: pelajaran ini milik kursus SMP (tampilan ringkas untuk
  // siswa SMP; mentor/admin tetap alur lama sebagai alat kerja).
  const [smpLesson, setSmpLesson] = useState(false)
  const [sequentialLockText, setSequentialLockText] = useState(
    'Bagian 2 terkunci. Selesaikan dulu seluruh pelajaran di Bagian 1.',
  )
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [access, setAccess] = useState<'checking' | 'allowed' | 'locked'>('checking')
  const [lockedReason, setLockedReason] = useState<string | null>(null)
  const [assignError, setAssignError] = useState<string | null>(null)
  const [quizError, setQuizError] = useState<string | null>(null)
  const [discussionError, setDiscussionError] = useState<string | null>(null)
  const [submittedAssignment, setSubmittedAssignment] = useState(false)
  // Pengiriman terbaru saya per tugas pertemuan ini + file-nya, supaya
  // nilai mentor + preview foto tertera di kartu langkah Penugasan
  // Terstruktur, bukan hanya di halaman tugas (Arif 21 Des 21:52 WIB).
  const [myLatestSubs, setMyLatestSubs] = useState<Record<string, Submission>>({})
  const [mySubFiles, setMySubFiles] = useState<Record<string, SubmissionFile[]>>({})
  const [mySubFileUrls, setMySubFileUrls] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  // Kelas live (015), lampiran diskusi (086).
  const [mentorId, setMentorId] = useState<string | null>(null)
  const [liveClasses, setLiveClasses] = useState<LiveClass[]>([])
  const [liveClassesError, setLiveClassesError] = useState<string | null>(null)
  const [vconAcknowledged, setVconAcknowledged] = useState(false)
  // Pengakuan Kelas Daring tersimpan di server (migrasi 164): id kelas
  // live yang sudah diakui siswa untuk lesson ini. vconAcknowledged di
  // atas tetap sebagai pengakuan sesi bila simpan/muat gagal.
  const [vconAckedClassIds, setVconAckedClassIds] = useState<Set<string>>(new Set())
  const [attachments, setAttachments] = useState<DiscussionAttachment[]>([])
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null)
  // (D26) Thread topik: dibuka dari baris prompt tabel Topik — kartu
  // pembuka = prompt "Topik diskusi" (penulis = mentor pengampu), lalu
  // postingan top-level sebagai balasannya.
  const [promptThreadOpen, setPromptThreadOpen] = useState(false)
  // (D26) Nama mentor pengampu (untuk kartu pembuka thread topik).
  const [mentorName, setMentorName] = useState<string | null>(null)
  const [newPostFile, setNewPostFile] = useState<File | null>(null)
  const [replyFile, setReplyFile] = useState<File | null>(null)

  const [newPost, setNewPost] = useState('')
  // Ref textarea form diskusi baru.
  const newPostRef = useRef<HTMLTextAreaElement | null>(null)
  // (D27b) Ref textarea form balasan forum — WAJIB di blok hook ini,
  // SEBELUM early return loading/error di bawah. D27 sempat menaruhnya
  // di bawah early return (baris ~760) sehingga render pertama (loading)
  // memanggil 67 hook dan render berikutnya 68 -> React error #310
  // ("Rendered more hooks...") dan SEMUA halaman lesson crash.
  const replyTextareaRef = useRef<HTMLTextAreaElement | null>(null)
  const [discussionQuery, setDiscussionQuery] = useState('')
  const [replyTo, setReplyTo] = useState<string | null>(null)
  const [replyBody, setReplyBody] = useState('')
  const [posting, setPosting] = useState(false)
  const [helpfulCounts, setHelpfulCounts] = useState<Record<string, number>>({})
  const [helpfulMine, setHelpfulMine] = useState<Set<string>>(new Set())
  const [reportingId, setReportingId] = useState<string | null>(null)
  const [reportReason, setReportReason] = useState('')
  // (D24.14) Tanggal penutupan forum (lessons.closes_at, migrasi 087):
  // draft input datetime-local + status simpan; hanya mentor pengampu/admin.
  const [closesAtDraft, setClosesAtDraft] = useState('')
  const [savingClosesAt, setSavingClosesAt] = useState(false)
  // (D24.13) Drawer Course Index.
  const [indexOpen, setIndexOpen] = useState(false)
  // Langkah nyata tiap pertemuan saudara untuk Indeks Kursus: hanya
  // langkah yang kartunya benar-benar ada di pertemuan itu.
  const [siblingSteps, setSiblingSteps] = useState<Record<string, { label: string; stepIndex: number }[]>>({})
  // Akordeon langkah (19 Des 2026): semua bagian tertutup saat halaman
  // dibuka; hanya satu bagian terbuka sekali klik agar halaman tidak
  // memanjang di HP. null = semua tertutup.
  const [openStep, setOpenStep] = useState<number | null>(null)

  // Indeks Kursus: muat keberadaan langkah tiap pertemuan saudara
  // (kuis, tugas, resource) supaya daftar langkah di drawer persis
  // kartu yang ada di pertemuan itu — nomor urut tampil 1..N, label
  // sama dengan kartu, tanpa langkah kosong. Kelas Daring hanya bila
  // ada jadwal (kelas live berlaku sekursus, sama seperti kartu).
  useEffect(() => {
    if (siblings.length === 0) return
    let cancelled = false
    const ids = siblings.map((l) => l.id)
    void (async () => {
      try {
        const [quizRows, assignRows, resRows] = await Promise.all([
          fetchQuizzesForLessons(ids),
          fetchAssignmentsForLessons(ids),
          supabase
            .from('lesson_resources')
            .select('lesson_id, kind, title, url')
            .in('lesson_id', ids)
            .then(({ data, error }) => {
              if (error) throw error
              return (data ?? []) as { lesson_id: string; kind: string; title: string; url: string | null }[]
            }),
        ])
        if (cancelled) return
        const hasVcon = liveClasses.some(
          (lc) => lc.scheduled_at && new Date(lc.scheduled_at).getTime() >= Date.now(),
        )
        const map: Record<string, { label: string; stepIndex: number }[]> = {}
        for (const l of siblings) {
          const qs = quizRows.filter((q) => q.lesson_id === l.id)
          const rs = resRows.filter((r) => r.lesson_id === l.id && !(r.kind === 'reading' && r.title === 'Topik diskusi'))
          const steps: { label: string; stepIndex: number }[] = []
          if (qs.some((q) => (q.kind ?? 'quiz') === 'pretest')) steps.push({ label: 'Pretest', stepIndex: 0 })
          steps.push({ label: 'Materi Inti SINEVERSE', stepIndex: 1 })
          steps.push({
            label: rs.some((r) => r.kind === 'video' && r.title.startsWith('Video Ajar SINEVERSE')) ? 'Video Ajar' : 'Video Pendukung',
            stepIndex: 2,
          })
          steps.push({ label: 'Presentasi', stepIndex: 3 })
          if (rs.some((r) => (r.kind === 'link' || (r.kind === 'reading' && r.url)) && !r.title.startsWith('Materi Inti SINEVERSE')))
            steps.push({ label: 'Referensi Bacaan', stepIndex: 4 })
          if (rs.some((r) => r.kind === 'image' || r.kind === 'file')) steps.push({ label: 'Pendukung Lainnya', stepIndex: 5 })
          if (assignRows.some((a) => a.lesson_id === l.id)) steps.push({ label: 'Penugasan Terstruktur', stepIndex: 6 })
          if (hasVcon) steps.push({ label: 'Tautan Kelas Daring', stepIndex: 7 })
          steps.push({ label: 'Forum Diskusi', stepIndex: 8 })
          if (qs.some((q) => (q.kind ?? 'quiz') === 'posttest')) steps.push({ label: 'Posttest', stepIndex: 9 })
          map[l.id] = steps
        }
        setSiblingSteps(map)
      } catch {
        // Gagal muat: drawer memakai daftar bawaan, halaman tetap jalan.
      }
    })()
    return () => { cancelled = true }
  }, [siblings, liveClasses])

  // Ceklis per langkah (migrasi 181): kunci langkah yang sudah dibuka
  // sendiri oleh siswa. Video Ajar tidak di sini — ceklisnya dari
  // video_watch_progress >=80% (videoWatchDone).
  const [stepDoneKeys, setStepDoneKeys] = useState<Set<string>>(new Set())
  const [videoWatchDone, setVideoWatchDone] = useState(false)

  // Kunci berurutan (19 Des 2026): materi TIDAK lagi otomatis ditandai
  // mulai saat halaman lesson dibuka — itu membuat semua langkah
  // berikutnya ikut terbuka sebelum Pretest dikerjakan. Materi baru
  // ditandai mulai saat kartu Materi Inti (langkah 2) dibuka DAN
  // Pretest sudah dikerjakan (atau memang tidak ada Pretest).
  useEffect(() => {
    if (openStep !== 1 || !user || !lesson || status !== 'not_started') return
    if (profile?.role === 'admin' || profile?.role === 'founder' || mentorId === user.id) return
    const pretests = quizzes.filter((q) => (q.kind ?? 'quiz') === 'pretest')
    const pretestDone =
      pretests.length === 0 || !!quizError ||
      pretests.some((q) => quizAttempts.some((a) => a.quiz_id === q.id))
    if (!pretestDone) return
    let cancelled = false
    void markLessonStarted(user.id, lesson.id)
      .then(() => { if (!cancelled) setStatus('in_progress') })
      .catch(() => { /* status apa adanya; server juga menjaga urutan */ })
    return () => { cancelled = true }
  }, [openStep, user, lesson, status, profile?.role, mentorId, quizzes, quizAttempts, quizError])

  // Muat ceklis per langkah + status tontonan video lesson ini.
  useEffect(() => {
    if (!user || !lesson) return
    let cancelled = false
    void supabase
      .from('lesson_step_progress')
      .select('step_key')
      .eq('user_id', user.id)
      .eq('lesson_id', lesson.id)
      .then(({ data }) => {
        if (!cancelled && data) {
          setStepDoneKeys(new Set(data.map((r: { step_key: string }) => r.step_key)))
        }
      })
    const videoIds = resources
      .filter((r) => r.kind === 'video' && r.title.startsWith('Video Ajar SINEVERSE'))
      .map((r) => r.id)
    if (videoIds.length > 0) {
      void supabase
        .from('video_watch_progress')
        .select('lesson_resource_id, completed_at')
        .eq('user_id', user.id)
        .in('lesson_resource_id', videoIds)
        .then(({ data }) => {
          if (!cancelled && data) {
            setVideoWatchDone(data.some((r: { completed_at: string | null }) => !!r.completed_at))
          }
        })
    }
    return () => { cancelled = true }
  }, [user, lesson, resources])

  const canModerate = profile?.role === 'mentor' || profile?.role === 'admin'
  // Mode pantau (migrasi 022): admin boleh MEMBUKA lesson untuk memantau,
  // tetapi tidak boleh menandai selesai, mengerjakan kuis/tugas, atau
  // ikut berdiskusi sebagai peserta.
  const isFounder = profile?.role === 'founder'
  const isAdmin = profile?.role === 'admin' || isFounder

  // Reaksi "bermanfaat" (tabel discussion_reactions, migrasi 003).
  // Bila tabel belum ada, diskusi tetap jalan tanpa hitungan reaksi.
  useEffect(() => {
    if (discussions.length === 0) return
    let cancelled = false
    async function loadReactions() {
      try {
        const { data, error } = await supabase
          .from('discussion_reactions')
          .select('discussion_id,user_id')
          .in('discussion_id', discussions.map((d) => d.id))
        if (error || !data || cancelled) return
        const counts: Record<string, number> = {}
        const mine = new Set<string>()
        for (const r of data as { discussion_id: string; user_id: string }[]) {
          counts[r.discussion_id] = (counts[r.discussion_id] ?? 0) + 1
          if (user && r.user_id === user.id) mine.add(r.discussion_id)
        }
        setHelpfulCounts(counts)
        setHelpfulMine(mine)
      } catch {
        // Tabel belum ada, abaikan, diskusi tetap tampil.
      }
    }
    void loadReactions()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [discussions.length, user?.id])

  // (D26b) Nama mentor pengampu untuk kartu pembuka thread topik
  // ("Topik diskusi" ditulis mentor). WAJIB lewat public_profiles
  // (fetchProfileNames), BUKAN fetchProfile('profiles'): RLS profiles
  // menutup baris pengguna lain, sehingga siswa selalu mendapat null
  // dan kartu hanya tampil "Mentor". Gagal muat → tampil "Mentor".
  useEffect(() => {
    if (!mentorId) return
    let cancelled = false
    void fetchProfileNames([mentorId])
      .then((m) => {
        if (!cancelled) setMentorName(m.get(mentorId) ?? null)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [mentorId])

  useEffect(() => {
    if (!id) return
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      setAccess('checking')
      setAssignError(null)
      setQuizError(null)
      setDiscussionError(null)
      setResources([])
      setResourcesError(null)
      setSequentialLocked(false)
      setSmpLesson(false)
      setSubmittedAssignment(false)
      // Reset status + konten lesson sebelumnya: tanpa ini, pindah lesson
      // di komponen yang sama menampilkan status/konten lesson lama
      // (mis. "Status: Selesai" padahal lesson baru belum selesai) sampai
      // fetch progres lesson baru selesai.
      setStatus('not_started')
      setStepDoneKeys(new Set())
      setVideoWatchDone(false)
      setAssignments([])
      setQuizzes([])
      setQuizAttempts([])
      setDiscussions([])
      setSiblings([])
      setNotice(null)
      setLockedReason(null)
      setMentorId(null)
      setLiveClasses([])
      setLiveClassesError(null)
      setVconAcknowledged(false)
      setVconAckedClassIds(new Set())
      setAttachments([])
      setSelectedThreadId(null)
      setNewPostFile(null)
      setReplyFile(null)
      setClosesAtDraft('')
      setSavingClosesAt(false)

      // 1. Lesson dulu. Hanya kegagalan di sini yang boleh menampilkan
      // error seluruh halaman.
      let l: Lesson
      try {
        const fetched = await fetchLesson(id as string)
        if (!fetched) {
          if (!cancelled) {
            setError('Pelajaran tidak ditemukan.')
            setLoading(false)
          }
          return
        }
        l = fetched
      } catch {
        if (!cancelled) {
          setError('Gagal memuat pelajaran. Periksa koneksi lalu coba lagi.')
          setLoading(false)
        }
        return
      }
      if (cancelled) return
      setLesson(l)
      // Audit kecepatan 21 Des 2026: fetch yang hanya butuh lesson id
      // dimulai SEKARANG, paralel dengan resolve course + cek akses,
      // bukan menunggu berurutan. Hasilnya baru ditampilkan setelah
      // akses terbukti boleh (RLS tetap menjaga datanya di server).
      const earlyAssigns = fetchAssignmentsForLessons([l.id]).catch(() => null)
      const earlyQuizzes = fetchQuizzesForLessons([l.id]).catch(() => null)
      const earlyThreads = fetchDiscussions(l.id).catch(() => null)
      const earlyResources = fetchLessonResources(l.id).catch(() => null)
      // (D24.14) Isi draft editor tanggal penutupan dari closes_at lesson.
      setClosesAtDraft(l.closes_at ? toLocalInputValue(l.closes_at) : '')

      // 2. Resolve course (module → course), lalu cek akses. Tamu dan
      // pengguna yang tidak terdaftar tidak boleh melihat isi lesson.
      let courseInfo: { courseId: string; courseTitle: string } | null = null
      try {
        courseInfo = await fetchModulesByLessonModule(l.module_id)
      } catch {
        courseInfo = null
      }
      if (cancelled) return
      if (!courseInfo) {
        setAccess('locked')
        setLoading(false)
        return
      }
      setCourseId(courseInfo.courseId)
      setCourseTitle(courseInfo.courseTitle)

      let allowed = false
      let courseRow: Awaited<ReturnType<typeof fetchCourse>> = null
      if (user) {
        if (profile?.role === 'admin' || profile?.role === 'founder') {
          allowed = true
        } else {
          try {
            const [course, enrEarly] = await Promise.all([
              fetchCourse(courseInfo.courseId),
              fetchEnrollment(user.id, courseInfo.courseId).catch(() => null),
            ])
            courseRow = course
            if (course && isSmpCourse(course) && !cancelled) setSmpLesson(true)
            if (course?.mentor_id && !cancelled) setMentorId(course.mentor_id)
            if (course && course.mentor_id === user.id) {
              allowed = true
            } else if (course && !course.mentor_id) {
              // Master Prompt §3: siswa belum boleh memulai course sebelum
              // mentor ditetapkan — berlaku juga untuk akses langsung via URL,
              // bukan hanya lewat tautan lesson di halaman course.
              setLockedReason('Kursus ini belum memiliki mentor — pelajaran belum bisa dimulai.')
              allowed = false
            } else {
              if (enrEarly) allowed = true
            }
          } catch {
            allowed = false
          }
        }
      }
      if (cancelled) return
      if (!allowed) {
        setAccess('locked')
        setLoading(false)
        return
      }
      setAccess('allowed')

      // 3. Companion fetch, masing-masing independen dan PARALEL.
      // Satu gagal hanya menampilkan notice kecil di seksinya, bukan
      // error halaman. Quiz/tugas dibutuhkan tahap berikutnya, jadi
      // hasilnya disimpan ke variabel lokal juga.
      let assigns: Assignment[] = []
      // Thread diskusi disimpan ke variabel lokal juga: lampiran
      // dimuat tahap berikutnya.
      let threadsLocal: Discussion[] = []
      // Kunci berurutan (migrasi 013): hanya untuk peserta biasa, bukan
      // admin / mentor pengampu. Gagal membaca mode akses = fail-open:
      // lesson tetap tampil, tidak terkunci.
      let seqLocked = false
      {
        const [, assignsRes, , threadsRes] = await Promise.all([
          (async () => {
            try {
              const sibs = await fetchCourseLessons(courseInfo.courseId)
              if (!cancelled) setSiblings(sibs)
            } catch {
              if (!cancelled) setSiblings([])
            }
          })(),
          (async () => {
            try {
              const a = await earlyAssigns
              if (!a) throw new Error('assignments')
              if (!cancelled) setAssignments(a)
              return a
            } catch {
              if (!cancelled) setAssignError('Tugas gagal dimuat. Coba muat ulang halaman.')
              return [] as Assignment[]
            }
          })(),
          (async () => {
            try {
              const q = await earlyQuizzes
              if (!q) throw new Error('quizzes')
              if (!cancelled) setQuizzes(q)
              return q
            } catch {
              if (!cancelled) setQuizError('Quiz gagal dimuat. Coba muat ulang halaman.')
              return [] as Quiz[]
            }
          })(),
          (async () => {
            try {
              const threads = await earlyThreads
              if (!threads) throw new Error('threads')
              if (!cancelled) setDiscussions(threads)
              return threads
            } catch {
              if (!cancelled) setDiscussionError('Diskusi gagal dimuat. Coba muat ulang halaman.')
              return [] as Discussion[]
            }
          })(),
          (async () => {
            // Materi tambahan: gagal dimuat tidak boleh merusak halaman.
            try {
              const res = await earlyResources
              if (!res) throw new Error('resources')
              if (!cancelled) setResources(res)
            } catch {
              if (!cancelled) setResourcesError('Materi tambahan gagal dimuat.')
            }
          })(),
          (async () => {
            // Kunci Section 2 (mode 'sequential'): Section 2 (modul
            // order_index 2) terkunci sampai seluruh lesson Section 1
            // (modul order_index 1) selesai.
            // Fase 3 SMP: kursus jenjang SMP memakai kunci berurutan
            // per pertemuan — pertemuan ini terbuka setelah tugas
            // pertemuan sebelumnya dikumpulkan (cerminan detail kursus,
            // supaya akses langsung via URL tidak melewati urutan).
            try {
              if (!user || profile?.role === 'admin' || profile?.role === 'founder') return
              const course = courseRow ?? (await fetchCourse(courseInfo.courseId))
              if (!course || course.mentor_id === user.id) return
              if (isSmpCourse(course)) {
                // Kunci kumulatif 12 pertemuan (migrasi 196): terbuka
                // hanya setelah SEMUA langkah pertemuan sebelumnya
                // selesai, Posttest paling akhir — dicek server.
                const { data: unlocked, error: unlockErr } = await supabase.rpc(
                  'smp_lesson_unlocked',
                  { p_user: user.id, p_lesson: l.id },
                )
                if (!unlockErr && unlocked === false) {
                  seqLocked = true
                  if (!cancelled) {
                    setSequentialLockText(
                      'Pertemuan ini terkunci. Selesaikan semua langkah pertemuan sebelumnya dulu, Posttest paling akhir.',
                    )
                  }
                }
                return
              }
              if ((course.access_mode ?? 'direct') !== 'sequential') return
              const mods = await fetchModules(courseInfo.courseId)
              const myMod = mods.find((m) => m.id === l.module_id)
              if (!myMod || myMod.order_index !== 2) return
              const section1 = mods.find((m) => m.order_index === 1)
              if (!section1) return
              const s1Lessons = await fetchLessons(section1.id)
              if (s1Lessons.length === 0) return
              const prog = await fetchLessonProgress(user.id)
              const done = new Set(
                prog.filter((p) => p.status === 'completed').map((p) => p.lesson_id),
              )
              if (!s1Lessons.every((sl) => done.has(sl.id))) seqLocked = true
            } catch {
              // Fail-open: kunci tidak diterapkan bila datanya gagal dibaca.
            }
          })(),
          (async () => {
            // Kelas live course ini (migrasi 015): dipakai langkah LINK VCON.
            try {
              const lcs = await fetchLiveClasses(courseInfo.courseId)
              if (!cancelled) setLiveClasses(lcs)
              return lcs
            } catch {
              if (!cancelled) setLiveClassesError('Kelas daring gagal dimuat.')
              return [] as LiveClass[]
            }
          })(),
          (async () => {
            // Pengakuan Kelas Daring tersimpan (migrasi 164) untuk
            // lesson ini. Gagal (termasuk tabel belum diterapkan) =
            // belum terbaca; pengakuan sesi lewat klik tetap jalan.
            if (!user) return
            try {
              const acks = await fetchLiveClassAcknowledgements(user.id, [l.id])
              if (!cancelled) {
                setVconAckedClassIds(new Set(acks.map((a) => a.live_class_id)))
              }
            } catch {
              // Biarkan kosong.
            }
          })(),
        ])
        assigns = assignsRes
        threadsLocal = threadsRes
      }

      if (seqLocked) {
        if (!cancelled) {
          setSequentialLocked(true)
          setLoading(false)
        }
        return
      }

      if (user) {
        // Progres, percobaan kuis, dan submission independen satu sama
        // lain — dimuat paralel. markLessonStarted fire-and-forget:
        // status jadi in_progress saat berhasil, tanpa memblokir render.
        await Promise.all([
          (async () => {
            try {
              const prog = await fetchLessonProgressFor(user.id, l.id)
              if (cancelled) return
              if (prog) setStatus(prog.status)
              // Materi tidak ditandai mulai di sini (kunci berurutan):
              // penandaan terjadi saat kartu Materi Inti dibuka setelah
              // Pretest selesai — lihat useEffect openStep di atas.
            } catch {
              // Progres gagal dimuat: lesson tetap tampil tanpa status.
            }
          })(),
          (async () => {
            try {
              const attempts = await fetchQuizAttempts(user.id)
              if (!cancelled) setQuizAttempts(attempts)
            } catch {
              // Percobaan gagal dimuat: derivasi langkah kuis fail-open.
            }
          })(),
          (async () => {
            try {
              const subs = await fetchSubmissions(user.id)
              if (!cancelled) {
                const assignIds = new Set(assigns.map((a) => a.id))
                // Draf tidak dihitung terkumpul (sama seperti halaman kursus/
                // Akademi + server migrasi 165): langkah berikutnya tetap terkunci.
                setSubmittedAssignment(
                  subs.some((s) => assignIds.has(s.assignment_id) && !s.is_draft),
                )
                const latest: Record<string, Submission> = {}
                for (const sub of subs) {
                  if (!assignIds.has(sub.assignment_id) || sub.is_draft) continue
                  const cur = latest[sub.assignment_id]
                  if (!cur || +new Date(sub.submitted_at) > +new Date(cur.submitted_at)) {
                    latest[sub.assignment_id] = sub
                  }
                }
                setMyLatestSubs(latest)
                // File + signed URL pengiriman terbaru (bucket privat);
                // gagal muat tidak merusak kartu langkah.
                const latestList = Object.values(latest)
                if (latestList.length > 0) {
                  const entries = await Promise.all(latestList.map(async (sub) => {
                    try {
                      return [sub.id, await fetchSubmissionFiles(sub.id)] as const
                    } catch {
                      return [sub.id, [] as SubmissionFile[]] as const
                    }
                  }))
                  if (!cancelled) {
                    setMySubFiles(Object.fromEntries(entries))
                    const paths = entries.flatMap(([, rows]) => rows.map((f) => f.file_path))
                    if (paths.length > 0) {
                      const { data } = await supabase.storage
                        .from('submission-files')
                        .createSignedUrls(paths, 3600)
                      const map: Record<string, string> = {}
                      for (const x of data ?? []) {
                        if (x.signedUrl && x.path) map[x.path] = x.signedUrl
                      }
                      if (!cancelled) setMySubFileUrls(map)
                    }
                  }
                }
              }
            } catch {
              if (!cancelled) setSubmittedAssignment(false)
            }
          })(),
          (async () => {
            // Lampiran diskusi (migrasi 086): gagal dimuat bukan error halaman.
            if (threadsLocal.length === 0) return
            try {
              const atts = await fetchDiscussionAttachments(threadsLocal.map((d) => d.id))
              if (!cancelled) setAttachments(atts)
            } catch {
              if (!cancelled) setAttachments([])
            }
          })(),
        ])
      }

      if (!cancelled) setLoading(false)
    }
    void load()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user?.id, profile?.role])

  if (loading || access === 'checking') {
    return (
      <div className="page">
        <p className="muted">Memuat pelajaran…</p>
      </div>
    )
  }

  if (error || !lesson) {
    return (
      <div className="page">
        <p className="error-box">{error ?? 'Pelajaran tidak ditemukan.'}</p>
        <Link to="/akademi">Kembali ke Akademi</Link>
      </div>
    )
  }

  if (access === 'locked') {
    return (
      <div className="page">
        <p className="error-box">{lockedReason ?? 'Pelajaran ini hanya untuk peserta kursus.'}</p>
        {courseId ? (
          <Link to={`/course/${courseId}`}>
            Buka halaman kursus{courseTitle ? `: ${courseTitle}` : ''}
          </Link>
        ) : (
          <Link to="/akademi">Kembali ke Akademi</Link>
        )}
      </div>
    )
  }

  if (sequentialLocked) {
    return (
      <div className="page">
        <p className="error-box">{sequentialLockText}</p>
        {courseId ? (
          <Link to={`/course/${courseId}`}>
            Buka halaman kursus{courseTitle ? `: ${courseTitle}` : ''}
          </Link>
        ) : (
          <Link to="/akademi">Kembali ke Akademi</Link>
        )}
      </div>
    )
  }

  const idx = siblings.findIndex((l) => l.id === lesson.id)
  const prev = idx > 0 ? siblings[idx - 1] : null
  const next = idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null
  // (D23) Nomor pertemuan = posisi 1-based lesson di dalam course
  // (siblings sudah urut modul + order_index via fetchCourseLessons).
  // BUKAN lesson.order_index mentah (Orientasi order_index 0 → jangan
  // tampil "Pertemuan 0"). null bila posisi tidak diketahui (siblings
  // gagal dimuat): judul tampil tanpa nomor, tanpa mengarang angka.
  const meetingNumber = idx >= 0 ? idx + 1 : null
  // Fase 4 SMP: siswa SMP di kursus SMP memakai alur ringkas
  // Tujuan → Materi → Aktivitas → Tugas → Kumpulkan, bukan 11 langkah.
  // Kunci berurutan Fase 3 sudah ditegakkan di atas (sequentialLocked).
  if (smpLesson && isSmpStudent(profile) && courseId) {
    return (
      <SmpLessonView
        lesson={lesson}
        courseId={courseId}
        courseTitle={courseTitle}
        meetingNumber={meetingNumber}
        totalMeetings={siblings.length}
        assignments={assignments}
        submittedAssignment={submittedAssignment}
        resources={resources}
        prev={prev}
        next={next}
      />
    )
  }
  // (D24.14) Yang boleh mengatur tanggal penutupan forum: admin, atau
  // mentor pengampu course ini (bukan siswa, bukan mentor lain).
  const canEditClosesAt = profile?.role === 'admin' || (user !== null && mentorId !== null && mentorId === user.id)
  const embed = lesson.video_url ? videoEmbed(lesson.video_url) : null
  const topLevel = [...discussions.filter((d) => d.parent_id === null)].sort(
    (a, b) => Number(b.is_pinned ?? false) - Number(a.is_pinned ?? false),
  )
  const replies = (parentId: string) => discussions.filter((d) => d.parent_id === parentId)

  // Pencarian diskusi (client-side, tidak mengubah fetch): cocok bila isi
  // atau nama penulis thread cocok, atau bila ada balasan di thread itu
  // yang cocok. Urutan sematan dari topLevel dipertahankan.
  const searchText = discussionQuery.trim().toLowerCase()
  const visibleTopLevel = searchText
    ? topLevel.filter((d) => {
        const threadText = `${d.body} ${d.author?.name ?? ''}`.toLowerCase()
        if (threadText.includes(searchText)) return true
        return replies(d.id).some((r) =>
          `${r.body} ${r.author?.name ?? ''}`.toLowerCase().includes(searchText),
        )
      })
    : topLevel

  // Quiz dipisah menurut jenisnya (migrasi 015): kuis lama tanpa kind
  // dibaca sebagai 'quiz'. Satu kuis hanya muncul di satu seksi.
  const pretests = quizzes.filter((q) => (q.kind ?? 'quiz') === 'pretest')
  const posttests = quizzes.filter((q) => (q.kind ?? 'quiz') === 'posttest')
  const plainQuizzes = quizzes.filter((q) => (q.kind ?? 'quiz') === 'quiz')

  // --- Derivasi status 10 langkah Mentari (RENCANA.md §2) ---
  // Kunci hanya berlaku untuk siswa peserta (bukan admin, bukan mentor
  // pengampu course). Fail-open: langkah yang datanya gagal dimuat, atau
  // yang tidak punya konten, dianggap selesai supaya lesson tidak macet.
  const applyLocks = !!user && !isAdmin && mentorId !== user.id
  const attemptedQuiz = (list: Quiz[]) =>
    list.some((q) => quizAttempts.some((a) => a.quiz_id === q.id))
  const pretestDone = pretests.length === 0 || attemptedQuiz(pretests) || !!quizError
  // Ceklis PER LANGKAH (21 Des 2026): dulu langkah 2-6 semua membaca
  // status lesson_progress, jadi membuka Materi Inti mencentang Video,
  // Presentasi, Referensi, dan Pendukung sekaligus. Sekarang tiap
  // langkah hanya tercentang setelah aktivitasnya sendiri: Materi/
  // Presentasi/Referensi/Pendukung setelah kartunya dibuka (migrasi
  // 181), Video Ajar setelah >=80% ditonton (video_watch_progress).
  const lessonCompleted = status === 'completed'
  const hasVideoAjar = resources.some(
    (r) => r.kind === 'video' && r.title.startsWith('Video Ajar SINEVERSE'),
  )
  const hasPresentasi = resources.some((r) => r.kind === 'pdf')
  const materiDone = lessonCompleted || stepDoneKeys.has('materi')
  const videoDone = lessonCompleted || videoWatchDone ||
    (!hasVideoAjar && stepDoneKeys.has('video'))
  const presentasiDone = lessonCompleted || stepDoneKeys.has('presentasi')
  const referensiDone = lessonCompleted || stepDoneKeys.has('referensi')
  const pendukungDone = lessonCompleted || stepDoneKeys.has('pendukung')
  // Gerbang ke Tugas: materi inti + video + presentasi (bila ada).
  // Referensi/Pendukung bacaan tambahan, tidak mengunci.
  const materiBlockDone = materiDone && videoDone && (!hasPresentasi || presentasiDone)
  const tugasDone = assignments.length === 0 || submittedAssignment || !!assignError
  const upcomingLive = liveClasses.filter(
    (lc) => lc.scheduled_at && new Date(lc.scheduled_at).getTime() >= Date.now(),
  )
  const vconDone =
    upcomingLive.length === 0 ||
    vconAcknowledged ||
    upcomingLive.some((lc) => vconAckedClassIds.has(lc.id)) ||
    !!liveClassesError
  // Akui Kelas Daring: buka langkahnya seketika, simpan ke server
  // (migrasi 164). Gagal simpan diberitahu jujur lewat notice.
  const acknowledgeVcon = (liveClassId: string) => {
    setVconAcknowledged(true)
    setVconAckedClassIds((prev) => new Set(prev).add(liveClassId))
    if (!user || !lesson) return
    void acknowledgeLiveClass(user.id, lesson.id, liveClassId).catch(() => {
      setNotice(
        'Pengakuan Kelas Daring belum bisa disimpan ke server. Langkah ini terbuka untuk sesi ini; akui lagi nanti agar tersimpan.',
      )
    })
  }
  const myDiscussionCount = user
    ? discussions.filter((d) => d.user_id === user.id).length
    : 0
  const diskusiDone = myDiscussionCount >= 2 || !!discussionError
  const posttestDone = posttests.length === 0 || attemptedQuiz(posttests) || !!quizError
  // Kehadiran 1 pertemuan = langkah 1 s.d. 10 (Pre Test s.d. Post Test).
  const attendanceDone =
    pretestDone && materiBlockDone && tugasDone && vconDone && diskusiDone && posttestDone
  const unfinishedSteps: string[] = []
  if (!pretestDone) unfinishedSteps.push('Pretest')
  if (!materiDone) unfinishedSteps.push('Materi Inti')
  if (!videoDone) unfinishedSteps.push('Video Ajar (tonton sampai 80%)')
  if (hasPresentasi && !presentasiDone) unfinishedSteps.push('Presentasi')
  if (!tugasDone) unfinishedSteps.push('Penugasan Terstruktur')
  if (!vconDone) unfinishedSteps.push('Tautan Kelas Daring')
  if (!diskusiDone) unfinishedSteps.push('Forum Diskusi')
  if (!posttestDone) unfinishedSteps.push('Posttest')

  // Kunci KUMULATIF (19 Des 2026): langkah berikutnya hanya terbuka
  // setelah SEMUA langkah sebelumnya selesai — bukan hanya langkah
  // tepat sebelumnya. Tanpa ini, langkah akhir bisa terbuka hanya
  // karena Posttest kebetulan sudah dikerjakan padahal Tugas/Forum belum.
  const lockedMateri = applyLocks && !pretestDone
  const lockedTugas = applyLocks && !(pretestDone && materiBlockDone)
  const lockedVcon = applyLocks && !(pretestDone && materiBlockDone && tugasDone)
  const lockedDiskusi = applyLocks && !(pretestDone && materiBlockDone && tugasDone && vconDone)
  const lockedPosttest = applyLocks && !(pretestDone && materiBlockDone && tugasDone && vconDone && diskusiDone)
  // Langkah pertama yang belum selesai, untuk pesan kunci yang jujur.
  const firstUnfinished = unfinishedSteps[0] ?? 'langkah sebelumnya'

  // Langkah 2-6: Materi Inti SINEVERSE = lesson.content + resource
  // reading berjudul "Materi Inti SINEVERSE" (buatan sendiri, tanpa
  // tautan luar). Video Pendukung = video luar terkurasi. Presentasi =
  // pdf. Referensi Bacaan = link + reading bertautan (buku/artikel pihak
  // lain, label jujur). Pendukung Lainnya = image/file.
  // Resource 'Topik diskusi' disembunyikan di sini (tampil di Forum Diskusi).
  const discussionPrompt = resources.find(
    (r) => r.kind === 'reading' && r.title === 'Topik diskusi',
  )
  const materiResources = resources.filter((r) => r !== discussionPrompt)
  const intiResources = materiResources.filter(
    (r) => r.kind === 'reading' && r.title.startsWith('Materi Inti SINEVERSE'),
  )
  const videoResources = materiResources.filter((r) => r.kind === 'video')
  // Video Ajar = video buatan SINEVERSE sendiri (mp4 di storage, diputar
  // langsung di kartu). Video Pendukung = video kanal luar terkurasi.
  const videoAjarResources = videoResources.filter((r) =>
    r.title.startsWith('Video Ajar SINEVERSE'),
  )
  const videoPendukungResources = videoResources.filter(
    (r) => !r.title.startsWith('Video Ajar SINEVERSE'),
  )
  const videoStepLabel = videoAjarResources.length > 0 ? 'Video Ajar' : 'Video Pendukung'
  const pptResources = materiResources.filter((r) => r.kind === 'pdf')
  const artikelResources = materiResources.filter(
    (r) =>
      (r.kind === 'link' || (r.kind === 'reading' && r.url)) &&
      !r.title.startsWith('Materi Inti SINEVERSE'),
  )
  // Modul pembelajaran Sineas Muda (22 Des 2026): PDF modul tiap
  // pertemuan tampil preview inline + Download Modul di langkah
  // Referensi Bacaan, menggantikan tautan Bacaan Pustaka. Barisnya
  // kind 'reading' ber-file_path supaya tidak masuk kartu Presentasi
  // (yang mengambil semua kind 'pdf').
  const modulResources = artikelResources.filter((r) =>
    r.title.startsWith('Modul Pembelajaran SINEVERSE'),
  )
  const bacaanLainResources = artikelResources.filter(
    (r) => !r.title.startsWith('Modul Pembelajaran SINEVERSE'),
  )
  // Baris PPT presentasi Cilik (migrasi 206) diunduh dari kartu
  // Presentasi langkah Kenali, bukan bahan pendukung terpisah.
  const lainResources = materiResources.filter(
    (r) => (r.kind === 'image' || r.kind === 'file')
      && !r.title.startsWith('Presentasi PPT SINEVERSE'),
  )
  // Ruang Kendali Produksi (22 Des 2026): simulasi keputusan khusus
  // pertemuan ini, tampil interaktif di Pendukung Lainnya. Bahan
  // pendukung lain (tautan luar terkurasi) tetap tampil di bawahnya.
  const kendaliResources = lainResources.filter((r) =>
    r.title.startsWith('Ruang Kendali Produksi SINEVERSE'),
  )
  const pendukungLainResources = lainResources.filter(
    (r) => !r.title.startsWith('Ruang Kendali Produksi SINEVERSE'),
  )

  // Kartu langkah hanya tampil bila langkah itu memang ada di pertemuan
  // ini. Sejak migrasi 186 (21 Des 2026) setiap pertemuan materi punya
  // Pretest + Posttest berisi soal dan Referensi Bacaan + Pendukung
  // Lainnya terisi, jadi kartunya tampil lagi karena isinya ada.
  // Penugasan hanya bila ada
  // tugas (Orientasi tidak punya), Tautan Kelas Daring hanya bila ada
  // kelas yang dijadwalkan (info "belum dijadwalkan" tampil sebagai
  // catatan satu baris di bawah strip alur, bukan kartu kosong).
  // Bila data gagal dimuat, kartunya tetap tampil supaya pesan error
  // terlihat. Indeks internal langkah (0-9) TIDAK berubah — kunci
  // berurutan, ceklis per langkah, dan drawer tetap memakai indeks
  // lama; yang dinamis hanya nomor tampil, berurutan 1..N mengikuti
  // kartu yang benar-benar ada di pertemuan ini.
  const showPretest = pretests.length > 0 || !!quizError
  const showReferensi = artikelResources.length > 0
  const showPendukung = lainResources.length > 0
  const showTugas = assignments.length > 0 || !!assignError
  const showVcon = upcomingLive.length > 0 || !!liveClassesError
  const showPosttest = posttests.length > 0 || !!quizError
  const visibleStepKeys = [
    showPretest ? 'pretest' : null,
    'materi',
    'video',
    'presentasi',
    showReferensi ? 'referensi' : null,
    showPendukung ? 'pendukung' : null,
    showTugas ? 'tugas' : null,
    showVcon ? 'vcon' : null,
    'forum',
    showPosttest ? 'posttest' : null,
  ].filter((k): k is string => k !== null)
  const stepNo = (key: string) => visibleStepKeys.indexOf(key) + 1

  // Badge peran di forum (D26, keputusan Arif 28 Nov 2026; label diubah
  // 28 Nov 08:57 atas perintah Arif: JANGAN pakai "Dosen"/"Mahasiswa"):
  // profiles.role penulis — siswa = "Siswa", mentor = "Mentor",
  // admin = "Admin". Bila role tidak tersedia (baris baru yang author-nya
  // diisi client-side tanpa role), pakai perbandingan mentorId sebagai
  // fallback (mentor course = "Mentor", sisanya "Siswa").
  const roleBadge = (d: Discussion) => {
    const role = d.author?.role
    if (role === 'mentor') return 'Mentor'
    if (role === 'admin') return 'Admin'
    if (role === 'siswa') return 'Siswa'
    return d.user_id === mentorId ? 'Mentor' : 'Siswa'
  }

  const excerpt = (text: string, n = 80) =>
    text.length > n ? `${text.slice(0, n).trim()}…` : text

  const attachmentFor = (discussionId: string) =>
    attachments.find((a) => a.discussion_id === discussionId) ?? null

  // Lampiran di kartu postingan (referensi Mentari 6): gambar tampil inline
  // lebar penuh; file lain tampil sebagai tautan unduh.
  const attachmentBlock = (att: DiscussionAttachment | null) => {
    if (!att || !att.url) return null
    if (isImageAttachment(att.mime_type)) {
      return (
        <div style={{ margin: '0.5rem 0' }}>
          <img src={att.url} alt="Gambar lampiran" style={{ maxWidth: '100%' }} />
        </div>
      )
    }
    return (
      <p>
        <a href={att.url} target="_blank" rel="noreferrer" download={att.file_name}>
          <Icon name="download" size={18} /> Lampiran
          {att.size_bytes ? ` (${formatAttachmentSize(att.size_bytes)})` : ''}
        </a>
      </p>
    )
  }

  // (D27) Toolbar format ringkas form balasan forum (referensi Mentari,
  // spec terbatas): Tebal, Miring, Daftar bullet, Daftar bernomor, Tautan.
  // Hanya membungkus teks yang dipilih dengan penanda; yang disimpan
  // tetap teks apa adanya. Tanpa contentEditable — textarea biasa + ref
  // (ref-nya di blok hook atas, lihat newPostRef).

  function applyReplyFormat(kind: 'bold' | 'italic' | 'bullet' | 'numbered' | 'link') {
    const ta = replyTextareaRef.current
    const start = ta?.selectionStart ?? replyBody.length
    const end = ta?.selectionEnd ?? replyBody.length
    const selected = replyBody.slice(start, end)
    let next = replyBody
    let cursor: [number, number] | null = null
    if (kind === 'bold' || kind === 'italic') {
      const mark = kind === 'bold' ? '**' : '*'
      const inner = selected || (kind === 'bold' ? 'teks tebal' : 'teks miring')
      next = replyBody.slice(0, start) + mark + inner + mark + replyBody.slice(end)
      cursor = [start + mark.length, start + mark.length + inner.length]
    } else if (kind === 'link') {
      const text = selected || 'teks tautan'
      next = replyBody.slice(0, start) + `[${text}](https://)` + replyBody.slice(end)
      // Sorot bagian https:// supaya mentor/siswa langsung mengetik URL-nya.
      cursor = [start + text.length + 3, start + text.length + 11]
    } else {
      // bullet / numbered: awali tiap baris yang tersentuh seleksi
      // (tanpa seleksi = baris tempat kursor berada).
      const before = replyBody.slice(0, start)
      const lineStart = before.lastIndexOf('\n') + 1
      const nlAfter = replyBody.indexOf('\n', end)
      const lineEnd = nlAfter === -1 ? replyBody.length : nlAfter
      const lines = replyBody.slice(lineStart, lineEnd).split('\n')
      const newLines = lines.map((ln, i) => {
        if (kind === 'bullet') return ln.startsWith('- ') ? ln : `- ${ln}`
        return `${i + 1}. ${ln.replace(/^\d+\.\s*/, '')}`
      })
      next = replyBody.slice(0, lineStart) + newLines.join('\n') + replyBody.slice(lineEnd)
    }
    setReplyBody(next)
    // Klik adalah discrete event: React sudah commit sebelum paint
    // berikutnya, jadi seleksi bisa dikembalikan di frame berikut.
    requestAnimationFrame(() => {
      const el = replyTextareaRef.current
      if (!el) return
      el.focus()
      if (cursor) el.setSelectionRange(cursor[0], cursor[1])
    })
  }

  // (D27) Renderer aman MINIMAL untuk isi balasan forum — mendukung
  // penanda toolbar (tebal, miring, daftar, tautan). TANPA innerHTML:
  // semua teks dirender sebagai node React, jadi tag HTML yang diketik
  // tampil sebagai teks biasa. Teks polos lama tetap satu paragraf
  // (baris baru tampil sebagai ganti baris, sesuai yang diketik).
  function renderInline(text: string): ReactNode {
    const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g)
    return (
      <>
        {parts.map((part, i) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return <strong key={i}>{part.slice(2, -2)}</strong>
          }
          if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
            return <em key={i}>{part.slice(1, -1)}</em>
          }
          const link = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(part)
          if (link) {
            return (
              <a key={i} href={link[2]} target="_blank" rel="noreferrer">
                {link[1]}
              </a>
            )
          }
          return <span key={i}>{part}</span>
        })}
      </>
    )
  }

  function renderPostBody(text: string): ReactNode {
    const lines = text.split('\n')
    const blocks: ReactNode[] = []
    let i = 0
    let key = 0
    const isBullet = (s: string) => s.startsWith('- ')
    const isNumbered = (s: string) => /^\d+\.\s/.test(s)
    while (i < lines.length) {
      if (isBullet(lines[i])) {
        const items: string[] = []
        while (i < lines.length && isBullet(lines[i])) {
          items.push(lines[i].slice(2))
          i++
        }
        blocks.push(
          <ul key={key++}>
            {items.map((t, j) => (
              <li key={j}>{renderInline(t)}</li>
            ))}
          </ul>,
        )
      } else if (isNumbered(lines[i])) {
        const items: string[] = []
        while (i < lines.length && isNumbered(lines[i])) {
          items.push(lines[i].replace(/^\d+\.\s/, ''))
          i++
        }
        blocks.push(
          <ol key={key++}>
            {items.map((t, j) => (
              <li key={j}>{renderInline(t)}</li>
            ))}
          </ol>,
        )
      } else {
        const para: string[] = []
        while (i < lines.length && !isBullet(lines[i]) && !isNumbered(lines[i]) && lines[i].trim() !== '') {
          para.push(lines[i])
          i++
        }
        if (para.length > 0) {
          blocks.push(
            <p key={key++}>
              {para.map((ln, j) => (
                <span key={j}>
                  {j > 0 && <br />}
                  {renderInline(ln)}
                </span>
              ))}
            </p>,
          )
        }
        while (i < lines.length && lines[i].trim() === '') i++
      }
    }
    return blocks.length > 0 ? <>{blocks}</> : <p>{text}</p>
  }

  // (D26) Form balasan — dipakai kartu pembuka thread, tiap balasan, dan
  // kartu pembuka thread topik. parentId null = balasan langsung atas
  // topik (postingan baru top-level).
  const replyFormFor = (parentId: string | null) => (
    <form className="form" onSubmit={(e) => handleReply(e, parentId)} style={{ textAlign: 'left', marginTop: '0.75rem' }}>
      <label>
        Balasan
        <span className="reply-toolbar" role="toolbar" aria-label="Format balasan">
          <button type="button" className="btn btn-ghost btn-small" onClick={() => applyReplyFormat('bold')} title="Tebal">
            <strong>B</strong>
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => applyReplyFormat('italic')} title="Miring">
            <em>I</em>
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => applyReplyFormat('bullet')} title="Daftar bullet">
            • Daftar
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => applyReplyFormat('numbered')} title="Daftar bernomor">
            1. Daftar
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => applyReplyFormat('link')} title="Tautan">
            Tautan
          </button>
        </span>
        <textarea
          ref={replyTextareaRef}
          value={replyBody}
          onChange={(e) => setReplyBody(e.target.value)}
          rows={3}
          required
          placeholder="Tulis balasanmu…"
        />
      </label>
      <label>
        Lampiran (opsional)
        <input
          type="file"
          onChange={(e) => setReplyFile(e.target.files?.[0] ?? null)}
        />
      </label>
      {replyFile && (
        <p className="muted">
          Lampiran: {replyFile.name}{' '}
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setReplyFile(null)}>
            Hapus
          </button>
        </p>
      )}
      <div className="form-actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
        <button
          type="button"
          className="btn btn-ghost btn-small"
          onClick={() => { setReplyTo(null); setReplyFile(null) }}
        >
          Batal
        </button>
        <button type="submit" className="btn btn-primary btn-small" disabled={posting}>
          Kirim Balasan
        </button>
      </div>
    </form>
  )

  // (D26) Satu kartu balasan — dipakai thread biasa (parent = thread yang
  // dibuka) dan thread topik (parent = postingan top-level untuk balasan
  // bersarang; null untuk postingan top-level itu sendiri). Nama penulis
  // HURUF BESAR (CSS .discussion-author, data tidak diubah). Memperbaiki
  // cacat lama: tombol REPLY di bawah balasan sebelumnya tidak menampilkan
  // form apa pun (form hanya dirender untuk replyTo === thread id).
  const replyItem = (r: Discussion, parent: Discussion | null, nested?: ReactNode) => (
    <li
      key={r.id}
      style={{
        background: '#fff',
        border: '1px solid var(--light-grey)',
        borderRadius: 12,
        padding: '0.9rem 1rem',
        textAlign: 'left',
      }}
    >
      <p className="discussion-meta" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem', margin: '0 0 0.5rem', textAlign: 'left' }}>
        <span
          style={{
            display: 'inline-block',
            width: '2rem',
            height: '2rem',
            lineHeight: '2rem',
            textAlign: 'center',
            borderRadius: '50%',
            background: 'var(--light-grey)',
            fontWeight: 700,
            marginRight: '0.5rem',
          }}
        >
          {initialsOf(r.author?.name)}
        </span>
        <span className="discussion-author">{r.author?.name ?? 'Anggota'}</span> ·{' '}
        <span className="chip">{roleBadge(r)}</span> ·{' '}
        {new Date(r.created_at).toLocaleString('id-ID')}
        {parent && parent.accepted_answer_id === r.id ? ' · Jawaban diterima' : ''}
        {r.moderation_status === 'menunggu' ? ' · Menunggu moderasi mentor moderator/admin' : ''}
        {r.moderation_status === 'ditolak' ? ' · Ditolak moderasi' : ''}
      </p>
      {attachmentBlock(attachmentFor(r.id))}
      <div style={{ textAlign: 'left', lineHeight: 1.55 }}>{renderPostBody(r.body)}</div>
      <div className="form-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.6rem' }}>
        {user && !isAdmin && (
          <button type="button" className="btn btn-ghost btn-small" onClick={() => void toggleHelpful(r.id)}>
            Bermanfaat ({helpfulCounts[r.id] ?? 0})
          </button>
        )}
        {canModerate && (
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => void updateDiscussionFlags(r.id, { is_pinned: !(r.is_pinned ?? false) }, r.is_pinned ? 'Balasan dilepas dari sematan.' : 'Balasan disematkan.')}
          >
            {r.is_pinned ? 'Lepas Sematan' : 'Sematkan'}
          </button>
        )}
        {canModerate && (
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => void toggleHideDiscussion(r)}
          >
            {r.moderation_status === 'ditolak' ? 'Tampilkan Kembali' : 'Sembunyikan'}
          </button>
        )}
        {parent && user && parent.user_id === user.id && parent.accepted_answer_id !== r.id && (
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => void updateDiscussionFlags(parent.id, { accepted_answer_id: r.id, is_resolved: true }, 'Balasan ditandai sebagai jawaban yang diterima.')}
          >
            Terima sebagai Jawaban
          </button>
        )}
        {user && !isAdmin && reportingId !== r.id && (
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setReportingId(r.id)}>
            Laporkan
          </button>
        )}
      </div>
      {user && !isAdmin && reportingId === r.id && reportForm(r.id)}
      {user && !isAdmin && replyTo !== r.id && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.6rem' }}>
          <button type="button" className="btn btn-primary btn-small" onClick={() => setReplyTo(r.id)}>
            Reply
          </button>
        </div>
      )}
      {user && !isAdmin && replyTo === r.id && replyFormFor(r.id)}
      {nested}
    </li>
  )

  // (D25) Kotak kunci NETRAL (bukan hijau): template literal utuh agar
  // spasi setelah titik dua tidak hilang seperti kasus D24b, dan kelas
  // notice-box--locked (abu-abu) agar tidak bernuansa hijau.
  const lockBox = (prevStep: string) => (
    <p className="notice-box notice-box--locked">{`Terkunci. Selesaikan dulu: ${prevStep}.`}</p>
  )

  // (D24.1/D24.12) Ikon per langkah (samakan dengan kartu course):
  // "?" untuk kuis, dokumen untuk materi, clipboard untuk tugas,
  // tautan untuk VCON, pesan untuk forum.
  // "?" adalah lencana teks (bukan emoji); link/clipboard adalah SVG
  // inline mengikuti pola icons.tsx — tanpa library ikon.
  const stepIcon = (step: number) => {
    switch (step) {
      case 0: // Pretest
      case 9: // Posttest
        return <span className="step-icon-q" aria-hidden="true">?</span>
      case 6: // Penugasan Terstruktur
        return <Icon name="clipboard" size={22} />
      case 7: // LINK VCON
        return <Icon name="link" size={22} />
      case 8: // Forum Diskusi
        return <Icon name="message" size={22} />
      default: // 1–5 materi: ikon dokumen
        return <Icon name="fileText" size={22} />
    }
  }

  // (D24.1) Kartu aktivitas gaya Mentari: border; bila langkah selesai,
  // border hijau + lingkaran centang hijau MENEMPEL di sudut kiri atas
  // garis border (absolute, overlap — bukan di dalam kartu); ikon +
  // judul di kepala; isi; tombol aksi kanan bawah bila relevan.
  // `step` = indeks 0-based langkah (untuk id anchor drawer D24.13).
  // (D24b) Langkah yang TERKUNCI tidak pernah tampil selesai, walau
  // derivasi `done`-nya true (materi tanpa resource → selesai via
  // lesson_progress; VCON tanpa kelas live → otomatis terpenuhi).
  // Gaya terkunci yang menang: `shownDone = done && !locked`.
  const activityCard = (
    step: number,
    title: string,
    done: boolean,
    locked: boolean,
    children: ReactNode,
    action?: ReactNode,
  ) => {
    const shownDone = done && !locked
    const isOpen = openStep === step
    const statusText = locked ? 'Terkunci' : shownDone ? 'Selesai' : 'Belum selesai'
    return (
    <section className={`activity-card${shownDone ? ' activity-done' : ''}${isOpen ? ' activity-open' : ''}`} aria-label={title} id={`step-${step}`}>
      {shownDone && (
        <span className="activity-check" aria-label="Selesai">✓</span>
      )}
      <button
        type="button"
        className="activity-card-head activity-toggle"
        aria-expanded={isOpen}
        aria-controls={`step-body-${step}`}
        onClick={() => {
          setOpenStep(isOpen ? null : step)
          // Membuka kartu langkah 2-6 (tidak terkunci) = aktivitas
          // langkah itu sendiri: tandai langkah tersebut saja.
          if (!isOpen && !locked && step >= 1 && step <= 5 && user && lesson &&
              profile?.role !== 'admin' && profile?.role !== 'founder' &&
              mentorId !== user.id) {
            const key = ['materi', 'video', 'presentasi', 'referensi', 'pendukung'][step - 1]
            if (!stepDoneKeys.has(key)) {
              setStepDoneKeys((prev) => new Set(prev).add(key))
              // .then() wajib: builder PostgREST malas, tanpa then RPC tidak terkirim.
              void supabase.rpc('mark_lesson_step_done', { p_lesson: lesson.id, p_step: key }).then(() => {})
            }
          }
        }}
      >
        <span className="activity-icon">{stepIcon(step)}</span>
        <span className="activity-title">
          <span className="activity-title-text">{title}</span>
          <span className="activity-status">{statusText}</span>
        </span>
        <span className="activity-chevron" aria-hidden="true">{isOpen ? '▾' : '▸'}</span>
      </button>
      {isOpen && (
        <div id={`step-body-${step}`} className="activity-body">
          {children}
          {action && <div className="activity-action">{action}</div>}
        </div>
      )}
    </section>
    )
  }

  // (D24.1/D24.12) Baris kuis di kartu aktivitas: judul + "Kerjakan
  // Dengan Cepat dan Tepat" + tombol QUIZ › (hijau) langsung ke halaman
  // kuis. Satu baris per kuis (lesson 2 punya 2 pretest — masing-masing
  // dapat tombolnya sendiri).
  const quizCardItems = (list: Quiz[]) => (
    <ul className="list">
      {list.map((q) => {
        const best = bestAttemptScore(q.id)
        return (
          <li key={q.id}>
            <p style={{ margin: '0 0 0.25rem' }}>
              <Link to={`/kuis/${q.id}`}><strong>{quizDisplayTitle(q)}</strong></Link>
              {' '} (lulus {q.passing_score}
              {best !== null ? ` · terbaik ${best}` : ''})
            </p>
            <div className="activity-action" style={{ marginTop: 0 }}>
              <Link to={`/kuis/${q.id}`} className="btn btn-primary btn-small">
                QUIZ ›
              </Link>
            </div>
          </li>
        )
      })}
    </ul>
  )

  // (D24.14) Simpan tanggal penutupan forum via RPC
  // set_lesson_forum_closes_at (migrasi 087): hanya closes_at yang
  // berubah. Draft kosong = hapus tenggat (null). `explicitDraft`
  // dipakai tombol Hapus (state draft belum tentu sudah ter-update).
  async function handleSaveClosesAt(explicitDraft?: string) {
    if (!lesson || !canEditClosesAt) return
    setSavingClosesAt(true)
    try {
      const raw = explicitDraft !== undefined ? explicitDraft : closesAtDraft
      const value = raw.trim() === '' ? null : new Date(raw).toISOString()
      const { error } = await supabase.rpc('set_lesson_forum_closes_at', {
        p_lesson_id: lesson.id,
        p_closes_at: value,
      })
      if (error) throw error
      setLesson({ ...lesson, closes_at: value })
      if (value) setClosesAtDraft(toLocalInputValue(value))
      setNotice(
        value
          ? `Tanggal penutupan forum disimpan: ${formatClosesAt(value)}.`
          : 'Tanggal penutupan forum dihapus.',
      )
    } catch (err) {
      setNotice(
        err instanceof Error
          ? friendlyError(err, 'Gagal menyimpan tanggal penutupan.', { context: true })
          : 'Gagal menyimpan tanggal penutupan forum. Periksa koneksi lalu coba lagi.',
      )
    } finally {
      setSavingClosesAt(false)
    }
  }

  // Thread yang sedang dibuka di tampilan thread forum (null = daftar topik).
  const selectedThread = selectedThreadId
    ? topLevel.find((d) => d.id === selectedThreadId) ?? null
    : null

  const initialsOf = (name: string | null | undefined) => {
    const parts = (name ?? 'Anggota').trim().split(/\s+/)
    const ini = parts.slice(0, 2).map((w) => w[0] ?? '').join('').toUpperCase()
    return ini || 'A'
  }

  const bestAttemptScore = (quizId: string): number | null => {
    let best: number | null = null
    for (const a of quizAttempts) {
      if (a.quiz_id !== quizId || a.score === null) continue
      best = best === null ? a.score : Math.max(best, a.score)
    }
    return best
  }

  // (D23) Judul kuis TAMPIL (display, bukan di DB): "Pretest - Pertemuan N"
  // / "Posttest - Pertemuan N" untuk kind pretest/posttest; kind 'quiz'
  // biasa memakai judul tersimpan. CATATAN: kuis lama di lesson 2
  // ("Dasar Sinematografi", kind pretest) tampil dengan judul yang sama
  // persis seperti pretest seed ("Pretest - Pertemuan 2") — konsekuensi
  // data lama, judul di DB TIDAK diubah.
  const quizDisplayTitle = (q: Quiz) => {
    const kind = q.kind ?? 'quiz'
    if ((kind === 'pretest' || kind === 'posttest') && meetingNumber !== null) {
      return `${kind === 'pretest' ? 'Pretest' : 'Posttest'} - Pertemuan ${meetingNumber}`
    }
    return q.title
  }

  const quizItems = (list: Quiz[]) => (
    <ul>
      {list.map((q) => {
        const best = bestAttemptScore(q.id)
        return (
          <li key={q.id}>
            <Link to={`/kuis/${q.id}`}>{quizDisplayTitle(q)}</Link> (nilai lulus: {q.passing_score}
            {best !== null ? ` · nilai terbaikmu: ${best}` : ''})
          </li>
        )
      })}
    </ul>
  )

  async function handleComplete() {
    if (!user || !lesson) return
    // Admin hanya memantau (migrasi 022): RLS juga menolak, ini pesan jelasnya.
    if (isAdmin) {
      setNotice('Kamu masuk sebagai Founder/Admin (mode lihat saja). Pelajaran tidak ditandai selesai.')
      return
    }
    const l = lesson
    setSaving(true)
    try {
      await markLessonCompleted(user.id, l.id)
      setStatus('completed')
      setNotice('Pelajaran ditandai selesai.')
      // B23: label tombol menjanjikan lanjut — navigasi ke lesson
      // berikutnya setelah menandai selesai (bila ada).
      if (next) navigate(`/lesson/${next.id}`)
    } catch {
      setNotice('Gagal menandai pelajaran selesai. Periksa koneksi lalu coba lagi.')
    } finally {
      setSaving(false)
    }
  }

  // (D26) "Buka" pada baris prompt tabel Topik: membuka thread topik —
  // kartu pembuka = prompt "Topik diskusi" (penulis = mentor pengampu),
  // lalu postingan top-level sebagai balasannya (gaya Mentari).
  function openPromptTopic() {
    setSelectedThreadId(null)
    setPromptThreadOpen(true)
  }

  async function handleRefreshDiscussions() {
    if (!lesson) return
    try {
      const threads = await fetchDiscussions(lesson.id)
      setDiscussions(threads)
      try {
        setAttachments(await fetchDiscussionAttachments(threads.map((d) => d.id)))
      } catch {
        setAttachments([])
      }
      setNotice('Diskusi dimuat ulang.')
    } catch {
      setNotice('Gagal memuat ulang diskusi. Periksa koneksi lalu coba lagi.')
    }
  }

  async function toggleHelpful(discussionId: string) {
    if (!user) return
    try {
      if (helpfulMine.has(discussionId)) {
        const { error } = await supabase
          .from('discussion_reactions')
          .delete()
          .eq('discussion_id', discussionId)
          .eq('user_id', user.id)
          .eq('kind', 'helpful')
        if (error) throw error
        setHelpfulMine((m) => { const n = new Set(m); n.delete(discussionId); return n })
        setHelpfulCounts((c) => ({ ...c, [discussionId]: Math.max(0, (c[discussionId] ?? 1) - 1) }))
      } else {
        const { error } = await supabase
          .from('discussion_reactions')
          .insert({ discussion_id: discussionId, user_id: user.id, kind: 'helpful' })
        if (error) throw error
        setHelpfulMine((m) => new Set(m).add(discussionId))
        setHelpfulCounts((c) => ({ ...c, [discussionId]: (c[discussionId] ?? 0) + 1 }))
      }
    } catch (err) {
      setNotice(isMissingTableError(err)
        ? 'Reaksi bermanfaat belum aktif. Coba lagi nanti — bila terus muncul, hubungi admin lewat Pusat Bantuan.'
        : 'Gagal menyimpan reaksi. Periksa koneksi lalu coba lagi.')
    }
  }

  async function updateDiscussionFlags(discussionId: string, patch: Record<string, unknown>, okMsg: string) {
    try {
      // Migrasi 213: .select('id') wajib — update yang ditolak RLS
      // mengembalikan 0 baris tanpa error (sukses palsu pin mentor).
      const { data: rows, error } = await supabase
        .from('discussions').update(patch).eq('id', discussionId).select('id')
      if (error) throw error
      if (!rows || rows.length === 0) {
        setNotice('Tidak berubah. Hanya mentor pengampu kursus ini, moderator SMP, atau admin yang bisa memoderasi diskusi ini.')
        return
      }
      setDiscussions((ds) => ds.map((d) => (d.id === discussionId ? { ...d, ...patch } as Discussion : d)))
      setNotice(okMsg)
    } catch (err) {
      setNotice(isMissingTableError(err)
        ? 'Fitur ini belum aktif. Coba lagi nanti — bila terus muncul, hubungi admin lewat Pusat Bantuan.'
        : 'Gagal memperbarui diskusi. Periksa koneksi lalu coba lagi.')
    }
  }

  // Sembunyikan / tampilkan kembali diskusi (213): rem moderasi setelah
  // tampil. Server RPC yang memutuskan hak pengampu/admin/moderator SMP.
  async function toggleHideDiscussion(d: Discussion) {
    const hidden = d.moderation_status === 'ditolak'
    try {
      await moderateDiscussion(
        d.id,
        hidden ? 'tampilkan' : 'sembunyikan',
        hidden ? null : 'Disembunyikan dari forum pelajaran',
      )
      setDiscussions((ds) => ds.map((x) => (
        x.id === d.id
          ? { ...x, moderation_status: hidden ? 'disetujui' : 'ditolak' } as Discussion
          : x
      )))
      setNotice(hidden ? 'Diskusi ditampilkan kembali.' : 'Diskusi disembunyikan dari siswa lain.')
    } catch (err) {
      setNotice(
        err instanceof Error && err.message
          ? err.message
          : 'Gagal mengubah status diskusi. Coba lagi.',
      )
    }
  }

  async function handleReport(e: FormEvent, discussionId: string) {
    e.preventDefault()
    if (!user || !reportReason.trim()) return
    try {
      const { error } = await supabase.from('discussion_reports').insert({
        discussion_id: discussionId,
        reporter_id: user.id,
        reason: reportReason.trim(),
        status: 'open',
      })
      if (error) throw error
      setNotice('Laporan terkirim. Admin akan meninjaunya.')
      setReportingId(null)
      setReportReason('')
    } catch (err) {
      setNotice(isMissingTableError(err)
        ? 'Pelaporan belum aktif. Coba lagi nanti — bila terus muncul, hubungi admin lewat Pusat Bantuan.'
        : 'Gagal mengirim laporan. Periksa koneksi lalu coba lagi.')
    }
  }

  async function handlePost(e: FormEvent) {
    e.preventDefault()
    if (!user || !lesson || !newPost.trim()) return
    const l = lesson
    const file = newPostFile
    setPosting(true)
    try {
      const row = await postDiscussion(l.id, user.id, newPost.trim(), null)
      row.author = { name: profile?.name ?? null, photo_url: profile?.photo_url ?? null, role: profile?.role ?? null }
      setDiscussions((d) => [...d, row])
      if (row.moderation_status === 'menunggu') {
        setNotice('Diskusimu masuk antrean moderasi mentor moderator/admin dan tampil setelah disetujui.')
      }
      setNewPost('')
      setNewPostFile(null)
      if (file) {
        try {
          const att = await uploadDiscussionAttachment(file, l.id, user.id, row.id)
          setAttachments((as) => [...as, att])
        } catch (err) {
          setNotice(
            err instanceof DiscussionAttachmentError
              ? friendlyError(err, 'Diskusi terkirim, tetapi lampiran gagal diunggah.', { context: true })
              : 'Diskusi terkirim, tetapi lampiran gagal diunggah.',
          )
        }
      }
      // Beri tahu mentor course (best-effort; gagal kirim tidak
      // membatalkan kiriman dan tidak memblokir UI).
      if (courseId) {
        const body = newPost.trim().slice(0, 120)
        void fetchCourse(courseId)
          .then((course) => {
            const mentorId = course?.mentor_id
            if (!mentorId || mentorId === user.id) return
            void sendNotification(
              mentorId,
              'discussion',
              `Diskusi baru di "${l.title}"`,
              body,
              { lesson_id: l.id, discussion_id: row.id },
            ).catch(() => undefined)
          })
          .catch(() => undefined)
      }
    } catch {
      setNotice('Gagal mengirim diskusi. Periksa koneksi lalu coba lagi.')
    } finally {
      setPosting(false)
    }
  }

  // (D26) parentId null = balasan langsung atas topik (postingan baru
  // top-level) — dipakai form REPLY pada kartu pembuka thread topik.
  async function handleReply(e: FormEvent, parentId: string | null) {
    e.preventDefault()
    if (!user || !lesson || !replyBody.trim()) return
    const l = lesson
    const file = replyFile
    setPosting(true)
    try {
      const row = await postDiscussion(l.id, user.id, replyBody.trim(), parentId)
      row.author = { name: profile?.name ?? null, photo_url: profile?.photo_url ?? null, role: profile?.role ?? null }
      setDiscussions((d) => [...d, row])
      if (row.moderation_status === 'menunggu') {
        setNotice('Balasanmu masuk antrean moderasi mentor moderator/admin dan tampil setelah disetujui.')
      }
      setReplyBody('')
      setReplyTo(null)
      setReplyFile(null)
      if (file) {
        try {
          const att = await uploadDiscussionAttachment(file, l.id, user.id, row.id)
          setAttachments((as) => [...as, att])
        } catch (err) {
          setNotice(
            err instanceof DiscussionAttachmentError
              ? friendlyError(err, 'Balasan terkirim, tetapi lampiran gagal diunggah.', { context: true })
              : 'Balasan terkirim, tetapi lampiran gagal diunggah.',
          )
        }
      }
      // Beri tahu penulis thread induk dan mentor course (best-effort;
      // gagal kirim tidak membatalkan balasan dan tidak memblokir UI).
      // Penerima dideduplikasi dan pengirim sendiri tidak pernah diberi tahu.
      if (courseId) {
        const parent = discussions.find((d) => d.id === parentId)
        const body = replyBody.trim().slice(0, 120)
        void fetchCourse(courseId)
          .then((course) => {
            const recipients = new Set<string>()
            if (parent && parent.user_id !== user.id) recipients.add(parent.user_id)
            const mentorId = course?.mentor_id
            if (mentorId && mentorId !== user.id && mentorId !== parent?.user_id) {
              recipients.add(mentorId)
            }
            for (const recipientId of recipients) {
              void sendNotification(
                recipientId,
                'discussion',
                `Balasan baru di "${l.title}"`,
                body,
                { lesson_id: l.id, discussion_id: row.id },
              ).catch(() => undefined)
            }
          })
          .catch(() => undefined)
      }
    } catch {
      setNotice('Gagal mengirim balasan. Periksa koneksi lalu coba lagi.')
    } finally {
      setPosting(false)
    }
  }

  const reportForm = (discussionId: string) => (
    <form className="form form-inline" onSubmit={(e) => handleReport(e, discussionId)}>
      <label>
        Alasan laporan
        <input value={reportReason} onChange={(e) => setReportReason(e.target.value)} required placeholder="Mis. spam, tidak sopan, di luar topik…" />
      </label>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary btn-small">Kirim Laporan</button>
        <button type="button" className="btn btn-ghost btn-small" onClick={() => setReportingId(null)}>Batal</button>
      </div>
    </form>
  )

  return (
    <div className="page">
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
        {courseId && (
          <Link to={`/course/${courseId}`} className="back-link">
            ← {courseTitle || 'Kursus'}
          </Link>
        )}
        {/* (D24.13) Tombol pembuka drawer Course Index. */}
        <button type="button" className="btn btn-ghost btn-small" onClick={() => setIndexOpen(true)}>
          ☰ Indeks Kursus
        </button>
      </div>
      {/* (D27c) Nomor "Materi" disamakan dengan nomor Pertemuan yang
          dipakai seluruh halaman ini (Pretest/Forum). Sebelumnya
          memakai order_index mentah (Orientasi = 0 -> "Materi 0", dan
          selalu selisih 1 dari Pertemuan). */}
      <div className="course-summary-chips" aria-label="Ringkasan pertemuan">
        <span>Pertemuan {meetingNumber ?? lesson.order_index}</span>
        <span>
          {!user
            ? 'Masuk untuk melacak progres'
            : status === 'completed'
              ? 'Selesai ✓'
              : status === 'in_progress'
                ? 'Sedang dipelajari'
                : 'Belum dimulai'}
        </span>
        {user && <span>{attendanceDone ? 'Hadir ✓' : 'Belum hadir'}</span>}
      </div>
      <h1>{lesson.title}</h1>

      {showPretest && activityCard(
        0,
        `${stepNo('pretest')}. Pretest`,
        pretestDone,
        false,
        <>
          {quizError ? (
            <p className="error-box">{quizError}</p>
          ) : (
            quizCardItems(pretests)
          )}
        </>,
      )}

      {/* Langkah 2-6: Materi Inti SINEVERSE (buatan sendiri: teks
          lesson.content + poin kunci/contoh/latihan + diagram course),
          lalu pendukung berlabel jujur: Video Pendukung (kanal luar),
          Presentasi, Referensi Bacaan (buku/artikel pihak lain),
          Pendukung Lainnya. Bila terkunci, tiap kartu kotak kunci. */}
      {activityCard(
        1,
        `${stepNo('materi')}. Materi Inti SINEVERSE`,
        materiDone,
        lockedMateri,
        lockedMateri ? (
          lockBox(firstUnfinished)
        ) : (
          <>
            {MATERI_DIAGRAM[courseTitle] ? (
              <img
                src={`${import.meta.env.BASE_URL}${MATERI_DIAGRAM[courseTitle]}`}
                alt={`Diagram ${courseTitle}`}
                className="materi-diagram"
              />
            ) : null}
            {lesson.content ? <MateriText text={lesson.content} /> : null}
            {intiResources.map((r) =>
              r.body ? <MateriText key={r.id} text={r.body} /> : null,
            )}
            {!lesson.content && intiResources.length === 0 ? (
              <p className="no-content">Materi inti pertemuan ini sedang disiapkan.</p>
            ) : null}
            {resourcesError && <p className="muted">{resourcesError}</p>}
          </>
        ),
      )}
      {activityCard(
        2,
        `${stepNo('video')}. ${videoStepLabel}`,
        videoDone,
        lockedMateri,
        lockedMateri ? (
          lockBox(firstUnfinished)
        ) : (
          <>
            {videoAjarResources.length > 0 ? (
              <>
                <p className="muted">Tonton 80% untuk ceklis.</p>
                {videoAjarResources.map((r) =>
                  r.url ? (
                    <VideoAjarPlayer
                      key={r.id}
                      resourceId={r.id}
                      src={r.url}
                      title={resourceLabel(r)}
                      onCompleted={() => setVideoWatchDone(true)}
                      durationHint={
                        r.body && /^[0-9]+$/.test(r.body.trim())
                          ? Number(r.body.trim())
                          : null
                      }
                    />
                  ) : (
                    <div key={r.id} style={{ marginBottom: 16 }}>
                      <p style={{ margin: '0 0 8px' }}><strong>{resourceLabel(r)}</strong></p>
                      <p className="muted">Video sedang disiapkan.</p>
                    </div>
                  ),
                )}
              </>
            ) : null}
            {videoAjarResources.length === 0 && !lesson.video_url && videoPendukungResources.length === 0 ? (
              <p className="no-content">Belum ada video.</p>
            ) : null}
            {lesson.video_url || videoPendukungResources.length > 0 ? (
              <>
                <p className="muted">Video dari kanal luar.</p>
                {lesson.video_url ? (
                  embed && embed.kind !== 'link' && embed.embedUrl ? (
                    <div className="lesson-video">
                      <iframe
                        src={embed.embedUrl}
                        title={`Video: ${lesson.title}`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  ) : (
                    <p>
                      <a href={lesson.video_url} target="_blank" rel="noreferrer" className="btn-mint">
                        Buka Video (tautan eksternal)
                      </a>
                    </p>
                  )
                ) : null}
                {videoPendukungResources.length > 0 && (
                  <ul className="list">
                    {videoPendukungResources.map((r, i) => (
                      <li key={r.id}>
                        {r.url ? (
                          <a href={r.url} target="_blank" rel="noreferrer">{resourceLabel(r, i)} (Video)</a>
                        ) : (
                          <span>{resourceLabel(r, i)} (Video)</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : null}
          </>
        ),
      )}
      {activityCard(
        3,
        `${stepNo('presentasi')}. Presentasi`,
        presentasiDone,
        lockedMateri,
        lockedMateri ? (
          lockBox(firstUnfinished)
        ) : pptResources.length === 0 ? (
          <p className="no-content">Belum ada presentasi.</p>
        ) : (
          <>
            {pptResources.map((r, i) =>
              r.url ? (
                <PresentasiItem key={r.id} title={resourceLabel(r, i)} url={r.url} />
              ) : (
                <p key={r.id}>{resourceLabel(r, i)} (PDF)</p>
              ),
            )}
          </>
        ),
      )}
      {showReferensi && activityCard(
        4,
        `${stepNo('referensi')}. Referensi Bacaan`,
        referensiDone,
        lockedMateri,
        lockedMateri ? (
          lockBox(firstUnfinished)
        ) : (
          <>
            {modulResources.map((r) =>
              r.url ? (
                <PresentasiItem
                  key={r.id}
                  title={r.title}
                  url={r.url}
                  downloadLabel="Download Modul"
                />
              ) : (
                <p key={r.id}>{r.title}</p>
              ),
            )}
            {bacaanLainResources.length > 0 && (
              <ul className="list">
                {bacaanLainResources.map((r, i) => (
                  <li key={r.id}>
                    {r.url ? (
                      <a href={r.url} target="_blank" rel="noreferrer">{resourceLabel(r, i)}</a>
                    ) : (
                      <span>{resourceLabel(r, i)}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>
        ),
      )}
      {showPendukung && activityCard(
        5,
        `${stepNo('pendukung')}. Pendukung Lainnya`,
        pendukungDone,
        lockedMateri,
        lockedMateri ? (
          lockBox(firstUnfinished)
        ) : (
          <>
            {kendaliResources.map((r) => (
              <RuangKendaliItem
                key={r.id}
                resource={r}
                lessonId={lesson?.id ?? ''}
                userId={user?.id ?? null}
                role={profile?.role ?? null}
                onKePenugasan={() => {
                  setOpenStep(6)
                  requestAnimationFrame(() => document.getElementById('step-6')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
                }}
              />
            ))}
            {pendukungLainResources.length > 0 && (
              <ul className="list">
                {pendukungLainResources.map((r, i) => (
                  <li key={r.id}>
                    {r.url ? (
                      <a href={r.url} target="_blank" rel="noreferrer">{resourceLabel(r, i)}</a>
                    ) : (
                      <span>{resourceLabel(r, i)}</span>
                    )}
                    {r.kind === 'image' && r.url ? (
                      <div>
                        <img src={r.url} alt={resourceLabel(r, i)} style={{ maxWidth: '100%' }} />
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </>
        ),
      )}

      {showTugas && activityCard(
        6,
        `${stepNo('tugas')}. Penugasan Terstruktur`,
        tugasDone,
        lockedTugas,
        <>
          {lockedTugas ? (
            lockBox(firstUnfinished)
          ) : assignError ? (
            <p className="error-box">{assignError}</p>
          ) : (
            <div className="tugas-step-list">
              {assignments.map((a) => {
                const sub = myLatestSubs[a.id] ?? null
                const files = sub ? (mySubFiles[sub.id] ?? []) : []
                const isImg = (name: string) =>
                  /\.(jpe?g|png|webp|gif|heic|heif|svg)$/i.test(name)
                const images = files.filter((f) => isImg(f.file_name) && mySubFileUrls[f.file_path])
                const others = files.filter((f) => !(isImg(f.file_name) && mySubFileUrls[f.file_path]))
                const graded = sub !== null && sub.score !== null
                const hasil = !sub
                  ? null
                  : !graded
                    ? '⏳ Menunggu dinilai mentor'
                    : smpLesson
                      ? `⭐ ${smpRubricLevelLabel(sub.score) ?? 'Sudah dinilai'}`
                      : `Nilai ${sub.score}/${a.max_score}`
                return (
                  <div key={a.id} className="tugas-step-card">
                    <Link to={`/tugas/${a.id}`}><strong>{a.title}</strong></Link>
                    {a.description && (
                      <p className="tugas-step-desc">{excerpt(a.description, 140)}</p>
                    )}
                    <div className="tugas-pills tugas-step-pills">
                      <span className={`tugas-pill ${sub ? 'is-done' : ''}`}>
                        {sub ? '✓ Terkumpul' : 'Belum dikumpulkan'}
                      </span>
                      {hasil && (
                        <span className={`tugas-pill ${graded ? 'is-result' : 'is-waiting'}`}>
                          {hasil}
                        </span>
                      )}
                      {!smpLesson && <span className="tugas-pill">Nilai maks. {a.max_score}</span>}
                    </div>
                    {sub && (
                      <p className="tugas-step-meta">
                        Terkumpul {fmtDateOnly(sub.submitted_at)}
                        {graded && sub.graded_at ? ` · Dinilai ${fmtDateOnly(sub.graded_at)}` : ''}
                      </p>
                    )}
                    {sub?.feedback && (
                      <div className="tugas-mentor-note">
                        <strong>Catatan mentor</strong>
                        <p>{sub.feedback}</p>
                      </div>
                    )}
                    {images.length > 0 && (
                      <div className="tugas-thumbs">
                        {images.map((f) => (
                          <a key={f.id} href={mySubFileUrls[f.file_path]} target="_blank"
                            rel="noreferrer" className="tugas-thumb" title={f.file_name}>
                            <img src={mySubFileUrls[f.file_path]} alt={f.file_name} loading="lazy" />
                          </a>
                        ))}
                      </div>
                    )}
                    {others.length > 0 && (
                      <ul className="tugas-files">
                        {others.map((f) => (
                          <li key={f.id}>
                            {mySubFileUrls[f.file_path]
                              ? <a href={mySubFileUrls[f.file_path]} target="_blank" rel="noreferrer">📎 {f.file_name}</a>
                              : <>📎 {f.file_name}</>}
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="tugas-step-action">
                      <Link to={`/tugas/${a.id}`} className="btn btn-secondary">
                        {sub ? 'Buka Tugas / Kirim Ulang' : 'Kerjakan Tugas'}
                      </Link>
                    </p>
                  </div>
                )
              })}
            </div>
          )}
        </>,
      )}

      {showVcon && activityCard(
        7,
        `${stepNo('vcon')}. Tautan Kelas Daring`,
        vconDone,
        lockedVcon,
        <>
          {lockedVcon ? (
            lockBox(firstUnfinished)
          ) : liveClassesError ? (
            <p className="error-box">{liveClassesError}</p>
          ) : (
            <>
              <ul className="list">
                {upcomingLive.map((lc) => {
                  const url = lc.meet_url ?? ''
                  const joinLabel = url.includes('zoom.us')
                    ? 'Gabung Zoom'
                    : url.includes('meet.google.com')
                      ? 'Gabung Google Meet'
                      : 'Gabung Kelas Daring'
                  return (
                    <li key={lc.id}>
                      <p style={{ margin: '0 0 0.25rem' }}>
                        <strong>{lc.title}</strong>
                        {lc.scheduled_at ? ` — ${new Date(lc.scheduled_at).toLocaleString('id-ID')}` : ''}
                      </p>
                      {url ? (
                        <p style={{ margin: 0 }}>
                          
                          <a
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() => acknowledgeVcon(lc.id)}
                          >
                            <Icon name="link" size={16} /> {joinLabel}
                          </a>
                        </p>
                      ) : (
                        <p className="muted" style={{ margin: 0 }}>Tautan kelas daring belum tersedia.</p>
                      )}
                      {vconAckedClassIds.has(lc.id) ? (
                        <p className="muted" style={{ margin: '0.25rem 0 0' }}>
                          Tercatat ✓
                        </p>
                      ) : (
                        <p style={{ margin: '0.25rem 0 0' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-small"
                            onClick={() => acknowledgeVcon(lc.id)}
                          >
                            Catat Jadwal
                          </button>
                        </p>
                      )}
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </>,
      )}

      {activityCard(
        8,
        meetingNumber !== null ? `${stepNo('forum')}. Forum Diskusi - Pertemuan ${meetingNumber}` : `${stepNo('forum')}. Forum Diskusi`,
        diskusiDone,
        lockedDiskusi,
        <>
          {lockedDiskusi ? (
            lockBox(firstUnfinished)
          ) : (
            <>
            <p className="muted">
              Tulis 2 tanggapan. Kerjakan berurutan agar presensi tercatat.
              {lesson.closes_at ? ` Ditutup ${formatClosesAt(lesson.closes_at)}.` : ''}
            </p>
            {/* (D24.14) Kontrol tanggal penutupan forum — HANYA mentor
                pengampu course + admin. Siswa tidak melihat kontrol ini. */}
            {canEditClosesAt && (
              <div style={{ border: '1px solid var(--light-grey)', borderRadius: 8, padding: '0.75rem', marginBottom: '0.75rem' }}>
                <p style={{ margin: '0 0 0.5rem' }}>
                  <strong>Tanggal penutupan forum</strong>{' '}
                  <span className="muted">(mentor/admin)</span>
                </p>
                <p className="muted" style={{ margin: '0 0 0.5rem' }}>
                  {lesson.closes_at
                    ? `Saat ini: ${formatClosesAt(lesson.closes_at)}.`
                    : 'Belum ada tanggal penutupan — instruksi ke-4 tidak tampil ke siswa.'}
                </p>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  <input
                    type="datetime-local"
                    value={closesAtDraft}
                    onChange={(e) => setClosesAtDraft(e.target.value)}
                    aria-label="Tanggal dan jam penutupan forum"
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-small"
                    onClick={() => void handleSaveClosesAt()}
                    disabled={savingClosesAt}
                  >
                    {savingClosesAt ? 'Menyimpan…' : 'Simpan Tanggal'}
                  </button>
                  {lesson.closes_at && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-small"
                      onClick={() => void handleSaveClosesAt('')}
                      disabled={savingClosesAt}
                    >
                      Hapus
                    </button>
                  )}
                </div>
              </div>
            )}
            <p className="muted">Tanggapanmu: {myDiscussionCount}/2</p>
            {notice && <p className="notice-box">{notice}</p>}
            {discussionError ? (
              <p className="error-box">{discussionError}</p>
            ) : selectedThread ? (
              <>
                {/* (D24.7) Bar atas thread: tombol kembali + judul
                    terpotong + tombol refresh (ghost/hijau SINEVERSE,
                    bukan biru). Sebelumnya hanya ada dua tombol tanpa
                    judul thread. */}
                <div className="thread-topbar">
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => setSelectedThreadId(null)} aria-label="Kembali ke daftar topik">
                    ←
                  </button>
                  <span className="thread-topbar-title">{excerpt(selectedThread.body, 60)}</span>
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => void handleRefreshDiscussions()} aria-label="Muat ulang diskusi" title="Muat ulang">
                    ⟳
                  </button>
                </div>
                <div className="discussion-item" style={{ textAlign: 'left' }}>
                  <p style={{ margin: '0 0 0.35rem', textAlign: 'left' }}><strong>{excerpt(selectedThread.body, 120)}</strong></p>
                  <p className="discussion-meta" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem', margin: '0 0 0.5rem', textAlign: 'left' }}>
                    <span className="discussion-author">{selectedThread.author?.name ?? 'Anggota'}</span> ·{' '}
                    <span className="chip">{roleBadge(selectedThread)}</span> ·{' '}
                    {new Date(selectedThread.created_at).toLocaleString('id-ID')}
                    {selectedThread.is_pinned ? ' · Disematkan' : ''}
                    {selectedThread.is_resolved ? ' · Selesai' : ''}
                    {selectedThread.moderation_status === 'ditolak' ? ' · Disembunyikan mentor/admin' : ''}
                  </p>
                  {attachmentBlock(attachmentFor(selectedThread.id))}
                  <div style={{ textAlign: 'left', lineHeight: 1.55 }}>{renderPostBody(selectedThread.body)}</div>
                  <div className="form-actions" style={{ marginBottom: '0.5rem' }}>
                    {user && !isAdmin && (
                      <button type="button" className="btn btn-ghost btn-small" onClick={() => void toggleHelpful(selectedThread.id)}>
                        Bermanfaat ({helpfulCounts[selectedThread.id] ?? 0})
                      </button>
                    )}
                    {canModerate && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-small"
                        onClick={() => void updateDiscussionFlags(selectedThread.id, { is_pinned: !(selectedThread.is_pinned ?? false) }, selectedThread.is_pinned ? 'Diskusi dilepas dari sematan.' : 'Diskusi disematkan.')}
                      >
                        {selectedThread.is_pinned ? 'Lepas Sematan' : 'Sematkan'}
                      </button>
                    )}
                    {canModerate && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-small"
                        onClick={() => void toggleHideDiscussion(selectedThread)}
                      >
                        {selectedThread.moderation_status === 'ditolak' ? 'Tampilkan Kembali' : 'Sembunyikan'}
                      </button>
                    )}
                    {user && selectedThread.user_id === user.id && !selectedThread.is_resolved && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-small"
                        onClick={() => void updateDiscussionFlags(selectedThread.id, { is_resolved: true }, 'Diskusi ditandai selesai.')}
                      >
                        Tandai Selesai
                      </button>
                    )}
                    {user && !isAdmin && reportingId !== selectedThread.id && (
                      <button type="button" className="btn btn-ghost btn-small" onClick={() => setReportingId(selectedThread.id)}>
                        Laporkan
                      </button>
                    )}
                  </div>
                  {user && !isAdmin && reportingId === selectedThread.id && reportForm(selectedThread.id)}
                  {user && !isAdmin && replyTo !== selectedThread.id && (
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.6rem' }}>
                      <button type="button" className="btn btn-primary btn-small" onClick={() => setReplyTo(selectedThread.id)}>
                        Reply
                      </button>
                    </div>
                  )}
                  {user && !isAdmin && replyTo === selectedThread.id && replyFormFor(selectedThread.id)}
                </div>
                <ul className="discussion-replies">
                  {replies(selectedThread.id).map((r) => replyItem(r, selectedThread))}
                </ul>
              </>
            ) : promptThreadOpen && discussionPrompt?.body ? (
              <>
                {/* (D26) Thread topik gaya Mentari (referensi 11): kartu
                    pembuka = prompt "Topik diskusi" (penulis = mentor
                    pengampu, tanggal, isi lengkap), lalu postingan
                    top-level sebagai balasan + balasan bersarangnya. */}
                <div className="thread-topbar">
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => setPromptThreadOpen(false)} aria-label="Kembali ke daftar topik">
                    ←
                  </button>
                  <span className="thread-topbar-title">Topik diskusi</span>
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => void handleRefreshDiscussions()} aria-label="Muat ulang diskusi" title="Muat ulang">
                    ⟳
                  </button>
                </div>
                <div className="discussion-item" style={{ textAlign: 'left' }}>
                  <p style={{ margin: '0 0 0.35rem', textAlign: 'left' }}><strong className="topic-prompt">Topik diskusi</strong></p>
                  <p className="discussion-meta" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem', margin: '0 0 0.5rem', textAlign: 'left' }}>
                    {/* Kursus SMP: penulis topik tampil "Mentor Sineas"
                        tanpa nama pribadi (keputusan 18 Des 2026). */}
                    <span className="discussion-author">{smpLesson ? 'Mentor Sineas' : (mentorName ?? 'Mentor')}</span> ·{' '}
                    <span className="chip">Mentor</span> ·{' '}
                    {new Date(discussionPrompt.created_at).toLocaleString('id-ID')}
                  </p>
                  <div style={{ textAlign: 'left', lineHeight: 1.55 }}>{renderPostBody(discussionPrompt.body)}</div>
                  {/* (D27) Lampiran Topik Diskusi: pratinjau bila gambar,
                      tautan unduh bila file lain. Lampiran disimpan pada
                      baris resource topik (url + file_path). */}
                  {discussionPrompt.url ? (
                    /\.(png|jpe?g|gif|webp|avif|svg)$/i.test(discussionPrompt.file_path ?? discussionPrompt.url) ? (
                      <div style={{ margin: '0.5rem 0' }}>
                        <img src={discussionPrompt.url} alt="Lampiran topik diskusi" style={{ maxWidth: '100%' }} />
                      </div>
                    ) : (
                      <p>
                        <a href={discussionPrompt.url} target="_blank" rel="noreferrer">
                          <Icon name="download" size={18} /> Lampiran topik diskusi
                        </a>
                      </p>
                    )
                  ) : null}
                  {user && !isAdmin && replyTo !== 'prompt' && (
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.6rem' }}>
                      <button type="button" className="btn btn-primary btn-small" onClick={() => setReplyTo('prompt')}>
                        Reply
                      </button>
                    </div>
                  )}
                  {user && !isAdmin && replyTo === 'prompt' && replyFormFor(null)}
                </div>
                {topLevel.length > 0 ? (
                  <ul className="discussion-replies">
                    {topLevel.map((t) => replyItem(
                      t,
                      null,
                      replies(t.id).length > 0 ? (
                        <ul className="discussion-replies" style={{ marginLeft: '1.5rem' }}>
                          {replies(t.id).map((r) => replyItem(r, t))}
                        </ul>
                      ) : undefined,
                    ))}
                  </ul>
                ) : (
                  <p className="empty">Belum ada jawaban.</p>
                )}
              </>
            ) : (
              <>
                {/* (D23) Tabel Topik selalu tampil (bukan hanya bila sudah
                    ada thread): baris pertama = prompt "Topik diskusi",
                    lalu satu baris per thread top-level yang sudah ada.
                    JUDUL = kutipan awal isi; AKSI = "Buka". */}
                {topLevel.length > 0 && (
                  <>
                    <label>
                      Cari diskusi
                      <input
                        type="search"
                        value={discussionQuery}
                        onChange={(e) => setDiscussionQuery(e.target.value)}
                        placeholder="Cari diskusi…"
                      />
                    </label>
                    {searchText && (
                      <p className="muted">
                        Menampilkan {visibleTopLevel.length} dari {topLevel.length} diskusi
                      </p>
                    )}
                    {searchText && visibleTopLevel.length === 0 && (
                      <p className="empty">Tidak ada hasil.</p>
                    )}
                  </>
                )}
                {/* (D24.6/D26) JUDUL bisa diklik (thread → buka thread;
                    prompt → buka thread topik D26); kolom AKSI menampilkan
                    "—" seperti Mentari; judul baris prompt + nama penulis
                    HURUF BESAR (CSS uppercase); tiap baris membawa badge
                    peran (Siswa/Mentor/Admin). */}
                <div id="forum-topik">
                <h3>Topik</h3>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: 'left', padding: '0.5rem 0', borderBottom: '1px solid var(--light-grey)' }}>JUDUL</th>
                      <th style={{ textAlign: 'right', padding: '0.5rem 0', borderBottom: '1px solid var(--light-grey)' }}>AKSI</th>
                    </tr>
                  </thead>
                  <tbody>
                    {discussionPrompt?.body ? (
                      <tr>
                        <td style={{ padding: '0.6rem 0.5rem 0.6rem 0', borderBottom: '1px solid var(--light-grey)', textAlign: 'left' }}>
                          <button type="button" className="topic-title topic-prompt" onClick={openPromptTopic} style={{ textAlign: 'left' }}>
                            {excerpt(discussionPrompt.body, 80)}
                          </button>
                          <div className="muted" style={{ fontSize: '0.85rem', marginTop: '0.2rem', textAlign: 'left' }}>
                            Topik diskusi <span className="chip">Mentor</span>
                          </div>
                        </td>
                        <td style={{ textAlign: 'right', padding: '0.6rem 0', borderBottom: '1px solid var(--light-grey)', whiteSpace: 'nowrap' }}>
                          <button type="button" className="btn btn-ghost btn-small" onClick={openPromptTopic}>Buka ›</button>
                        </td>
                      </tr>
                    ) : null}
                    {visibleTopLevel.map((d) => (
                      <tr key={d.id}>
                        <td style={{ padding: '0.6rem 0.5rem 0.6rem 0', borderBottom: '1px solid var(--light-grey)', textAlign: 'left' }}>
                          <button type="button" className="topic-title" onClick={() => { setPromptThreadOpen(false); setSelectedThreadId(d.id) }} style={{ textAlign: 'left' }}>
                            {excerpt(d.body, 80)}
                          </button>
                          <div className="muted" style={{ fontSize: '0.85rem', marginTop: '0.2rem', textAlign: 'left' }}>
                            <span className="discussion-author">{d.author?.name ?? 'Anggota'}</span>{' '}
                            <span className="chip">{roleBadge(d)}</span>
                            {` · ${new Date(d.created_at).toLocaleString('id-ID')}`}
                            {replies(d.id).length > 0 ? ` · ${replies(d.id).length} balasan` : ''}
                          </div>
                        </td>
                        <td style={{ textAlign: 'right', padding: '0.6rem 0', borderBottom: '1px solid var(--light-grey)', whiteSpace: 'nowrap' }}>
                          <button type="button" className="btn btn-ghost btn-small" onClick={() => { setPromptThreadOpen(false); setSelectedThreadId(d.id) }}>Buka ›</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
                {topLevel.length === 0 && (
                  <p className="empty">Belum ada diskusi.</p>
                )}
                {user ? (
                  isAdmin ? (
                    <p className="muted">
                      Mode lihat saja.
                    </p>
                  ) : (
                    <form className="form" id="forum-new-post" onSubmit={handlePost}>
                      <label>
                        Tulis pertanyaan atau komentar
                        <textarea
                          ref={newPostRef}
                          value={newPost}
                          onChange={(e) => setNewPost(e.target.value)}
                          rows={3}
                          required
                          placeholder="Tulis pertanyaan atau komentar…"
                        />
                      </label>
                      <label>
                        Lampiran (opsional)
                        <input
                          type="file"
                          onChange={(e) => setNewPostFile(e.target.files?.[0] ?? null)}
                        />
                      </label>
                      {newPostFile && (
                        <p className="muted">
                          Lampiran: {newPostFile.name}{' '}
                          <button type="button" className="btn btn-ghost btn-small" onClick={() => setNewPostFile(null)}>
                            Hapus
                          </button>
                        </p>
                      )}
                      <button type="submit" className="btn btn-primary" disabled={posting}>
                        {posting ? 'Mengirim…' : 'Kirim Diskusi'}
                      </button>
                    </form>
                  )
                ) : (
                  <p className="muted">
                    <Link to="/login">Masuk</Link> untuk ikut berdiskusi.
                  </p>
                )}
              </>
            )}
          </>
        )}
      </>,
      )}

      {showPosttest && activityCard(
        9,
        `${stepNo('posttest')}. Posttest`,
        posttestDone,
        lockedPosttest,
        <>
          {lockedPosttest ? (
            lockBox(firstUnfinished)
          ) : quizError ? (
            <p className="error-box">{quizError}</p>
          ) : (
            quizCardItems(posttests)
          )}
        </>,
      )}

      {plainQuizzes.length > 0 && (
        <section className="section" aria-label="Cek pemahaman">
          <h2>Quiz Tambahan</h2>
          {quizError ? (
            <p className="error-box">{quizError}</p>
          ) : (
            quizItems(plainQuizzes)
          )}
        </section>
      )}

      {user && (
        <section className="section" aria-label="Selesai dan Lanjutkan">
          <div className="dash-section-head">
            <h2>Selesai &amp; Lanjutkan</h2>
          </div>
          {notice && <p className="notice-box">{notice}</p>}
          {isAdmin ? (
            <p className="muted">
              Mode lihat saja.
            </p>
          ) : (
            <>
              <button
                type="button"
                className="btn-mint"
                onClick={handleComplete}
                disabled={status === 'completed' || saving || !attendanceDone}
              >
                {saving
                  ? 'Menyimpan…'
                  : status === 'completed'
                    ? 'Pelajaran Selesai'
                    : next
                      ? 'Selesai & Lanjutkan →'
                      : 'Tandai Selesai'}
              </button>
              {!attendanceDone && status !== 'completed' && (
                <p className="muted">{`Selesaikan dulu: ${unfinishedSteps.join(', ')}.`}</p>
              )}
            </>
          )}
        </section>
      )}

      {/* P36: tombol nav berbagi lebar secara fleksibel — sebelumnya
          masing-masing maxWidth 45vw + gap bisa overflow layar sempit. */}
      <nav className="lesson-nav" aria-label="Navigasi pelajaran">
        {prev ? (
          <Link
            to={`/lesson/${prev.id}`}
            className="btn btn-secondary lesson-nav-title"
            title={prev.title}
          >
            ← {prev.title}
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link
            to={`/lesson/${next.id}`}
            className="btn btn-secondary lesson-nav-title"
            title={next.title}
          >
            {next.title} →
          </Link>
        ) : (
          <span />
        )}
      </nav>

      {/* (D24.13) Drawer Course Index: General → atas halaman; pertemuan
          → lesson itu; langkah → kartu langkah itu bila lesson ini yang
          dibuka, kalau tidak pindah ke lesson-nya. */}
      <CourseIndexDrawer
        open={indexOpen}
        onClose={() => setIndexOpen(false)}
        courseTitle={courseTitle}
        items={siblings.map((l, i) => ({
          id: l.id,
          meetingNumber: i + 1,
          title: l.title,
          steps:
            l.id === lesson.id
              ? [
                  showPretest ? { label: 'Pretest', stepIndex: 0 } : null,
                  { label: 'Materi Inti SINEVERSE', stepIndex: 1 },
                  { label: videoStepLabel, stepIndex: 2 },
                  { label: 'Presentasi', stepIndex: 3 },
                  showReferensi ? { label: 'Referensi Bacaan', stepIndex: 4 } : null,
                  showPendukung ? { label: 'Pendukung Lainnya', stepIndex: 5 } : null,
                  showTugas ? { label: 'Penugasan Terstruktur', stepIndex: 6 } : null,
                  showVcon ? { label: 'Tautan Kelas Daring', stepIndex: 7 } : null,
                  { label: 'Forum Diskusi', stepIndex: 8 },
                  showPosttest ? { label: 'Posttest', stepIndex: 9 } : null,
                ].filter((x): x is { label: string; stepIndex: number } => x !== null)
              : siblingSteps[l.id],
        }))}
        activeId={lesson.id}
        onSelectGeneral={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onSelectItem={(item) => navigate(`/lesson/${item.id}`)}
        onSelectStep={(item, stepIndex) => {
          // Langkah yang tidak ada di pertemuan ini (mis. Pretest di
          // pertemuan tengah) tidak punya kartu: kliknya tidak membuka
          // apa-apa, bukan membuka langkah kosong.
          const stepExists = [showPretest, true, true, true, showReferensi, showPendukung, showTugas, showVcon, true, showPosttest][stepIndex]
          if (item.id === lesson.id && stepExists) {
            setOpenStep(stepIndex)
            window.setTimeout(() => {
              document.getElementById(`step-${stepIndex}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }, 50)
          } else {
            navigate(`/lesson/${item.id}`)
          }
        }}
      />

    </div>
  )
}

// Resolves the parent course of a lesson (module → course) for the
// back-link and prev/next navigation.
async function fetchModulesByLessonModule(
  moduleId: string,
): Promise<{ courseId: string; courseTitle: string } | null> {
  const { data: mod, error } = await supabase
    .from('modules')
    .select('course_id, courses(title)')
    .eq('id', moduleId)
    .maybeSingle()
  if (error || !mod) return null
  const course = (mod as unknown as { course_id: string; courses: { title: string } | null }).courses
  return { courseId: (mod as { course_id: string }).course_id, courseTitle: course?.title ?? '' }
}
