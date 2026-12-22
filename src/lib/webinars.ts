// Webinar umum berbayar (migrasi 133). Publik tanpa akun; data peserta
// hanya lewat RPC admin/Founder. Keuangan (harga, rekening tujuan,
// konfirmasi pembayaran) khusus Founder sejak migrasi 215; admin hanya
// membaca dan membantu operasional non-keuangan.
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

export const WEBINAR_POSTER_BUCKET = 'webinar-posters'

/**
 * Kompres poster di browser tanpa batas ukuran file asal.
 * Gambar sebesar apa pun diperkecil ke sisi terpanjang 1600px dan
 * kualitas diturunkan bertahap sampai ringan untuk diunggah.
 */
export async function compressWebinarPoster(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Poster harus berupa gambar.')
  }
  const bitmap = await createImageBitmap(file)
  const maxSide = 1600
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Browser tidak dapat memproses gambar poster.')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  let blob: Blob | null = null
  for (const quality of [0.86, 0.78, 0.7, 0.62, 0.54]) {
    blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality))
    if (blob && blob.size <= 900_000) break
  }
  if (!blob) throw new Error('Gambar poster gagal dikompres.')
  return new File([blob], 'poster-webinar.jpg', { type: 'image/jpeg' })
}

export async function adminUploadWebinarPoster(
  userId: string,
  file: File,
): Promise<string> {
  const compressed = await compressWebinarPoster(file)
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.jpg`
  const { error } = await supabase.storage
    .from(WEBINAR_POSTER_BUCKET)
    .upload(path, compressed, { upsert: false, contentType: 'image/jpeg' })
  if (error) {
    throw new Error(friendlyError(error, 'Poster gagal diunggah. Coba lagi.'))
  }
  return supabase.storage.from(WEBINAR_POSTER_BUCKET).getPublicUrl(path).data.publicUrl
}

export async function adminDeleteWebinar(id: string): Promise<string> {
  const { data, error } = await supabase.rpc('admin_delete_webinar', {
    p_webinar_id: id,
  })
  if (error) throw new Error(friendlyError(error, 'Webinar gagal dihapus.'))
  const row = (data ?? {}) as { title?: string }
  return row.title ?? 'Webinar'
}

// Admin hanya membaca instruksi pembayaran; yang mengatur Founder.
export async function adminWebinarSettings(): Promise<string> {
  const { data, error } = await supabase.rpc('admin_webinar_settings', {
    p_instructions: null,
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

// ---------------------------------------------------------------------------
// Keuangan webinar khusus Founder (migrasi 215)
// ---------------------------------------------------------------------------
export async function founderListWebinars(): Promise<AdminWebinar[]> {
  const { data, error } = await supabase.rpc('founder_list_webinars')
  if (error) throw new Error(friendlyError(error, 'Daftar webinar gagal dimuat.'))
  return (data ?? []) as AdminWebinar[]
}

export async function founderListWebinarRegistrations(
  webinarId: string,
): Promise<WebinarRegistration[]> {
  const { data, error } = await supabase.rpc('founder_list_webinar_registrations', {
    p_webinar_id: webinarId,
  })
  if (error) throw new Error(friendlyError(error, 'Daftar peserta gagal dimuat.'))
  return (data ?? []) as WebinarRegistration[]
}

export async function founderSetWebinarPrice(
  webinarId: string,
  priceIdr: number,
): Promise<number> {
  const { data, error } = await supabase.rpc('founder_set_webinar_price', {
    p_webinar_id: webinarId,
    p_price_idr: priceIdr,
  })
  if (error) throw new Error(friendlyError(error, 'Harga webinar gagal disimpan.'))
  return Number(data ?? priceIdr)
}

export async function founderWebinarSettings(instructions?: string): Promise<string> {
  const { data, error } = await supabase.rpc('founder_webinar_settings', {
    p_instructions: instructions ?? null,
  })
  if (error) throw new Error(friendlyError(error, 'Rekening tujuan gagal dimuat.'))
  return String(data ?? '')
}

export const founderConfirmWebinarPayment = (id: string, approve: boolean) =>
  adminAction<string>('founder_confirm_webinar_payment',
    { p_registration_id: id, p_approve: approve }, 'Konfirmasi pembayaran gagal.')
