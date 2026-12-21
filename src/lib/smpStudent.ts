// SINEVERSE — data bersama tampilan siswa SMP (Fase 4 Sineas Cilik).
//
// Beranda, Proyek, dan Profil siswa SMP memakai muatan yang sama:
// kursus SMP yang diambil, modul/pertemuan berurutan, tugas +
// pengumpulan, badge (Fase 3), dan pertemuan berikutnya menurut kunci
// berurutan (pertemuan terbuka setelah semua langkah pertemuan
// sebelumnya tuntas). Tanpa persentase, tanpa peringkat —
// kemajuan ditampilkan sebagai "x dari y tugas terkumpul" dan badge.
//
// Penurunan aman: sebelum migrasi 090–092 diterapkan tidak ada kursus
// SMP di server, jadi semua daftar kosong dan halaman menampilkan
// keadaan kosong yang jujur. Query yang gagal dilempar ke pemanggil
// untuk ditampilkan sebagai pemberitahuan, bukan data karangan.
import { isSmpCourse } from './jenjang'
import { computeSmpBadges } from './smpBadges'
import type { SmpBadge } from './smpBadges'
import {
  fetchAssignmentsForLessons,
  fetchCourseLessons,
  fetchCourses,
  fetchDiscussionsForLessons,
  fetchEnrollments,
  fetchLessonResourceSummaries,
  fetchModules,
  fetchSubmissions,
  supabase,
} from './supabase'
import type {
  Announcement,
  Assignment,
  Course,
  Film,
  Lesson,
  Module,
  Submission,
} from './types'
import type { ParentConsent } from './childSafety'
import { fetchCilikQuizScores } from './cilikQuiz'
import type { CilikQuizScore } from './cilikQuiz'

export interface SmpLessonState {
  lesson: Lesson
  module: Module
  /** Nomor pertemuan 1-based di dalam kursus. */
  meetingNumber: number
  assignments: Assignment[]
  /** Semua tugas pertemuan ini sudah dikumpulkan siswa. */
  submitted: boolean
  /** Tuntas SEMUA langkah (Pretest, Kenali, Video, Presentasi,
   *  Modul, Penugasan, Forum 2x, Posttest) — cermin
   *  cilik_lesson_complete server (audit 22 Des 2026). Progres,
   *  banner selesai, dan kunci pertemuan memakai ini, bukan
   *  tugas saja. */
  complete: boolean
  /** Terkunci: pertemuan sebelumnya belum tuntas semua langkah. */
  locked: boolean
}

export interface SmpCourseProgress {
  course: Course
  modules: (Module & { lessons: Lesson[] })[]
  lessonStates: SmpLessonState[]
  assignments: Assignment[]
  submissions: Submission[]
  submittedIds: Set<string>
  badges: SmpBadge[]
  /** Skor Pretest/Posttest siswa ini di kursus ini. */
  quizScores: CilikQuizScore[]
  /** Pertemuan berikutnya yang belum tuntas semua langkah dan
   *  tidak terkunci; null = semua pertemuan tuntas. */
  nextLesson: SmpLessonState | null
  submittedLessonCount: number
  /** Pertemuan tuntas semua langkah (x dari 12). */
  completedLessonCount: number
}

export interface SmpHomeData {
  progress: SmpCourseProgress[]
  /** Kursus SMP di katalog yang belum diambil siswa ini. */
  availableCourses: Course[]
}

async function loadCourseProgress(
  course: Course,
  userId: string,
  submissions: Submission[],
  quizScores: CilikQuizScore[],
): Promise<SmpCourseProgress> {
  const [mods, lessons] = await Promise.all([
    fetchModules(course.id),
    fetchCourseLessons(course.id),
  ])
  const lessonIds = lessons.map((l) => l.id)
  const [assignments, discussions, resourcesByLesson, stepRows] =
    await Promise.all([
      fetchAssignmentsForLessons(lessonIds),
      fetchDiscussionsForLessons(lessonIds).catch(() => []),
      fetchLessonResourceSummaries(lessonIds).catch(
        () => ({}) as Record<string, { kind: string; title: string; file_path?: string | null }[]>,
      ),
      (async (): Promise<{ lesson_id: string; step_key: string }[]> => {
        try {
          const { data } = await supabase
            .from('lesson_step_progress')
            .select('lesson_id,step_key')
            .eq('user_id', userId)
            .in('lesson_id', lessonIds)
          return (data ?? []) as { lesson_id: string; step_key: string }[]
        } catch {
          return []
        }
      })(),
    ])
  // Ketuntasan pertemuan = semua langkah (cermin cilik_step_done
  // server migrasi 196/212), bukan tugas saja. Draf tidak dihitung.
  const submittedIds = new Set(
    submissions.filter((s) => !s.is_draft).map((s) => s.assignment_id),
  )
  const modules = mods.map((m) => ({
    ...m,
    lessons: lessons.filter((l) => l.module_id === m.id),
  }))
  const moduleById = new Map(mods.map((m) => [m.id, m]))

  const stepsByLesson = new Map<string, Set<string>>()
  for (const r of stepRows) {
    const set = stepsByLesson.get(r.lesson_id) ?? new Set<string>()
    set.add(r.step_key)
    stepsByLesson.set(r.lesson_id, set)
  }
  const forumByLesson = new Map<string, number>()
  for (const d of discussions) {
    if (d.user_id !== userId || d.moderation_status === 'ditolak') continue
    forumByLesson.set(d.lesson_id, (forumByLesson.get(d.lesson_id) ?? 0) + 1)
  }
  const quizDone = (lessonId: string, kind: 'awal' | 'akhir') =>
    quizScores.some((q) => q.lesson_id === lessonId && q.kind === kind)

  const lessonStates: SmpLessonState[] = lessons.map((lesson, i) => {
    const lessonAssignments = assignments.filter((a) => a.lesson_id === lesson.id)
    const steps = stepsByLesson.get(lesson.id) ?? new Set<string>()
    const submitted =
      lessonAssignments.length > 0 &&
      lessonAssignments.every((a) => submittedIds.has(a.id))
    const hasVideoAjar = (resourcesByLesson[lesson.id] ?? []).some(
      (r) => r.kind === 'video' && r.file_path && r.title.startsWith('Video Bahan Ajar'),
    )
    const complete =
      quizDone(lesson.id, 'awal') &&
      steps.has('kenali') &&
      (!hasVideoAjar || steps.has('video')) &&
      steps.has('presentasi') &&
      steps.has('modul') &&
      (lessonAssignments.length === 0 || submitted) &&
      (forumByLesson.get(lesson.id) ?? 0) >= 2 &&
      quizDone(lesson.id, 'akhir')
    return {
      lesson,
      // Modul selalu ada (lesson berasal dari modul kursus ini); fallback
      // hanya menjaga tipe bila data server tidak konsisten.
      module: moduleById.get(lesson.module_id) ?? {
        id: lesson.module_id,
        course_id: course.id,
        title: 'Modul',
        order_index: 0,
        created_at: lesson.created_at,
      },
      meetingNumber: i + 1,
      assignments: lessonAssignments,
      submitted,
      complete,
      locked: false,
    }
  })
  // Kunci berurutan 12 pertemuan (kumulatif, cermin
  // smp_lesson_unlocked server): pertemuan i terkunci bila ADA
  // pertemuan sebelumnya yang belum tuntas semua langkah.
  let earlierIncomplete = false
  for (let i = 0; i < lessonStates.length; i += 1) {
    lessonStates[i].locked = earlierIncomplete
    if (!lessonStates[i].complete) earlierIncomplete = true
  }

  const nextLesson =
    lessonStates.find((s) => !s.complete && !s.locked) ?? null

  return {
    course,
    modules,
    lessonStates,
    assignments,
    submissions,
    submittedIds,
    badges: computeSmpBadges(
      modules,
      assignments,
      submittedIds,
      new Set(
        quizScores.filter((q) => q.kind === 'akhir').map((q) => q.lesson_id),
      ),
      new Set(lessonStates.filter((s) => s.complete).map((s) => s.lesson.id)),
    ),
    quizScores: quizScores.filter((q) =>
      lessons.some((l) => l.id === q.lesson_id),
    ),
    nextLesson,
    submittedLessonCount: lessonStates.filter((s) => s.submitted).length,
    completedLessonCount: lessonStates.filter((s) => s.complete).length,
  }
}

/** Kursus SMP siswa ini: yang sudah diambil (dengan progres) + yang
 *  tersedia di katalog tetapi belum diambil. */
export async function loadSmpHomeData(userId: string): Promise<SmpHomeData> {
  const [enrollments, courses, submissions] = await Promise.all([
    fetchEnrollments(userId),
    fetchCourses(),
    fetchSubmissions(userId),
  ])
  const enrolledIds = new Set(enrollments.map((e) => e.course_id))
  const smpCourses = courses.filter((c) => isSmpCourse(c))
  const enrolled = smpCourses.filter((c) => enrolledIds.has(c.id))
  const availableCourses = smpCourses.filter((c) => !enrolledIds.has(c.id))
  const quizScores = await fetchCilikQuizScores(userId).catch(() => [])
  const progress = await Promise.all(
    enrolled.map((course) => loadCourseProgress(course, userId, submissions, quizScores)),
  )
  return { progress, availableCourses }
}

/** Pengumuman untuk siswa SMP: pengumuman platform + pengumuman kursus
 *  SMP yang diambil (mekanisme pengumuman yang ada; mentor moderator /
 *  mentor kursus memakainya lewat target peserta kursus). Draf, jadwal
 *  yang belum tiba, dan yang disembunyikan tidak ditampilkan. */
export async function fetchSmpAnnouncements(
  courseIds: string[],
): Promise<Announcement[]> {
  const { data, error } = await supabase
    .from('announcements')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(10)
  if (error) throw error
  const mine = new Set(courseIds)
  const now = Date.now()
  return ((data ?? []) as Announcement[])
    .filter((a) => a.scope === 'platform' || (a.course_id !== null && mine.has(a.course_id)))
    .filter((a) => a.status !== 'draft')
    .filter((a) => !a.publish_at || new Date(a.publish_at).getTime() <= now)
    .filter((a) => !a.is_hidden)
    .slice(0, 3)
}

// ---------------------------------------------------------------------------
// Materi pertemuan SMP (seed Fase 3): Tujuan / Materi / Aktivitas
// Praktik / Tugas yang Dikumpulkan / Video. Dipecah supaya halaman
// pelajaran SMP bisa menampilkannya sebagai alur ringkas
// Tujuan → Materi → Aktivitas → Tugas → Kumpulkan. Konten yang tidak
// mengikuti pola ini jatuh utuh ke bagian Materi (tidak ada yang hilang).
// ---------------------------------------------------------------------------

export interface SmpLessonSections {
  tujuan: string | null
  materi: string
  aktivitas: string | null
  tugas: string | null
  /** Teks slot video dari konten, bila ada (penanda belum ada video). */
  videoNote: string | null
}

const SECTION_HEADINGS: { key: keyof SmpLessonSections; pattern: RegExp }[] = [
  { key: 'tujuan', pattern: /^tujuan\s*:?\s*$/i },
  { key: 'materi', pattern: /^materi\s*:?\s*$/i },
  { key: 'aktivitas', pattern: /^aktivitas(\s+praktik)?\s*:?\s*$/i },
  { key: 'tugas', pattern: /^tugas(\s+yang\s+dikumpulkan)?\s*:?\s*$/i },
  { key: 'videoNote', pattern: /^video(\s+pendamping)?\s*:?\s*$/i },
]

export function parseSmpLessonContent(content: string | null): SmpLessonSections {
  const text = (content ?? '').trim()
  const empty: SmpLessonSections = {
    tujuan: null,
    materi: text,
    aktivitas: null,
    tugas: null,
    videoNote: null,
  }
  if (!text) return { ...empty, materi: '' }

  const found: { key: keyof SmpLessonSections; start: number; bodyStart: number }[] = []
  let offset = 0
  for (const line of text.split('\n')) {
    const trimmed = line.trim()
    const heading = SECTION_HEADINGS.find((h) => h.pattern.test(trimmed))
    if (heading && !found.some((f) => f.key === heading.key)) {
      found.push({ key: heading.key, start: offset, bodyStart: offset + line.length + 1 })
    }
    offset += line.length + 1
  }
  // Pola seed selalu punya Tujuan + Materi; tanpa keduanya, tampilkan
  // konten apa adanya sebagai Materi.
  if (!found.some((f) => f.key === 'tujuan') || !found.some((f) => f.key === 'materi')) {
    return empty
  }

  const sections: SmpLessonSections = {
    tujuan: null,
    materi: '',
    aktivitas: null,
    tugas: null,
    videoNote: null,
  }
  const ordered = [...found].sort((a, b) => a.start - b.start)
  ordered.forEach((section, i) => {
    const end = i + 1 < ordered.length ? ordered[i + 1].start : text.length
    const body = text.slice(section.bodyStart, end).trim()
    if (section.key === 'materi') sections.materi = body
    else sections[section.key] = body || null
  })
  return sections
}

// ---------------------------------------------------------------------------
// Status izin tampil karya SMP (Fase 2 berlapis): privat → menunggu izin
// orang tua → izin lengkap menunggu kurasi → tampil di Etalase SMP.
// Label bahasa sederhana untuk halaman Karya.
// ---------------------------------------------------------------------------

export type SmpFilmDisplayTone = 'privat' | 'menunggu' | 'tampil' | 'ditolak'

export interface SmpFilmDisplayStatus {
  label: string
  hint: string
  tone: SmpFilmDisplayTone
}

export function smpFilmDisplayStatus(
  film: Film,
  consent: ParentConsent | null | 'belum_aktif',
): SmpFilmDisplayStatus {
  if (film.is_hidden) {
    return {
      label: 'Disembunyikan mentor moderator/admin',
      hint: 'Karya ini sedang tidak ditampilkan. Tanyakan ke mentor moderatormu bila perlu.',
      tone: 'ditolak',
    }
  }
  if (film.status === 'published' && film.visibility === 'public') {
    return {
      label: 'Tampil di Etalase SMP',
      hint: 'Izin tampil lengkap dan karya sudah dikurasi. Kerja bagus!',
      tone: 'tampil',
    }
  }
  if (film.status === 'rejected') {
    return {
      label: 'Belum bisa tampil',
      hint: film.review_note?.trim()
        ? `Catatan kurasi: ${film.review_note.trim()}`
        : 'Karya ini belum lolos kurasi. Perbaiki lalu kirim lagi bersama mentor moderator.',
      tone: 'ditolak',
    }
  }
  if (consent === 'belum_aktif') {
    return {
      label: 'Privat',
      hint: 'Karya tersimpan privat. Izin tampil publik dibuka setelah sistem persetujuan aktif.',
      tone: 'privat',
    }
  }
  if (consent?.status === 'disetujui') {
    return {
      label: 'Izin lengkap, menunggu kurasi',
      hint: 'Orang tua/wali sudah mengizinkan. Karya tampil setelah dikurasi admin.',
      tone: 'menunggu',
    }
  }
  if (consent?.status === 'menunggu') {
    return {
      label: 'Menunggu izin orang tua/wali',
      hint: 'Tautan izin tampil sudah dikirim. Karya tetap privat sampai izin diberikan.',
      tone: 'menunggu',
    }
  }
  if (consent?.status === 'ditolak' || consent?.status === 'dicabut') {
    return {
      label: 'Privat — izin tampil belum diberikan',
      hint: 'Tidak apa-apa. Karya tetap aman tersimpan privat untuk kamu dan mentor moderator.',
      tone: 'privat',
    }
  }
  return {
    label: 'Privat',
    hint: 'Hanya kamu dan mentor moderator yang bisa melihat karya ini. Buka karya untuk meminta izin tampil publik.',
    tone: 'privat',
  }
}

// ---------------------------------------------------------------------------
// Benda Wajib angkatan (migrasi 163): sumber data jujur dari tabel
// smp_benda_wajib yang diumumkan admin/mentor pengampu kursus SMP.
// Belum ada baris aktif = belum diumumkan (null) — UI menyatakan itu
// apa adanya, tidak mengarang benda. Tabel belum ada (migrasi belum
// diterapkan) juga null.
// ---------------------------------------------------------------------------

export interface SmpBendaWajib {
  id: string
  course_id: string
  benda: string
  catatan: string | null
  announced_at: string
}

export async function fetchSmpBendaWajib(
  courseId: string,
): Promise<SmpBendaWajib | null> {
  const { data, error } = await supabase
    .from('smp_benda_wajib')
    .select('id,course_id,benda,catatan,announced_at')
    .eq('course_id', courseId)
    .eq('is_active', true)
    .order('announced_at', { ascending: false })
    .limit(1)
  if (error) return null
  return ((data ?? [])[0] as SmpBendaWajib | undefined) ?? null
}
