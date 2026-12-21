// Skor Cek Awal (pretest) dan Cek Akhir (posttest) Sineas Cilik.
// Penilaian versi anak: bintang terbaik 0–3 per tes per pertemuan,
// tercatat di server (migrasi 193–194), tampil untuk siswa dan
// mentor, ikut syarat badge. Tanpa persen, tanpa peringkat.
import { supabase } from './supabase'

export type CilikQuizKind = 'awal' | 'akhir'

export interface CilikQuizScore {
  lesson_id: string
  kind: CilikQuizKind
  best_score: number
  total: number
  attempts: number
}

/** Skor kuis satu siswa (semua pertemuan), atau semua siswa bila
 *  pemanggil mentor/admin/founder dan userId tidak diisi. */
export async function fetchCilikQuizScores(userId?: string): Promise<CilikQuizScore[]> {
  let query = supabase
    .from('cilik_quiz_scores')
    .select('lesson_id,kind,best_score,total,attempts')
  if (userId) query = query.eq('user_id', userId)
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as CilikQuizScore[]
}

export async function recordCilikQuizScore(
  lessonId: string,
  kind: CilikQuizKind,
  score: number,
  total: number,
): Promise<{ best_score: number; total: number; attempts: number }> {
  const { data, error } = await supabase.rpc('record_cilik_quiz_score', {
    p_lesson_id: lessonId,
    p_kind: kind,
    p_score: score,
    p_total: total,
  })
  if (error) throw error
  const row = Array.isArray(data) ? data[0] : data
  return row as { best_score: number; total: number; attempts: number }
}
