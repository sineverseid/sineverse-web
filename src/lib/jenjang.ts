// SINEVERSE — penanda jenjang (Fase 1 Sineas Cilik, migrasi 090).
//
// Satu platform dua jalur: SMP terpisah dari SMA/SMK. Aturan tampil
// kursus untuk siswa:
//   * profiles.jenjang = 'smp'        -> hanya kursus berjenjang smp
//   * profiles.jenjang = 'sma'/'smk'  -> hanya kursus jenjang itu
//     (10 kursus lama berjenjang {sma,smk}, jadi keduanya tetap melihat
//     katalog yang sama seperti sekarang)
//   * profiles.jenjang = null         -> siswa lama belum ditandai,
//     diperlakukan Sineas Muda (perilaku sebelum ada penanda)
//   * mentor/admin                    -> semua kursus (alur kerja mereka
//     tidak berubah; jenjang_diampu mentor hanya penanda)
//
// Kursus yang sudah diambil (enrollment) TIDAK disaring di sini —
// pemanggil menampilkan Kursus Saya dari enrollment apa adanya, supaya
// siswa lama tidak kehilangan kursus yang sedang berjalan.
//
// Sebelum migrasi 090 diterapkan, courses.jenjang belum ada (undefined)
// dan profiles.jenjang juga belum ada — semua helper di bawah menurun
// ke perilaku lama persis, jadi kode ini aman terdeploy lebih dulu.
import type { Course, Jenjang, Profile } from './types'

export const JENJANG_OPTIONS: { value: Jenjang; label: string }[] = [
  { value: 'smp', label: 'SMP' },
  { value: 'sma', label: 'SMA' },
  { value: 'smk', label: 'SMK' },
]

export function isJenjang(value: unknown): value is Jenjang {
  return value === 'smp' || value === 'sma' || value === 'smk'
}

/** Sebutan tampil orangnya (keputusan Founder 13 Des 2026): siswa SMP
 *  = Sineas Cilik, siswa SMA/SMK = Sineas Muda, mentor = Mentor Sineas.
 *  Hanya sebutan tampil; role/data jenjang tidak berubah. */
export function sebutanSiswa(jenjang: Jenjang | null | undefined): string {
  return jenjang === 'smp' ? 'Sineas Cilik' : 'Sineas Muda'
}
export const SEBUTAN_MENTOR = 'Mentor Sineas'

export function jenjangLabel(value: Jenjang | null | undefined): string {
  if (value === 'smp') return 'SMP'
  if (value === 'sma') return 'SMA'
  if (value === 'smk') return 'SMK'
  return 'Belum ditandai'
}

/** Label gabungan untuk array jenjang, mis. "SMA · SMK". */
export function jenjangListLabel(values: Jenjang[] | null | undefined): string {
  const clean = (values ?? []).filter(isJenjang)
  if (clean.length === 0) return 'Belum ditandai'
  return JENJANG_OPTIONS.filter((o) => clean.includes(o.value))
    .map((o) => o.label)
    .join(' · ')
}

/** Jenjang efektif sebuah kursus. Kolom belum ada/kosong = {sma,smk}
 *  (default kolom migrasi 090 untuk kursus lama). */
export function courseJenjang(course: Course): Jenjang[] {
  const clean = (course.jenjang ?? []).filter(isJenjang)
  return clean.length > 0 ? clean : ['sma', 'smk']
}

/** Kursus Sineas Cilik murni (Fase 3 kurikulum SMP): jenjangnya memuat
 *  'smp' dan tidak memuat 'sma'/'smk'. Kursus bersama SMP+SMA kelak
 *  tidak ikut aturan SMP (rubrik kualitatif, kunci berurutan per
 *  pertemuan) karena siswa SMA/SMK di dalamnya tetap jalur lama.
 *  Kolom jenjang belum ada (migrasi 090 belum diterapkan) = bukan SMP. */
export function isSmpCourse(course: Pick<Course, 'jenjang'>): boolean {
  const clean = (course.jenjang ?? []).filter(isJenjang)
  return clean.includes('smp') && !clean.includes('sma') && !clean.includes('smk')
}

/** Bolehkan profil ini melihat kursus ini di katalog? Mentor/admin
 *  selalu boleh; siswa mengikuti jenjangnya (null = Sineas Muda) dan
 *  tidak pernah melihat kursus draf (migrasi 162; RLS courses juga
 *  menyaring, ini lapis tampilan katalognya). */
export function courseVisibleForProfile(
  course: Course,
  profile: Profile | null | undefined,
): boolean {
  if (!profile || profile.role !== 'siswa') return true
  if (course.is_published === false) return false
  const jenjang = courseJenjang(course)
  if (isJenjang(profile.jenjang)) return jenjang.includes(profile.jenjang)
  return jenjang.includes('sma') || jenjang.includes('smk')
}

export function filterCoursesForProfile(
  courses: Course[],
  profile: Profile | null | undefined,
): Course[] {
  if (!profile || profile.role !== 'siswa') return courses
  return courses.filter((c) => courseVisibleForProfile(c, profile))
}

/** Pilihan kelas per jenjang (formulir pendaftaran + edit profil). */
export const KELAS_BY_JENJANG: Record<Jenjang, string[]> = {
  smp: ['VII', 'VIII', 'IX'],
  sma: ['X', 'XI', 'XII'],
  smk: ['X', 'XI', 'XII'],
}
