// Dashboard siswa, dipisah dari HomePage (audit kecepatan 21 Des
// 2026): dimuat malas hanya untuk siswa login, tamu landing tidak
// ikut mengunduhnya di bundle awal.
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from './icons'
import { fmtDate, fmtDateOnly } from '../lib/guarded'
import { fetchStudentCommunitySummary } from '../lib/studentCommunity'
import type { StudentCommunitySummary } from '../lib/studentCommunity'
import { topRecommendations } from '../lib/recommendations'
import { courseIllustration, rpsWeekLabel } from '../lib/brand'
import AnnouncementHomeCard from './AnnouncementHomeCard'
import type {
  Announcement,
  Assignment,
  Course,
  LessonProgress,
  Project,
  School,
  SineEvent,
  Submission,
} from '../lib/types'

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
  lessonOrder: Map<string, number>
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


export default function SiswaHome(props: SiswaHomeProps) {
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
    lessonOrder,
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
  // Deskripsi kartu dashboard diringkas supaya beranda HP tidak memanjang;
  // teks penuh tetap ada di halaman tugas/proyek/acara masing-masing.
  const excerpt = (text: string | null | undefined): string | null =>
    !text ? null : text.length > 160 ? `${text.slice(0, 160).trimEnd()}…` : text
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

  // Tugas & tenggat: hanya tugas pertemuan yang sedang berjalan di
  // kursus yang sudah mulai dipelajari — pertemuan belum selesai
  // pertama per kursus, tugasnya belum dikumpulkan. Tugas pertemuan
  // berikutnya yang masih terkunci dan tugas yang sudah selesai
  // tidak memenuhi Beranda (21 Des 2026). Enrollment bisa mencakup
  // semua 10 kursus, jadi "sudah mulai" bukan enrollment: ada baris
  // progres pelajaran apa pun di kursus itu, atau siswa sudah pernah
  // mengumpulkan tugas dari kursus itu.
  const tasks = useMemo(() => {
    const startedCourseIds = new Set<string>()
    for (const p of progress) {
      const courseId = lessonCourse.get(p.lesson_id)
      if (courseId) startedCourseIds.add(courseId)
    }
    for (const s of submissions) {
      const lessonId = assignmentById.get(s.assignment_id)?.lesson_id
      const courseId = lessonId ? lessonCourse.get(lessonId) : undefined
      if (courseId) startedCourseIds.add(courseId)
    }
    const completedLessonIds = new Set(
      progress.filter((p) => p.status === 'completed').map((p) => p.lesson_id),
    )
    const submittedAssignmentIds = new Set(
      submissions.filter((s) => !s.is_draft).map((s) => s.assignment_id),
    )
    // Pertemuan berjalan per kursus: urutan pertama yang belum selesai.
    const currentLessonIds = new Set<string>()
    for (const courseId of startedCourseIds) {
      const lessons = [...lessonCourse.entries()]
        .filter(([, c]) => c === courseId)
        .map(([id]) => id)
        .sort((a, b) => (lessonOrder.get(a) ?? 0) - (lessonOrder.get(b) ?? 0))
      const current = lessons.find((id) => !completedLessonIds.has(id))
      if (current) currentLessonIds.add(current)
    }
    return assignments
      .filter(
        (a) =>
          currentLessonIds.has(a.lesson_id) &&
          !submittedAssignmentIds.has(a.id),
      )
      .sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'))
      .slice(0, 5)
  }, [assignments, assignmentById, lessonCourse, lessonOrder, progress, submissions])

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
          src="./sma-header-seragam.svg"
          alt="Pelajar dengan kamera di tripod di lokasi syuting"
          className="dash-hero-photo"
          fetchPriority="high"
          decoding="async"
        />
        <div className="dash-hero-shade" aria-hidden="true" />
        <div className="dash-hero-accent" aria-hidden="true" />
        <div className="dash-hero-content">
          <h1>{firstName ? `Halo, Sineas Muda ${firstName}!` : 'Halo, Sineas Muda!'}</h1>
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

      <AnnouncementHomeCard announcement={latestAnnouncement} />

      <nav className="quick-grid" aria-label="Jalan pintas">
        <Link to="/akademi" className="quick-tile">
          <Icon name="academy" size={24} />
          Akademi
        </Link>
        <Link to="/tenggat" className="quick-tile">
          <Icon name="fileText" size={24} />
          Tugas
        </Link>
        <Link to="/nilai" className="quick-tile">
          <Icon name="chart" size={24} />
          Gradebook
        </Link>
        <Link to="/pustaka" className="quick-tile">
          <Icon name="library" size={24} />
          Pustaka
        </Link>
        <Link to="/komunitas" className="quick-tile">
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
        <section className="ring-card" aria-label="Progres belajar">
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
                aria-label={`Progres belajar: ${progressPct} persen`}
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
            <h3>Tidak ada tugas sekarang</h3>
            <p>Tugas pertemuan yang sedang berjalan akan tampil di sini.</p>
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
                  {excerpt(a.description) && <p>{excerpt(a.description)}</p>}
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
                {excerpt(p.description) && <p>{excerpt(p.description)}</p>}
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
                {excerpt(p.description) && <p>{excerpt(p.description)}</p>}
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
                {excerpt(e.description) && <p>{excerpt(e.description)}</p>}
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


// Status pengajuan mengampu dalam Bahasa Indonesia (bukan mentah "pending").