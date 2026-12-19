// SINEVERSE — Ujian kompetensi: daftar ujian (003) + kerjakan ujian.
// Urutan alur: sertifikat kursus VALID dulu, baru ujian kompetensi
// kursus itu. Soal dibaca via get_exam_questions() (tanpa kunci jawaban
// dan tanpa penjelasan sebelum submit); penilaian + penerbitan
// sertifikat berjalan di server via submit_exam_attempt(), yang juga
// menggerbang sertifikat kursus. Lulus → sertifikat type 'exam'.
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import MigrationNotice from '../components/MigrationNotice'
import { useAuth } from '../context/AuthContext'
import { isMissingTableError } from '../lib/guarded'
import { fetchCompetencyExams, fetchCourses, fetchEnrollment, fetchEnrollments, fetchExamAttempts, fetchMyCertificates, notifyIfAllowed, supabase } from '../lib/supabase'
import type { CompetencyExam, ExamAttempt } from '../lib/types'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'
import { friendlyError } from '../lib/friendlyError'

interface ExamQuestion {
  id: string
  exam_id: string
  kind: string
  question: string
  options: string[] | null
  /** Tidak dikirim server sebelum submit; hanya ada bila respons
   *  pasca-submit menyertakannya. */
  explanation?: string | null
  order_index: number
  created_at: string
}

export function ExamsPage() {
  const { user, profile } = useAuth()
  const isAdmin = profile?.role === 'admin'
  const [exams, setExams] = useState<CompetencyExam[] | null>(null)
  const [attempts, setAttempts] = useState<ExamAttempt[]>([])
  // K5: ketersediaan per ujian — course tempat saya terdaftar dan course
  // yang saya ampu. null = gagal dimuat (ketersediaan tidak diketahui,
  // daftar tetap tampil tanpa catatan).
  const [myEnrolledCourseIds, setMyEnrolledCourseIds] = useState<Set<string> | null>(null)
  const [mentorCourseIds, setMentorCourseIds] = useState<Set<string> | null>(null)
  // Kursus yang sertifikat kursusnya sudah valid — gerbang ujian.
  const [certifiedCourseIds, setCertifiedCourseIds] = useState<Set<string> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const [list, atts] = await Promise.all([
          fetchCompetencyExams(),
          user ? fetchExamAttempts(user.id) : Promise.resolve([] as ExamAttempt[]),
        ])
        if (cancelled) return
        setExams(list)
        if (user) {
          setAttempts(atts)
          try {
            const [enrs, courses, myCerts] = await Promise.all([
              fetchEnrollments(user.id),
              fetchCourses(),
              fetchMyCertificates(user.id),
            ])
            if (cancelled) return
            setMyEnrolledCourseIds(new Set(enrs.map((e) => e.course_id)))
            setMentorCourseIds(
              new Set(courses.filter((c) => c.mentor_id === user.id).map((c) => c.id)),
            )
            setCertifiedCourseIds(
              new Set(
                myCerts
                  .filter((c) => c.type === 'course' && c.status === 'valid' && c.course_id)
                  .map((c) => c.course_id as string),
              ),
            )
          } catch {
            // Ketersediaan tidak diketahui — daftar tetap tampil.
          }
        }
      } catch (err) {
        if (!cancelled) setError(friendlyError(err, 'Gagal memuat ujian.'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [user])

  // Ketersediaan satu ujian untuk peran saya.
  // 'admin' = mode pantau; 'preview' = pratinjau mentor course;
  // 'open' = sertifikat kursus valid sudah dipegang; 'cert-locked' =
  // terdaftar tapi sertifikat kursus belum valid; 'locked' = belum
  // terdaftar; 'unlinked' = ujian belum terhubung ke kursus;
  // 'unknown' = ketersediaan gagal ditentukan.
  function examAccess(ex: CompetencyExam): 'admin' | 'preview' | 'open' | 'unlinked' | 'locked' | 'cert-locked' | 'unknown' {
    if (isAdmin) return 'admin'
    if (ex.course_id === null) return 'unlinked'
    if (mentorCourseIds?.has(ex.course_id)) return 'preview'
    if (myEnrolledCourseIds === null || certifiedCourseIds === null) return 'unknown'
    if (!myEnrolledCourseIds.has(ex.course_id)) return 'locked'
    return certifiedCourseIds.has(ex.course_id) ? 'open' : 'cert-locked'
  }

  const anyAvailable =
    exams !== null &&
    exams.some((ex) => {
      const a = examAccess(ex)
      return a === 'open' || a === 'preview'
    })

  if (loading) return <div className="page"><p className="muted">Memuat ujian…</p></div>
  if (error) return <div className="page"><p className="error-box">{error}</p></div>
  if (exams === null) return <div className="page"><h1>Ujian Kompetensi</h1><MigrationNotice migration="003" /></div>

  return (
    <div className="page">
      <PageHeader
        icon="exam"
        title="Ujian Kompetensi"
        subtitle="Ujian kompetensi dibuka setelah sertifikat kursusnya valid. Lulus ujian menerbitkan sertifikat ujian."
      />
      {exams.length === 0 ? (
        <EmptyState message="Belum ada ujian kompetensi. Ujian akan tampil di sini setelah admin membukanya." />
      ) : (
        <>
          {/* K5: empty-state sadar-peran — ujian ADA tapi tidak tersedia
              untuk peran ini mendapat pesan yang tepat, bukan "Belum ada". */}
          {isAdmin ? (
            <p className="notice-box">
              Kamu masuk sebagai admin (mode pantau). Admin tidak mengikuti ujian kompetensi —
              soal hanya bisa dibaca.
            </p>
          ) : (
            user &&
            !anyAvailable && (
              <p className="notice-box">
                Belum ada ujian yang bisa kamu ikuti. Ujian kompetensi hanya terbuka setelah
                sertifikat kursus terkait valid — selesaikan kursusnya sampai sertifikatnya
                terbit otomatis, lalu kembali ke sini.
              </p>
            )
          )}
          <ul className="course-list">
            {exams.map((ex) => {
              const mine = attempts.filter((a) => a.exam_id === ex.id)
              const passed = mine.some((a) => a.passed)
              const access = examAccess(ex)
              const accessNote =
                access === 'admin'
                  ? 'Mode pantau admin — soal hanya bisa dibaca.'
                  : access === 'preview'
                    ? 'Pratinjau mentor — soal hanya bisa dibaca.'
                    : access === 'open'
                      ? 'Sertifikat kursusmu valid — ujian bisa diikuti.'
                      : access === 'cert-locked'
                        ? 'Selesaikan kursus ini dulu: ujian dibuka setelah sertifikat kursusnya valid.'
                        : access === 'unlinked'
                          ? 'Belum terhubung ke kursus — belum bisa diikuti.'
                          : access === 'locked'
                            ? 'Perlu terdaftar dan menyelesaikan kursus terkait (sertifikat kursus valid) untuk mengikuti ujian ini.'
                            : ''
              return (
                <li key={ex.id} className="course-card">
                  <Link to={`/ujian/${ex.id}`}>
                    <h3>{ex.title}</h3>
                    <p>{ex.description ?? 'Ujian kompetensi.'}</p>
                    <p className="muted">
                      Nilai lulus: {ex.passing_score}
                      {ex.max_attempts !== null ? ` · Maks. percobaan: ${ex.max_attempts}` : ''}
                      {passed ? ' · Lulus' : mine.length > 0 ? ` · ${mine.length} percobaan` : ''}
                    </p>
                    {accessNote && <p className="muted">{accessNote}</p>}
                  </Link>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}

export function ExamPage() {
  const { id } = useParams<{ id: string }>()
  const { user, profile } = useAuth()
  // Admin tidak boleh ikut ujian; siswa hanya setelah sertifikat kursus
  // valid; mentor course sebagai pratinjau read-only.
  const isAdmin = profile?.role === 'admin'
  const [enrolled, setEnrolled] = useState<boolean | null>(null)
  const [hasCourseCert, setHasCourseCert] = useState<boolean | null>(null)
  const [isCourseMentor, setIsCourseMentor] = useState(false)
  const [exam, setExam] = useState<CompetencyExam | null>(null)
  const [questions, setQuestions] = useState<ExamQuestion[] | null>(null)
  const [missingQuestions, setMissingQuestions] = useState(false)
  // Pratinjau admin/mentor ditolak RPC get_exam_questions: tampilkan
  // pesan ramah di tempat soal, bukan mengosongkan seluruh halaman
  // ujian dengan error mentah (perbaikan server menyusul terpisah).
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [attempts, setAttempts] = useState<ExamAttempt[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ score: number | null; passed: boolean | null; serial: string | null; note: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!id || !user) return
    const examId = id
    const currentUser = user
    let cancelled = false
    async function load() {
      try {
        const list = await fetchCompetencyExams()
        if (cancelled) return
        if (list === null) {
          setExam(null)
          return
        }
        const found = list.find((e) => e.id === examId) ?? null
        setExam(found)
        const atts = await fetchExamAttempts(currentUser.id)
        if (!cancelled) setAttempts(atts.filter((a) => a.exam_id === examId))
        // Gerbang: enrollment + sertifikat kursus valid + mentor course.
        // Soal hanya diminta bila gerbang lolos (atau pratinjau
        // admin/mentor) — server menggerbang hal yang sama.
        let mentor = false
        let certOk = false
        if (found?.course_id) {
          try {
            const [enr, { data: cRow }, myCerts] = await Promise.all([
              fetchEnrollment(currentUser.id, found.course_id),
              supabase.from('courses').select('mentor_id').eq('id', found.course_id).maybeSingle(),
              fetchMyCertificates(currentUser.id),
            ])
            mentor = (cRow as { mentor_id?: string } | null)?.mentor_id === currentUser.id
            certOk = myCerts.some(
              (c) => c.type === 'course' && c.status === 'valid' && c.course_id === found.course_id,
            )
            if (!cancelled) {
              setEnrolled(enr !== null)
              setIsCourseMentor(mentor)
              setHasCourseCert(certOk)
            }
          } catch {
            if (!cancelled) {
              setEnrolled(false)
              setHasCourseCert(false)
            }
          }
        }
        if (found && (isAdmin || mentor || certOk)) {
          const { data, error: rpcErr } = await supabase.rpc('get_exam_questions', { p_exam_id: examId })
          if (rpcErr) {
            if (isMissingTableError(rpcErr) || String(rpcErr.code) === 'PGRST202') setMissingQuestions(true)
            else if ((isAdmin || mentor) && !cancelled) {
              setPreviewError(
                friendlyError(rpcErr, 'Pratinjau soal belum bisa dibuka.'),
              )
              setQuestions([])
            } else throw rpcErr
          } else if (!cancelled) {
            // Penjelasan tidak pernah ditampilkan sebelum submit, walau
            // respons lama masih menyertakannya.
            setQuestions(
              ((data ?? []) as ExamQuestion[]).map((q) => ({ ...q, explanation: null })),
            )
          }
        } else if (!cancelled) {
          setQuestions([])
        }
      } catch (err) {
        if (!cancelled) setError(friendlyError(err, 'Gagal memuat ujian.'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user])

  if (loading) return <div className="page"><p className="muted">Memuat ujian…</p></div>
  if (error) return <div className="page"><p className="error-box">{error}</p></div>
  if (!exam) return <div className="page"><h1>Ujian Kompetensi</h1><MigrationNotice migration="003" /></div>

  const blocked = exam.max_attempts !== null && attempts.length >= exam.max_attempts
  const passed = attempts.some((a) => a.passed)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const currentExam = exam
    if (!user || !questions || !currentExam) return
    // K5: admin tidak boleh ikut ujian (RPC 022 juga menolak — ini pesan jelasnya).
    if (isAdmin) {
      setResult({ score: null, passed: null, serial: null, note: 'Kamu masuk sebagai admin (mode pantau). Admin tidak mengikuti ujian kompetensi.' })
      return
    }
    if (isCourseMentor) {
      setResult({ score: null, passed: null, serial: null, note: 'Kamu mentor kursus ini (pratinjau). Pratinjau tidak tercatat sebagai percobaan.' })
      return
    }
    if (enrolled === false) {
      setResult({ score: null, passed: null, serial: null, note: 'Ujian ini hanya bisa diikuti setelah kamu terdaftar dan menyelesaikan kursusnya. Daftar dulu di halaman kursus.' })
      return
    }
    if (hasCourseCert !== true) {
      setResult({ score: null, passed: null, serial: null, note: 'Ujian kompetensi dibuka setelah sertifikat kursusnya valid. Selesaikan semua komponen wajib kursus ini sampai sertifikatnya terbit otomatis, lalu kembali ke sini.' })
      return
    }
    // Ujian tanpa course tidak bisa dikerjakan — tidak ada sertifikat
    // kursus yang bisa jadi gerbangnya, jadi submit diblokir.
    if (currentExam.course_id === null) {
      setResult({ score: null, passed: null, serial: null, note: 'Ujian ini belum terhubung ke kursus, jadi belum bisa dikerjakan. Admin perlu menghubungkannya ke kursus dulu.' })
      return
    }
    setSubmitting(true)
    setResult(null)
    try {
      const { data, error: rpcErr } = await supabase.rpc('submit_exam_attempt', {
        p_exam_id: currentExam.id,
        p_answers: answers,
      })
      if (rpcErr) {
        if (isMissingTableError(rpcErr) || String(rpcErr.code) === 'PGRST202') {
          const { error: insErr } = await supabase.from('exam_attempts').insert({
            exam_id: currentExam.id,
            user_id: user.id,
            score: null,
            answers,
            passed: null,
          })
          if (insErr) throw insErr
          setResult({
            score: null,
            passed: null,
            serial: null,
            note: 'Jawabanmu tersimpan, tetapi penilaian dan sertifikat belum bisa diterbitkan. Hubungi admin lewat Pusat Bantuan.',
          })
        } else throw rpcErr
      } else {
        const row = (Array.isArray(data) ? data[0] : data) as
          | { score: number | null; passed: boolean | null; certificate_serial: string | null; already_issued: boolean | null }
          | null
        setResult({
          score: row?.score ?? null,
          passed: row?.passed ?? null,
          serial: row?.certificate_serial ?? null,
          note:
            row?.passed === true
              ? row?.already_issued === true
                ? `Selamat, kamu lulus dengan nilai ${row.score}. Sertifikat ujianmu sudah pernah terbit: ${row.certificate_serial ?? '—'}.`
                : `Selamat, kamu lulus dengan nilai ${row.score}. Sertifikat ujian diterbitkan: ${row.certificate_serial ?? '—'}.`
              : `Nilai kamu: ${row?.score ?? '—'}. Nilai lulus: ${currentExam.passing_score}.`,
        })
        // Fase 2 (migrasi 076) — beri tahu peserta, hanya bila sertifikat
        // BARU terbit (passed + serial + belum pernah terbit). Submit ulang
        // ujian yang sudah lulus mengembalikan serial lama (already_issued)
        // dan TIDAK mengirim notifikasi kedua.
        if (row?.passed === true && row?.certificate_serial && row?.already_issued === false) {
          void notifyIfAllowed(
            user.id,
            'nilai',
            'certificate',
            `Sertifikat ujian terbit: "${currentExam.title}"`,
            `Selamat, kamu lulus dengan nilai ${row.score}. Sertifikat ujian diterbitkan: ${row.certificate_serial}.`,
            { certificate_serial: row.certificate_serial, certificate_type: 'exam', exam_id: currentExam.id },
          ).catch(() => undefined)
        }
        // Penjelasan hanya sesudah submit: ambil ulang soal; bila server
        // kini menyertakan penjelasan, tampilkan. Kegagalan diabaikan.
        try {
          const { data: qData } = await supabase.rpc('get_exam_questions', { p_exam_id: currentExam.id })
          const explanations = new Map(
            ((qData ?? []) as ExamQuestion[])
              .filter((q) => q.explanation)
              .map((q) => [q.id, q.explanation as string]),
          )
          if (explanations.size > 0) {
            setQuestions((prev) =>
              (prev ?? []).map((q) => ({ ...q, explanation: explanations.get(q.id) ?? null })),
            )
          }
        } catch {
          // Penjelasan opsional.
        }
      }
      const atts = await fetchExamAttempts(user.id)
      setAttempts(atts.filter((a) => a.exam_id === currentExam.id))
    } catch (err) {
      setResult({ score: null, passed: null, serial: null, note: friendlyError(err, 'Gagal mengirim jawaban.') })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="page">
      <Link to="/ujian" className="back-link">← Daftar Ujian</Link>
      <h1>{exam.title}</h1>
      <p className="muted">
        {exam.description ?? ''}
        {' '}Nilai lulus: {exam.passing_score}
        {exam.max_attempts !== null ? ` · Maks. percobaan: ${exam.max_attempts}` : ''}
        {exam.course_id === null ? ' · Ujian ini belum terhubung ke kursus — belum bisa diikuti.' : ''}
        {passed ? ' · Kamu sudah lulus ujian ini.' : ''}
      </p>
      {result && (
        <p className="notice-box">
          {result.note}{' '}
          {result.serial && <Link to="/sertifikat">Lihat Sertifikat Saya</Link>}
        </p>
      )}
      {exam.course_id === null && !isAdmin && !isCourseMentor && (
        <p className="error-box">
          Ujian ini belum terhubung ke kursus, jadi belum bisa dikerjakan. Admin perlu
          menghubungkannya ke kursus dulu.
        </p>
      )}
      {exam.course_id !== null && !isAdmin && !isCourseMentor && enrolled !== false && hasCourseCert === false && (
        <p className="notice-box">
          <strong>Selesaikan kursusnya dulu.</strong> Ujian kompetensi ini hanya terbuka
          setelah sertifikat kursusnya valid. Sertifikat kursus terbit otomatis begitu semua
          komponen wajib lengkap dan nilai akhirmu mencapai ambang lulus — cek progresmu di{' '}
          <Link to="/nilai">Gradebook</Link> dan <Link to="/sertifikat">Sertifikat Saya</Link>,
          lalu kembali ke sini.
        </p>
      )}
      {/* B24: kerjakan ulang bila percobaan masih tersisa dan belum lulus —
          tanpa ini input terkunci setelah submit pertama. */}
      {result && !blocked && !passed && enrolled !== false && hasCourseCert === true && !isAdmin && !isCourseMentor && (
        <p>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => {
              setResult(null)
              setAnswers({})
            }}
          >
            Kerjakan ulang
          </button>
        </p>
      )}
      {blocked && <p className="error-box">Batas percobaan ujian ini sudah tercapai ({exam.max_attempts} kali).</p>}
      {/* "Belum ada soal" hanya untuk yang boleh melihat soal (admin /
          mentor course / siswa bersertifikat kursus valid). Yang belum
          lolos gerbang melihat pesan gerbangnya. */}
      {missingQuestions ? (
        <MigrationNotice migration="009" />
      ) : previewError ? (
        <p className="notice-box">{previewError}</p>
      ) : (questions ?? []).length === 0 && (isAdmin || isCourseMentor || hasCourseCert === true) ? (
        <p className="empty">Belum ada soal untuk ujian ini. Mentor menambahkan soal lewat Penyusun Kursus.</p>
      ) : isAdmin || isCourseMentor ? (
        <>
          <p className="muted">
            {isAdmin
              ? 'Kamu masuk sebagai admin (mode pantau): soal hanya bisa dibaca, tidak bisa dijawab.'
              : 'Kamu mentor kursus ini (pratinjau): soal hanya bisa dibaca — pratinjau tidak tercatat sebagai percobaan.'}
          </p>
          <ol>
            {(questions ?? []).map((q) => (
              <li key={q.id}>
                <strong>{q.question}</strong>
                {q.kind !== 'short' && Array.isArray(q.options) && q.options.length > 0 && (
                  <ul>
                    {q.options.map((opt) => (
                      <li key={String(opt)}>{String(opt)}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </>
      ) : enrolled === false ? (
        <p className="notice-box">
          Ujian ini hanya bisa diikuti setelah kamu terdaftar dan menyelesaikan kursusnya
          (sertifikat kursus valid). Daftar dulu di halaman kursus, lalu kembali ke sini.
        </p>
      ) : hasCourseCert !== true ? (
        <p className="notice-box">
          Soal ujian belum dibuka untukmu. Selesaikan kursus ini sampai sertifikat kursusnya
          valid, lalu ujian kompetensi ini bisa diikuti.
        </p>
      ) : (
        <form className="form" onSubmit={handleSubmit}>
          {(questions ?? []).map((q, i) => (
            <fieldset key={q.id} style={{ border: '1px solid var(--light-grey)', borderRadius: 8, padding: '0.75rem' }}>
              <legend><strong>{i + 1}. {q.question}</strong></legend>
              {q.kind === 'short' ? (
                <input
                  value={answers[q.id] ?? ''}
                  onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                  placeholder="Tulis jawaban singkat…"
                  disabled={blocked || result !== null}
                  required
                />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {(Array.isArray(q.options) ? q.options : q.kind === 'true_false' ? ['Benar', 'Salah'] : []).map((opt) => (
                    <label key={String(opt)} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontWeight: 400 }}>
                      <input
                        type="radio"
                        name={q.id}
                        value={String(opt)}
                        checked={answers[q.id] === String(opt)}
                        onChange={() => setAnswers((a) => ({ ...a, [q.id]: String(opt) }))}
                        disabled={blocked || result !== null}
                        required
                      />
                      {String(opt)}
                    </label>
                  ))}
                </div>
              )}
              {result && q.explanation ? <p className="muted">Penjelasan: {q.explanation}</p> : null}
            </fieldset>
          ))}
          <button type="submit" className="btn btn-primary" disabled={submitting || blocked || result !== null || exam.course_id === null}>
            {submitting ? 'Mengirim…' : 'Kirim Jawaban Ujian'}
          </button>
        </form>
      )}
      <section className="section">
        <h2>Riwayat Percobaan</h2>
        {attempts.length === 0 ? (
          <p className="empty">Belum ada percobaan.</p>
        ) : (
          <ul>
            {attempts.map((a) => (
              <li key={a.id}>
                {new Date(a.attempted_at).toLocaleString('id-ID')} — Nilai:{' '}
                {a.score === null ? 'belum dinilai' : a.score} ·{' '}
                {a.passed === true ? 'Lulus' : a.passed === false ? 'Belum lulus' : 'Menunggu penilaian'}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
