// Dashboard Mentor + Admin, dipisah dari HomePage (audit kecepatan
// 21 Des 2026): dimuat malas hanya untuk peran mentor/admin, tamu dan
// siswa tidak ikut mengunduhnya di bundle awal.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from './icons'
import { fmtDate } from '../lib/guarded'
import { fetchMentorGroupSummary } from '../lib/mentorGroup'
import { fetchStudentCommunitySummary } from '../lib/studentCommunity'
import type { StudentCommunitySummary } from '../lib/studentCommunity'
import type { MentorGroupSummary } from '../lib/mentorGroup'
import { countUsersByRole, formatCountId } from '../lib/counts'
import {
  fetchCourseLessons,
  fetchMentorApplications,
  fetchProfileNames,
  fetchSchoolTotals,
  supabase,
} from '../lib/supabase'
import type {
  Announcement,
  Assignment,
  Course,
  CourseClaim,
  Lesson,
  MentorApplication,
  OfficeHour,
  OfficeHourBooking,
  Submission,
} from '../lib/types'

async function safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn()
  } catch {
    return fallback
  }
}

function claimStatusLabel(status: string): string {
  if (status === 'pending') return 'Menunggu persetujuan'
  if (status === 'approved') return 'Disetujui — menunggu penugasan admin'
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
const MENTOR_TOOLS: { to: string; icon: 'user' | 'message' | 'chart' | 'rps' | 'certificate'; title: string; desc: string }[] = [
  { to: '/mentor/siswa', icon: 'user', title: 'Siswa', desc: 'Siswa di kursus yang kamu ampu.' },
  { to: '/mentor/diskusi', icon: 'message', title: 'Diskusi', desc: 'Diskusi dan forum kursusmu.' },
  { to: '/mentor/analitik', icon: 'chart', title: 'Analitik', desc: 'Performa dan progres kursus.' },
  { to: '/admin/sertifikat/terbitkan', icon: 'certificate', title: 'Terbitkan Sertifikat', desc: 'Sertifikat untuk siswa yang sudah lulus.' },
  { to: '/rps', icon: 'rps', title: 'Lihat RPS', desc: 'Rencana pembelajaran semester (hanya baca).' },
]

export function MentorHome(props: {
  userId: string
  profileName: string
  courses: Course[]
  announcements: Announcement[] | null
}) {
  const { userId, profileName, courses, announcements } = props
  const [rows, setRows] = useState<MentorCourseRow[]>([])
  const [queue, setQueue] = useState<MentorQueueRow[]>([])
  const [pendingTotal, setPendingTotal] = useState(0)
  const [uniqueStudents, setUniqueStudents] = useState(0)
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
      const mine = courses.filter((c) => c.mentor_id === userId || c.is_co_teacher)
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
          ? supabase.from('enrollments').select('course_id,user_id').in('course_id', courseIds)
          : Promise.resolve({ data: [] as { course_id: string }[] }),
        Promise.all(
          mine.map(async (course) => ({
            courseId: course.id,
            lessons: await fetchCourseLessons(course.id).catch(() => [] as Lesson[]),
          })),
        ),
      ])
      const studentsByCourse = new Map<string, number>()
      const uniqueStudentIds = new Set<string>()
      for (const e of (enrAll.data ?? []) as { course_id: string; user_id: string }[]) {
        studentsByCourse.set(e.course_id, (studentsByCourse.get(e.course_id) ?? 0) + 1)
        uniqueStudentIds.add(e.user_id)
      }
      setUniqueStudents(uniqueStudentIds.size)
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
        'Pengajuan mengampu terkirim. Setelah disetujui admin, kamu menunggu penugasan admin sebelum bisa mengampu kursus itu.',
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
  const totalStudents = uniqueStudents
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
          src="./home-hero-screening.svg"
          alt="Pemutaran film malam di lapangan dengan layar besar"
          className="dash-hero-photo"
        />
        <div className="dash-hero-shade" aria-hidden="true" />
        <div className="dash-hero-accent" aria-hidden="true" />
        <div className="dash-hero-content" style={{ maxWidth: '34rem' }}>
          <p className="admin-home-hero-eyebrow">RUANG KERJA MENTOR SINEAS</p>
          <h1 className="admin-home-hero-title">Halo, {firstName}!</h1>
          <div style={{ marginBottom: '0.75rem' }}>
            <span className="pill-active">Mentor Sineas</span>
          </div>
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
        <Link to="/mentor/course-builder" className="admin-home-stat">
          <span className="admin-home-stat-num">{rows.length}</span>
          <span className="admin-home-stat-label">Kursus diampu</span>
          <span className="admin-home-stat-sub">diampu saat ini</span>
        </Link>
        <Link to="/mentor/siswa" className="admin-home-stat">
          <span className="admin-home-stat-num">{totalStudents}</span>
          <span className="admin-home-stat-label">Total siswa</span>
          <span className="admin-home-stat-sub">siswa unik di kursus yang kamu ampu</span>
        </Link>
        <Link to="/mentor/penilaian" className="admin-home-stat">
          <span className="admin-home-stat-num">{pendingTotal}</span>
          <span className="admin-home-stat-label">Tugas menunggu dinilai</span>
          <span className="admin-home-stat-sub">di semua kursus yang kamu ampu</span>
        </Link>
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
          <h2>Kursus Saya</h2>
        </div>
        {rows.length === 0 ? (
          <p className="empty">
            {claims.some((cl) => cl.status === 'approved')
              ? 'Pengajuanmu sudah disetujui dan menunggu penugasan admin. Kursus akan muncul di sini setelah admin menugaskanmu.'
              : 'Kamu belum mengampu kursus apa pun. Lihat status pengajuanmu di Ruang Kerja Mentor.'}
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
                {/* (D26) Gradebook per course menempel di barisnya sendiri —
                    sebelumnya tautan "Grade Book →" melayang di celah antar
                    kartu tanpa menempel ke kartu mana pun. */}
                <Link
                  to={`/course/${r.course.id}/gradebook`}
                  style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                >
                  Gradebook →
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
            <h3 style={{ marginTop: '1.25rem' }}>Jam Konsultasi Berikutnya</h3>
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
    title: 'Pengguna',
    desc: 'Daftar dan kelola akun pengguna.',
  },
  { to: '/admin/rps', title: 'Editor RPS', desc: 'Rencana pembelajaran semester.' },
  { to: '/admin/tiket', title: 'Dukungan', desc: 'Tiket bantuan yang masuk.' },
  {
    to: '/admin/analitik',
    title: 'Analitik',
    desc: 'Statistik platform dan akademi.',
  },
]

export function AdminHome(props: { profileName: string; courses: Course[] }) {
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
          src="./home-hero-screening.svg"
          alt="Pemutaran film malam di lapangan dengan layar besar"
          className="dash-hero-photo"
        />
        <div className="dash-hero-shade" aria-hidden="true" />
        <div className="dash-hero-accent" aria-hidden="true" />
        <div className="dash-hero-content">
          <p className="admin-home-hero-eyebrow">PANEL ADMIN</p>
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
