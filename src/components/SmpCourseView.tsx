// SINEVERSE — ruang belajar Sineas Cilik: halaman kursus ala daftar
// misi (mockup disetujui Arif 21 Des 2026). Saka & Kirana menyambut,
// daftar 12 pertemuan per modul, status Mulai/Terkunci/Selesai,
// progres x/12 tanpa persen/peringkat. Maskot hanya di ruang belajar
// Sineas Cilik ini.
import { Link } from 'react-router-dom'
import Icon from './icons'
import SmpBadgeGrid from './SmpBadgeGrid'
import CilikCourseReviewForm from './CilikCourseReviewForm'
import { useAuth } from '../context/AuthContext'
import { cilikMeeting } from '../lib/smpCilikContent'
import type { SmpBadge } from '../lib/smpBadges'
import type { Assignment, Course, Lesson, Module } from '../lib/types'

export interface SmpCourseViewProps {
  course: Course
  modules: (Module & { lessons: Lesson[] })[]
  assignments: Assignment[]
  submittedAssignmentIds: Set<string>
  /** Lesson tuntas semua langkah (lesson_progress tersinkron server,
   *  migrasi 212). Status Selesai + banner + kuesioner dari sini,
   *  bukan tugas saja (audit 22 Des 2026). */
  completedLessonIds?: Set<string>
  locked: (index: number) => boolean
  badges: SmpBadge[]
  finalAssignment: Assignment | null
}

export default function SmpCourseView({
  course,
  modules,
  assignments,
  submittedAssignmentIds,
  completedLessonIds,
  locked,
  badges,
  finalAssignment,
}: SmpCourseViewProps) {
  const { user } = useAuth()
  const orderedModules = [...modules]
    .sort((a, b) => a.order_index - b.order_index)
    .filter((m) => m.lessons.length > 0)
  const allLessons = orderedModules.flatMap((m) => m.lessons)
  const total = allLessons.length

  const stateOf = (lesson: Lesson, index: number) => {
    const lessonAssignments = assignments.filter((a) => a.lesson_id === lesson.id)
    const submitted =
      lessonAssignments.length > 0 &&
      lessonAssignments.every((a) => submittedAssignmentIds.has(a.id))
    const complete = completedLessonIds?.has(lesson.id) ?? false
    return { submitted, complete, isLocked: !complete && locked(index) }
  }
  const doneCount = allLessons.filter((l, i) => stateOf(l, i).complete).length
  const nextIndex = allLessons.findIndex((l, i) => {
    const s = stateOf(l, i)
    return !s.complete && !s.isLocked
  })
  const nextLesson = nextIndex >= 0 ? allLessons[nextIndex] : null

  let counter = 0
  return (
    <div className="page cilik-course">
      <section className="cilik-hero" aria-label={course.title}>
        <div className="cilik-hero-text">
          <p className="cilik-hero-eyebrow">Sineas Cilik</p>
          <h1>{course.title}</h1>
          <p>Yuk buat film solo di rumah!</p>
          <span className="cilik-progress-pill">
            {doneCount} dari {total} selesai
          </span>
        </div>
        <img
          className="cilik-hero-mascot"
          src="/sineas-cilik/saka-kirana-sapa.svg"
          alt="Saka dan Kirana menyambutmu"
          width={604}
          height={640}
        />
      </section>

      {nextLesson ? (
        <Link to={`/lesson/${nextLesson.id}`} className="cilik-next-btn">
          <Icon name="play" size={20} />
          {doneCount > 0 ? `Lanjut Pertemuan ${nextIndex + 1}` : `Mulai Pertemuan ${nextIndex + 1}`}
        </Link>
      ) : total > 0 && doneCount === total ? (
        <p className="cilik-all-done">Semua pertemuan selesai. Hebat, Sineas Cilik!</p>
      ) : (
        <p className="cilik-all-done">
          {doneCount} dari {total} pertemuan tuntas. Selesaikan semua langkah
          pertemuan yang terbuka, ya.
        </p>
      )}

      <div className="cilik-modules">
        {orderedModules.map((mod) => (
          <section key={mod.id} className="cilik-module" aria-label={mod.title}>
            <h2>{mod.title.replace(/\s*[—-]\s*/, ' · ')}</h2>
            <ul className="cilik-mission-list">
              {mod.lessons.map((lesson) => {
                counter += 1
                const index = counter - 1
                const meeting = counter
                const { submitted, complete, isLocked } = stateOf(lesson, index)
                const content = cilikMeeting(meeting)
                const status = complete ? 'Selesai' : isLocked ? 'Terkunci' : submitted ? 'Lanjut' : 'Mulai'
                const card = (
                  <>
                    <span className={`cilik-thumb cilik-thumb-${content?.tone ?? 'mint'}`} aria-hidden="true">
                      <Icon name={complete ? 'check' : (content?.icon ?? 'play')} size={26} />
                    </span>
                    <span className="cilik-mission-text">
                      <span className="cilik-mission-meeting">Pertemuan {meeting}</span>
                      <span className="cilik-mission-title">{lesson.title}</span>
                    </span>
                    <span
                      className={`cilik-status${complete ? ' is-done' : isLocked ? ' is-locked' : ' is-start'}`}
                    >
                      {status}
                    </span>
                  </>
                )
                return (
                  <li key={lesson.id}>
                    {isLocked ? (
                      <div className="cilik-mission is-locked" aria-disabled="true">
                        {card}
                      </div>
                    ) : (
                      <Link to={`/lesson/${lesson.id}`} className="cilik-mission">
                        {card}
                      </Link>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>

      <section className="cilik-badges" aria-label="Badge Kamu">
        <h2>Badge Kamu</h2>
        <p>Selesaikan modul untuk dapat badge.</p>
        <SmpBadgeGrid badges={badges} courseId={course.id} />
        {finalAssignment && (
          <p>
            Proyek akhir: <Link to={`/tugas/${finalAssignment.id}`}>{finalAssignment.title}</Link>
          </p>
        )}
        {user && (
          <CilikCourseReviewForm
            courseId={course.id}
            courseTitle={course.title}
            userId={user.id}
            mentorId={course.mentor_id}
            complete={total > 0 && doneCount === total}
          />
        )}
        <p className="muted">
          <Link to="/komunitas">Komunitas pelajar SMP</Link>: diperiksa mentor dulu.
          Forum pertemuan: langsung tampil, dipantau mentor.
        </p>
      </section>
    </div>
  )
}
