// SINEVERSE — Gradebook Tahap 3: formula nilai akhir master prompt
// (keputusan Arif 21 Nov 23:18, opsi 1) + definisi skor partisipasi diskusi.
//
//   Nilai akhir = gabungan berbobot pretest, posttest, tugas mingguan,
//   tugas praktik akhir, dan partisipasi diskusi (angka bobot tidak
//   ditulis di komentar repo publik, audit keamanan 213).
//   Bobot yang sama ada di GRADEBOOK_WEIGHTS (src/lib/brand.ts) dan di
//   weights baris RPS SVS-SEM1 di DB (migrasi 015). Nilai akhir HANYA
//   berlaku bila kelima komponen wajib sudah ada nilainya: komponen
//   kosong = BELUM LENGKAP (bukan dikeluarkan lalu dinormalisasi sampai
//   bisa "lulus" dari satu komponen). Skor TIDAK PERNAH dikarang.
//
// Definisi skor partisipasi diskusi (0–100, null bila belum ada aktivitas):
//   - Hitung postingan siswa di lesson-lesson course itu (thread + balasan)
//     yang TIDAK menunggu/ditolak moderasi (sama dengan server).
//   - distinctLessons = jumlah lesson berbeda tempat siswa pernah posting.
//   - totalPosts = jumlah total postingan.
//   - skor = min(100, distinctLessons * 10 + Σ per lesson min(10, postingan lesson itu * 2))
//   P6 (audit 23 Nov 2026): kontribusi postingan DIBATASI per lesson (maks.
//   10 poin dari jumlah postingan di satu lesson) — rumus lama
//   (distinctLessons * 10 + totalPosts * 2) mencapai 100 dari satu lesson
//   saja (45 postingan), bertentangan dengan komentar ini yang bilang rumus
//   menghargai penyebaran. Contoh baru: posting 1x di masing-masing
//   10 lesson = 100. Posting 1x di 5 lesson = 60. Posting 45x di 1 lesson
//   saja = 20 (bukan 100). Skor 0 tidak pernah diberikan otomatis — siswa
//   yang belum posting sama sekali mendapat null ("belum ada nilai").
import type { GradeComponents } from './types'

export interface GradePart {
  value: number | null
  weight: number
}

/** Rata-rata, atau null bila tidak ada nilai. */
export function avgOrNull(values: number[]): number | null {
  if (values.length === 0) return null
  return values.reduce((a, b) => a + b, 0) / values.length
}

/**
 * Skor terbaik per kuis (satu kuis dihitung sekali — percobaan terbaik).
 * attempts: { quiz_id, score } dari quiz_attempts; skor null diabaikan.
 */
export function bestScoresByQuiz(
  attempts: { quiz_id: string; score: number | null }[],
): Map<string, number> {
  const best = new Map<string, number>()
  for (const a of attempts) {
    if (a.score === null) continue
    const prev = best.get(a.quiz_id)
    if (prev === undefined || a.score > prev) best.set(a.quiz_id, a.score)
  }
  return best
}

/**
 * Skor partisipasi diskusi 0–100, atau null bila siswa belum pernah
 * posting di course ini. Lihat definisi di atas.
 */
export function discussionParticipationScore(
  userPosts: { lesson_id: string; moderation_status?: string | null }[],
): number | null {
  // Sama dengan server: postingan menunggu/ditolak moderasi tidak
  // dihitung. Baris lama tanpa kolom moderation_status tetap dihitung.
  const counted = userPosts.filter(
    (p) => p.moderation_status !== 'menunggu' && p.moderation_status !== 'ditolak',
  )
  if (counted.length === 0) return null
  const perLesson = new Map<string, number>()
  for (const p of counted) {
    perLesson.set(p.lesson_id, (perLesson.get(p.lesson_id) ?? 0) + 1)
  }
  const distinctLessons = perLesson.size
  // P6: bonus jumlah postingan dibatasi 10 poin per lesson — spam di satu
  // lesson tidak lagi mengangkat skor sampai 100 sendirian.
  let postsBonus = 0
  for (const count of perLesson.values()) {
    postsBonus += Math.min(10, count * 2)
  }
  return Math.min(100, distinctLessons * 10 + postsBonus)
}

/**
 * Rata-rata berbobot sementara dari komponen yang sudah ada nilainya.
 * HANYA untuk urutan/progres internal — BUKAN nilai akhir resmi dan
 * tidak boleh ditampilkan sebagai nilai akhir/lulus selama komponen
 * wajib belum lengkap (lihat buildGradeComponents.complete).
 */
export function renormalizedFinal(parts: GradePart[]): number {
  const present = parts.filter((p) => p.value !== null)
  const totalWeight = present.reduce((a, p) => a + p.weight, 0)
  if (totalWeight <= 0) return 0
  return present.reduce((a, p) => a + (p.value as number) * p.weight, 0) / totalWeight
}

/**
 * Status kelulusan RESMI dari server (migrasi 162). Klien tidak lagi
 * menyatakan "Lulus" dari hitungan komponennya sendiri: label Lulus
 * hanya bila sertifikat course valid sudah terbit di server
 * (certificate_serial terisi). Syarat terpenuhi tetapi sertifikat belum
 * terbit ditampilkan apa adanya, bukan sebagai lulus.
 */
export interface ServerGradeStatus {
  /** Nilai akhir resmi server; null = komponen wajib belum lengkap. */
  finalGrade: number | null
  /** Nilai akhir bila semua syarat sertifikat terpenuhi, else null. */
  eligibleGrade: number | null
  /** Serial sertifikat course valid; null = belum terbit. */
  certificateSerial: string | null
  /** Skor praktik akhir resmi terendah (submission terbaru). */
  finalPracticeMin: number | null
}

export interface ServerGradeVerdict {
  label: 'Lulus' | 'Syarat lulus terpenuhi' | 'Belum lulus' | 'Belum lengkap'
  /** true hanya bila sertifikat valid sudah terbit di server. */
  passed: boolean
  detail: string | null
}

export function serverGradeVerdict(
  status: ServerGradeStatus | null | undefined,
  passingGrade: number,
): ServerGradeVerdict {
  if (!status || status.finalGrade === null) {
    return { label: 'Belum lengkap', passed: false, detail: null }
  }
  if (status.certificateSerial) {
    return {
      label: 'Lulus',
      passed: true,
      detail: 'Sertifikat kursus sudah terbit.',
    }
  }
  if (status.eligibleGrade !== null) {
    return {
      label: 'Syarat lulus terpenuhi',
      passed: false,
      detail: 'Sertifikat sedang diproses server.',
    }
  }
  if (status.finalPracticeMin !== null && status.finalPracticeMin < 70) {
    return {
      label: 'Belum lulus',
      passed: false,
      detail: `Praktik akhir ${status.finalPracticeMin} — wajib minimal 70 untuk sertifikat.`,
    }
  }
  return {
    label: 'Belum lulus',
    passed: false,
    detail:
      status.finalGrade < passingGrade
        ? `Nilai akhir di bawah ambang lulus ${passingGrade}.`
        : 'Syarat sertifikat belum terpenuhi di server.',
  }
}

/** Label komponen wajib yang masih kosong (belum dinilai/belum ada). */
export function missingGradeComponents(
  c: Pick<GradeComponents, 'pretest' | 'posttest' | 'weeklyAssignments' | 'finalPractice' | 'discussion'>,
): string[] {
  const missing: string[] = []
  if (c.pretest === null) missing.push('Pretest')
  if (c.posttest === null) missing.push('Posttest')
  if (c.weeklyAssignments === null) missing.push('Tugas mingguan')
  if (c.finalPractice === null) missing.push('Tugas praktik akhir')
  if (c.discussion === null) missing.push('Diskusi')
  return missing
}

/** Susun GradeComponents dari lima nilai komponen + ambang lulus.
 *  Lulus hanya bila semua komponen wajib lengkap DAN nilai akhir
 *  mencapai ambang. */
export function buildGradeComponents(
  c: Omit<GradeComponents, 'final' | 'passed' | 'complete'>,
  weights: {
    pretest: number
    posttest: number
    tugasMingguan: number
    tugasAkhir: number
    diskusi: number
  },
  passingGrade: number,
): GradeComponents {
  const parts = [
    { value: c.pretest, weight: weights.pretest },
    { value: c.posttest, weight: weights.posttest },
    { value: c.weeklyAssignments, weight: weights.tugasMingguan },
    { value: c.finalPractice, weight: weights.tugasAkhir },
    { value: c.discussion, weight: weights.diskusi },
  ]
  const complete = parts.every((p) => p.value !== null)
  const totalWeight = parts.reduce((a, p) => a + p.weight, 0)
  // Lengkap: nilai akhir resmi = jumlah berbobot penuh. Belum lengkap:
  // final hanya angka sementara internal (renormalisasi) untuk urutan
  // daftar; UI wajib menampilkan "Belum lengkap", bukan angka ini,
  // dan passed tidak pernah true.
  const final = complete
    ? parts.reduce((a, p) => a + (p.value as number) * p.weight, 0) / totalWeight
    : renormalizedFinal(parts)
  return {
    ...c,
    final: Math.round(final * 10) / 10,
    complete,
    passed: complete && final >= passingGrade,
  }
}
