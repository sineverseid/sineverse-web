// SINEVERSE — badge jalur SMP (Fase 3 kurikulum SMP, migrasi 092).
//
// Penilaian SMP bersifat kualitatif: rubrik 4 tingkat + badge, BUKAN
// gradebook persentase. Badge dihitung dari data yang sudah ada
// (tugas per pertemuan + pengumpulan siswa), tanpa tabel baru:
//   * badge modul       -> semua tugas di modul itu sudah dikumpulkan
//   * badge proyek akhir -> tugas praktik akhir (film pendek) terkumpul
// Pengumpulan dihitung per siswa: tugas kelompok tetap dikumpulkan
// masing-masing anggota (isi boleh sama, refleksi pribadi berbeda),
// supaya badge dan sertifikat penyelesaian melekat ke tiap anak.
//
// Helper ini murni (tanpa query) supaya bisa dipakai halaman detail
// kursus (data sudah termuat) dan profil (data dimuat di sana).
import type { Assignment, Lesson, Module } from './types'

export interface SmpBadge {
  id: string
  label: string
  description: string
  earned: boolean
  /** Gambar perisai badge (tampil saat sudah diraih). */
  image?: string
  /** Teks kemajuan sederhana, mis. "1 dari 2 tugas terkumpul". */
  progressText: string
}

/** Nama badge per modul kursus SMP "Membuat Film Pertamaku".
 *  Modul di luar daftar ini memakai judul modulnya sendiri. */
const MODULE_BADGE_LABELS: Record<number, { label: string; description: string; image: string }> = {
  1: {
    label: 'Mata Film',
    description: 'Selesai Modul 1 — Mengenal Film: membaca gambar dan berkarya dengan aman.',
    image: './illustrations/badges/mata-film.svg',
  },
  2: {
    label: 'Penulis Cerita',
    description: 'Selesai Modul 2 — Menulis Cerita: ide, tokoh, dan cerita enam kotak.',
    image: './illustrations/badges/penulis-cerita.svg',
  },
  3: {
    label: 'Juru Kamera HP',
    description: 'Selesai Modul 3 — Kamera HP: gambar stabil, ukuran gambar, dan suara jelas.',
    image: './illustrations/badges/juru-kamera-hp.svg',
  },
  4: {
    label: 'Penyunting Hebat',
    description: 'Selesai Modul 4 — Editing Dasar: memotong, menyusun, judul, dan musik aman.',
    image: './illustrations/badges/penyunting-hebat.svg',
  },
  5: {
    label: 'Pembuat Film',
    description: 'Selesai Modul 5 — Produksi Film Pendek: merencanakan, syuting, dan tampil di Etalase SMP.',
    image: './illustrations/badges/pembuat-film.svg',
  },
}

export const SMP_FINAL_BADGE = {
  label: 'Film Pertamaku Selesai',
  description: 'Film pendek kelompokmu (1–3 menit) dan jurnal proses sudah dikumpulkan.',
}

/** Label 4 tingkat rubrik SMP (bahasa anak). Nilai tersimpan 1–4. */
export const SMP_RUBRIC_LEVELS: Record<number, string> = {
  1: 'Perlu Latihan Lagi',
  2: 'Sudah Bisa',
  3: 'Bagus',
  4: 'Luar Biasa',
}

export function smpRubricLevelLabel(score: number | null | undefined): string | null {
  if (score === null || score === undefined) return null
  return SMP_RUBRIC_LEVELS[score] ?? null
}

/**
 * Hitung badge SMP satu kursus untuk satu siswa.
 * modules: modul kursus beserta lesson-nya, urut order_index.
 * assignments: semua tugas kursus.
 * submittedAssignmentIds: id tugas yang sudah dikumpulkan siswa ini.
 */
export function computeSmpBadges(
  modules: (Module & { lessons: Lesson[] })[],
  assignments: Assignment[],
  submittedAssignmentIds: ReadonlySet<string>,
): SmpBadge[] {
  const sorted = [...modules].sort((a, b) => a.order_index - b.order_index)
  const badges: SmpBadge[] = sorted.map((m) => {
    const lessonIds = new Set(m.lessons.map((l) => l.id))
    const moduleAssignments = assignments.filter((a) => lessonIds.has(a.lesson_id))
    const done = moduleAssignments.filter((a) => submittedAssignmentIds.has(a.id)).length
    const total = moduleAssignments.length
    const named = MODULE_BADGE_LABELS[m.order_index]
    return {
      id: `modul-${m.id}`,
      label: named?.label ?? `Selesai ${m.title}`,
      image: named?.image,
      description: named?.description ?? `Semua tugas di ${m.title} sudah dikumpulkan.`,
      earned: total > 0 && done >= total,
      progressText:
        total === 0
          ? 'Belum ada tugas di modul ini'
          : done >= total
            ? 'Semua tugas terkumpul'
            : `${done} dari ${total} tugas terkumpul`,
    }
  })

  const finalAssignments = assignments.filter((a) => a.kind === 'final_practice')
  if (finalAssignments.length > 0) {
    const done = finalAssignments.filter((a) => submittedAssignmentIds.has(a.id)).length
    badges.push({
      id: 'proyek-akhir',
      label: SMP_FINAL_BADGE.label,
      image: './illustrations/badges/film-pertamaku-selesai.svg',
      description: SMP_FINAL_BADGE.description,
      earned: done >= finalAssignments.length,
      progressText:
        done >= finalAssignments.length
          ? 'Film akhir terkumpul'
          : 'Film akhir belum dikumpulkan',
    })
  }
  return badges
}
