// SINEVERSE — Tenggat Saya (getmydeadlines di artefak): tugas terjadwal
// (punya due_date) dari kursus yang sudah mulai dipelajari siswa,
// diurutkan dari tenggat terdekat. Enrollment bisa mencakup semua 10
// kursus, jadi "sudah mulai" = ada baris progres pelajaran apa pun di
// kursus itu, atau siswa sudah pernah mengumpulkan tugas dari kursus
// itu. Riwayat (sudah dikumpulkan) tetap menampilkan semua submission,
// termasuk yang tugasnya tanpa due_date. Status dihitung dari
// submission: belum dikumpulkan, terlambat (lewat tenggat tanpa
// submission), atau sudah dikumpulkan.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import EmptyState from '../components/EmptyState'
import Icon from '../components/icons'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import { fmtDate } from '../lib/guarded'
import {
  fetchAssignmentsForLessons,
  fetchCourseLessons,
  fetchCourses,
  fetchEnrollments,
  fetchLessonProgress,
  fetchSubmissions,
} from '../lib/supabase'
import type { Assignment } from '../lib/types'
import { friendlyError } from '../lib/friendlyError'

type AssignmentRow = Assignment & { due_date?: string | null; rubric?: string | null }

interface DeadlineRow {
  assignment: AssignmentRow
  courseTitle: string
  lessonTitle: string
  submitted: boolean
  submittedAt: string | null
  overdue: boolean
  // Kursus tugas ini sudah mulai dipelajari siswa (progres/submission).
  courseStarted: boolean
}

export default function DeadlinesPage() {
  const { user } = useAuth()
  const [rows, setRows] = useState<DeadlineRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  // B39: tamu (belum login) sebelumnya terjebak "Memuat…" selamanya.
  const [needsLogin, setNeedsLogin] = useState(false)
  const [tab, setTab] = useState<'aktif' | 'riwayat'>('aktif')

  useEffect(() => {
    let cancelled = false
    async function load() {
      // B39: tanpa user, hentikan loading dan tampilkan ajakan masuk.
      if (!user) {
        setNeedsLogin(true)
        return
      }
      setNeedsLogin(false)
      try {
        const [enrollments, courses, submissions, progress] = await Promise.all([
          fetchEnrollments(user.id),
          fetchCourses(),
          fetchSubmissions(user.id),
          fetchLessonProgress(user.id),
        ])
        const progressLessonIds = new Set(progress.map((p) => p.lesson_id))
        const courseById = new Map(courses.map((c) => [c.id, c.title]))
        const submittedIds = new Set(submissions.map((s) => s.assignment_id))
        const submittedAtById = new Map(submissions.map((s) => [s.assignment_id, s.submitted_at]))

        // Lesson semua course yang diambil, diambil paralel (bukan satu per
        // satu) supaya halaman tenggat tidak lama memuat.
        // B57: satu course yang gagal dimuat tidak boleh mematikan semua
        // tenggat — course gagal dilewati (lesson kosong) dan dicatat.
        const lessonsPerCourse = await Promise.all(
          enrollments.map(async (en) => ({
            courseId: en.course_id,
            lessons: await fetchCourseLessons(en.course_id).catch((err) => {
              console.warn(`Gagal memuat pelajaran kursus ${en.course_id}:`, err)
              return [] as Awaited<ReturnType<typeof fetchCourseLessons>>
            }),
          })),
        )
        const allLessonIds = lessonsPerCourse.flatMap((x) => x.lessons.map((l) => l.id))
        const allAssignments = (
          await fetchAssignmentsForLessons(allLessonIds)
        ) as AssignmentRow[]
        const assignByLesson = new Map<string, AssignmentRow[]>()
        for (const a of allAssignments) {
          const arr = assignByLesson.get(a.lesson_id) ?? []
          arr.push(a)
          assignByLesson.set(a.lesson_id, arr)
        }
        const allRows: DeadlineRow[] = []
        for (const en of enrollments) {
          const entry = lessonsPerCourse.find((x) => x.courseId === en.course_id)
          const lessons = entry?.lessons ?? []
          if (lessons.length === 0) continue
          const lessonById = new Map(lessons.map((l) => [l.id, l.title]))
          const assignments = lessons.flatMap((l) => assignByLesson.get(l.id) ?? [])
          const courseStarted =
            lessons.some((l) => progressLessonIds.has(l.id)) ||
            assignments.some((a) => submittedIds.has(a.id))
          for (const a of assignments) {
            const due = a.due_date ? new Date(a.due_date) : null
            const submitted = submittedIds.has(a.id)
            allRows.push({
              assignment: a,
              courseTitle: courseById.get(en.course_id) ?? 'Kursus',
              lessonTitle: lessonById.get(a.lesson_id) ?? 'Pelajaran',
              submitted,
              submittedAt: submittedAtById.get(a.id) ?? null,
              overdue: Boolean(due && due < new Date() && !submitted),
              courseStarted,
            })
          }
        }
        if (!cancelled) setRows(allRows)
      } catch (err) {
        if (!cancelled) setError(friendlyError(err, 'Gagal memuat tenggat.'))
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [user])

  if (needsLogin) {
    return (
      <div className="page">
        <PageHeader
          icon="clock"
          title="Tenggat Saya"
          subtitle="Tugas terjadwal dari kursus yang sudah kamu mulai belajar, diurutkan dari tenggat terdekat."
        />
        <p className="empty">
          Masuk dulu untuk melihat tenggat tugasmu. <Link to="/login">Masuk →</Link>
        </p>
      </div>
    )
  }

  if (!rows) {
    if (error) return <div className="page"><p className="error-box">{error}</p></div>
    return <div className="page"><p className="muted">Memuat tenggat…</p></div>
  }

  // Tab Aktif: hanya tugas terjadwal dari kursus yang sudah dimulai.
  // Riwayat: semua yang sudah dikumpulkan, apa pun jadwal/kursusnya.
  const aktif = rows.filter(
    (r) => !r.submitted && r.courseStarted && r.assignment.due_date,
  )
  const overdue = aktif
    .filter((r) => r.overdue)
    .sort((a, b) => (a.assignment.due_date ?? '').localeCompare(b.assignment.due_date ?? ''))
  const upcoming = aktif
    .filter((r) => !r.overdue)
    .sort((a, b) => (a.assignment.due_date ?? '').localeCompare(b.assignment.due_date ?? ''))
  const done = rows.filter((r) => r.submitted)

  function renderRow(r: DeadlineRow) {
    const due = r.assignment.due_date ? new Date(r.assignment.due_date) : null
    const soon =
      !r.submitted &&
      !r.overdue &&
      due !== null &&
      due.getTime() - Date.now() <= 3 * 24 * 60 * 60 * 1000
    const badgeClass = r.submitted
      ? 'task-deadline normal'
      : r.overdue
        ? 'task-deadline'
        : !due
          ? 'task-deadline none'
          : soon
            ? 'task-deadline soon'
            : 'task-deadline normal'
    const badgeText = r.submitted
      ? `Terkumpul: ${fmtDate(r.submittedAt)}`
      : r.overdue
        ? `Terlambat: ${fmtDate(r.assignment.due_date)}`
        : !due
          ? 'Tanpa tenggat'
          : `Tenggat: ${fmtDate(r.assignment.due_date)}`
    const description = r.assignment.description?.trim() ?? ''
    const snippet = description.length > 120 ? `${description.slice(0, 120)}…` : description
    return (
      <li key={r.assignment.id}>
        <Link to={`/tugas/${r.assignment.id}`} className="task-card">
          <span className="task-icon">
            <Icon name={r.submitted ? 'check' : 'fileText'} size={24} />
          </span>
          <div className="task-body">
            <h3>{r.assignment.title}</h3>
            <p>
              {r.courseTitle} · {r.lessonTitle}
            </p>
            {snippet ? <p>{snippet}</p> : null}
            <span className={badgeClass}>{badgeText}</span>
          </div>
          <span className="muted" aria-hidden="true">
            <Icon name="chevronRight" size={20} />
          </span>
        </Link>
      </li>
    )
  }

  return (
    <div className="page">
      <PageHeader
        icon="clock"
        title="Tenggat Saya"
        subtitle="Tugas terjadwal dari kursus yang sudah kamu mulai belajar, diurutkan dari tenggat terdekat."
      />
      {aktif.length === 0 && done.length === 0 ? (
        <EmptyState message="Belum ada tugas terjadwal dari kursus yang sudah kamu mulai belajar. Mulai belajar di Akademi, lalu tugas terjadwalmu akan tampil di sini." actionLabel="Lihat Akademi" actionTo="/akademi" />
      ) : (
        <>
          <div className="pill-tabs" role="tablist" aria-label="Filter tugas">
            <button
              type="button"
              className={`pill-tab${tab === 'aktif' ? ' active' : ''}`}
              onClick={() => setTab('aktif')}
            >
              Aktif ({aktif.length})
            </button>
            <button
              type="button"
              className={`pill-tab${tab === 'riwayat' ? ' active' : ''}`}
              onClick={() => setTab('riwayat')}
            >
              Riwayat ({done.length})
            </button>
          </div>
          {tab === 'aktif' ? (
            <>
              {overdue.length > 0 && (
                <section className="section">
                  <div className="dash-section-head">
                    <h2>Terlambat ({overdue.length})</h2>
                  </div>
                  <ul className="list">{overdue.map(renderRow)}</ul>
                </section>
              )}
              {upcoming.length > 0 && (
                <section className="section">
                  <div className="dash-section-head">
                    <h2>Mendatang ({upcoming.length})</h2>
                  </div>
                  <ul className="list">{upcoming.map(renderRow)}</ul>
                </section>
              )}
              {aktif.length === 0 && (
                <p className="empty">
                  Tidak ada tugas aktif terjadwal dari kursus yang sudah kamu mulai belajar.
                </p>
              )}
            </>
          ) : done.length > 0 ? (
            <section className="section">
              <div className="dash-section-head">
                <h2>Sudah dikumpulkan ({done.length})</h2>
              </div>
              <ul className="list">{done.map(renderRow)}</ul>
            </section>
          ) : (
            <p className="empty">Belum ada tugas yang terkumpul.</p>
          )}
        </>
      )}
    </div>
  )
}
