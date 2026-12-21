// SINEVERSE — ruang belajar Sineas Cilik: halaman kursus ala daftar
// misi (mockup disetujui Arif 21 Des 2026). Saka & Kirana menyambut,
// daftar 12 pertemuan per modul, status Mulai/Terkunci/Selesai,
// progres x/12 tanpa persen/peringkat. Maskot hanya di ruang belajar
// Sineas Cilik ini.
import { Link } from 'react-router-dom'
import Icon from './icons'
import SmpBadgeGrid from './SmpBadgeGrid'
import { cilikMeeting } from '../lib/smpCilikContent'
import type { SmpBadge } from '../lib/smpBadges'
import type { Assignment, Course, Lesson, Module } from '../lib/types'

export interface SmpCourseViewProps {
  course: Course
  modules: (Module & { lessons: Lesson[] })[]
  assignments: Assignment[]
  submittedAssignmentIds: Set<string>
  locked: (index: number) => boolean
  badges: SmpBadge[]
  finalAssignment: Assignment | null
}

export default function SmpCourseView({
  course,
  modules,
  assignments,
  submittedAssignmentIds,
  locked,
  badges,
  finalAssignment,
}: SmpCourseViewProps) {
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
    return { submitted, isLocked: !submitted && locked(index) }
  }
  const doneCount = allLessons.filter((l, i) => stateOf(l, i).submitted).length
  const nextIndex = allLessons.findIndex((l, i) => {
    const s = stateOf(l, i)
    return !s.submitted && !s.isLocked
  })
  const nextLesson = nextIndex >= 0 ? allLessons[nextIndex] : null

  let counter = 0
  return (
    <div className="page cilik-course">
      <section className="cilik-hero" aria-label={course.title}>
        <div className="cilik-hero-text">
          <p className="cilik-hero-eyebrow">Sineas Cilik</p>
          <h1>{course.title}</h1>
          <p>Halo! Saka &amp; Kirana menemanimu membuat film solo di rumah.</p>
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
      ) : (
        <p className="cilik-all-done">Semua pertemuan selesai. Hebat, Sineas Cilik!</p>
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
                const { submitted, isLocked } = stateOf(lesson, index)
                const content = cilikMeeting(meeting)
                const status = submitted ? 'Selesai' : isLocked ? 'Terkunci' : 'Mulai'
                const card = (
                  <>
                    <span className={`cilik-thumb cilik-thumb-${content?.tone ?? 'mint'}`} aria-hidden="true">
                      <Icon name={submitted ? 'check' : (content?.icon ?? 'play')} size={26} />
                    </span>
                    <span className="cilik-mission-text">
                      <span className="cilik-mission-meeting">Pertemuan {meeting}</span>
                      <span className="cilik-mission-title">{lesson.title}</span>
                    </span>
                    <span
                      className={`cilik-status${submitted ? ' is-done' : isLocked ? ' is-locked' : ' is-start'}`}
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
        <p>Modul lengkap = badge: tugas terkumpul dan Posttest tiap pertemuan dikerjakan. Pretest dan Posttest dinilai bintang, film solomu dinilai rubrik, bukan nilai persen.</p>
        <SmpBadgeGrid badges={badges} courseId={course.id} />
        {finalAssignment && (
          <p>
            Proyek akhir: <Link to={`/tugas/${finalAssignment.id}`}>{finalAssignment.title}</Link>
          </p>
        )}
        <p className="muted">
          Mau bertanya? Tulis di <Link to="/komunitas">komunitas pelajar SMP Indonesia</Link>.
          Di komunitas, mentor membaca dulu sebelum tampil. Forum diskusi tiap pertemuan langsung tampil dalam pantauan mentor.
        </p>
      </section>
    </div>
  )
}
