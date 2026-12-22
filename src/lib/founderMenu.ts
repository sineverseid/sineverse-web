// SINEVERSE — Menu Founder lengkap 19 menu (migrasi 117, keuangan webinar 215).
// Data nyata dari RPC get_founder_overview(); catatan yang belum punya
// tabel platform disimpan di founder_records (CRUD hanya Founder).
import type { IconName } from '../components/icons'
import { friendlyError } from './friendlyError'
import { supabase } from './supabase'

export interface FounderMenuItem {
  slug: string
  label: string
  desc: string
  icon: IconName
}
export interface FounderMenuGroup {
  key: string
  label: string
  items: FounderMenuItem[]
}

export const FOUNDER_MENU: FounderMenuGroup[] = [
  {
    key: 'A', label: 'A · Menu Utama',
    items: [
      { slug: 'ringkasan', label: 'Ringkasan', icon: 'chart', desc: 'KPI utama, grafik pertumbuhan, dan alert penting.' },
      { slug: 'pertumbuhan', label: 'Pertumbuhan', icon: 'growth', desc: 'Pendaftar baru, sumber trafik, sebaran wilayah, rasio mulai belajar.' },
      { slug: 'engagement', label: 'Engagement & Retensi', icon: 'star', desc: 'Siswa aktif, penyelesaian kelas, berhenti di tengah, NPS.' },
      { slug: 'mentor', label: 'Mentor & Kualitas', icon: 'mentor', desc: 'KPI & sertifikat mentor, ranking mentor, kelas & siswa per mentor, pipeline rekrutmen.' },
      { slug: 'kelas', label: 'Kelas & Konten', icon: 'academy', desc: 'Kelas terpopuler dan sepi, permintaan kelas, usulan fitur.' },
    ],
  },
  {
    key: 'B', label: 'B · Dampak & Kemitraan',
    items: [
      { slug: 'dampak', label: 'Dampak', icon: 'trophy', desc: 'Lulusan, sertifikat terbit, dan testimoni.' },
      { slug: 'alumni', label: 'Alumni', icon: 'crew', desc: 'Data alumni dan perkembangannya.' },
      { slug: 'kemitraan', label: 'Kemitraan & Sponsor', icon: 'school', desc: 'Partner, sekolah/komunitas, status proposal, dan keputusan pilot sekolah.' },
    ],
  },
  {
    key: 'C', label: 'C · Strategi',
    items: [
      { slug: 'target', label: 'Target & Roadmap', icon: 'clipboard', desc: 'Target per kuartal dan progres pengembangan fitur.' },
      { slug: 'persetujuan', label: 'Persetujuan', icon: 'check', desc: 'Antrean yang butuh keputusan Founder.' },
      { slug: 'feedback', label: 'Feedback & Survei', icon: 'message', desc: 'Masukan, keluhan, dan hasil survei kepuasan.' },
      { slug: 'catatan-keputusan', label: 'Catatan & Keputusan', icon: 'fileText', desc: 'Keputusan strategis beserta alasannya.' },
    ],
  },
  {
    key: 'D', label: 'D · Operasional',
    items: [
      { slug: 'komunitas', label: 'Komunitas & Pengumuman', icon: 'community', desc: 'Aktivitas forum/acara dan pengumuman ke semua.' },
      { slug: 'sistem', label: 'Kesehatan Sistem', icon: 'settings', desc: 'Kondisi website, konten, dan kapasitas.' },
      { slug: 'moderasi', label: 'Moderasi & Keamanan', icon: 'shield', desc: 'Laporan konten bermasalah dan akun ter-flag.' },
      { slug: 'tim', label: 'Tim & Akses', icon: 'admin', desc: 'Daftar staf, role, dan hak akses.' },
      { slug: 'keuangan-webinar', label: 'Keuangan Webinar', icon: 'event', desc: 'Harga webinar, rekening tujuan, dan konfirmasi pembayaran peserta.' },
    ],
  },
  {
    key: 'E', label: 'E · Lainnya',
    items: [
      { slug: 'laporan', label: 'Laporan', icon: 'download', desc: 'Laporan bulanan 9 bagian (PDF/Excel/CSV) dan arsip ringkasan.' },
      { slug: 'pengaturan', label: 'Pengaturan', icon: 'settings', desc: 'Syarat, privasi, hak cipta, dan audit log.' },
    ],
  },
]

export const FOUNDER_MENU_FLAT = FOUNDER_MENU.flatMap((g) => g.items)

export type FounderOverview = Record<string, any>

export async function getFounderOverview(): Promise<FounderOverview> {
  const { data, error } = await supabase.rpc('get_founder_overview')
  if (error) throw new Error(friendlyError(error, 'Data Founder gagal dimuat.'))
  return (data ?? {}) as FounderOverview
}

export interface FounderRecord {
  id: string
  category: string
  title: string
  status: string | null
  data: Record<string, string>
  created_at: string
  updated_at: string
}

export async function listFounderRecords(category: string): Promise<FounderRecord[]> {
  const { data, error } = await supabase
    .from('founder_records')
    .select('id, category, title, status, data, created_at, updated_at')
    .eq('category', category)
    .order('created_at', { ascending: false })
  if (error) throw new Error(friendlyError(error, 'Catatan gagal dimuat.'))
  return (data ?? []) as FounderRecord[]
}

export async function saveFounderRecord(input: {
  id?: string
  category: string
  title: string
  status?: string
  data: Record<string, string>
}): Promise<void> {
  const { data: auth } = await supabase.auth.getUser()
  const row = {
    category: input.category,
    title: input.title.trim(),
    status: input.status?.trim() || null,
    data: input.data,
    updated_at: new Date().toISOString(),
  }
  if (input.id) {
    const { error } = await supabase.from('founder_records').update(row).eq('id', input.id)
    if (error) throw new Error(friendlyError(error, 'Catatan gagal disimpan.'))
  } else {
    const { error } = await supabase
      .from('founder_records')
      .insert({ ...row, created_by: auth.user?.id ?? null })
    if (error) throw new Error(friendlyError(error, 'Catatan gagal disimpan.'))
  }
}

export async function deleteFounderRecord(id: string): Promise<void> {
  const { error } = await supabase.from('founder_records').delete().eq('id', id)
  if (error) throw new Error(friendlyError(error, 'Catatan gagal dihapus.'))
}

export async function founderSetRole(userId: string, role: string): Promise<void> {
  const { error } = await supabase.rpc('founder_set_role', { p_user: userId, p_role: role })
  if (error) throw new Error(friendlyError(error, 'Peran gagal diubah.'))
}
