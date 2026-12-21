// SINEVERSE — Gradebook khusus Sineas Cilik (Arif 21 Des 2026).
//
// Semua nilai pertemuan dalam satu tempat, versi anak: bintang
// Pretest/Posttest, rubrik Penugasan Terstruktur dari mentor,
// status Forum, badge modul, progres 12 pertemuan. Tanpa persen,
// tanpa peringkat antar siswa.
//
// Data dari sumber yang sama dengan penilaian live (bukan hitungan
// terpisah): cilik_quiz_scores, submissions, discussions,
// lesson_progress, dan computeSmpBadges. Dipakai siswa (nilai
// sendiri di /nilai) dan mentor/admin (per siswa di gradebook
// kursus) — RLS server yang membatasi siapa boleh membaca apa.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchCilikQuizScores, type CilikQuizScore } from '../lib/cilikQuiz'
import { friendlyError } from '../lib/friendlyError'
import { computeSmpBadges, smpRubricLevelLabel, type SmpBadge } from '../lib/smpBadges'
import {
  fetchAssignmentsForLessons,
  fetchDiscussionsForLessons,
  fetchLessonProgress,
  fetchLessons,
  fetchModules,
  fetchSubmissions,
} from '../lib/supabase'
import type { Assignment, Course, Lesson, Module, Submission } from '../lib/types'

interface MeetingRow {
  lesson: Lesson
  number: number
  pretest: CilikQuizScore | null
  posttest: CilikQuizScore | null
  assignment: Assignment | null
  submission: Submission | null
  /** Pengumpulan terakhir yang sudah dinilai mentor (bisa bukan yang
   *  terbaru bila siswa kirim ulang sesudah dinilai — nilai lama
   *  tidak boleh hilang dari tampilan, audit 22 Des 2026). */
  gradedSubmission: Submission | null
  forumCount: number
  completed: boolean
  locked: boolean
}

interface ModuleRow {
  module: Module
  meetings: MeetingRow[]
  badge: SmpBadge | null
}

function scoreText(s: CilikQuizScore | null): string {
  return s ? `⭐ ${s.best_score}/${s.total}` : '—'
}

export default function CilikGradebook({
  course,
  studentId,
  studentName,
}: {
  course: Course
  studentId: string
  studentName?: string | null
}) {
  const [modules, setModules] = useState<ModuleRow[]>([])
  const [badges, setBadges] = useState<SmpBadge[]>([])
  const [doneCount, setDoneCount] = useState(0)
  const [totalCount, setTotalCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const mods = await fetchModules(course.id)
        const lessonsPerModule = await Promise.all(
          mods.map(async (m) => ({ module: m, lessons: await fetchLessons(m.id) })),
        )
        const lessons = lessonsPerModule.flatMap((x) => x.lessons)
        const lessonIds = lessons.map((l) => l.id)
        const [assignments, submissions, quizScores, discussions, progress] =
          await Promise.all([
            fetchAssignmentsForLessons(lessonIds),
            fetchSubmissions(studentId),
            fetchCilikQuizScores(studentId).catch(() => [] as CilikQuizScore[]),
            fetchDiscussionsForLessons(lessonIds).catch(() => []),
            fetchLessonProgress(studentId).catch(() => []),
          ])
        if (cancelled) return

        const assignmentByLesson = new Map<string, Assignment>()
        for (const a of assignments) {
          if (a.counts_toward_grade === false) continue
          const prev = assignmentByLesson.get(a.lesson_id)
          // Tugas pertemuan tampil; praktik akhir hanya bila tidak ada
          // tugas pertemuan di lesson yang sama.
          if (!prev || (prev.kind === 'final_practice' && a.kind !== 'final_practice')) {
            assignmentByLesson.set(a.lesson_id, a)
          }
        }
        // Pengumpulan terbaru yang bukan draf, sama seperti penilaian.
        const submissionByAssignment = new Map<string, Submission>()
        // Pengumpulan terakhir yang sudah dinilai: kirim ulang sesudah
        // dinilai tidak menyembunyikan nilai + catatan mentor lama.
        const gradedByAssignment = new Map<string, Submission>()
        for (const s of submissions) {
          if (s.is_draft) continue
          const prev = submissionByAssignment.get(s.assignment_id)
          if (!prev || +new Date(s.submitted_at) > +new Date(prev.submitted_at)) {
            submissionByAssignment.set(s.assignment_id, s)
          }
          if (s.score !== null) {
            const prevGraded = gradedByAssignment.get(s.assignment_id)
            if (!prevGraded || +new Date(s.submitted_at) > +new Date(prevGraded.submitted_at)) {
              gradedByAssignment.set(s.assignment_id, s)
            }
          }
        }
        const quizByLessonKind = new Map<string, CilikQuizScore>()
        for (const q of quizScores) quizByLessonKind.set(`${q.lesson_id}:${q.kind}`, q)
        const forumByLesson = new Map<string, number>()
        for (const d of discussions) {
          if (d.user_id !== studentId) continue
          if (d.moderation_status === 'ditolak') continue
          forumByLesson.set(d.lesson_id, (forumByLesson.get(d.lesson_id) ?? 0) + 1)
        }
        const completedIds = new Set(
          progress.filter((p) => p.status === 'completed').map((p) => p.lesson_id),
        )

        const submittedIds = new Set(submissionByAssignment.keys())
        const posttestDoneIds = new Set(
          quizScores.filter((q) => q.kind === 'akhir').map((q) => q.lesson_id),
        )
        const allBadges = computeSmpBadges(
          lessonsPerModule.map((x) => ({ ...x.module, lessons: x.lessons })),
          assignments,
          submittedIds,
          posttestDoneIds,
          completedIds,
        )
        const badgeByModuleId = new Map<string, SmpBadge>()
        lessonsPerModule.forEach((x, i) => {
          if (allBadges[i]) badgeByModuleId.set(x.module.id, allBadges[i])
        })

        let number = 0
        let firstOpenSeen = false
        const rows: ModuleRow[] = lessonsPerModule.map(({ module, lessons: ls }) => ({
          module,
          badge: badgeByModuleId.get(module.id) ?? null,
          meetings: ls.map((lesson) => {
            number += 1
            const assignment = assignmentByLesson.get(lesson.id) ?? null
            const completed = completedIds.has(lesson.id)
            const locked = !completed && firstOpenSeen
            if (!completed) firstOpenSeen = true
            return {
              lesson,
              number,
              pretest: quizByLessonKind.get(`${lesson.id}:awal`) ?? null,
              posttest: quizByLessonKind.get(`${lesson.id}:akhir`) ?? null,
              assignment,
              submission: assignment
                ? (submissionByAssignment.get(assignment.id) ?? null)
                : null,
              gradedSubmission: assignment
                ? (gradedByAssignment.get(assignment.id) ?? null)
                : null,
              forumCount: forumByLesson.get(lesson.id) ?? 0,
              completed,
              locked,
            }
          }),
        }))
        setModules(rows)
        setBadges(allBadges)
        setDoneCount(lessons.filter((l) => completedIds.has(l.id)).length)
        setTotalCount(lessons.length)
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
  }, [course.id, studentId])

  if (loading) return <p className="muted">Memuat nilai…</p>
  if (error) return <p className="error-box">{error}</p>

  const earnedBadges = badges.filter((b) => b.earned).length

  return (
    <section className="cilik-gradebook" aria-label={`Gradebook ${course.title}`}>
      <div className="cilik-grade-hero">
        <img src="/sineas-cilik/saka-kirana-pandu.svg" alt="Saka dan Kirana" />
        <div>
          <h2>{studentName ? `Nilai ${studentName}` : 'Nilaiku'} ⭐</h2>
          <p>
            {doneCount} dari {totalCount} pertemuan selesai · {earnedBadges} dari{' '}
            {badges.length} badge
          </p>
          <div className="cilik-grade-dots" aria-hidden="true">
            {Array.from({ length: totalCount }, (_, i) => (
              <span key={i} className={i < doneCount ? 'done' : ''} />
            ))}
          </div>
        </div>
      </div>

      {badges.length > 0 && (
        <ul className="smp-badge-chips cilik-grade-badges">
          {badges.map((b) => (
            <li key={b.id} className={b.earned ? 'earned' : 'locked'}>
              {b.image && <img className="smp-badge-chip-img" src={b.image} alt="" />}
              {b.label}
              {b.earned ? ' ✓' : ''}
            </li>
          ))}
        </ul>
      )}

      {modules.map(({ module, meetings, badge }) => (
        <div key={module.id} className="cilik-grade-module">
          <h3>
            {module.title}
            {badge && (
              <span className={`cilik-grade-badge-pill${badge.earned ? ' earned' : ''}`}>
                {badge.earned ? `🏆 ${badge.label}` : `Badge: ${badge.label}`}
              </span>
            )}
          </h3>
          {badge && !badge.earned && <p className="muted cilik-grade-badge-progress">{badge.progressText}</p>}
          <div className="cilik-grade-rows">
            {meetings.map((m) => {
              const rubric = m.gradedSubmission
                ? smpRubricLevelLabel(m.gradedSubmission.score)
                : null
              const resubmittedAfterGrading =
                m.submission !== null &&
                m.gradedSubmission !== null &&
                m.submission.id !== m.gradedSubmission.id
              return (
                <article
                  key={m.lesson.id}
                  className={`cilik-grade-row${m.locked ? ' locked' : ''}${m.completed ? ' done' : ''}`}
                >
                  <div className="cilik-grade-meeting">
                    <span className="cilik-grade-num">{m.completed ? '✓' : m.number}</span>
                    <div>
                      <strong>
                        Pertemuan {m.number}
                        {m.locked ? ' 🔒' : ''}
                      </strong>
                      <span>{m.lesson.title}</span>
                    </div>
                  </div>
                  <dl className="cilik-grade-cells">
                    <div>
                      <dt>Pretest</dt>
                      <dd>{scoreText(m.pretest)}</dd>
                    </div>
                    <div>
                      <dt>Penugasan</dt>
                      <dd>
                        {rubric
                          ? `${rubric}${resubmittedAfterGrading ? ' · kirim ulang menunggu nilai' : ''}`
                          : m.submission
                            ? 'Terkumpul, menunggu nilai'
                            : '—'}
                      </dd>
                    </div>
                    <div>
                      <dt>Forum</dt>
                      <dd>{m.forumCount >= 2 ? '✓ Selesai' : `${m.forumCount}/2`}</dd>
                    </div>
                    <div>
                      <dt>Posttest</dt>
                      <dd>{scoreText(m.posttest)}</dd>
                    </div>
                  </dl>
                  {(m.gradedSubmission?.feedback ?? m.submission?.feedback) && (
                    <p className="cilik-grade-feedback">
                      Catatan mentor: {m.gradedSubmission?.feedback ?? m.submission?.feedback}
                    </p>
                  )}
                </article>
              )
            })}
          </div>
        </div>
      ))}

      <p className="muted cilik-grade-note">
        — = belum dikerjakan. <Link to={`/course/${course.id}`}>Buka kursus</Link>
      </p>
    </section>
  )
}
