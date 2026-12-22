// SINEVERSE, Katalog Akademi: 10 kursus dasar perfilman (data asli
// Supabase), chip kategori + pencarian. Nilai, tenggat, dan ujian
// dijangkau dari sini (bukan lagi menu utama), sesuai artefak.
//
// Siswa melihat pengantar "10 Kursus Dasar Perfilman" lalu kartu
// bergambar (Kursus Saya, Rekomendasi, Semua Kursus) — tanpa daftar
// bernomor 1-10 berisi nama mentor dan tanpa istilah semester/kuliah
// (15 Des 2026). Daftar bernomor tetap ada untuk admin (Progres
// Akademi) dan mentor (Pengajuan Mentor).
//
// Bagian data (22 Nov 2026): Kursus Saya (Aktif/Selesai dari
// enrollments + lesson_progress asli), Rekomendasi (course yang belum
// diambil, urutan RPS, maks 4), tab admin Aktif/Nonaktif, dan
// Pengajuan mentor (course_claims) — semuanya dari Supabase, tanpa
// angka buatan. Catatan: tabel courses tidak punya kolom status, jadi
// Aktif = sudah ada mentor (Siap Dimulai, Master Prompt §6),
// Nonaktif = belum ada mentor.
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import CourseCard from '../components/CourseCard'
import { useAuth } from '../context/AuthContext'
import { RPS_COURSE_ORDER, rpsWeekLabel } from '../lib/brand'
import {
  fetchCourseLessonCounts,
  fetchCourses,
  fetchProfileNames,
  supabase,
} from '../lib/supabase'
import {
  courseJenjang,
  filterCoursesForProfile,
  isSmpCourse,
  jenjangLabel,
  JENJANG_OPTIONS,
} from '../lib/jenjang'
import type { Course, Jenjang } from '../lib/types'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'
import { friendlyError } from '../lib/friendlyError'
import { PUBLIC_COURSES } from '../lib/publicCatalog'

const KURIKULUM_INTRO =
  '10 kursus, 20 minggu. Pilih satu untuk mulai.'

export default function AkademiPage() {
  const { user, profile, loading: authLoading } = useAuth()
  const [courses, setCourses] = useState<Course[]>([])
  const [mentorNames, setMentorNames] = useState<Map<string, string>>(new Map())
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string>('Semua')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Penanda muat awal katalog selesai — dipakai supaya pesan kosong tidak
  // sempat tampil saat daftar course masih dimuat (lihat "Semua Kursus").
  const [coursesLoaded, setCoursesLoaded] = useState(false)
  // Progres Academy (admin saja): per course jumlah siswa + lesson selesai.
  const [adminStats, setAdminStats] = useState<Map<
    string,
    { students: number; completed: number; total: number }
  > | null>(null)
  const [adminTotals, setAdminTotals] = useState({ enrollments: 0, completed: 0, withoutMentor: 0 })
  // Kursus Saya (siswa): enrollment + progres per course
  // (null = belum dimuat). Selesai = semua lesson course selesai.
  const [myEnrolledIds, setMyEnrolledIds] = useState<Set<string> | null>(null)
  const [myCourseProgress, setMyCourseProgress] = useState<Map<
    string,
    { done: number; total: number }
  > | null>(null)
  const [myTab, setMyTab] = useState<'aktif' | 'selesai'>('aktif')
  // Sertifikat kursus valid saya: gerbang antar-kursus Muda berurutan
  // (audit 22 Des 2026). Pendaftaran lama tidak dikunci (grandfather).
  const [myValidCertCourseIds, setMyValidCertCourseIds] = useState<Set<string> | null>(null)
  // Tab status course (admin): Aktif = ada mentor, Nonaktif = tanpa mentor.
  const [adminStatusTab, setAdminStatusTab] = useState<'semua' | 'aktif' | 'nonaktif'>('semua')
  // Filter jenjang kursus (admin, Fase 1 Sineas Cilik migrasi 090).
  const [adminJenjangTab, setAdminJenjangTab] = useState<'semua' | Jenjang>('semua')
  // Klaim mengampu saya per course (mentor saja; null = belum dimuat).
  const [myClaims, setMyClaims] = useState<Map<
    string,
    { status: string; decision_note: string | null }
  > | null>(null)
  // Jumlah pertemuan per course (RPC get_course_lesson_counts, migrasi
  // 165) untuk baris ringkas di kartu: "11 pertemuan • Minggu 1–2 •
  // Proyek akhir".
  const [lessonCounts, setLessonCounts] = useState<Map<string, number>>(new Map())

  const isSiswa = profile?.role === 'siswa'
  const isMentor = profile?.role === 'mentor'
  const isAdmin = profile?.role === 'admin'

  // Muat katalog HANYA setelah auth selesai dan ada user: query courses
  // sebagai anon mengembalikan 0 baris secara diam-diam (RLS), jadi fetch
  // saat sesi belum pulih akan menampilkan katalog kosong. Bila auth selesai
  // tanpa user, hentikan loading dan kosongkan katalog (tamu memang tidak
  // melihat katalog; jangan biarkan daftar course pengguna sebelumnya
  // tampil, dan jangan biarkan "Memuat course…" macet di Semua Kursus).
  useEffect(() => {
    if (authLoading) return
    if (!user) {
      setCourses([])
      setCoursesLoaded(true)
      setLoading(false)
      return
    }
    let cancelled = false
    fetchCourses()
      .then(async (data) => {
        if (cancelled) return
        setCourses(data)
        setCoursesLoaded(true)
        const mentorIds = data.map((c) => c.mentor_id).filter((id): id is string => !!id)
        if (mentorIds.length > 0) {
          const names = await fetchProfileNames(mentorIds).catch(() => new Map<string, string>())
          if (!cancelled) setMentorNames(names)
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(friendlyError(err, 'Gagal memuat kursus.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [authLoading, user?.id])

  // Progres Academy untuk admin: siswa, lesson selesai, dan total lesson
  // per course, dihitung dari enrollments + lesson_progress asli.
  // Hanya progres siswa dan mentor yang dihitung: sebuah lesson selesai
  // dihitung bila yang menyelesaikannya terdaftar di course itu (siswa)
  // atau mengampu course itu (mentor). Admin hanya memantau dan tidak
  // mengambil course, jadi aktivitas admin tidak masuk hitungan.
  useEffect(() => {
    if (!isAdmin || courses.length === 0) return
    let cancelled = false
    async function loadStats() {
      try {
        const [{ data: mods }, { data: less }, { data: enr }, { data: prog }] =
          await Promise.all([
            supabase.from('modules').select('id,course_id'),
            supabase.from('lessons').select('id,module_id'),
            supabase.from('enrollments').select('course_id,user_id'),
            supabase.from('lesson_progress').select('lesson_id,user_id,status'),
          ])
        if (cancelled) return
        const moduleCourse = new Map(
          ((mods ?? []) as { id: string; course_id: string }[]).map((m) => [m.id, m.course_id]),
        )
        const lessonCourse = new Map(
          ((less ?? []) as { id: string; module_id: string }[]).map((l) => [
            l.id,
            moduleCourse.get(l.module_id) ?? '',
          ]),
        )
        // Siapa terdaftar di course mana, dan siapa mentor tiap course.
        const enrolledSet = new Set(
          ((enr ?? []) as { course_id: string; user_id: string }[]).map(
            (e) => `${e.user_id}:${e.course_id}`,
          ),
        )
        const mentorByCourse = new Map(
          courses.map((c) => [c.id, c.mentor_id as string | null]),
        )
        const stats = new Map<string, { students: number; completed: number; total: number }>()
        for (const c of courses) stats.set(c.id, { students: 0, completed: 0, total: 0 })
        for (const l of (less ?? []) as { id: string; module_id: string }[]) {
          const cid = moduleCourse.get(l.module_id)
          const row = cid ? stats.get(cid) : undefined
          if (row) row.total += 1
        }
        for (const e of (enr ?? []) as { course_id: string }[]) {
          const row = stats.get(e.course_id)
          if (row) row.students += 1
        }
        let completedTotal = 0
        for (const p of (prog ?? []) as { lesson_id: string; user_id: string; status: string }[]) {
          if (p.status !== 'completed') continue
          const cid = lessonCourse.get(p.lesson_id)
          if (!cid) continue
          // Hanya hitung bila penyelesainya siswa terdaftar di course ini
          // atau mentor yang mengampu course ini (bukan admin).
          const isStudent = enrolledSet.has(`${p.user_id}:${cid}`)
          const isMentor = mentorByCourse.get(cid) === p.user_id
          if (!isStudent && !isMentor) continue
          const row = stats.get(cid)
          if (row) {
            row.completed += 1
            completedTotal += 1
          }
        }
        if (cancelled) return
        setAdminStats(stats)
        setAdminTotals({
          enrollments: (enr ?? []).length,
          completed: completedTotal,
          withoutMentor: courses.filter((c) => !c.mentor_id).length,
        })
      } catch {
        if (!cancelled) setAdminStats(new Map())
      }
    }
    void loadStats()
    return () => {
      cancelled = true
    }
  }, [isAdmin, courses])

  // Kursus Saya (siswa): enrollment saya + progres per course.
  // Baca modules/lessons langsung tetap sah di sini: progres hanya
  // ditampilkan untuk course yang saya ikuti (enrolled, migrasi 165);
  // course lain memang tidak mengembalikan baris dan tidak dipakai.
  // Lesson selesai dari lesson_progress untuk Muda dan Cilik:
  // progres Cilik disinkronkan server dari semua langkah pertemuan
  // (migrasi 212), bukan tugas saja (audit 22 Des 2026).
  useEffect(() => {
    if (!user || !isSiswa || courses.length === 0) return
    const uid = user.id
    let cancelled = false
    async function loadMine() {
      try {
        const [{ data: mods }, { data: less }, { data: enr }, { data: prog }, { data: certs }] =
          await Promise.all([
            supabase.from('modules').select('id,course_id'),
            supabase.from('lessons').select('id,module_id'),
            supabase.from('enrollments').select('course_id').eq('user_id', uid),
            supabase
              .from('lesson_progress')
              .select('lesson_id')
              .eq('user_id', uid)
              .eq('status', 'completed'),
            supabase
              .from('certificates')
              .select('course_id')
              .eq('user_id', uid)
              .eq('type', 'course')
              .eq('status', 'valid'),
          ])
        if (cancelled) return
        const moduleCourse = new Map(
          ((mods ?? []) as { id: string; course_id: string }[]).map((m) => [m.id, m.course_id]),
        )
        const completedLessonIds = new Set(
          ((prog ?? []) as { lesson_id: string }[]).map((p) => p.lesson_id),
        )
        const per = new Map<string, { done: number; total: number }>()
        for (const c of courses) per.set(c.id, { done: 0, total: 0 })
        for (const l of (less ?? []) as { id: string; module_id: string }[]) {
          const cid = moduleCourse.get(l.module_id)
          const row = cid ? per.get(cid) : undefined
          if (row) {
            row.total += 1
            if (completedLessonIds.has(l.id)) row.done += 1
          }
        }
        if (cancelled) return
        setMyEnrolledIds(
          new Set(((enr ?? []) as { course_id: string }[]).map((e) => e.course_id)),
        )
        setMyCourseProgress(per)
        setMyValidCertCourseIds(
          new Set(
            ((certs ?? []) as { course_id: string | null }[])
              .map((r) => r.course_id)
              .filter((x): x is string => Boolean(x)),
          ),
        )
      } catch {
        if (!cancelled) {
          setMyEnrolledIds(new Set())
          setMyCourseProgress(new Map())
          setMyValidCertCourseIds(new Set())
        }
      }
    }
    void loadMine()
    return () => {
      cancelled = true
    }
  }, [user?.id, isSiswa, courses, profile?.jenjang])

  // Jumlah pertemuan tiap course untuk kartu katalog. Migrasi 165:
  // modules/lessons hanya terbaca enrolled/pengampu/admin/founder, jadi
  // hitungan katalog diambil dari RPC get_course_lesson_counts (server
  // menyaring per katalog pemanggil) — siswa belum enrolled tetap
  // melihat "11 pertemuan" tanpa isi lesson terbuka. Gagal = kartu
  // tampil tanpa baris ringkas.
  useEffect(() => {
    if (courses.length === 0) return
    let cancelled = false
    async function loadCounts() {
      try {
        const counts = await fetchCourseLessonCounts()
        if (!cancelled) setLessonCounts(counts)
      } catch {
        // RPC belum ada (migrasi 165 belum diterapkan): hitung langsung
        // cara lama — sebelum 165 modules/lessons memang terbaca
        // katalog; sesudah 165 jalur ini hanya mengembalikan course
        // enrolled/pengampu, jadi tidak membocorkan apa pun.
        try {
          const [{ data: mods }, { data: less }] = await Promise.all([
            supabase.from('modules').select('id,course_id'),
            supabase.from('lessons').select('id,module_id'),
          ])
          if (cancelled) return
          const moduleCourse = new Map(
            ((mods ?? []) as { id: string; course_id: string }[]).map((m) => [m.id, m.course_id]),
          )
          const counts = new Map<string, number>()
          for (const l of (less ?? []) as { id: string; module_id: string }[]) {
            const cid = moduleCourse.get(l.module_id)
            if (cid) counts.set(cid, (counts.get(cid) ?? 0) + 1)
          }
          setLessonCounts(counts)
        } catch {
          // Baris ringkas opsional; katalog tetap tampil.
        }
      }
    }
    void loadCounts()
    return () => {
      cancelled = true
    }
  }, [courses])

  // Pengajuan mengampu saya per course (mentor saja): satu baris
  // course_claims terbaru per course — klaim ditolak yang diajukan
  // ulang memperbarui baris yang sama, jadi tidak ada duplikat.
  useEffect(() => {
    if (!user || !isMentor) return
    const uid = user.id
    let cancelled = false
    async function loadClaims() {
      try {
        const { data, error } = await supabase
          .from('course_claims')
          .select('course_id,status,decision_note,created_at')
          .eq('mentor_id', uid)
          .order('created_at', { ascending: false })
        if (error) throw error
        if (cancelled) return
        const map = new Map<string, { status: string; decision_note: string | null }>()
        for (const r of (data ?? []) as {
          course_id: string
          status: string
          decision_note: string | null
        }[]) {
          if (!map.has(r.course_id)) {
            map.set(r.course_id, { status: r.status, decision_note: r.decision_note })
          }
        }
        setMyClaims(map)
      } catch {
        if (!cancelled) setMyClaims(new Map())
      }
    }
    void loadClaims()
    return () => {
      cancelled = true
    }
  }, [user?.id, isMentor])

  // Mentor hanya melihat course yang diampunya; siswa dan admin melihat
  // semua course (admin memakai katalog di bawah Progres Academy).
  const myCourses = useMemo(
    () => courses.filter((c) => c.mentor_id === user?.id || c.is_co_teacher),
    [courses, user?.id],
  )
  // Mentor hanya melihat course yang diampunya. Siswa hanya melihat
  // kursus jenjangnya (Fase 1 Sineas Cilik: siswa SMP belum punya kursus
  // sampai kurikulum SMP rilis — keadaan kosong, bukan katalog SMA/SMK).
  // Admin melihat semua course (katalog di bawah Progres Academy).
  // Kursus yang sudah diambil siswa tidak disaring di sini — Kursus
  // Saya dibangun dari enrollment apa adanya.
  const visibleCourses = isMentor
    ? myCourses
    : isSiswa
      ? filterCoursesForProfile(courses, profile)
      : courses

  const categories = useMemo(() => {
    const cats = [...new Set(visibleCourses.map((c) => c.category ?? 'Lainnya'))]
    return ['Semua', ...cats]
  }, [visibleCourses])

  // 10 kursus dasar perfilman, dalam urutan RPS (bukan alfabetis).
  // Untuk siswa disaring jenjangnya: kesepuluh kursus ini adalah jalur
  // SMA/SMK, jadi siswa SMP tidak melihatnya (bagian kurikulum dan
  // rekomendasi ikut kosong, katalog menampilkan keadaan kosong SMP).
  const kurikulumCourses = useMemo(() => {
    const byId = new Map(courses.map((c) => [c.id, c]))
    const ordered = (RPS_COURSE_ORDER as readonly string[])
      .map((id) => byId.get(id))
      .filter((c): c is Course => !!c)
    return isSiswa ? filterCoursesForProfile(ordered, profile) : ordered
  }, [courses, isSiswa, profile])

  // Kursus Saya (siswa): course yang saya ambil, dalam urutan RPS
  // (courses sudah terurut RPS oleh fetchCourses). Selesai = semua
  // lesson course selesai dan course punya minimal 1 lesson; course
  // tanpa lesson tidak pernah dihitung selesai.
  const myCoursesList = useMemo(
    () => (myEnrolledIds ? courses.filter((c) => myEnrolledIds.has(c.id)) : []),
    [courses, myEnrolledIds],
  )
  const myActiveCourses = useMemo(
    () =>
      myCoursesList.filter((c) => {
        const p = myCourseProgress?.get(c.id)
        return !(p && p.total > 0 && p.done >= p.total)
      }),
    [myCoursesList, myCourseProgress],
  )
  const myDoneCourses = useMemo(
    () =>
      myCoursesList.filter((c) => {
        const p = myCourseProgress?.get(c.id)
        return !!p && p.total > 0 && p.done >= p.total
      }),
    [myCoursesList, myCourseProgress],
  )
  const myShownCourses = myTab === 'aktif' ? myActiveCourses : myDoneCourses

  // Rekomendasi (siswa): course kurikulum yang belum saya ambil,
  // urutan RPS, maks 4. Bagian disembunyikan bila tidak ada.
  // Kursus Muda berikutnya terkunci sampai sertifikat valid kursus
  // sebelumnya terbit (pendaftaran baru; pendaftaran lama tetap bisa
  // lanjut). Dipakai label kartu + urutan rekomendasi.
  const sequentialLocked = (c: Course): boolean => {
    if (!isSiswa || profile?.jenjang === 'smp') return false
    if (!myEnrolledIds || myEnrolledIds.has(c.id)) return false
    const idx = (RPS_COURSE_ORDER as readonly string[]).indexOf(c.id)
    if (idx <= 0 || myValidCertCourseIds === null) return false
    return !myValidCertCourseIds.has(RPS_COURSE_ORDER[idx - 1])
  }
  const sequentialLockNote = (c: Course): string | null => {
    if (!sequentialLocked(c)) return null
    const idx = (RPS_COURSE_ORDER as readonly string[]).indexOf(c.id)
    const prev = courses.find((x) => x.id === RPS_COURSE_ORDER[idx - 1])
    return `🔒 Terkunci berurutan — selesaikan dulu Kursus ${idx}${prev ? `: ${prev.title}` : ''} sampai sertifikatnya terbit.`
  }
  const recommendations = useMemo(
    () => {
      if (!myEnrolledIds) return []
      const belum = kurikulumCourses.filter((c) => !myEnrolledIds.has(c.id))
      const terbuka = belum.filter((c) => !sequentialLocked(c))
      return (terbuka.length > 0 ? terbuka : belum).slice(0, 4)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kurikulumCourses, myEnrolledIds, myValidCertCourseIds, profile?.jenjang],
  )

  // Course tanpa mentor (untuk Pengajuan mentor, mentor saja).
  const mentorlessCourses = useMemo(
    () => courses.filter((c) => !c.mentor_id),
    [courses],
  )

  // Hitungan tab status admin: Aktif = sudah ada mentor.
  const adminActiveCount = useMemo(
    () => courses.filter((c) => c.mentor_id).length,
    [courses],
  )
  const adminNonActiveCount = courses.length - adminActiveCount

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return visibleCourses.filter((c) => {
      if (isAdmin) {
        if (adminStatusTab === 'aktif' && !c.mentor_id) return false
        if (adminStatusTab === 'nonaktif' && c.mentor_id) return false
        if (adminJenjangTab !== 'semua' && !courseJenjang(c).includes(adminJenjangTab)) {
          return false
        }
      }
      if (category !== 'Semua' && (c.category ?? 'Lainnya') !== category) return false
      if (!q) return true
      const mentorName = c.mentor_id ? (mentorNames.get(c.mentor_id) ?? '') : ''
      return (
        c.title.toLowerCase().includes(q) ||
        (c.description ?? '').toLowerCase().includes(q) ||
        (c.category ?? '').toLowerCase().includes(q) ||
        mentorName.toLowerCase().includes(q)
      )
    })
  }, [visibleCourses, query, category, mentorNames, isAdmin, adminStatusTab, adminJenjangTab])

  // Baris ringkas kartu course: jumlah pertemuan + minggu kurikulum +
  // proyek akhir. Proyek akhir hanya untuk course kurikulum berurutan
  // (10 kursus dasar + kursus SMP), bukan course buatan admin lain.
  const cardMetaExtra = (c: Course): string | null => {
    const parts: string[] = []
    const n = lessonCounts.get(c.id)
    if (n) parts.push(`${n} pertemuan`)
    const week = rpsWeekLabel(c.id)
    if (week) parts.push(week)
    if (week || isSmpCourse(c)) parts.push('Proyek akhir')
    return parts.length > 0 ? parts.join(' • ') : null
  }
  const kurikulumLessonTotal = kurikulumCourses.reduce(
    (sum, c) => sum + (lessonCounts.get(c.id) ?? 0),
    0,
  )

  if (loading || authLoading) {
    return (
      <div className="page">
        <p className="muted">Memuat kursus…</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="page">
        <p className="error-box">{error}</p>
      </div>
    )
  }

  return (
    <div className="page">
      <PageHeader
        icon="academy"
        title={profile?.role === 'siswa' && profile?.jenjang === 'smp' ? 'Belajar' : 'Akademi'}
        subtitle={
          isAdmin
            ? adminStats === null
              ? 'Progres Akademi, Memuat statistik…'
              : `${courses.length} kursus · ${adminTotals.enrollments} pendaftaran · ${adminTotals.withoutMentor} tanpa mentor.`
            : isMentor
              ? `Kursus yang kamu ampu, ${myCourses.length} kursus.`
              : profile?.jenjang
                ? profile.jenjang === 'smp' ? 'Belajar film pertamamu.' : `${jenjangLabel(profile.jenjang)} · ${visibleCourses.length} kursus.`
                : '10 Kursus Dasar Perfilman'
        }
      />

      {isAdmin && (
        <section className="section" aria-label="Progres Akademi">
          <div className="dash-section-head">
            <h2>Progres Akademi</h2>
          </div>
          <p className="muted">
            {adminTotals.enrollments} pendaftaran · {adminTotals.completed} pelajaran diselesaikan ·{' '}
            {adminTotals.withoutMentor} dari {courses.length} kursus belum punya mentor.
          </p>
          {kurikulumCourses.length === 0 ? (
            <p className="empty">Belum ada kursus di kurikulum.</p>
          ) : (
            <ol className="kurikulum-list">
              {kurikulumCourses.map((c, i) => {
                const week = rpsWeekLabel(c.id)
                const mentorName = c.mentor_id ? mentorNames.get(c.mentor_id) : undefined
                const st = adminStats?.get(c.id)
                const status = !c.mentor_id
                  ? 'Tanpa mentor'
                  : (st?.students ?? 0) === 0
                    ? 'Belum dimulai'
                    : 'Berjalan'
                const pct =
                  st && st.students > 0 && st.total > 0
                    ? Math.round((st.completed / (st.students * st.total)) * 100)
                    : 0
                return (
                  <li key={c.id} className="kurikulum-row">
                    <span className="kurikulum-num" aria-hidden="true">
                      {i + 1}
                    </span>
                    <div className="kurikulum-main">
                      <p className="kurikulum-title">
                        <Link to={`/course/${c.id}`}>{c.title}</Link>
                        {week && <span className="muted"> · {week}</span>}
                      </p>
                      <p className="kurikulum-status">
                        {mentorName ? `Mentor: ${mentorName}` : 'Belum ada mentor'} ·{' '}
                        {st
                          ? `${st.students} siswa · ${st.completed} pelajaran selesai · ${st.total} pelajaran di kursus`
                          : 'Data progres belum tersedia'}{' '}
                        · {status}
                      </p>
                      {st && st.students > 0 && st.total > 0 && (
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
                      )}
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </section>
      )}

      {isMentor && (
        <p>
          <Link to="/mentor/course-builder" className="btn btn-primary">
            Penyusun Kursus
          </Link>
        </p>
      )}

      {/* Pengantar kursus untuk siswa: daftar bernomor 1-10 beserta nama
          mentor tidak lagi ditampilkan ke siswa (15 Des 2026) — siswa
          memilih kursus dari kartu bergambar Kursus Saya / Rekomendasi /
          Semua Kursus di bawah. Bagian admin (Progres Akademi) dan
          mentor (Pengajuan Mentor) tetap memakai daftar bernomor. */}
      {!isAdmin && !isMentor && kurikulumCourses.length > 0 && (
        <section className="bagian kurikulum" aria-label="10 Kursus Dasar Perfilman">
          <h2>10 Kursus Dasar Perfilman</h2>
          <p className="muted">{KURIKULUM_INTRO}</p>
          <div className="course-summary-chips" aria-label="Ringkasan kurikulum">
            <span>{kurikulumCourses.length} kursus</span>
            {kurikulumLessonTotal > 0 && <span>{kurikulumLessonTotal} pertemuan</span>}
            <span>20 minggu</span>
            <span>Proyek akhir tiap kursus</span>
          </div>
        </section>
      )}

      {isMentor && mentorlessCourses.length > 0 && (
        <section className="section" aria-label="Pengajuan mentor">
          <div className="dash-section-head">
            <h2>Pengajuan Mentor</h2>
          </div>
          <p className="muted">
            Belum ada mentornya. Ajukan dari halaman kursus.
          </p>
          <ol className="kurikulum-list">
            {mentorlessCourses.map((c, i) => {
              const week = rpsWeekLabel(c.id)
              const claim = myClaims?.get(c.id)
              const claimText =
                myClaims === null
                  ? 'Memuat status pengajuan…'
                  : !claim
                    ? 'Belum ada pengajuan mengampu dari kamu.'
                    : claim.status === 'pending'
                      ? 'Pengajuanmu: Menunggu — admin sedang meninjau.'
                      : claim.status === 'approved'
                        ? 'Pengajuanmu: Disetujui — menunggu penugasan admin.'
                        : claim.status === 'rejected'
                          ? `Pengajuanmu: Ditolak${claim.decision_note ? ` — ${claim.decision_note}` : '.'}`
                          : `Pengajuanmu: ${claim.status}.`
              return (
                <li key={c.id} className="kurikulum-row">
                  <span className="kurikulum-num" aria-hidden="true">
                    {i + 1}
                  </span>
                  <div className="kurikulum-main">
                    <p className="kurikulum-title">
                      <Link to={`/course/${c.id}`}>{c.title}</Link>
                      {week && <span className="muted"> · {week}</span>}
                    </p>
                    <p className="kurikulum-status">{claimText}</p>
                    {myClaims !== null && (!claim || claim.status === 'rejected') && (
                      <p className="kurikulum-status">
                        <Link to={`/course/${c.id}`}>
                          {claim?.status === 'rejected' ? 'Ajukan Lagi' : 'Ajukan untuk Mengampu'}
                        </Link>
                      </p>
                    )}
                  </div>
                </li>
              )
            })}
          </ol>
        </section>
      )}

      {user && isSiswa && (
        <section className="section" aria-label="Kursus Saya">
          <div className="dash-section-head">
            <h2>Kursus Saya</h2>
          </div>
          {myEnrolledIds === null || myCourseProgress === null ? (
            <p className="muted">Memuat kursus kamu…</p>
          ) : myCoursesList.length === 0 ? (
            <EmptyState
              message={
                profile?.jenjang === 'smp'
                  ? 'Belum ada kursus. Pilih di Semua Kursus di bawah.'
                  : 'Belum ada kursus. Lihat rekomendasi di bawah.'
              }
            />
          ) : (
            <>
              <div className="pill-tabs" role="group" aria-label="Filter kursus saya">
                <button
                  type="button"
                  className={`pill-tab ${myTab === 'aktif' ? 'active' : ''}`}
                  onClick={() => setMyTab('aktif')}
                  aria-pressed={myTab === 'aktif'}
                >
                  Aktif ({myActiveCourses.length})
                </button>
                <button
                  type="button"
                  className={`pill-tab ${myTab === 'selesai' ? 'active' : ''}`}
                  onClick={() => setMyTab('selesai')}
                  aria-pressed={myTab === 'selesai'}
                >
                  Selesai ({myDoneCourses.length})
                </button>
              </div>
              {myShownCourses.length === 0 ? (
                <p className="empty">
                  {myTab === 'aktif'
                    ? 'Tidak ada kursus aktif. Semua kursus kamu sudah selesai.'
                    : 'Belum ada kursus yang selesai.'}
                </p>
              ) : (
                <div className="course-list">
                  {myShownCourses.map((c) => {
                    const p = myCourseProgress?.get(c.id)
                    const done =
                      !!p && p.total > 0 && p.done >= p.total
                    const status: 'Aktif' | 'Selesai' | null = done
                      ? 'Selesai'
                      : c.mentor_id
                        ? 'Aktif'
                        : null
                    return (
                      <div key={c.id}>
                        <CourseCard
                          course={c}
                          status={status}
                          progress={p ?? null}
                          mentorName={
                            c.mentor_id ? mentorNames.get(c.mentor_id) : undefined
                          }
                          metaExtra={cardMetaExtra(c)}
                        />
                        {!c.mentor_id && !done && (
                          <p className="muted">
                            Menunggu mentor — pelajaran belum bisa dimulai.
                          </p>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </section>
      )}

      {user && isSiswa && myEnrolledIds !== null && recommendations.length > 0 && (
        <section className="section" aria-label="Rekomendasi">
          <div className="dash-section-head">
            <h2>Rekomendasi Untukmu</h2>
          </div>
          <p className="muted">
            Kursus dasar perfilman yang belum kamu ambil, sesuai urutan belajar.
          </p>
          <div className="course-list">
            {recommendations.map((c) => (
              <div key={c.id}>
                <CourseCard
                  course={c}
                  status={sequentialLocked(c) ? 'Terkunci' : null}
                  mentorName={c.mentor_id ? mentorNames.get(c.mentor_id) : undefined}
                  metaExtra={cardMetaExtra(c)}
                />
                {sequentialLockNote(c) && (
                  <p className="muted">{sequentialLockNote(c)}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {user && isSiswa && profile?.jenjang !== 'smp' && (
        <p className="muted">
          Perkembangan saya:{' '}
          <Link to="/nilai">Nilai Saya</Link>
          {' · '}
          <Link to="/tenggat">Tenggat Saya</Link>
          {' · '}
          <Link to="/ujian">Ujian Kompetensi</Link>
        </p>
      )}

      {/* Tamu: pratinjau judul 10 kursus (audit 22 Des 2026) — materi
          tetap terkunci, tapi katalog tidak lagi halaman kosong. */}
      {!user && !authLoading && (
        <section className="section" aria-label="Pratinjau kursus Sineas Muda">
          <div className="dash-section-head"><h2>10 Kursus Sineas Muda</h2></div>
          <p className="muted">Judul kursusnya bisa kamu lihat sekarang. Materi dibuka setelah masuk.</p>
          <ol className="guest-preview-list">
            {PUBLIC_COURSES.map((c, i) => (
              <li key={c.slug}>
                <span className="guest-preview-num" aria-hidden="true">{i + 1}</span>
                <span>
                  <Link to={`/kursus/${c.slug}`}>{c.title}</Link>
                  <span className="guest-preview-desc">{c.desc}</span>
                </span>
              </li>
            ))}
          </ol>
          <p>
            <Link to="/register" className="btn btn-primary">Ikut Daftar Tunggu</Link>{' '}
            <Link to="/sineas-cilik" className="btn btn-ghost">Sineas Cilik (SMP)</Link>
          </p>
        </section>
      )}

      {(user || authLoading) && (
      <section id="semua-kursus" className="section" aria-label={isMentor ? 'Kursus Saya' : 'Semua Kursus'}>
        <div className="dash-section-head">
          {/* P37: untuk mentor visibleCourses hanya course miliknya — judul
              "Semua Kursus" menyesatkan, jadi "Course Saya". */}
          <h2>{isMentor ? 'Kursus Saya' : 'Semua Kursus'}</h2>
        </div>
        {isAdmin && (
          <>
            <div className="pill-tabs" role="group" aria-label="Filter status kursus">
              <button
                type="button"
                className={`pill-tab ${adminStatusTab === 'semua' ? 'active' : ''}`}
                onClick={() => setAdminStatusTab('semua')}
                aria-pressed={adminStatusTab === 'semua'}
              >
                Semua ({courses.length})
              </button>
              <button
                type="button"
                className={`pill-tab ${adminStatusTab === 'aktif' ? 'active' : ''}`}
                onClick={() => setAdminStatusTab('aktif')}
                aria-pressed={adminStatusTab === 'aktif'}
              >
                Aktif ({adminActiveCount})
              </button>
              <button
                type="button"
                className={`pill-tab ${adminStatusTab === 'nonaktif' ? 'active' : ''}`}
                onClick={() => setAdminStatusTab('nonaktif')}
                aria-pressed={adminStatusTab === 'nonaktif'}
              >
                Nonaktif ({adminNonActiveCount})
              </button>
            </div>
            <p className="muted">
              Aktif = sudah ada mentor (Siap Dimulai); Nonaktif = belum ada mentor.
            </p>
            <div className="pill-tabs" role="group" aria-label="Filter jenjang kursus">
              <button
                type="button"
                className={`pill-tab ${adminJenjangTab === 'semua' ? 'active' : ''}`}
                onClick={() => setAdminJenjangTab('semua')}
                aria-pressed={adminJenjangTab === 'semua'}
              >
                Semua Jenjang
              </button>
              {JENJANG_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  className={`pill-tab ${adminJenjangTab === o.value ? 'active' : ''}`}
                  onClick={() => setAdminJenjangTab(o.value)}
                  aria-pressed={adminJenjangTab === o.value}
                >
                  {o.label} ({courses.filter((c) => courseJenjang(c).includes(o.value)).length})
                </button>
              ))}
            </div>
          </>
        )}
        {/* Tamu belum bisa melihat katalog: kotak cari/filter tidak
            ditampilkan, cukup ajakan masuk di bawah. */}
        {user && visibleCourses.length > 0 && (
        <div className="filters">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari kursus…"
            aria-label="Cari kursus"
            className="search-input"
          />
          {/* Filter kategori hanya tampil bila ada >1 kategori nyata:
              selama ini hanya ada "Perfilman", jadi "Semua / Perfilman"
              tidak memfilter apa pun. */}
          {categories.length > 2 && (
            <div className="chip-row" role="group" aria-label="Filter kategori">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`chip chip-button ${category === cat ? 'chip-active' : ''}`}
                  onClick={() => setCategory(cat)}
                  aria-pressed={category === cat}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>
        )}

        {!coursesLoaded ? (
          <p className="muted">Memuat kursus…</p>
        ) : filtered.length === 0 ? (
          <EmptyState
            message={
              visibleCourses.length === 0
                ? !user
                  ? // B30: tamu melihat katalog kosong karena RLS, bukan
                    // karena tidak ada course — ajak masuk, bukan klaim kosong.
                    'Masuk untuk melihat katalog kursus.'
                  : isMentor
                    ? 'Kamu belum mengampu kursus apa pun.'
                    : profile?.jenjang === 'smp'
                      ? 'Tidak ada yang cocok. Kosongkan pencarian untuk melihat semua.'
                      : profile?.jenjang
                        ? `Belum ada kursus untuk jenjang ${jenjangLabel(profile.jenjang)}.`
                        : 'Belum ada kursus yang tersedia.'
                : 'Tidak ada yang cocok. Coba kata lain.'
            }
            actionLabel={!user && visibleCourses.length === 0 ? 'Masuk' : undefined}
            actionTo={!user && visibleCourses.length === 0 ? '/login' : undefined}
          />
        ) : isMentor ? (
          /* Daftar ringkas untuk mentor (10 Des 2026, round 2): grid 2 kolom
             kartu kompak dengan tautan Kelola + Gradebook yang menempel —
             bukan kartu besar ber-sampul dengan tombol putar ala siswa, dan
             bukan daftar yang sama untuk ketiga kalinya. */
          <ul className="list course-grid">
            {filtered.map((c) => (
              <li key={c.id} className="list-row">
                <div className="list-row-main">
                  <p className="list-row-title">
                    <Link to={`/mentor/course/${c.id}`}>{c.title}</Link>
                  </p>
                  <p className="muted" style={{ margin: '0.25rem 0 0' }}>
                    {c.category ?? 'Perfilman'}
                    {rpsWeekLabel(c.id) ? ` · ${rpsWeekLabel(c.id)}` : ''}
                  </p>
                </div>
                <Link
                  to={`/course/${c.id}/gradebook`}
                  style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                >
                  Gradebook →
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="course-list">
            {filtered.map((c) => (
              <div key={c.id}>
                <CourseCard
                  course={c}
                  status={sequentialLocked(c) ? 'Terkunci' : null}
                  metaExtra={cardMetaExtra(c)}
                />
                {sequentialLockNote(c) && (
                  <p className="muted">{sequentialLockNote(c)}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
      )}
    </div>
  )
}
