// SINEVERSE — Fase 2 Sineas Cilik: keamanan anak + persetujuan orang tua
// (migrasi 091). Klien untuk parent_consents, guardian_teachers,
// komunitas pelajar SMP tertutup, antrean pra-moderasi, dan izin tampil
// karya. Penegakan ada di server (RLS + RPC security definer); file
// ini hanya memanggilnya.
//
// Penurunan aman: sebelum migrasi 091 diterapkan, tabel/RPC belum ada
// — fungsi baca mengembalikan keadaan 'belum_aktif' dan alur SMA/SMK
// tidak berubah sama sekali. Siswa SMP sebelum 091 aktif tetap bisa
// masuk (gerbang UI hanya aktif bila status persetujuan terbaca).
import { isMissingColumnError, isMissingTableError } from './guarded'
import { fetchProfileNames, supabase } from './supabase'
import type { Profile } from './types'

export const CHILD_POLICY_VERSION = '2026-12-12'

export type ConsentScope = 'akun' | 'tampil_publik'
export type ConsentStatus =
  | 'menunggu'
  | 'disetujui'
  | 'ditolak'
  | 'dicabut'
  | 'kedaluwarsa'

export interface ParentConsent {
  id: string
  student_id: string
  film_id: string | null
  scope: ConsentScope
  guardian_name: string
  guardian_relation: string
  guardian_email: string
  guardian_phone: string | null
  policy_version: string
  status: ConsentStatus
  all_children_consented: boolean
  email_status: 'belum_dikirim' | 'terkirim' | 'gagal'
  email_sent_at: string | null
  email_error: string | null
  requested_at: string
  decided_at: string | null
  revoked_at: string | null
  student_name?: string
  school_name?: string | null
}

export interface GuardianTeacher {
  id: string
  profile_id: string
  school_id: string
  status: 'menunggu' | 'disetujui' | 'ditolak' | 'dicabut'
  note: string | null
  verified_at: string | null
  created_at: string
  school_name?: string
  profile_name?: string
}

export interface GuardianStudent {
  student_id: string
  student_name: string | null
  kelas: string | null
  consent_status: string
}

export interface PendingModerationItem {
  targetType: 'community_post' | 'community_reply' | 'discussion' | 'project_chat'
  id: string
  body: string
  authorId: string
  authorName: string
  createdAt: string
  context: string
}

export interface SmpReport {
  id: string
  target_type: string
  target_id: string | null
  reporter_id: string
  reporter_name: string
  reason: string | null
  status: string
  created_at: string
}

export function isSmpStudent(profile: Profile | null | undefined): boolean {
  return profile?.role === 'siswa' && profile.jenjang === 'smp'
}

export function consentStatusLabel(status: string | null | undefined): string {
  switch (status) {
    case 'menunggu':
      return 'Menunggu persetujuan orang tua/wali'
    case 'disetujui':
      return 'Disetujui orang tua/wali'
    case 'ditolak':
      return 'Ditolak orang tua/wali'
    case 'dicabut':
      return 'Persetujuan ditarik'
    case 'kedaluwarsa':
      return 'Tautan kedaluwarsa'
    case 'belum_diminta':
      return 'Belum diminta'
    case 'belum_aktif':
      return 'Sistem persetujuan sedang disiapkan'
    default:
      return status || '—'
  }
}

function isMissingRpcError(err: unknown): boolean {
  if (isMissingTableError(err) || isMissingColumnError(err)) return true
  if (!err || typeof err !== 'object') return false
  const e = err as { code?: string; message?: string }
  if (e.code === 'PGRST202') return true
  const text = String(e.message ?? '').toLowerCase()
  return text.includes('could not find the function')
}

export type AccountConsentState =
  | { state: 'bukan_smp' }
  | { state: 'belum_aktif' }
  | { state: 'belum_diminta' }
  | { state: ConsentStatus; consent: ParentConsent }

/** Status persetujuan akun siswa SMP yang sedang masuk. */
export async function fetchMyAccountConsent(
  profile: Profile | null | undefined,
): Promise<AccountConsentState> {
  if (!isSmpStudent(profile) || !profile) return { state: 'bukan_smp' }
  const { data, error } = await supabase
    .from('parent_consents')
    .select('*')
    .eq('student_id', profile.id)
    .eq('scope', 'akun')
    .order('requested_at', { ascending: false })
    .limit(1)
  if (error) {
    if (isMissingRpcError(error)) return { state: 'belum_aktif' }
    throw error
  }
  const row = (data ?? [])[0] as ParentConsent | undefined
  if (!row) return { state: 'belum_diminta' }
  return { state: row.status, consent: row }
}

export interface GuardianInput {
  name: string
  relation: string
  email: string
  phone: string
}

/** Minta persetujuan (akun / tampil publik) lalu picu email tautan.
 *  Token dibuat Edge Function dan hanya dikirim ke email orang tua —
 *  tidak pernah sampai ke client ini. */
export async function requestParentConsent(input: {
  studentId: string
  scope: ConsentScope
  guardian: GuardianInput
  filmId?: string | null
  allChildrenConsented?: boolean
  /** Email akun siswa: email wali tidak boleh sama (anak tidak
   *  menyetujui dirinya). Server menegakkan hal yang sama. */
  studentEmail?: string | null
}): Promise<{ consentId: string; emailOk: boolean; emailError: string | null }> {
  if (
    input.studentEmail &&
    input.guardian.email.trim().toLowerCase() ===
      input.studentEmail.trim().toLowerCase()
  ) {
    throw new Error(
      'Email orang tua/wali harus berbeda dari email akun siswa.',
    )
  }
  const { data, error } = await supabase.rpc('request_parent_consent', {
    p_student_id: input.studentId,
    p_scope: input.scope,
    p_guardian_name: input.guardian.name.trim(),
    p_guardian_relation: input.guardian.relation.trim(),
    p_guardian_email: input.guardian.email.trim(),
    p_guardian_phone: input.guardian.phone.trim() || null,
    p_film_id: input.filmId ?? null,
    p_all_children_consented: input.allChildrenConsented ?? false,
    p_policy_version: CHILD_POLICY_VERSION,
  })
  if (error) throw error
  const consentId = data as string
  const email = await sendConsentEmail(consentId)
  return { consentId, emailOk: email.ok, emailError: email.error }
}

/** Kirim / kirim ulang email tautan persetujuan lewat Edge Function.
 *  Kegagalan (fungsi belum terdeploy, SMTP belum dikonfigurasi)
 *  dilaporkan jujur, tidak ditelan. */
export async function sendConsentEmail(
  consentId: string,
): Promise<{ ok: boolean; error: string | null }> {
  try {
    const { data, error } = await supabase.functions.invoke(
      'send-parent-consent-email',
      { body: { consent_id: consentId } },
    )
    if (error) {
      return {
        ok: false,
        error:
          'Email persetujuan belum terkirim (layanan email belum aktif). Admin bisa mengirim ulang dari panel Keamanan SMP.',
      }
    }
    const parsed = data as { ok?: boolean; error?: string } | null
    if (parsed?.ok) return { ok: true, error: null }
    if (parsed?.error === 'smtp_not_configured') {
      return {
        ok: false,
        error:
          'Email persetujuan belum terkirim (layanan email belum aktif). Admin bisa mengirim ulang email dari panel Keamanan SMP; token tidak pernah diserahkan ke admin.',
      }
    }
    return { ok: false, error: 'Email persetujuan belum terkirim. Coba kirim ulang nanti.' }
  } catch {
    return {
      ok: false,
      error:
        'Email persetujuan belum terkirim (layanan email belum aktif). Admin bisa mengirim ulang dari panel Keamanan SMP.',
    }
  }
}

export interface ConsentByToken {
  consent_id: string
  scope: ConsentScope
  status: ConsentStatus
  guardian_name: string
  student_name: string | null
  school_name: string | null
  film_title: string | null
  policy_version: string
  token_expires_at: string | null
  manage_expires_at: string | null
  decided_at: string | null
}

export async function fetchConsentByToken(
  token: string,
): Promise<ConsentByToken | null> {
  const { data, error } = await supabase.rpc('get_parent_consent_by_token', {
    p_token: token,
  })
  if (error) {
    if (isMissingRpcError(error)) return null
    throw error
  }
  const rows = (data ?? []) as ConsentByToken[]
  return rows[0] ?? null
}

export async function decideParentConsent(
  token: string,
  decision: 'disetujui' | 'ditolak',
): Promise<string> {
  const { data, error } = await supabase.rpc('decide_parent_consent', {
    p_token: token,
    p_decision: decision,
  })
  if (error) throw error
  return data as string
}

export async function revokeParentConsentByToken(token: string): Promise<string> {
  const { data, error } = await supabase.rpc('revoke_parent_consent_by_token', {
    p_token: token,
  })
  if (error) throw error
  return data as string
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export async function fetchAllConsents(): Promise<ParentConsent[] | null> {
  const { data, error } = await supabase
    .from('parent_consents')
    .select('*')
    .order('requested_at', { ascending: false })
    .limit(200)
  if (error) {
    if (isMissingRpcError(error)) return null
    throw error
  }
  const rows = (data ?? []) as ParentConsent[]
  const names = await fetchProfileNames(rows.map((r) => r.student_id).filter((id): id is string => Boolean(id))).catch(
    () => new Map<string, string>(),
  )
  return rows.map((r) => ({ ...r, student_name: r.student_id ? names.get(r.student_id) ?? r.student_id : '(profil sudah dihapus)' }))
}

export async function adminRevokeConsent(consentId: string): Promise<void> {
  const { error } = await supabase.rpc('admin_revoke_parent_consent', {
    p_consent_id: consentId,
  })
  if (error) throw error
}

export async function fetchGuardianTeachers(): Promise<GuardianTeacher[] | null> {
  const { data, error } = await supabase
    .from('guardian_teachers')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) {
    if (isMissingRpcError(error)) return null
    throw error
  }
  const rows = (data ?? []) as GuardianTeacher[]
  const [names, schoolsRes] = await Promise.all([
    fetchProfileNames(rows.map((r) => r.profile_id)).catch(() => new Map<string, string>()),
    rows.length > 0
      ? supabase.from('schools').select('id,name').in('id', rows.map((r) => r.school_id))
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
  ])
  const schoolNames = new Map(
    ((schoolsRes.data ?? []) as { id: string; name: string }[]).map((s) => [s.id, s.name]),
  )
  return rows.map((r) => ({
    ...r,
    profile_name: names.get(r.profile_id) ?? r.profile_id,
    school_name: schoolNames.get(r.school_id) ?? r.school_id,
  }))
}

export async function decideGuardianTeacher(
  id: string,
  status: 'disetujui' | 'ditolak' | 'dicabut',
  adminId: string,
): Promise<void> {
  const { error } = await supabase
    .from('guardian_teachers')
    .update({
      status,
      verified_by: status === 'disetujui' ? adminId : null,
      verified_at: status === 'disetujui' ? new Date().toISOString() : null,
    })
    .eq('id', id)
  if (error) throw error
}

// ---------------------------------------------------------------------------
// Mentor moderator
// ---------------------------------------------------------------------------

export async function fetchMyGuardianAssignments(
  userId: string,
): Promise<GuardianTeacher[] | null> {
  const { data, error } = await supabase
    .from('guardian_teachers')
    .select('*')
    .eq('profile_id', userId)
    .order('created_at', { ascending: false })
  if (error) {
    if (isMissingRpcError(error)) return null
    throw error
  }
  const rows = (data ?? []) as GuardianTeacher[]
  if (rows.length === 0) return rows
  const { data: schools } = await supabase
    .from('schools')
    .select('id,name')
    .in('id', rows.map((r) => r.school_id))
  const schoolNames = new Map(
    ((schools ?? []) as { id: string; name: string }[]).map((s) => [s.id, s.name]),
  )
  return rows.map((r) => ({ ...r, school_name: schoolNames.get(r.school_id) ?? r.school_id }))
}

export async function requestGuardianAssignment(
  userId: string,
  schoolId: string,
  note: string,
): Promise<void> {
  const { error } = await supabase.from('guardian_teachers').insert({
    profile_id: userId,
    school_id: schoolId,
    status: 'menunggu',
    note: note.trim() || null,
    requested_by: userId,
  })
  if (error) throw error
}

export async function fetchGuardianStudents(
  schoolId: string,
): Promise<GuardianStudent[]> {
  const { data, error } = await supabase.rpc('fetch_guardian_students', {
    p_school_id: schoolId,
  })
  if (error) throw error
  return (data ?? []) as GuardianStudent[]
}

export async function ensureSmpSchoolCommunity(schoolId: string): Promise<string> {
  const { data, error } = await supabase.rpc('ensure_smp_school_community', {
    p_school_id: schoolId,
  })
  if (error) throw error
  return data as string
}

// ---------------------------------------------------------------------------
// Antrean pra-moderasi + laporan (mentor moderator / admin; RLS menyaring)
// ---------------------------------------------------------------------------

export async function fetchPendingModeration(): Promise<PendingModerationItem[] | null> {
  const [postsRes, repliesRes, discussionsRes, projectChatRes] = await Promise.all([
    supabase
      .from('community_posts')
      .select('id,body,user_id,community_id,created_at')
      .eq('moderation_status', 'menunggu')
      .order('created_at', { ascending: true })
      .limit(100),
    supabase
      .from('community_post_replies')
      .select('id,body,user_id,post_id,created_at')
      .eq('moderation_status', 'menunggu')
      .order('created_at', { ascending: true })
      .limit(100),
    supabase
      .from('discussions')
      .select('id,body,user_id,lesson_id,created_at')
      .eq('moderation_status', 'menunggu')
      .order('created_at', { ascending: true })
      .limit(100),
    supabase
      .from('project_chat_messages')
      .select('id,body,sender_id,project_id,created_at')
      .eq('moderation_status', 'menunggu')
      .order('created_at', { ascending: true })
      .limit(100),
  ])
  const firstError =
    postsRes.error ?? repliesRes.error ?? discussionsRes.error ?? projectChatRes.error
  if (firstError && isMissingRpcError(firstError)) return null
  if (firstError) throw firstError

  type Row = { id: string; body: string; user_id: string; created_at: string }
  const posts = (postsRes.data ?? []) as (Row & { community_id: string })[]
  const replies = (repliesRes.data ?? []) as (Row & { post_id: string })[]
  const discussions = (discussionsRes.data ?? []) as (Row & { lesson_id: string })[]
  const projectChats = ((projectChatRes.data ?? []) as {
    id: string
    body: string
    sender_id: string
    project_id: string
    created_at: string
  }[]).map((r) => ({ ...r, user_id: r.sender_id }))
  const names = await fetchProfileNames([
    ...posts.map((r) => r.user_id),
    ...replies.map((r) => r.user_id),
    ...discussions.map((r) => r.user_id),
    ...projectChats.map((r) => r.user_id),
  ]).catch(() => new Map<string, string>())

  const items: PendingModerationItem[] = [
    ...posts.map((r) => ({
      targetType: 'community_post' as const,
      id: r.id,
      body: r.body,
      authorId: r.user_id,
      authorName: names.get(r.user_id) ?? 'Siswa',
      createdAt: r.created_at,
      context: 'Postingan komunitas pelajar SMP',
    })),
    ...replies.map((r) => ({
      targetType: 'community_reply' as const,
      id: r.id,
      body: r.body,
      authorId: r.user_id,
      authorName: names.get(r.user_id) ?? 'Siswa',
      createdAt: r.created_at,
      context: 'Balasan komunitas pelajar SMP',
    })),
    ...projectChats.map((r) => ({
      targetType: 'project_chat' as const,
      id: r.id,
      body: r.body,
      authorId: r.user_id,
      authorName: names.get(r.user_id) ?? 'Siswa',
      createdAt: r.created_at,
      context: 'Diskusi proyek film SMP',
    })),
    ...discussions.map((r) => ({
      targetType: 'discussion' as const,
      id: r.id,
      body: r.body,
      authorId: r.user_id,
      authorName: names.get(r.user_id) ?? 'Siswa',
      createdAt: r.created_at,
      context: 'Diskusi pelajaran',
    })),
  ]
  items.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  return items
}

export async function moderateSmpContent(
  targetType: string,
  targetId: string,
  action: 'setujui' | 'tolak' | 'sembunyikan' | 'tampilkan' | 'hapus',
  reason?: string,
): Promise<void> {
  const { error } = await supabase.rpc('moderate_smp_content', {
    p_target_type: targetType,
    p_target_id: targetId,
    p_action: action,
    p_reason: reason?.trim() || null,
  })
  if (error) throw error
}

export async function fetchOpenReports(): Promise<SmpReport[] | null> {
  const { data, error } = await supabase
    .from('moderation_reports')
    .select('*')
    .eq('status', 'open')
    .order('created_at', { ascending: false })
    .limit(100)
  if (error) {
    if (isMissingRpcError(error)) return null
    throw error
  }
  const rows = (data ?? []) as Omit<SmpReport, 'reporter_name'>[]
  const names = await fetchProfileNames(rows.map((r) => r.reporter_id)).catch(
    () => new Map<string, string>(),
  )
  return rows.map((r) => ({ ...r, reporter_name: names.get(r.reporter_id) ?? 'Pengguna' }))
}

export async function resolveReport(
  reportId: string,
  status: 'resolved' | 'dismissed',
  userId: string,
): Promise<void> {
  const { error } = await supabase
    .from('moderation_reports')
    .update({ status, resolved_by: userId, resolved_at: new Date().toISOString() })
    .eq('id', reportId)
  if (error) throw error
}

// ---------------------------------------------------------------------------
// Izin tampil karya
// ---------------------------------------------------------------------------

export async function fetchFilmConsent(
  filmId: string,
): Promise<ParentConsent | null | 'belum_aktif'> {
  const { data, error } = await supabase
    .from('parent_consents')
    .select('*')
    .eq('film_id', filmId)
    .eq('scope', 'tampil_publik')
    .order('requested_at', { ascending: false })
    .limit(1)
  if (error) {
    if (isMissingRpcError(error)) return 'belum_aktif'
    throw error
  }
  return ((data ?? [])[0] as ParentConsent | undefined) ?? null
}

// ---------------------------------------------------------------------------
// Kontrol orang tua (migrasi 103): ringkasan aktivitas + permintaan data
// ---------------------------------------------------------------------------

export interface ParentActivity {
  student_name: string | null
  consent_status: string
  lessons_completed: number
  community_posts_approved: number
  community_posts_pending: number
  projects_joined: number
  films_total: number
  films_public: number
  last_activity_at: string | null
}

export async function fetchParentActivityByToken(
  token: string,
): Promise<ParentActivity | null> {
  const { data, error } = await supabase.rpc('get_parent_activity_by_token', {
    p_token: token,
  })
  if (error) {
    if (isMissingRpcError(error)) return null
    throw error
  }
  const rows = (data ?? []) as ParentActivity[]
  return rows[0] ?? null
}

export async function requestParentDataAction(
  token: string,
  requestType: 'hapus_akun_data' | 'akses_data' | 'koreksi_data',
): Promise<string> {
  const { data, error } = await supabase.rpc('request_parent_data_action', {
    p_token: token,
    p_request_type: requestType,
    p_note: null,
  })
  if (error) throw error
  return data as string
}

export interface DataDeletionChecklist {
  profil_dihapus: boolean
  akun_auth_dihapus: boolean
  storage_dibersihkan: boolean
  sertifikat_ditangani: boolean
}

export interface ParentDataRequest {
  id: string
  student_id: string | null
  student_name?: string
  request_type: string
  note: string | null
  status: string
  execution_checklist?: Partial<DataDeletionChecklist> | null
  execution_note?: string | null
  founder_approved_at?: string | null
  created_at: string
}

export async function fetchParentDataRequests(): Promise<ParentDataRequest[] | null> {
  const { data, error } = await supabase
    .from('parent_data_requests')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100)
  if (error) {
    if (isMissingRpcError(error)) return null
    throw error
  }
  const rows = (data ?? []) as ParentDataRequest[]
  const names = await fetchProfileNames(
    rows.map((r) => r.student_id).filter((id): id is string => Boolean(id)),
  ).catch(() => new Map<string, string>())
  return rows.map((r) => ({
    ...r,
    student_name: r.student_id
      ? names.get(r.student_id) ?? r.student_id
      : '(profil sudah dihapus)',
  }))
}

export async function updateParentDataRequest(
  id: string,
  status: 'diproses' | 'selesai' | 'ditolak',
  adminId: string,
): Promise<void> {
  const { error } = await supabase
    .from('parent_data_requests')
    .update({ status, handled_by: adminId, handled_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

/**
 * Ajukan penyelesaian hapus akun/data ke Founder/DPO (migrasi 128):
 * admin mengisi checklist eksekusi; status selesai hanya dipasang
 * Founder lewat founder_decide_data_deletion setelah bukti lengkap.
 */
export async function submitDataDeletionForFounder(
  id: string,
  adminId: string,
  checklist: DataDeletionChecklist,
  note: string,
): Promise<void> {
  const { error } = await supabase
    .from('parent_data_requests')
    .update({
      status: 'menunggu_persetujuan_founder',
      execution_checklist: checklist,
      execution_note: note.trim() || null,
      handled_by: adminId,
      handled_at: new Date().toISOString(),
    })
    .eq('id', id)
  if (error) throw error
}

// Laporan bulanan orang tua (migrasi 104): agregat per bulan lewat
// tautan kelola yang sama; offset 0 = bulan berjalan, 1 = bulan lalu.
export interface ParentMonthlyReport {
  student_name: string | null
  period_start: string
  period_end: string
  lessons_completed: number
  community_posts_approved: number
  community_posts_pending: number
  community_posts_rejected: number
  projects_joined: number
  films_created: number
  films_public: number
  reports_filed: number
}

export async function fetchParentMonthlyReportByToken(
  token: string,
  monthOffset: number,
): Promise<ParentMonthlyReport | null> {
  const { data, error } = await supabase.rpc('get_parent_monthly_report_by_token', {
    p_token: token,
    p_month_offset: monthOffset,
  })
  if (error) {
    if (isMissingRpcError(error)) return null
    throw error
  }
  const rows = (data ?? []) as ParentMonthlyReport[]
  return rows[0] ?? null
}
