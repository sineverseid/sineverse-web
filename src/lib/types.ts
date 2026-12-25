// SINEVERSE, shared row types.
// Migrasi 001–011 sudah diterapkan live (67 tabel). Tipe di bawah ini
// mencerminkan skema live; UI tetap menurun dengan aman bila sebuah
// tabel atau kolom tidak ada (lihat guarded.ts).
// Never invent rows: pages render only what Supabase returns.

export type Role = 'siswa' | 'mentor' | 'admin' | 'founder'

/** Jenjang pendidikan (Fase 1 Sineas Cilik, migrasi 090). Satu platform dua
 *  jalur: SMP terpisah dari SMA/SMK. profiles.jenjang null = siswa lama
 *  yang belum ditandai — diperlakukan sebagai Sineas Muda seperti
 *  sebelum ada penanda jenjang. */
export type Jenjang = 'smp' | 'sma' | 'smk'

export interface Profile {
  id: string
  email: string | null
  name: string | null
  role: Role
  photo_url: string | null
  phone: string | null
  city: string | null
  bio?: string | null
  birth_date?: string | null
  gender?: string | null
  address?: string | null
  /** Migrasi 010, data pendaftaran artefak (jalur Anggota). */
  school?: string | null
  kelas?: string | null
  /** Migrasi 027, pendaftaran Siswa & Mentor. */
  username?: string | null
  province?: string | null
  regency?: string | null
  school_id?: string | null
  terms_agreed_at?: string | null
  /** Migrasi 090 (Fase 1 Sineas Cilik): jenjang siswa. null = belum ditandai
   *  (siswa lama, Sineas Muda). Mentor/admin tidak memakai kolom ini. */
  jenjang?: Jenjang | null
  /** Migrasi 090: jenjang yang diampu mentor. null = belum ditandai;
   *  penanda saja, tidak mengubah alur klaim mengampu. */
  jenjang_diampu?: Jenjang[] | null
  // Migration 005 (Crew Finder), public-safe fields only; never email.
  skills?: string[] | null
  interests?: string[] | null
  availability?: string | null
  is_open_to_crew?: boolean | null
  /** Migrasi 166: tour guide selesai/dilewati. null = akun baru. */
  tour_completed_at?: string | null
  created_at: string
}

export interface Course {
  id: string
  title: string
  description: string | null
  category: string | null
  level: string | null
  mentor_id: string | null
  cover_url: string | null
  created_at: string
  /** Ada kode akses? Kode itu sendiri tidak pernah dikirim ke client
   *  (migrasi 121: cek lewat RPC verify_course_enrollment_key). */
  has_enrollment_key?: boolean
  /** Pengguna saat ini mentor pendamping kursus ini (course_teachers). */
  is_co_teacher?: boolean
  passing_grade?: number | null
  /** 013: mode akses section — 'direct' (bawaan, semua section terbuka)
   *  atau 'sequential' (Section 2 terkunci sampai Section 1 selesai).
   *  Opsional karena baris yang diambil sebelum migrasi 013 diterapkan
   *  belum punya kolom ini. */
  access_mode?: 'direct' | 'sequential' | null
  /** Migrasi 090 (Fase 1 Sineas Cilik): jenjang yang boleh melihat/mengambil
   *  kursus ini. Kursus lama terisi {sma,smk} oleh default kolom. Kolom
   *  belum ada (migrasi belum diterapkan) = undefined, diperlakukan
   *  sebagai {sma,smk} — perilaku lama persis. */
  jenjang?: Jenjang[] | null
  /** Migrasi 128: draf mentor belum tayang (false) sampai admin
   *  menerbitkan; kursus lama true. */
  is_published?: boolean | null
}

export interface Module {
  id: string
  course_id: string
  title: string
  order_index: number
  created_at: string
  is_published?: boolean | null
  release_label?: string | null
}

/** Isi ringkas Sineas Cilik yang diisi mentor (lessons.mentor_content
 *  jsonb). Siswa membaca ini lebih dulu; kosong = teks bawaan platform. */
export interface MentorContent {
  headline?: string | null
  core?: string | null
  mission?: string | null
  note?: string | null
  forum?: string | null
  goal?: string | null
}

export interface Lesson {
  id: string
  module_id: string
  title: string
  order_index: number
  video_url: string | null
  content: string | null
  /** Materi ringkas dari mentor (Sineas Cilik). Belum ada kolom = undefined. */
  mentor_content?: MentorContent | null
  created_at: string
  lesson_code?: string | null
  /** Tanggal + jam penutupan forum diskusi pertemuan ini (migrasi 087,
      D24.14). null = forum tidak punya tenggat penutupan. */
  closes_at?: string | null
}

export interface Enrollment {
  id: string
  user_id: string
  course_id: string
  enrolled_at: string
}

export type LessonProgressStatus = 'not_started' | 'in_progress' | 'completed'

export interface LessonProgress {
  id: string
  user_id: string
  lesson_id: string
  status: LessonProgressStatus
  completed_at: string | null
  started_at?: string | null
}

export interface Assignment {
  id: string
  lesson_id: string
  title: string
  description: string | null
  max_score: number
  created_at: string
  // due_date + rubric ditambahkan migrasi 009 (diterapkan live 21 Nov 2026).
  // Opsional: tugas lama yang dibuat sebelum 009 bernilai null.
  due_date?: string | null
  rubric?: string | null
  // kind ditambahkan migrasi 015 (Tahap 3): 'weekly' (default) atau
  // 'final_practice' (tugas praktik akhir di gradebook).
  // Opsional: tugas lama yang dibuat sebelum 015 dibaca sebagai 'weekly'.
  kind?: AssignmentKind
  /** Migrasi 150: tugas mingguan = proyek kecil nyata, wajib bukti karya. */
  mini_project?: boolean
  /** Migrasi 162: false = tugas data uji/arsip, tidak dihitung nilai
   *  akhir/gradebook dan tidak tampil ke siswa. Belum ada kolom = true. */
  counts_toward_grade?: boolean
  /** Migrasi 163 (audit Sineas Cilik): bukti yang wajib dikumpulkan.
   *  'teks' = jawaban teks cukup; selain itu tugas foto/video tidak
   *  bisa dikumpulkan teks saja (UI + trigger server). Kolom belum
   *  ada = undefined, dibaca sebagai 'teks'. */
  evidence_kind?: 'teks' | 'foto' | 'video' | 'foto_atau_video' | 'file_atau_tautan'
}

/** Jenis tugas (migrasi 015). */
export type AssignmentKind = 'weekly' | 'final_practice'

export interface Submission {
  id: string
  assignment_id: string
  user_id: string
  content: string | null
  file_url: string | null
  score: number | null
  feedback: string | null
  submitted_at: string
  graded_at: string | null
  /** Migrasi 009: draf tidak dihitung terkumpul (progres/kunci SMP). */
  is_draft?: boolean | null
}

// --- 014: rubrik terstruktur + pengiriman multi-file ------------------------
// Kolom mengikuti supabase/migrations/014_academy_stage2.sql verbatim.
// submissions.feedback tetap dipakai untuk umpan balik (tidak ada tabel
// submission_feedback); submissions.file_url tetap file pertama/legacy.
export interface AssignmentRubric {
  id: string
  assignment_id: string
  title: string
  created_at: string
}

export interface RubricCriterion {
  id: string
  rubric_id: string
  title: string
  description: string | null
  max_score: number
  order_index: number
  created_at: string
}

export interface RubricScore {
  id: string
  submission_id: string
  criterion_id: string
  score: number
  created_at: string
}

export interface SubmissionFile {
  id: string
  submission_id: string
  file_path: string
  file_name: string
  file_size: number | null
  uploaded_at: string
}

/** Rubrik sebuah tugas beserta kriterianya (migrasi 014). */
export interface RubricWithCriteria {
  rubric: AssignmentRubric
  criteria: RubricCriterion[]
}

export interface Quiz {
  id: string
  lesson_id: string
  title: string
  passing_score: number
  created_at: string
  // max_attempts ditambahkan migrasi 009 (NULL = tanpa batas). Komentar
  // lama yang menyebut quizzes tidak punya kolom ini sudah basi.
  max_attempts?: number | null
  // kind ditambahkan migrasi 015 (Tahap 3): 'quiz' (default), 'pretest',
  // atau 'posttest'. Opsional: kuis lama yang dibuat sebelum 015 dibaca
  // sebagai 'quiz' (pakai q.kind ?? 'quiz' di pemakaian).
  kind?: QuizKind
  /** Migrasi 162: true = kuis arsip, tidak tampil/bisa dikerjakan siswa. */
  is_archived?: boolean
}

/** Jenis kuis (migrasi 015). */
export type QuizKind = 'quiz' | 'pretest' | 'posttest'

/** Kelas live terjadwal untuk satu course (migrasi 015, Tahap 3). */
export interface LiveClass {
  id: string
  course_id: string
  title: string
  scheduled_at: string | null
  meet_url: string | null
  created_by: string | null
  created_at: string
}

/**
 * Pengakuan Kelas Daring tersimpan (migrasi 164): siswa sudah membuka
 * tautan / mencatat jadwal kelas live untuk satu lesson tertentu.
 * Kelas live sendiri level course (tanpa lesson_id), tetapi langkah
 * "Tautan Kelas Daring" ada di tiap lesson, jadi pengakuannya dicatat
 * per (siswa, lesson, kelas live) — mengakui di Pertemuan 1 tidak
 * membuka langkah yang sama di Pertemuan 2.
 */
export interface LiveClassAcknowledgement {
  id: string
  user_id: string
  lesson_id: string
  live_class_id: string
  acknowledged_at: string
}

/**
 * Komponen nilai akhir satu course (Tahap 3, formula master prompt).
 * null = komponen belum ada nilainya (belum ada pretest/posttest/tugas
 * yang dinilai, atau belum ada aktivitas diskusi) — ditampilkan
 * "belum ada nilai" dan dikeluarkan dari perhitungan (renormalisasi).
 */
export interface GradeComponents {
  pretest: number | null
  posttest: number | null
  weeklyAssignments: number | null
  finalPractice: number | null
  discussion: number | null
  /** Nilai akhir resmi hanya bila complete; bila belum lengkap ini
   *  angka sementara internal dan tidak ditampilkan sebagai nilai akhir. */
  final: number
  /** Semua komponen wajib sudah ada nilainya. */
  complete: boolean
  /** Hanya true bila complete dan nilai akhir mencapai ambang lulus. */
  passed: boolean
}

// --- D25: Grade Book per course (pilot pola Mentari, migrasi 088) ---------
// Satu baris agregat per aktivitas, per peserta. `done`/`total` = jumlah
// lesson yang selesai / yang punya konten itu; `avg` = rata-rata skor
// terbaik PER LESSON (null bila belum ada nilai). Tanpa kolom NIM
// (keputusan Arif 28 Nov 2026: peserta tetap Provinsi/Sekolah, tanpa NIS).
export interface GradeBookActivity {
  done: number
  total: number
  avg: number | null
}

export interface GradeBookParticipant {
  user_id: string
  name: string | null
  province: string | null
  regency: string | null
  school: string | null
  pretest: GradeBookActivity
  posttest: GradeBookActivity
  tugas: GradeBookActivity & { avg_weekly: number | null; avg_final: number | null }
  forum: GradeBookActivity & { posts: number; discussion_score: number | null }
  kuesioner: { done: number; total: number }
  materi: { done: number; total: number }
  /** Migrasi 162: status resmi dari server. Opsional agar halaman tetap
   *  jalan sebelum migrasi diterapkan — tanpa field ini status tidak
   *  pernah dinyatakan lulus. */
  final_grade?: number | null
  eligible_grade?: number | null
  certificate_serial?: string | null
  final_practice_min?: number | null
}

export interface CourseGradeBook {
  course_id: string
  course_title: string
  lessons_total: number
  /** "all" = admin/mentor pengampu (semua peserta); "self" = siswa (diri sendiri). */
  viewer_scope: 'all' | 'self'
  /** Jumlah kelas live terjadwal di course ini (kehadiran VCON tidak tercatat). */
  vcon_scheduled: number
  participants: GradeBookParticipant[]
}

export interface QuizQuestion {
  id: string
  quiz_id: string
  kind: 'mc' | 'true_false' | 'short'
  question: string
  options: string[] | null
  explanation: string | null
  order_index: number
  created_at: string
  // correct_answer is NEVER present here: students load questions only
  // via the get_quiz_questions() RPC, which omits it.
}

export interface QuizAttempt {
  id: string
  quiz_id: string
  user_id: string
  score: number | null
  answers: unknown
  attempted_at: string
  /** Durasi pengerjaan attempt ini, detik (migrasi 087, D24.14).
      null = attempt lama tanpa durasi tercatat — UI menampilkan "—". */
  duration_seconds?: number | null
}

/**
 * Kuesioner evaluasi mentor per pertemuan (migrasi 084, pilot Mentari).
 * Satu kuesioner per lesson; 10 pernyataan Ya/Tidak (referensi Mentari
 * "Kuesioner Pertemuan 18"). Instrumen ini menilai MENTOR, bukan materi.
 */
export interface Questionnaire {
  id: string
  lesson_id: string
  title: string
  created_at: string
}

/** Jenis pertanyaan kuesioner (migrasi 084): hanya 'yes_no'. */
export type QuestionnaireQuestionKind = 'yes_no'

export interface QuestionnaireQuestion {
  id: string
  questionnaire_id: string
  kind: QuestionnaireQuestionKind
  question: string
  options: unknown
  order_index: number
  created_at: string
}

export interface QuestionnaireResponse {
  id: string
  questionnaire_id: string
  user_id: string
  /** Peta {question_id: boolean} — Ya = true, Tidak = false. */
  answers: Record<string, boolean>
  submitted_at: string
}

export interface CompetencyExam {
  id: string
  course_id: string | null
  title: string
  description: string | null
  passing_score: number
  max_attempts: number | null
  created_by: string | null
  created_at: string
}

export interface ExamAttempt {
  id: string
  exam_id: string
  user_id: string
  score: number | null
  passed: boolean | null
  attempted_at: string
}

export interface Discussion {
  id: string
  lesson_id: string
  user_id: string
  parent_id: string | null
  body: string
  created_at: string
  is_pinned?: boolean | null
  is_resolved?: boolean | null
  accepted_answer_id?: string | null
  // (D26) Role penulis (profiles.role) untuk badge peran forum —
  // siswa = "Siswa", mentor = "Mentor", admin = "Admin".
  author?: { name: string | null; photo_url: string | null; role?: Role | null } | null
  // 091 (Fase 2 SMP): pra-moderasi diskusi siswa SMP.
  moderation_status?: 'menunggu' | 'disetujui' | 'ditolak'
}

/**
 * Lampiran gambar/file di satu postingan diskusi (migrasi 086, pilot
 * Mentari). Satu lampiran per postingan di pilot. Gambar tampil inline di
 * kartu postingan; file lain tampil sebagai tautan unduh. `url` diisi
 * client-side dari getPublicUrl (bukan kolom tabel).
 */
export interface DiscussionAttachment {
  id: string
  discussion_id: string
  file_path: string
  file_name: string
  mime_type: string | null
  size_bytes: number | null
  created_at: string
  url?: string
}

export interface DiscussionReaction {
  id: string
  discussion_id: string
  user_id: string
  kind: string
  created_at: string
}

export interface DiscussionReport {
  id: string
  discussion_id: string
  reporter_id: string
  reason: string | null
  status: 'open' | 'resolved' | 'dismissed'
  resolved_by: string | null
  resolved_at: string | null
  created_at: string
}

export interface LessonResource {
  id: string
  lesson_id: string
  kind: 'reading' | 'image' | 'pdf' | 'video' | 'file' | 'link'
  title: string
  url: string | null
  body: string | null
  /** Path objek di bucket lesson-resources (migrasi 062); null bila hanya URL. */
  file_path?: string | null
  created_at: string
}

export interface RpsWeek {
  week: number
  topic: string
  course?: string
  activity?: string
}

export interface Rps {
  code: string
  title: string
  description: string | null
  // Tahap 3 (migrasi 015): pretest / posttest / tugas_mingguan /
  // tugas_akhir / diskusi. Semua kunci opsional: baris RPS lama hanya
  // punya kuis/tugas/ujian, dan kode lama (RpsPage pra-Tahap 3) masih
  // menyusun { kuis, tugas, ujian } — type ini harus menerima keduanya
  // sampai deploy Tahap 3 selesai. Pembaca memakai ?? fallback.
  weights: {
    pretest?: number
    posttest?: number
    tugas_mingguan?: number
    tugas_akhir?: number
    diskusi?: number
    kuis?: number
    tugas?: number
    ujian?: number
  }
  passing_grade: number
  weeks: RpsWeek[]
}

export interface Certificate {
  id: string
  user_id: string
  // 024: NULL untuk sertifikat academy/event (tidak punya course).
  course_id: string | null
  type: 'course' | 'exam' | 'work' | 'mentor' | 'academy' | 'event'
  serial: string
  score: number | null
  // Judul spesifik sertifikat bila server menyimpannya (mis. nama ujian
  // kompetensi pada tipe 'exam'). Opsional: baris lama / select sebelum
  // kolomnya ada tidak mengembalikannya; pembaca harus defensif
  // (fallback program_name / note).
  title?: string | null
  // 023: alasan apresiasi pada sertifikat mentor (null untuk jenis lain).
  // Pada tipe 'exam' server dapat menyimpan nama ujian di sini.
  note: string | null
  issued_at: string
  // 024 (Sistem Validasi Sertifikat): hash SHA-256 dari token acak
  // 32 byte — hash inilah yang dibawa URL verifikasi (?token=<hash>);
  // token mentah tidak pernah disimpan. status 'valid' default.
  verification_token_hash: string | null
  status: 'valid' | 'revoked' | 'inactive'
  revoked_at: string | null
  revocation_reason: string | null
  issued_by: string | null
  recipient_name_snapshot: string | null
  program_name: string | null
  achievement_description: string | null
  event_id: string | null
  project_id: string | null
  pdf_storage_path: string | null
  // Ujian kompetensi / kompetisi asal sertifikat (batas lulus, kategori).
  exam_id?: string | null
  competition_id?: string | null
  // 123: sertifikat kelulusan Sineas Muda — snapshot transkrip nilai,
  // rata-rata akhir, dan tanda tangan digital Founder.
  graduation_transcript?: GraduationTranscript | null
  final_average?: number | null
  founder_signed_by?: string | null
  founder_signed_at?: string | null
  // 127: sertifikat mentor berbasis KPI — snapshot angka KPI saat terbit
  // + periode mengampu nyata (bukan Jan–Des tahun terbit).
  mentor_kpi?: import('./mentorKpi').MentorKpi | null
  period_start?: string | null
  period_end?: string | null
}

export interface GraduationTranscriptRow {
  course: string
  mentor: string
  grade: number | null
  status: string
  certificate_serial?: string | null
}

export interface GraduationTranscript {
  rows: GraduationTranscriptRow[]
  required: number
  completed: number
  final_average: number | null
  distinction: boolean
  generated_at?: string
}

/** 024: satu baris riwayat perubahan status sertifikat (audit log). */
export interface CertificateAuditLog {
  id: string
  certificate_id: string
  action: string
  performed_by: string | null
  previous_status: string | null
  new_status: string | null
  notes: string | null
  created_at: string
}

/** 024: hasil verifikasi publik dari RPC verify_certificate_by_token /
 *  verify_certificate_by_serial — hanya kolom yang aman untuk publik. */
export interface VerificationResult {
  serial: string
  type: Certificate['type']
  status: 'valid' | 'revoked' | 'inactive'
  issued_at: string
  revoked_at: string | null
  revocation_reason: string | null
  recipient_name: string | null
  course_id: string | null
  course_title: string | null
  program_name: string | null
  score: number | null
  note: string | null
  achievement_description: string | null
  event_name: string | null
  verification_token_hash: string | null
}

// --- 004: Community / Schools / Clubs --------------------------------------
export interface Community {
  id: string
  name: string
  description: string | null
  cover_url: string | null
  created_by: string | null
  is_approved: boolean
  // 011: apakah community sedang mencari pembimbing/mentor.
  // Opsional karena baris yang diambil sebelum migrasi 011 diterapkan
  // belum punya kolom ini (select * tidak mengembalikannya).
  seeking_mentor?: boolean
  // 063 (Fase 2): ruang resmi Student Community — paling banyak satu
  // komunitas yang ditandai. Opsional karena kolom belum ada sebelum
  // migrasi 063 diterapkan.
  is_student_community?: boolean
  // 091 (Fase 2 SMP): komunitas tertutup satu sekolah SMP.
  school_id?: string | null
  jenjang?: Jenjang | null
  is_smp_school_community?: boolean
  // 097 (SMP terbuka): satu komunitas nasional pelajar SMP Indonesia.
  is_smp_national_community?: boolean
  created_at: string
}

export interface CommunityMember {
  id: string
  community_id: string
  user_id: string
  role: string
  created_at: string
}

export interface CommunityProposal {
  id: string
  name: string
  description: string | null
  proposer_id: string
  status: 'pending' | 'approved' | 'rejected'
  decided_by: string | null
  created_at: string
}

export interface CommunityPost {
  id: string
  community_id: string
  user_id: string
  body: string
  is_pinned: boolean
  created_at: string
  // 063 (Fase 2): judul opsional, kategori (11 nama di
  // STUDENT_COMMUNITY_CATEGORIES), lampiran di bucket privat
  // community-post-files, dan id anggota yang disebut (@mention).
  // Semua opsional: baris sebelum 063 belum punya kolom-kolom ini.
  title?: string | null
  category?: string | null
  attachment_path?: string | null
  attachment_name?: string | null
  attachment_type?: string | null
  mentioned_user_ids?: string[]
  // 070 (Fase 6): disembunyikan admin/mentor berwenang; bukan-admin
  // tidak melihat baris ini (RLS), admin melihat dengan lencana.
  is_hidden?: boolean
  hidden_by?: string | null
  hidden_at?: string | null
  // 091 (Fase 2 SMP): pra-moderasi komentar siswa SMP.
  moderation_status?: 'menunggu' | 'disetujui' | 'ditolak'
  author?: { name: string | null; photo_url: string | null; role?: string | null } | null
}

export interface CommunityPostReply {
  id: string
  post_id: string
  user_id: string
  body: string
  created_at: string
  // 063 (Fase 2): parent_id = balasan atas balasan (null = balasan
  // langsung ke postingan); mentioned_user_ids untuk @mention.
  parent_id?: string | null
  mentioned_user_ids?: string[]
  // 070 (Fase 6): lihat CommunityPost.
  is_hidden?: boolean
  hidden_by?: string | null
  hidden_at?: string | null
  moderation_status?: 'menunggu' | 'disetujui' | 'ditolak'
  author?: { name: string | null; photo_url: string | null; role?: string | null } | null
}

export interface School {
  id: string
  name: string
  city: string | null
  description: string | null
  is_verified: boolean
  created_by: string | null
  created_at: string
  /** Migrasi 027: NPSN + wilayah referensi. */
  npsn?: string | null
  province?: string | null
  regency?: string | null
  /** Migrasi 032: alamat jalan dari sumber referensi (alamat_jalan). */
  address?: string | null
  /** Migrasi 090 (Fase 1 Sineas Cilik): jenjang sekolah. null = belum
   *  ditandai (direktori lama diisi dari awalan nama oleh migrasi). */
  jenjang?: Jenjang | null
}

/** Migrasi 027: pengajuan sekolah manual (nama tidak ada di referensi). */
export interface SchoolSubmission {
  id: string
  user_id: string
  name: string
  npsn: string | null
  province: string | null
  regency: string | null
  status: 'pending' | 'approved' | 'rejected'
  decision_note: string | null
  decided_by: string | null
  decided_at: string | null
  school_id: string | null
  /** Migrasi 090: jenjang sekolah yang diajukan (dari pendaftaran siswa). */
  jenjang?: Jenjang | null
  created_at: string
}

/** Migrasi 027: referensi wilayah (seed-ref-wilayah.sql). */
export interface RefProvince {
  code: string
  name: string
}

export interface RefRegency {
  code: string
  province_code: string
  name: string
  kind: 'kabupaten' | 'kota'
}

export interface SchoolMember {
  id: string
  school_id: string
  user_id: string
  created_at: string
}

export interface FilmClub {
  id: string
  school_id: string | null
  name: string
  description: string | null
  created_by: string | null
  created_at: string
  // Migrasi 173: label jujur direktori ekskul & karya film.
  category?: 'terverifikasi' | 'menunggu_konfirmasi' | 'pernah_berkarya' | null
  school_name?: string | null
  region?: string | null
  evidence_year?: string | null
}

export interface ClubMember {
  id: string
  club_id: string
  user_id: string
  created_at: string
}

export interface ClubActivity {
  id: string
  club_id: string
  title: string
  description: string | null
  starts_at: string | null
  created_by: string | null
  created_at: string
}

// --- 005: Projects / Crew Finder -------------------------------------------
export type ProjectAccessMode = 'open' | 'approval' | 'invite_only'
export type ProjectTaskStatus = 'rencana' | 'dikerjakan' | 'tinjauan' | 'selesai'

export interface Project {
  id: string
  title: string
  description: string | null
  owner_id: string
  access_mode: ProjectAccessMode
  template: string | null
  school_id: string | null
  club_id: string | null
  status: string
  created_at: string
}

export interface ProjectMember {
  id: string
  project_id: string
  user_id: string
  role: string | null
  permissions: Record<string, unknown> | null
  created_at: string
}

export interface ProjectInvite {
  id: string
  project_id: string
  inviter_id: string
  invitee_id: string
  status: 'pending' | 'accepted' | 'declined'
  created_at: string
}

export interface ProjectJoinRequest {
  id: string
  project_id: string
  user_id: string
  message: string | null
  status: 'pending' | 'approved' | 'rejected'
  decided_by: string | null
  created_at: string
}

export interface ProjectMilestone {
  id: string
  project_id: string
  title: string
  description: string | null
  due_date: string | null
  is_done: boolean
  order_index: number
  created_at: string
}

export interface ProjectTask {
  id: string
  project_id: string
  milestone_id: string | null
  title: string
  description: string | null
  status: ProjectTaskStatus
  priority: string | null
  due_date: string | null
  assignee_id: string | null
  order_index: number
  created_at: string
}

export interface ProjectFile {
  id: string
  project_id: string
  kind: 'reference' | 'storyboard' | 'shot_list' | 'production' | 'other'
  title: string
  url: string | null
  uploaded_by: string | null
  created_at: string
}

export interface ProjectUpdate {
  id: string
  project_id: string
  user_id: string
  body: string
  created_at: string
}

export interface ProjectTemplate {
  id: string
  slug: string
  title: string
  description: string | null
  stages: unknown
  is_system: boolean
  created_at: string
}

// --- 006: Showcase / Portfolio / Library ------------------------------------
export interface Film {
  id: string
  title: string
  description: string | null
  owner_id: string
  school_id: string | null
  trailer_url: string | null
  film_url: string | null
  poster_url: string | null
  visibility: 'public' | 'private'
  show_school: boolean
  status: 'draft' | 'published' | 'rejected'
  // 011: penilaian admin saat film ditolak (null bila belum dinilai).
  // Opsional karena baris yang diambil sebelum migrasi 011 diterapkan
  // belum punya kolom-kolom ini.
  reviewed_by?: string | null
  review_note?: string | null
  reviewed_at?: string | null
  // 091 (Fase 2 SMP): disembunyikan mentor moderator/admin.
  is_hidden?: boolean
  /** 093 (Fase 4 SMP): jenjang pemilik karya. null/undefined = karya
   *  lama belum ditandai (Sineas Muda). Etalase SMP hanya 'smp';
   *  etalase umum menyaring 'smp' keluar. */
  jenjang?: Jenjang | null
  created_at: string
}

export interface FilmReview {
  id: string
  film_id: string
  user_id: string
  rating: number
  body: string | null
  created_at: string
  author?: { name: string | null } | null
}

export interface PortfolioItem {
  id: string
  user_id: string
  kind: 'work' | 'role' | 'skill' | 'course' | 'certificate' | 'achievement'
  title: string
  description: string | null
  film_id: string | null
  course_id: string | null
  certificate_id: string | null
  visibility: 'public' | 'members' | 'community' | 'private'
  created_at: string
}

export interface LibraryItem {
  id: string
  title: string
  category: string | null
  body: string | null
  source_url: string | null
  legal_basis: string | null
  attribution: string | null
  usage_limits: string | null
  image_url: string | null
  attachment_url: string | null
  attachment_name: string | null
  template_url: string | null
  template_name: string | null
  example_url: string | null
  example_name: string | null
  example_pdf_url: string | null
  example_pdf_name: string | null
  created_at: string
}

export interface LibraryBookmark {
  id: string
  library_item_id: string
  user_id: string
  created_at: string
}

// --- 007: Events / Competitions ---------------------------------------------
export interface SineEvent {
  id: string
  title: string
  description: string | null
  kind: 'internal' | 'external'
  organizer: string | null
  official_link: string | null
  starts_at: string | null
  ends_at: string | null
  location: string | null
  capacity: number | null
  // Migrasi 031 (belum diterapkan): URL publik poster acara di bucket
  // event-posters. null = acara belum punya poster (placeholder tampil).
  // Baris yang diambil sebelum migrasi 031 tidak punya kunci ini
  // (undefined) dan diperlakukan sama seperti null.
  poster_url: string | null
  created_by: string | null
  created_at: string
}

export interface EventSession {
  id: string
  event_id: string
  title: string
  starts_at: string | null
  ends_at: string | null
  description: string | null
  order_index: number
  created_at: string
}

export interface EventRegistration {
  id: string
  event_id: string
  user_id: string
  attended: boolean
  created_at: string
}

export type CompetitionStatus = 'draft' | 'dibuka' | 'penjurian' | 'selesai'

export interface Competition {
  id: string
  title: string
  description: string | null
  status: CompetitionStatus
  deadline: string | null
  categories: string[] | null
  criteria: { name: string; weight: number }[] | null
  created_by: string | null
  created_at: string
  /** Migrasi 094 (Fase 6 Sineas Cilik): kategori jenjang kompetisi.
   *  ['smp'] = kategori Film Pendek SMP, ['sma','smk'] = SMA/SMK,
   *  null/absen = kompetisi lama era SMA/SMK. */
  jenjang?: Jenjang[] | null
}

/** Migrasi 094 (Fase 6 Sineas Cilik): arsip minat sekolah dari formulir
 *  publik lama /smp. Model itu sudah dicabut (Fase 7) — dukungan
 *  sekolah bukan syarat. Hanya admin yang bisa membaca barisnya. */
export type SchoolPartnerInterestStatus =
  | 'baru'
  | 'dihubungi'
  | 'pilot'
  | 'selesai'
  | 'tidak_lanjut'

export interface SchoolPartnerInterest {
  id: string
  school_name: string
  city: string
  contact_name: string
  contact_role: string | null
  email: string
  phone: string | null
  estimated_students: number | null
  message: string | null
  status: SchoolPartnerInterestStatus
  admin_note: string | null
  created_at: string
  updated_at: string
}

export interface CompetitionSubmission {
  id: string
  competition_id: string
  user_id: string
  film_id: string | null
  link: string | null
  category: string | null
  copyright_consent: boolean
  usage_consent: boolean
  status: string
  created_at: string
}

export interface CompetitionScore {
  id: string
  submission_id: string
  judge_id: string
  criterion: string
  score: number | null
  comment: string | null
  created_at: string
}

export interface CompetitionWinner {
  id: string
  competition_id: string
  submission_id: string
  category: string | null
  rank: number | null
  created_at: string
}

// --- 008: Mentor / Admin / Growth / Notifications ---------------------------
export interface OfficeHour {
  id: string
  mentor_id: string
  title: string
  starts_at: string | null
  ends_at: string | null
  capacity: number | null
  created_at: string
}

export interface OfficeHourBooking {
  id: string
  office_hour_id: string
  user_id: string
  status: 'booked' | 'cancelled'
  created_at: string
}

export interface CourseClaim {
  id: string
  course_id: string
  mentor_id: string
  status: 'pending' | 'approved' | 'rejected'
  decided_by: string | null
  // Alasan penolakan (migrasi 022) — terlihat oleh mentor yang ditolak.
  decision_note: string | null
  created_at: string
}

export interface MentorApplication {
  id: string
  user_id: string
  /** Migrasi 027: multi-pilih (dulu satu bidang teks bebas). */
  expertise: string[] | null
  experience: string | null
  portfolio_link: string | null
  status: 'pending' | 'approved' | 'rejected' | 'revision_required'
  decided_by: string | null
  created_at: string
  /** Migrasi 027: 6 info lamaran mentor (master prompt §2). */
  profession?: string | null
  reason?: string | null
  volunteer_agreed?: boolean | null
  /** Migrasi 033: sekolah/institusi afiliasi mentor (opsional, teks bebas). */
  affiliation?: string | null
  decision_note?: string | null
  decided_at?: string | null
  /** Migrasi 222: formulir lengkap A-J. */
  detail?: Record<string, string | string[]> | null
}

/** Nilai formulir mentor (dipakai MentorApplicationForm + submitMentorApplication). */
export interface MentorApplicationInput {
  profession: string
  expertise: string[]
  experience: string
  portfolio_link: string | null
  reason: string
  volunteer_agreed: boolean
  /** Migrasi 033: sekolah/institusi afiliasi (opsional, teks bebas). */
  affiliation: string | null
  detail?: Record<string, string | string[]>
}

export interface ModerationReport {
  id: string
  target_type: string
  target_id: string | null
  reporter_id: string
  reason: string | null
  status: 'open' | 'resolved' | 'dismissed'
  resolved_by: string | null
  resolved_at: string | null
  created_at: string
}

export interface AuditLogRow {
  id: string
  actor_id: string | null
  action: string
  target_type: string | null
  target_id: string | null
  detail: Record<string, unknown> | null
  created_at: string
}

// Fase 6 (070): blokir global oleh admin.
export interface UserBlock {
  id: string
  blocker_id: string
  blocked_id: string
  reason: string | null
  created_at: string
}

// Fase 6 (070): riwayat tindakan moderasi (trigger menulis audit_log).
export interface ModerationAction {
  id: string
  actor_id: string
  action: string
  target_type: string | null
  target_id: string | null
  reason: string | null
  created_at: string
}

// Fase 6 (070): hak moderasi per mentor, dikonfigurasi admin.
export interface MentorModerationPermission {
  mentor_id: string
  can_pin: boolean
  can_hide: boolean
  can_warn: boolean
  updated_by: string | null
  updated_at: string
}

// Fase 6 (070): kata/frasa terlarang (filter konten server-side).
export interface ModerationFilter {
  id: string
  pattern: string
  is_active: boolean
  created_by: string | null
  created_at: string
}

export interface AppNotification {
  id: string
  user_id: string
  kind: string
  title: string
  body: string | null
  data: Record<string, unknown> | null
  is_read: boolean
  created_at: string
}

export interface NotificationPrefs {
  id: string
  user_id: string
  in_app: boolean
  categories: Record<string, unknown> | string[] | null
  created_at: string
}

export interface Announcement {
  id: string
  scope: 'platform' | 'course'
  course_id: string | null
  title: string
  body: string | null
  created_by: string | null
  created_at: string
  /** Fase 4 (067): target penerima; null = baris lama (semua pengguna). */
  target?: string | null
  /** Fase 4 (067): lampiran di bucket privat announcement-files. */
  attachment_path?: string | null
  attachment_name?: string | null
  /** Fase 4 (067): tersemat di atas. */
  is_pinned?: boolean
  /** Fase 4 (067): jadwal terbit (ISO); null = terbit langsung. */
  publish_at?: string | null
  /** Fase 4 (067): 'draft' | 'scheduled' | 'published'. */
  status?: string
  /** Fase 6 (070): disembunyikan admin/mentor berwenang. */
  is_hidden?: boolean
  hidden_by?: string | null
  hidden_at?: string | null
}

export interface CourseAnnouncement {
  id: string
  course_id: string
  title: string
  body: string | null
  created_by: string | null
  created_at: string
}
