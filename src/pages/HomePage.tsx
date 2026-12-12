// SINEVERSE, Beranda.
// - Pengguna login peran siswa: dashboard anggota seperti artefak
//   (SiswaHome), hero sapaan, Rekomendasi Untukmu, Kursus Aktifku,
//   Feedback Terbaru, Tugas & Tenggat, Proyekku & Rekrutmen Kru,
//   Event Mendatang. Semua data dari Supabase; empty state jujur.
// - Pengguna login peran mentor: MentorHome, hero Mentor Workspace
//   (course diampu, siswa, submission menunggu dinilai), Antrean
//   Penilaian Terbaru, Kursus yang Kamu Ampu, Kursus Tanpa Pengampu
//   (Ajukan untuk Mengampu), Baru Dinilai, Pesanan Mentoring Berikutnya
//   (bila ada), Pengumuman. Semua data dari Supabase.
// - Pengguna login peran admin: AdminHome ringkas — hero ramping (sapaan +
//   ringkasan pengguna/sekolah/kursus), 4 kartu angka (total pengguna,
//   lamaran mentor menunggu, klaim mengampu menunggu, sekolah belum
//   terverifikasi) + 5 jalan pintas ke grup Admin Panel. Detail (lamaran,
//   klaim, verifikasi, laporan, aktivitas, pengumuman, statistik periode)
//   hanya ada di /admin. Admin tidak pernah enrol/mengerjakan course
//   (migrasi 022) — tidak ada jalur itu di sini. Admin bisa melihat situs
//   publik lewat ?publik=1 (mode pratinjau + banner kembali).
// - Pengunjung logout: landing page (ACUAN FINAL Arif 21 Nov 2026):
//   hero foto + aksen diagonal mint + hanya tombol Daftar Gratis,
//   Apa Itu 2 kolom (nilai LEARN/CREATE/COLLABORATE di dalam
//   "Selengkapnya"), Jelajahi 2x2 sebagai kartu navigasi langsung,
//   CTA horizontal (teks kiri, tombol kanan).
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import '../index-homepage.css'
import Icon from '../components/icons'
import type { IconName } from '../components/icons'
import { useAuth } from '../context/AuthContext'
import { fmtDate, fmtDateOnly, isMissingTableError } from '../lib/guarded'
import { fetchMentorGroupSummary } from '../lib/mentorGroup'
import { fetchStudentCommunitySummary } from '../lib/studentCommunity'
import type { StudentCommunitySummary } from '../lib/studentCommunity'
import type { MentorGroupSummary } from '../lib/mentorGroup'
import { topRecommendations } from '../lib/recommendations'
import { filterCoursesForProfile } from '../lib/jenjang'
import SmpHome from '../components/SmpHome'
import { isSmpStudent } from '../lib/childSafety'
import { courseIllustration, rpsWeekLabel } from '../lib/brand'
import { countUsersByRole, formatCountId } from '../lib/counts'
import {
  fetchAssignmentsForLessons,
  fetchCourseLessons,
  fetchCourses,
  fetchEnrollments,
  fetchLessonProgress,
  fetchMentorApplications,
  fetchProfileNames,
  fetchSchoolTotals,
  fetchSubmissions,
  supabase,
} from '../lib/supabase'
import type {
  Announcement,
  Assignment,
  Course,
  CourseClaim,
  Enrollment,
  Lesson,
  LessonProgress,
  MentorApplication,
  OfficeHour,
  OfficeHourBooking,
  Project,
  School,
  SineEvent,
  Submission,
} from '../lib/types'

// --- Data landing ---

// Slide carousel hero, path RELATIF './' dari public/.
// (inline style & <img> tidak diproses Vite; path absolut '/...' salah
// arah ke root domain. Yang butuh path absolut hanya url() di file CSS.)
//
// Slide hero = 3 foto pelajar (dikembalikan 10 Des 2026 atas pilihan Arif):
// foto syuting/sinema, bukan ilustrasi materi course. Ilustrasi course
// (illustrations/course-01/02/07) tetap tersimpan di public/illustrations/ —
// kembali ke ilustrasi cukup dengan mengembalikan daftar ini.
const HERO_SLIDES = [
  { src: './home-hero-cinematic.webp', alt: 'Pelajar dengan kamera di tripod di lokasi syuting' },
  { src: './home-hero-shoot.webp', alt: 'Pelajar SMA/SMK sedang syuting film pendek di luar ruangan' },
  { src: './home-hero-screening.webp', alt: 'Pemutaran film malam di lapangan dengan layar besar' },
]

const VALUES = [
  {
    img: './value-learn.webp',
    icon: 'book' as IconName,
    title: 'LEARN',
    desc: 'Akses pembelajaran perfilman gratis, mulai dari dasar hingga lanjutan.',
  },
  {
    img: './value-create.webp',
    icon: 'film' as IconName,
    title: 'CREATE',
    desc: 'Kembangkan ide, kreativitas, dan kemampuan untuk menghasilkan karya film.',
  },
  {
    img: './value-collaborate.webp',
    icon: 'community' as IconName,
    title: 'COLLABORATE',
    desc: 'Terhubung dengan pembuat film muda dari berbagai sekolah dan daerah.',
  },
]

// Menu Jelajahi, kartu navigasi langsung ke halaman masing-masing
// (sesuai acuan final: tanpa panel detail di bawah grid).
const EXPLORE_MENUS: {
  id: string
  icon: IconName
  name: string
  short: string
  to: string
  featured?: boolean
}[] = [
  {
    id: 'academy',
    icon: 'academy',
    name: 'Akademi',
    short: 'Belajar pembuatan film',
    to: '/akademi/perkenalan',
    featured: true,
  },
  {
    id: 'community',
    icon: 'community',
    name: 'Komunitas',
    short: 'Temukan komunitas',
    to: '/komunitas/perkenalan',
  },
  {
    id: 'projects',
    icon: 'project',
    name: 'Proyek',
    short: 'Berkolaborasi membuat film',
    to: '/proyek/perkenalan',
  },
  {
    id: 'showcase',
    icon: 'trophy',
    name: 'Etalase',
    short: 'Pamerkan karya dan ikuti acara',
    to: '/showcase/perkenalan',
  },
]

// --- Data statis landing (tamu) -------------------------------------------
// Landing TIDAK membaca tabel courses/library dari Supabase: anon tidak
// punya akses select ke keduanya (RLS, migrasi 001/006 — dicek live 9 Des
// 2026: anon mengembalikan []). Semua data di bawah disalin dari sumber
// yang sudah terverifikasi di repo dan TIDAK boleh diubah tanpa mengubah
// sumbernya juga:
// - Judul + deskripsi course: seed migrasi 001 (RPS SVS-SEM1).
// - Minggu RPS: brand.ts RPS_COURSE_ORDER (10 course × 2 minggu).
// - Level: seed migrasi 001 — kesepuluh course berlevel 'Pemula'.
// - 110 lesson: 100 lesson seed stage-1 (10 per course) + 10 lesson
//   sambutan migrasi 001 = 110; angka yang sama dipakai carousel IG
//   SINEVERSE Hari 1 ("10 Course. 110 Lesson. 1 Dunia Film.").
// - Gratis: misi di AboutPage ("pembelajaran filmmaking gratis dan
//   terstruktur") + tombol "Daftar Gratis" di hero.
// - Nama mentor SENGAJA tidak ditampilkan di halaman publik (keputusan
//   Arif, 9 Des 2026) — grid course hanya judul, deskripsi, minggu, level.
const LANDING_COURSES: { id: string; slug: string; title: string; desc: string }[] = [
  { id: '10000000-0000-4000-8000-000000000001', slug: 'dasar-sinematografi', title: 'Dasar Sinematografi', desc: 'Pengenalan kamera, komposisi, pencahayaan, dan bahasa visual film.' },
  { id: '10000000-0000-4000-8000-000000000002', slug: 'penulisan-skenario', title: 'Penulisan Skenario', desc: 'Belajar menulis cerita, struktur tiga babak, dan format naskah film.' },
  { id: '10000000-0000-4000-8000-000000000003', slug: 'pembuatan-storyboard', title: 'Pembuatan Storyboard', desc: 'Mengubah naskah menjadi gambar panel demi panel sebagai panduan syuting.' },
  { id: '10000000-0000-4000-8000-000000000004', slug: 'penyutradaraan', title: 'Penyutradaraan', desc: 'Memimpin proses kreatif: mengarahkan pemain, kamera, dan kru di lokasi syuting.' },
  { id: '10000000-0000-4000-8000-000000000005', slug: 'editing-film', title: 'Editing Film', desc: 'Merangkai gambar dan suara menjadi cerita yang utuh dengan ritme yang tepat.' },
  { id: '10000000-0000-4000-8000-000000000006', slug: 'tata-suara-musik-film', title: 'Tata Suara & Musik Film', desc: 'Merekam, menata, dan memilih suara serta musik untuk memperkuat cerita.' },
  { id: '10000000-0000-4000-8000-000000000007', slug: 'film-dokumenter', title: 'Film Dokumenter', desc: 'Menceritakan kisah nyata: riset, observasi, dan wawancara di lapangan.' },
  { id: '10000000-0000-4000-8000-000000000008', slug: 'mengenal-jobdesk-crew-film', title: 'Mengenal Peran Kru Film', desc: 'Mengenal peran dan tanggung jawab setiap kru dalam produksi film.' },
  { id: '10000000-0000-4000-8000-000000000009', slug: 'produksi-manajemen-film', title: 'Produksi & Manajemen Film', desc: 'Merencanakan jadwal, anggaran, dan logistik produksi film dari awal sampai akhir.' },
  { id: '10000000-0000-4000-8000-00000000000a', slug: 'akting-untuk-kamera', title: 'Akting untuk Kamera', desc: 'Teknik akting di depan kamera: ekspresi, blocking, dan konsistensi adegan.' },
]

// Angka platform di strip statistik hero (sumber sama seperti di atas).
const LANDING_STATS = [
  { value: '10', label: 'Kursus' },
  { value: '110', label: 'Pelajaran' },
  { value: '20', label: 'Minggu' },
  { value: 'Gratis', label: 'Biaya belajar' },
]

// Alur belajar (sumber: IntroAcademyPage + AboutPage "Manfaat" + RPS).
const HOW_STEPS = [
  {
    n: '1',
    title: 'Daftar',
    desc: 'Buat akun gratis sebagai pelajar — tanpa syarat pengalaman membuat film.',
  },
  {
    n: '2',
    title: 'Belajar 20 minggu',
    desc: 'Ikuti 10 kursus dari Dasar Sinematografi sampai Akting untuk Kamera, dengan materi, video, kuis, dan tugas praktik yang dibimbing mentor.',
  },
  {
    n: '3',
    title: 'Berkarya & sertifikat',
    desc: 'Buat film bersama tim lintas sekolah, bangun portofolio, dan raih sertifikat setelah memenuhi syarat kelulusan.',
  },
]
// FAQ calon siswa — jawaban dari dokumen SINEVERSE yang sudah ada:
// AboutPage (gratis, siapa bisa bergabung, manfaat), IntroAcademyPage
// (isi belajar, sertifikat). Tidak ada klaim biaya lain: platform ini
// gratis (lihat misi AboutPage).
// 10 Des 2026 (perintah Arif): jawaban penilaian TIDAK menyebut bobot
// persen maupun angka kelulusan — penjelasannya kualitatif saja.
const FAQ_ITEMS = [
  {
    q: 'Apakah belajar di SINEVERSE gratis?',
    a: 'Ya. SINEVERSE menyediakan pembelajaran pembuatan film gratis dan terstruktur untuk pelajar — dari dasar hingga lanjutan, termasuk materi, video, modul, dan bimbingan mentor.',
  },
  {
    q: 'Siapa yang bisa bergabung?',
    a: 'Pelajar di seluruh Indonesia, baik yang baru mengenal film maupun yang sudah berkarya. Pelajar SMA/SMK dapat langsung membuat akun; pelajar SMP juga dapat langsung membuat akun dengan persetujuan orang tua/wali. Mentor dan praktisi film dapat bergabung sebagai pengajar setelah diverifikasi admin, dan sekolah dapat mendaftarkan klub filmnya.',
  },
  {
    q: 'Bagaimana sistem belajarnya?',
    a: 'Kamu mengikuti 10 kursus selama 20 minggu — 2 minggu per kursus — lewat materi pembelajaran, video, modul, diskusi, kuis, dan tugas praktik yang dibimbing oleh mentor.',
  },
  {
    q: 'Bagaimana penilaian dan kelulusan?',
    a: 'Penilaian di SINEVERSE berdasarkan karyamu: tugas praktik mingguan, tugas akhir praktik, kuis, dan keaktifanmu di diskusi. Yang paling menentukan adalah karya praktik — bukan hafalan. Kamu dinyatakan lulus setelah menyelesaikan kursus dan memenuhi syarat kelulusan, lalu bisa lanjut ke kursus berikutnya dan meraih sertifikat di akhir 20 minggu.',
  },
  {
    q: 'Apakah ada sertifikat?',
    a: 'Ya. Kamu memperoleh sertifikat atas capaian belajar dan karya setelah memenuhi persyaratan kelulusan. Keaslian sertifikat bisa dicek di halaman Verifikasi Sertifikat.',
  },
  {
    q: 'Apakah perlu pengalaman membuat film sebelumnya?',
    a: 'Tidak. Kursus pertama, Dasar Sinematografi, dimulai dari pengenalan kamera, komposisi, dan bahasa visual film — cocok untuk pemula yang baru pertama kali memegang kamera.',
  },
]

// Manfaat keanggotaan komunitas (sumber: AboutPage "Manfaat") —
// ditampilkan sebagai chip di banner ajakan bergabung.
const COMMUNITY_BENEFITS = [
  'Materi & bimbingan mentor',
  'Proyek kolaborasi lintas sekolah',
  'Portofolio & sertifikat',
  'Jaringan pembuat film muda',
]

export default function HomePage() {
  const { user, profile, loading: authLoading, profileLoading, refreshProfile } = useAuth()
  const [courses, setCourses] = useState<Course[]>([])
  const [enrolledIds, setEnrolledIds] = useState<string[]>([])
  const [progress, setProgress] = useState<LessonProgress[]>([])
  const [announcements, setAnnouncements] = useState<Announcement[] | null>(null)
  const [loading, setLoading] = useState(true)
  // dataLoading = data milik pengguna (lesson, tugas, proyek, event) masih
  // dimuat di latar belakang. Halaman ditampilkan begitu batch pertama
  // (course + pengumuman + enrollment + progres) selesai, dan seksi-seksi
  // ini menampilkan "Memuat…" sampai datanya tiba — supaya Beranda terasa
  // di bawah 1 detik, bukan menunggu semua query selesai.
  const [dataLoading, setDataLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [coursesError, setCoursesError] = useState<string | null>(null)
  const [aboutOpen, setAboutOpen] = useState(false)
  // Carousel hero (landing logout): slide aktif + jeda saat hover/fokus.
  const [slide, setSlide] = useState(0)
  const [heroPaused, setHeroPaused] = useState(false)
  // Data dashboard siswa (diisi saat login; mentor/admin tidak memakainya).
  const [projects, setProjects] = useState<Project[]>([])
  const [myProjectIds, setMyProjectIds] = useState<Set<string>>(new Set())
  const [schools, setSchools] = useState<School[]>([])
  const [events, setEvents] = useState<SineEvent[]>([])
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [lessonCourse, setLessonCourse] = useState<Map<string, string>>(new Map())
  const [lessonTotals, setLessonTotals] = useState<Map<string, number>>(new Map())
  // P72: profil gagal dimuat tidak boleh jatuh ke dashboard siswa.
  // Sinyal "masih dimuat" datang dari AuthContext (profileLoading), bukan
  // heuristik tenggat — setelah fetch profil selesai dan profil tetap null,
  // tampilkan error state.

  useEffect(() => {
    if (heroPaused) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = window.setInterval(() => {
      setSlide((s) => (s + 1) % HERO_SLIDES.length)
    }, 6000)
    return () => window.clearInterval(t)
  }, [heroPaused])

  // Panaskan gambar slide hero lain DI LUAR jalur kritis: 1 detik setelah
  // muat, begitu carousel berpindah (6 detik) gambar sudah di cache dan
  // tidak ada kedip. Muat awal hanya mengunduh slide aktif.
  useEffect(() => {
    const t = window.setTimeout(() => {
      for (const s of HERO_SLIDES) {
        const img = new Image()
        img.src = s.src
      }
    }, 1000)
    return () => window.clearTimeout(t)
  }, [])

  useEffect(() => {
    let cancelled = false
    async function load() {
      // Semua fetch independen dimulai BERSAMAAN (bukan berurutan):
      // course, pengumuman, enrollment, dan progres. Sebelumnya lima tahap
      // berjalan berurutan (course → pengumuman → enrollment/progres →
      // lesson → tugas/proyek/dll), sehingga waktunya dijumlah — itu yang
      // bikin Beranda paling lambat (1,6–2,8 detik). Kini tahap independen
      // berjalan paralel dan enrollment hanya diambil sekali (dipakai juga
      // untuk filter pengumuman).
      const coursesP = fetchCourses()
      const annP = supabase
        .from('announcements')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(3)
      const enrP = user ? fetchEnrollments(user.id) : Promise.resolve([] as Enrollment[])
      const progP = user ? fetchLessonProgress(user.id) : Promise.resolve([] as LessonProgress[])

      // Kursus dimuat sendiri: bila gagal, halaman tetap tampil dan hanya
      // muncul pemberitahuan inline, bukan error seluruh halaman.
      let all: Course[] = []
      try {
        all = await coursesP
        if (cancelled) return
        setCourses(all)
      } catch {
        if (!cancelled) setCoursesError('Kursus gagal dimuat.')
      }

      // Pengumuman terbaru (platform + course yang diikuti), sama seperti
      // halaman Pengumuman, bukan teks kosong hardcode.
      let enr: Enrollment[] = []
      let prog: LessonProgress[] = []
      try {
        const [annRes, enrRes, progRes] = await Promise.all([annP, enrP, progP])
        if (cancelled) return
        enr = enrRes
        prog = progRes
        if (annRes.error) {
          if (isMissingTableError(annRes.error)) {
            if (!cancelled) setAnnouncements(null)
          } else {
            throw annRes.error
          }
        } else {
          let rows = (annRes.data ?? []) as Announcement[]
          if (user) {
            const mine = new Set(enr.map((e) => e.course_id))
            rows = rows.filter(
              (a) => a.scope === 'platform' || (a.course_id && mine.has(a.course_id)),
            )
          } else {
            rows = rows.filter((a) => a.scope === 'platform')
          }
          if (!cancelled) setAnnouncements(rows)
        }
      } catch {
        if (!cancelled) setAnnouncements([])
        // Enrollment/progres gagal → lanjut dengan daftar kosong; bagian
        // dashboard di bawah memakai nilai yang sudah didapat (atau kosong).
        try {
          enr = await enrP.catch(() => [] as Enrollment[])
          prog = await progP.catch(() => [] as LessonProgress[])
        } catch {
          enr = []
          prog = []
        }
      }

      if (user) {
        try {
          if (cancelled) return
          setEnrolledIds(enr.map((e) => e.course_id))
          setProgress(prog)
          // Batch pertama selesai — tampilkan halaman SEKARANG (hero,
          // rekomendasi dari course yang sudah di-cache, dan Kursus Aktifku
          // dari enrollment). Data milik pengguna (lesson, tugas, proyek,
          // event) lanjut dimuat di latar belakang dan mengisi seksi-seksi
          // di bawah begitu tiba.
          if (!cancelled) setLoading(false)
          // Lesson tiap course yang diambil: untuk "Lanjutkan belajar",
          // hitung progres per course, dan daftar tugasnya. Diambil paralel
          // (bukan satu per satu) supaya Beranda tidak lama memuat.
          const lessonCourseMap = new Map<string, string>()
          const lessonIds: string[] = []
          const totals = new Map<string, number>()
          const lessonsPerCourse = await Promise.all(
            enr.map(async (e) => ({ courseId: e.course_id, lessons: await fetchCourseLessons(e.course_id) })),
          )
          for (const { courseId, lessons } of lessonsPerCourse) {
            totals.set(courseId, lessons.length)
            for (const l of lessons) {
              lessonCourseMap.set(l.id, courseId)
              lessonIds.push(l.id)
            }
          }
          if (cancelled) return
          setLessonCourse(lessonCourseMap)
          setLessonTotals(totals)
          // Dashboard siswa: tugas, feedback, proyek, sekolah, event.
          // Semua best-effort: tabel yang belum ada → daftar kosong.
          const [assigns, subs, projRes, memRes, schRes, evRes] = await Promise.all([
            fetchAssignmentsForLessons(lessonIds).catch(() => [] as Assignment[]),
            fetchSubmissions(user.id).catch(() => [] as Submission[]),
            supabase.from('projects').select('*').order('created_at', { ascending: false }),
            supabase.from('project_members').select('project_id').eq('user_id', user.id),
            supabase.from('schools').select('id,name').order('name'),
            supabase.from('events').select('*').order('starts_at', { ascending: true }),
          ])
          if (cancelled) return
          setAssignments(assigns)
          setSubmissions(subs)
          setProjects(
            projRes.error && isMissingTableError(projRes.error)
              ? []
              : ((projRes.data ?? []) as Project[]),
          )
          setMyProjectIds(
            new Set(
              ((memRes.data ?? []) as { project_id: string }[]).map((m) => m.project_id),
            ),
          )
          setSchools((schRes.data ?? []) as School[])
          setEvents(
            evRes.error && isMissingTableError(evRes.error)
              ? []
              : ((evRes.data ?? []) as SineEvent[]),
          )
          } catch {
            if (!cancelled) setError('Gagal memuat data dashboard. Coba muat ulang halaman.')
          }
        }
      if (!cancelled) {
        setLoading(false)
        setDataLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [user])

  // Landing tamu TIDAK menunggu batch data: grid course di bawah statis
  // (LANDING_COURSES, dari seed RPS SVS-SEM1) dan tidak bergantung pada
  // fetchCourses — anon TIDAK bisa membaca tabel courses (RLS: select hanya
  // untuk authenticated, migrasi 001), jadi fetch tamu selalu mengembalikan
  // []. Sebelumnya tamu sempat melihat "Memuat…" kosong sampai batch
  // pertama selesai. Pengguna login tetap menunggu batch pertama.
  if (authLoading || (user && loading)) {
    return (
      <div className="page">
        <p className="muted">Memuat…</p>
      </div>
    )
  }

  // P72: pengguna login tanpa profil = error state, bukan SiswaHome.
  // Tamu (user null) tidak kena cabang ini — mereka melihat landing.
  if (user && !profile) {
    if (profileLoading) {
      return (
        <div className="page">
          <p className="muted">Memuat profil…</p>
        </div>
      )
    }
    return (
      <div className="page">
        <p className="error-box">
          Profil gagal dimuat. Dashboard tidak bisa ditampilkan tanpa data peranmu.
        </p>
        <p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              void refreshProfile()
            }}
          >
            Coba lagi
          </button>{' '}
          <button type="button" className="btn btn-ghost" onClick={() => window.location.reload()}>
            Muat ulang halaman
          </button>
        </p>
      </div>
    )
  }

  const myCourses = courses.filter((c) => enrolledIds.includes(c.id))
  const isSiswa = profile?.role !== 'mentor' && profile?.role !== 'admin'
  // Pratinjau publik: admin yang membuka /?publik=1 melihat landing publik
  // seperti pengunjung, dengan banner kembali di atasnya. Tamu/siswa/mentor
  // tidak pernah masuk cabang ini (role harus admin).
  const isPublicPreview =
    profile?.role === 'admin' &&
    new URLSearchParams(window.location.search).get('publik') === '1'

  return (
    <div className="page">
      {coursesError && <p className="notice-box">{coursesError}</p>}
      {error && <p className="error-box">{error}</p>}
      {user && !isPublicPreview ? (
        isSiswa && isSmpStudent(profile) ? (
          // Fase 4 SMP: beranda siswa SMP (sapaan, lanjutkan pertemuan,
          // badge, proyek kelompok, pengumuman) menggantikan dashboard
          // siswa SMA/SMK. Gerbang persetujuan Fase 2 tetap di Layout.
          <SmpHome userId={user.id} profile={profile} />
        ) : isSiswa ? (
          <SiswaHome
            userId={user.id}
            profileName={profile?.name ?? ''}
            school={profile?.school ?? null}
            kelas={profile?.kelas ?? null}
            // Fase 1 jenjang: katalog/rekomendasi Beranda siswa hanya
            // kursus jenjangnya; Kursus Aktifku (enrollment) apa adanya.
            courses={filterCoursesForProfile(courses, profile)}
            myCourses={myCourses}
            enrolledIds={enrolledIds}
            progress={progress}
            lessonCourse={lessonCourse}
            lessonTotals={lessonTotals}
            interests={profile?.interests ?? []}
            projects={projects}
            myProjectIds={myProjectIds}
            schools={schools}
            events={events}
            submissions={submissions}
            assignments={assignments}
            announcements={announcements}
            dataLoading={dataLoading}
          />
        ) : profile?.role === 'mentor' ? (
          <MentorHome
            userId={user.id}
            profileName={profile?.name ?? profile?.email ?? 'Mentor'}
            courses={courses}
            announcements={announcements}
          />
        ) : (
          <AdminHome
            profileName={profile?.name ?? profile?.email ?? 'Admin'}
            courses={courses}
          />
        )
      ) : (
        <>
          {isPublicPreview && (
            <div className="admin-home-preview-banner">
              Mode pratinjau publik —{' '}
              <Link to="/">Kembali ke Beranda Admin</Link>
            </div>
          )}
          {/* B. Hero, carousel sinematik 3 slide, aksen diagonal mint,
              hanya tombol Daftar Gratis (sesuai acuan final). */}
          <section
            className="landing-hero landing-hero-carousel"
            aria-label="Perkenalan SINEVERSE"
            onMouseEnter={() => setHeroPaused(true)}
            onMouseLeave={() => setHeroPaused(false)}
            onFocus={() => setHeroPaused(true)}
            onBlur={() => setHeroPaused(false)}
          >
            <div className="hero-slides" aria-hidden="true">
              {HERO_SLIDES.map((s, i) => (
                <div
                  key={s.src}
                  className={`hero-slide${i === slide ? ' active' : ''}`}
                  // Hanya slide aktif yang mengunduh gambarnya: slide
                  // non-aktif memakai opacity 0 (bukan display:none), jadi
                  // sebelumnya ketiga foto hero (±826 KB) ikut terunduh di
                  // muat awal. Slide lain dipanaskan idle (lihat effect di
                  // bawah) supaya perpindahan carousel tetap mulus.
                  style={i === slide ? { backgroundImage: `url('${s.src}')` } : undefined}
                />
              ))}
            </div>
            <div className="hero-shade" aria-hidden="true" />
            <div className="hero-accent" aria-hidden="true" />
            <div className="hero-content">
              <p className="landing-hero-eyebrow">YOUR WORLD OF FILMMAKING</p>
              <h1 className="landing-hero-title">Temukan Dunia Kreatifmu di Balik Layar.</h1>
              <p className="landing-hero-sub">
                Platform belajar dan komunitas perfilman bagi pelajar Indonesia.
              </p>
              <div className="landing-hero-actions">
                <Link to="/register" className="btn btn-hero">
                  Daftar Gratis
                  <span aria-hidden="true"> →</span>
                </Link>
                <Link to="/login" className="btn btn-outline-light">
                  Masuk
                </Link>
              </div>
            </div>
            <div className="landing-hero-dots" role="group" aria-label="Pilih slide">
              {HERO_SLIDES.map((s, i) => (
                <button
                  key={s.src}
                  type="button"
                  className={`dot${i === slide ? ' active' : ''}`}
                  onClick={() => setSlide(i)}
                  aria-label={`Slide ${i + 1}: ${s.alt}`}
                  aria-current={i === slide}
                />
              ))}
            </div>
          </section>

          {/* F. Angka platform — bukti nyata di bawah hero: 10 course,
              110 lesson, 20 minggu, gratis. Sumber: seed RPS SVS-SEM1
              (lihat LANDING_STATS). */}
          <section className="landing-stats" aria-label="SINEVERSE dalam angka">
            {LANDING_STATS.map((s) => (
              <div key={s.label} className="landing-stat">
                <span className="landing-stat-value">{s.value}</span>
                <span className="landing-stat-label">{s.label}</span>
              </div>
            ))}
          </section>

          {/* C. Apa Itu SINEVERSE?, 2 kolom (teks + ilustrasi) di semua
              lebar, sesuai acuan. Nilai LEARN/CREATE/COLLABORATE pindah
              ke dalam "Selengkapnya" agar tampilan awal sama seperti acuan. */}
          <section className="landing-about" aria-label="Apa Itu SINEVERSE?">
            <div className="landing-about-head">
              <h2>Apa Itu SINEVERSE?</h2>
              <button
                type="button"
                className="link-button landing-more"
                onClick={() => setAboutOpen((v) => !v)}
                aria-expanded={aboutOpen}
              >
                {aboutOpen ? 'Tutup' : 'Selengkapnya'}
                <span aria-hidden="true"> →</span>
              </button>
            </div>
            <div className="landing-about-body">
              <p className="landing-about-desc">
                SINEVERSE adalah ruang belajar, berkarya, dan berkolaborasi bagi generasi muda
                pecinta film di Indonesia.
              </p>
              <img
                src="./clapperboard-mint.webp"
                alt="Clapperboard SINEVERSE"
                className="landing-about-img"
              />
            </div>
            {aboutOpen && (
              <div className="landing-about-more">
                <p>
                  SINEVERSE adalah platform pendidikan dan komunitas perfilman yang dirancang
                  untuk pelajar di seluruh Indonesia.
                </p>
                <p>
                  SINEVERSE menjadi ruang bagi generasi muda untuk belajar pembuatan film,
                  mengembangkan kreativitas, bertukar pengetahuan, menemukan teman berkarya, dan
                  berkolaborasi menghasilkan film.
                </p>
                <p>
                  Kami percaya bahwa setiap anak muda memiliki cerita yang layak untuk
                  diceritakan. Melalui SINEVERSE, setiap pelajar memiliki kesempatan untuk
                  mengenal dunia perfilman dan mengembangkan potensinya.
                </p>
                <div className="landing-values">
                  {VALUES.map((v) => (
                    <div key={v.title} className="landing-value">
                      <img
                        className="landing-value-img"
                        src={v.img}
                        alt=""
                        loading="lazy"
                      />
                      <h3>{v.title}</h3>
                      <p>{v.desc}</p>
                    </div>
                  ))}
                </div>
                <h3>Latar Belakang</h3>
                <p>
                  SINEVERSE dibangun dari keyakinan bahwa belajar film tidak seharusnya hanya
                  bisa diakses segelintir orang. Banyak pelajar yang tertarik dengan
                  dunia film, menonton, merekam, mengedit, tetapi belum punya ruang terarah
                  untuk belajar dari dasar, berlatih bersama mentor, dan berkarya dalam tim.
                  SINEVERSE hadir untuk mengisi ruang itu: satu tempat untuk belajar, berkarya,
                  dan berkolaborasi.
                </p>
                <h3>Visi</h3>
                <p>
                  Generasi muda Indonesia yang melek film, percaya diri bercerita lewat karya,
                  dan terhubung dalam komunitas kreatif yang saling mendukung.
                </p>
                <h3>Misi</h3>
                <ul>
                  <li>Menyediakan pembelajaran pembuatan film gratis dan terstruktur, dari dasar hingga lanjutan.</li>
                  <li>Membangun komunitas pembuat film muda lintas sekolah dan daerah.</li>
                  <li>Membuka ruang kolaborasi nyata untuk menghasilkan karya film.</li>
                </ul>
                <h3>Tujuan</h3>
                <p>
                  Memberi pelajar akses belajar film yang terarah, melatih kemampuan produksi
                  lewat tugas dan proyek nyata, serta menumbuhkan apresiasi terhadap karya film
                  anggota.
                </p>
                <h3>Siapa yang Dapat Bergabung</h3>
                <p>
                  Pelajar di seluruh Indonesia, baik yang baru mengenal film maupun yang sudah
                  berkarya. Pelajar SMA/SMK dapat langsung membuat akun; pelajar SMP bergabung
                  dengan persetujuan orang tua/wali. Mentor dan praktisi film
                  dapat bergabung sebagai pengajar setelah diverifikasi admin. Sekolah dapat
                  mendaftarkan klub filmnya.
                </p>
                <h3>Manfaat</h3>
                <ul>
                  <li>Akses materi dan bimbingan mentor.</li>
                  <li>Kesempatan berkarya dalam proyek kolaborasi lintas sekolah.</li>
                  <li>Portofolio dan sertifikat atas capaian belajar dan karya.</li>
                  <li>Jaringan pembuat film muda dari berbagai daerah.</li>
                </ul>
                <p>
                  <Link to="/tentang">Baca halaman Tentang SINEVERSE</Link>
                </p>
              </div>
            )}
          </section>

          {/* Dua jalur jenjang: SMP adalah ruang belajar film online
              nasional yang terbuka untuk pelajar SMP Indonesia — daftar
              langsung gratis dengan persetujuan orang tua/wali, komunitas
              nasional termoderasi tanpa pesan pribadi (halaman publik
              /smp). SMA/SMK jalur yang sudah berjalan. */}
          <section className="landing-jenjang" aria-label="Dua jalur belajar SINEVERSE">
            <h2>Dua Jalur Belajar</h2>
            <div className="jenjang-grid">
              <article className="jenjang-card">
                <p className="jenjang-card-tag">SMP · Terbuka Nasional</p>
                <h3>Membuat Film Pertamaku</h3>
                <p>
                  12 pertemuan dalam 12 minggu untuk pelajar SMP di seluruh Indonesia:
                  mengenal film, menulis cerita, kamera HP, editing dasar, lalu produksi
                  film pendek kelompok 1–3 menit. Belajar dan berkenalan dengan teman
                  lintas daerah di komunitas SMP nasional yang termoderasi, tanpa pesan
                  pribadi.
                </p>
                <p>
                  Terbuka untuk pelajar SMP Indonesia — daftar langsung dan gratis, akun
                  aktif setelah persetujuan orang tua/wali.
                </p>
                <Link to="/smp" className="btn btn-primary">
                  Lihat Jalur SMP
                  <span aria-hidden="true"> →</span>
                </Link>
              </article>
              <article className="jenjang-card">
                <p className="jenjang-card-tag">SMA/SMK</p>
                <h3>Belajar Film dari Nol sampai Produksi</h3>
                <p>
                  10 kursus selama 20 minggu untuk pelajar SMA/SMK, dari dasar sinematografi
                  sampai produksi dan akting di depan kamera, lengkap dengan komunitas,
                  etalase karya, dan proyek akhir.
                </p>
                <p>Pelajar SMA/SMK dapat langsung membuat akun dan mulai belajar.</p>
                <Link to="/register" className="btn btn-primary">
                  Daftar Jalur SMA/SMK
                  <span aria-hidden="true"> →</span>
                </Link>
              </article>
            </div>
          </section>

          {/* G. Grid 10 course (RPS SVS-SEM1) — data statis, lihat
              LANDING_COURSES. Kartu menaut ke halaman detail publik
              /kursus/:slug (CoursePublicPage, statis dari seed); TIDAK
              menaut ke /course/:id karena tamu tidak bisa membaca tabel
              courses (RLS). Tanpa nama mentor (keputusan Arif). */}
          <section className="landing-courses" aria-label="10 Kursus SINEVERSE">
            <h2>Belajar Film dari Nol sampai Produksi</h2>
            <p className="landing-section-sub">
              10 kursus selama 20 minggu — 2 minggu per kursus, dari pengenalan kamera sampai akting di depan kamera.
            </p>
            <div className="course-grid">
              {LANDING_COURSES.map((c, i) => (
                <Link key={c.id} to={`/kursus/${c.slug}`} className="course-card">
                  <img
                    className="course-card-img"
                    src={courseIllustration(c.id) ?? './illustrations/course-01-dasar-sinematografi.jpg'}
                    alt=""
                    loading="lazy"
                  />
                  <span className="course-card-body">
                    <span className="course-card-meta">
                      {rpsWeekLabel(c.id) ?? `Kursus ${i + 1}`} · Pemula
                    </span>
                    <span className="course-card-title">{c.title}</span>
                    <span className="course-card-desc">{c.desc}</span>
                  </span>
                </Link>
              ))}
            </div>
            <p className="landing-section-more">
              <Link to="/akademi/perkenalan">Kenalan dengan Akademi →</Link>
            </p>
          </section>

          {/* H. Cara belajar — 3 langkah (sumber: IntroAcademyPage +
              AboutPage "Manfaat" + RPS). */}
          <section className="landing-steps" aria-label="Cara belajar di SINEVERSE">
            <h2>Cara Belajar di SINEVERSE</h2>
            <ol className="steps-list">
              {HOW_STEPS.map((s) => (
                <li key={s.n} className="step-item">
                  <span className="step-num" aria-hidden="true">{s.n}</span>
                  <h3>{s.title}</h3>
                  <p>{s.desc}</p>
                </li>
              ))}
            </ol>
          </section>

          {/* D. Jelajahi Dunia Filmmaking, grid 2x2 di semua lebar,
              kartu navigasi langsung (sesuai acuan final). */}
          <section className="landing-explore" id="jelajahi" aria-label="Jelajahi Dunia Pembuatan Film">
            <h2>Jelajahi Dunia Pembuatan Film</h2>
            <div className="explore-grid">
              {/* Kartu menaut ke halaman perkenalan publik masing-masing
                  fitur — guest bisa membacanya tanpa login; tombol di dalam
                  halaman perkenalan yang mengarah ke fitur itu sendiri. */}
              {EXPLORE_MENUS.map((m) => (
                <Link
                  key={m.id}
                  to={m.to}
                  className={`explore-card${m.featured ? ' featured' : ''}`}
                >
                  <span className="explore-icon">
                    <Icon name={m.icon} size={28} />
                  </span>
                  <span className="explore-text">
                    <span className="explore-name">{m.name}</span>
                    <span className="explore-short">{m.short}</span>
                  </span>
                  <Icon name="chevronRight" size={20} className="explore-chevron" />
                </Link>
              ))}
            </div>
          </section>

          {/* K. FAQ calon siswa — jawaban dari dokumen SINEVERSE yang ada
              (lihat FAQ_ITEMS). Butuh jawaban lebih lanjut: /bantuan. */}
          <section className="landing-faq" aria-label="Pertanyaan yang sering ditanyakan">
            <h2>Pertanyaan yang Sering Ditanyakan</h2>
            <div className="faq-list">
              {FAQ_ITEMS.map((f) => (
                <details key={f.q} className="faq-item">
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
            <p className="landing-section-more">
              <Link to="/bantuan">Cari jawaban lainnya di Pusat Bantuan →</Link>
            </p>
          </section>

          {/* E. Ajakan bergabung, horizontal: teks kiri, tombol kanan. */}
          <section className="landing-cta" aria-label="Ajakan bergabung">
            <div className="landing-cta-text">
              <h2>Satu Ruang, Banyak Cerita.</h2>
              <p>Bergabunglah bersama komunitas pembuat film muda Indonesia.</p>
              {/* Manfaat keanggotaan (sumber: AboutPage "Manfaat") — tamu
                  tahu apa yang didapat sebelum menekan tombol gabung. */}
              <ul className="landing-benefits">
                {COMMUNITY_BENEFITS.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
              <p className="landing-cta-more">
                <Link to="/komunitas/perkenalan">Kenalan dengan Komunitas →</Link>
              </p>
            </div>
            <Link to="/register" className="btn btn-hero">
              Gabung Sekarang
              <span aria-hidden="true"> →</span>
            </Link>
          </section>
        </>
      )}
    </div>
  )
}

// --- Dashboard anggota (siswa), seperti SiswaHome di artefak -----------

interface SiswaHomeProps {
  userId: string
  profileName: string
  school: string | null
  kelas: string | null
  courses: Course[]
  myCourses: Course[]
  enrolledIds: string[]
  progress: LessonProgress[]
  lessonCourse: Map<string, string>
  lessonTotals: Map<string, number>
  interests: string[]
  projects: Project[]
  myProjectIds: Set<string>
  schools: School[]
  events: SineEvent[]
  submissions: Submission[]
  assignments: Assignment[]
  announcements: Announcement[] | null
  dataLoading: boolean
}

function SiswaHome(props: SiswaHomeProps) {
  const {
    userId,
    profileName,
    school,
    kelas,
    courses,
    myCourses,
    enrolledIds,
    progress,
    lessonCourse,
    lessonTotals,
    interests,
    projects,
    myProjectIds,
    schools,
    events,
    submissions,
    assignments,
    announcements,
    dataLoading,
  } = props

  const firstName = profileName.trim().split(/\s+/)[0] || ''
  const schoolParts: string[] = []
  if (school) schoolParts.push(school)
  if (kelas) schoolParts.push(`Kelas ${kelas}`)
  const heroSub = schoolParts.length > 0
    ? `${schoolParts.join(' • ')}. Hari ini mau belajar, berkarya, atau berkolaborasi apa?`
    : 'Hari ini mau belajar, berkarya, atau berkolaborasi apa?'

  const enrolledIdSet = useMemo(() => new Set(enrolledIds), [enrolledIds])

  const recommendations = useMemo(
    () => topRecommendations(courses, enrolledIdSet, projects, myProjectIds, interests, 3),
    [courses, enrolledIdSet, projects, myProjectIds, interests],
  )

  // Pengumuman terbaru untuk banner (sudah dimuat HomePage, limit 3,
  // filter scope sama seperti halaman Pengumuman).
  const latestAnnouncement = announcements?.[0] ?? null
  const latestExcerpt =
    latestAnnouncement?.body && latestAnnouncement.body.length > 120
      ? `${latestAnnouncement.body.slice(0, 120).trimEnd()}…`
      : (latestAnnouncement?.body ?? '')

  const schoolName = useMemo(() => {
    const byId = new Map(schools.map((s) => [s.id, s.name]))
    return (id: string | null): string | null => (id ? (byId.get(id) ?? null) : null)
  }, [schools])

  const courseById = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses])
  const assignmentById = useMemo(
    () => new Map(assignments.map((a) => [a.id, a])),
    [assignments],
  )

  // Feedback terbaru: submission yang sudah dinilai mentor.
  const feedback = useMemo(
    () =>
      submissions
        .filter((s) => s.feedback)
        .sort((a, b) =>
          (b.graded_at ?? b.submitted_at).localeCompare(a.graded_at ?? a.submitted_at),
        )
        .slice(0, 3),
    [submissions],
  )

  // Tugas & tenggat: tugas dari course yang diikuti, tenggat terdekat dulu.
  const tasks = useMemo(
    () =>
      [...assignments]
        .sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'))
        .slice(0, 5),
    [assignments],
  )

  // Proyekku (pemilik/anggota) + panggilan kru terbuka (bukan punyaku).
  const myProjects = useMemo(
    () => projects.filter((p) => myProjectIds.has(p.id)),
    [projects, myProjectIds],
  )
  const openCrew = useMemo(
    () =>
      projects.filter((p) => p.access_mode === 'open' && !myProjectIds.has(p.id)).slice(0, 4),
    [projects, myProjectIds],
  )

  // Event mendatang: starts_at ke depan, terdekat dulu.
  // "Sekarang" ditangkap sekali saat komponen dipasang (bukan di useMemo).
  const [now] = useState(() => Date.now())

  // Ringkasan Student Community (Fase 2, migrasi 063).
  const [communitySummary, setCommunitySummary] = useState<StudentCommunitySummary | null>(null)
  const [communitySummaryFailed, setCommunitySummaryFailed] = useState(false)

  // Ringkasan komunitas dimuat terpisah dan TIDAK boleh merusak halaman:
  // bila migrasi 063 belum ada / belum ada ruang resmi, kartu menampilkan
  // pesan jujur.
  useEffect(() => {
    let cancelled = false
    fetchStudentCommunitySummary(userId)
      .then((s) => {
        if (!cancelled) setCommunitySummary(s)
      })
      .catch(() => {
        if (!cancelled) setCommunitySummaryFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [userId])
  const upcomingEvents = useMemo(() => {
    return events
      .filter((e) => e.starts_at && new Date(e.starts_at).getTime() >= now)
      .sort((a, b) => (a.starts_at ?? '').localeCompare(b.starts_at ?? ''))
      .slice(0, 3)
  }, [events, now])

  const doneCount = (courseId: string): number =>
    progress.filter((p) => p.status === 'completed' && lessonCourse.get(p.lesson_id) === courseId)
      .length

  // Progress Belajar (data asli): lesson selesai / total lesson di semua
  // course yang diikuti. Ring disembunyikan bila siswa belum punya
  // enrollment; "—" bila course yang diikuti belum punya materi.
  const RING_CIRC = 2 * Math.PI * 42
  const totalLessonsAll = enrolledIds.reduce(
    (n, id) => n + (lessonTotals.get(id) ?? 0),
    0,
  )
  const doneAll = progress.filter(
    (p) =>
      p.status === 'completed' &&
      lessonCourse.get(p.lesson_id) !== undefined &&
      enrolledIdSet.has(lessonCourse.get(p.lesson_id) as string),
  ).length
  const progressPct =
    enrolledIds.length === 0 || totalLessonsAll === 0
      ? null
      : Math.round((doneAll / totalLessonsAll) * 100)

  return (
    <>
      <section className="dash-hero">
        <img
          src="./home-hero-cinematic.webp"
          alt="Pelajar dengan kamera di tripod di lokasi syuting"
          className="dash-hero-photo"
        />
        <div className="dash-hero-shade" aria-hidden="true" />
        <div className="dash-hero-accent" aria-hidden="true" />
        <div className="dash-hero-content">
          <h1>{firstName ? `Halo, ${firstName}!` : 'Halo!'}</h1>
          <p>{heroSub}</p>
          <div className="dash-hero-actions">
            <Link to="/akademi" className="btn-mint">
              Lanjut Belajar →
            </Link>
            <Link to="/proyek" className="btn btn-outline-light">
              Cari Proyek &amp; Kru
            </Link>
          </div>
          {myCourses.length === 0 && (
            <p className="hero-note">
              Kamu belum mengikuti kursus. Mulai dari{' '}
              <Link to="/akademi">katalog Akademi</Link>, semua kursus inti gratis.
            </p>
          )}
        </div>
      </section>

      <nav className="quick-grid" aria-label="Jalan pintas">
        <Link to="/akademi/perkenalan" className="quick-tile">
          <Icon name="academy" size={24} />
          Kursus Saya
        </Link>
        <Link to="/tenggat" className="quick-tile">
          <Icon name="fileText" size={24} />
          Tugas
        </Link>
        <Link to="/nilai" className="quick-tile">
          <Icon name="chart" size={24} />
          Nilai
        </Link>
        <Link to="/pustaka" className="quick-tile">
          <Icon name="library" size={24} />
          Materi
        </Link>
        <Link to="/komunitas/perkenalan" className="quick-tile">
          <Icon name="community" size={24} />
          Komunitas
        </Link>
        <Link to="/acara" className="quick-tile">
          <Icon name="event" size={24} />
          Acara
        </Link>
        <Link to="/portofolio" className="quick-tile">
          <Icon name="portfolio" size={24} />
          Portofolio
        </Link>
        <Link to="/profil" className="quick-tile">
          <Icon name="user" size={24} />
          Profil
        </Link>
      </nav>

      {enrolledIds.length > 0 && (
        <section className="ring-card" aria-label="Progress belajar">
          <div className="ring-wrap">
            <svg className="ring-svg" viewBox="0 0 96 96" aria-hidden="true">
              <circle className="ring-bg" cx="48" cy="48" r="42" />
              <circle
                className="ring-fg"
                cx="48"
                cy="48"
                r="42"
                strokeDasharray={RING_CIRC}
                strokeDashoffset={
                  progressPct === null ? RING_CIRC : RING_CIRC * (1 - progressPct / 100)
                }
              />
            </svg>
            <span className="ring-num">{progressPct === null ? '—' : `${progressPct}%`}</span>
          </div>
          <div className="ring-body">
            <h3>Progres Belajar</h3>
            <p>
              {progressPct === null
                ? 'Kursus yang kamu ikuti belum punya materi.'
                : `${doneAll} dari ${totalLessonsAll} materi selesai di ${enrolledIds.length} kursus.`}
            </p>
            {progressPct !== null && (
              <div
                className="progress-track"
                role="progressbar"
                aria-valuenow={progressPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Progress belajar: ${progressPct} persen`}
              >
                <div className="progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
            )}
          </div>
          <span className="ring-action">
            <Link to="/akademi" className="btn btn-ghost btn-small">
              Lihat Akademi →
            </Link>
          </span>
        </section>
      )}

      <section className="section">
        <div className="dash-section-head">
          <h2>Kursus Aktif</h2>
          <Link to="/akademi" className="dash-more">
            Lihat Semua →
          </Link>
        </div>
        {dataLoading ? (
          <p className="muted">Memuat progres kursus…</p>
        ) : myCourses.length === 0 ? (
          <div className="empty-card">
            <h3>Belum ada kursus aktif</h3>
            <p>Ikuti kursus pertamamu dari katalog Akademi.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {myCourses.map((c) => {
              const total = lessonTotals.get(c.id) ?? 0
              const done = doneCount(c.id)
              const pct = total > 0 ? Math.round((done / total) * 100) : 0
              return (
                <Link key={c.id} to={`/course/${c.id}`} className="dash-course">
                  <div className="dash-course-cover">
                    {c.cover_url ? (
                      <img src={c.cover_url} alt="" />
                    ) : (
                      <Icon name="film" size={32} />
                    )}
                    <span className="dash-course-status">
                      {pct === 100 ? 'Selesai' : 'Aktif'}
                    </span>
                  </div>
                  <div className="dash-course-body">
                    <h3>{c.title}</h3>
                    <p className="dash-course-meta">
                      {done} dari {total} materi
                    </p>
                    <div
                      className="progress-track"
                      role="progressbar"
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`Progres ${c.title}: ${pct} persen`}
                    >
                      <div className="progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <span className="dash-course-play">
                    <Icon name="play" size={20} />
                  </span>
                </Link>
              )
            })}
          </div>
        )}
      </section>

      {/* Student Community (Fase 2, migrasi 063) — ruang resmi siswa +
          mentor + admin; aktivitas terbaru + diskusi baru + unread. */}
      <section className="section">
        <div className="dash-section-head">
          <h2>Komunitas Siswa</h2>
        </div>
        {communitySummaryFailed ? (
          <p className="muted">
            Ringkasan komunitas belum bisa dimuat — komunitas siswa belum aktif di server.
          </p>
        ) : !communitySummary ? (
          <p className="muted">Memuat ringkasan komunitas…</p>
        ) : !communitySummary.communityId ? (
          <p className="muted">Ruang resmi Komunitas Siswa belum diaktifkan oleh admin.</p>
        ) : (
          <>
            <p>
              {communitySummary.newCount > 0
                ? `${communitySummary.newCount} diskusi baru 7 hari terakhir.`
                : 'Belum ada diskusi baru 7 hari terakhir.'}
              {communitySummary.unread > 0
                ? ` ${communitySummary.unread} balasan/mention belum dibaca.`
                : ''}
            </p>
            {communitySummary.latest ? (
              <p
                className="muted"
                style={{
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
                title={`${communitySummary.latest.authorName}: ${
                  communitySummary.latest.title ?? communitySummary.latest.body
                }`}
              >
                Terakhir dari {communitySummary.latest.authorName} ·{' '}
                {fmtDate(communitySummary.latest.createdAt)}:{' '}
                {communitySummary.latest.title ??
                  communitySummary.latest.body.slice(0, 120)}
                {!communitySummary.latest.title &&
                communitySummary.latest.body.length > 120
                  ? '…'
                  : ''}
              </p>
            ) : (
              <p className="muted">Belum ada postingan di komunitas.</p>
            )}
          </>
        )}
        <p>
          <Link
            to={
              communitySummary?.communityId
                ? `/komunitas/${communitySummary.communityId}`
                : '/komunitas'
            }
            className="btn btn-primary"
          >
            Buka Komunitas Siswa
          </Link>
        </p>
      </section>

      {latestAnnouncement && (
        <Link to="/pengumuman" className="announce-banner">
          <span className="announce-icon">
            <Icon name="announcement" size={24} />
          </span>
          <span className="announce-body">
            <strong>{latestAnnouncement.title}</strong>
            {latestExcerpt && <span>{latestExcerpt}</span>}
          </span>
          <span className="announce-chevron">
            <Icon name="chevronRight" size={20} />
          </span>
        </Link>
      )}

      <section className="section">
        <div className="dash-section-head">
          <h2>Rekomendasi Untukmu</h2>
          <Link to="/akademi" className="dash-more">
            Lihat Semua →
          </Link>
        </div>
        {recommendations.length === 0 ? (
          <p className="empty">Tidak ada rekomendasi saat ini.</p>
        ) : (
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {recommendations.map((r) => {
              // Kartu rekomendasi memakai treatment kartu kursus dashboard:
              // thumbnail asli, judul, meta, tombol putar/chevron. Alasan
              // (reason) menjelaskan kenapa direkomendasikan — skor angka
              // internal tidak ditampilkan karena tidak bermakna bagi siswa.
              const course = r.kind === 'course' ? courseById.get(r.id) : undefined
              const cover =
                course?.cover_url ??
                (r.kind === 'course' ? courseIllustration(r.id) : null)
              const week = r.kind === 'course' ? rpsWeekLabel(r.id) : null
              const meta =
                r.kind === 'course'
                  ? [week, course?.category ?? 'Kursus'].filter(Boolean).join(' · ')
                  : 'Proyek mencari kru'
              return (
                <Link key={`${r.kind}-${r.id}`} to={r.to} className="dash-course">
                  <div className="dash-course-cover">
                    {cover ? (
                      <img src={cover} alt="" loading="lazy" />
                    ) : (
                      <Icon name={r.kind === 'course' ? 'film' : 'crew'} size={32} />
                    )}
                  </div>
                  <div className="dash-course-body">
                    <h3>{r.title}</h3>
                    <p className="dash-course-meta">{meta}</p>
                    <p className="dash-course-meta">{r.reason}</p>
                  </div>
                  <span className="dash-course-play">
                    <Icon name={r.kind === 'course' ? 'play' : 'chevronRight'} size={20} />
                  </span>
                </Link>
              )
            })}
          </div>
        )}
      </section>

      <section className="section">
        <h2>Umpan balik Terbaru</h2>
        {dataLoading ? (
          <p className="muted">Memuat umpan balik…</p>
        ) : feedback.length === 0 ? (
          <div className="empty-card">
            <h3>Belum ada umpan balik</h3>
            <p>Umpan balik dan nilai dari mentor akan muncul di sini setelah tugasmu dinilai.</p>
          </div>
        ) : (
          <ul className="discussion-list">
            {feedback.map((s) => (
              <li key={s.id} className="discussion-item">
                <p className="discussion-meta">
                  {assignmentById.get(s.assignment_id)?.title ?? 'Tugas'}
                  {s.score !== null ? ` · Nilai ${s.score}` : ''} ·{' '}
                  {fmtDate(s.graded_at ?? s.submitted_at)}
                </p>
                <p>{s.feedback}</p>
                <p>
                  <Link to={`/tugas/${s.assignment_id}`}>Lihat tugas →</Link>
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="section">
        <h2>Tugas &amp; Tenggat</h2>
        {dataLoading ? (
          <p className="muted">Memuat tugas…</p>
        ) : tasks.length === 0 ? (
          <div className="empty-card">
            <h3>Tidak ada tugas</h3>
            <p>Tugas dari kursus yang kamu ikuti akan tampil di sini.</p>
          </div>
        ) : (
          <ul className="discussion-list">
            {tasks.map((a) => {
              const courseId = a.lesson_id ? lessonCourse.get(a.lesson_id) : undefined
              const course = courseId ? courseById.get(courseId) : undefined
              return (
                <li key={a.id} className="discussion-item">
                  <p className="discussion-meta">
                    {course ? `${course.title} · ` : ''}
                    {a.due_date ? `Tenggat ${fmtDateOnly(a.due_date)}` : 'Tanpa tenggat'}
                  </p>
                  <h3>{a.title}</h3>
                  {a.description && <p>{a.description}</p>}
                  <p>
                    <Link to={`/tugas/${a.id}`}>Kerjakan tugas →</Link>
                  </p>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="section">
        <h2>Proyekku &amp; Rekrutmen Kru</h2>
        {dataLoading ? (
          <p className="muted">Memuat proyek…</p>
        ) : myProjects.length === 0 && openCrew.length === 0 ? (
          <p className="empty">
            Belum ada proyek atau panggilan kru.{' '}
            <Link to="/proyek">Lihat Proyek</Link>
          </p>
        ) : (
          <ul className="discussion-list">
            {myProjects.map((p) => (
              <li key={p.id} className="discussion-item">
                <p className="discussion-meta">
                  Proyekku
                  {schoolName(p.school_id) ? ` · ${schoolName(p.school_id)}` : ''}
                </p>
                <h3>{p.title}</h3>
                {p.description && <p>{p.description}</p>}
                <p>
                  <Link to={`/proyek/${p.id}`}>Lihat Proyek →</Link>
                </p>
              </li>
            ))}
            {openCrew.map((p) => (
              <li key={`crew-${p.id}`} className="discussion-item">
                <p className="discussion-meta">
                  Sedang mencari kru
                  {schoolName(p.school_id) ? ` · ${schoolName(p.school_id)}` : ''}
                </p>
                <h3>{p.title} sedang mencari kru</h3>
                {p.description && <p>{p.description}</p>}
                <p>
                  <Link to={`/proyek/${p.id}`}>Lihat Proyek →</Link>
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="section">
        <div className="dash-section-head">
          <h2>Acara Mendatang</h2>
          <Link to="/acara" className="dash-more">
            Lihat Semua →
          </Link>
        </div>
        {dataLoading ? (
          <p className="muted">Memuat acara…</p>
        ) : upcomingEvents.length === 0 ? (
          <p className="empty">Belum ada acara mendatang.</p>
        ) : (
          <ul className="discussion-list">
            {upcomingEvents.map((e) => (
              <li key={e.id} className="discussion-item">
                <p className="discussion-meta">
                  {e.starts_at ? fmtDate(e.starts_at) : ''}
                  {e.location ? ` · ${e.location}` : ''}
                </p>
                <h3>{e.title}</h3>
                {e.description && <p>{e.description}</p>}
                <p>
                  <Link to={`/acara/${e.id}`}>Lihat acara →</Link>
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

// --- Pembantu best-effort: kueri opsional gagal → nilai ganti, bukan crash.
async function safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn()
  } catch {
    return fallback
  }
}

// Status pengajuan mengampu dalam Bahasa Indonesia (bukan mentah "pending").
function claimStatusLabel(status: string): string {
  if (status === 'pending') return 'Menunggu persetujuan'
  if (status === 'approved') return 'Disetujui'
  if (status === 'rejected') return 'Ditolak'
  return status
}

// --- Dashboard mentor, seperti MentorHome di artefak ----------------------

interface MentorQueueRow {
  submission: Submission
  assignment: Assignment
  course: Course
  studentName: string
}

interface MentorCourseRow {
  course: Course
  students: number
  pending: number
}

interface MentorBookingRow {
  hour: OfficeHour
  booking: OfficeHourBooking
  studentName: string
}

// Ubin perkakas di Beranda mentor (10 Des 2026): tiap ubin punya judul,
// ikon, dan deskripsi — sebelumnya tiga tombol tanpa judul seksi ("Siswa",
// "Diskusi", "Analitik") + tombol "Lihat RPS (read-only)" muncul begitu saja.
const MENTOR_TOOLS: { to: string; icon: 'user' | 'message' | 'chart' | 'rps'; title: string; desc: string }[] = [
  { to: '/mentor/siswa', icon: 'user', title: 'Siswa', desc: 'Siswa di kursus yang kamu ampu.' },
  { to: '/mentor/diskusi', icon: 'message', title: 'Diskusi', desc: 'Diskusi dan forum kursusmu.' },
  { to: '/mentor/analitik', icon: 'chart', title: 'Analitik', desc: 'Performa dan progres kursus.' },
  { to: '/rps', icon: 'rps', title: 'Lihat RPS', desc: 'Rencana pembelajaran semester (hanya baca).' },
]

function MentorHome(props: {
  userId: string
  profileName: string
  courses: Course[]
  announcements: Announcement[] | null
}) {
  const { userId, profileName, courses, announcements } = props
  const [rows, setRows] = useState<MentorCourseRow[]>([])
  const [queue, setQueue] = useState<MentorQueueRow[]>([])
  const [pendingTotal, setPendingTotal] = useState(0)
  const [graded, setGraded] = useState<MentorQueueRow[]>([])
  const [unassigned, setUnassigned] = useState<Course[]>([])
  const [claims, setClaims] = useState<CourseClaim[]>([])
  const [bookings, setBookings] = useState<MentorBookingRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [claimingId, setClaimingId] = useState<string | null>(null)
  // Ringkasan Ruang Komunikasi Mentor (Fase 1, migrasi 060/061).
  const [groupSummary, setGroupSummary] = useState<MentorGroupSummary | null>(null)
  const [groupSummaryFailed, setGroupSummaryFailed] = useState(false)
  // Ringkasan Student Community (Fase 2, migrasi 063).
  const [communitySummary, setCommunitySummary] = useState<StudentCommunitySummary | null>(null)
  const [communitySummaryFailed, setCommunitySummaryFailed] = useState(false)

  async function load() {
    try {
      const mine = courses.filter((c) => c.mentor_id === userId)
      // LB1: klaim mengampu + office hours TIDAK bergantung pada rantai
      // statistik course (enrollment → lesson → tugas → antrean) — keduanya
      // diluncurkan BERSAMAAN dengan rantai itu, bukan sesudahnya.
      // Sebelumnya ~9 round-trip berjalan berurutan dan Mentor Workspace
      // stuck di "Memuat…" ±10 detik; kini hanya rantai terpanjang yang
      // menentukan waktu muat.
      const claimsP = safe(
        async () => {
          const { data } = await supabase
            .from('course_claims')
            .select('*')
            .eq('mentor_id', userId)
            .order('created_at', { ascending: false })
          return (data ?? []) as CourseClaim[]
        },
        [] as CourseClaim[],
      )
      const hoursP = (async () => {
        const hours = await safe(
          async () => {
            const { data } = await supabase
              .from('office_hours')
              .select('*')
              .eq('mentor_id', userId)
            return (data ?? []) as OfficeHour[]
          },
          [] as OfficeHour[],
        )
        if (hours.length === 0) return [] as MentorBookingRow[]
        const bRows = await safe(
          async () => {
            const { data } = await supabase
              .from('office_hour_bookings')
              .select('*')
              .in(
                'office_hour_id',
                hours.map((h) => h.id),
              )
              .eq('status', 'booked')
            return (data ?? []) as OfficeHourBooking[]
          },
          [] as OfficeHourBooking[],
        )
        const hourById = new Map(hours.map((h) => [h.id, h]))
        const now = Date.now()
        const upcoming = bRows
          .map((b) => ({ hour: hourById.get(b.office_hour_id), booking: b }))
          .filter(
            (
              x,
            ): x is { hour: OfficeHour; booking: OfficeHourBooking } =>
              !!x.hour &&
              !!x.hour.starts_at &&
              new Date(x.hour.starts_at).getTime() >= now,
          )
          .sort((a, b) => (a.hour.starts_at ?? '').localeCompare(b.hour.starts_at ?? ''))
          .slice(0, 3)
        const bNames = await fetchProfileNames(
          upcoming.map((x) => x.booking.user_id),
        ).catch(() => new Map<string, string>())
        return upcoming.map((x) => ({
          hour: x.hour,
          booking: x.booking,
          studentName: bNames.get(x.booking.user_id) ?? 'Siswa',
        }))
      })()
      // Semua course mentor dimuat paralel (bukan satu per satu): enrollment,
      // lesson, assignment, dan submission menunggu dinilai diambil dalam
      // query batch, lalu dihitung per course di JS.
      const courseIds = mine.map((c) => c.id)
      const [enrAll, lessonsPerCourse] = await Promise.all([
        courseIds.length
          ? supabase.from('enrollments').select('course_id').in('course_id', courseIds)
          : Promise.resolve({ data: [] as { course_id: string }[] }),
        Promise.all(
          mine.map(async (course) => ({
            courseId: course.id,
            lessons: await fetchCourseLessons(course.id).catch(() => [] as Lesson[]),
          })),
        ),
      ])
      const studentsByCourse = new Map<string, number>()
      for (const e of (enrAll.data ?? []) as { course_id: string }[]) {
        studentsByCourse.set(e.course_id, (studentsByCourse.get(e.course_id) ?? 0) + 1)
      }
      const lessonIds = lessonsPerCourse.flatMap((x) => x.lessons.map((l) => l.id))
      const courseByLesson = new Map<string, string>()
      for (const x of lessonsPerCourse) {
        for (const l of x.lessons) courseByLesson.set(l.id, x.courseId)
      }
      const assignmentCourse = new Map<string, { assignment: Assignment; course: Course }>()
      const courseById = new Map(mine.map((c) => [c.id, c]))
      let pendingByCourse = new Map<string, number>()
      if (lessonIds.length > 0) {
        const assigns = await safe(
          async () => {
            const { data } = await supabase
              .from('assignments')
              .select('*')
              .in('lesson_id', lessonIds)
            return (data ?? []) as Assignment[]
          },
          [] as Assignment[],
        )
        for (const a of assigns) {
          const course = courseById.get(courseByLesson.get(a.lesson_id) ?? '')
          if (course) assignmentCourse.set(a.id, { assignment: a, course })
        }
        if (assigns.length > 0) {
          const { data: pendSubs } = await supabase
            .from('submissions')
            .select('assignment_id')
            .in('assignment_id', assigns.map((a) => a.id))
            .is('score', null)
          pendingByCourse = new Map<string, number>()
          for (const s of (pendSubs ?? []) as { assignment_id: string }[]) {
            const courseId = courseByLesson.get(
              assignmentCourse.get(s.assignment_id)?.assignment.lesson_id ?? '',
            )
            if (courseId) {
              pendingByCourse.set(courseId, (pendingByCourse.get(courseId) ?? 0) + 1)
            }
          }
        }
      }
      const out: MentorCourseRow[] = mine.map((course) => ({
        course,
        students: studentsByCourse.get(course.id) ?? 0,
        pending: pendingByCourse.get(course.id) ?? 0,
      }))
      setRows(out)
      setUnassigned(courses.filter((c) => !c.mentor_id))

      // Antrean penilaian (score null, terbaru dulu) + baru dinilai.
      const allAIds = [...assignmentCourse.keys()]
      if (allAIds.length > 0) {
        const [{ data: pend }, { data: grd }] = await Promise.all([
          supabase
            .from('submissions')
            .select('*')
            .in('assignment_id', allAIds)
            .is('score', null)
            .order('submitted_at', { ascending: false }),
          supabase
            .from('submissions')
            .select('*')
            .in('assignment_id', allAIds)
            .not('score', 'is', null)
            .not('graded_at', 'is', null)
            .order('graded_at', { ascending: false })
            .limit(4),
        ])
        const pendRows = (pend ?? []) as Submission[]
        const grdRows = (grd ?? []) as Submission[]
        const studentIds = [
          ...new Set([...pendRows, ...grdRows].map((s) => s.user_id)),
        ]
        const names = await fetchProfileNames(studentIds).catch(
          () => new Map<string, string>(),
        )
        const toRow = (s: Submission): MentorQueueRow | null => {
          const ac = assignmentCourse.get(s.assignment_id)
          if (!ac) return null
          return {
            submission: s,
            assignment: ac.assignment,
            course: ac.course,
            studentName: names.get(s.user_id) ?? 'Siswa',
          }
        }
        setPendingTotal(pendRows.length)
        setQueue(
          pendRows
            .map(toRow)
            .filter((r): r is MentorQueueRow => !!r)
            .slice(0, 4),
        )
        setGraded(grdRows.map(toRow).filter((r): r is MentorQueueRow => !!r))
      }

      // Klaim + pesanan mentoring sudah diluncurkan paralel di atas —
      // tinggal tunggu hasilnya bersamaan di akhir.
      const [cl, hourBookings] = await Promise.all([claimsP, hoursP])
      setClaims(cl)
      setBookings(hourBookings)
    } catch {
      setError('Gagal memuat Ruang Kerja Mentor. Coba muat ulang halaman.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, courses])

  // Ringkasan grup mentor dimuat terpisah dan TIDAK boleh merusak halaman:
  // bila migrasi 060/061 belum ada, kartu menampilkan pesan jujur.
  useEffect(() => {
    let cancelled = false
    fetchMentorGroupSummary(userId)
      .then((s) => {
        if (!cancelled) setGroupSummary(s)
      })
      .catch(() => {
        if (!cancelled) setGroupSummaryFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  // Ringkasan komunitas dimuat terpisah dan TIDAK boleh merusak halaman:
  // bila migrasi 063 belum ada / belum ada ruang resmi, kartu menampilkan
  // pesan jujur.
  useEffect(() => {
    let cancelled = false
    fetchStudentCommunitySummary(userId)
      .then((s) => {
        if (!cancelled) setCommunitySummary(s)
      })
      .catch(() => {
        if (!cancelled) setCommunitySummaryFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  async function handleClaim(courseId: string) {
    if (claimingId) return
    setClaimingId(courseId)
    setNotice(null)
    // Klaim yang ditolak boleh diajukan ulang (migrasi 022): baris yang
    // sama dikembalikan ke 'pending', bukan insert duplikat.
    const existing = claims.find((cl) => cl.course_id === courseId)
    if (existing?.status === 'rejected') {
      const { error: updErr } = await supabase.from('course_claims')
        .update({ status: 'pending' })
        .eq('id', existing.id)
      setClaimingId(null)
      if (updErr) {
        setNotice('Pengajuan gagal dikirim ulang. Coba lagi.')
        return
      }
      setNotice('Pengajuan mengampu dikirim ulang. Admin akan meninjau kembali.')
    } else {
      const { error: insErr } = await supabase.from('course_claims').insert({
        course_id: courseId,
        mentor_id: userId,
        status: 'pending',
      })
      setClaimingId(null)
      if (insErr) {
        setNotice(/duplicate|unique|23505/i.test(insErr.message)
          ? 'Pengajuan kamu masih menunggu persetujuan.'
          : 'Pengajuan gagal terkirim. Coba lagi.')
        return
      }
      setNotice(
        'Pengajuan mengampu terkirim. Setelah disetujui admin, kamu otomatis menjadi mentor kursus itu.',
      )
    }
    const { data } = await supabase
      .from('course_claims')
      .select('*')
      .eq('mentor_id', userId)
      .order('created_at', { ascending: false })
    setClaims((data ?? []) as CourseClaim[])
  }

  if (loading) return <p className="muted">Memuat Ruang Kerja Mentor…</p>
  if (error) return <p className="error-box">{error}</p>

  const firstName = profileName.trim().split(/\s+/)[0] || 'Mentor'
  const totalStudents = rows.reduce((n, r) => n + r.students, 0)
  // Bila ketiga blok bawah kosong sekaligus, tampilkan satu baris ringkas
  // saja — tiga h3 + tiga baris kosong berurutan membuat bawah halaman
  // terasa mati (round 2). Pengumuman null = gagal dimuat, bukan kosong,
  // jadi tetap tampilkan blok per-bagian bila itu terjadi.
  const activityEmpty =
    unassigned.length === 0 &&
    graded.length === 0 &&
    bookings.length === 0 &&
    announcements !== null &&
    announcements.length === 0

  return (
    <div className="admin-home">
      {/* Hero ramping gaya Beranda Admin (10 Des 2026, round 2): foto
          screening kembali seperti AdminHome — hero navy polos tanpa foto
          terlihat seperti slab kosong. Satu baris ringkasan, dua tombol aksi. */}
      <section className="admin-home-hero">
        <img
          src="./home-hero-screening.webp"
          alt="Pemutaran film malam di lapangan dengan layar besar"
          className="dash-hero-photo"
        />
        <div className="dash-hero-shade" aria-hidden="true" />
        <div className="dash-hero-accent" aria-hidden="true" />
        <div className="dash-hero-content" style={{ maxWidth: '34rem' }}>
          <p className="admin-home-hero-eyebrow">RUANG KERJA MENTOR</p>
          <h1 className="admin-home-hero-title">Halo, {firstName}!</h1>
          <div style={{ marginBottom: '0.75rem' }}>
            <span className="pill-active">Mentor</span>
          </div>
          <p className="admin-home-hero-sub">
            <span style={{ whiteSpace: 'nowrap' }}>{rows.length} kursus diampu</span>
            {' · '}
            <span style={{ whiteSpace: 'nowrap' }}>{totalStudents} siswa</span>
            {' · '}
            <span style={{ whiteSpace: 'nowrap' }}>
              {pendingTotal} tugas menunggu dinilai
            </span>
          </p>
          <div className="admin-home-hero-actions">
            <Link to="/mentor/penilaian" className="btn btn-primary">
              Buka Antrean Penilaian
            </Link>
            <Link to="/mentor/course-builder" className="btn btn-hero-secondary">
              Penyusun Kursus
            </Link>
          </div>
        </div>
      </section>

      {notice && <p className="notice-box">{notice}</p>}

      {/* Ringkasan Aktivitas — kartu angka polos (bukan tautan): tombol
          aksi untuk ketiga angka ini sudah ada di hero dan di seksi
          Layanan Mentor, jadi tautan di dalam kartu hanya duplikasi. */}
      <section className="admin-home-stats stats-3" aria-label="Ringkasan aktivitas">
        <div className="admin-home-stat">
          <span className="admin-home-stat-num">{rows.length}</span>
          <span className="admin-home-stat-label">Kursus diampu</span>
          <span className="admin-home-stat-sub">Semester 1 · Dasar-Dasar Perfilman</span>
        </div>
        <div className="admin-home-stat">
          <span className="admin-home-stat-num">{totalStudents}</span>
          <span className="admin-home-stat-label">Total siswa</span>
          <span className="admin-home-stat-sub">di semua kursus yang kamu ampu</span>
        </div>
        <div className="admin-home-stat">
          <span className="admin-home-stat-num">{pendingTotal}</span>
          <span className="admin-home-stat-label">Tugas menunggu dinilai</span>
          <span className="admin-home-stat-sub">di semua kursus yang kamu ampu</span>
        </div>
      </section>

      {/* Ruang Komunikasi Mentor (Fase 1, migrasi 060/061) — grup resmi
          admin + mentor; ringkasan unread + pesan terakhir. */}
      <section className="section">
        <div className="dash-section-head">
          <h2>Ruang Komunikasi Mentor</h2>
        </div>
        {/* Ringkasan dimuat diam-diam: bila belum tiba, seksi hanya
            menampilkan tombol — satu state loading saja (di tingkat
            halaman), tanpa teks "Memuat…" kedua. */}
        {groupSummaryFailed ? (
          <p className="muted">
            Ringkasan grup belum bisa dimuat — grup chat mentor belum aktif di server.
          </p>
        ) : groupSummary ? (
          <>
            <p>
              {groupSummary.unread > 0
                ? `${groupSummary.unread} pesan belum dibaca.`
                : 'Semua pesan sudah dibaca.'}
            </p>
            {groupSummary.latest ? (
              <p className="muted">
                Terakhir dari {groupSummary.latest.senderName} ·{' '}
                {fmtDate(groupSummary.latest.createdAt)}: {groupSummary.latest.body.slice(0, 120)}
                {groupSummary.latest.body.length > 120 ? '…' : ''}
              </p>
            ) : (
              <p className="muted">Belum ada pesan di grup.</p>
            )}
          </>
        ) : null}
        <p>
          <Link to="/komunitas-mentor" className="btn btn-primary">
            Buka Ruang Komunikasi Mentor
          </Link>
        </p>
      </section>

      {/* Student Community (Fase 2, migrasi 063) — ruang resmi siswa +
          mentor + admin; aktivitas terbaru + diskusi baru + unread. */}
      <section className="section">
        <div className="dash-section-head">
          <h2>Komunitas Siswa</h2>
        </div>
        {communitySummaryFailed ? (
          <p className="muted">
            Ringkasan komunitas belum bisa dimuat — komunitas siswa belum aktif di server.
          </p>
        ) : !communitySummary ? null : !communitySummary.communityId ? (
          <p className="muted">Ruang resmi Komunitas Siswa belum diaktifkan oleh admin.</p>
        ) : (
          <>
            <p>
              {communitySummary.newCount > 0
                ? `${communitySummary.newCount} diskusi baru 7 hari terakhir.`
                : 'Belum ada diskusi baru 7 hari terakhir.'}
              {communitySummary.unread > 0
                ? ` ${communitySummary.unread} balasan/mention belum dibaca.`
                : ''}
            </p>
            {communitySummary.latest ? (
              <p
                className="muted"
                style={{
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
                title={`${communitySummary.latest.authorName}: ${
                  communitySummary.latest.title ?? communitySummary.latest.body
                }`}
              >
                Terakhir dari {communitySummary.latest.authorName} ·{' '}
                {fmtDate(communitySummary.latest.createdAt)}:{' '}
                {communitySummary.latest.title ??
                  communitySummary.latest.body.slice(0, 120)}
                {!communitySummary.latest.title &&
                communitySummary.latest.body.length > 120
                  ? '…'
                  : ''}
              </p>
            ) : (
              <p className="muted">Belum ada postingan di komunitas.</p>
            )}
          </>
        )}
        <p>
          <Link
            to={
              communitySummary?.communityId
                ? `/komunitas/${communitySummary.communityId}`
                : '/komunitas'
            }
            className="btn btn-primary"
          >
            Buka Komunitas Siswa
          </Link>
        </p>
      </section>

      <section className="section">
        <div className="dash-section-head">
          <h2>Kursus Anda</h2>
        </div>
        {rows.length === 0 ? (
          <p className="empty">
            Kamu belum mengampu kursus apa pun. Ajukan kursus tanpa mentor di bawah.
          </p>
        ) : (
          <ul className="list course-grid">
            {rows.map((r) => (
              <li key={r.course.id} className="list-row">
                <div className="list-row-main">
                  <p className="list-row-title">
                    <Link to={`/mentor/course/${r.course.id}`}>{r.course.title}</Link>
                  </p>
                  <p className="muted" style={{ margin: '0.25rem 0 0' }}>
                    {r.students} siswa • {r.pending} tugas menunggu penilaian
                  </p>
                </div>
                {/* (D26) Buku Nilai per course menempel di barisnya sendiri —
                    sebelumnya tautan "Grade Book →" melayang di celah antar
                    kartu tanpa menempel ke kartu mana pun. */}
                <Link
                  to={`/course/${r.course.id}/gradebook`}
                  style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                >
                  Buku Nilai →
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="section" aria-label="Layanan mentor">
        <div className="dash-section-head">
          <h2>Layanan Mentor</h2>
        </div>
        <div className="admin-home-shortcuts tools-4">
          {MENTOR_TOOLS.map((t) => (
            <Link key={t.to} to={t.to} className="admin-home-shortcut">
              <span
                className="admin-home-shortcut-title"
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              >
                <Icon name={t.icon} size={20} />
                {t.title}
              </span>
              <span className="admin-home-shortcut-desc">{t.desc}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="dash-section-head">
          <h2>Antrean Penilaian Terbaru</h2>
        </div>
        {queue.length === 0 ? (
          <p className="empty">Tidak ada tugas yang menunggu penilaian.</p>
        ) : (
          <ul className="list">
            {queue.map((row) => (
              <li key={row.submission.id} className="task-card">
                <span className="task-icon">
                  <Icon name="fileText" size={24} />
                </span>
                <div className="task-body">
                  <h3>
                    <Link to="/mentor/penilaian">{row.assignment.title}</Link>
                  </h3>
                  <p>
                    {row.course.title} · {row.studentName} ·{' '}
                    {fmtDate(row.submission.submitted_at)}
                  </p>
                  <p
                    style={{
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {row.submission.content ?? '—'}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Tiga seksi kosong berurutan digabung jadi satu area ringkas
          (10 Des 2026): "Kursus Tanpa Pengampu", "Baru Dinilai", dan
          "Pengumuman" masing-masing hanya satu baris kosong — ditumpuk
          bertiga, bawah halaman terasa mati. Fungsi tiap blok tetap utuh
          (tombol ajukan mengampu, daftar baru dinilai, daftar pengumuman). */}
      <section className="section">
        <div className="dash-section-head">
          <h2>Aktivitas &amp; Pengumuman</h2>
        </div>
        {activityEmpty ? (
          <p className="muted">
            Belum ada aktivitas — tidak ada kursus tanpa mentor, tugas yang baru
            dinilai, atau pengumuman baru.
          </p>
        ) : (
          <>
        <h3>Kursus Tanpa Pengampu</h3>
        {unassigned.length === 0 ? (
          <p className="muted">Tidak ada kursus tanpa mentor saat ini.</p>
        ) : (
          <ul className="list">
            {unassigned.map((c) => {
              const claim = claims.find((cl) => cl.course_id === c.id)
              return (
                <li key={c.id} className="list-row">
                  <span>{c.title}</span>
                  <span>
                    {claim ? (
                      claim.status === 'rejected' ? (
                        <>
                          <span className="muted">
                            Pengajuan: Ditolak
                            {claim.decision_note ? `: ${claim.decision_note}` : ''}
                          </span>{' '}
                          <button
                            type="button"
                            className="btn btn-ghost btn-small"
                            disabled={claimingId === c.id}
                            onClick={() => void handleClaim(c.id)}
                          >
                            {claimingId === c.id ? 'Mengajukan…' : 'Ajukan Lagi'}
                          </button>
                        </>
                      ) : (
                        <span className="muted">
                          Pengajuan: {claimStatusLabel(claim.status)}
                        </span>
                      )
                    ) : (
                      <button
                        type="button"
                        className="btn btn-ghost btn-small"
                        disabled={claimingId === c.id}
                        onClick={() => void handleClaim(c.id)}
                      >
                        {claimingId === c.id ? 'Mengajukan…' : 'Ajukan untuk Mengampu'}
                      </button>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
        )}

        <h3 style={{ marginTop: '1.25rem' }}>Baru Dinilai</h3>
        {graded.length === 0 ? (
          <p className="muted">Belum ada tugas yang kamu nilai.</p>
        ) : (
          <ul className="discussion-list">
            {graded.map((row) => (
              <li key={row.submission.id} className="discussion-item">
                <p className="discussion-meta">
                  {row.course.title} · {row.assignment.title} · {row.studentName}
                  {row.submission.score !== null ? ` · Nilai ${row.submission.score}` : ''} ·{' '}
                  {fmtDate(row.submission.graded_at ?? row.submission.submitted_at)}
                </p>
                <p>{row.submission.feedback ?? '—'}</p>
              </li>
            ))}
          </ul>
        )}

        {bookings.length > 0 && (
          <>
            <h3 style={{ marginTop: '1.25rem' }}>Pesanan Mentoring Berikutnya</h3>
            <ul className="discussion-list">
              {bookings.map((b) => (
                <li key={b.booking.id} className="discussion-item">
                  <p className="discussion-meta">
                    {b.hour.starts_at ? fmtDate(b.hour.starts_at) : ''}
                  </p>
                  <h3>{b.hour.title}</h3>
                  <p>{b.studentName}</p>
                  <p>
                    <Link to="/jam-kantor">Lihat Jam Konsultasi →</Link>
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            gap: '1rem',
            marginTop: '1.25rem',
          }}
        >
          <h3 style={{ margin: 0 }}>Pengumuman</h3>
          <Link to="/pengumuman" className="dash-more">
            Lihat Semua →
          </Link>
        </div>
        {announcements === null ? (
          <p className="muted">Pengumuman belum tersedia.</p>
        ) : announcements.length === 0 ? (
          <p className="muted">Belum ada pengumuman.</p>
        ) : (
          <ul className="discussion-list">
            {announcements.map((a) => (
              <li key={a.id} className="discussion-item">
                <p className="discussion-meta">
                  {a.scope === 'platform' ? 'Platform' : 'Kursus'} · {fmtDate(a.created_at)}
                </p>
                <h3>{a.title}</h3>
                {a.body && <p>{a.body}</p>}
              </li>
            ))}
          </ul>
        )}
          </>
        )}
      </section>
    </div>
  )
}

// --- Dashboard admin, seperti AdminHome di artefak -------------------------
// Beranda admin RINGKAS (redesign Des 2026): hero ramping + 4 kartu angka
// + 5 jalan pintas ke grup Admin Panel. Semua detail (lamaran mentor,
// klaim mengampu, verifikasi sekolah, laporan, aktivitas, pengumuman,
// statistik periode) hanya ada di /admin — tidak diduplikasi di sini.

const ADMIN_HOME_SHORTCUTS: { to: string; title: string; desc: string }[] = [
  { to: '/admin', title: 'Ringkasan', desc: 'Ringkasan dan antrean yang perlu tindakan.' },
  {
    to: '/admin/pengguna',
    title: 'Pengguna & Komunitas',
    desc: 'Pengguna, lamaran mentor, dan komunitas.',
  },
  { to: '/admin/rps', title: 'Akademi', desc: 'Kursus, modul, pelajaran, dan RPS.' },
  { to: '/admin/tiket', title: 'Dukungan', desc: 'Tiket bantuan dan laporan yang masuk.' },
  {
    to: '/admin/analitik',
    title: 'Laporan & Pengaturan',
    desc: 'Analitik, pengumuman, dan pengaturan platform.',
  },
]

function AdminHome(props: { profileName: string; courses: Course[] }) {
  const { profileName, courses } = props
  const [counts, setCounts] = useState({
    users: 0,
    siswa: 0,
    mentor: 0,
    admin: 0,
    schools: 0,
    pendingApps: 0,
    pendingClaims: 0,
    unverifiedSchools: 0,
  })
  const [usersError, setUsersError] = useState<string | null>(null)
  // B64 (K13): sumber data yang gagal dimuat — ditampilkan sebagai penanda
  // per sumber, bukan disamarkan sebagai angka 0.
  const [loadWarnings, setLoadWarnings] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    try {
      // fetch best-effort yang gagal TETAP dicatat sumbernya — fallback
      // dipakai untuk angka, tapi kegagalannya ditampilkan sebagai
      // penanda, bukan disamarkan sebagai 0.
      const failedSources: string[] = []
      async function tracked<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
        try {
          return await fn()
        } catch {
          failedSources.push(label)
          return fallback
        }
      }
      const [
        { data: profiles, error: profilesErr },
        appData,
        claimData,
        schoolTotals,
      ] = await Promise.all([
        supabase.from('profiles').select('id,role'),
        tracked('lamaran mentor', async () => fetchMentorApplications(), [] as MentorApplication[]),
        // Klaim mengampu: pola yang sama seperti AdminPage.tsx — tabel
        // 'course_claims', pending = status 'pending'. Bila query gagal
        // (mis. RLS), kartu klaim menampilkan "tidak dapat dimuat".
        tracked('klaim mengampu', async () => {
          const { data, error } = await supabase.from('course_claims').select('id,status')
          if (error) throw error
          return (data ?? []) as { id: string; status: string }[]
        }, [] as { id: string; status: string }[]),
        // K13: total sekolah dari hitung server (count exact) — panjang
        // array select('*') terpotong di 1000 baris oleh PostgREST dan
        // pernah membuat hero menampilkan "1000 sekolah".
        tracked('total sekolah', async () => fetchSchoolTotals(), {
          total: 0,
          verified: 0,
          unverified: 0,
        }),
      ])
      // Kegagalan memuat profil jangan disamarkan sebagai 0 pengguna.
      if (profilesErr) {
        setUsersError('Data pengguna gagal dimuat.')
        failedSources.push('pengguna')
      } else {
        setUsersError(null)
      }
      const profs = (profiles ?? []) as { id: string; role: string }[]
      const roleCounts = countUsersByRole(profs)
      setCounts({
        users: roleCounts.total,
        siswa: roleCounts.siswa,
        mentor: roleCounts.mentor,
        admin: roleCounts.admin,
        schools: schoolTotals.total,
        pendingApps: appData.filter((a) => a.status === 'pending').length,
        pendingClaims: claimData.filter((c) => c.status === 'pending').length,
        unverifiedSchools: schoolTotals.unverified,
      })
      // B64: tampilkan sumber data yang gagal dimuat sebagai penanda.
      setLoadWarnings(failedSources)
    } catch {
      setError('Gagal memuat Ringkasan SINEVERSE. Coba muat ulang halaman.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (loading) return <p className="muted">Memuat Ringkasan SINEVERSE…</p>
  if (error) return <p className="error-box">{error}</p>

  const firstName = profileName.trim().split(/\s+/)[0] || 'Admin'
  // Sumber gagal dimuat → kartunya menampilkan "tidak dapat dimuat",
  // bukan angka 0 palsu.
  const failed = (label: string) => loadWarnings.includes(label)

  return (
    <div className="admin-home">
      <section className="admin-home-hero">
        <img
          src="./home-hero-screening.webp"
          alt="Pemutaran film malam di lapangan dengan layar besar"
          className="dash-hero-photo"
        />
        <div className="dash-hero-shade" aria-hidden="true" />
        <div className="dash-hero-accent" aria-hidden="true" />
        <div className="dash-hero-content">
          <p className="admin-home-hero-eyebrow">ADMIN PANEL</p>
          <h1 className="admin-home-hero-title">Halo, {firstName}</h1>
          <p className="admin-home-hero-sub">
            {formatCountId(counts.users)} pengguna · {formatCountId(counts.schools)} sekolah ·{' '}
            {formatCountId(courses.length)} kursus
          </p>
          <div className="admin-home-hero-actions">
            <Link to="/admin" className="btn btn-primary">
              Buka Panel Admin
            </Link>{' '}
            <Link to="/?publik=1" className="btn btn-hero-secondary">
              Lihat Situs Publik
            </Link>
          </div>
        </div>
      </section>

      {usersError && <p className="error-box">{usersError}</p>}
      {loadWarnings.length > 0 && (
        <p className="error-box">
          Sebagian data gagal dimuat: {loadWarnings.join(', ')}. Kartu dari sumber tersebut
          menampilkan "tidak dapat dimuat" — coba muat ulang halaman.
        </p>
      )}

      <section className="admin-home-stats" aria-label="Ringkasan admin">
        <Link to="/admin/pengguna" className="admin-home-stat">
          <span className="admin-home-stat-num">
            {failed('pengguna') ? '—' : formatCountId(counts.users)}
          </span>
          <span className="admin-home-stat-label">Total Pengguna</span>
          <span className="admin-home-stat-sub">
            {failed('pengguna')
              ? 'tidak dapat dimuat'
              : `Siswa ${counts.siswa} · Mentor ${counts.mentor} · Admin ${counts.admin}`}
          </span>
        </Link>
        <Link to="/admin#lamaran-mentor" className="admin-home-stat">
          <span className="admin-home-stat-num">
            {failed('lamaran mentor') ? '—' : formatCountId(counts.pendingApps)}
          </span>
          <span className="admin-home-stat-label">Lamaran Mentor Menunggu</span>
          <span className="admin-home-stat-sub">
            {failed('lamaran mentor') ? 'tidak dapat dimuat' : 'Menunggu keputusan admin'}
          </span>
        </Link>
        <Link to="/admin#klaim-mengampu" className="admin-home-stat">
          <span className="admin-home-stat-num">
            {failed('klaim mengampu') ? '—' : formatCountId(counts.pendingClaims)}
          </span>
          <span className="admin-home-stat-label">Pengajuan Mengampu Menunggu</span>
          <span className="admin-home-stat-sub">
            {failed('klaim mengampu') ? 'tidak dapat dimuat' : 'Menunggu persetujuan admin'}
          </span>
        </Link>
        <Link to="/admin#verifikasi-sekolah" className="admin-home-stat">
          <span className="admin-home-stat-num">
            {failed('total sekolah') ? '—' : formatCountId(counts.unverifiedSchools)}
          </span>
          <span className="admin-home-stat-label">Sekolah Belum Terverifikasi</span>
          <span className="admin-home-stat-sub">
            {failed('total sekolah') ? 'tidak dapat dimuat' : 'Di direktori sekolah'}
          </span>
        </Link>
      </section>

      <section className="admin-home-shortcuts" aria-label="Jalan pintas Panel Admin">
        {ADMIN_HOME_SHORTCUTS.map((s) => (
          <Link key={s.to} to={s.to} className="admin-home-shortcut">
            <span className="admin-home-shortcut-title">{s.title}</span>
            <span className="admin-home-shortcut-desc">{s.desc}</span>
          </Link>
        ))}
      </section>
    </div>
  )
}
