// SINEVERSE, Detail course: deskripsi, mentor, level, modul + lesson,
// progress, dan pendaftaran ("Ambil Course").
//
// Aturan pendaftaran:
// - Course tanpa mentor → waitlist "Ikuti untuk Bergabung", bukan enrol.
//   Mentor juga bisa "Ajukan untuk Mengampu" lewat course_claims.
// - Course dengan enrollment_key → minta kode (case-insensitive), tolak kode salah.
// - Selain itu → enrol langsung.
// - Mentor tidak mengambil course mentor lain; admin hanya memantau.
// - Lesson terbuka untuk peserta, mentor pengampu, dan admin.
//
// Course dimuat dulu; nama mentor dan modul dimuat independen agar
// kegagalannya tidak menenggelamkan halaman course.
//
// Desain dashboard (22 Nov 2026): hero foto, baris judul + pil status,
// tab garis bawah (Deskripsi / Materi / Tugas / Diskusi; admin:
// Ringkasan / Aktivitas), kartu tugas dengan lencana tenggat.
//
// Baris statistik mentor/admin (22 Nov 2026): Total Siswa +
// Tingkat Selesai dihitung dari enrollments + lesson_progress asli
// (statsTask di load(); "—" bila belum ada enrollment atau query
// gagal). CTA "Kelola Course" tetap tautan struktural tanpa angka.
// Nilai per Komponen dan Kelas Live tetap memakai data asli yang
// sudah dimuat sebelumnya. Gate §3: lesson terkunci untuk siswa bila
// course belum punya mentor, termasuk peserta yang sudah terdaftar.
import { Fragment, useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import CourseIndexDrawer from '../components/CourseIndexDrawer'
import MentorRatingForm from '../components/MentorRatingForm'
import CourseReviewForm from '../components/CourseReviewForm'
import Icon from '../components/icons'
import SmpBadgeGrid from '../components/SmpBadgeGrid'
import SmpCourseView from '../components/SmpCourseView'
import { isSmpStudent } from '../lib/childSafety'
import { useAuth } from '../context/AuthContext'
import { courseIllustration, GRADEBOOK_WEIGHTS, PASSING_GRADE, RPS_COURSE_ORDER, rpsWeekLabel } from '../lib/brand'
import { isSmpCourse } from '../lib/jenjang'
import { computeSmpBadges, SMP_RUBRIC_LEVELS } from '../lib/smpBadges'
import { fetchCilikQuizScores } from '../lib/cilikQuiz'
import {
  avgOrNull,
  bestScoresByQuiz,
  buildGradeComponents,
  discussionParticipationScore,
} from '../lib/grading'
import {
  acknowledgeLiveClass,
  enrollInCourse,
  fetchAssignmentsForLessons,
  fetchCourse,
  fetchDiscussionsForLessons,
  fetchEnrollment,
  fetchLessonProgress,
  fetchLessonResourceSummaries,
  fetchLiveClassAcknowledgements,
  fetchLiveClasses,
  fetchMentorName,
  fetchModules,
  fetchPublicCourse,
  fetchQuizAttempts,
  fetchQuizzesForLessons,
  fetchSubmissions,
  fetchWaitlistEntry,
  joinWaitlist,
  logAudit,
  verifyCourseEnrollmentKey,
  supabase,
} from '../lib/supabase'
import type {
  Assignment,
  Course,
  Discussion,
  GradeComponents,
  Lesson,
  LessonProgress,
  LessonResource,
  LiveClass,
  Module,
  Quiz,
  QuizAttempt,
  Submission,
} from '../lib/types'
import { friendlyError } from '../lib/friendlyError'

/** Lencana tenggat tugas dari due_date asli: terlewat (merah), dekat
 *  (≤3 hari, kuning), jauh (hijau), atau tanpa tenggat (abu-abu). */
function deadlineInfo(dueDate: string | null | undefined): { cls: string; text: string } {
  if (!dueDate) return { cls: 'task-deadline none', text: 'Tanpa tenggat' }
  const due = new Date(dueDate)
  const dateText = due.toLocaleDateString('id-ID', { dateStyle: 'medium' })
  if (due.getTime() < Date.now()) {
    return { cls: 'task-deadline', text: `Terlewat: ${dateText}` }
  }
  if (due.getTime() - Date.now() <= 3 * 24 * 60 * 60 * 1000) {
    return { cls: 'task-deadline soon', text: `Tenggat: ${dateText}` }
  }
  return { cls: 'task-deadline normal', text: `Tenggat: ${dateText}` }
}

/** Lima komponen nilai satu course untuk satu pengguna — perhitungan yang
 *  sama dengan GradebookPage (formula master prompt Tahap 3). Quiz biasa
 *  (kind='quiz') tidak masuk komponen mana pun; tugas lama tanpa kind
 *  dibaca sebagai tugas mingguan. */
function computeGradeComponents(
  quizzes: Quiz[],
  assignments: Assignment[],
  quizAttempts: QuizAttempt[],
  submissions: Submission[],
  userPosts: Discussion[],
): GradeComponents {
  const best = bestScoresByQuiz(quizAttempts)
  const pretestIds = new Set(
    quizzes.filter((q) => q.kind === 'pretest').map((q) => q.id),
  )
  const posttestIds = new Set(
    quizzes.filter((q) => q.kind === 'posttest').map((q) => q.id),
  )
  const pretest = avgOrNull(
    [...best.entries()]
      .filter(([id]) => pretestIds.has(id))
      .map(([, score]) => score),
  )
  const posttest = avgOrNull(
    [...best.entries()]
      .filter(([id]) => posttestIds.has(id))
      .map(([, score]) => score),
  )
  const weeklyIds = new Set(
    assignments
      .filter((a) => (a.kind ?? 'weekly') === 'weekly')
      .map((a) => a.id),
  )
  const finalIds = new Set(
    assignments.filter((a) => a.kind === 'final_practice').map((a) => a.id),
  )
  const weeklyAssignments = avgOrNull(
    submissions
      .filter((s) => weeklyIds.has(s.assignment_id) && s.score !== null)
      .map((s) => s.score as number),
  )
  const finalPractice = avgOrNull(
    submissions
      .filter((s) => finalIds.has(s.assignment_id) && s.score !== null)
      .map((s) => s.score as number),
  )
  const discussion = discussionParticipationScore(userPosts)
  return buildGradeComponents(
    { pretest, posttest, weeklyAssignments, finalPractice, discussion },
    GRADEBOOK_WEIGHTS,
    PASSING_GRADE,
  )
}

/** Semua komponen masih null (belum ada nilai apa pun). */
const EMPTY_COMPONENTS: GradeComponents = {
  pretest: null,
  posttest: null,
  weeklyAssignments: null,
  finalPractice: null,
  discussion: null,
  final: 0,
  complete: false,
  passed: false,
}

export default function CourseDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user, profile } = useAuth()
  const navigate = useNavigate()

  // Admin & Founder hanya memantau, tidak mengambil course (13 Des 2026).
  const isFounder = profile?.role === 'founder'
  const isAdmin = profile?.role === 'admin' || isFounder

  const [course, setCourse] = useState<Course | null>(null)
  const [mentorName, setMentorName] = useState<string | null>(null)
  const [mentorFailed, setMentorFailed] = useState(false)
  const [modules, setModules] = useState<(Module & { lessons: Lesson[] })[]>([])
  const [modulesError, setModulesError] = useState<string | null>(null)
  const [progress, setProgress] = useState<LessonProgress[]>([])
  const [enrolled, setEnrolled] = useState(false)
  const [onWaitlist, setOnWaitlist] = useState(false)
  const [gradeComponents, setGradeComponents] = useState<GradeComponents | null>(null)
  const [gradeError, setGradeError] = useState<string | null>(null)
  const [liveClasses, setLiveClasses] = useState<LiveClass[]>([])
  const [liveError, setLiveError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  // Tugas + diskusi course untuk panel tab (dimuat dari lesson course).
  const [courseAssignments, setCourseAssignments] = useState<Assignment[]>([])
  const [courseDiscussions, setCourseDiscussions] = useState<Discussion[]>([])
  // Gerbang proyek akhir (migrasi 182): null = belum dicek (tampil
  // terkunci, fail-closed untuk siswa), true = terbuka.
  const [finalUnlocked, setFinalUnlocked] = useState<boolean | null>(null)
  // Baris statistik mentor/admin (22 Nov 2026): Total Siswa +
  // Tingkat Selesai dari enrollments + lesson_progress asli.
  // null = belum dimuat; students null = query gagal (tampil "—").
  const [courseStats, setCourseStats] = useState<{
    students: number | null
    completionPct: number | null
  } | null>(null)
  // Tab aktif: siswa/mentor Deskripsi / Materi / Tugas / Diskusi;
  // admin Ringkasan / Aktivitas.
  const [activeTab, setActiveTab] = useState('deskripsi')
  // (D24.12) Data per-lesson untuk kartu aktivitas di tab Materi:
  // kuis, resources, attempt/submission milik user.
  // null/[] = belum dimuat; stepsFailed = gagal dimuat (fail-open: kartu
  // tetap tampil, kunci tidak mengunci siswa karena data gagal dibaca).
  const [courseQuizzes, setCourseQuizzes] = useState<Quiz[]>([])
  const [lessonResourcesById, setLessonResourcesById] = useState<Record<string, LessonResource[]>>({})
  const [myAttempts, setMyAttempts] = useState<QuizAttempt[]>([])
  const [mySubmissions, setMySubmissions] = useState<Submission[]>([])
  const [stepsFailed, setStepsFailed] = useState(false)
  const [cilikUnlocked, setCilikUnlocked] = useState<Record<string, boolean> | null>(null)
  // Posttest Cilik yang sudah dikerjakan, untuk syarat badge modul
  // (sama dengan Beranda/Profil dan server migrasi 200).
  const [cilikPosttestDone, setCilikPosttestDone] = useState<Set<string>>(new Set())
  // Gerbang antar-kursus Sineas Muda berurutan (audit 22 Des 2026,
  // migrasi 211): pendaftaran BARU ke Kursus N+1 wajib sertifikat
  // valid Kursus N. Pendaftaran lama tetap bisa lanjut (grandfather
  // server) — blok ini hanya untuk yang belum terdaftar.
  const [myValidCertCourseIds, setMyValidCertCourseIds] = useState<Set<string> | null>(null)
  const [prevCourseTitle, setPrevCourseTitle] = useState<string | null>(null)
  // Pengakuan Kelas Daring tersimpan (migrasi 164): kunci
  // `${lessonId}:${liveClassId}` milik siswa ini. Gagal dimuat bukan
  // fail-open — langkahnya tetap belum selesai sampai siswa mengakui
  // (klik tautan / tombol catat jadwal), sama seperti halaman lesson.
  const [myVconAcks, setMyVconAcks] = useState<Set<string>>(new Set())
  // (D24.12) Seksi pertemuan yang sedang dibuka di tab Materi.
  // null = default (pertemuan berikutnya yang belum selesai); '' = semua
  // ditutup. (D24.13) Drawer Course Index memakai state yang sama.
  const [expandedLessonId, setExpandedLessonId] = useState<string | null>(null)
  const [indexOpen, setIndexOpen] = useState(false)

  const [code, setCode] = useState('')
  const [askCode, setAskCode] = useState(false)
  const [codeError, setCodeError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [claimBusy, setClaimBusy] = useState(false)
  const [claimed, setClaimed] = useState(false)
  // Klaim saya untuk course ini (bila ada) — status + alasan penolakan
  // dibutuhkan untuk menampilkan alasan dan tombol ajukan ulang (022).
  const [myClaim, setMyClaim] = useState<{ id: string; status: string; decision_note: string | null } | null>(null)

  // Gerbang proyek akhir dicek ke server (migrasi 182) begitu daftar
  // tugas kursus termuat. Gagal cek = tetap terkunci untuk siswa.
  useEffect(() => {
    const fin = courseAssignments.find((a) => a.kind === 'final_practice')
    if (!fin || !user) {
      setFinalUnlocked(null)
      return
    }
    let cancelled = false
    void supabase
      .rpc('final_practice_unlocked', { p_user: user.id, p_assignment: fin.id })
      .then(({ data, error: rpcError }) => {
        if (!cancelled) setFinalUnlocked(!rpcError && data === true)
      })
    return () => {
      cancelled = true
    }
  }, [courseAssignments, user])

  useEffect(() => {
    if (!id) return
    let cancelled = false
    async function load() {
      try {
        // K6: tamu (logout) memuat ringkasan publik lewat RPC — fetchCourse
        // mengembalikan null untuk tamu karena RLS courses hanya untuk
        // authenticated. RPC hanya memberi kolom publik (tanpa
        // enrollment_key) + modul/lesson (judul saja) + nama mentor.
        // Tab Tugas/Diskusi dan tautan Meet tetap tersembunyi untuk tamu
        // lewat canSeeCourseContent di bawah.
        if (!user) {
          const pub = await fetchPublicCourse(id as string)
          if (cancelled) return
          if (!pub) {
            setError('Kursus tidak ditemukan.')
            return
          }
          setCourse(pub.course)
          setMentorName(pub.mentor_name)
          setModules(pub.modules)
          return
        }
        const c = await fetchCourse(id as string)
        if (cancelled) return
        if (!c) {
          setError('Kursus tidak ditemukan.')
          return
        }
        setCourse(c)

        // Semua bagian independen dimuat PARALEL; satu gagal hanya
        // menampilkan notice di seksinya, bukan mengosongkan halaman.
        const mentorTask = (async () => {
          // Nama mentor: gagal tidak boleh mengosongkan halaman.
          try {
            const name = await fetchMentorName(c.mentor_id)
            if (!cancelled) setMentorName(name)
          } catch {
            if (!cancelled) setMentorFailed(true)
          }
        })()

        // Status pendaftaran dipakai dua tempat: blok pendaftaran dan blok
        // nilai per komponen — satu query, dibagikan lewat promise ini.
        const enrollmentTask: Promise<boolean> = user
          ? (async () => {
              try {
                const enr = await fetchEnrollment(user.id, c.id)
                return enr !== null
              } catch {
                // Enrollment gagal dibaca: perlakukan sebagai belum terdaftar.
                return false
              }
            })()
          : Promise.resolve(false)

        // Migrasi 165: isi course (modules/lessons langsung) hanya untuk
        // enrolled/pengampu (mentor utama + co-teacher)/admin/founder
        // (can_read_course). Siswa login belum enrolled memakai ringkasan
        // katalog get_public_course (judul modul/lesson saja) untuk
        // akordeon "Yang akan kamu pelajari" + tab Materi terkunci.
        const contentAccessTask: Promise<boolean> = (async () => {
          if (c.mentor_id !== null && c.mentor_id === user.id) return true
          if (profile?.role === 'admin' || profile?.role === 'founder') return true
          if (await enrollmentTask) return true
          try {
            const { data } = await supabase
              .from('course_teachers')
              .select('course_id')
              .eq('course_id', c.id)
              .eq('user_id', user.id)
              .maybeSingle()
            return data !== null
          } catch {
            return false
          }
        })()

        const modulesTask = (async (): Promise<Lesson[]> => {
          // Modul + lesson: gagal tidak boleh mengosongkan halaman.
          // Satu query lesson untuk semua modul (bukan satu per modul),
          // diurutkan seperti fetchCourseLessons: (urutan modul, urutan
          // lesson). Query .in() langsung dipakai di sini — bukan
          // fetchCourseLessons — karena fungsi itu memuat ulang modul
          // secara internal, sementara modul sudah ada di sini.
          // Mengembalikan lesson agar tugas nilai bisa memakai lesson
          // yang sama tanpa query ulang.
          try {
            if (!(await contentAccessTask)) {
              // Belum enrolled: katalog saja lewat RPC (judul modul +
              // judul lesson, tanpa isi). Course belum terbit tidak
              // dikembalikan RPC — akordeon kosong, halaman tetap jalan.
              const pub = await fetchPublicCourse(c.id)
              if (!pub) return []
              if (!cancelled) setModules(pub.modules)
              return pub.modules.flatMap((m) => m.lessons)
            }
            const mods = await fetchModules(c.id)
            if (mods.length === 0) {
              // Baca langsung kosong padahal merasa berhak (mis. enrolled
              // SMP yang consent-nya belum aktif — can_read_course
              // menolak): tampilkan akordeon katalog judul saja daripada
              // "Belum ada modul". Course yang memang kosong / belum
              // terbit tidak dikembalikan RPC, lanjut jalur kosong biasa.
              const pub = await fetchPublicCourse(c.id).catch(() => null)
              if (pub && pub.modules.length > 0) {
                if (!cancelled) setModules(pub.modules)
                return pub.modules.flatMap((m) => m.lessons)
              }
            }
            const orderByModule = new Map(mods.map((m) => [m.id, m.order_index]))
            let lessons: Lesson[] = []
            if (mods.length > 0) {
              const { data: lData, error: lErr } = await supabase
                .from('lessons')
                .select('*')
                .in('module_id', mods.map((m) => m.id))
              if (lErr) throw lErr
              lessons = ((lData ?? []) as Lesson[]).sort((a, b) => {
                const ma = orderByModule.get(a.module_id) ?? 0
                const mb = orderByModule.get(b.module_id) ?? 0
                if (ma !== mb) return ma - mb
                return (a.order_index ?? 0) - (b.order_index ?? 0)
              })
            }
            if (!cancelled) {
              setModules(mods.map((m) => ({ ...m, lessons: lessons.filter((x) => x.module_id === m.id) })))
            }
            return lessons
          } catch {
            if (!cancelled) setModulesError('Modul gagal dimuat. Coba muat ulang halaman.')
            return []
          }
        })()

        const gradesTask = (async () => {
          // B21: Nilai per komponen hanya untuk siswa yang TERDAFTAR di
          // course ini — fetch memakai user.id, jadi mentor/admin dulu
          // melihat nilai diri sendiri (kosong). Mentor/admin mendapat
          // ringkasan kelas (Total Siswa + Tingkat Selesai, stat-grid
          // di bawah) sebagai gantinya; gagal memuat hanya menampilkan
          // notice di bloknya, tidak pernah merusak halaman course.
          if (!user) return
          try {
            const [lessons, isEnrolled] = await Promise.all([
              modulesTask,
              enrollmentTask,
            ])
            const canViewGrades = isEnrolled
            if (!canViewGrades) return
            if (lessons.length === 0) {
              if (!cancelled) setGradeComponents(EMPTY_COMPONENTS)
              return
            }
            const lessonIds = lessons.map((l) => l.id)
            const [quizzes, assignments, attempts, submissions, discussions] =
              await Promise.all([
                fetchQuizzesForLessons(lessonIds),
                fetchAssignmentsForLessons(lessonIds),
                fetchQuizAttempts(user.id),
                fetchSubmissions(user.id),
                fetchDiscussionsForLessons(lessonIds),
              ])
            if (cancelled) return
            const userPosts = discussions.filter((d) => d.user_id === user.id)
            setGradeComponents(
              computeGradeComponents(quizzes, assignments, attempts, submissions, userPosts),
            )
          } catch {
            if (!cancelled)
              setGradeError('Nilai per komponen gagal dimuat. Coba muat ulang halaman.')
          }
        })()

        const liveTask = (async () => {
          // Kelas live: gagal memuat hanya menampilkan notice di seksinya.
          // Hanya pembaca isi (tautan Meet tidak diambil untuk
          // non-enrolled; seksinya pun tersembunyi untuk mereka).
          try {
            if (!(await contentAccessTask)) return
            const lc = await fetchLiveClasses(c.id)
            if (!cancelled) setLiveClasses(lc)
          } catch {
            if (!cancelled) setLiveError('Kelas daring gagal dimuat. Coba muat ulang halaman.')
          }
        })()

        const listsTask = (async () => {
          // Tugas + diskusi course untuk panel tab: satu query per daftar
          // untuk semua lesson course (fungsi yang sama dipakai gradesTask).
          // Migrasi 165: hanya pembaca isi — non-enrolled tidak memuat
          // tugas/diskusi (tabnya memang tersembunyi, RLS pun menolak).
          try {
            if (!(await contentAccessTask)) return
            const lessons = await modulesTask
            if (lessons.length === 0) return
            const lessonIds = lessons.map((l) => l.id)
            const [a, d] = await Promise.all([
              fetchAssignmentsForLessons(lessonIds),
              fetchDiscussionsForLessons(lessonIds),
            ])
            if (!cancelled) {
              setCourseAssignments(a)
              setCourseDiscussions(d)
            }
          } catch {
            // Gagal dimuat: panel menampilkan keadaan kosong, bukan angka palsu.
          }
        })()

        const stepsTask = (async () => {
          // (D24.12) Data per-lesson untuk kartu aktivitas di tab Materi:
          // kuis + resources + attempt/submission user.
          // Resources diambil satu query batch ringkasan (audit
          // kecepatan 21 Des 2026), bukan 11 query per lesson.
          // Migrasi 165: hanya pembaca isi — kartu pertemuan non-enrolled
          // terkunci, data langkahnya tidak perlu (dan tidak terbaca).
          if (!user) return
          try {
            if (!(await contentAccessTask)) return
            const lessons = await modulesTask
            if (lessons.length === 0) return
            const lessonIds = lessons.map((l) => l.id)
            const [quizzes, attempts, submissions, resourcesById] = await Promise.all([
              fetchQuizzesForLessons(lessonIds),
              fetchQuizAttempts(user.id),
              fetchSubmissions(user.id),
              fetchLessonResourceSummaries(lessonIds).catch(
                () => ({}) as Record<string, LessonResource[]>,
              ),
            ])
            if (cancelled) return
            setCourseQuizzes(quizzes)
            setMyAttempts(attempts)
            setMySubmissions(submissions)
            setLessonResourcesById(resourcesById)
          } catch {
            // Gagal dimuat: kartu tetap tampil dengan fail-open (langkah
            // dianggap selesai supaya kunci tidak mengunci karena data
            // gagal dibaca — cerminan derivasi LessonDetailPage).
            if (!cancelled) setStepsFailed(true)
          }
        })()

        const vconAckTask = (async () => {
          // Pengakuan Kelas Daring tersimpan (migrasi 164) untuk semua
          // lesson course ini. Gagal (termasuk tabel belum diterapkan)
          // = belum ada pengakuan terbaca; siswa tetap bisa mengakui
          // lewat kartu langkahnya, tidak dikunci permanen.
          if (!user) return
          try {
            const lessons = await modulesTask
            if (lessons.length === 0) return
            const acks = await fetchLiveClassAcknowledgements(
              user.id,
              lessons.map((l) => l.id),
            )
            if (!cancelled) {
              setMyVconAcks(new Set(acks.map((a) => `${a.lesson_id}:${a.live_class_id}`)))
            }
          } catch {
            // Biarkan kosong; pengakuan sesi lewat klik tetap jalan.
          }
        })()

        const statsTask = (async () => {
          // Baris statistik mentor/admin: Total Siswa (jumlah enrollment
          // course ini) dan Tingkat Selesai (% peserta yang menyelesaikan
          // SEMUA lesson course). Tanpa enrollment, Tingkat Selesai "—".
          // Hanya mentor pengampu + admin yang melihat baris ini.
          const canViewStats =
            (user !== null && c.mentor_id === user.id) || profile?.role === 'admin' || profile?.role === 'founder'
          if (!canViewStats) return
          try {
            const lessons = await modulesTask
            const { data: enrData, error: enrErr } = await supabase
              .from('enrollments')
              .select('user_id')
              .eq('course_id', c.id)
            if (enrErr) throw enrErr
            const enrolledIds = [
              ...new Set(((enrData ?? []) as { user_id: string }[]).map((e) => e.user_id)),
            ]
            if (enrolledIds.length === 0 || lessons.length === 0) {
              if (!cancelled) {
                setCourseStats({ students: enrolledIds.length, completionPct: null })
              }
              return
            }
            const lessonIds = lessons.map((l) => l.id)
            const { data: progData, error: progErr } = await supabase
              .from('lesson_progress')
              .select('lesson_id,user_id')
              .eq('status', 'completed')
              .in('lesson_id', lessonIds)
              .in('user_id', enrolledIds)
            if (progErr) throw progErr
            const doneByUser = new Map<string, Set<string>>()
            for (const p of (progData ?? []) as { lesson_id: string; user_id: string }[]) {
              let s = doneByUser.get(p.user_id)
              if (!s) {
                s = new Set()
                doneByUser.set(p.user_id, s)
              }
              s.add(p.lesson_id)
            }
            let fullyDone = 0
            for (const uid of enrolledIds) {
              if ((doneByUser.get(uid)?.size ?? 0) >= lessonIds.length) fullyDone += 1
            }
            if (!cancelled) {
              setCourseStats({
                students: enrolledIds.length,
                completionPct: Math.round((fullyDone / enrolledIds.length) * 100),
              })
            }
          } catch {
            if (!cancelled) setCourseStats({ students: null, completionPct: null })
          }
        })()

        const userTasks = user
          ? Promise.all([
              (async () => {
                const isEnrolled = await enrollmentTask
                if (!cancelled) setEnrolled(isEnrolled)
              })(),
              (async () => {
                try {
                  const prog = await fetchLessonProgress(user.id)
                  if (!cancelled) setProgress(prog)
                } catch {
                  // Progres gagal dibaca: tampilkan course tanpa progres.
                }
              })(),
              ...(c.mentor_id === null
                ? [
                    (async () => {
                      try {
                        const wl = await fetchWaitlistEntry(user.id, c.id)
                        if (!cancelled) setOnWaitlist(wl)
                      } catch {
                        // Status daftar tunggu gagal dibaca: tampilkan tombol apa adanya.
                      }
                    })(),
                  ]
                : []),
              ...(profile?.role === 'mentor'
                ? [
                    (async () => {
                      try {
                        const { data } = await supabase
                          .from('course_claims')
                          .select('id,status,decision_note')
                          .eq('mentor_id', user.id)
                          .eq('course_id', c.id)
                          .maybeSingle()
                        if (!cancelled && data) {
                          const row = data as { id: string; status: string; decision_note: string | null }
                          setMyClaim(row)
                          if (row.status === 'pending' || row.status === 'approved') setClaimed(true)
                        }
                      } catch {
                        // Pengajuan lama gagal dibaca: tombol tetap bisa dikirim.
                      }
                    })(),
                  ]
                : []),
            ])
          : Promise.resolve()

        await Promise.all([mentorTask, modulesTask, userTasks, gradesTask, liveTask, listsTask, stepsTask, vconAckTask, statsTask])
      } catch {
        if (!cancelled) setError('Gagal memuat kursus. Periksa koneksi lalu coba lagi.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user, profile?.role])

  // Kunci pertemuan Sineas Cilik dari server (migrasi 196).
  useEffect(() => {
    if (!user || !course || !isSmpCourse(course) || modules.length === 0) return
    let alive = true
    const lessons = modules.flatMap((m) => m.lessons)
    void Promise.all(lessons.map(async (l) => {
      const { data, error } = await supabase.rpc('smp_lesson_unlocked', {
        p_user: user.id, p_lesson: l.id,
      })
      return [l.id, error ? true : data !== false] as const
    })).then((pairs) => {
      if (alive) setCilikUnlocked(Object.fromEntries(pairs))
    }).catch(() => {})
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, course?.id, modules.length])

  useEffect(() => {
    if (!user || !course || !isSmpCourse(course)) return
    let alive = true
    fetchCilikQuizScores(user.id)
      .then((rows) => {
        if (alive) {
          setCilikPosttestDone(
            new Set(rows.filter((q) => q.kind === 'akhir').map((q) => q.lesson_id)),
          )
        }
      })
      .catch(() => {})
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, course?.id])

  useEffect(() => {
    if (!user || !course) return
    const idx = (RPS_COURSE_ORDER as readonly string[]).indexOf(course.id)
    if (idx <= 0) {
      setMyValidCertCourseIds(new Set())
      setPrevCourseTitle(null)
      return
    }
    let alive = true
    const prevId = RPS_COURSE_ORDER[idx - 1]
    void Promise.all([
      supabase
        .from('certificates')
        .select('course_id')
        .eq('user_id', user.id)
        .eq('type', 'course')
        .eq('status', 'valid'),
      supabase.from('courses').select('title').eq('id', prevId).maybeSingle(),
    ]).then(([certs, prev]) => {
      if (!alive) return
      setMyValidCertCourseIds(
        new Set(
          ((certs.data ?? []) as { course_id: string | null }[])
            .map((r) => r.course_id)
            .filter((x): x is string => Boolean(x)),
        ),
      )
      setPrevCourseTitle(
        (prev.data as { title?: string } | null)?.title ?? null,
      )
    }).catch(() => {
      // Gagal cek: jangan kunci UI karena data gagal dibaca —
      // server tetap menegakkan gerbang saat mendaftar.
      if (alive) setMyValidCertCourseIds(new Set([prevId]))
    })
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, course?.id])

  if (loading) {
    return (
      <div className="page">
        <p className="muted">Memuat kursus…</p>
      </div>
    )
  }

  if (error || !course) {
    return (
      <div className="page">
        <p className="error-box">{error ?? 'Kursus tidak ditemukan.'}</p>
        <Link to="/akademi">Kembali ke Akademi</Link>
      </div>
    )
  }

  const allLessons = modules.flatMap((m) => m.lessons)
  const doneIds = new Set(progress.filter((p) => p.status === 'completed').map((p) => p.lesson_id))
  const doneCount = allLessons.filter((l) => doneIds.has(l.id)).length
  const percent = allLessons.length > 0 ? Math.round((doneCount / allLessons.length) * 100) : 0
  const nextLesson = allLessons.find((l) => !doneIds.has(l.id))
  const hasKey = Boolean(course.has_enrollment_key)
  const noMentor = course.mentor_id === null
  const week = rpsWeekLabel(course.id)
  // Fase 3 kurikulum SMP: kursus jenjang SMP murni memakai rubrik
  // kualitatif + badge, kunci berurutan per pertemuan, dan tampilan
  // modul/pertemuan sederhana. Alur SMA/SMK tidak berubah.
  const smpCourse = isSmpCourse(course)
  const isCourseMentor = user !== null && course.mentor_id !== null && course.mentor_id === user.id
  const isOtherMentor =
    profile?.role === 'mentor' && course.mentor_id !== null && course.mentor_id !== user?.id
  const courseOrderIdx = (RPS_COURSE_ORDER as readonly string[]).indexOf(course.id)
  const sequentialPrevId =
    courseOrderIdx > 0 ? RPS_COURSE_ORDER[courseOrderIdx - 1] : null
  const sequentialLocked =
    !enrolled &&
    profile?.role === 'siswa' &&
    profile?.jenjang !== 'smp' &&
    sequentialPrevId !== null &&
    myValidCertCourseIds !== null &&
    !myValidCertCourseIds.has(sequentialPrevId)
  const sequentialLockMessage = sequentialLocked
    ? `Kursus ini terkunci berurutan. Selesaikan dulu Kursus ${courseOrderIdx}: ${prevCourseTitle ?? 'kursus sebelumnya'} sampai sertifikatnya terbit, lalu daftar kursus ini.`
    : null
  // B21: Blok nilai hanya untuk siswa terdaftar. Mentor pengampu dan
  // admin melihat ringkasan kelas (Total Siswa + Tingkat Selesai) di
  // stat-grid, bukan nilai diri sendiri yang kosong. Kursus SMP tidak
  // memakai nilai persentase sama sekali (rubrik + badge, Fase 3).
  const showGrades = enrolled && !smpCourse
  const hasAnyGrade =
    gradeComponents !== null &&
    [
      gradeComponents.pretest,
      gradeComponents.posttest,
      gradeComponents.weeklyAssignments,
      gradeComponents.finalPractice,
      gradeComponents.discussion,
    ].some((v) => v !== null)
  // Ringkasan ringkas per section (Stage 1 sudah menampilkan "x/n selesai"
  // + badge di tiap judul modul; baris ini hanya merangkumnya di satu tempat).
  // B29: penyebutnya jumlah lesson aktual modul, bukan angka tetap 5.
  // Orientasi (order_index 0) ikut dihitung supaya total ringkasan sama
  // dengan jumlah pertemuan yang tampil di daftar (sebelumnya hanya
  // Bagian 1+2 = 10, padahal pertemuan ada 11 termasuk Orientasi).
  const sectionSummaries = [...modules]
    .sort((a, b) => a.order_index - b.order_index)
    .filter((m) => m.lessons.length > 0)
    .map((m) => {
      const done = m.lessons.filter((l) => doneIds.has(l.id)).length
      const total = m.lessons.length
      const label = smpCourse
        ? m.title
        : m.order_index === 0
          ? 'Orientasi'
          : m.order_index === 1
            ? 'Bagian 1'
            : m.order_index === 2
              ? 'Bagian 2'
              : `Modul ${m.order_index + 1}`
      return `${label}: ${done >= total ? 'Selesai' : `${done}/${total}`}`
    })
  // Hero: cover_url bila ada, kalau tidak ilustrasi RPS, kalau tidak ada
  // keduanya (course di luar urutan RPS) tampilkan fallback gradasi.
  const heroSrc = course.cover_url ?? courseIllustration(course.id)
  const isComplete = enrolled && allLessons.length > 0 && percent === 100
  const lessonTitleById = new Map(allLessons.map((l) => [l.id, l.title]))
  // Jumlah balasan dihitung dari baris diskusi itu sendiri (parent_id),
  // bukan dari kolom hitungan — tidak ada data like di aplikasi ini.
  const replyCounts = new Map<string, number>()
  for (const d of courseDiscussions) {
    if (d.parent_id) replyCounts.set(d.parent_id, (replyCounts.get(d.parent_id) ?? 0) + 1)
  }
  const topDiscussions = courseDiscussions.filter((d) => !d.parent_id)

  // (D24.12) Derivasi status 10 langkah per lesson — cerminan
  // LessonDetailPage §2 (RENCANA.md), dipakai kartu aktivitas tab Materi.
  const upcomingLive = liveClasses.filter(
    (lc) => lc.scheduled_at && new Date(lc.scheduled_at).getTime() >= Date.now(),
  )
  const moduleLabelById = new Map(
    modules.map((m) => [
      m.id,
      m.title && m.title.trim()
        ? m.title
        : m.order_index === 0
          ? 'Orientasi'
          : m.order_index === 1
            ? 'Bagian 1'
            : m.order_index === 2
              ? 'Bagian 2'
              : `Modul ${m.order_index + 1}`,
    ]),
  )
  const lessonProgressById = new Map(progress.map((p) => [p.lesson_id, p.status]))
  const releaseLabelById = new Map(modules.map((m) => [m.id, m.release_label ?? '']))
  const applyStepLocks = !!user && !isAdmin && course.mentor_id !== user?.id

  // Status langkah satu lesson Sineas Muda — SATU derivasi dipakai
  // kartu tab Materi, tab Tugas, dan tab Diskusi supaya tab tidak
  // membuka jalan pintas melewati kunci. Kunci KUMULATIF (cerminan
  // LessonDetailPage + migrasi 157/164): langkah hanya terbuka
  // setelah SEMUA langkah sebelumnya selesai, bukan hanya langkah
  // tepat sebelumnya (data lama bisa punya progres materi tanpa
  // Pretest, dan itu tidak boleh membuka Tugas). Kelas Daring selesai
  // bila tidak ada kelas terjadwal mendatang, atau pengakuannya
  // tersimpan untuk lesson ini (migrasi 164).
  const lessonStepState = (lesson: Lesson) => {
    const pretests = courseQuizzes.filter(
      (q) => q.lesson_id === lesson.id && (q.kind ?? 'quiz') === 'pretest',
    )
    const posttests = courseQuizzes.filter(
      (q) => q.lesson_id === lesson.id && (q.kind ?? 'quiz') === 'posttest',
    )
    const lessonAssignments = courseAssignments.filter((a) => a.lesson_id === lesson.id)
    const myCount = user
      ? courseDiscussions.filter((d) => d.lesson_id === lesson.id && d.user_id === user.id).length
      : 0
    const attempted = (list: Quiz[]) =>
      list.some((q) => myAttempts.some((a) => a.quiz_id === q.id))
    const pretestDone = pretests.length === 0 || attempted(pretests) || stepsFailed
    const lessonStatus = lessonProgressById.get(lesson.id)
    const materiDone = lessonStatus === 'in_progress' || lessonStatus === 'completed'
    const tugasDone =
      lessonAssignments.length === 0 ||
      lessonAssignments.some((a) =>
        mySubmissions.some((s) => s.assignment_id === a.id && !s.is_draft),
      ) ||
      stepsFailed
    const vconAcked = upcomingLive.some((lc) => myVconAcks.has(`${lesson.id}:${lc.id}`))
    const vconDone = upcomingLive.length === 0 || vconAcked || stepsFailed
    const diskusiDone = myCount >= 2 || stepsFailed
    const posttestDone = posttests.length === 0 || attempted(posttests) || stepsFailed
    const ordered: [string, boolean][] = [
      ['Pretest', pretestDone],
      ['Materi', materiDone],
      ['Tugas', tugasDone],
      ['Tautan Kelas Daring', vconDone],
      ['Forum Diskusi', diskusiDone],
      ['Posttest', posttestDone],
    ]
    const firstUnfinished = ordered.find(([, done]) => !done)?.[0] ?? 'langkah sebelumnya'
    return {
      pretests,
      posttests,
      lessonAssignments,
      myCount,
      pretestDone,
      materiDone,
      tugasDone,
      vconDone,
      diskusiDone,
      posttestDone,
      firstUnfinished,
      lockedMateri: applyStepLocks && !pretestDone,
      lockedTugas: applyStepLocks && !(pretestDone && materiDone),
      lockedVcon: applyStepLocks && !(pretestDone && materiDone && tugasDone),
      lockedDiskusi: applyStepLocks && !(pretestDone && materiDone && tugasDone && vconDone),
      lockedPosttest:
        applyStepLocks && !(pretestDone && materiDone && tugasDone && vconDone && diskusiDone),
    }
  }

  // Akui Kelas Daring untuk satu lesson: tampil selesai seketika,
  // lalu simpan ke server (migrasi 164). Gagal simpan diberitahu
  // jujur — pengakuan sesi ini tetap membuka langkahnya, tetapi
  // belum tersimpan untuk kunjungan berikutnya.
  const acknowledgeVcon = (lessonId: string, liveClassId: string) => {
    const key = `${lessonId}:${liveClassId}`
    if (myVconAcks.has(key)) return
    setMyVconAcks((prev) => new Set(prev).add(key))
    if (!user) return
    void acknowledgeLiveClass(user.id, lessonId, liveClassId).catch(() => {
      setNotice(
        'Belum tersimpan. Langkah ini terbuka sekarang; akui lagi nanti.',
      )
    })
  }

  // Fase 3 SMP: kunci berurutan per pertemuan — pertemuan berikutnya
  // terbuka setelah tugas pertemuan sebelumnya dikumpulkan. Fail-open
  // bila data langkah gagal dimuat (stepsFailed), sama seperti kunci
  // langkah lama; mentor pengampu dan admin tidak dikunci.
  // Draf belum terkumpul: tidak membuka pertemuan berikutnya, tidak
  // menghitung badge, dan tidak menandai tugas "sudah dikumpulkan".
  const submittedAssignmentIds = new Set(
    mySubmissions.filter((s) => !s.is_draft).map((s) => s.assignment_id),
  )
  const smpLessonLocked = (index: number): boolean => {
    if (!smpCourse || !applyStepLocks || stepsFailed || index <= 0) return false
    // Migrasi 196: terbuka hanya setelah semua langkah pertemuan
    // sebelumnya selesai (Posttest paling akhir), dicek server.
    if (cilikUnlocked) return cilikUnlocked[allLessons[index].id] === false
    // Cadangan sebelum jawaban server tiba: pertemuan sebelumnya
    // harus tuntas semua langkah (lesson_progress tersinkron).
    const prev = allLessons[index - 1]
    return !doneIds.has(prev.id)
  }
  const smpBadges = smpCourse
    ? computeSmpBadges(modules, courseAssignments, submittedAssignmentIds, cilikPosttestDone, doneIds)
    : []
  const smpFinalAssignment = smpCourse
    ? (courseAssignments.find((a) => a.kind === 'final_practice') ?? null)
    : null

  // Ruang belajar Sineas Cilik baru (21 Des 2026, mockup disetujui
  // Arif): siswa SMP terdaftar melihat daftar misi bermaskot.
  // Mentor/admin/tamu tetap memakai tampilan kursus biasa.
  if (smpCourse && enrolled && isSmpStudent(profile)) {
    return (
      <SmpCourseView
        course={course}
        modules={modules}
        assignments={courseAssignments}
        submittedAssignmentIds={submittedAssignmentIds}
        completedLessonIds={doneIds}
        locked={smpLessonLocked}
        badges={smpBadges}
        finalAssignment={smpFinalAssignment}
      />
    )
  }

  // Ikon per langkah — sama dengan kartu lesson (D24.1): "?" untuk kuis,
  // dokumen untuk materi, clipboard untuk tugas, tautan untuk VCON,
  // pesan untuk forum.
  const stepIcon = (step: number) => {
    switch (step) {
      case 0:
      case 9:
        return <span className="step-icon-q" aria-hidden="true">?</span>
      case 6:
        return <Icon name="clipboard" size={22} />
      case 7:
        return <Icon name="link" size={22} />
      case 8:
        return <Icon name="message" size={22} />
      default:
        return <Icon name="fileText" size={22} />
    }
  }

  // (D24.12) Satu kartu aktivitas di tab Materi: struktur yang sama dengan
  // kartu lesson (border; selesai = border hijau + centang menempel di sudut
  // kiri atas; ikon + judul; isi; tombol aksi kanan bawah). `locked` =
  // tampilkan kotak kunci, sembunyikan tombol aksi (kartu terkunci tidak
  // bisa diklik).
  // (D24b) Langkah yang TERKUNCI tidak pernah tampil selesai, walau
  // derivasi `done`-nya true (materi via lesson_progress in_progress;
  // VCON tanpa kelas live → otomatis terpenuhi). Gaya terkunci yang
  // menang: `shownDone = done && !locked` — sama seperti kartu lesson.
  const meetingStepCard = (
    lessonId: string,
    step: number,
    title: string,
    done: boolean,
    locked: boolean,
    lockPrev: string,
    body: ReactNode,
    action?: ReactNode,
  ) => {
    const shownDone = done && !locked
    return (
    <div
      key={`${lessonId}-${step}`}
      className={`activity-card${shownDone ? ' activity-done' : ''}`}
      id={`course-step-${lessonId}-${step}`}
    >
      {shownDone && <span className="activity-check" aria-label="Selesai">✓</span>}
      <div className="activity-card-head">
        <span className="activity-icon">{stepIcon(step)}</span>
        <h2>{title}</h2>
      </div>
      {/* (D25) Kotak kunci NETRAL (bukan hijau): template literal utuh agar
          spasi setelah titik dua tidak hilang seperti kasus D24b, dan kelas
          notice-box--locked (abu-abu) agar tidak bernuansa hijau. */}
      {locked ? <p className="notice-box notice-box--locked">{`Terkunci. Selesaikan dulu: ${lockPrev}.`}</p> : body}
      {!locked && action && <div className="activity-action">{action}</div>}
    </div>
    )
  }

  // Baris resource bertipe link ala Mentari: "LINK URL : [ikon] judul".
  const resourceRows = (list: LessonResource[]) => (
    <ul className="list">
      {list.map((r) => (
        <li key={r.id}>
          {r.url ? (
            <p style={{ margin: 0 }}>
              Tautan :{' '}
              <a href={r.url} target="_blank" rel="noreferrer">
                <Icon name="link" size={16} /> {r.title}
              </a>
            </p>
          ) : (
            <span>{r.title}</span>
          )}
          {r.kind === 'reading' && r.body ? <p>{r.body}</p> : null}
        </li>
      ))}
    </ul>
  )

  // (D24.12) 10 kartu aktivitas satu lesson untuk tab Materi. Judul kuis
  // tampil ("Pretest - Pertemuan N") seperti halaman lesson; tautan VCON
  // adalah kelas live course (live_classes tidak punya lesson_id — sama
  // seperti halaman lesson yang menampilkan semua kelas live mendatang di
  // tiap lesson). Kartu kuis langsung ke halaman kuis; kartu lain (aksi)
  // ke halaman lesson pada langkah itu.
  const meetingCards = (lesson: Lesson, meetingNumber: number) => {
    const resources = (lessonResourcesById[lesson.id] ?? []).filter(
      (r) => !(r.kind === 'reading' && r.title === 'Topik diskusi'),
    )
    const buku = resources.filter((r) => r.kind === 'reading' && r.title.startsWith('Materi Inti SINEVERSE'))
    // Referensi Bacaan = tautan buku/artikel pihak lain saja. Materi
    // inti buatan SINEVERSE tidak pernah dilabeli referensi luar,
    // dan video (kind 'video') tidak dihitung sebagai referensi.
    const referensi = resources.filter(
      (r) =>
        (r.kind === 'link' || (r.kind === 'reading' && r.url)) &&
        !r.title.startsWith('Materi Inti SINEVERSE'),
    )
    const video = resources.filter((r) => r.kind === 'video')
    const ppt = resources.filter((r) => r.kind === 'pdf')
    const artikel = referensi
    const lain = resources.filter(
      (r) => (r.kind === 'image' || r.kind === 'file')
        && !r.title.startsWith('Presentasi PPT SINEVERSE'),
    )
    const quizTitle = (q: Quiz) => {
      const kind = q.kind ?? 'quiz'
      return kind === 'pretest' || kind === 'posttest'
        ? `${kind === 'pretest' ? 'Pretest' : 'Posttest'} - Pertemuan ${meetingNumber}`
        : q.title
    }
    const {
      pretests,
      posttests,
      lessonAssignments,
      myCount,
      pretestDone,
      materiDone,
      tugasDone,
      vconDone,
      diskusiDone,
      posttestDone,
      firstUnfinished,
      lockedMateri,
      lockedTugas,
      lockedVcon,
      lockedDiskusi,
      lockedPosttest,
    } = lessonStepState(lesson)
    // Fase 3 SMP: kartu pertemuan sederhana — Materi, Video Pendamping,
    // Tugas Pertemuan, Diskusi. Tanpa pretest/posttest dan
    // tanpa nilai persentase; urutan dijaga kunci per pertemuan.
    if (smpCourse) {
      const tugasTerkumpul =
        lessonAssignments.length > 0 &&
        lessonAssignments.every((a) => submittedAssignmentIds.has(a.id))
      return (
        <>
          {meetingStepCard(
            lesson.id, 1, 'Materi Pertemuan', materiDone, false, '',
            lesson.content ? (
              <p>
                {lesson.content.length > 200 ? `${lesson.content.slice(0, 200)}…` : lesson.content}
              </p>
            ) : (
              <p className="no-content">Belum ada konten</p>
            ),
            <Link to={`/lesson/${lesson.id}`} className="btn btn-primary btn-small">
              BACA MATERI ›
            </Link>,
          )}
          {meetingStepCard(
            lesson.id, 2, 'Video Pendamping', materiDone, false, '',
            !lesson.video_url && video.length === 0 ? (
              <p className="no-content">Video sedang disiapkan.</p>
            ) : (
              <>
                {lesson.video_url ? (
                  <p style={{ margin: '0 0 0.5rem' }}>
                    Tautan :{' '}
                    <a href={lesson.video_url} target="_blank" rel="noreferrer">
                      <Icon name="link" size={16} /> Buka Video
                    </a>
                  </p>
                ) : null}
                {video.length > 0 && resourceRows(video)}
              </>
            ),
          )}
          {meetingStepCard(
            lesson.id, 6, 'Tugas Pertemuan', tugasTerkumpul, false, '',
            lessonAssignments.length === 0 ? (
              <p className="no-content">Belum ada tugas di pertemuan ini.</p>
            ) : (
              <ul className="list">
                {lessonAssignments.map((a) => (
                  <li key={a.id}>
                    <Link to={`/tugas/${a.id}`}><strong>{a.title}</strong></Link>
                    {submittedAssignmentIds.has(a.id) ? ' — sudah dikumpulkan ✓' : ''}
                  </li>
                ))}
              </ul>
            ),
          )}
          {meetingStepCard(
            lesson.id, 8, 'Diskusi', myCount > 0, false, '',
            <p style={{ margin: 0 }}>
              {myCount > 0
                ? `Kamu sudah ikut diskusi pertemuan ini (${myCount} tanggapan).`
                : 'Ceritakan praktikmu, tanggapi temanmu. Komentar tampil setelah diperiksa mentor.'}
            </p>,
            <Link to={`/lesson/${lesson.id}`} className="btn btn-primary btn-small">
              DISKUSI ›
            </Link>,
          )}
        </>
      )
    }
    const quizBody = (list: Quiz[]) => (
      <>
        {list.map((q) => (
          <p key={q.id} style={{ margin: '0 0 0.25rem' }}>
            <Link to={`/kuis/${q.id}`}><strong>{quizTitle(q)}</strong></Link>
          </p>
        ))}
        <p style={{ margin: '0.25rem 0 0' }}>Kerjakan Dengan Cepat dan Tepat</p>
      </>
    )
    const quizAction = (list: Quiz[]) =>
      list.length > 0 ? (
        <Link to={`/kuis/${list[0].id}`} className="btn btn-primary btn-small">
          QUIZ ›
        </Link>
      ) : undefined
    return (
      <>
        {pretests.length > 0 && meetingStepCard(
          lesson.id, 0, 'Pretest', pretestDone, false, '',
          quizBody(pretests),
          quizAction(pretests),
        )}
        {meetingStepCard(
          lesson.id, 1, 'Materi Inti SINEVERSE', materiDone, lockedMateri, firstUnfinished,
          buku.length === 0 && !lesson.content ? (
            <p className="no-content">Materi inti pertemuan ini sedang disiapkan.</p>
          ) : (
            <>
              {lesson.content ? (
                <p>
                  {lesson.content.length > 200 ? `${lesson.content.slice(0, 200)}…` : lesson.content}
                </p>
              ) : null}
              {buku.length > 0 && resourceRows(buku)}
            </>
          ),
        )}
        {meetingStepCard(
          lesson.id, 2,
          video.some((r) => r.title.startsWith('Video Ajar SINEVERSE'))
            ? 'Video Ajar'
            : 'Video Pendukung',
          materiDone, lockedMateri, firstUnfinished,
          !lesson.video_url && video.length === 0 ? (
            <p className="no-content">Belum ada video.</p>
          ) : (
            <>
              {lesson.video_url ? (
                <p style={{ margin: '0 0 0.5rem' }}>
                  Tautan :{' '}
                  <a href={lesson.video_url} target="_blank" rel="noreferrer">
                    <Icon name="link" size={16} /> Buka Video
                  </a>
                </p>
              ) : null}
              {video.length > 0 && resourceRows(video)}
            </>
          ),
        )}
        {meetingStepCard(
          lesson.id, 3, 'Presentasi', materiDone, lockedMateri, firstUnfinished,
          ppt.length === 0 ? <p className="no-content">Belum ada presentasi.</p> : resourceRows(ppt),
        )}
        {artikel.length > 0 && meetingStepCard(
          lesson.id, 4, 'Referensi Bacaan', materiDone, lockedMateri, firstUnfinished,
          resourceRows(artikel),
        )}
        {lain.length > 0 && meetingStepCard(
          lesson.id, 5, 'Pendukung Lainnya', materiDone, lockedMateri, firstUnfinished,
          resourceRows(lain),
        )}
        {lessonAssignments.length > 0 && meetingStepCard(
          lesson.id, 6, 'Penugasan Terstruktur', tugasDone, lockedTugas, firstUnfinished,
          (
            <ul className="list">
              {lessonAssignments.map((a) => (
                <li key={a.id}>
                  <Link to={`/tugas/${a.id}`}><strong>{a.title}</strong></Link>
                  {a.description ? `, ${a.description}` : ''} (maks. {a.max_score})
                </li>
              ))}
            </ul>
          ),
        )}
        {upcomingLive.length > 0 && meetingStepCard(
          lesson.id, 7, 'Tautan Kelas Daring', vconDone, lockedVcon, firstUnfinished,
          (
            <>
              <p>Tautan kelas daring pertemuan ini:</p>
              <ul className="list">
                {upcomingLive.map((lc) => (
                  <li key={lc.id}>
                    <p style={{ margin: '0 0 0.25rem' }}>
                      <strong>{lc.title}</strong>
                      {lc.scheduled_at ? ` — ${new Date(lc.scheduled_at).toLocaleString('id-ID')}` : ''}
                    </p>
                    {lc.meet_url ? (
                      <p style={{ margin: 0 }}>
                        Tautan :{' '}
                        <a
                          href={lc.meet_url}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => acknowledgeVcon(lesson.id, lc.id)}
                        >
                          <Icon name="link" size={16} /> Gabung Kelas Daring
                        </a>
                      </p>
                    ) : (
                      <p className="muted" style={{ margin: 0 }}>Tautan kelas daring belum tersedia.</p>
                    )}
                    {myVconAcks.has(`${lesson.id}:${lc.id}`) ? (
                      <p className="muted" style={{ margin: '0.25rem 0 0' }}>
                        Sudah kamu akui ✓
                      </p>
                    ) : (
                      <p style={{ margin: '0.25rem 0 0' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-small"
                          onClick={() => acknowledgeVcon(lesson.id, lc.id)}
                        >
                          Saya sudah mencatat jadwal ini
                        </button>
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </>
          ),
        )}
        {meetingStepCard(
          lesson.id, 8, 'Forum Diskusi', diskusiDone, lockedDiskusi, firstUnfinished,
          <p style={{ margin: 0 }}>
            {myCount > 0
              ? `${myCount} tanggapanmu di forum ini (butuh 2 untuk selesai).`
              : 'Belum ada diskusi darimu di forum ini.'}
          </p>,
          <Link to={`/lesson/${lesson.id}`} className="btn btn-primary btn-small">
            FORUM ›
          </Link>,
        )}
        {posttests.length > 0 && meetingStepCard(
          lesson.id, 9, 'Posttest', posttestDone, lockedPosttest, firstUnfinished,
          quizBody(posttests),
          quizAction(posttests),
        )}
      </>
    )
  }

  async function doEnroll() {
    if (!user || !course) return
    // Defense in depth (migrasi 022): admin tidak mengambil course.
    // (Tombolnya sendiri sudah disembunyikan untuk admin; RLS yang
    // menegakkan bila ada yang memanggil langsung.)
    if (profile?.role === 'admin' || profile?.role === 'founder') {
      setNotice('Founder/Admin hanya memantau, tidak ikut sebagai peserta.')
      return
    }
    const c = course
    setBusy(true)
    setCodeError(null)
    try {
      await enrollInCourse(user.id, c.id)
      setEnrolled(true)
      setNotice('Kamu berhasil mengambil kursus ini. Selamat belajar.')
    } catch (err) {
      // P22: pesan "daftar tunggu" dari enrollInCourse diteruskan ke pengguna;
      // error lain tetap memakai pesan generik (mis. pesan mentah Supabase).
      const msg = err instanceof Error ? err.message : ''
      setCodeError(
        msg.includes('daftar tunggu') || msg.includes('terkunci berurutan')
          ? msg
          : friendlyError(err, 'Gagal mendaftar ke kursus.'),
      )
    } finally {
      setBusy(false)
    }
  }

  function handleEnrollClick() {
    if (!course) return
    if (!user) {
      navigate('/login', { state: { from: `/course/${course.id}` } })
      return
    }
    if (hasKey) {
      setAskCode(true)
      return
    }
    void doEnroll()
  }

  async function handleCodeSubmit(e: FormEvent) {
    e.preventDefault()
    if (!course) return
    // Kode akses dicek di server; kodenya tidak pernah ada di client.
    const ok = await verifyCourseEnrollmentKey(course.id, code).catch(() => false)
    if (!ok) {
      setCodeError('Kode akses salah. Periksa kembali kode dari mentor kamu.')
      return
    }
    void doEnroll()
  }

  async function handleWaitlist() {
    if (!course) return
    if (!user) {
      navigate('/login', { state: { from: `/course/${course.id}` } })
      return
    }
    setBusy(true)
    const ok = await joinWaitlist(user.id, course.id)
    setBusy(false)
    if (ok) {
      setOnWaitlist(true)
      setNotice('Kamu masuk daftar tunggu. Kami beri tahu saat mentor ditugaskan.')
    } else {
      setNotice('Daftar tunggu belum tersedia untuk kursus ini. Coba lagi nanti.')
    }
  }

  async function handleClaim() {
    if (!user || !course) return
    const c = course
    setClaimBusy(true)
    try {
      // Klaim yang ditolak boleh diajukan ulang (migrasi 022): baris yang
      // sama dikembalikan ke 'pending', bukan insert duplikat.
      if (myClaim?.status === 'rejected') {
        const { error: updErr } = await supabase.from('course_claims')
          .update({ status: 'pending' })
          .eq('id', myClaim.id)
        if (updErr) throw updErr
        setMyClaim({ ...myClaim, status: 'pending' })
        setClaimed(true)
        setNotice('Pengajuan mengampu dikirim ulang. Admin akan meninjau kembali.')
      } else {
        const { data: inserted, error: insErr } = await supabase.from('course_claims').insert({
          course_id: c.id,
          mentor_id: user.id,
          status: 'pending',
        }).select('id').single()
        if (insErr) throw insErr
        await logAudit('course_claim.created', 'course_claims', null, {
          course_id: c.id,
          mentor_id: user.id,
        })
        setClaimed(true)
        setMyClaim({ id: (inserted as { id: string } | null)?.id ?? '', status: 'pending', decision_note: null })
        setNotice('Pengajuan terkirim. Tunggu persetujuan dan penugasan admin.')
      }
    } catch {
      setNotice('Gagal mengirim pengajuan mengampu. Periksa koneksi lalu coba lagi.')
    } finally {
      setClaimBusy(false)
    }
  }

  // Blok pendaftaran (tidak berubah isinya; tombol utama memakai btn-mint).
  // Untuk admin blok ini tidak ditampilkan — admin hanya memantau.
  const enrollBlock = !enrolled ? (
    <div className="enroll-block">
      {isAdmin ? (
        <p className="muted">
          Mode lihat saja.
        </p>
      ) : isCourseMentor ? (
        <p className="muted">
          Kamu mengampu kursus ini.
        </p>
      ) : noMentor ? (
        <>
          <p className="muted">
            Belum ada mentor. Ikut daftar tunggu ya.
          </p>
          <div className="form-actions">
            <button
              type="button"
              className="btn-mint"
              onClick={handleWaitlist}
              disabled={busy || onWaitlist}
            >
              {onWaitlist ? 'Sudah di Daftar Tunggu' : 'Ikuti untuk Bergabung'}
            </button>
            {profile?.role === 'mentor' && (
              myClaim?.status === 'rejected' ? (
                <>
                  <p className="error-box">
                    Pengajuan mengampu kamu ditolak{myClaim.decision_note ? `: ${myClaim.decision_note}` : '.'}
                  </p>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleClaim}
                    disabled={claimBusy}
                  >
                    {claimBusy ? 'Mengirim…' : 'Ajukan Lagi'}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleClaim}
                  disabled={claimBusy || claimed}
                >
                  {claimed
                    ? 'Pengajuan Mengampu Terkirim'
                    : claimBusy
                      ? 'Mengirim…'
                      : 'Ajukan untuk Mengampu'}
                </button>
              )
            )}
          </div>
        </>
      ) : isOtherMentor ? (
        <p className="notice-box">Kursus ini diampu mentor lain.</p>
      ) : sequentialLocked ? (
        <>
          <p className="notice-box notice-box--locked">🔒 {sequentialLockMessage}</p>
          <button type="button" className="btn-mint" disabled>
            Terkunci Berurutan
          </button>
        </>
      ) : (
        <>
          <button type="button" className="btn-mint" onClick={handleEnrollClick} disabled={busy}>
            {busy ? 'Memproses…' : 'Ambil Kursus'}
          </button>
          {askCode && (
            <form className="form form-inline" onSubmit={handleCodeSubmit}>
              <label>
                Kode Akses
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Masukkan kode akses kursus"
                  autoComplete="off"
                />
              </label>
              <button type="submit" className="btn btn-secondary" disabled={busy}>
                Konfirmasi Kode
              </button>
            </form>
          )}
        </>
      )}
      {codeError && <p className="error-box">{codeError}</p>}
      {!user && <p className="muted">Masuk dulu untuk mengambil kursus ini.</p>}
    </div>
  ) : null

  // "Yang akan kamu pelajari": semua judul lesson asli di course ini,
  // tertutup secara bawaan supaya halaman ringkas di HP.
  const learnList =
    allLessons.length > 0 ? (
      <details className="learn-details">
        <summary>Yang akan kamu pelajari · {allLessons.length} pertemuan</summary>
        <ul className="learn-list">
          {allLessons.map((l, i) => (
            <li key={l.id} className="learn-item">
              <span className="learn-num" aria-hidden="true">{i + 1}</span>
              <span>{l.title}</span>
            </li>
          ))}
        </ul>
      </details>
    ) : null

  // Proyek akhir course ini (praktik akhir) adalah karya penutup:
  // siswa tahu ada proyek akhir di akhir kursus, tetapi kartu tampil
  // TERKUNCI sampai gerbang server terbuka (migrasi 182: semua tugas
  // mingguan terkumpul + langkah wajib pertemuan terakhir selesai).
  // Petunjuk rinci dan formulir kumpul tidak dibuka sebelum itu,
  // konsisten dengan alur berurutan. SMP punya bagian badge sendiri,
  // jadi kartu ini hanya untuk Sineas Muda. Mentor/admin mode pantau
  // tidak dikunci (applyStepLocks false); tugas yang sudah pernah
  // dikumpulkan tetap bisa dibuka untuk melihat nilai.
  const finalAssignment = smpCourse
    ? null
    : (courseAssignments.find((a) => a.kind === 'final_practice') ?? null)
  const finalSubmitted =
    finalAssignment !== null &&
    mySubmissions.some((s) => s.assignment_id === finalAssignment.id && !s.is_draft)
  const finalOpen = !applyStepLocks || finalSubmitted || finalUnlocked === true
  const finalProjectCard = finalAssignment ? (
    <div className="final-project-card">
      <p className="final-project-label">Proyek Akhir</p>
      <h3>{finalAssignment.title}</h3>
      {finalOpen ? (
        <>
          <p>Kerjakan setelah pertemuan terakhir.</p>
          <Link to={`/tugas/${finalAssignment.id}`} className="btn btn-primary btn-small">
            Lihat Proyek Akhir ›
          </Link>
        </>
      ) : (
        <p>
          Terkunci. Selesaikan semua tugas dan pertemuan terakhir dulu.
        </p>
      )}
    </div>
  ) : null

  const deskripsiPanel = (
    <section className="section" aria-label="Deskripsi">
      {isCourseMentor && <h2>Tentang Kursus</h2>}
      {course.description && <p>{course.description}</p>}
      {enrolled && nextLesson && !noMentor && (
        <p>
          <Link to={`/lesson/${nextLesson.id}`} className="btn-mint">
            Lanjut Belajar →
          </Link>
        </p>
      )}
      {enrolled && noMentor && (
        <p className="muted">
          Menunggu mentor.
        </p>
      )}
      {isComplete && (
        <p>
          Kursus selesai.{' '}
          <Link to="/sertifikat" className="btn-mint">
            Lihat Sertifikat
          </Link>
        </p>
      )}
      {enrollBlock}
      {learnList}
      {finalProjectCard}
      {enrolled && !smpCourse && profile?.role === 'siswa' && user && (
        <CourseReviewForm courseId={course.id} courseTitle={course.title} userId={user.id} />
      )}
      {enrolled && profile?.role === 'siswa' && user && (
        <MentorRatingForm courseId={course.id} mainMentorId={course.mentor_id} studentId={user.id} />
      )}
    </section>
  )

  // (D24.12) Tab Materi gaya Mentari: tiap lesson jadi satu SEKSI —
  // header "Pertemuan {N}" + subjudul lesson + pil Section kanan atas;
  // seksi yang belum aktif hanya menampilkan header (collapsed). Di
  // dalam seksi yang aktif: 10 kartu aktivitas inline (meetingCards).
  // "Nilai per Komponen" + tautan Gradebook TIDAK dipindah (tetap di
  // bawah tab, seperti sekarang). Pengelompokan modul lama
  // (Orientasi/Section 1/Section 2 sebagai grup) diganti daftar datar
  // per pertemuan; nama grup modul tetap tampil sebagai pil di header.
  // Daftar pertemuan tertutup secara bawaan (ringkas di HP); siswa
  // mengetuk satu pertemuan untuk membukanya, satu terbuka dalam satu
  // waktu. Indeks Kursus tetap bisa membuka pertemuan tertentu.
  const expandedMeetingId = expandedLessonId === '' ? null : expandedLessonId
  const materiPanel = (
    <section className="section" aria-label="Materi">
      <h2>Kurikulum</h2>
      <div className="course-summary-chips" aria-label="Ringkasan kurikulum">
        <span>{allLessons.length} pertemuan</span>
        <span>Kerjakan berurutan</span>
        {finalAssignment && <span>1 proyek akhir</span>}
      </div>
      {enrolled && sectionSummaries.length > 0 && (
        <p className="muted">{sectionSummaries.join(' · ')}</p>
      )}
      {modulesError && <p className="error-box">{modulesError}</p>}
      {modules.length === 0 ? (
        <p className="empty">Belum ada modul di kursus ini.</p>
      ) : (
        allLessons.map((l, i) => {
          const meetingNumber = i + 1
          const done = doneIds.has(l.id)
          // Gate Master Prompt §3 (sama seperti daftar lama): siswa belum
          // boleh memulai course sebelum mentor ditetapkan. Peserta yang
          // sudah terdaftar pun terkunci bila mentor course hilang;
          // mentor pengampu dan admin tetap bisa membuka lesson.
          const mentorLocked =
            (!enrolled || noMentor) &&
            course.mentor_id !== user?.id &&
            profile?.role !== 'admin' && profile?.role !== 'founder'
          // Fase 3 SMP: kunci berurutan — pertemuan ini terbuka setelah
          // tugas pertemuan sebelumnya dikumpulkan.
          const seqLocked = enrolled && !mentorLocked && smpLessonLocked(i)
          const locked = mentorLocked || seqLocked
          const isOpen = expandedMeetingId === l.id
          // Kepala modul SMP: tampil sebelum pertemuan pertama tiap modul.
          const moduleOfLesson = modules.find((m) => m.id === l.module_id)
          const showModuleHead =
            smpCourse && moduleOfLesson && moduleOfLesson.lessons[0]?.id === l.id
          return (
            <Fragment key={l.id}>
              {showModuleHead && moduleOfLesson && (
                <div className="smp-module-head">
                  <h3>{moduleOfLesson.title}</h3>
                  {moduleOfLesson.release_label && <p>{moduleOfLesson.release_label}</p>}
                </div>
              )}
            <div key={l.id} className="meeting-section" id={`pertemuan-${meetingNumber}`}>
              <button
                type="button"
                className="meeting-section-head"
                onClick={() => setExpandedLessonId(isOpen ? '' : l.id)}
                aria-expanded={isOpen}
                disabled={locked}
              >
                <span className="meeting-num" aria-hidden="true">{meetingNumber}</span>
                <span className="meeting-section-titles">
                  <span className="meeting-section-title">{l.title}</span>
                  <span className="meeting-subtitle">
                    Pertemuan {meetingNumber}
                    {done ? ' · Selesai ✓' : locked ? ' · Terkunci' : ''}
                    {releaseLabelById.get(l.module_id) ? ` · ${releaseLabelById.get(l.module_id)}` : ''}
                  </span>
                </span>
                <span className="section-pill">{moduleLabelById.get(l.module_id) ?? 'Bagian'}</span>
                <span className="meeting-chevron" aria-hidden="true">{isOpen ? '▾' : '▸'}</span>
              </button>
              {locked && (
                <p className="muted" style={{ marginBottom: 0 }}>
                  {seqLocked
                    ? `Terkunci. Kumpulkan tugas Pertemuan ${meetingNumber - 1} dulu.`
                    : noMentor
                      ? 'Menunggu mentor.'
                      : 'Daftar dulu untuk membuka.'}
                </p>
              )}
              {isOpen && !locked && meetingCards(l, meetingNumber)}
            </div>
            </Fragment>
          )
        })
      )}
      {finalProjectCard}
    </section>
  )

  // Tab Tugas/Diskusi menghormati kunci kumulatif yang sama dengan
  // kartu langkah tab Materi — tab bukan jalan pintas. Hanya Sineas
  // Muda; alur Sineas Cilik tidak diubah. Tugas yang sudah pernah
  // dikumpulkan tetap bisa dibuka (melihat nilai/catatan mentor).
  const tabAssignmentLocked = (a: Assignment): string | null => {
    if (smpCourse || !applyStepLocks) return null
    if (a.kind === 'final_practice') {
      if (mySubmissions.some((sub) => sub.assignment_id === a.id && !sub.is_draft)) return null
      return finalUnlocked === true
        ? null
        : 'semua tugas mingguan terkumpul dan langkah wajib pertemuan terakhir'
    }
    if ((a.kind ?? 'weekly') !== 'weekly') return null
    const lesson = allLessons.find((l) => l.id === a.lesson_id)
    if (!lesson) return null
    if (mySubmissions.some((sub) => sub.assignment_id === a.id && !sub.is_draft)) return null
    const state = lessonStepState(lesson)
    return state.lockedTugas ? state.firstUnfinished : null
  }
  const tabDiscussionLocked = (d: Discussion): string | null => {
    if (smpCourse || !applyStepLocks) return null
    if (user && d.user_id === user.id) return null
    const lesson = allLessons.find((l) => l.id === d.lesson_id)
    if (!lesson) return null
    const state = lessonStepState(lesson)
    return state.lockedDiskusi ? state.firstUnfinished : null
  }

  const tugasPanel = (
    <section className="section" aria-label="Tugas">
      <h2>Penugasan Terstruktur</h2>
      {courseAssignments.length === 0 ? (
        <p className="empty">Belum ada penugasan.</p>
      ) : (
        <div className="course-list">
          {courseAssignments.map((a) => {
            const dl = deadlineInfo(a.due_date)
            const lessonTitle = lessonTitleById.get(a.lesson_id)
            const lockStep = tabAssignmentLocked(a)
            if (lockStep) {
              return (
                <div key={a.id} className="task-card" aria-disabled="true">
                  <span className="task-icon">
                    <Icon name="fileText" size={24} />
                  </span>
                  <span className="task-body">
                    <h3>{a.title}</h3>
                    {lessonTitle && <p>{lessonTitle}</p>}
                    <p>{`Terkunci. Selesaikan dulu: ${lockStep}.`}</p>
                  </span>
                </div>
              )
            }
            return (
              <Link key={a.id} to={`/tugas/${a.id}`} className="task-card">
                <span className="task-icon">
                  <Icon name="fileText" size={24} />
                </span>
                <span className="task-body">
                  <h3>{a.title}</h3>
                  {lessonTitle && <p>{lessonTitle}</p>}
                  {a.description && <p>{a.description}</p>}
                  <span className={dl.cls}>{dl.text}</span>
                </span>
              </Link>
            )
          })}
        </div>
      )}
    </section>
  )

  const diskusiPanel = (
    <section className="section" aria-label="Diskusi">
      <h2>Diskusi</h2>
      {topDiscussions.length === 0 ? (
        <p className="empty">Belum ada diskusi.</p>
      ) : (
        <ul className="discussion-list">
          {topDiscussions.map((d) => {
            const replies = replyCounts.get(d.id) ?? 0
            const lockStep = tabDiscussionLocked(d)
            if (lockStep) {
              const lessonTitle = lessonTitleById.get(d.lesson_id)
              return (
                <li key={d.id} className="discussion-item" style={{ textAlign: 'left', padding: '0.9rem 1rem' }}>
                  <p style={{ margin: 0, textAlign: 'left', lineHeight: 1.55 }}>
                    {`Diskusi${lessonTitle ? ` ${lessonTitle}` : ''} terkunci. Selesaikan dulu: ${lockStep}.`}
                  </p>
                </li>
              )
            }
            return (
              <li key={d.id} className="discussion-item" style={{ textAlign: 'left', padding: '0.9rem 1rem' }}>
                <p className="discussion-meta" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem', margin: '0 0 0.5rem', textAlign: 'left' }}>
                  <span className="discussion-author">{d.author?.name ?? 'Anggota'}</span>
                  <span>· {new Date(d.created_at).toLocaleString('id-ID')}</span>
                  {d.is_pinned ? <span className="chip">Disematkan</span> : null}
                  {d.is_resolved ? <span className="chip">Selesai</span> : null}
                </p>
                <p style={{ margin: 0, textAlign: 'left', lineHeight: 1.55 }}>{d.body}</p>
                {replies > 0 && <p className="muted" style={{ margin: '0.5rem 0 0', textAlign: 'left' }}>{replies} balasan</p>}
                <p style={{ margin: '0.5rem 0 0', textAlign: 'left' }}>
                  <Link to={`/lesson/${d.lesson_id}`}>Buka forum pertemuan →</Link>
                </p>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )

  const gradesSection = showGrades ? (
    <section className="section" aria-label="Nilai per Komponen">
      <h2>Nilai per Komponen</h2>
      {gradeError ? (
        <p className="error-box">{gradeError}</p>
      ) : gradeComponents === null ? (
        <p className="muted">Memuat nilai…</p>
      ) : (
        <>
          <ul>
            <li>
              Pretest:{' '}
              {gradeComponents.pretest === null
                ? 'belum ada nilai'
                : gradeComponents.pretest.toFixed(1)}
            </li>
            <li>
              Posttest:{' '}
              {gradeComponents.posttest === null
                ? 'belum ada nilai'
                : gradeComponents.posttest.toFixed(1)}
            </li>
            <li>
              Tugas mingguan:{' '}
              {gradeComponents.weeklyAssignments === null
                ? 'belum ada nilai'
                : gradeComponents.weeklyAssignments.toFixed(1)}
            </li>
            <li>
              Tugas praktik akhir:{' '}
              {gradeComponents.finalPractice === null
                ? 'belum ada nilai'
                : gradeComponents.finalPractice.toFixed(1)}
            </li>
            <li>
              Diskusi:{' '}
              {gradeComponents.discussion === null
                ? 'belum ada nilai'
                : gradeComponents.discussion.toFixed(1)}
            </li>
          </ul>
          <p>
            Nilai akhir:{' '}
            {gradeComponents.complete ? (
              <>
                <strong>{gradeComponents.final.toFixed(1)}</strong>{' '}
                <span className={gradeComponents.passed ? 'badge-pass' : 'badge-fail'}>
                  {gradeComponents.passed ? 'Lulus' : 'Belum lulus'}
                </span>
              </>
            ) : hasAnyGrade ? (
              'belum lengkap — tunggu semua komponen dinilai'
            ) : (
              'belum ada nilai'
            )}
          </p>
          <p className="muted">
            <Link to="/nilai">Lihat Gradebook</Link>
          </p>
        </>
      )}
    </section>
  ) : null

  // Fase 3 SMP: pengganti blok nilai persentase — badge modul + proyek
  // akhir, penjelasan rubrik 4 tingkat, dan sertifikat penyelesaian.
  const smpProgressSection = smpCourse && enrolled ? (
    <section className="section" aria-label="Badge dan Rubrik">
      <h2>Badge Kamu</h2>
      <p>
        Tidak ada nilai persen di sini. Modul lengkap = badge. Film solomu dinilai rubrik 4 tingkat:{' '}
        {Object.values(SMP_RUBRIC_LEVELS).join(' · ')}.
      </p>
      <SmpBadgeGrid badges={smpBadges} courseId={course.id} />
      {smpFinalAssignment && (
        <p style={{ marginTop: '1rem' }}>
          Baca rubrik proyek akhir dari awal di{' '}
          <Link to={`/tugas/${smpFinalAssignment.id}`}>{smpFinalAssignment.title}</Link>, biar tahu yang dinilai sebelum syuting.
        </p>
      )}
      <p className="muted">
        Semua tugas + film solo selesai? Mentor/admin menerbitkan sertifikatmu di{' '}
        <Link to="/sertifikat">Sertifikat Saya</Link>.
      </p>
    </section>
  ) : null

  const liveSection = (
    <section className="section" aria-label="Kelas Daring">
      <h2>Kelas Daring</h2>
      {liveError && <p className="error-box">{liveError}</p>}
      {liveClasses.length === 0 ? (
        <p className="empty">Belum ada kelas daring.</p>
      ) : (
        <ul>
          {liveClasses.map((lc) => (
            <li key={lc.id}>
              <strong>{lc.title}</strong>
              {lc.scheduled_at && (
                <>
                  {' · '}
                  {new Date(lc.scheduled_at).toLocaleString('id-ID', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </>
              )}
              {lc.meet_url && (
                <>
                  {' '}
                  <a href={lc.meet_url} target="_blank" rel="noreferrer">
                    Gabung
                  </a>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )

  // Panel admin: Ringkasan = deskripsi + yang dipelajari + nilai;
  // Aktivitas = tugas + diskusi + kelas live. Baris statistik
  // mentor/admin (Total Siswa, Tingkat Selesai) dihitung dari
  // enrollments + lesson_progress asli — lihat statsTask di load().
  const ringkasanPanel = (
    <>
      <section className="section" aria-label="Ringkasan">
        {course.description && <p>{course.description}</p>}
        {learnList}
        {enrollBlock}
      </section>
      {gradesSection}
    </>
  )
  const aktivitasPanel = (
    <>
      {tugasPanel}
      {diskusiPanel}
      {liveSection}
    </>
  )

  // K6: Tugas/Diskusi hanya untuk peserta course + mentor pengampu —
  // tamu dan siswa yang belum terdaftar tidak melihat isinya.
  const canSeeCourseContent = enrolled || isCourseMentor || isAdmin
  const tabList = isAdmin
    ? [
        { id: 'ringkasan', label: 'Ringkasan' },
        { id: 'aktivitas', label: 'Aktivitas' },
      ]
    : [
        { id: 'deskripsi', label: 'Deskripsi' },
        { id: 'materi', label: 'Materi' },
        ...(canSeeCourseContent
          ? [
              { id: 'tugas', label: 'Tugas' },
              { id: 'diskusi', label: 'Diskusi' },
            ]
          : []),
      ]
  const activeTabId = tabList.some((t) => t.id === activeTab) ? activeTab : tabList[0].id

  return (
    <div className="page">
      <Link to="/akademi" className="back-link">
        ← Akademi
      </Link>
      {heroSrc ? (
        <img className="detail-hero-img" src={heroSrc} alt="" />
      ) : (
        <div className="detail-hero-fallback">
          <Icon name="film" size={48} />
        </div>
      )}
      <div className="detail-title-row">
        <h1>{course.title}</h1>
        {course.mentor_id && (
          <span className="pill-active">{enrolled && isComplete ? 'Selesai' : 'Aktif'}</span>
        )}
      </div>
      <p className="muted">
        {course.category ?? 'Lainnya'} · {course.level ?? 'Semua level'}
        {week ? ` · ${week}` : ''} · Mentor:{' '}
        {/* Kursus SMP: guru tampil sebagai "Mentor Sineas" tanpa nama
            pribadi (keputusan 18 Des 2026), sama seperti kartu Topik
            Diskusi di LessonDetailPage. */}
        {(smpCourse || !user) && course.mentor_id
          ? 'Mentor Sineas'
          : mentorFailed
            ? 'gagal dimuat'
            : (mentorName ?? 'Belum ditugaskan')}
      </p>
      {allLessons.length > 0 && (
        <div className="course-summary-chips" aria-label="Ringkasan kursus">
          <span>{allLessons.length} pertemuan</span>
          {week && <span>{week}</span>}
          <span>Belajar berurutan</span>
          {finalAssignment && <span>1 proyek akhir</span>}
        </div>
      )}
      {enrolled && allLessons.length > 0 && (
        // LC5: progres diringkas jadi satu baris (teks + bar) — sebelumnya
        // kartu putih besar yang isinya hanya "0 dari 11 materi · 0%"
        // dengan bar 0% yang tidak terlihat.
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', margin: '0.75rem 0' }}>
          <p className="muted" style={{ margin: 0, whiteSpace: 'nowrap' }}>
            {smpCourse
              ? `${doneCount} dari ${allLessons.length} pertemuan selesai`
              : `${doneCount} dari ${allLessons.length} materi · ${percent}%`}
          </p>
          <div
            className="progress-track"
            style={{ flex: 1, minWidth: 0, marginTop: 0 }}
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Progres ${course.title}: ${percent} persen`}
          >
            <div className="progress-fill" style={{ width: `${percent}%` }} />
          </div>
        </div>
      )}

      {notice && <p className="notice-box">{notice}</p>}

      {isCourseMentor && (
        <p>
          <Link to={`/mentor/course/${course.id}`} className="btn btn-secondary">
            Kelola Kursus
          </Link>
        </p>
      )}

      {(isCourseMentor || isAdmin) && courseStats !== null && (
        <div className="stat-grid" role="group" aria-label="Statistik kursus">
          <div className="stat-card">
            <span className="stat-num">{courseStats.students ?? '—'}</span>
            <span className="stat-label">Total Siswa</span>
          </div>
          <div className="stat-card">
            <span className="stat-num">
              {courseStats.completionPct === null ? '—' : `${courseStats.completionPct}%`}
            </span>
            <span className="stat-label">Tingkat Selesai</span>
          </div>
        </div>
      )}

      {/* (D24.13) Tombol pembuka drawer Course Index + Grade Book (D25). */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '0.75rem' }}>
        <button type="button" className="btn btn-ghost btn-small" onClick={() => setIndexOpen(true)}>
          ☰ Indeks Kursus
        </button>
        {/* Kursus SMP tidak memakai buku nilai persentase (Fase 3);
            tamu tidak punya nilai, tombol Gradebook disembunyikan. */}
        {!smpCourse && user && (
          <Link to={`/course/${course.id}/gradebook`} className="btn btn-ghost btn-small">
            Gradebook
          </Link>
        )}
      </div>

      <div className="detail-tabs" role="tablist" aria-label="Bagian kursus">
        {tabList.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`detail-tab ${activeTabId === t.id ? 'active' : ''}`}
            onClick={() => setActiveTab(t.id)}
            aria-pressed={activeTabId === t.id}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isAdmin ? (
        activeTabId === 'ringkasan' ? ringkasanPanel : aktivitasPanel
      ) : (
        <>
          {activeTabId === 'deskripsi' && deskripsiPanel}
          {activeTabId === 'materi' && materiPanel}
          {canSeeCourseContent && activeTabId === 'tugas' && tugasPanel}
          {canSeeCourseContent && activeTabId === 'diskusi' && diskusiPanel}
          {gradesSection}
          {smpProgressSection}
          {/* K6: tautan Meet Kelas Live hanya untuk peserta + mentor course. */}
          {canSeeCourseContent ? (
            liveSection
          ) : (
            <section className="section" aria-label="Kelas Daring">
              <h2>Kelas Daring</h2>
              <p className="muted">
                Kelas daring hanya untuk siswa kursus ini.
                {!user ? (
                  <>
                    {' '}
                    <Link to="/login">Masuk</Link> lalu daftar ke kursus ini.
                  </>
                ) : (
                  ' Daftar dulu lewat tombol di atas.'
                )}
              </p>
            </section>
          )}
        </>
      )}

      {/* (D24.13) Drawer Course Index: General → atas halaman; pertemuan
          → buka tab Materi + expand seksi itu + scroll ke sana; langkah →
          scroll ke kartu langkah itu di seksi yang dibuka. Scroll
          ditunda 50 ms supaya tab Materi sempat ter-render dulu. */}
      <CourseIndexDrawer
        open={indexOpen}
        onClose={() => setIndexOpen(false)}
        courseTitle={course.title}
        items={allLessons.map((l, i) => {
          // Indeks = langkah yang kartunya benar-benar ada di pertemuan
          // itu (sama dengan halaman pertemuan): tanpa langkah kosong,
          // Kelas Daring hanya bila dijadwalkan, label Video Ajar.
          if (smpCourse) {
            return {
              id: l.id,
              meetingNumber: i + 1,
              title: l.title,
              steps: [
                { label: 'Materi Pertemuan', stepIndex: 1 },
                { label: 'Video Pendamping', stepIndex: 2 },
                { label: 'Tugas Pertemuan', stepIndex: 6 },
                { label: 'Diskusi', stepIndex: 8 },
              ],
            }
          }
          const st = lessonStepState(l)
          const rs = (lessonResourcesById[l.id] ?? []).filter(
            (r) => !(r.kind === 'reading' && r.title === 'Topik diskusi'),
          )
          const steps = [
            st.pretests.length > 0 ? { label: 'Pretest', stepIndex: 0 } : null,
            { label: 'Materi Inti SINEVERSE', stepIndex: 1 },
            {
              label: rs.some((r) => r.kind === 'video' && r.title.startsWith('Video Ajar SINEVERSE'))
                ? 'Video Ajar'
                : 'Video Pendukung',
              stepIndex: 2,
            },
            { label: 'Presentasi', stepIndex: 3 },
            rs.some(
              (r) =>
                (r.kind === 'link' || (r.kind === 'reading' && r.url)) &&
                !r.title.startsWith('Materi Inti SINEVERSE'),
            )
              ? { label: 'Referensi Bacaan', stepIndex: 4 }
              : null,
            rs.some((r) => r.kind === 'image' || r.kind === 'file')
              ? { label: 'Pendukung Lainnya', stepIndex: 5 }
              : null,
            st.lessonAssignments.length > 0
              ? { label: 'Penugasan Terstruktur', stepIndex: 6 }
              : null,
            upcomingLive.length > 0 ? { label: 'Tautan Kelas Daring', stepIndex: 7 } : null,
            { label: 'Forum Diskusi', stepIndex: 8 },
            st.posttests.length > 0 ? { label: 'Posttest', stepIndex: 9 } : null,
          ].filter((x): x is { label: string; stepIndex: number } => x !== null)
          return { id: l.id, meetingNumber: i + 1, title: l.title, steps }
        })}
        activeId={expandedMeetingId}
        onSelectGeneral={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onSelectItem={(item) => {
          setActiveTab('materi')
          setExpandedLessonId(item.id)
          window.setTimeout(() => {
            document
              .getElementById(`pertemuan-${item.meetingNumber ?? 0}`)
              ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }, 50)
        }}
        onSelectStep={(item, stepIndex) => {
          setActiveTab('materi')
          setExpandedLessonId(item.id)
          window.setTimeout(() => {
            document
              .getElementById(`course-step-${item.id}-${stepIndex}`)
              ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }, 50)
        }}
      />
    </div>
  )
}
