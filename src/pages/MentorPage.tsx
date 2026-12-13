// SINEVERSE, Mentor Workspace (008 + 003 + 027): course yang diampu +
// jumlah siswa / penilaian tertunda, "Ajukan untuk Mengampu" course tanpa
// mentor, office hours, RPS read-only.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { fmtDate } from '../lib/guarded'
import { fetchMentorGroupSummary } from '../lib/mentorGroup'
import type { MentorGroupSummary } from '../lib/mentorGroup'
import {
  fetchCourses,
  supabase,
} from '../lib/supabase'
import type { Course, CourseClaim } from '../lib/types'
import PageHeader from '../components/PageHeader'
import WorkspaceNav from '../components/WorkspaceNav'
import { MENTOR_NAV } from '../lib/workspaceNav'
import Icon from '../components/icons'
import { friendlyError } from '../lib/friendlyError'

interface MentorCourseRow {
  course: Course
  students: number
  pending: number
}

type ClaimTab = 'diampu' | 'pengajuan'

function claimLabel(status: string): string {
  if (status === 'pending') return 'Menunggu'
  if (status === 'approved') return 'Disetujui — menunggu penugasan admin'
  if (status === 'rejected') return 'Ditolak'
  if (status === 'revision_required') return 'Revisi'
  return status
}

function claimBadgeClass(status: string): string {
  if (status === 'approved') return 'task-deadline normal'
  if (status === 'pending' || status === 'revision_required') return 'task-deadline soon'
  return 'task-deadline'
}

export default function MentorPage() {
  const { user, profile } = useAuth()
  const [rows, setRows] = useState<MentorCourseRow[]>([])
  const [totalStudents, setTotalStudents] = useState(0)
  const [totalPending, setTotalPending] = useState(0)
  const [unassigned, setUnassigned] = useState<Course[]>([])
  const [claims, setClaims] = useState<CourseClaim[]>([])
  const [allCourses, setAllCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [tab, setTab] = useState<ClaimTab>('diampu')
  // P25: guard pengiriman klaim — tanpa ini klik ganda menyisipkan klaim duplikat.
  const [claimBusy, setClaimBusy] = useState(false)
  // Ringkasan Ruang Komunikasi Mentor (Fase 1, migrasi 060/061).
  const [groupSummary, setGroupSummary] = useState<MentorGroupSummary | null>(null)
  const [groupSummaryFailed, setGroupSummaryFailed] = useState(false)

  const isMentor = profile?.role === 'mentor' || profile?.role === 'admin'
  const isAdmin = profile?.role === 'admin'
  // K2: hanya peran mentor yang boleh mengajukan klaim mengampu. Admin
  // tetap bisa MEMANTAU workspace ini (migrasi 022), tapi tidak mengklaim.

  useEffect(() => {
    if (!user) return
    const currentUser = user
    let cancelled = false
    async function load() {
      try {
        // fetchCourses dan klaim independen — paralel sejak awal.
        const [courses, { data: cl }] = await Promise.all([
          fetchCourses(),
          supabase.from('course_claims').select('*').eq('mentor_id', currentUser.id).order('created_at', { ascending: false }),
        ])
        if (cancelled) return
        const mine = profile?.role === 'admin' ? courses : courses.filter((c) => c.mentor_id === currentUser.id || c.is_co_teacher)
        // Batch lintas SEMUA course yang diampu (bukan loop per course):
        // enrollments + modules paralel, lalu lessons → assignments →
        // submissions belum dinilai; jumlah siswa/pending dihitung di JS.
        let out: MentorCourseRow[] = []
        let enrRows: { id: string; course_id: string; user_id: string }[] = []
        const pendingByCourse = new Map<string, number>()
        if (mine.length > 0) {
          const mineIds = mine.map((c) => c.id)
          const [{ data: enr }, { data: mods }] = await Promise.all([
            supabase.from('enrollments').select('id,course_id,user_id').in('course_id', mineIds),
            supabase.from('modules').select('id,course_id').in('course_id', mineIds),
          ])
          enrRows = (enr ?? []) as { id: string; course_id: string; user_id: string }[]
          const modRows = (mods ?? []) as { id: string; course_id: string }[]
          const modCourse = new Map(modRows.map((m) => [m.id, m.course_id]))
          let lessonRows: { id: string; module_id: string }[] = []
          if (modRows.length > 0) {
            const { data: lessons } = await supabase
              .from('lessons')
              .select('id,module_id')
              .in('module_id', modRows.map((m) => m.id))
            lessonRows = (lessons ?? []) as { id: string; module_id: string }[]
          }
          const lessonCourse = new Map(lessonRows.map((l) => [l.id, modCourse.get(l.module_id) ?? '']))
          let assignRows: { id: string; lesson_id: string }[] = []
          if (lessonRows.length > 0) {
            const { data: assigns } = await supabase
              .from('assignments')
              .select('id,lesson_id')
              .in('lesson_id', lessonRows.map((l) => l.id))
            assignRows = (assigns ?? []) as { id: string; lesson_id: string }[]
          }
          const assignCourse = new Map(assignRows.map((a) => [a.id, lessonCourse.get(a.lesson_id) ?? '']))
          let subRows: { assignment_id: string }[] = []
          if (assignRows.length > 0) {
            const { data: subs } = await supabase
              .from('submissions')
              .select('assignment_id')
              .in('assignment_id', assignRows.map((a) => a.id))
              .is('score', null)
            subRows = (subs ?? []) as { assignment_id: string }[]
          }
          const studentsByCourse = new Map<string, number>()
          for (const e of enrRows) {
            studentsByCourse.set(e.course_id, (studentsByCourse.get(e.course_id) ?? 0) + 1)
          }
          for (const s of subRows) {
            const cid = assignCourse.get(s.assignment_id)
            if (!cid) continue
            pendingByCourse.set(cid, (pendingByCourse.get(cid) ?? 0) + 1)
          }
          out = mine.map((course) => ({
            course,
            students: studentsByCourse.get(course.id) ?? 0,
            pending: pendingByCourse.get(course.id) ?? 0,
          }))
        }
        if (!cancelled) {
          setRows(out)
          // Total siswa = siswa UNIK di semua course yang diampu (satu siswa
          // yang mengambil dua course dihitung sekali); total tugas menunggu
          // = jumlah submission belum dinilai di course yang diampu.
          setTotalStudents(new Set(enrRows.map((e) => e.user_id)).size)
          setTotalPending([...pendingByCourse.values()].reduce((a, b) => a + b, 0))
          setUnassigned(courses.filter((c) => !c.mentor_id))
          setClaims((cl ?? []) as CourseClaim[])
          setAllCourses(courses)
          // Belum mengampu tapi punya pengajuan: buka tab Pengajuan,
          // bukan daftar kosong yang membingungkan.
          if (out.length === 0 && ((cl ?? []) as CourseClaim[]).length > 0) {
            setTab('pengajuan')
          }
        }
      } catch (err) {
        if (!cancelled) setError(friendlyError(err, 'Gagal memuat Ruang Kerja Mentor.'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [user, profile?.role])

  // Ringkasan grup mentor dimuat terpisah dan TIDAK boleh merusak halaman:
  // bila migrasi 060/061 belum ada, kartu menampilkan pesan jujur.
  useEffect(() => {
    if (!user) return
    let cancelled = false
    fetchMentorGroupSummary(user.id)
      .then((s) => {
        if (!cancelled) setGroupSummary(s)
      })
      .catch(() => {
        if (!cancelled) setGroupSummaryFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [user?.id])

  async function handleClaim(courseId: string) {
    if (!user || claimBusy) return
    // K2: guard mentor-only — admin memantau saja, tidak mengklaim course.
    if (profile?.role !== 'mentor') {
      setNotice('Hanya mentor yang bisa mengajukan untuk mengampu kursus. Admin memantau lewat halaman ini.')
      return
    }
    setClaimBusy(true)
    try {
      // Klaim yang ditolak boleh diajukan ulang (migrasi 022): baris yang
      // sama dikembalikan ke 'pending', bukan insert duplikat.
      const existing = claims.find((cl) => cl.course_id === courseId)
      if (existing?.status === 'rejected') {
        // P24: pengajuan ulang membersihkan decision_note — kalau tidak,
        // badge "Menunggu" yang baru tetap menampilkan alasan penolakan lama.
        const { error: updErr } = await supabase.from('course_claims')
          .update({ status: 'pending', decision_note: null })
          .eq('id', existing.id)
        if (updErr) {
          setNotice('Gagal mengirim ulang pengajuan. Coba lagi sebentar lagi.')
          return
        }
        setNotice('Pengajuan mengampu dikirim ulang. Admin akan meninjau kembali.')
      } else {
        const { error: insErr } = await supabase.from('course_claims').insert({
          course_id: courseId,
          mentor_id: user.id,
          status: 'pending',
        })
        if (insErr) {
          setNotice(/duplicate|unique|23505/i.test(insErr.message)
            ? 'Pengajuan kamu masih menunggu persetujuan.'
            : 'Gagal mengirim pengajuan. Coba lagi sebentar lagi.')
          return
        }
        setNotice('Pengajuan mengampu terkirim. Setelah disetujui admin, kamu menunggu penugasan admin sebelum bisa mengampu kursus itu.')
      }
      const { data } = await supabase.from('course_claims').select('*').eq('mentor_id', user.id).order('created_at', { ascending: false })
      setClaims((data ?? []) as CourseClaim[])
    } finally {
      setClaimBusy(false)
    }
  }

  if (loading) return <div className="page"><p className="muted">Memuat Ruang Kerja Mentor…</p></div>
  if (error) return <div className="page"><p className="error-box">{error}</p></div>

  const courseById = new Map(allCourses.map((c) => [c.id, c]))
  // LC1: hanya pengajuan berstatus menunggu yang dihitung di label tab.
  const pendingClaims = claims.filter((cl) => cl.status === 'pending').length

  return (
    <div className="page">
      <PageHeader
        icon="mentor"
        title="Ruang Kerja Mentor"
        subtitle="Kursus yang kamu ampu, antrean penilaian, dan jam konsultasi."
      />
      <WorkspaceNav entries={MENTOR_NAV} />
      {notice && <p className="notice-box">{notice}</p>}


      {isMentor && (
        <>
          <div className="stat-grid">
            <Link to="/mentor/course-builder" className="stat-card">
              <span className="stat-num">{rows.length}</span>
              {/* K2: admin tidak mengampu apa pun — angkanya total kursus yang dipantau, bukan "Kursus Diampu". */}
              <span className="stat-label">{isAdmin ? 'Total Kursus' : 'Kursus Diampu'}</span>
            </Link>
            <Link to="/mentor/siswa" className="stat-card">
              <span className="stat-num">{totalStudents}</span>
              <span className="stat-label">Total Siswa</span>
            </Link>
            <Link to="/mentor/penilaian" className="stat-card">
              <span className="stat-num">{totalPending}</span>
              <span className="stat-label">Tugas Menunggu Penilaian</span>
            </Link>
          </div>
          <section className="section">
            <div className="dash-section-head">
              <h2>{isAdmin ? 'Semua Kursus' : 'Kursus Saya'}</h2>
              <Link className="dash-more" to="/mentor/course-builder">Lihat Semua →</Link>
            </div>
            <div className="pill-tabs">
              <button type="button" className={`pill-tab${tab === 'diampu' ? ' active' : ''}`} onClick={() => setTab('diampu')}>
                Diampu ({rows.length})
              </button>
              <button type="button" className={`pill-tab${tab === 'pengajuan' ? ' active' : ''}`} onClick={() => setTab('pengajuan')}>
                {/* LC1: angka tab hanya menghitung pengajuan yang benar-benar
                    menunggu — lamaran yang sudah disetujui bukan "pengajuan". */}
                Pengajuan{pendingClaims > 0 ? ` (${pendingClaims})` : ''}
              </button>
            </div>
            {tab === 'diampu' && (
              <>
                {rows.length === 0 ? (
                  <p className="empty">
                    {claims.some((cl) => cl.status === 'approved')
                      ? 'Pengajuanmu sudah disetujui dan menunggu penugasan admin. Kursus akan muncul di sini setelah admin menugaskanmu.'
                      : 'Kamu belum mengampu kursus apa pun. Lihat status pengajuanmu di tab Pengajuan.'}
                  </p>
                ) : (
                  <ul className="course-list">
                    {rows.map((r) => (
                      <li key={r.course.id}>
                        <Link className="dash-course" to={`/mentor/course/${r.course.id}`}>
                          <span className="dash-course-cover">
                            {r.course.cover_url ? (
                              <img src={r.course.cover_url} alt="" />
                            ) : (
                              <Icon name="academy" size={40} />
                            )}
                            <span className="dash-course-status">Aktif</span>
                          </span>
                          <span className="dash-course-body">
                            <h3>{r.course.title}</h3>
                            <p className="dash-course-meta">
                              {r.students} siswa • {r.pending} tugas menunggu penilaian
                            </p>
                          </span>
                          <span className="dash-course-play">
                            <Icon name="play" size={20} />
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
            {tab === 'pengajuan' && (
              <>
                {claims.length === 0 ? (
                  <p className="empty">Belum ada pengajuan mengampu kursus. Ajukan kursus tanpa mentor di bawah.</p>
                ) : (
                  <ul className="list">
                    {claims.map((cl) => {
                      const course = courseById.get(cl.course_id)
                      return (
                        <li key={cl.id} className="task-card">
                          <span className="task-icon">
                            <Icon name="academy" size={24} />
                          </span>
                          <span className="task-body">
                            <h3>{course?.title ?? 'Kursus'}</h3>
                            <p>
                              Diajukan {fmtDate(cl.created_at)}
                              {/* P24: alasan penolakan hanya relevan selama statusnya
                                  ditolak — pengajuan yang sudah dikirim ulang
                                  (pending) tidak membawa alasan lama. */}
                              {cl.status === 'rejected' && cl.decision_note ? ` • ${cl.decision_note}` : ''}
                            </p>
                            <p>
                              <span className={claimBadgeClass(cl.status)}>{claimLabel(cl.status)}</span>
                              {cl.status === 'rejected' && (
                                <>
                                  {' '}
                                  <button type="button" className="btn btn-ghost btn-small" disabled={claimBusy} onClick={() => void handleClaim(cl.course_id)}>
                                    {claimBusy ? 'Mengirim…' : 'Ajukan Lagi'}
                                  </button>
                                </>
                              )}
                            </p>
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </>
            )}
            <div className="action-grid">
              <Link to="/mentor/penilaian" className="btn btn-primary">Antrean Penilaian</Link>
              <Link to="/mentor/siswa" className="btn btn-secondary">Siswa</Link>
              <Link to="/mentor/diskusi" className="btn btn-secondary">Diskusi</Link>
              <Link to="/mentor/analitik" className="btn btn-secondary">Analitik</Link>
              <Link to="/mentor/materi" className="btn btn-secondary">Materi</Link>
              <Link to="/mentor/video" className="btn btn-secondary">Video</Link>
              <Link to="/mentor/kuis" className="btn btn-secondary">Quiz</Link>
              <Link to="/mentor/rubrik" className="btn btn-secondary">Rubrik</Link>
              <Link to="/mentor/pengumuman" className="btn btn-secondary">Pengumuman</Link>
              <Link to="/jam-kantor" className="btn btn-secondary">Jam Konsultasi</Link>
              {/* LC1: samakan gaya — sebelumnya btn-ghost (outline terang) di
                  antara tombol navy gelap. */}
              <Link to="/rps" className="btn btn-secondary">Lihat RPS (hanya baca)</Link>
              <Link to="/admin/sertifikat/terbitkan" className="btn btn-secondary">Terbitkan Sertifikat</Link>
            </div>
          </section>

          {/* Ruang Komunikasi Mentor (Fase 1, migrasi 060/061) — grup resmi
              admin + mentor; ringkasan unread + pesan terakhir. */}
          <section className="section">
            <div className="dash-section-head">
              <h2>Ruang Komunikasi Mentor</h2>
            </div>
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

          {/* K2: seksi klaim hanya untuk mentor — admin memantau saja. */}
          {profile?.role === 'mentor' && (
          <section className="section">
            <div className="dash-section-head">
              <h2>Ajukan untuk Mengampu</h2>
            </div>
            {unassigned.length === 0 ? (
              <p className="empty">Tidak ada kursus tanpa mentor saat ini.</p>
            ) : (
              <ul className="list">
                {unassigned.map((c) => {
                  const claim = claims.find((cl) => cl.course_id === c.id)
                  return (
                    <li key={c.id} className="list-row">
                      <span>{c.title}</span>
                      {claim ? (
                        claim.status === 'rejected' ? (
                          <span>
                            <span className="muted">Pengajuan: Ditolak{claim.decision_note ? `: ${claim.decision_note}` : ''}</span>{' '}
                            <button type="button" className="btn btn-ghost btn-small" disabled={claimBusy} onClick={() => void handleClaim(c.id)}>
                              {claimBusy ? 'Mengirim…' : 'Ajukan Lagi'}
                            </button>
                          </span>
                        ) : (
                          <span className="chip">{claim.status === 'approved' ? 'Disetujui — menunggu penugasan admin' : 'Menunggu persetujuan'}</span>
                        )
                      ) : (
                        <button type="button" className="btn btn-ghost btn-small" disabled={claimBusy} onClick={() => void handleClaim(c.id)}>
                          {claimBusy ? 'Mengirim…' : 'Ajukan'}
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
          )}
        </>
      )}
    </div>
  )
}
