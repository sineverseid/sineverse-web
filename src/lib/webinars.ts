// Webinar umum berbayar (migrasi 133). Publik tanpa akun; data peserta
// hanya lewat RPC admin, laporan Founder agregat saja.
import { supabase } from './supabase'
import { friendlyError } from './friendlyError'

export type WebinarStatus = 'draft' | 'published' | 'closed' | 'cancelled'
export type WebinarPaymentStatus = 'menunggu' | 'terkonfirmasi' | 'ditolak'

export interface PublicWebinar {
  id: string
  title: string
  speaker: string
  description: string
  starts_at: string
  ends_at: string | null
  price_idr: number
  quota: number | null
  poster_url: string | null
  status: WebinarStatus
  seats_left: number | null
}

export interface AdminWebinar extends Omit<PublicWebinar, 'seats_left'> {
  join_url: string | null
  registrants: number
  waiting: number
  confirmed: number
  attended_count: number
  revenue_idr: number
  created_at: string
  updated_at: string
}

export interface WebinarRegistration {
  id: string
  webinar_id: string
  name: string
  email: string
  whatsapp: string
  amount_idr: number
  payment_status: WebinarPaymentStatus
  proof_note: string
  attended: boolean
  certificate_serial: string | null
  join_email_sent_at: string | null
  created_at: string
}

export interface WebinarReport {
  totals: {
    webinars: number
    published: number
    registrants: number
    confirmed: number
    waiting: number
    attended: number
    revenue_idr: number
    certificates: number
  }
  rows: Array<{
    id: string
    title: string
    speaker: string
    starts_at: string
    price_idr: number
    status: WebinarStatus
    registrants: number
    confirmed: number
    attended: number
    revenue_idr: number
  }>
}

export function formatRupiah(value: number): string {
  if (!value) return 'Gratis'
  return 'Rp' + Math.round(value).toLocaleString('id-ID')
}

export function formatWebinarDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return (
    new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d) + ' WIB'
  )
}

export async function listPublicWebinars(): Promise<PublicWebinar[]> {
  const { data, error } = await supabase.rpc('public_list_webinars')
  if (error) throw new Error(friendlyError(error, 'Daftar webinar gagal dimuat.'))
  return (data ?? []) as PublicWebinar[]
}

export async function registerWebinar(input: {
  webinarId: string
  name: string
  email: string
  whatsapp: string
  consent: boolean
  proofNote: string
  website: string
}): Promise<{
  already: boolean
  paymentStatus: WebinarPaymentStatus
  amountIdr: number
  paymentInstructions: string | null
}> {
  const { data, error } = await supabase.rpc('public_register_webinar', {
    p_webinar_id: input.webinarId,
    p_name: input.name,
    p_email: input.email,
    p_whatsapp: input.whatsapp,
    p_consent: input.consent,
    p_proof_note: input.proofNote,
    p_website: input.website,
  })
  if (error) throw new Error(friendlyError(error, 'Pendaftaran webinar gagal.'))
  const row = (data ?? {}) as Record<string, unknown>
  return {
    already: Boolean(row.already),
    paymentStatus: (row.payment_status as WebinarPaymentStatus) ?? 'menunggu',
    amountIdr: Number(row.amount_idr ?? 0),
    paymentInstructions: (row.payment_instructions as string | null) ?? null,
  }
}

export async function adminListWebinars(): Promise<AdminWebinar[]> {
  const { data, error } = await supabase.rpc('admin_list_webinars')
  if (error) throw new Error(friendlyError(error, 'Daftar webinar admin gagal dimuat.'))
  return (data ?? []) as AdminWebinar[]
}

export interface WebinarFormInput {
  id?: string
  title: string
  speaker: string
  description: string
  starts_at: string
  ends_at: string
  price_idr: number
  quota: string
  poster_url: string
  join_url: string
  status: WebinarStatus
}

export async function adminUpsertWebinar(input: WebinarFormInput): Promise<string> {
  const { data, error } = await supabase.rpc('admin_upsert_webinar', {
    p_payload: input,
  })
  if (error) throw new Error(friendlyError(error, 'Webinar gagal disimpan.'))
  return String(data)
}

export async function adminWebinarSettings(instructions?: string): Promise<string> {
  const { data, error } = await supabase.rpc('admin_webinar_settings', {
    p_instructions: instructions ?? null,
  })
  if (error) throw new Error(friendlyError(error, 'Pengaturan pembayaran gagal dimuat.'))
  return String(data ?? '')
}

export async function adminListWebinarRegistrations(
  webinarId: string,
): Promise<WebinarRegistration[]> {
  const { data, error } = await supabase.rpc('admin_list_webinar_registrations', {
    p_webinar_id: webinarId,
  })
  if (error) throw new Error(friendlyError(error, 'Daftar peserta gagal dimuat.'))
  return (data ?? []) as WebinarRegistration[]
}

async function adminAction<T>(fn: string, args: Record<string, unknown>, fallback: string): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw new Error(friendlyError(error, fallback))
  return data as T
}

export const adminConfirmWebinarPayment = (id: string, approve: boolean) =>
  adminAction<string>('admin_confirm_webinar_payment',
    { p_registration_id: id, p_approve: approve }, 'Konfirmasi pembayaran gagal.')

export const adminSendWebinarJoinLink = (id: string) =>
  adminAction<boolean>('admin_send_webinar_join_link',
    { p_registration_id: id }, 'Tautan masuk gagal dikirim.')

export const adminMarkWebinarAttendance = (id: string, attended: boolean) =>
  adminAction<boolean>('admin_mark_webinar_attendance',
    { p_registration_id: id, p_attended: attended }, 'Kehadiran gagal ditandai.')

export const adminIssueWebinarCertificate = (id: string) =>
  adminAction<string>('admin_issue_webinar_certificate',
    { p_registration_id: id }, 'Sertifikat gagal diterbitkan.')

export async function founderWebinarReport(): Promise<WebinarReport> {
  const { data, error } = await supabase.rpc('founder_webinar_report')
  if (error) throw new Error(friendlyError(error, 'Laporan webinar gagal dimuat.'))
  return data as WebinarReport
}
