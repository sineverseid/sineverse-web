// SINEVERSE — daftar menu workspace per role (dipakai WorkspaceNav).
// Dipisah dari komponen agar tidak memicu peringatan fast-refresh.
import type { IconName } from '../components/icons'

export interface WorkspaceNavEntry {
  to: string
  label: string
  icon: IconName
  end?: boolean
  // Halaman publik (bukan halaman admin): ditandai "Publik" di sidebar.
  public?: boolean
}

export interface WorkspaceNavGroup {
  title: string
  entries: WorkspaceNavEntry[]
}

// Menu Mentor Workspace — sama seperti artefak: 2 tab, Overview dan
// Course Builder. Penilaian kini menu utama (nav atas/bawah, mentor saja),
// bukan tab workspace; RPS dibaca dari tautan di halaman Overview, dan
// Siswa/Diskusi/Analitik/Office Hours dijangkau dari kartu di Overview.
export const MENTOR_NAV: WorkspaceNavEntry[] = [
  { to: '/mentor', label: 'Ringkasan', icon: 'mentor', end: true },
  { to: '/mentor/kelola-materi', label: 'Kelola Materi', icon: 'book' },
  { to: '/mentor/course-builder', label: 'Penyusun Kursus', icon: 'academy' },
  { to: '/proyek-akhir', label: 'Proyek Akhir', icon: 'project' },
  { to: '/mentor/video', label: 'Video', icon: 'film' },
  { to: '/mentor/kuis', label: 'Quiz', icon: 'exam' },
  { to: '/mentor/rubrik', label: 'Rubrik', icon: 'grade' },
  { to: '/mentor/pengumuman', label: 'Pengumuman', icon: 'announcement' },
  { to: '/mentor/pendamping-smp', label: 'Moderator SMP', icon: 'school' },
]

// Menu Admin Panel (master prompt §04), dikelompokkan untuk AdminSidebar
// (refactor navigasi 10 Des 2026): 5 grup, 22 entri. Empat entri menaut ke
// anchor di /admin (Lamaran Mentor, Klaim Mengampu, Verifikasi Sekolah,
// Komunitas) — AdminSidebar mencocokkan pathname + hash secara persis.
// "Terbitkan Sertifikat" dan "Analitik Akademi" TIDAK punya item sendiri:
// keduanya sudah digabung jadi tab di halaman Sertifikat / Analitik.
export const ADMIN_NAV_GROUPS: WorkspaceNavGroup[] = [
  {
    title: 'Ringkasan',
    entries: [
      { to: '/admin', label: 'Dasbor', icon: 'admin', end: true },
    ],
  },
  {
    title: 'Pengguna & Komunitas',
    entries: [
      { to: '/admin/pengguna', label: 'Pengguna', icon: 'community' },
      { to: '/admin/keaktifan', label: 'Keaktifan & Teguran', icon: 'clock' },
      { to: '/admin#lamaran-mentor', label: 'Lamaran Mentor', icon: 'user' },
      { to: '/admin#klaim-mengampu', label: 'Pengajuan Mengampu', icon: 'fileText' },
      { to: '/admin#verifikasi-sekolah', label: 'Verifikasi Sekolah', icon: 'school' },
      { to: '/admin#komunitas', label: 'Komunitas', icon: 'community' },
      { to: '/admin/acara', label: 'Acara & Festival', icon: 'event' },
      { to: '/admin/webinar', label: 'Webinar Umum', icon: 'event' },
      { to: '/admin/moderasi', label: 'Moderasi & Log Audit', icon: 'admin' },
      { to: '/admin/keamanan-smp', label: 'Keamanan SMP', icon: 'school' },
      { to: '/admin/minat-sekolah', label: 'Minat Sekolah SMP', icon: 'school' },
    ],
  },
  {
    title: 'Akademi',
    entries: [
      { to: '/admin/rps', label: 'Editor RPS', icon: 'rps' },
      { to: '/admin/sections', label: 'Bagian & Pelajaran', icon: 'academy' },
      { to: '/admin/enrollment', label: 'Pendaftaran', icon: 'user' },
      { to: '/admin/tugas', label: 'Pemantauan Tugas', icon: 'fileText' },
      { to: '/admin/kuis', label: 'Kelola Quiz', icon: 'exam' },
      { to: '/admin/materi', label: 'Materi', icon: 'book' },
      { to: '/admin/pustaka', label: 'Pustaka', icon: 'library' },
      { to: '/proyek-akhir', label: 'Proyek Akhir', icon: 'project', public: true },
      { to: '/admin/sertifikat', label: 'Sertifikat', icon: 'certificate' },
      { to: '/admin/ulasan', label: 'Ulasan Kursus', icon: 'star' },
    ],
  },
  {
    title: 'Dukungan',
    entries: [
      { to: '/admin/tiket', label: 'Tiket Bantuan', icon: 'message' },
      { to: '/admin/sinebot', label: 'SINEBOT & Meja Bantuan', icon: 'message' },
    ],
  },
  {
    title: 'Laporan & Pengaturan',
    entries: [
      { to: '/admin/catatan-operasional', label: 'Catatan Operasional', icon: 'fileText' },
      { to: '/admin/dokumen', label: 'Dokumen Admin', icon: 'fileText' },
      { to: '/admin/analitik', label: 'Analitik', icon: 'chart' },
      { to: '/admin/pengaturan', label: 'Pengaturan', icon: 'settings' },
    ],
  },
]

// Daftar datar turunan dari grup — 11 halaman admin lain masih mengimpor
// ADMIN_NAV sampai WorkspaceNav-nya dicopot, jadi ekspor ini dipertahankan.
export const ADMIN_NAV: WorkspaceNavEntry[] = ADMIN_NAV_GROUPS.flatMap(
  (group) => group.entries,
)
