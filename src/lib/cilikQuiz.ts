// Skor Pretest dan Posttest Sineas Cilik. Tiap tes hanya bisa
// dikerjakan 1 kali (Arif 21 Des 2026 21:34 WIB, migrasi 203):
// sesudah Selesai tes tertutup, yang tampil hanya nilai dan
// pembahasannya. Tercatat di server, tampil untuk siswa dan
// mentor, ikut syarat badge. Tanpa persen, tanpa peringkat.
import { supabase } from './supabase'

export type CilikQuizKind = 'awal' | 'akhir'

export interface CilikQuizScore {
  lesson_id: string
  kind: CilikQuizKind
  best_score: number
  total: number
  attempts: number
  /** Jawaban satu-satunya pengerjaan: {question_id: teks pilihan}. */
  answers?: Record<string, string> | null
  /** Hasil per soal satu-satunya pengerjaan (migrasi 203). */
  detail?: CilikDbResultItem[] | null
}

/** Skor kuis satu siswa (semua pertemuan), atau semua siswa bila
 *  pemanggil mentor/admin/founder dan userId tidak diisi. */
export async function fetchCilikQuizScores(userId?: string): Promise<CilikQuizScore[]> {
  let query = supabase
    .from('cilik_quiz_scores')
    .select('lesson_id,kind,best_score,total,attempts,answers,detail')
  if (userId) query = query.eq('user_id', userId)
  const { data, error } = await query
  if (error) throw error
  return (data ?? []).map((row) => {
    const r = row as CilikQuizScore & { detail?: unknown }
    return {
      ...r,
      detail: Array.isArray(r.detail)
        ? r.detail
            .map(parseDbResultItem)
            .filter((d): d is CilikDbResultItem => d !== null)
        : null,
    }
  }) as CilikQuizScore[]
}

export async function recordCilikQuizScore(
  lessonId: string,
  kind: CilikQuizKind,
  score: number,
  total: number,
  answers?: Record<string, string> | null,
  detail?: unknown[] | null,
): Promise<{ best_score: number; total: number; attempts: number }> {
  const { data, error } = await supabase.rpc('record_cilik_quiz_score', {
    p_lesson_id: lessonId,
    p_kind: kind,
    p_score: score,
    p_total: total,
    p_answers: answers ?? null,
    p_detail: detail ?? null,
  })
  if (error) throw error
  const row = Array.isArray(data) ? data[0] : data
  return row as { best_score: number; total: number; attempts: number }
}

// ---------------------------------------------------------------------------
// Soal Pretest/Posttest Sineas Cilik dari database (diisi mentor lewat
// Kelola Materi). Soal diambil TANPA kunci lewat RPC get_cilik_quiz;
// penilaian di server lewat submit_cilik_quiz yang sekaligus mencatat
// bintang. Bila RPC belum ada / soal DB kosong, pemanggil jatuh ke soal
// bawaan platform + recordCilikQuizScore di atas.
//
// Kontrak yang dipakai frontend:
//   get_cilik_quiz(p_lesson_id, p_kind) -> baris soal
//     { id, question, options: string[], order_index? }
//   submit_cilik_quiz(p_lesson_id, p_kind, p_answers) -> ringkasan
//     p_answers = { [question_id]: teks pilihan yang dipilih }
//     hasil { score, total, best_score?, attempts?, stars?,
//             detail: [{ question_id, correct, correct_answer,
//                        explanation }] }
// p_kind dicoba 'awal'/'akhir' (domain skor Cilik), lalu
// 'pretest'/'posttest' (domain quizzes.kind) — yang mengembalikan soal
// dipakai juga untuk submit. Parser hasil toleran terhadap nama field
// alternatif supaya beda penamaan server tidak memutus alur siswa.
// ---------------------------------------------------------------------------

export interface CilikDbQuestion {
  id: string
  q: string
  options: string[]
}

export interface CilikDbQuiz {
  questions: CilikDbQuestion[]
  /** Nilai p_kind yang berhasil dipakai, untuk submit. */
  rpcKind: string
}

export interface CilikDbResultItem {
  id: string | null
  correct: boolean | null
  correctIndex: number | null
  correctAnswer: string | null
  explanation: string
}

export interface CilikDbSubmitResult {
  score: number
  total: number
  bestScore: number | null
  attempts: number | null
  detail: CilikDbResultItem[]
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null
}

function pickString(row: Record<string, unknown>, keys: string[]): string | null {
  for (const k of keys) {
    const v = row[k]
    if (typeof v === 'string' && v.trim()) return v
    if (typeof v === 'number') return String(v)
  }
  return null
}

function pickNumber(row: Record<string, unknown>, keys: string[]): number | null {
  for (const k of keys) {
    const v = row[k]
    if (typeof v === 'number' && Number.isFinite(v)) return v
    if (typeof v === 'string' && v.trim() && Number.isFinite(Number(v))) return Number(v)
  }
  return null
}

function optionTexts(v: unknown): string[] {
  if (!Array.isArray(v)) return []
  const out: string[] = []
  for (const o of v) {
    if (typeof o === 'string' && o.trim()) out.push(o)
    else {
      const r = asRecord(o)
      const t = r ? pickString(r, ['text', 'label', 'option', 'pilihan', 'value']) : null
      if (t) out.push(t)
    }
  }
  return out
}

function parseDbQuestions(data: unknown): CilikDbQuestion[] {
  let rows: unknown[] = []
  if (Array.isArray(data)) rows = data
  else {
    const r = asRecord(data)
    if (r) {
      for (const k of ['questions', 'soal', 'items', 'data']) {
        if (Array.isArray(r[k])) { rows = r[k] as unknown[]; break }
      }
    }
  }
  const parsed: (CilikDbQuestion & { order: number })[] = []
  rows.forEach((raw, i) => {
    const row = asRecord(raw)
    if (!row) return
    const q = pickString(row, ['question', 'q', 'soal', 'text', 'pertanyaan'])
    const options = optionTexts(row.options ?? row.pilihan ?? row.choices)
    if (!q || options.length < 2) return
    parsed.push({
      id: pickString(row, ['id', 'question_id']) ?? `db-${i}`,
      q,
      options,
      order: pickNumber(row, ['order_index', 'urutan']) ?? i,
    })
  })
  return parsed
    .sort((a, b) => a.order - b.order)
    .map(({ id, q, options }) => ({ id, q, options }))
}

/** Soal DB satu pertemuan, atau null bila kosong/gagal (pakai bawaan). */
export async function fetchCilikDbQuiz(
  lessonId: string,
  kind: CilikQuizKind,
): Promise<CilikDbQuiz | null> {
  const candidates = kind === 'awal' ? ['awal', 'pretest'] : ['akhir', 'posttest']
  for (const rpcKind of candidates) {
    try {
      const { data, error } = await supabase.rpc('get_cilik_quiz', {
        p_lesson_id: lessonId,
        p_kind: rpcKind,
      })
      if (error) continue
      const questions = parseDbQuestions(data)
      if (questions.length > 0) return { questions, rpcKind }
    } catch {
      // RPC belum ada / jaringan gagal: coba kandidat berikutnya,
      // lalu pemanggil memakai soal bawaan.
    }
  }
  return null
}

function parseDbResultItem(raw: unknown): CilikDbResultItem | null {
  const row = asRecord(raw)
  if (!row) return null
  const correctRaw = row.correct ?? row.is_correct ?? row.benar
  const correct =
    typeof correctRaw === 'boolean' ? correctRaw
    : correctRaw === 'true' ? true
    : correctRaw === 'false' ? false
    : null
  const correctAnswer = pickString(row, [
    'correct_answer', 'kunci', 'jawaban_benar', 'answer',
  ])
  const correctIndex = pickNumber(row, [
    'correct_index', 'answer_index', 'kunci_index',
  ])
  return {
    id: pickString(row, ['question_id', 'id']),
    correct,
    correctIndex: correctIndex !== null ? Math.round(correctIndex) : null,
    // correct_answer berupa angka kecil = indeks, bukan teks pilihan.
    correctAnswer:
      correctAnswer !== null && /^\d+$/.test(correctAnswer) && correctIndex === null
        ? null
        : correctAnswer,
    explanation: pickString(row, ['explanation', 'penjelasan', 'why']) ?? '',
  }
}

function parseDbSubmitResult(data: unknown, fallbackTotal: number): CilikDbSubmitResult | null {
  let row = asRecord(data)
  if (!row && Array.isArray(data) && data.length > 0) row = asRecord(data[0])
  if (!row) return null
  const score = pickNumber(row, ['score', 'skor', 'correct_count', 'jumlah_benar', 'benar'])
  if (score === null) return null
  let detailRaw: unknown[] = []
  for (const k of ['detail', 'details', 'results', 'hasil', 'per_soal', 'items']) {
    if (Array.isArray(row[k])) { detailRaw = row[k] as unknown[]; break }
  }
  return {
    score: Math.round(score),
    total: Math.round(pickNumber(row, ['total', 'jumlah', 'total_soal']) ?? fallbackTotal),
    bestScore: pickNumber(row, ['best_score', 'skor_terbaik']),
    attempts: pickNumber(row, ['attempts', 'percobaan']),
    detail: detailRaw
      .map(parseDbResultItem)
      .filter((d): d is CilikDbResultItem => d !== null),
  }
}

/** Kirim jawaban soal DB; server menilai + mencatat bintang. */
export async function submitCilikDbQuiz(
  lessonId: string,
  quiz: CilikDbQuiz,
  picks: Record<number, number>,
): Promise<CilikDbSubmitResult> {
  const answers: Record<string, string> = {}
  quiz.questions.forEach((qq, i) => {
    const picked = picks[i]
    if (picked !== undefined && qq.options[picked] !== undefined) {
      answers[qq.id] = qq.options[picked]
    }
  })
  const { data, error } = await supabase.rpc('submit_cilik_quiz', {
    p_lesson_id: lessonId,
    p_kind: quiz.rpcKind,
    p_answers: answers,
  })
  if (error) throw error
  const result = parseDbSubmitResult(data, quiz.questions.length)
  if (!result) throw new Error('Hasil kuis belum terbaca dari server.')
  return result
}
