// SINEVERSE — Ulasan Kursus (migrasi 174, perintah Arif 20 Des 2026).
//
// Siswa Sineas Muda yang menyelesaikan satu kursus (sertifikat kursus
// terbit) mengisi sekali per kursus: rating bintang, kuesioner akhir
// kursus (8 pernyataan skala 1-5), saran, dan ulasan tertulis. Tidak
// bisa diubah setelah terkirim (RLS tanpa policy update/delete).
// Admin memilih ulasan yang tampil di landing (is_featured) lewat RPC;
// landing membaca lewat RPC security definer (nama depan + foto profil).
import { supabase } from './supabase'
import { friendlyError } from './friendlyError'

/** 8 pernyataan kuesioner akhir kursus (terkunci, disetujui Arif). */
export const COURSE_REVIEW_QUESTIONS = [
  'Materi kursus ini mudah saya pahami.',
  'Presentasi dan contoh gambar membantu saya belajar.',
  'Tugas praktiknya sesuai dengan materi yang diajarkan.',
  'Catatan dan penilaian Mentor Sineas membantu saya memperbaiki karya.',
  'Saya merasa kemampuan film saya meningkat setelah kursus ini.',
  'Platform SINEVERSE mudah digunakan di HP saya.',
  'Saya mau melanjutkan ke kursus berikutnya.',
  'Saya mau merekomendasikan SINEVERSE ke teman saya.',
] as const

/** 8 pernyataan kuesioner Sineas Cilik (bahasa anak, migrasi 205).
 *  Nomor 4-5 tentang Mentor Sineas. */
export const CILIK_REVIEW_QUESTIONS = [
  'Materinya gampang kupahami.',
  'Gambar dan contohnya membantuku belajar.',
  'Tugasnya seru dan bisa kukerjakan di rumah.',
  'Mentor Sineas membantuku dengan baik.',
  'Catatan mentor membantuku jadi lebih bagus.',
  'Aku jadi lebih bisa membuat film.',
  'Belajar di SINEVERSE gampang di HP-ku.',
  'Aku mau belajar film lagi di SINEVERSE.',
] as const

/** Pilihan wajah senang untuk kuesioner Cilik (nilai 1-5). */
export const CILIK_REVIEW_SCALE = [
  { face: '😖', label: 'Tidak suka' },
  { face: '😕', label: 'Kurang' },
  { face: '😐', label: 'Biasa saja' },
  { face: '🙂', label: 'Senang' },
  { face: '🤩', label: 'Senang sekali' },
] as const

export const COURSE_REVIEW_SCALE = [
  'Sangat tidak setuju',
  'Tidak setuju',
  'Ragu-ragu',
  'Setuju',
  'Sangat setuju',
] as const

export interface CourseReview {
  id: string
  user_id: string
  course_id: string
  rating: number
  questionnaire: number[]
  suggestion: string | null
  review: string
  is_featured: boolean
  mentor_id: string | null
  mentor_rating: number | null
  created_at: string
}

export interface FeaturedCourseReview {
  first_name: string
  photo_url: string | null
  course_title: string
  rating: number
  review: string
  created_at: string
}

export interface CourseReviewSummary {
  total_students: number
  total_reviews: number
  avg_rating: number | null
}

export interface AdminCourseReview extends CourseReview {
  student_name: string | null
  student_photo_url: string | null
  course_title: string | null
  course_jenjang: string[] | null
}

const REVIEW_COLUMNS =
  'id, user_id, course_id, rating, questionnaire, suggestion, review, is_featured, mentor_id, mentor_rating, created_at'

function asQuestionnaire(value: unknown): number[] {
  if (!Array.isArray(value)) return []
  return value.filter((v): v is number => typeof v === 'number')
}

function normalizeReview(row: Record<string, unknown>): CourseReview {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    course_id: String(row.course_id),
    rating: Number(row.rating),
    questionnaire: asQuestionnaire(row.questionnaire),
    suggestion: typeof row.suggestion === 'string' ? row.suggestion : null,
    review: String(row.review ?? ''),
    is_featured: row.is_featured === true,
    mentor_id: typeof row.mentor_id === 'string' ? row.mentor_id : null,
    mentor_rating: typeof row.mentor_rating === 'number' ? row.mentor_rating : null,
    created_at: String(row.created_at),
  }
}

/** Ulasan terpilih admin untuk landing. [] bila belum ada / RPC belum ada. */
export async function fetchFeaturedCourseReviews(
  limit = 6,
): Promise<FeaturedCourseReview[]> {
  const { data, error } = await supabase.rpc('get_featured_course_reviews', {
    p_limit: limit,
  })
  if (error || !Array.isArray(data)) return []
  return (data as Record<string, unknown>[]).map((row) => ({
    first_name: String(row.first_name ?? 'Siswa'),
    photo_url: typeof row.photo_url === 'string' ? row.photo_url : null,
    course_title: String(row.course_title ?? ''),
    rating: Number(row.rating),
    review: String(row.review ?? ''),
    created_at: String(row.created_at),
  }))
}

/** Ringkasan landing (siswa, ulasan, rata-rata). null bila RPC belum ada. */
export async function fetchCourseReviewSummary(): Promise<CourseReviewSummary | null> {
  const { data, error } = await supabase.rpc('get_course_review_summary')
  if (error || !Array.isArray(data) || data.length === 0) return null
  const row = data[0] as Record<string, unknown>
  return {
    total_students: Number(row.total_students ?? 0),
    total_reviews: Number(row.total_reviews ?? 0),
    avg_rating: row.avg_rating === null || row.avg_rating === undefined
      ? null
      : Number(row.avg_rating),
  }
}

/** Ulasan milik siswa ini untuk satu kursus (null = belum mengisi). */
export async function fetchMyCourseReview(
  userId: string,
  courseId: string,
): Promise<CourseReview | null> {
  const { data, error } = await supabase
    .from('course_reviews')
    .select(REVIEW_COLUMNS)
    .eq('user_id', userId)
    .eq('course_id', courseId)
    .maybeSingle()
  if (error || !data) return null
  return normalizeReview(data as Record<string, unknown>)
}

/** Sertifikat kursus VALID siswa ini untuk kursus tersebut?
 *  Sertifikat revoked tidak membuka ulasan/rating mentor (audit
 *  22 Des 2026) — sama dengan policy server migrasi 211. */
export async function hasCourseCertificate(
  userId: string,
  courseId: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from('certificates')
    .select('id')
    .eq('user_id', userId)
    .eq('course_id', courseId)
    .eq('type', 'course')
    .eq('status', 'valid')
    .limit(1)
  if (error || !Array.isArray(data)) return false
  return data.length > 0
}

export interface CourseReviewInput {
  rating: number
  questionnaire: number[]
  suggestion: string
  review: string
  mentorId?: string | null
  mentorRating?: number | null
}

/** Kirim ulasan (sekali per kursus, tidak bisa diubah). */
export async function submitCourseReview(
  userId: string,
  courseId: string,
  input: CourseReviewInput,
): Promise<CourseReview> {
  const { data, error } = await supabase
    .from('course_reviews')
    .insert({
      user_id: userId,
      course_id: courseId,
      rating: input.rating,
      questionnaire: input.questionnaire,
      suggestion: input.suggestion.trim() || null,
      review: input.review.trim(),
      mentor_id: input.mentorId ?? null,
      mentor_rating: input.mentorRating ?? null,
    })
    .select(REVIEW_COLUMNS)
    .single()
  if (error || !data) {
    throw new Error(friendlyError(error, 'Ulasan gagal dikirim. Coba lagi.'))
  }
  return normalizeReview(data as Record<string, unknown>)
}

/** Semua ulasan untuk menu Admin (RLS: admin/founder saja). */
export async function fetchAdminCourseReviews(): Promise<AdminCourseReview[]> {
  const { data, error } = await supabase
    .from('course_reviews')
    .select(
      `${REVIEW_COLUMNS}, profiles(name, photo_url), courses(title, jenjang)`,
    )
    .order('created_at', { ascending: false })
  if (error) {
    throw new Error(friendlyError(error, 'Ulasan gagal dimuat.'))
  }
  if (!Array.isArray(data)) return []
  return (data as Record<string, unknown>[]).map((row) => {
    const profile = row.profiles as { name?: unknown; photo_url?: unknown } | null
    const course = row.courses as { title?: unknown; jenjang?: unknown } | null
    return {
      ...normalizeReview(row),
      student_name: typeof profile?.name === 'string' ? profile.name : null,
      student_photo_url:
        typeof profile?.photo_url === 'string' ? profile.photo_url : null,
      course_title: typeof course?.title === 'string' ? course.title : null,
      course_jenjang: Array.isArray(course?.jenjang)
        ? (course.jenjang as string[])
        : null,
    }
  })
}

/** Admin/Founder memilih ulasan tampil atau sembunyi di landing. */
export async function setCourseReviewFeatured(
  id: string,
  featured: boolean,
): Promise<void> {
  const { error } = await supabase.rpc('set_course_review_featured', {
    p_id: id,
    p_featured: featured,
  })
  if (error) {
    throw new Error(friendlyError(error, 'Pilihan ulasan gagal disimpan.'))
  }
}

/** Rata-rata 8 jawaban kuesioner, format Indonesia (mis. "4,8"). */
export function questionnaireAverage(questionnaire: number[]): string {
  if (questionnaire.length === 0) return '—'
  const avg = questionnaire.reduce((sum, v) => sum + v, 0) / questionnaire.length
  return avg.toFixed(1).replace('.', ',')
}
