// SINEVERSE — Sertifikat course (Tahap 5).
// Rumah bersama untuk kelayakan + penerbitan sertifikat course (SVS-CRS).
// Kelayakan dihitung dari data mentah dengan formula 5 komponen yang sama
// dengan GradebookPage / lib/grading.ts — skor tidak pernah dikarang.
// Sertifikat kursus terbit OTOMATIS di server begitu semua komponen
// wajib lengkap dan nilai akhir mencapai ambang; tidak ada antrean
// menunggu mentor/SLA. RPC issue_course_certificate() tinggal jalur
// CADANGAN manual (admin/mentor): server tetap menggerbang kelengkapan
// + kelulusan sebelum menerbitkan. Mentor/admin tetap bisa mencabut.
import {
  avgOrNull,
  bestScoresByQuiz,
  buildGradeComponents,
  discussionParticipationScore,
  missingGradeComponents,
} from './grading'
import { supabase, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, appBaseUrl } from './supabase'
import type {
  Assignment,
  Certificate,
  CertificateAuditLog,
  Discussion,
  Enrollment,
  GradeComponents,
  Lesson,
  Module,
  Quiz,
  QuizAttempt,
  Submission,
  VerificationResult,
} from './types'

export const DEFAULT_CERT_WEIGHTS = { pretest: 5, posttest: 15, tugasMingguan: 30, tugasAkhir: 40, diskusi: 10 }
export const DEFAULT_CERT_PASSING = 70

export interface CertWeights {
  pretest: number
  posttest: number
  tugasMingguan: number
  tugasAkhir: number
  diskusi: number
}

export interface EligibilityRow {
  userId: string
  components: GradeComponents
  missing: string[]
}

/** Lima komponen nilai satu course untuk satu siswa, dari data mentah. */
export function computeGradeComponents(
  quizzes: Quiz[],
  assignments: Assignment[],
  attempts: QuizAttempt[],
  submissions: Submission[],
  userPosts: Discussion[],
  weights: CertWeights,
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

export function missingComponents(c: GradeComponents): string[] {
  return missingGradeComponents(c)
}

export interface EligibilityResult {
  rows: EligibilityRow[]
  weights: CertWeights
  passingGrade: number
  weightsNote: string
}

/** Kelayakan sertifikat course untuk semua siswa terdaftar di satu course
 *  yang belum punya sertifikat type 'course' di course itu. */
export async function fetchCourseEligibility(courseId: string): Promise<EligibilityResult> {
  let weights: CertWeights = DEFAULT_CERT_WEIGHTS
  let passingGrade = DEFAULT_CERT_PASSING
  let weightsNote = 'fallback (baris RPS SVS-SEM1 tidak ditemukan)'
  // B7 (K13): setiap query di bawah memeriksa error dan melempar — bila
  // satu query gagal (RLS/jaringan), halaman menampilkan error, bukan
  // kelayakan yang salah dari dataset kosong.
  const { data: rpsData, error: rpsErr } = await supabase
    .from('rps')
    .select('weights,passing_grade')
    .eq('code', 'SVS-SEM1')
    .maybeSingle()
  if (rpsErr) throw rpsErr
  const rpsRow = rpsData as unknown as {
    weights?: { pretest: number; posttest: number; tugas_mingguan: number; tugas_akhir: number; diskusi: number }
    passing_grade?: number
  } | null
  if (rpsRow?.weights) {
    // Fallback per kunci (bukan hanya per baris): bila satu kunci hilang
    // dari JSONB, bobot itu memakai default master prompt — tanpa ini
    // bobot undefined akan membuat nilai akhir NaN.
    weights = {
      pretest: rpsRow.weights.pretest ?? DEFAULT_CERT_WEIGHTS.pretest,
      posttest: rpsRow.weights.posttest ?? DEFAULT_CERT_WEIGHTS.posttest,
      tugasMingguan: rpsRow.weights.tugas_mingguan ?? DEFAULT_CERT_WEIGHTS.tugasMingguan,
      tugasAkhir: rpsRow.weights.tugas_akhir ?? DEFAULT_CERT_WEIGHTS.tugasAkhir,
      diskusi: rpsRow.weights.diskusi ?? DEFAULT_CERT_WEIGHTS.diskusi,
    }
    passingGrade = rpsRow.passing_grade ?? DEFAULT_CERT_PASSING
    weightsNote = `RPS SVS-SEM1 (Pretest ${weights.pretest}% · Posttest ${weights.posttest}% · Tugas mingguan ${weights.tugasMingguan}% · Tugas praktik akhir ${weights.tugasAkhir}% · Diskusi ${weights.diskusi}% · Lulus ${passingGrade})`
  }

  const { data: enrData, error: enrErr } = await supabase.from('enrollments').select('*').eq('course_id', courseId)
  if (enrErr) throw enrErr
  const enrRows = (enrData ?? []) as Enrollment[]
  // K12: hanya sertifikat yang masih VALID yang mengecualikan siswa dari
  // kelayakan — sertifikat yang dicabut boleh diterbitkan ulang.
  const { data: certData, error: certErr } = await supabase
    .from('certificates')
    .select('user_id')
    .eq('course_id', courseId)
    .eq('type', 'course')
    .eq('status', 'valid')
  if (certErr) throw certErr
  const certified = new Set(((certData ?? []) as { user_id: string }[]).map((c) => c.user_id))
  const pending = enrRows.filter((e) => !certified.has(e.user_id))
  if (pending.length === 0) return { rows: [], weights, passingGrade, weightsNote }

  const { data: mods, error: modsErr } = await supabase.from('modules').select('id').eq('course_id', courseId)
  if (modsErr) throw modsErr
  const modRows = (mods ?? []) as Module[]
  let lessonRows: Lesson[] = []
  if (modRows.length > 0) {
    const { data: lessons, error: lessonsErr } = await supabase
      .from('lessons')
      .select('id')
      .in('module_id', modRows.map((m) => m.id))
    if (lessonsErr) throw lessonsErr
    lessonRows = (lessons ?? []) as Lesson[]
  }
  const lessonIds = lessonRows.map((l) => l.id)
  const empty = '00000000-0000-0000-0000-000000000000'
  const [quizzes, assignments, discussions] = await Promise.all([
    (async () => {
      if (lessonIds.length === 0) return [] as Quiz[]
      const { data, error } = await supabase.from('quizzes').select('*').in('lesson_id', lessonIds)
      if (error) throw error
      return (data ?? []) as Quiz[]
    })(),
    (async () => {
      if (lessonIds.length === 0) return [] as Assignment[]
      const { data, error } = await supabase.from('assignments').select('*').in('lesson_id', lessonIds)
      if (error) throw error
      return (data ?? []) as Assignment[]
    })(),
    (async () => {
      const { data, error } = await supabase
        .from('discussions')
        .select('id,lesson_id,user_id,moderation_status')
        .in('lesson_id', lessonIds.length > 0 ? lessonIds : [empty])
      if (error) throw error
      return (data ?? []) as Discussion[]
    })(),
  ])
  const quizIds = quizzes.map((q) => q.id)
  const assignmentIds = assignments.map((a) => a.id)
  const [attempts, submissions] = await Promise.all([
    (async () => {
      const { data, error } = await supabase
        .from('quiz_attempts')
        .select('id,quiz_id,user_id,score')
        .in('quiz_id', quizIds.length > 0 ? quizIds : [empty])
      if (error) throw error
      return (data ?? []) as QuizAttempt[]
    })(),
    (async () => {
      const { data, error } = await supabase
        .from('submissions')
        .select('id,assignment_id,user_id,score')
        .in('assignment_id', assignmentIds.length > 0 ? assignmentIds : [empty])
      if (error) throw error
      return (data ?? []) as Submission[]
    })(),
  ])

  const rows: EligibilityRow[] = pending.map((enr) => {
    const components = computeGradeComponents(
      quizzes,
      assignments,
      attempts.filter((a) => a.user_id === enr.user_id),
      submissions.filter((s) => s.user_id === enr.user_id),
      discussions.filter((d) => d.user_id === enr.user_id),
      weights,
      passingGrade,
    )
    return { userId: enr.user_id, components, missing: missingComponents(components) }
  })
  // Lengkap di atas, lalu belum lengkap; final sementara hanya untuk
  // urutan di dalam kelompok yang sama.
  rows.sort((a, b) =>
    Number(b.components.complete) - Number(a.components.complete) ||
    b.components.final - a.components.final,
  )
  return { rows, weights, passingGrade, weightsNote }
}

/** Jalur CADANGAN manual sertifikat course via RPC. Penerbitan normal
 *  otomatis di server saat syarat lengkap; RPC ini menghitung ulang di
 *  server dan menolak bila komponen belum lengkap atau belum lulus.
 *  Bila sertifikat sudah ada, RPC mengembalikan serial yang sudah ada
 *  (alreadyIssued). */
export async function issueCourseCertificate(
  courseId: string,
  userId: string,
): Promise<{ serial: string; score: number; alreadyIssued: boolean }> {
  const { data, error } = await supabase.rpc('issue_course_certificate', {
    p_course_id: courseId,
    p_user_id: userId,
  })
  if (error) throw error
  const row = (Array.isArray(data) ? data[0] : data) as {
    serial: string
    score: number
    already_issued: boolean
  } | null
  if (!row) throw new Error('Sertifikat kursus belum terbit: server tidak mengembalikan data. Coba lagi.')
  return { serial: row.serial, score: row.score, alreadyIssued: row.already_issued }
}

// ---------------------------------------------------------------------------
// Sertifikat penyelesaian SMP (Fase 3 kurikulum SMP, migrasi 092).
// Sineas Cilik tidak memakai nilai persentase: kelayakan = semua tugas
// kursus terkumpul (termasuk film akhir + jurnal proses). Penerbitan
// memakai tabel/serial/audit sertifikat kursus yang sama lewat RPC
// issue_smp_completion_certificate(), yang memeriksa ulang syaratnya
// di server. Skor sertifikat SMP kosong (null) — bukan angka karangan.
// ---------------------------------------------------------------------------

export interface SmpCompletionRow {
  userId: string
  submittedCount: number
  totalAssignments: number
  finalSubmitted: boolean
  eligible: boolean
}

/** Kelayakan sertifikat penyelesaian SMP untuk siswa terdaftar yang
 *  belum punya sertifikat kursus valid di kursus ini. */
export async function fetchSmpCompletionEligibility(
  courseId: string,
): Promise<SmpCompletionRow[]> {
  const { data: enrData, error: enrErr } = await supabase
    .from('enrollments')
    .select('*')
    .eq('course_id', courseId)
  if (enrErr) throw enrErr
  const enrRows = (enrData ?? []) as Enrollment[]
  const { data: certData, error: certErr } = await supabase
    .from('certificates')
    .select('user_id')
    .eq('course_id', courseId)
    .eq('type', 'course')
    .eq('status', 'valid')
  if (certErr) throw certErr
  const certified = new Set(((certData ?? []) as { user_id: string }[]).map((c) => c.user_id))
  const pending = enrRows.filter((e) => !certified.has(e.user_id))
  if (pending.length === 0) return []

  const { data: mods, error: modsErr } = await supabase
    .from('modules')
    .select('id')
    .eq('course_id', courseId)
  if (modsErr) throw modsErr
  const modIds = ((mods ?? []) as Module[]).map((m) => m.id)
  let lessonIds: string[] = []
  if (modIds.length > 0) {
    const { data: lessons, error: lessonsErr } = await supabase
      .from('lessons')
      .select('id')
      .in('module_id', modIds)
    if (lessonsErr) throw lessonsErr
    lessonIds = ((lessons ?? []) as Lesson[]).map((l) => l.id)
  }
  let assignments: Assignment[] = []
  if (lessonIds.length > 0) {
    const { data, error } = await supabase
      .from('assignments')
      .select('*')
      .in('lesson_id', lessonIds)
    if (error) throw error
    assignments = (data ?? []) as Assignment[]
  }
  const assignmentIds = assignments.map((a) => a.id)
  const finalIds = new Set(
    assignments.filter((a) => a.kind === 'final_practice').map((a) => a.id),
  )
  let submissions: Submission[] = []
  if (assignmentIds.length > 0) {
    const { data, error } = await supabase
      .from('submissions')
      .select('id,assignment_id,user_id,score')
      .in('assignment_id', assignmentIds)
    if (error) throw error
    submissions = (data ?? []) as Submission[]
  }

  const rows = pending.map((enr) => {
    const mine = new Set(
      submissions.filter((s) => s.user_id === enr.user_id).map((s) => s.assignment_id),
    )
    const submittedCount = assignmentIds.filter((id) => mine.has(id)).length
    const finalSubmitted =
      finalIds.size > 0 && [...finalIds].every((id) => mine.has(id))
    return {
      userId: enr.user_id,
      submittedCount,
      totalAssignments: assignmentIds.length,
      finalSubmitted,
      eligible:
        assignmentIds.length > 0 && submittedCount >= assignmentIds.length && finalSubmitted,
    }
  })
  rows.sort((a, b) => b.submittedCount - a.submittedCount)
  return rows
}

/** Terbitkan sertifikat penyelesaian SMP via RPC (migrasi 092). RPC
 *  menolak bila kursus bukan jenjang SMP atau tugas belum lengkap. */
export async function issueSmpCompletionCertificate(
  courseId: string,
  userId: string,
): Promise<{ serial: string; alreadyIssued: boolean }> {
  const { data, error } = await supabase.rpc('issue_smp_completion_certificate', {
    p_course_id: courseId,
    p_user_id: userId,
  })
  if (error) throw error
  const row = (Array.isArray(data) ? data[0] : data) as {
    serial: string
    already_issued: boolean
  } | null
  if (!row) throw new Error('Sertifikat penyelesaian SMP belum terbit: server tidak mengembalikan data. Coba lagi.')
  return { serial: row.serial, alreadyIssued: row.already_issued }
}

/** Terbitkan sertifikat mentor berbasis KPI via RPC (migrasi 127).
 *  Hanya Founder; server menolak admin dan menolak bila KPI mentor
 *  (masa mengampu, siswa aktif, tugas dinilai, rating, pelanggaran)
 *  belum lolos. Bila sertifikat mentor valid sudah ada untuk
 *  (mentor, course), RPC mengembalikan serial yang sudah ada. */
export async function issueMentorCertificate(
  mentorId: string,
  courseId: string,
  note: string | null,
): Promise<{ serial: string; alreadyIssued: boolean }> {
  const { data, error } = await supabase.rpc('issue_mentor_certificate', {
    p_mentor_id: mentorId,
    p_course_id: courseId,
    p_note: note,
  })
  if (error) throw error
  const row = (Array.isArray(data) ? data[0] : data) as {
    serial: string
    already_issued: boolean
  } | null
  if (!row) throw new Error('Sertifikat mentor belum terbit: server tidak mengembalikan data. Coba lagi.')
  return { serial: row.serial, alreadyIssued: row.already_issued }
}

/** Sertifikat course yang sudah terbit untuk satu course (terbaru dulu). */
export async function fetchIssuedCourseCertificates(courseId: string): Promise<Certificate[]> {
  const { data, error } = await supabase
    .from('certificates')
    .select('*')
    .eq('course_id', courseId)
    .eq('type', 'course')
    .order('issued_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as Certificate[]
}

// ---------------------------------------------------------------------------
// Sistem Validasi Sertifikat (migrasi 024).
// ---------------------------------------------------------------------------

/** URL verifikasi publik dari hash token. Token mentah tidak pernah
 *  disimpan: yang dibawa URL adalah verification_token_hash itu sendiri
 *  (SHA-256 dari 32 byte acak, 256-bit, tidak bisa ditebak). */
export function verificationLinkForHash(hash: string): string {
  return `${appBaseUrl()}#/sertifikat/verifikasi?token=${hash}`
}

/** URL verifikasi untuk satu sertifikat: token URL bila hash ada,
 *  fallback ke URL serial hanya bila hash belum ada (baris pra-024 yang
 *  belum di-backfill — setelah migrasi 024 semua baris punya hash). */
export function verificationLinkForCert(cert: Certificate): string {
  if (cert.verification_token_hash) return verificationLinkForHash(cert.verification_token_hash)
  return `${appBaseUrl()}#/sertifikat/verifikasi?serial=${cert.serial}`
}

/** Terbitkan sertifikat karya pemenang kompetisi via RPC (migrasi 025).
 *  Hanya admin; server mewajibkan penerima benar-benar pemenang
 *  kompetisi itu.
 *  Bila sertifikat karya sudah ada untuk (kompetisi, pemenang), RPC
 *  mengembalikan serial yang sudah ada (alreadyIssued). */
export async function issueWorkCertificate(
  competitionId: string,
  winnerId: string,
  projectId: string | null,
): Promise<{ serial: string; alreadyIssued: boolean }> {
  const { data, error } = await supabase.rpc('issue_work_certificate', {
    p_competition_id: competitionId,
    p_winner_id: winnerId,
    p_project_id: projectId,
  })
  if (error) throw error
  const row = (Array.isArray(data) ? data[0] : data) as {
    serial: string
    already_issued: boolean
  } | null
  if (!row) throw new Error('Sertifikat karya belum terbit: server tidak mengembalikan data. Coba lagi.')
  return { serial: row.serial, alreadyIssued: row.already_issued }
}

/**
 * P20 (audit 23 Nov 2026): urai body respons Edge Function dengan aman.
 * Body non-JSON, body bukan JSON (mis. halaman error HTML), atau objek
 * yang bukan hasil verifikasi yang valid ({}, {error: ...}) mengembalikan
 * null — bukan objek kosong yang di-cast sebagai VerificationResult.
 * Status HTTP non-2xx tetap dilempar oleh pemanggil sebelum sampai sini.
 */
async function parseVerificationResponse(res: Response): Promise<VerificationResult | null> {
  const contentType = res.headers.get('content-type') ?? ''
  if (contentType && !contentType.includes('application/json')) return null
  let data: unknown
  try {
    data = await res.json()
  } catch {
    return null
  }
  const row = (Array.isArray(data) ? data[0] : data) as VerificationResult | null | undefined
  if (!row || typeof row !== 'object') return null
  if (typeof row.serial !== 'string' || row.serial === '') return null
  if (row.status !== 'valid' && row.status !== 'revoked' && row.status !== 'inactive') return null
  return row
}

/** Verifikasi publik via Edge Function verify-certificate (bukan RPC
 *  langsung): fungsi ini memanggil RPC verify_certificate_by_token di
 *  server dan menerapkan rate limiting — HTTP 429 berarti terlalu banyak
 *  percobaan. Mengembalikan null bila tidak ditemukan (NOT FOUND).
 *  URL fungsi diturunkan dari SUPABASE_URL yang sudah ada (tidak ada
 *  project ref kedua yang di-hardcode). */
export async function verifyByToken(token: string): Promise<VerificationResult | null> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/verify-certificate`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ mode: 'token', value: token.trim() }),
  })
  if (res.status === 429) {
    throw new Error('Terlalu banyak percobaan verifikasi, coba lagi sebentar lagi.')
  }
  if (!res.ok) throw new Error(`Verifikasi gagal (${res.status}).`)
  return parseVerificationResponse(res)
}

/** Verifikasi publik via Edge Function berdasarkan nomor serial
 *  (pencarian manual). Sama seperti verifyByToken: 429 = rate limit. */
export async function verifyBySerial(serial: string): Promise<VerificationResult | null> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/verify-certificate`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ mode: 'serial', value: serial.trim().toUpperCase() }),
  })
  if (res.status === 429) {
    throw new Error('Terlalu banyak percobaan verifikasi, coba lagi sebentar lagi.')
  }
  if (!res.ok) throw new Error(`Verifikasi gagal (${res.status}).`)
  return parseVerificationResponse(res)
}

/** Cabut sertifikat (admin). Mengembalikan status baru ('revoked'). */
export async function revokeCertificate(certId: string, reason: string | null): Promise<string> {
  const { data, error } = await supabase.rpc('revoke_certificate', {
    p_cert_id: certId,
    p_reason: reason,
  })
  if (error) throw error
  return (data as string) ?? 'revoked'
}

/** Aktifkan kembali sertifikat yang dicabut (admin). */
export async function reactivateCertificate(certId: string): Promise<string> {
  const { data, error } = await supabase.rpc('reactivate_certificate', {
    p_cert_id: certId,
  })
  if (error) throw error
  return (data as string) ?? 'valid'
}

/** Riwayat perubahan status satu sertifikat (admin; RLS admin-only). */
export async function fetchCertificateAuditLog(certId: string): Promise<CertificateAuditLog[]> {
  const { data, error } = await supabase
    .from('certificate_audit_logs')
    .select('*')
    .eq('certificate_id', certId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as CertificateAuditLog[]
}

/** Sertifikat kelulusan Sineas Muda (migrasi 123): pengajuan OTOMATIS
 *  ke Founder begitu siswa memegang sertifikat kursus valid untuk
 *  seluruh kursus SMA/SMK (jumlahnya dinamis dari data) — tanpa tombol
 *  ajukan manual. Founder mereview nilai lalu menandatangani digital;
 *  admin tidak bisa menerbitkan melewati Founder. Pengajuan punya
 *  deadline_at dari server. */
export interface GraduationStatus {
  completed: number
  required: number
  final_average: number | null
  request_status: 'pending' | 'approved' | 'rejected' | null
  requested_at: string | null
  reviewed_at: string | null
  rejection_reason: string | null
  academy_serial: string | null
  /** Batas review Founder dari server (null bila belum ada pengajuan). */
  deadline_at?: string | null
  estimate_days?: string
  /** Proyek Akhir kelulusan sudah selesai/dinilai (migrasi 211):
   *  syarat sertifikat kelulusan selain 10 sertifikat kursus valid. */
  final_project_done?: boolean
  final_project_status?: string | null
}

export async function getMyGraduationStatus(): Promise<GraduationStatus> {
  const { data, error } = await supabase.rpc('get_my_graduation_status')
  if (error) throw error
  return data as GraduationStatus
}

export interface GraduationRequest {
  id: string
  user_id: string
  status: 'pending' | 'approved' | 'rejected'
  transcript_snapshot: {
    rows?: { course: string; mentor: string; grade: number | null; status: string }[]
    required?: number
    completed?: number
    final_average?: number | null
    distinction?: boolean
  }
  final_average: number | null
  requested_at: string
  reviewed_by: string | null
  reviewed_at: string | null
  rejection_reason: string | null
  certificate_id: string | null
  /** Batas review Founder dari server. */
  deadline_at?: string | null
}

/** Antrean pengajuan kelulusan (Founder/admin; RLS membatasi). */
export async function fetchGraduationRequests(): Promise<GraduationRequest[]> {
  const { data, error } = await supabase
    .from('graduation_certificate_requests')
    .select('*')
    .order('requested_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as GraduationRequest[]
}

/** Founder menyetujui + tanda tangan digital, atau menolak beralasan. */
export async function founderReviewGraduation(
  requestId: string,
  action: 'approve' | 'reject',
  reason?: string | null,
): Promise<{ ok: boolean; status: string; serial?: string; already_issued?: boolean }> {
  const { data, error } = await supabase.rpc('founder_review_graduation', {
    p_request_id: requestId,
    p_action: action,
    p_reason: reason?.trim() || null,
  })
  if (error) throw error
  return data as { ok: boolean; status: string; serial?: string; already_issued?: boolean }
}

/** Coretan tanda tangan Founder tersimpan (migrasi 125). Hanya Founder. */
export async function getMyFounderSignature(): Promise<{ image_data: string | null; updated_at: string | null }> {
  const { data, error } = await supabase.rpc('get_my_founder_signature')
  if (error) throw error
  return data as { image_data: string | null; updated_at: string | null }
}

export async function saveFounderSignature(imageData: string): Promise<void> {
  const { error } = await supabase.rpc('save_founder_signature', { p_image_data: imageData })
  if (error) throw error
}

/** Coretan Founder untuk render sertifikat kelulusan (migrasi 132):
 *  snapshot per sertifikat, atau coretan Founder saat ini bila
 *  sertifikat terbit sebelum coretan disimpan. Publik hanya untuk
 *  sertifikat kelulusan valid, terikat nomor serial persis. */
export async function getGraduationCertificateSignature(serial: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('get_graduation_certificate_signature', { p_serial: serial })
  if (error) return null
  return (data as string | null) ?? null
}

/** Terbitkan sertifikat partisipasi event via RPC (migrasi 024).
 *  Server hanya menerbitkan untuk peserta yang ditandai hadir. */
/** Tandai/batalkan kehadiran peserta acara (admin/pembuat acara).
 *  Sertifikat acara hanya untuk peserta yang ditandai hadir. */
export async function markEventAttendance(
  eventId: string,
  userId: string,
  attended: boolean,
): Promise<void> {
  const { error } = await supabase.rpc('mark_event_attendance', {
    p_event_id: eventId,
    p_user_id: userId,
    p_attended: attended,
  })
  if (error) throw error
}

export async function issueEventCertificate(
  userId: string,
  eventId: string,
  note: string | null,
): Promise<{ serial: string; alreadyIssued: boolean }> {
  const { data, error } = await supabase.rpc('issue_event_certificate', {
    p_user_id: userId,
    p_event_id: eventId,
    p_note: note,
  })
  if (error) throw error
  const row = (Array.isArray(data) ? data[0] : data) as {
    serial: string
    already_issued: boolean
  } | null
  if (!row) throw new Error('Sertifikat acara belum terbit: server tidak mengembalikan data. Coba lagi.')
  return { serial: row.serial, alreadyIssued: row.already_issued }
}

// ---------------------------------------------------------------------------
// Progres sertifikat per kursus Sineas Muda: sertifikat terbit OTOMATIS
// begitu semua komponen wajib lengkap dan nilai akhir mencapai ambang.
// RPC antrean tetap ada sebagai daftar progres (komponen yang belum
// lengkap) — BUKAN status menunggu mentor dan tanpa SLA/deadline.
// ---------------------------------------------------------------------------

export interface MyCourseCertificateQueueItem {
  id: string
  course_id: string
  course_title: string
  final_grade: number | null
  /** Komponen wajib yang belum dinilai, bila server menyediakannya. */
  missing_components?: string[] | null
  /** Status progres dari server, bila disediakan. */
  status?: string | null
  // Kolom lama (pra-otomatis) — boleh absen, tidak ditampilkan sebagai SLA.
  ready_at?: string | null
  deadline_at?: string | null
  overdue?: boolean | null
}

export async function getMyCourseCertificateQueue(): Promise<MyCourseCertificateQueueItem[]> {
  const { data, error } = await supabase.rpc('get_my_course_certificate_queue')
  if (error) throw error
  return (data ?? []) as MyCourseCertificateQueueItem[]
}

export interface CourseCertificateQueueItem extends MyCourseCertificateQueueItem {
  user_id: string
  student_name: string
  mentor_name: string
  escalated_at?: string | null
}

/** Progres sertifikat kursus belum terbit: admin semua, mentor hanya
 *  kursusnya. Bukan antrean penerbitan manual. */
export async function fetchCourseCertificateQueue(): Promise<CourseCertificateQueueItem[]> {
  const { data, error } = await supabase.rpc('get_course_certificate_queue')
  if (error) throw error
  return (data ?? []) as CourseCertificateQueueItem[]
}
