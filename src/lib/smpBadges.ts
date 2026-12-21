// SINEVERSE — badge Sineas Cilik (Fase 3 kurikulum SMP, migrasi 092).
//
// Penilaian SMP bersifat kualitatif: rubrik 4 tingkat + badge, BUKAN
// gradebook persentase. Badge dihitung dari data yang sudah ada
// (tugas per pertemuan + pengumpulan siswa):
//   * badge modul       -> semua tugas di modul itu sudah dikumpulkan
//   * badge proyek akhir -> tugas praktik akhir (film pendek) terkumpul
// Pengumpulan dihitung per siswa: proyek akhir adalah film solo
// yang dibuat sendiri di rumah (keputusan Founder 18 Des 2026),
// supaya badge dan sertifikat penyelesaian melekat ke tiap anak.
//
// Migrasi 111 menambahkan catatan resmi perolehan (smp_badge_awards:
// tanggal diraih, ucapan selamat sekali tampil, email kabar orang
// tua) dan catatan mentor per siswa per badge. Helper ini tetap
// murni (tanpa query) supaya bisa dipakai halaman detail kursus
// (data sudah termuat) dan profil (data dimuat di sana); sinkronisasi
// award + catatan mentor ada di lib/smpBadgeAwards.
import type { Assignment, Lesson, Module } from './types'

/** Kunci badge resmi (sama dengan check constraint migrasi 111). */
export type SmpBadgeKey =
  | 'mata-film'
  | 'penulis-cerita'
  | 'juru-kamera-hp'
  | 'penyunting-hebat'
  | 'pembuat-film'
  | 'film-pertamaku-selesai'

export interface SmpBadge {
  id: string
  /** Kunci resmi badge; null untuk modul di luar daftar resmi. */
  key: SmpBadgeKey | null
  label: string
  description: string
  /** Syarat meraih badge (bahasa anak, tampil di detail badge). */
  requirement: string
  /** Catatan Founder gaya D (surat singkat) untuk badge ini. */
  founderNote?: string
  earned: boolean
  /** Gambar perisai badge (tampil saat sudah diraih). */
  image?: string
  /** Teks kemajuan sederhana, mis. "1 dari 2 tugas terkumpul". */
  progressText: string
}

/**
 * Catatan Founder gaya D — surat singkat hangat untuk tiap badge
 * (dipilih Founder 13 Des 2026). Teks Mata Film dan Film Pertamaku
 * Selesai persis seperti yang disetujui; empat lainnya ditulis
 * dengan gaya yang sama. Ditampilkan di detail badge dengan tanda
 * tangan Arif Hidayat, Founder SINEVERSE.
 */
export const SMP_BADGE_FOUNDER_NOTES: Record<SmpBadgeKey, string> = {
  'mata-film':
    'Selamat, kamu sudah menyelesaikan langkah pertama. Sebelum memegang kamera, seorang sineas belajar melihat: cahaya, gerak, dan cerita kecil di sekitarnya. Kamu sudah membuktikan bisa melakukannya. Simpan badge ini sebagai pengingat bahwa perjalanan besarmu dimulai dari mata yang mau mengamati.',
  'penulis-cerita':
    'Selamat, kamu sudah berani menulis ceritamu sendiri. Setiap film yang baik lahir dari cerita yang jujur, dan kamu sudah membuktikan punya cerita yang layak diceritakan. Terus menulis, terus berimajinasi, karena kata-katamu hari ini adalah film besarmu nanti. Kami bangga membaca langkah pertamamu sebagai penulis.',
  'juru-kamera-hp':
    'Selamat, HP di tanganmu sekarang bukan sekadar alat komunikasi, tapi kamera film. Kamu sudah belajar membuat gambar yang stabil, jelas, dan bercerita. Ingat selalu, alat terbaik adalah alat yang kamu punya dan kamu kuasai. Terus merekam dunia di sekitarmu dengan mata seorang sineas.',
  'penyunting-hebat':
    'Selamat, kamu sudah belajar seni menyusun cerita di meja editing. Memotong, merangkai, dan memberi musik yang tepat adalah pekerjaan yang tidak terlihat, tapi sangat menentukan rasa sebuah film. Kesabaranmu di tahap ini adalah tanda kamu serius berkarya. Terus asah kepekaanmu, adegan demi adegan.',
  'pembuat-film':
    'Selamat, kamu sudah melewati proses produksi film solo pertamamu. Merencanakan, syuting, dan memegang semua peran sendiri di rumah adalah pengalaman yang tidak bisa digantikan teori apa pun. Kamu sudah merasakan sendiri bagaimana sebuah film benar-benar dibuat. Simpan pengalaman ini, dan bersiaplah untuk karya berikutnya.',
  'film-pertamaku-selesai':
    'Hari ini kamu bukan lagi penonton, kamu pembuat film. Film pertamamu mungkin sederhana, tapi keberanian menyelesaikannya adalah hal yang tidak semua orang punya. Terus berkarya, terus belajar, dan jangan pernah berhenti bercerita. SINEVERSE bangga padamu.',
}

/** Nama badge per modul kursus SMP "Membuat Film Pertamaku".
 *  Modul di luar daftar ini memakai judul modulnya sendiri. */
const MODULE_BADGE_LABELS: Record<
  number,
  { key: SmpBadgeKey; label: string; description: string; requirement: string; image: string }
> = {
  1: {
    key: 'mata-film',
    label: 'Mata Film',
    description: 'Selesai Modul 1 — Mengenal Film: membaca gambar dan berkarya dengan aman.',
    requirement: 'Kumpulkan semua tugas dan kerjakan Posttest tiap pertemuan di Modul 1 — Mengenal Film.',
    image: './illustrations/badges/mata-film.svg',
  },
  2: {
    key: 'penulis-cerita',
    label: 'Penulis Cerita',
    description: 'Selesai Modul 2 — Menulis Cerita: ide, tokoh, dan cerita enam kotak.',
    requirement: 'Kumpulkan semua tugas dan kerjakan Posttest tiap pertemuan di Modul 2 — Menulis Cerita.',
    image: './illustrations/badges/penulis-cerita.svg',
  },
  3: {
    key: 'juru-kamera-hp',
    label: 'Juru Kamera HP',
    description: 'Selesai Modul 3 — Kamera HP: gambar stabil, ukuran gambar, dan suara jelas.',
    requirement: 'Kumpulkan semua tugas dan kerjakan Posttest tiap pertemuan di Modul 3 — Kamera HP.',
    image: './illustrations/badges/juru-kamera-hp.svg',
  },
  4: {
    key: 'penyunting-hebat',
    label: 'Penyunting Hebat',
    description: 'Selesai Modul 4 — Editing Dasar: memotong, menyusun, judul, dan musik aman.',
    requirement: 'Kumpulkan semua tugas dan kerjakan Posttest tiap pertemuan di Modul 4 — Editing Dasar.',
    image: './illustrations/badges/penyunting-hebat.svg',
  },
  5: {
    key: 'pembuat-film',
    label: 'Pembuat Film',
    description: 'Selesai Modul 5 — Produksi Film Solo: merencanakan, syuting di rumah, dan tampil di Etalase SMP.',
    requirement: 'Kumpulkan semua tugas dan kerjakan Posttest tiap pertemuan di Modul 5 — Produksi Film Solo.',
    image: './illustrations/badges/pembuat-film.svg',
  },
}

export const SMP_FINAL_BADGE = {
  key: 'film-pertamaku-selesai' as SmpBadgeKey,
  label: 'Film Pertamaku Selesai',
  description: 'Film solo pertamamu (1–3 menit) dan jurnal proses sudah dikumpulkan.',
  requirement: 'Selesaikan semua langkah 12 pertemuan, lalu kumpulkan film solomu (1–3 menit) beserta jurnal prosesnya.',
  image: './illustrations/badges/film-pertamaku-selesai.svg',
}

/** Daftar badge resmi untuk UI mentor (urutan perjalanan belajar). */
export const SMP_BADGE_CATALOG: { key: SmpBadgeKey; label: string; image: string }[] = [
  ...Object.values(MODULE_BADGE_LABELS).map((b) => ({
    key: b.key,
    label: b.label,
    image: b.image,
  })),
  { key: SMP_FINAL_BADGE.key, label: SMP_FINAL_BADGE.label, image: SMP_FINAL_BADGE.image },
]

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
  /** Lesson yang Posttest-nya sudah dikerjakan (skor tercatat).
   *  Badge modul = tugas terkumpul + Posttest tiap pertemuan modul
   *  dikerjakan (penilaian Kuis Seru, Arif 21 Des 2026). Bila tidak
   *  diisi, syarat lama (tugas saja) yang dipakai. */
  posttestDoneLessonIds?: ReadonlySet<string>,
  /** Lesson yang tuntas SEMUA langkah (cermin cilik_lesson_complete
   *  server). Badge Film Pertamaku Selesai hanya diraih bila film
   *  terkumpul DAN semua pertemuan tuntas (audit 22 Des 2026).
   *  Bila tidak diisi, syarat lama (film saja) yang dipakai. */
  completedLessonIds?: ReadonlySet<string>,
): SmpBadge[] {
  const sorted = [...modules].sort((a, b) => a.order_index - b.order_index)
  const badges: SmpBadge[] = sorted.map((m) => {
    const lessonIds = new Set(m.lessons.map((l) => l.id))
    const moduleAssignments = assignments.filter((a) => lessonIds.has(a.lesson_id))
    const done = moduleAssignments.filter((a) => submittedAssignmentIds.has(a.id)).length
    const total = moduleAssignments.length
    const quizTotal = m.lessons.length
    const quizDone = posttestDoneLessonIds
      ? m.lessons.filter((l) => posttestDoneLessonIds.has(l.id)).length
      : quizTotal
    const quizOk = quizDone >= quizTotal
    const named = MODULE_BADGE_LABELS[m.order_index]
    return {
      id: `modul-${m.id}`,
      key: named?.key ?? null,
      label: named?.label ?? `Selesai ${m.title}`,
      image: named?.image,
      description: named?.description ?? `Semua tugas di ${m.title} sudah dikumpulkan.`,
      requirement:
        named?.requirement ?? `Kumpulkan semua tugas di ${m.title}.`,
      founderNote: named ? SMP_BADGE_FOUNDER_NOTES[named.key] : undefined,
      earned: total > 0 && done >= total && quizOk,
      progressText:
        total === 0
          ? 'Belum ada tugas di modul ini'
          : done >= total && quizOk
            ? 'Semua tugas dan Posttest selesai'
            : `${done} dari ${total} tugas terkumpul · Posttest ${quizDone} dari ${quizTotal} pertemuan`,
    }
  })

  const finalAssignments = assignments.filter((a) => a.kind === 'final_practice')
  if (finalAssignments.length > 0) {
    const done = finalAssignments.filter((a) => submittedAssignmentIds.has(a.id)).length
    const allLessons = sorted.flatMap((m) => m.lessons)
    const completeCount = completedLessonIds
      ? allLessons.filter((l) => completedLessonIds.has(l.id)).length
      : allLessons.length
    const allComplete = allLessons.length > 0 && completeCount >= allLessons.length
    badges.push({
      id: 'proyek-akhir',
      key: SMP_FINAL_BADGE.key,
      label: SMP_FINAL_BADGE.label,
      image: SMP_FINAL_BADGE.image,
      description: SMP_FINAL_BADGE.description,
      requirement: SMP_FINAL_BADGE.requirement,
      founderNote: SMP_BADGE_FOUNDER_NOTES[SMP_FINAL_BADGE.key],
      earned: done >= finalAssignments.length && allComplete,
      progressText:
        done >= finalAssignments.length && allComplete
          ? 'Semua pertemuan tuntas, film akhir terkumpul'
          : done >= finalAssignments.length
            ? `Film terkumpul · ${completeCount} dari ${allLessons.length} pertemuan tuntas semua langkah`
            : 'Film akhir belum dikumpulkan',
    })
  }
  return badges
}
