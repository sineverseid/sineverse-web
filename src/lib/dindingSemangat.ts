// SINEVERSE — Dinding Semangat (migrasi 218, perintah Arif 23 Des 2026).
// Pengunjung landing tanpa akun mengirim pesan semangat; pesan lolos filter
// server langsung tampil; moderator bisa menyembunyikan.
// Semua akses lewat RPC security definer (tabel tertutup untuk anon).
import { supabase } from './supabase'

export const DINDING_CATEGORIES = [
  'Pelajar SMA/SMK',
  'Pelajar SMP',
  'Guru',
  'Orang tua',
  'Komunitas',
  'Umum',
] as const

export type DindingCategory = (typeof DINDING_CATEGORIES)[number]

export interface DindingCard {
  id: string
  display_name: string
  category: string
  message: string
  created_at: string
}

export interface DindingQueueRow extends DindingCard {
  is_anonymous: boolean
  status: 'menunggu' | 'tampil' | 'ditolak' | 'disembunyikan'
  report_count: number
  last_reported_at: string | null
}

/** Kartu tampil untuk publik. [] bila belum ada / RPC belum ada. */
export async function fetchDindingSemangat(limit = 24): Promise<DindingCard[]> {
  const { data, error } = await supabase.rpc('get_dinding_semangat', {
    p_limit: limit,
  })
  if (error || !Array.isArray(data)) return []
  return (data as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    display_name: String(row.display_name ?? 'Anonim'),
    category: String(row.category ?? 'Umum'),
    message: String(row.message ?? ''),
    created_at: String(row.created_at),
  }))
}

/** Kirim pesan semangat tanpa akun. Melempar Error berpesan server. */
export async function submitDindingSemangat(input: {
  name: string
  category: DindingCategory
  message: string
  anonymous: boolean
}): Promise<void> {
  const { error } = await supabase.rpc('submit_dinding_semangat', {
    p_name: input.name,
    p_category: input.category,
    p_message: input.message,
    p_anonymous: input.anonymous,
  })
  if (error) throw error
}

/** Antrean moderasi (admin/Founder saja, RLS). null bila tabel belum ada. */
export async function fetchDindingQueue(): Promise<DindingQueueRow[] | null> {
  const { data, error } = await supabase
    .from('dinding_semangat')
    .select(
      'id, display_name, category, message, is_anonymous, status, report_count, last_reported_at, created_at',
    )
    .order('created_at', { ascending: false })
    .limit(100)
  if (error) return null
  return (data ?? []).map((row) => {
    const r = row as Record<string, unknown>
    return {
      id: String(r.id),
      display_name:
        r.is_anonymous === true
          ? 'Anonim'
          : String(r.display_name ?? 'Anonim'),
      category: String(r.category ?? 'Umum'),
      message: String(r.message ?? ''),
      created_at: String(r.created_at),
      is_anonymous: r.is_anonymous === true,
      status: String(r.status) as DindingQueueRow['status'],
      report_count: Number(r.report_count ?? 0),
      last_reported_at:
        typeof r.last_reported_at === 'string' ? r.last_reported_at : null,
    }
  })
}

/** Keputusan moderator: tampil / ditolak / disembunyikan / menunggu. */
export async function moderateDindingSemangat(
  id: string,
  status: DindingQueueRow['status'],
): Promise<void> {
  const { error } = await supabase.rpc('moderate_dinding_semangat', {
    p_id: id,
    p_status: status,
  })
  if (error) throw error
}

/** Hapus permanen pesan (admin/Founder saja, migrasi 220). */
export async function deleteDindingSemangat(id: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('delete_dinding_semangat', {
    p_id: id,
  })
  if (error) throw error
  return data === true
}
