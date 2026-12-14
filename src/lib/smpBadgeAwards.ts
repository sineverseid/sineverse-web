// SINEVERSE — catatan resmi badge SMP (migrasi 111).
// syncSmpBadgeAwards memanggil RPC yang menghitung ulang badge dari
// submissions, mencatat award baru sekali saja, mengantre email
// kabar ke orang tua/wali, dan mengembalikan tanggal diraih +
// status ucapan selamat. Catatan mentor dibaca/ditulis lewat tabel
// smp_badge_mentor_notes (RLS: siswa hanya miliknya, mentor hanya
// peserta kursus yang diampunya).
import { supabase } from './supabase'
import type { SmpBadgeKey } from './smpBadges'

export interface SmpBadgeAward {
  badge_key: SmpBadgeKey
  earned_at: string
  celebrated_at: string | null
  is_new: boolean
}

export interface SmpBadgeMentorNote {
  badge_key: SmpBadgeKey
  mentor_id: string
  note: string
  updated_at: string
}

/** Sinkronkan award badge kursus ini untuk siswa yang login. */
export async function syncSmpBadgeAwards(courseId: string): Promise<SmpBadgeAward[]> {
  const { data, error } = await supabase.rpc('sync_smp_badge_awards', {
    p_course_id: courseId,
  })
  if (error) throw error
  return (data ?? []) as SmpBadgeAward[]
}

/** Tandai ucapan selamat badge sudah ditampilkan (sekali tampil). */
export async function markSmpBadgeCelebrated(
  courseId: string,
  badgeKey: SmpBadgeKey,
): Promise<void> {
  const { error } = await supabase.rpc('mark_smp_badge_celebrated', {
    p_course_id: courseId,
    p_badge_key: badgeKey,
  })
  if (error) throw error
}

/** Catatan mentor untuk siswa yang login di satu kursus. */
export async function fetchMySmpBadgeMentorNotes(
  courseId: string,
): Promise<SmpBadgeMentorNote[]> {
  const { data, error } = await supabase
    .from('smp_badge_mentor_notes')
    .select('badge_key, mentor_id, note, updated_at')
    .eq('course_id', courseId)
  if (error) throw error
  return (data ?? []) as SmpBadgeMentorNote[]
}

/** Nama + peran penulis catatan badge (mentor/admin) untuk label jujur. */
export async function fetchBadgeNoteAuthors(
  ids: string[],
): Promise<Map<string, { name: string; role: string }>> {
  const unique = [...new Set(ids.filter(Boolean))]
  if (unique.length === 0) return new Map()
  const { data, error } = await supabase
    .from('public_profiles')
    .select('id, name, role')
    .in('id', unique)
  if (error) return new Map()
  return new Map(
    ((data ?? []) as { id: string; name: string | null; role: string }[]).map((r) => [
      r.id,
      { name: r.name ?? 'Mentor', role: r.role },
    ]),
  )
}

export function badgeNoteAuthorLabel(
  author: { name: string; role: string } | undefined,
): string {
  if (!author) return 'Mentormu'
  if (author.role === 'admin') return `Admin, ${author.name}`
  if (author.role === 'founder') return `Founder, ${author.name}`
  return `Mentormu, ${author.name}`
}

/** Semua catatan mentor satu kursus (untuk UI mentor). */
export async function fetchCourseSmpBadgeMentorNotes(
  courseId: string,
): Promise<(SmpBadgeMentorNote & { student_id: string })[]> {
  const { data, error } = await supabase
    .from('smp_badge_mentor_notes')
    .select('student_id, badge_key, mentor_id, note, updated_at')
    .eq('course_id', courseId)
  if (error) throw error
  return (data ?? []) as (SmpBadgeMentorNote & { student_id: string })[]
}

/** Simpan (tulis/perbarui) catatan mentor untuk satu siswa+badge. */
export async function saveSmpBadgeMentorNote(input: {
  studentId: string
  courseId: string
  badgeKey: SmpBadgeKey
  mentorId: string
  note: string
}): Promise<void> {
  const { error } = await supabase.from('smp_badge_mentor_notes').upsert(
    {
      student_id: input.studentId,
      course_id: input.courseId,
      badge_key: input.badgeKey,
      mentor_id: input.mentorId,
      note: input.note.trim(),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'student_id,course_id,badge_key' },
  )
  if (error) throw error
}

/** Hapus catatan mentor satu siswa+badge. */
export async function deleteSmpBadgeMentorNote(input: {
  studentId: string
  courseId: string
  badgeKey: SmpBadgeKey
}): Promise<void> {
  const { error } = await supabase
    .from('smp_badge_mentor_notes')
    .delete()
    .eq('student_id', input.studentId)
    .eq('course_id', input.courseId)
    .eq('badge_key', input.badgeKey)
  if (error) throw error
}

/** Award badge semua siswa satu kursus (untuk UI mentor: catatan hanya
 *  untuk badge yang sudah diraih, migrasi 121). */
export async function fetchCourseSmpBadgeAwards(
  courseId: string,
): Promise<{ student_id: string; badge_key: SmpBadgeKey; earned_at: string }[]> {
  const { data, error } = await supabase
    .from('smp_badge_awards')
    .select('student_id, badge_key, earned_at')
    .eq('course_id', courseId)
  if (error) throw error
  return (data ?? []) as { student_id: string; badge_key: SmpBadgeKey; earned_at: string }[]
}
