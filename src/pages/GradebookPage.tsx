// SINEVERSE — Gradebook pribadi: hanya baris pengguna yang sedang masuk.
// Nilai akhir (formula master prompt, keputusan Arif 21 Nov 23:18, opsi 1):
//   Pretest 5% + Posttest 15% + Tugas mingguan 30%
//   + Tugas praktik akhir 40% + Partisipasi diskusi 10%.
//   Nilai akhir + status lulus HANYA tampil bila kelima komponen wajib
//   sudah ada nilainya; komponen kosong = "Belum lengkap".
//   Lulus bila lengkap dan >= ambang. Ujian kompetensi TIDAK masuk gradebook
//   (tetap terpisah di ExamsPage).
// Sumber komponen: quiz_attempts (pretest/posttest, skor terbaik per
// kuis), submissions (tugas yang sudah dinilai), discussions
// (partisipasi). Quiz biasa/arsip dan tugas data uji tidak masuk nilai.
// Nilai Akhir + status lulus dari server (migrasi 162,
// get_my_grade_statuses): "Lulus" hanya bila sertifikat valid sudah
// terbit di server, bukan dari hitungan klien.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { GRADEBOOK_WEIGHTS, PASSING_GRADE } from '../lib/brand'
import {
  avgOrNull,
  bestScoresByQuiz,
  buildGradeComponents,
  discussionParticipationScore,
  missingGradeComponents,
  serverGradeVerdict,
  type ServerGradeStatus,
} from '../lib/grading'
import {
  fetchAssignmentsForLessons,
  fetchCourseLessons,
  fetchCourses,
  fetchDiscussionsForLessons,
  fetchEnrollments,
  fetchMyGradeStatuses,
  fetchQuizAttempts,
  fetchQuizzesForLessons,
  fetchSubmissions,
} from '../lib/supabase'
import type {
  Assignment,
  Course,
  Discussion,
  GradeComponents,
  Quiz,
  QuizAttempt,
  Submission,
} from '../lib/types'
import PageHeader from '../components/PageHeader'
import Icon from '../components/icons'
import { isSmpCourse } from '../lib/jenjang'
import { friendlyError } from '../lib/friendlyError'

interface CourseGrade {
  course: Course
  components: GradeComponents
  /** Status resmi server (migrasi 162); null = RPC belum tersedia. */
  server: ServerGradeStatus | null
}

/** Lima komponen nilai satu course untuk satu pengguna, dari data mentah
 *  course itu (kuis + tugas + percobaan + pengumpulan + postingan diskusi
 *  pengguna). Quiz biasa (kind='quiz') tidak masuk komponen mana pun;
 *  tugas lama tanpa kind dibaca sebagai tugas mingguan. */
function computeGradeComponents(
  quizzes: Quiz[],
  assignments: Assignment[],
  quizAttempts: QuizAttempt[],
  submissions: Submission[],
  userPosts: Discussion[],
): GradeComponents {
  const best = bestScoresByQuiz(quizAttempts)
  const pretestIds = new Set(
    quizzes
      .filter((q) => q.kind === 'pretest' && !q.is_archived)
      .map((q) => q.id),
  )
  const posttestIds = new Set(
    quizzes
      .filter((q) => q.kind === 'posttest' && !q.is_archived)
      .map((q) => q.id),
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
  // Tugas data uji (counts_toward_grade=false, migrasi 162) tidak masuk
  // komponen mana pun, sama seperti server.
  const weeklyIds = new Set(
    assignments
      .filter(
        (a) => (a.kind ?? 'weekly') === 'weekly' && a.counts_toward_grade !== false,
      )
      .map((a) => a.id),
  )
  const finalIds = new Set(
    assignments
      .filter((a) => a.kind === 'final_practice' && a.counts_toward_grade !== false)
      .map((a) => a.id),
  )
  // Skor per tugas = submission dinilai terbaru (selaras server), bukan
  // rata-rata semua versi pengiriman.
  const latestScored = new Map<string, Submission>()
  for (const s of submissions) {
    if (s.score === null) continue
    const prev = latestScored.get(s.assignment_id)
    if (!prev || +new Date(s.submitted_at) > +new Date(prev.submitted_at)) {
      latestScored.set(s.assignment_id, s)
    }
  }
  const latest = [...latestScored.values()]
  const weeklyAssignments = avgOrNull(
    latest
      .filter((s) => weeklyIds.has(s.assignment_id))
      .map((s) => s.score as number),
  )
  const finalPractice = avgOrNull(
    latest
      .filter((s) => finalIds.has(s.assignment_id))
      .map((s) => s.score as number),
  )
  const discussion = discussionParticipationScore(userPosts)
  return buildGradeComponents(
    { pretest, posttest, weeklyAssignments, finalPractice, discussion },
    GRADEBOOK_WEIGHTS,
    PASSING_GRADE,
  )
}

export default function GradebookPage() {
  const { user } = useAuth()
  const [grades, setGrades] = useState<CourseGrade[]>([])
  // Fase 3 SMP: kursus SMP tidak masuk buku nilai persentase — dinilai
  // rubrik + badge. Judulnya dicatat untuk penjelasan di halaman.
  const [smpCourseTitles, setSmpCourseTitles] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    const currentUser = user
    let cancelled = false
    async function load() {
      try {
        const [enrollments, quizAttempts, submissions, serverStatuses] =
          await Promise.all([
            fetchEnrollments(currentUser.id),
            fetchQuizAttempts(currentUser.id),
            fetchSubmissions(currentUser.id),
            // RPC migrasi 162; sebelum migrasi diterapkan halaman tetap
            // jalan, tetapi status tidak pernah dinyatakan lulus.
            fetchMyGradeStatuses().catch(() => []),
          ])
        const serverByCourse = new Map(
          serverStatuses.map((s) => [
            s.course_id,
            {
              finalGrade: s.final_grade,
              eligibleGrade: s.eligible_grade,
              certificateSerial: s.certificate_serial,
              finalPracticeMin: s.final_practice_min,
            } satisfies ServerGradeStatus,
          ]),
        )
        if (cancelled) return
        const courses = await fetchCourses()
        const byId = new Map(courses.map((c) => [c.id, c]))
        // Lesson semua course yang diambil, diambil paralel (bukan satu per
        // satu) supaya halaman nilai tidak lama memuat.
        const lessonsPerCourse = await Promise.all(
          enrollments.map(async (enr) => ({
            courseId: enr.course_id,
            lessons: await fetchCourseLessons(enr.course_id),
          })),
        )
        const lessonIds = lessonsPerCourse.flatMap((x) => x.lessons.map((l) => l.id))
        const [quizzes, assignments, discussions] = await Promise.all([
          fetchQuizzesForLessons(lessonIds),
          fetchAssignmentsForLessons(lessonIds),
          fetchDiscussionsForLessons(lessonIds),
        ])
        const quizByLesson = new Map<string, Quiz[]>()
        const assignByLesson = new Map<string, Assignment[]>()
        for (const q of quizzes) {
          const arr = quizByLesson.get(q.lesson_id) ?? []
          arr.push(q)
          quizByLesson.set(q.lesson_id, arr)
        }
        for (const a of assignments) {
          const arr = assignByLesson.get(a.lesson_id) ?? []
          arr.push(a)
          assignByLesson.set(a.lesson_id, arr)
        }
        const rows: CourseGrade[] = []
        const smpTitles: string[] = []
        for (const enr of enrollments) {
          const course = byId.get(enr.course_id)
          if (!course) continue
          if (isSmpCourse(course)) {
            smpTitles.push(course.title)
            continue
          }
          const entry = lessonsPerCourse.find((x) => x.courseId === enr.course_id)
          const lessons = entry?.lessons ?? []
          const courseLessonIds = lessons.map((l) => l.id)
          const lessonIdSet = new Set(courseLessonIds)
          const courseQuizzes = courseLessonIds.flatMap((id) => quizByLesson.get(id) ?? [])
          const courseAssignments = courseLessonIds.flatMap(
            (id) => assignByLesson.get(id) ?? [],
          )
          const quizIds = new Set(courseQuizzes.map((q) => q.id))
          const assignmentIds = new Set(courseAssignments.map((a) => a.id))
          const courseAttempts = quizAttempts.filter((att) => quizIds.has(att.quiz_id))
          const courseSubmissions = submissions.filter((s) =>
            assignmentIds.has(s.assignment_id),
          )
          const coursePosts = discussions.filter(
            (d) => lessonIdSet.has(d.lesson_id) && d.user_id === currentUser.id,
          )
          rows.push({
            course,
            server: serverByCourse.get(course.id) ?? null,
            components: computeGradeComponents(
              courseQuizzes,
              courseAssignments,
              courseAttempts,
              courseSubmissions,
              coursePosts,
            ),
          })
        }
        if (!cancelled) {
          setGrades(rows)
          setSmpCourseTitles(smpTitles)
        }
      } catch (err) {
        if (!cancelled) setError(friendlyError(err, 'Gagal memuat Gradebook.'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [user])

  if (loading) {
    return (
      <div className="page">
        <p className="muted">Memuat nilai…</p>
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

  // Rata-rata hanya dari nilai akhir RESMI server (migrasi 162) — kursus
  // yang komponennya belum lengkap semua belum punya nilai akhir, jadi
  // tidak ikut rata-rata/predikat.
  const serverFinals = grades
    .map((g) => g.server?.finalGrade)
    .filter((v): v is number => v !== null && v !== undefined)
  const avg =
    serverFinals.length > 0
      ? Math.round(
          serverFinals.reduce((sum, v) => sum + v, 0) / serverFinals.length,
        )
      : null
  const predikat =
    avg === null
      ? null
      : avg >= 85
        ? 'Sangat Baik'
        : avg >= 70
          ? 'Baik'
          : avg >= 60
            ? 'Cukup'
            : 'Perlu Latihan'

  return (
    <div className="page">
      <PageHeader
        icon="grade"
        title="Gradebook"
        subtitle={
          grades.length === 0 && smpCourseTitles.length > 0
            ? 'Kursus SMP dinilai rubrik + badge.'
            : `Nilai per kursus · Lulus ≥ ${PASSING_GRADE} bila lengkap`
        }
      />
      {smpCourseTitles.length > 0 && (
        <p className="notice-box">
          {smpCourseTitles.join(', ')}: dinilai rubrik + badge — lihat{' '}
          <Link to="/profil">profilmu</Link>.
        </p>
      )}
      {avg !== null && (
        <div className="grade-hero">
          <span className="grade-trophy">
            <Icon name="trophy" size={56} />
          </span>
          <div className="grade-hero-body">
            <p>Rata-rata Nilai</p>
            <span className="grade-avg">{avg} / 100</span>
            {predikat && (
              <span className="grade-predikat">
                <Icon name="check" size={14} />
                {predikat}
              </span>
            )}
          </div>
        </div>
      )}
      {grades.length === 0 ? (
        smpCourseTitles.length > 0 ? null : (
          <p className="empty">
            Belum ada kursus. <Link to="/akademi">Jelajahi Akademi</Link>
          </p>
        )
      ) : (
        <>
          <div className="grade-table-wrap">
            <table className="grade-table">
              <thead>
                <tr>
                  {/* LC5: lebar kolom minimum + header tidak membungkus —
                      sebelumnya "Tugas Mingguan (30%)" terpotong baris. */}
                  <th style={{ minWidth: 180 }}>Kursus</th>
                  <th style={{ whiteSpace: 'nowrap' }}>Pretest</th>
                  <th style={{ whiteSpace: 'nowrap' }}>Posttest</th>
                  <th style={{ whiteSpace: 'nowrap' }}>Tugas</th>
                  <th style={{ whiteSpace: 'nowrap' }}>Praktik Akhir</th>
                  <th style={{ whiteSpace: 'nowrap' }}>Diskusi</th>
                  <th style={{ whiteSpace: 'nowrap' }}>Akhir</th>
                  <th style={{ whiteSpace: 'nowrap' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {grades.map((g) => {
                  // K13: course tanpa satu pun komponen nilai BUKAN "0.0 /
                  // Belum lulus" — tidak ada nilai sama sekali (dulu baris
                  // ini yang membuat Gradebook bertentangan dengan
                  // notifikasi nilai yang sudah masuk).
                  const hasAnyGrade =
                    g.components.pretest !== null ||
                    g.components.posttest !== null ||
                    g.components.weeklyAssignments !== null ||
                    g.components.finalPractice !== null ||
                    g.components.discussion !== null
                  const missing = missingGradeComponents(g.components)
                  const verdict = serverGradeVerdict(g.server, PASSING_GRADE)
                  return (
                  <tr key={g.course.id}>
                    <td>
                      <Link to={`/course/${g.course.id}`}>{g.course.title}</Link>
                      <br />
                      {/* (D25) Rekap per aktivitas tiap course ada di Grade Book. */}
                      <Link
                        to={`/course/${g.course.id}/gradebook`}
                        style={{ fontSize: '0.85rem' }}
                      >
                        Detail per aktivitas
                      </Link>
                    </td>
                    <td>
                      {g.components.pretest === null ? '—' : g.components.pretest.toFixed(1)}
                    </td>
                    <td>
                      {g.components.posttest === null
                        ? '—'
                        : g.components.posttest.toFixed(1)}
                    </td>
                    <td>
                      {g.components.weeklyAssignments === null
                        ? '—'
                        : g.components.weeklyAssignments.toFixed(1)}
                    </td>
                    <td>
                      {g.components.finalPractice === null
                        ? '—'
                        : g.components.finalPractice.toFixed(1)}
                    </td>
                    <td>
                      {g.components.discussion === null
                        ? '—'
                        : g.components.discussion.toFixed(1)}
                    </td>
                    <td>
                      <strong>
                        {g.server?.finalGrade !== null &&
                        g.server?.finalGrade !== undefined
                          ? g.server.finalGrade.toFixed(1)
                          : '—'}
                      </strong>
                    </td>
                    <td>
                      {!hasAnyGrade ? (
                        <span className="muted">Belum ada nilai</span>
                      ) : verdict.label === 'Belum lengkap' ? (
                        <span className="muted">
                          Belum lengkap
                          <br />
                          <small>
                            {missing.length > 0
                              ? `Kurang: ${missing.join(', ')}`
                              : 'Ada komponen yang belum selesai dinilai semua'}
                          </small>
                        </span>
                      ) : (
                        <>
                          <span className={verdict.passed ? 'badge-pass' : 'badge-fail'}>
                            {verdict.label}
                          </span>
                          {verdict.detail && (
                            <>
                              <br />
                              <small className="muted">{verdict.detail}</small>
                            </>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      <p className="muted" style={{ fontSize: '0.85rem' }}>
        — = belum dinilai. Nilai akhir dihitung server; status Lulus hanya
        tampil bila sertifikat kursus sudah terbit (syaratnya lengkap, nilai
        akhir &ge; {PASSING_GRADE}, praktik akhir minimal 70).
      </p>
    </div>
  )
}
