// SINEVERSE — Admin Academy: Kelola Sertifikat.
// Sertifikat kursus terbit OTOMATIS di server begitu semua komponen
// wajib lengkap dan nilai akhir mencapai ambang — tidak ada antrean
// menunggu mentor/SLA; tombol manual hanya cadangan dan server tetap
// menggerbang. Dua bagian: (a) tabel semua sertifikat yang sudah
// terbit; (b) progres/kelayakan per course dari data mentah (pretest,
// posttest, tugas mingguan, tugas praktik akhir, diskusi) dengan bobot
// + ambang dari RPS SVS-SEM1. Komponen kosong = "Belum lengkap".
// Mentor/admin tetap bisa mencabut sertifikat.
// Ditambah 22 Nov 2026: penerbitan Sertifikat Apresiasi Mentor (SVS-MNT)
// dilakukan DI halaman ini oleh admin (migrasi 023).
// Tab penerbitan (10 Des 2026, refactor panel Admin): progres +
// penerbitan cadangan sertifikat course dan sertifikat SMP, memakai
// helper lib/certificates.ts. Route lama /admin/sertifikat/terbitkan
// me-redirect ke ?tab=terbitkan.
import { useEffect, useId, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { activityLabel } from '../lib/activityLabels'
import {
  avgOrNull,
  bestScoresByQuiz,
  buildGradeComponents,
  discussionParticipationScore,
  missingGradeComponents,
} from '../lib/grading'
import { fetchCourses, fetchProfileNames, logAudit, notifyIfAllowed, supabase } from '../lib/supabase'
import {
  fetchCertificateAuditLog,
  fetchCourseCertificateQueue,
  fetchCourseEligibility,
  fetchIssuedCourseCertificates,
  fetchSmpCompletionEligibility,
  fetchGraduationRequests,
  type GraduationRequest,
  issueCourseCertificate,
  issueEventCertificate,
  markEventAttendance,
  issueMentorCertificate,
  issueSmpCompletionCertificate,
  reactivateCertificate,
  revokeCertificate,
} from '../lib/certificates'
import type {
  CourseCertificateQueueItem,
  EligibilityRow as CourseEligibilityRow,
  SmpCompletionRow,
} from '../lib/certificates'
import { isSmpCourse } from '../lib/jenjang'
import type {
  Assignment,
  Certificate,
  CertificateAuditLog,
  Course,
  Discussion,
  Enrollment,
  GradeComponents,
  Lesson,
  Module,
  Quiz,
  QuizAttempt,
  Submission,
} from '../lib/types'
import PageHeader from '../components/PageHeader'
import WorkspaceNav from '../components/WorkspaceNav'
import { MENTOR_NAV } from '../lib/workspaceNav'
import { friendlyError } from '../lib/friendlyError'

const FALLBACK_WEIGHTS = { pretest: 5, posttest: 15, tugasMingguan: 30, tugasAkhir: 40, diskusi: 10 }
const FALLBACK_PASSING = 70

interface EligibilityRow {
  userId: string
  name: string
  components: GradeComponents
  missing: string[]
}

interface Weights {
  pretest: number
  posttest: number
  tugasMingguan: number
  tugasAkhir: number
  diskusi: number
}

function typeLabel(type: Certificate['type']): string {
  if (type === 'exam') return 'Ujian'
  if (type === 'work') return 'Karya'
  if (type === 'mentor') return 'Mentor'
  if (type === 'academy') return 'Akademi'
  if (type === 'event') return 'Acara'
  return 'Kursus'
}

function statusLabel(status: Certificate['status']): string {
  if (status === 'revoked') return 'Dicabut'
  if (status === 'inactive') return 'Tidak aktif'
  return 'Valid'
}

interface EventOption {
  id: string
  title: string
  starts_at: string | null
}

function formatDate(value: string | null): string {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}

// Filter tanggal dd/mm/yyyy yang konsisten lintas browser/locale.
// Input type="date" menampilkan mm/dd/yyyy di browser locale US, jadi
// diganti input teks berpola dd/mm/yyyy (garis miring disisipkan
// otomatis saat mengetik angka). Nilai yang diteruskan ke state filter
// tetap ISO yyyy-mm-dd persis seperti nilai input date sebelumnya —
// semantik filter tidak berubah. Kosong = tanpa filter tanggal.
function parseDdMmYyyy(text: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text)
  if (!m) return null
  const day = Number(m[1])
  const month = Number(m[2])
  const year = Number(m[3])
  // Tanggal harus nyata di kalender (mis. 31/02/2026 ditolak, termasuk
  // aturan tahun kabisat) — periksa komponennya kembali setelah dibuat.
  const d = new Date(Date.UTC(year, month - 1, day))
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null
  return `${m[3]}-${m[2]}-${m[1]}`
}

function maskDdMmYyyy(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8)
  if (digits.length <= 2) return digits
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
}

function DateFilterInput({
  label,
  onIsoChange,
}: {
  label: string
  onIsoChange: (iso: string) => void
}) {
  const [text, setText] = useState('')
  const [showError, setShowError] = useState(false)
  const errorId = useId()
  const iso = text === '' ? '' : parseDdMmYyyy(text)
  const invalid = text !== '' && iso === null
  return (
    <label>
      {label}
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="dd/mm/yyyy"
        maxLength={10}
        value={text}
        aria-invalid={invalid && showError}
        aria-describedby={invalid && showError ? errorId : undefined}
        onChange={(e) => {
          const masked = maskDdMmYyyy(e.target.value)
          setText(masked)
          if (masked === '') {
            setShowError(false)
            onIsoChange('')
            return
          }
          const parsed = parseDdMmYyyy(masked)
          // Filter hanya aktif untuk tanggal lengkap yang valid; teks
          // belum lengkap/salah tidak menyisakan filter lama yang
          // tersembunyi di balik tampilan yang berbeda.
          onIsoChange(parsed ?? '')
          setShowError(masked.length === 10 && parsed === null)
        }}
        onBlur={() => setShowError(invalid)}
      />
      {invalid && showError && (
        <span id={errorId} role="alert" style={{ color: 'var(--danger)', fontSize: '0.82rem', fontWeight: 400 }}>
          Tanggal tidak valid — gunakan format dd/mm/yyyy, mis. 05/12/2026.
        </span>
      )}
    </label>
  )
}

/** Lima komponen nilai satu course untuk satu siswa, dari data mentah
 *  course itu (pola yang sama dengan GradebookPage). */
function computeComponents(
  quizzes: Quiz[],
  assignments: Assignment[],
  attempts: QuizAttempt[],
  submissions: Submission[],
  userPosts: Discussion[],
  weights: Weights,
  passingGrade: number,
): GradeComponents {
  const best = bestScoresByQuiz(attempts)
  const pretestIds = new Set(quizzes.filter((q) => q.kind === 'pretest').map((q) => q.id))
  const posttestIds = new Set(quizzes.filter((q) => q.kind === 'posttest').map((q) => q.id))
  const pretest = avgOrNull([...best.entries()].filter(([id]) => pretestIds.has(id)).map(([, s]) => s))
  const posttest = avgOrNull([...best.entries()].filter(([id]) => posttestIds.has(id)).map(([, s]) => s))
  const weeklyIds = new Set(assignments.filter((a) => (a.kind ?? 'weekly') === 'weekly').map((a) => a.id))
  const finalIds = new Set(assignments.filter((a) => a.kind === 'final_practice').map((a) => a.id))
  const weeklyAssignments = avgOrNull(
    submissions.filter((s) => weeklyIds.has(s.assignment_id) && s.score !== null).map((s) => s.score as number),
  )
  const finalPractice = avgOrNull(
    submissions.filter((s) => finalIds.has(s.assignment_id) && s.score !== null).map((s) => s.score as number),
  )
  const discussion = discussionParticipationScore(userPosts)
  return buildGradeComponents(
    { pretest, posttest, weeklyAssignments, finalPractice, discussion },
    weights,
    passingGrade,
  )
}

function missingComponents(c: GradeComponents): string[] {
  return missingGradeComponents(c)
}

/** Deadline review kelulusan + sisa/lewat hari dari deadline_at server. */
function graduationDeadlineText(deadlineAt: string | null | undefined): string {
  if (!deadlineAt) return 'deadline belum ditetapkan sistem'
  const deadline = new Date(deadlineAt)
  if (Number.isNaN(deadline.getTime())) return 'deadline belum ditetapkan sistem'
  const days = Math.ceil((deadline.getTime() - Date.now()) / 86_400_000)
  if (days > 1) return `deadline ${formatDate(deadlineAt)} (${days} hari lagi)`
  if (days === 1) return `deadline ${formatDate(deadlineAt)} (besok)`
  if (days === 0) return `deadline hari ini (${formatDate(deadlineAt)})`
  return `LEWAT deadline ${Math.abs(days)} hari (${formatDate(deadlineAt)})`
}

function formatScore(value: number | null): string {
  return value === null ? '—' : value.toFixed(1)
}

// ---------------------------------------------------------------------------
// Tab penerbitan — progres sertifikat kursus (terbit otomatis di server
// saat syarat lengkap) + tombol CADANGAN manual via RPC
// issue_course_certificate() yang menghitung ulang dan menggerbang
// kelengkapan + kelulusan di server. Komponen ini me-mount hanya saat
// tab terbitkan aktif.
// ---------------------------------------------------------------------------

function IssueCourseCertificateTab() {
  const { profile, loading: authLoading } = useAuth()
  const [courses, setCourses] = useState<Course[]>([])
  const [selectedCourseId, setSelectedCourseId] = useState('')
  const [eligibility, setEligibility] = useState<CourseEligibilityRow[] | null>(null)
  // Fase 3 SMP: kursus jenjang SMP memakai kelayakan penyelesaian
  // (semua tugas terkumpul), bukan nilai akhir persentase.
  const [smpSelected, setSmpSelected] = useState(false)
  const [smpEligibility, setSmpEligibility] = useState<SmpCompletionRow[] | null>(null)
  const [issued, setIssued] = useState<Certificate[]>([])
  const [names, setNames] = useState<Map<string, string>>(new Map())
  const [weightsNote, setWeightsNote] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadingCourse, setLoadingCourse] = useState(false)
  const [issuingUserId, setIssuingUserId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Progres sertifikat kursus belum terbit lintas kursus (komponen
  // belum lengkap) — bukan antrean menunggu mentor/SLA.
  const [queue, setQueue] = useState<CourseCertificateQueueItem[]>([])

  const isAllowed = profile?.role === 'admin' || profile?.role === 'mentor'

  useEffect(() => {
    if (!isAllowed) return
    let cancelled = false
    fetchCourseCertificateQueue()
      .then((rows) => {
        if (!cancelled) setQueue(rows)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [isAllowed])

  useEffect(() => {
    if (!isAllowed || !profile) return
    let cancelled = false
    async function load() {
      try {
        const courseList = await fetchCourses()
        // Mentor melihat course yang ia ampu sebagai mentor utama DAN
        // sebagai co-mentor/assistant-grader lewat course_teachers
        // (migrasi 003: course_id, user_id, role).
        let visible =
          profile?.role === 'mentor' ? courseList.filter((c) => c.mentor_id === profile.id) : courseList
        if (profile?.role === 'mentor') {
          try {
            const { data: coRows } = await supabase
              .from('course_teachers')
              .select('course_id')
              .eq('user_id', profile.id)
            const coIds = new Set(((coRows ?? []) as { course_id: string }[]).map((r) => r.course_id))
            if (coIds.size > 0) {
              visible = courseList.filter((c) => c.mentor_id === profile.id || coIds.has(c.id))
            }
          } catch {
            // Gagal membaca course_teachers (mis. RLS) — tetap tampilkan
            // course mentor utama supaya halaman tetap bisa dipakai.
          }
        }
        if (cancelled) return
        setCourses(visible)
        if (visible.length > 0) setSelectedCourseId(visible[0].id)
      } catch (err) {
        if (!cancelled) setError(friendlyError(err, 'Gagal memuat kursus.'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [isAllowed, profile])

  useEffect(() => {
    if (!selectedCourseId) return
    let cancelled = false
    async function loadCourse() {
      setLoadingCourse(true)
      setEligibility(null)
      setSmpEligibility(null)
      setIssued([])
      setWeightsNote('')
      try {
        // Jenjang kursus terpilih menentukan jalur kelayakan. Query
        // terpisah + penurunan aman: kolom jenjang belum ada (migrasi
        // 090 belum diterapkan) = jalur lama persis.
        let isSmp = false
        try {
          const { data: jRow, error: jErr } = await supabase
            .from('courses')
            .select('jenjang')
            .eq('id', selectedCourseId)
            .maybeSingle()
          if (!jErr && jRow) {
            isSmp = isSmpCourse({ jenjang: (jRow as { jenjang?: Course['jenjang'] }).jenjang })
          }
        } catch {
          isSmp = false
        }
        if (cancelled) return
        setSmpSelected(isSmp)
        if (isSmp) {
          const [rows, issuedRows] = await Promise.all([
            fetchSmpCompletionEligibility(selectedCourseId),
            fetchIssuedCourseCertificates(selectedCourseId),
          ])
          const userIds = [
            ...new Set([...rows.map((r) => r.userId), ...issuedRows.map((c) => c.user_id)]),
          ]
          const namesMap = await fetchProfileNames(userIds)
          if (cancelled) return
          setSmpEligibility(rows)
          setIssued(issuedRows)
          setNames(namesMap)
          return
        }
        const [result, issuedRows] = await Promise.all([
          fetchCourseEligibility(selectedCourseId),
          fetchIssuedCourseCertificates(selectedCourseId),
        ])
        const userIds = [
          ...new Set([
            ...result.rows.map((r) => r.userId),
            ...issuedRows.map((c) => c.user_id),
          ]),
        ]
        const namesMap = await fetchProfileNames(userIds)
        if (cancelled) return
        setEligibility(result.rows)
        setWeightsNote(result.weightsNote)
        setIssued(issuedRows)
        setNames(namesMap)
      } catch (err) {
        if (!cancelled) setError(friendlyError(err, 'Gagal memuat kelayakan sertifikat.'))
      } finally {
        if (!cancelled) setLoadingCourse(false)
      }
    }
    void loadCourse()
    return () => {
      cancelled = true
    }
  }, [selectedCourseId])

  async function handleIssue(row: CourseEligibilityRow) {
    if (!selectedCourseId || issuingUserId) return
    setIssuingUserId(row.userId)
    setNotice(null)
    setError(null)
    try {
      const result = await issueCourseCertificate(selectedCourseId, row.userId)
      // Best-effort: audit tidak boleh memblokir UI.
      void logAudit('certificate.issued', 'certificates', result.serial, {
        course_id: selectedCourseId,
        user_id: row.userId,
      })
      // Notifikasi siswa dibuat server saat sertifikat terbit.
      setNotice(
        result.alreadyIssued
          ? `Sertifikat sudah pernah terbit: ${result.serial}, nilai ${result.score}.`
          : `Sertifikat terbit: ${result.serial}, nilai ${result.score}.`,
      )
      setQueue((prev) => prev.filter((q) => !(q.user_id === row.userId && q.course_id === selectedCourseId)))
      setEligibility((prev) => (prev ?? []).filter((r) => r.userId !== row.userId))
      const refreshed = await fetchIssuedCourseCertificates(selectedCourseId)
      setIssued(refreshed)
    } catch (err) {
      setError(friendlyError(err, 'Gagal menerbitkan sertifikat.'))
    } finally {
      setIssuingUserId(null)
    }
  }

  // Fase 3 SMP: terbitkan sertifikat penyelesaian (semua tugas
  // terkumpul, tanpa nilai persentase) via RPC migrasi 092.
  async function handleIssueSmp(row: SmpCompletionRow) {
    if (!selectedCourseId || issuingUserId) return
    setIssuingUserId(row.userId)
    setNotice(null)
    setError(null)
    try {
      const result = await issueSmpCompletionCertificate(selectedCourseId, row.userId)
      void logAudit('certificate.issued', 'certificates', result.serial, {
        course_id: selectedCourseId,
        user_id: row.userId,
        jalur: 'smp-penyelesaian',
      })
      if (!result.alreadyIssued) {
        const courseTitle = courses.find((c) => c.id === selectedCourseId)?.title ?? 'Kursus'
        void notifyIfAllowed(
          row.userId,
          'nilai',
          'certificate',
          `Sertifikat penyelesaian terbit: "${courseTitle}"`,
          `Selamat! Kamu menyelesaikan kursus "${courseTitle}". Sertifikat penyelesaianmu sudah terbit — lihat dan unduh di halaman Sertifikat.`,
          { certificate_serial: result.serial, certificate_type: 'course', course_id: selectedCourseId },
        ).catch(() => undefined)
      }
      setNotice(
        result.alreadyIssued
          ? `Sertifikat penyelesaian sudah pernah terbit: ${result.serial}.`
          : `Sertifikat penyelesaian terbit: ${result.serial}.`,
      )
      setSmpEligibility((prev) => (prev ?? []).filter((r) => r.userId !== row.userId))
      const refreshed = await fetchIssuedCourseCertificates(selectedCourseId)
      setIssued(refreshed)
    } catch (err) {
      setError(friendlyError(err, 'Gagal menerbitkan sertifikat penyelesaian.'))
    } finally {
      setIssuingUserId(null)
    }
  }

  if (authLoading) return <p className="muted">Memuat…</p>
  if (!isAllowed) {
    return <p className="empty">Tab ini hanya untuk admin dan mentor.</p>
  }
  if (loading) return <p className="muted">Memuat…</p>
  if (error && courses.length === 0) return <p className="error-box">{error}</p>

  const selectedCourse = courses.find((c) => c.id === selectedCourseId)

  return (
    <>
      <p className="muted">
        {smpSelected
          ? 'Terbitkan sertifikat penyelesaian kursus SMP untuk siswa yang semua tugasnya sudah terkumpul, termasuk film akhir dan jurnal proses. Sineas Cilik dinilai dengan rubrik kualitatif dan badge — tidak ada nilai persentase.'
          : 'Sertifikat kursus terbit otomatis begitu semua komponen wajib lengkap dan nilai akhir mencapai ambang. Daftar di bawah memantau progres yang belum lengkap; tombol manual hanya cadangan dan server tetap menggerbang kelengkapan + kelulusan.'}
      </p>
      {queue.length > 0 && (
        <section className="section">
          <h2>Progres Sertifikat Kursus Belum Terbit ({queue.length})</h2>
          <p className="muted">
            Siswa berikut belum menerima sertifikat kursus karena komponen wajibnya
            belum lengkap atau nilai akhirnya belum mencapai ambang. Begitu syaratnya
            terpenuhi, sertifikat <strong>terbit otomatis</strong> — tidak menunggu
            mentor menerbitkan dan tidak ada batas SLA. Mentor tetap menilai tugas;
            mentor/admin bisa mencabut sertifikat yang sudah terbit bila ada kesalahan.
          </p>
          <div className="grade-table-wrap">
            <table className="grade-table">
              <thead>
                <tr>
                  <th>Siswa</th>
                  <th>Kursus</th>
                  <th>Mentor</th>
                  <th>Nilai Akhir</th>
                  <th>Komponen Belum Lengkap</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {queue.map((item) => {
                  const missing = item.missing_components ?? []
                  return (
                    <tr key={item.id}>
                      <td>{item.student_name}</td>
                      <td>{item.course_title}</td>
                      <td>{item.mentor_name}</td>
                      <td>
                        {missing.length === 0 && item.final_grade !== null && item.final_grade !== undefined
                          ? Number(item.final_grade).toFixed(1)
                          : '—'}
                      </td>
                      <td>{missing.length > 0 ? missing.join(', ') : '—'}</td>
                      <td>
                        {missing.length > 0
                          ? 'Belum lengkap'
                          : 'Syarat lengkap — terbit otomatis'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {courses.length === 0 ? (
        <p className="empty">
          {profile?.role === 'mentor'
            ? 'Belum ada kursus yang kamu ampu. Bila pengajuanmu sudah disetujui, kamu masih menunggu penugasan admin.'
            : 'Belum ada kursus.'}
        </p>
      ) : (
        <>
          <section className="section">
            <label>
              Kursus
              <select
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)' }}
              >
                {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
            </label>
            {!smpSelected && <p className="muted">Bobot dan ambang lulus: {weightsNote || 'memuat…'}</p>}
            {profile?.role === 'mentor' && (
              <p className="muted">
                Daftar ini menampilkan kursus yang kamu ampu, sebagai mentor utama maupun
                mentor pendamping. Bila kursus yang kamu ampu tidak muncul di sini,
                hubungi admin.
              </p>
            )}
            <p className="muted">
              {smpSelected
                ? 'Hanya siswa terdaftar yang belum punya sertifikat penyelesaian di kursus ini yang ditampilkan. Tombol "Terbitkan" hanya muncul untuk siswa yang semua tugasnya terkumpul.'
                : 'Hanya siswa terdaftar yang belum punya sertifikat kursus di kursus ini yang ditampilkan. Yang lengkap dan lulus seharusnya sudah terbit otomatis; tombol "Terbitkan (cadangan)" hanya berjaga-jaga bila penerbitan otomatis terlewat.'}
            </p>
            {notice && <p className="notice-box">{notice}</p>}
            {error && <p className="error-box">{error}</p>}
            {loadingCourse && <p className="muted">Memuat…</p>}
            {smpSelected && !loadingCourse && smpEligibility !== null && smpEligibility.length === 0 && (
              <p className="empty">Semua siswa terdaftar di kursus SMP ini sudah punya sertifikat penyelesaian, atau belum ada siswa terdaftar.</p>
            )}
            {smpSelected && !loadingCourse && smpEligibility !== null && smpEligibility.length > 0 && (
              <div className="grade-table-wrap">
                <table className="grade-table">
                  <thead>
                    <tr>
                      <th>Siswa</th>
                      <th>Tugas Terkumpul</th>
                      <th>Film Akhir</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {smpEligibility.map((r) => (
                      <tr key={r.userId}>
                        <td>{names.get(r.userId) ?? 'Siswa'}</td>
                        <td>{r.submittedCount} dari {r.totalAssignments}</td>
                        <td>{r.finalSubmitted ? 'Terkumpul' : 'Belum'}</td>
                        <td>{r.eligible ? 'Selesai — layak' : 'Belum lengkap'}</td>
                        <td>
                          {r.eligible && (
                            <button
                              type="button"
                              className="btn btn-primary btn-small"
                              disabled={issuingUserId === r.userId}
                              onClick={() => void handleIssueSmp(r)}
                            >
                              {issuingUserId === r.userId ? 'Menerbitkan…' : 'Terbitkan'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {!smpSelected && !loadingCourse && eligibility !== null && eligibility.length === 0 && (
              <p className="empty">Semua siswa terdaftar di kursus ini sudah punya sertifikat kursus, atau belum ada siswa terdaftar.</p>
            )}
            {!smpSelected && !loadingCourse && eligibility !== null && eligibility.length > 0 && (
              <div className="grade-table-wrap">
                <table className="grade-table">
                  <thead>
                    <tr>
                      <th>Siswa</th>
                      <th>Pretest</th>
                      <th>Posttest</th>
                      <th>Tugas Mingguan</th>
                      <th>Tugas Praktik Akhir</th>
                      <th>Diskusi</th>
                      <th>Nilai Akhir</th>
                      <th>Status</th>
                      <th>Komponen Belum Ada</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {eligibility.map((r) => (
                      <tr key={r.userId}>
                        <td>{names.get(r.userId) ?? 'Siswa'}</td>
                        <td>{formatScore(r.components.pretest)}</td>
                        <td>{formatScore(r.components.posttest)}</td>
                        <td>{formatScore(r.components.weeklyAssignments)}</td>
                        <td>{formatScore(r.components.finalPractice)}</td>
                        <td>{formatScore(r.components.discussion)}</td>
                        <td>{r.components.complete ? r.components.final.toFixed(1) : '—'}</td>
                        <td>{!r.components.complete ? 'Belum lengkap' : r.components.passed ? 'Lengkap & lulus — terbit otomatis' : 'Belum lulus'}</td>
                        <td>{r.missing.length === 0 ? '—' : r.missing.join(', ')}</td>
                        <td>
                          {r.components.passed && (
                            <button
                              type="button"
                              className="btn btn-primary btn-small"
                              disabled={issuingUserId === r.userId}
                              onClick={() => void handleIssue(r)}
                            >
                              {issuingUserId === r.userId ? 'Menerbitkan…' : 'Terbitkan (cadangan)'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="section">
            <h2>Sertifikat Kursus Sudah Terbit ({issued.length})</h2>
            {loadingCourse ? (
              <p className="muted">Memuat…</p>
            ) : issued.length === 0 ? (
              <p className="empty">Belum ada sertifikat kursus yang terbit untuk {selectedCourse?.title ?? 'kursus ini'}.</p>
            ) : (
              <div className="grade-table-wrap">
                <table className="grade-table">
                  <thead>
                    <tr><th>Siswa</th><th>Serial</th><th>Skor</th><th>Tanggal Terbit</th></tr>
                  </thead>
                  <tbody>
                    {issued.map((c) => (
                      <tr key={c.id}>
                        <td>{names.get(c.user_id) ?? 'Siswa'}</td>
                        <td>{c.serial}</td>
                        <td>{c.score === null ? '—' : c.score}</td>
                        <td>{formatDate(c.issued_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </>
  )
}

export default function AdminCertificatesPage() {
  const { profile } = useAuth()
  // Tab via query param ?tab= (pola yang sama seperti AdminSinebotPage):
  // "daftar" (bawaan) | "terbitkan". Route lama /admin/sertifikat/terbitkan
  // me-redirect ke ?tab=terbitkan.
  const [searchParams, setSearchParams] = useSearchParams()
  const tab: 'daftar' | 'terbitkan' = searchParams.get('tab') === 'terbitkan' ? 'terbitkan' : 'daftar'
  function setTab(next: 'daftar' | 'terbitkan') {
    setSearchParams({ tab: next })
  }
  const [courses, setCourses] = useState<Course[]>([])
  const [selectedCourseId, setSelectedCourseId] = useState('')
  const [certificates, setCertificates] = useState<Certificate[]>([])
  // P70: total sertifikat di database (count query) — certificates.length
  // hanya menghitung jendela yang sudah dimuat (maks. 100 per halaman).
  const [certificatesTotal, setCertificatesTotal] = useState(0)
  const [names, setNames] = useState<Map<string, string>>(new Map())
  const [eligibility, setEligibility] = useState<EligibilityRow[] | null>(null)
  const [weightsNote, setWeightsNote] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadingEligibility, setLoadingEligibility] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Sertifikat apresiasi mentor (migrasi 023).
  const [mentorCourseId, setMentorCourseId] = useState('')
  const [mentorName, setMentorName] = useState<string | null>(null)
  const [mentorNote, setMentorNote] = useState('')
  const [issuingMentor, setIssuingMentor] = useState(false)
  const [mentorResult, setMentorResult] = useState<{ serial: string; alreadyIssued: boolean } | null>(null)
  const [mentorError, setMentorError] = useState<string | null>(null)
  // Manajemen Sertifikat (migrasi 024): cari/filter + cabut/aktifkan + riwayat.
  const [mgmtSearch, setMgmtSearch] = useState('')
  const [mgmtType, setMgmtType] = useState<'all' | Certificate['type']>('all')
  const [mgmtStatus, setMgmtStatus] = useState<'all' | Certificate['status']>('all')
  const [mgmtDateFrom, setMgmtDateFrom] = useState('')
  const [mgmtDateTo, setMgmtDateTo] = useState('')
  const [mgmtSelectedId, setMgmtSelectedId] = useState<string | null>(null)
  const [auditLog, setAuditLog] = useState<CertificateAuditLog[] | null>(null)
  const [auditLoading, setAuditLoading] = useState(false)
  const [revokeConfirmId, setRevokeConfirmId] = useState<string | null>(null)
  const [revokeReason, setRevokeReason] = useState('')
  const [mgmtBusy, setMgmtBusy] = useState(false)
  const [mgmtError, setMgmtError] = useState<string | null>(null)
  const [mgmtNotice, setMgmtNotice] = useState<string | null>(null)
  // B11: paginasi nyata daftar manajemen — 100 baris per halaman.
  const [mgmtPage, setMgmtPage] = useState(1)
  const [mgmtHasMore, setMgmtHasMore] = useState(false)
  const [mgmtLoadingMore, setMgmtLoadingMore] = useState(false)
  // Sertifikat Kelulusan Sineas Muda (migrasi 123): antrean Founder.
  const [graduationRequests, setGraduationRequests] = useState<GraduationRequest[]>([])
  // Academy Sineas Muda hanya mensyaratkan kursus SMA/SMK (migrasi 122),
  // bukan kursus SMP Sineas Cilik.
  const academyCourses = courses.filter((c) => (c.jenjang ?? []).some((j) => j === 'sma' || j === 'smk'))
  // Sertifikat Event (migrasi 024).
  const [eventOptions, setEventOptions] = useState<EventOption[]>([])
  const [eventId, setEventId] = useState('')
  const [eventStudentId, setEventStudentId] = useState('')
  const [eventNote, setEventNote] = useState('')
  const [eventIssuing, setEventIssuing] = useState(false)
  const [eventResult, setEventResult] = useState<{ serial: string; alreadyIssued: boolean } | null>(null)
  const [eventError, setEventError] = useState<string | null>(null)
  // Kehadiran acara: peserta terdaftar acara terpilih + status hadir.
  // Sertifikat acara hanya untuk yang ditandai hadir.
  const [eventRegistrations, setEventRegistrations] = useState<
    { id: string; user_id: string; attended: boolean }[]
  >([])
  const [eventRegsLoading, setEventRegsLoading] = useState(false)
  const [attendanceBusyUserId, setAttendanceBusyUserId] = useState<string | null>(null)
  const [attendanceNotice, setAttendanceNotice] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        // LB7: lima fetch independen dijalankan PARALEL dalam satu batch,
        // bukan enam await berurutan — itu yang membuat halaman ini duduk
        // di "Memuat…" 8–10 detik.
        const [courseList, certData, enrData, memberData, evtData, certCount] = await Promise.all([
          fetchCourses(),
          // B11: halaman pertama manajemen = 100 baris terbaru (.range);
          // halaman berikutnya dimuat tombol "Tampilkan lebih banyak".
          supabase
            .from('certificates')
            .select('*')
            .order('issued_at', { ascending: false })
            .range(0, 99),
          supabase.from('enrollments').select('user_id'),
          // BUGFIX 22 Nov 2026: daftar penerima JANGAN diturunkan dari sertifikat
          // yang sudah ada — dengan 0 sertifikat di DB, dropdown Penerima/Siswa
          // kosong selamanya dan admin tidak bisa menerbitkan sertifikat pertama.
          // Ambil langsung semua profil peserta dari tabel profiles.
          // K19: HANYA siswa — sertifikat Academy dan Event adalah untuk
          // siswa; mentor tidak boleh muncul sebagai penerima (dulu Mentor Uji
          // tampil di kedua dropdown).
          supabase
            .from('profiles')
            .select('id')
            .eq('role', 'siswa')
            .order('name'),
          supabase
            .from('events')
            .select('id,title,starts_at')
            .order('starts_at', { ascending: false }),
          // P70: total sertifikat (count query ringan, pola yang sama
          // dipakai EventsAnalytics untuk registrasi/submission).
          supabase.from('certificates').select('id', { count: 'exact', head: true }),
        ])
        const certRows = (certData.data ?? []) as Certificate[]
        const evtRows = ((evtData.data ?? []) as EventOption[]).sort((a, b) =>
          (b.starts_at ?? '').localeCompare(a.starts_at ?? ''),
        )
        const userIds = [
          ...new Set([
            ...certRows.map((c) => c.user_id),
            ...((enrData.data ?? []) as { user_id: string }[]).map((e) => e.user_id),
            ...((memberData.data ?? []) as { id: string }[]).map((m) => m.id),
          ]),
        ]
        const namesMap = await fetchProfileNames(userIds)
        if (cancelled) return
        setCourses(courseList)
        setCertificates(certRows)
        setCertificatesTotal(certCount.count ?? certRows.length)
        setMgmtPage(1)
        setMgmtHasMore(certRows.length === 100)
        setNames(namesMap)
        setEventOptions(evtRows)
        if (evtRows.length > 0) setEventId(evtRows[0].id)
        if (courseList.length > 0) {
          setSelectedCourseId(courseList[0].id)
          setMentorCourseId(courseList[0].id)
        }
      } catch (err) {
        if (!cancelled) setError(friendlyError(err, 'Gagal memuat sertifikat.'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  // Nama mentor dari course yang dipilih di bagian apresiasi mentor.
  useEffect(() => {
    if (!mentorCourseId) {
      setMentorName(null)
      return
    }
    const course = courses.find((c) => c.id === mentorCourseId)
    const mentorId = course?.mentor_id ?? null
    if (!mentorId) {
      setMentorName(null)
      return
    }
    let cancelled = false
    fetchProfileNames([mentorId])
      .then((m) => {
        if (!cancelled) setMentorName(m.get(mentorId) ?? null)
      })
      .catch(() => {
        if (!cancelled) setMentorName(null)
      })
    return () => {
      cancelled = true
    }
  }, [mentorCourseId, courses])

  async function refreshCertificates() {
    // Muat ulang jendela yang sudah dimuat (halaman 1..mgmtPage).
    const { data: certData, count: certCount } = await supabase
      .from('certificates')
      .select('*', { count: 'exact' })
      .order('issued_at', { ascending: false })
      .range(0, mgmtPage * 100 - 1)
    const certRows = (certData ?? []) as Certificate[]
    setCertificates(certRows)
    setCertificatesTotal(certCount ?? certRows.length)
    setMgmtHasMore(certRows.length === mgmtPage * 100)
    // Sama seperti load(): penerima diambil dari profiles, bukan dari sertifikat.
    // K19: hanya siswa (sertifikat Academy/Event bukan untuk mentor).
    const { data: memberData } = await supabase
      .from('profiles')
      .select('id')
      .eq('role', 'siswa')
      .order('name')
    const userIds = [
      ...new Set([
        ...certRows.map((c) => c.user_id),
        ...((memberData ?? []) as { id: string }[]).map((m) => m.id),
      ]),
    ]
    if (userIds.length > 0) {
      const m = await fetchProfileNames(userIds)
      setNames((prev) => new Map([...prev, ...m]))
    }
  }

  async function handleIssueMentor() {
    const course = courses.find((c) => c.id === mentorCourseId)
    const mentorId = course?.mentor_id ?? null
    if (!mentorId) {
      setMentorError('Kursus ini belum punya mentor.')
      return
    }
    setMentorError(null)
    setMentorResult(null)
    setIssuingMentor(true)
    try {
      const result = await issueMentorCertificate(mentorId, mentorCourseId, mentorNote.trim() || null)
      setMentorResult(result)
      // Fase 2 — beri tahu mentor, hanya bila baru terbit.
      if (!result.alreadyIssued) {
        void notifyIfAllowed(
          mentorId,
          'nilai',
          'certificate',
          'Sertifikat apresiasi mentor terbit',
          `Sertifikat apresiasi sebagai mentor kursus "${course?.title ?? ''}" sudah terbit: ${result.serial}.`,
          { certificate_serial: result.serial, certificate_type: 'mentor', course_id: mentorCourseId },
        ).catch(() => undefined)
      }
      await refreshCertificates()
    } catch (err) {
      setMentorError(friendlyError(err, 'Gagal menerbitkan sertifikat mentor.'))
    } finally {
      setIssuingMentor(false)
    }
  }

  // --- Manajemen Sertifikat (024) ------------------------------------------
  // B11: muat 100 baris berikutnya dari server (.range) dan tambahkan ke
  // daftar yang sudah dimuat; filter/search tetap bekerja atas semua
  // baris yang sudah dimuat.
  async function handleLoadMore() {
    setMgmtLoadingMore(true)
    try {
      const from = mgmtPage * 100
      const { data } = await supabase
        .from('certificates')
        .select('*')
        .order('issued_at', { ascending: false })
        .range(from, from + 99)
      const rows = (data ?? []) as Certificate[]
      setCertificates((prev) => [...prev, ...rows])
      setMgmtPage((p) => p + 1)
      setMgmtHasMore(rows.length === 100)
      if (rows.length > 0) {
        const m = await fetchProfileNames(rows.map((r) => r.user_id))
        setNames((prev) => new Map([...prev, ...m]))
      }
    } catch {
      setMgmtError('Gagal memuat sertifikat berikutnya.')
    } finally {
      setMgmtLoadingMore(false)
    }
  }

  async function handleShowAudit(certId: string) {
    setMgmtSelectedId(certId)
    setAuditLog(null)
    setAuditLoading(true)
    try {
      const rows = await fetchCertificateAuditLog(certId)
      setAuditLog(rows)
      const actorIds = rows.map((r) => r.performed_by).filter((id): id is string => Boolean(id))
      if (actorIds.length > 0) {
        const m = await fetchProfileNames(actorIds)
        setNames((prev) => new Map([...prev, ...m]))
      }
    } catch (err) {
      setMgmtError(friendlyError(err, 'Gagal memuat riwayat sertifikat.'))
    } finally {
      setAuditLoading(false)
    }
  }

  async function handleConfirmRevoke(certId: string) {
    // P60: pencabutan tanpa alasan dilarang — audit log dan halaman
    // verifikasi harus mencatat alasannya.
    if (!revokeReason.trim()) {
      setMgmtError('Isi alasan pencabutan dulu — alasan wajib dicatat di log audit.')
      return
    }
    setMgmtError(null)
    setMgmtNotice(null)
    setMgmtBusy(true)
    try {
      await revokeCertificate(certId, revokeReason.trim())
      setRevokeConfirmId(null)
      setRevokeReason('')
      setMgmtNotice('Sertifikat dicabut. Tautan/QR verifikasi lama tetap mengarah ke halaman verifikasi yang kini menampilkan status REVOKED.')
      await refreshCertificates()
    } catch (err) {
      setMgmtError(friendlyError(err, 'Gagal mencabut sertifikat.'))
    } finally {
      setMgmtBusy(false)
    }
  }

  async function handleReactivate(certId: string) {
    setMgmtError(null)
    setMgmtNotice(null)
    setMgmtBusy(true)
    try {
      await reactivateCertificate(certId)
      setMgmtNotice('Sertifikat diaktifkan kembali (status VALID).')
      await refreshCertificates()
    } catch (err) {
      setMgmtError(friendlyError(err, 'Gagal mengaktifkan kembali sertifikat.'))
    } finally {
      setMgmtBusy(false)
    }
  }

  // --- Sertifikat Kelulusan Sineas Muda (123): antrean Founder --------
  useEffect(() => {
    let cancelled = false
    fetchGraduationRequests()
      .then((rows) => { if (!cancelled) setGraduationRequests(rows) })
      .catch(() => undefined)
    return () => { cancelled = true }
  }, [certificates])

  // Sertifikat kelulusan tidak diterbitkan admin: pengajuan otomatis
  // masuk antrean Founder (menu Persetujuan) untuk review + tanda tangan.

  // --- Sertifikat Event (024) + kehadiran ----------------------------------
  // Daftar peserta acara terpilih dari event_registrations; nama dari
  // profiles lewat fetchProfileNames.
  useEffect(() => {
    if (!eventId) {
      setEventRegistrations([])
      return
    }
    let cancelled = false
    setEventRegsLoading(true)
    void (async () => {
      try {
        const { data, error: regErr } = await supabase
          .from('event_registrations')
          .select('id,user_id,attended')
          .eq('event_id', eventId)
        if (cancelled) return
        if (regErr) {
          setEventError(friendlyError(regErr, 'Gagal memuat peserta acara.'))
          setEventRegistrations([])
          return
        }
        const regs = (data ?? []) as { id: string; user_id: string; attended: boolean }[]
        setEventRegistrations(regs)
        const attendedIds = regs.filter((r) => r.attended).map((r) => r.user_id)
        setEventStudentId((prev) => (attendedIds.includes(prev) ? prev : attendedIds[0] ?? ''))
        if (regs.length > 0) {
          const m = await fetchProfileNames(regs.map((r) => r.user_id))
          if (!cancelled) setNames((prev) => new Map([...prev, ...m]))
        }
      } catch (err) {
        if (!cancelled) setEventError(friendlyError(err, 'Gagal memuat peserta acara.'))
      } finally {
        if (!cancelled) setEventRegsLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [eventId])

  async function handleToggleAttendance(userId: string, attended: boolean) {
    if (!eventId || attendanceBusyUserId) return
    setAttendanceBusyUserId(userId)
    setEventError(null)
    setAttendanceNotice(null)
    try {
      await markEventAttendance(eventId, userId, attended)
      setEventRegistrations((prev) =>
        prev.map((r) => (r.user_id === userId ? { ...r, attended } : r)),
      )
      if (attended) {
        setEventStudentId((prev) => prev || userId)
      } else if (eventStudentId === userId) {
        setEventStudentId('')
      }
      setAttendanceNotice(
        attended
          ? `${names.get(userId) ?? 'Peserta'} ditandai hadir — kini bisa menerima sertifikat acara.`
          : `Kehadiran ${names.get(userId) ?? 'peserta'} dibatalkan — sertifikat acara tidak bisa diterbitkan untuknya.`,
      )
    } catch (err) {
      setEventError(friendlyError(err, 'Gagal mengubah kehadiran peserta.'))
    } finally {
      setAttendanceBusyUserId(null)
    }
  }

  async function handleIssueEvent() {
    if (!eventStudentId || !eventId) return
    // UI menggerbang yang sama dengan server: hanya peserta hadir.
    if (!eventRegistrations.some((r) => r.user_id === eventStudentId && r.attended)) {
      setEventError('Penerima harus peserta yang sudah ditandai hadir di acara ini.')
      return
    }
    setEventError(null)
    setEventResult(null)
    setEventIssuing(true)
    try {
      const result = await issueEventCertificate(eventStudentId, eventId, eventNote.trim() || null)
      setEventResult(result)
      // Fase 2 — beri tahu siswa, hanya bila baru terbit.
      if (!result.alreadyIssued) {
        void notifyIfAllowed(
          eventStudentId,
          'nilai',
          'certificate',
          'Sertifikat acara terbit',
          `Sertifikat partisipasi acara sudah terbit: ${result.serial}.`,
          { certificate_serial: result.serial, certificate_type: 'event' },
        ).catch(() => undefined)
      }
      await refreshCertificates()
    } catch (err) {
      setEventError(friendlyError(err, 'Gagal menerbitkan sertifikat acara.'))
    } finally {
      setEventIssuing(false)
    }
  }

  useEffect(() => {
    if (!selectedCourseId) return
    let cancelled = false
    async function loadEligibility() {
      setLoadingEligibility(true)
      setEligibility(null)
      try {
        // LB7: RPS + enrollment + sertifikat course + modul dimuat PARALEL
        // (sebelumnya empat await berurutan), baru lesson menyusul.
        const [rpsRes, enrRes, certRes, modsRes] = await Promise.all([
          supabase
            .from('rps')
            .select('weights,passing_grade')
            .eq('code', 'SVS-SEM1')
            .maybeSingle(),
          supabase
            .from('enrollments')
            .select('*')
            .eq('course_id', selectedCourseId),
          supabase
            .from('certificates')
            .select('user_id')
            .eq('course_id', selectedCourseId)
            .eq('type', 'course')
            .eq('status', 'valid'),
          supabase
            .from('modules')
            .select('id')
            .eq('course_id', selectedCourseId),
        ])
        // Bobot + ambang lulus dari RPS SVS-SEM1; fallback bila baris hilang.
        let weights: Weights = FALLBACK_WEIGHTS
        let passingGrade = FALLBACK_PASSING
        let weightsSource = 'fallback (baris RPS SVS-SEM1 tidak ditemukan)'
        const rpsData = rpsRes.data
        const rpsRow = rpsData as unknown as {
          weights?: { pretest: number; posttest: number; tugas_mingguan: number; tugas_akhir: number; diskusi: number }
          passing_grade?: number
        } | null
        if (rpsRow?.weights) {
          // B8: fallback per kunci (bukan hanya per baris) — pola yang
          // sama dengan fetchCourseEligibility di lib/certificates.ts:
          // bila satu kunci hilang dari JSONB, bobot itu memakai default
          // master prompt; tanpa ini bobot undefined membuat nilai akhir
          // NaN.
          weights = {
            pretest: rpsRow.weights.pretest ?? FALLBACK_WEIGHTS.pretest,
            posttest: rpsRow.weights.posttest ?? FALLBACK_WEIGHTS.posttest,
            tugasMingguan: rpsRow.weights.tugas_mingguan ?? FALLBACK_WEIGHTS.tugasMingguan,
            tugasAkhir: rpsRow.weights.tugas_akhir ?? FALLBACK_WEIGHTS.tugasAkhir,
            diskusi: rpsRow.weights.diskusi ?? FALLBACK_WEIGHTS.diskusi,
          }
          passingGrade = rpsRow.passing_grade ?? FALLBACK_PASSING
          weightsSource = `RPS SVS-SEM1 (Pretest ${weights.pretest}% · Posttest ${weights.posttest}% · Tugas mingguan ${weights.tugasMingguan}% · Tugas praktik akhir ${weights.tugasAkhir}% · Diskusi ${weights.diskusi}% · Lulus ${passingGrade})`
        }
        if (cancelled) return
        setWeightsNote(weightsSource)

        const enrRows = (enrRes.data ?? []) as Enrollment[]
        // K12: hanya sertifikat yang masih VALID yang mengecualikan siswa
        // dari kelayakan — sertifikat yang dicabut boleh diterbitkan ulang.
        const certified = new Set(((certRes.data ?? []) as { user_id: string }[]).map((c) => c.user_id))
        const pending = enrRows.filter((e) => !certified.has(e.user_id))
        if (pending.length === 0) {
          if (!cancelled) setEligibility([])
          return
        }
        const modRows = (modsRes.data ?? []) as Module[]
        let lessonRows: Lesson[] = []
        if (modRows.length > 0) {
          const { data: lessons } = await supabase
            .from('lessons')
            .select('id')
            .in('module_id', modRows.map((m) => m.id))
          lessonRows = (lessons ?? []) as Lesson[]
        }
        const lessonIds = lessonRows.map((l) => l.id)
        const empty = '00000000-0000-0000-0000-000000000000'
        const [quizzes, assignments, discussions] = await Promise.all([
          (async () => {
            if (lessonIds.length === 0) return [] as Quiz[]
            const { data } = await supabase.from('quizzes').select('*').in('lesson_id', lessonIds)
            return (data ?? []) as Quiz[]
          })(),
          (async () => {
            if (lessonIds.length === 0) return [] as Assignment[]
            const { data } = await supabase.from('assignments').select('*').in('lesson_id', lessonIds)
            return (data ?? []) as Assignment[]
          })(),
          (async () => {
            const { data } = await supabase
              .from('discussions')
              .select('id,lesson_id,user_id,moderation_status')
              .in('lesson_id', lessonIds.length > 0 ? lessonIds : [empty])
            return (data ?? []) as Discussion[]
          })(),
        ])
        const quizIds = quizzes.map((q) => q.id)
        const assignmentIds = assignments.map((a) => a.id)
        const [attempts, submissions] = await Promise.all([
          (async () => {
            const { data } = await supabase
              .from('quiz_attempts')
              .select('id,quiz_id,user_id,score')
              .in('quiz_id', quizIds.length > 0 ? quizIds : [empty])
            return (data ?? []) as QuizAttempt[]
          })(),
          (async () => {
            const { data } = await supabase
              .from('submissions')
              .select('id,assignment_id,user_id,score')
              .in('assignment_id', assignmentIds.length > 0 ? assignmentIds : [empty])
            return (data ?? []) as Submission[]
          })(),
        ])
        const rows: EligibilityRow[] = pending.map((enr) => {
          const myAttempts = attempts.filter((a) => a.user_id === enr.user_id)
          const mySubmissions = submissions.filter((s) => s.user_id === enr.user_id)
          const myPosts = discussions.filter((d) => d.user_id === enr.user_id)
          const components = computeComponents(
            quizzes,
            assignments,
            myAttempts,
            mySubmissions,
            myPosts,
            weights,
            passingGrade,
          )
          return {
            userId: enr.user_id,
            name: names.get(enr.user_id) ?? 'Siswa',
            components,
            missing: missingComponents(components),
          }
        })
        rows.sort((a, b) =>
          Number(b.components.complete) - Number(a.components.complete) ||
          b.components.final - a.components.final,
        )
        if (!cancelled) setEligibility(rows)
      } catch (err) {
        if (!cancelled) setError(friendlyError(err, 'Gagal memuat kelayakan sertifikat.'))
      } finally {
        if (!cancelled) setLoadingEligibility(false)
      }
    }
    void loadEligibility()
    return () => {
      cancelled = true
    }
  }, [selectedCourseId, names])

  if (profile?.role !== 'admin') {
    return (
      <div className="page">
        <h1>Kelola Sertifikat</h1>
        <p className="empty">Halaman ini hanya untuk admin.</p>
      </div>
    )
  }
  // Gate muat/gagal hanya untuk tab Daftar — tab Terbitkan memuat
  // datanya sendiri (dulu halaman mandiri) dan tidak boleh ikut terblokir.
  if (tab === 'daftar' && loading) return <div className="page"><p className="muted">Memuat sertifikat — mengambil daftar kursus, sertifikat terbit, dan penerima…</p></div>
  if (tab === 'daftar' && error) return <div className="page"><p className="error-box">{error}</p></div>

  const courseById = new Map(courses.map((c) => [c.id, c.title]))

  // Manajemen Sertifikat: filter klien atas daftar sertifikat yang sudah
  // dimuat (terbaru dulu). Paginasi nyata (B11): 100 baris per halaman
  // dari server + tombol "Tampilkan lebih banyak"; filter bekerja atas
  // semua baris yang sudah dimuat (bukan lagi .slice(0, 100)).
  const mgmtFiltered = certificates
    .filter((c) => {
      if (mgmtType !== 'all' && c.type !== mgmtType) return false
      if (mgmtStatus !== 'all' && c.status !== mgmtStatus) return false
      if (mgmtDateFrom && c.issued_at.slice(0, 10) < mgmtDateFrom) return false
      if (mgmtDateTo && c.issued_at.slice(0, 10) > mgmtDateTo) return false
      if (mgmtSearch.trim()) {
        const q = mgmtSearch.trim().toLowerCase()
        const name = (names.get(c.user_id) ?? '').toLowerCase()
        if (!name.includes(q) && !c.serial.toLowerCase().includes(q)) return false
      }
      return true
    })
  const mgmtSelected = mgmtSelectedId ? certificates.find((c) => c.id === mgmtSelectedId) ?? null : null

  return (
    <div className="page">
      <PageHeader
        icon="certificate"
        title="Kelola Sertifikat"
        subtitle="Sertifikat yang sudah terbit, progres sertifikat kursus (terbit otomatis), kehadiran acara, dan pencabutan."
      />
      <div className="pill-tabs" role="tablist" aria-label="Bagian sertifikat">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'daftar'}
          className={`pill-tab${tab === 'daftar' ? ' active' : ''}`}
          onClick={() => setTab('daftar')}
        >
          Daftar Sertifikat
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'terbitkan'}
          className={`pill-tab${tab === 'terbitkan' ? ' active' : ''}`}
          onClick={() => setTab('terbitkan')}
        >
          Penerbitan &amp; Progres
        </button>
      </div>

      {tab === 'daftar' && (
        <>
      <section className="section">
        <div className="dash-section-head"><h2>Sertifikat Terbit ({certificatesTotal})</h2><Link className="dash-more" to="/admin/sertifikat?tab=terbitkan">Penerbitan &amp; Progres →</Link></div>
        {certificatesTotal > certificates.length && (
          <p className="muted">Menampilkan {certificates.length} dari {certificatesTotal} sertifikat — muat sisanya lewat &ldquo;Tampilkan lebih banyak&rdquo; di Manajemen Sertifikat di bawah.</p>
        )}
        {certificates.length === 0 ? (
          <p className="empty">Belum ada sertifikat yang terbit.</p>
        ) : (
          <div className="grade-table-wrap">
            <table className="grade-table">
              <thead>
                <tr><th>Siswa</th><th>Kursus</th><th>Jenis</th><th>Serial</th><th>Skor</th><th>Tanggal Terbit</th></tr>
              </thead>
              <tbody>
                {certificates.map((c) => (
                  <tr key={c.id}>
                    <td>{names.get(c.user_id) ?? 'Siswa'}</td>
                    <td>{c.course_id ? courseById.get(c.course_id) ?? 'Kursus' : c.program_name ?? '—'}</td>
                    <td>{typeLabel(c.type)}</td>
                    <td>{c.serial}</td>
                    <td>{c.score === null ? '—' : c.score}</td>
                    <td>{formatDate(c.issued_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="section">
        <div className="dash-section-head"><h2>Manajemen Sertifikat</h2></div>
        <p className="muted">
          Cari berdasarkan nama penerima atau nomor serial, filter berdasarkan jenis, status, dan
          tanggal terbit. Pencabutan membutuhkan konfirmasi + alasan, dan setiap perubahan status
          tercatat di riwayat (log audit). Tautan/QR verifikasi sertifikat yang dicabut tetap
          mengarah ke halaman verifikasi yang menampilkan status REVOKED (dokumen PNG mentor
          tidak memuat QR — verifikasinya lewat nomor serial/tautan).
        </p>
        <div className="pill-tabs" role="tablist" aria-label="Filter status sertifikat">
          <button type="button" className={mgmtStatus === 'all' ? 'pill-tab active' : 'pill-tab'} onClick={() => setMgmtStatus('all')}>Semua ({certificates.length})</button>
          <button type="button" className={mgmtStatus === 'valid' ? 'pill-tab active' : 'pill-tab'} onClick={() => setMgmtStatus('valid')}>Valid ({certificates.filter((c) => c.status === 'valid').length})</button>
          <button type="button" className={mgmtStatus === 'revoked' ? 'pill-tab active' : 'pill-tab'} onClick={() => setMgmtStatus('revoked')}>Dicabut ({certificates.filter((c) => c.status === 'revoked').length})</button>
          {/* P61: pill "Tidak aktif" supaya dropdown Status dan pill tab sinkron. */}
          <button type="button" className={mgmtStatus === 'inactive' ? 'pill-tab active' : 'pill-tab'} onClick={() => setMgmtStatus('inactive')}>Tidak aktif ({certificates.filter((c) => c.status === 'inactive').length})</button>
        </div>
        <div className="form" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label style={{ flex: '1 1 16rem' }}>
            Cari (nama / serial)
            <input
              value={mgmtSearch}
              onChange={(e) => setMgmtSearch(e.target.value)}
              placeholder="Nama penerima atau SVS-…"
            />
          </label>
          <label>
            Jenis
            <select
              value={mgmtType}
              onChange={(e) => setMgmtType(e.target.value as 'all' | Certificate['type'])}
            >
              <option value="all">Semua jenis</option>
              <option value="course">Kursus</option>
              <option value="exam">Ujian</option>
              <option value="work">Karya</option>
              <option value="mentor">Mentor</option>
              <option value="academy">Akademi</option>
              <option value="event">Acara</option>
            </select>
          </label>
          <label>
            Status
            <select
              value={mgmtStatus}
              onChange={(e) => setMgmtStatus(e.target.value as 'all' | Certificate['status'])}
            >
              <option value="all">Semua status</option>
              <option value="valid">Valid</option>
              <option value="revoked">Dicabut</option>
              <option value="inactive">Tidak aktif</option>
            </select>
          </label>
          <DateFilterInput label="Terbit dari" onIsoChange={setMgmtDateFrom} />
          <DateFilterInput label="Terbit sampai" onIsoChange={setMgmtDateTo} />
        </div>
        {mgmtNotice && <p className="notice-box">{mgmtNotice}</p>}
        {mgmtError && <p className="error-box">{mgmtError}</p>}
        {mgmtFiltered.length === 0 ? (
          <p className="empty">Tidak ada sertifikat yang cocok dengan filter.</p>
        ) : (
          <div className="grade-table-wrap">
            <table className="grade-table">
              <thead>
                <tr><th>Penerima</th><th>Jenis</th><th>Kursus / Program</th><th>Serial</th><th>Status</th><th>Tanggal Terbit</th><th>Diterbitkan oleh</th><th>Aksi</th></tr>
              </thead>
              <tbody>
                {mgmtFiltered.map((c) => (
                  <tr key={c.id}>
                    <td>{names.get(c.user_id) ?? c.recipient_name_snapshot ?? '—'}</td>
                    <td>{typeLabel(c.type)}</td>
                    <td>{c.course_id ? courseById.get(c.course_id) ?? 'Kursus' : c.program_name ?? '—'}</td>
                    <td>{c.serial}</td>
                    <td>{c.status === 'valid' ? <span className="pill-active">{statusLabel(c.status)}</span> : c.status === 'revoked' ? <span className="task-deadline">{statusLabel(c.status)}</span> : <span className="chip">{statusLabel(c.status)}</span>}</td>
                    <td>{formatDate(c.issued_at)}</td>
                    <td>{c.issued_by ? names.get(c.issued_by) ?? 'Admin' : '—'}</td>
                    <td>
                      <button type="button" className="btn btn-secondary btn-small" onClick={() => void handleShowAudit(c.id)}>
                        Riwayat
                      </button>{' '}
                      {c.status === 'revoked' ? (
                        <button type="button" className="btn btn-secondary btn-small" onClick={() => void handleReactivate(c.id)} disabled={mgmtBusy}>
                          Aktifkan lagi
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-secondary btn-small"
                          onClick={() => {
                            setRevokeConfirmId(c.id)
                            setRevokeReason('')
                            setMgmtError(null)
                          }}
                          disabled={mgmtBusy}
                        >
                          Cabut
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {mgmtHasMore && (
          <p style={{ marginTop: '0.75rem' }}>
            <button type="button" className="btn btn-secondary" onClick={() => void handleLoadMore()} disabled={mgmtLoadingMore}>
              {mgmtLoadingMore ? 'Memuat…' : 'Tampilkan lebih banyak'}
            </button>
          </p>
        )}
        {revokeConfirmId && (
          <div className="discussion-item" style={{ marginTop: '0.75rem', borderLeft: '4px solid #c0392b' }}>
            <p><strong>Konfirmasi pencabutan</strong></p>
            <p className="muted">
              Sertifikat {certificates.find((c) => c.id === revokeConfirmId)?.serial ?? ''} akan
              dicabut. Tindakan ini tercatat di log audit dan statusnya berubah menjadi REVOKED
              di halaman verifikasi publik.
            </p>
            <label>
              Alasan pencabutan (wajib)
              <input
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
                placeholder="Mis. data nilai salah input"
                style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)', width: '100%', boxSizing: 'border-box' }}
              />
            </label>
            <p style={{ marginTop: '0.5rem' }}>
              <button type="button" className="btn btn-primary" onClick={() => void handleConfirmRevoke(revokeConfirmId)} disabled={mgmtBusy || !revokeReason.trim()}>
                {mgmtBusy ? 'Mencabut…' : 'Ya, cabut sertifikat'}
              </button>{' '}
              <button type="button" className="btn btn-secondary" onClick={() => setRevokeConfirmId(null)}>
                Batal
              </button>
            </p>
          </div>
        )}
        {mgmtSelected && (
          <div style={{ marginTop: '0.75rem' }}>
            <h3>Riwayat — {mgmtSelected.serial}</h3>
            {auditLoading && <p className="muted">Memuat riwayat…</p>}
            {!auditLoading && auditLog !== null && auditLog.length === 0 && (
              <p className="empty">Belum ada riwayat perubahan status untuk sertifikat ini.</p>
            )}
            {!auditLoading && auditLog !== null && auditLog.length > 0 && (
              <div className="grade-table-wrap">
                <table className="grade-table">
                  <thead>
                    <tr><th>Tanggal</th><th>Aksi</th><th>Status</th><th>Oleh</th><th>Catatan</th></tr>
                  </thead>
                  <tbody>
                    {auditLog.map((row) => (
                      <tr key={row.id}>
                        <td>{formatDate(row.created_at)}</td>
                        <td>{activityLabel(row.action)}</td>
                        <td>{row.previous_status ?? '—'} → {row.new_status ?? '—'}</td>
                        <td>{row.performed_by ? names.get(row.performed_by) ?? 'Admin' : 'Sistem'}</td>
                        <td>{row.notes ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="section">
        <div className="dash-section-head"><h2>Sertifikat Apresiasi Mentor</h2></div>
        <p className="muted">
          Terbitkan sertifikat apresiasi (SVS-MNT) untuk mentor yang mengampu sebuah kursus.
          Satu mentor hanya punya satu sertifikat apresiasi per kursus; bila sudah pernah
          diterbitkan, nomor serial yang sudah ada akan ditampilkan.
        </p>
        <label>
          Kursus
          <select
            value={mentorCourseId}
            onChange={(e) => {
              setMentorCourseId(e.target.value)
              setMentorResult(null)
              setMentorError(null)
            }}
            style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)' }}
          >
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </label>
        <p className="muted">
          Mentor kursus ini: {mentorName ? <strong>{mentorName}</strong> : 'belum ada mentor'}
        </p>
        <label>
          Alasan apresiasi
          <textarea
            value={mentorNote}
            onChange={(e) => setMentorNote(e.target.value)}
            rows={3}
            maxLength={140}
            placeholder="Mis. membimbing 10 siswa sampai lulus (maks. 140 karakter)"
            style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)', width: '100%', boxSizing: 'border-box' }}
          />
        </label>
        <p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleIssueMentor()}
            disabled={issuingMentor || !mentorCourseId || !mentorName}
          >
            {issuingMentor ? 'Menerbitkan…' : 'Terbitkan Sertifikat Mentor'}
          </button>
        </p>
        {mentorResult && (
          <p className="notice-box">
            Sertifikat mentor terbit: {mentorResult.serial}
            {mentorResult.alreadyIssued ? ' (sudah pernah diterbitkan sebelumnya untuk kursus ini).' : '.'}
          </p>
        )}
        {mentorError && <p className="error-box">{mentorError}</p>}
      </section>

      <section className="section">
        <div className="dash-section-head"><h2>Sertifikat Kelulusan Sineas Muda</h2></div>
        <p className="muted">
          Siswa yang memegang sertifikat kursus untuk ke-{academyCourses.length} kursus SMA/SMK
          otomatis masuk antrean <strong>Sertifikat Kelulusan</strong> di menu Persetujuan Founder
          untuk review nilai dan tanda tangan digital, masing-masing dengan deadline dari sistem.
          Admin tidak menerbitkan sertifikat kelulusan melewati Founder.
        </p>
        <p className="muted">
          Menunggu review Founder: <strong>{graduationRequests.filter((r) => r.status === 'pending').length} pengajuan</strong>
        </p>
        {graduationRequests.filter((r) => r.status === 'pending').length > 0 && (
          <ul>
            {graduationRequests
              .filter((r) => r.status === 'pending')
              .map((r) => (
                <li key={r.id}>
                  {names.get(r.user_id) ?? r.user_id} — masuk {formatDate(r.requested_at)},{' '}
                  <strong>{graduationDeadlineText(r.deadline_at)}</strong>
                </li>
              ))}
          </ul>
        )}
      </section>

      <section className="section">
        <div className="dash-section-head"><h2>Sertifikat Acara</h2></div>
        <p className="muted">
          Tandai kehadiran peserta dulu, lalu terbitkan sertifikat partisipasi acara
          (SVS-EVT) hanya untuk peserta yang <strong>hadir</strong>. Satu penerima hanya
          punya satu sertifikat per acara; bila sudah pernah diterbitkan, nomor serial
          yang sudah ada akan ditampilkan.
        </p>
        <label>
          Acara
          <select
            value={eventId}
            onChange={(e) => {
              setEventId(e.target.value)
              setEventResult(null)
              setEventError(null)
            }}
            style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)' }}
          >
            {eventOptions.map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
          </select>
        </label>
        <h3>Kehadiran Peserta</h3>
        {attendanceNotice && <p className="notice-box">{attendanceNotice}</p>}
        {eventRegsLoading ? (
          <p className="muted">Memuat peserta acara…</p>
        ) : eventRegistrations.length === 0 ? (
          <p className="empty">Belum ada peserta terdaftar di acara ini.</p>
        ) : (
          <div className="grade-table-wrap">
            <table className="grade-table">
              <thead>
                <tr><th>Peserta</th><th>Status</th><th>Aksi</th></tr>
              </thead>
              <tbody>
                {eventRegistrations.map((r) => (
                  <tr key={r.id}>
                    <td>{names.get(r.user_id) ?? r.user_id}</td>
                    <td>{r.attended ? <span className="pill-active">Hadir</span> : <span className="chip">Belum hadir</span>}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-small"
                        disabled={attendanceBusyUserId === r.user_id}
                        onClick={() => void handleToggleAttendance(r.user_id, !r.attended)}
                      >
                        {attendanceBusyUserId === r.user_id
                          ? 'Menyimpan…'
                          : r.attended
                            ? 'Batalkan hadir'
                            : 'Tandai hadir'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <label>
          Penerima (hanya peserta hadir)
          <select
            value={eventStudentId}
            onChange={(e) => {
              setEventStudentId(e.target.value)
              setEventResult(null)
              setEventError(null)
            }}
            style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)' }}
          >
            {eventRegistrations.filter((r) => r.attended).length === 0 ? (
              <option value="">Belum ada peserta yang ditandai hadir</option>
            ) : (
              eventRegistrations
                .filter((r) => r.attended)
                .map((r) => (
                  <option key={r.user_id} value={r.user_id}>
                    {names.get(r.user_id) ?? r.user_id}
                  </option>
                ))
            )}
          </select>
        </label>
        <label>
          Catatan
          <textarea
            value={eventNote}
            onChange={(e) => setEventNote(e.target.value)}
            rows={2}
            placeholder="Mis. peserta Lomba Film Pendek 2026"
            style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)', width: '100%', boxSizing: 'border-box' }}
          />
        </label>
        <p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleIssueEvent()}
            disabled={eventIssuing || !eventId || !eventStudentId}
          >
            {eventIssuing ? 'Menerbitkan…' : 'Terbitkan Sertifikat Acara'}
          </button>
        </p>
        {eventResult && (
          <p className="notice-box">
            Sertifikat acara terbit: {eventResult.serial}
            {eventResult.alreadyIssued ? ' (sudah pernah diterbitkan sebelumnya untuk acara ini).' : '.'}
          </p>
        )}
        {eventError && <p className="error-box">{eventError}</p>}
      </section>

      <section className="section">
        <div className="dash-section-head"><h2>Kelayakan Sertifikat Kursus</h2></div>
        <label>
          Kursus
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)' }}
          >
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </label>
        <p className="muted">Bobot dan ambang lulus: {weightsNote || 'memuat…'}</p>
        <p className="muted">
          Hanya siswa terdaftar yang belum punya sertifikat kursus di kursus ini yang ditampilkan.
          Sertifikat terbit otomatis begitu komponen lengkap dan nilai akhir mencapai ambang;
          tab penerbitan hanya untuk memantau progres dan jalur cadangan manual.
        </p>
        {loadingEligibility && <p className="muted">Menghitung kelayakan sertifikat — mengambil nilai, tugas, dan diskusi kursus ini…</p>}
        {!loadingEligibility && eligibility !== null && eligibility.length === 0 && (
          <p className="empty">Semua siswa terdaftar di kursus ini sudah punya sertifikat kursus, atau belum ada siswa terdaftar.</p>
        )}
        {!loadingEligibility && eligibility !== null && eligibility.length > 0 && (
          <div className="grade-table-wrap">
            <table className="grade-table">
              <thead>
                <tr>
                  <th>Siswa</th>
                  <th>Pretest</th>
                  <th>Posttest</th>
                  <th>Tugas Mingguan</th>
                  <th>Tugas Praktik Akhir</th>
                  <th>Diskusi</th>
                  <th>Nilai Akhir</th>
                  <th>Status</th>
                  <th>Komponen Belum Ada</th>
                </tr>
              </thead>
              <tbody>
                {eligibility.map((r) => (
                  <tr key={r.userId}>
                    <td>{r.name}</td>
                    <td>{r.components.pretest === null ? '—' : r.components.pretest.toFixed(1)}</td>
                    <td>{r.components.posttest === null ? '—' : r.components.posttest.toFixed(1)}</td>
                    <td>{r.components.weeklyAssignments === null ? '—' : r.components.weeklyAssignments.toFixed(1)}</td>
                    <td>{r.components.finalPractice === null ? '—' : r.components.finalPractice.toFixed(1)}</td>
                    <td>{r.components.discussion === null ? '—' : r.components.discussion.toFixed(1)}</td>
                    <td>{r.components.complete ? r.components.final.toFixed(1) : '—'}</td>
                    <td>{!r.components.complete ? <span className="chip">Belum lengkap</span> : r.components.passed ? <span className="pill-active">Lengkap &amp; lulus — terbit otomatis</span> : <span className="chip">Belum lulus</span>}</td>
                    <td>{r.missing.length === 0 ? '—' : r.missing.join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
        </>
      )}
      {tab === 'terbitkan' && <IssueCourseCertificateTab />}
      <p className="muted"><Link to="/admin">Kembali ke Panel Admin</Link></p>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Halaman mandiri progres/penerbitan cadangan — route lama
// /admin/sertifikat/terbitkan (10 Des 2026, opsi 1 Founder): mentor
// memantau progres sertifikat kursusnya lewat tautan ini (terbit
// otomatis di server; manual hanya cadangan), sementara
// /admin/sertifikat (daftar + tab) tetap khusus admin. Memakai komponen
// tab yang sama persis — tidak ada duplikasi logika fetch/penerbitan.
// ---------------------------------------------------------------------------
export function IssueCourseCertificatePage() {
  const { profile } = useAuth()
  const isMentor = profile?.role === 'mentor'
  return (
    <div className="page">
      {isMentor && <WorkspaceNav entries={MENTOR_NAV} />}
      <PageHeader
        icon="certificate"
        title="Sertifikat Kursus"
        subtitle="Sertifikat kursus terbit otomatis begitu siswa lengkap dan lulus. Halaman ini memantau progresnya; tombol manual hanya cadangan. Kamu tetap bisa mencabut sertifikat yang keliru lewat admin."
      />
      <IssueCourseCertificateTab />
      <p className="muted">
        <Link to={isMentor ? '/mentor' : '/admin'}>
          Kembali ke {isMentor ? 'Ruang Kerja Mentor' : 'Panel Admin'}
        </Link>
      </p>
    </div>
  )
}
