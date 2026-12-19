// Otomatisasi Founder P1-P5 (migrasi 149): data sistem, NPS, usulan+voting.
import { friendlyError } from './friendlyError'
import { supabase } from './supabase'

export const REFERRAL_SOURCES = [
  'Instagram', 'TikTok', 'YouTube', 'Referral', 'Sekolah', 'Google', 'Lainnya',
] as const

export type FounderAutomation = Record<string, any>

export async function getFounderAutomation(): Promise<FounderAutomation> {
  const { data, error } = await supabase.rpc('get_founder_automation')
  if (error) throw new Error(friendlyError(error, 'Data otomatis gagal dimuat.'))
  return (data ?? {}) as FounderAutomation
}

export interface FeatureRequest {
  id: string
  kind: 'permintaan_kelas' | 'usulan_fitur'
  title: string
  detail: string | null
  status: string
  created_by: string
  created_at: string
  votes: number
  voted: boolean
  /** Usulan sendiri: suara pengusul sudah terhitung 1, tidak bisa voting lagi. */
  mine: boolean
}

export async function listFeatureRequests(): Promise<FeatureRequest[]> {
  const { data: auth } = await supabase.auth.getUser()
  const [{ data: rows, error }, { data: votes }] = await Promise.all([
    supabase.from('feature_requests')
      .select('id, kind, title, detail, status, created_by, created_at')
      .order('created_at', { ascending: false }).limit(200),
    supabase.from('feature_request_votes').select('request_id, user_id'),
  ])
  if (error) throw new Error(friendlyError(error, 'Usulan gagal dimuat.'))
  const counts = new Map<string, number>()
  const mine = new Set<string>()
  for (const v of votes ?? []) {
    counts.set(v.request_id, (counts.get(v.request_id) ?? 0) + 1)
    if (v.user_id === auth.user?.id) mine.add(v.request_id)
  }
  return (rows ?? []).map((r: any) => ({
    ...r,
    votes: 1 + (counts.get(r.id) ?? 0),
    voted: mine.has(r.id),
    mine: r.created_by === auth.user?.id,
  })).sort((a, b) => b.votes - a.votes)
}

export async function createFeatureRequest(kind: string, title: string, detail: string) {
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) throw new Error('Masuk dulu untuk mengirim usulan.')
  const { error } = await supabase.from('feature_requests').insert({
    kind, title: title.trim(), detail: detail.trim() || null, created_by: auth.user.id,
  })
  if (error) throw new Error(friendlyError(error, 'Usulan gagal dikirim.'))
}

export async function toggleFeatureVote(requestId: string, voted: boolean) {
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) throw new Error('Masuk dulu untuk memberi suara.')
  const q = voted
    ? supabase.from('feature_request_votes').delete()
        .eq('request_id', requestId).eq('user_id', auth.user.id)
    : supabase.from('feature_request_votes')
        .insert({ request_id: requestId, user_id: auth.user.id })
  const { error } = await q
  if (error) throw new Error(friendlyError(error, 'Suara gagal disimpan.'))
}

export async function submitSatisfaction(score: number, comment: string) {
  const { error } = await supabase.rpc('submit_satisfaction', {
    p_score: score, p_comment: comment.trim() || null,
  })
  if (error) throw new Error(friendlyError(error, 'Survei gagal dikirim.'))
}
