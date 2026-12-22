// SINEVERSE — arsip minat sekolah Sineas Cilik (Fase 6, migrasi 094).
//
// Model lama sudah dicabut (Fase 7): Sineas Cilik terbuka nasional dan
// dukungan sekolah bukan syarat. Formulir publiknya ditutup; tabel ini
// tinggal arsip yang dibaca admin + Founder (RLS 094 + 128). Admin
// menghubungi/mencatat; status pilot hanya dipasang/dicabut Founder
// dari menu Kemitraan & Sponsor.
//
// Penurunan aman: sebelum migrasi 094 diterapkan, tabel belum ada —
// pengiriman mengembalikan status 'belum_aktif' supaya halaman publik
// menampilkan pesan jujur (bukan error mentah), dan panel admin
// menampilkan pemberitahuan migrasi.
import { friendlyError } from './friendlyError'
import { isMissingTableError } from './guarded'
import { supabase } from './supabase'
import type { SchoolPartnerInterest, SchoolPartnerInterestStatus } from './types'

export interface SchoolInterestInput {
  schoolName: string
  city: string
  contactName: string
  contactRole: string
  email: string
  phone: string
  estimatedStudents: string
  message: string
}

export type SubmitSchoolInterestResult = 'terkirim' | 'belum_aktif'

// Formulir publik sudah ditutup dan INSERT anon dicabut (213); fungsi ini
// dipertahankan hanya sebagai arsip API, pengiriman akan ditolak server.
export async function submitSchoolInterest(
  input: SchoolInterestInput,
): Promise<SubmitSchoolInterestResult> {
  const estimated = Number.parseInt(input.estimatedStudents, 10)
  const { error } = await supabase.from('school_partner_interests').insert({
    school_name: input.schoolName.trim(),
    city: input.city.trim(),
    contact_name: input.contactName.trim(),
    contact_role: input.contactRole.trim() || null,
    email: input.email.trim(),
    phone: input.phone.trim() || null,
    estimated_students:
      Number.isFinite(estimated) && estimated > 0 ? estimated : null,
    message: input.message.trim() || null,
    status: 'baru',
  })
  if (error) {
    if (isMissingTableError(error)) return 'belum_aktif'
    throw new Error(
      'Minat sekolah belum berhasil terkirim. Periksa isian formulir lalu coba lagi.',
    )
  }
  return 'terkirim'
}

/** Daftar minat untuk admin. null = tabel belum ada (094 belum jalan). */
export async function fetchSchoolInterests(): Promise<
  SchoolPartnerInterest[] | null
> {
  const { data, error } = await supabase
    .from('school_partner_interests')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) {
    if (isMissingTableError(error)) return null
    throw new Error('Daftar minat sekolah gagal dimuat. Coba muat ulang halaman ini.')
  }
  return (data ?? []) as SchoolPartnerInterest[]
}

export async function updateSchoolInterest(
  id: string,
  patch: { status?: SchoolPartnerInterestStatus; adminNote?: string },
): Promise<void> {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() }
  if (patch.status) row.status = patch.status
  if (patch.adminNote !== undefined) row.admin_note = patch.adminNote.trim() || null
  const { error } = await supabase
    .from('school_partner_interests')
    .update(row)
    .eq('id', id)
  if (error) {
    throw new Error('Perubahan minat sekolah gagal disimpan. Coba lagi.')
  }
}

/**
 * Pasang/cabut status pilot kemitraan sekolah — keputusan Founder
 * (migrasi 128: RLS update Founder + trigger guard_school_interest_pilot
 * menolak admin dan mencatat audit saat pilot dipasang). Mencabut pilot
 * mengembalikan status ke 'dihubungi' supaya admin melanjutkan tindak
 * lanjut. select() sesudah update memastikan penolakan RLS yang diam
 * (0 baris) tidak terbaca sebagai berhasil.
 */
export async function setSchoolInterestPilot(
  id: string,
  pilot: boolean,
): Promise<void> {
  const { data, error } = await supabase
    .from('school_partner_interests')
    .update({
      status: pilot ? 'pilot' : 'dihubungi',
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select('id')
  if (error) {
    throw new Error(
      friendlyError(error, 'Status pilot gagal diubah. Coba lagi.'),
    )
  }
  if (!data || data.length === 0) {
    throw new Error(
      'Status pilot tidak berubah — hanya Founder yang dapat memasang atau mencabut pilot kemitraan sekolah.',
    )
  }
}

export function schoolInterestStatusLabel(
  status: SchoolPartnerInterestStatus,
): string {
  return (
    {
      baru: 'Baru',
      dihubungi: 'Sudah dihubungi',
      pilot: 'Pilot',
      selesai: 'Selesai',
      tidak_lanjut: 'Tidak lanjut',
    } as Record<SchoolPartnerInterestStatus, string>
  )[status]
}
