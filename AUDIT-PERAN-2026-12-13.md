# AUDIT PER PERAN — 13 Desember 2026

Metode: baca src (App.tsx, Layout.tsx, workspaceNav.ts, ProtectedRoute),
curl sineverse.online (200, chunk live index-CYv9FqXD.js), query REST
Supabase sebagai anon + Mentor Dev + Siswa SMP Dev (akun dev dari
~/.config/sineverse-dev/accounts.json; isinya mentor_dev +
siswa_smp_dev, bukan Siswa Uji/Mentor Uji). Admin TIDAK login akun asli:
diaudit dari kode + data DB. Build `npm run build` lolos. TIDAK deploy.

Catatan: audit paralel berjalan bersamaan — migrasi 107 (dua file,
nomor sama) diterapkan live di tengah audit ini dan menutup kebocoran
anon/lintas jenjang di bawah; beberapa perbaikan src (meta description,
tanda kutip nyasar App.tsx, "waitlist"→"daftar tunggu") juga sudah
dikerjakan audit lain saat dicek ulang.

## 1. Sebelum login (tamu)
- Menu: header hanya logo + Masuk; footer 4 kolom (Jelajahi/Bantuan/
  Kontak, email admin@sineverse.online). Landing mutakhir: dua jalur
  SMP/SMA-SMK, statistik 11 kursus/122 pelajaran, tanpa nama mentor.
- Rute publik: /, login, register, tentang/privasi/syarat, smp,
  jurnal, kursus/:slug, bantuan, */perkenalan, akademi, course/:id
  (ringkasan RPC tanpa enrollment_key), lesson/:id, rps, pengumuman,
  showcase, pustaka, acara, kompetisi, proyek-akhir, verifikasi
  sertifikat, kebijakan anak + persetujuan orang tua.
- BOCOR (sudah ditutup migrasi 107 paralel, terverifikasi ulang):
  anon membaca 7/7 public_profiles termasuk siswa SMP
  (sekolah/kelas/kota) dan 20/20 KB termasuk artikel audience {admin}.
  Sesudah: public_profiles anon = 4 (mentor/admin saja), KB anon = 6
  (audience guest), FAQ anon = 5 (guest). Sisa: profil mentor/admin
  anon masih memuat kota (3) dan sekolah (1).
- Anon bersih: courses/modules/lessons/announcements/profiles/
  enrollments/submissions/notifications/tickets = 0 baris;
  films = 4 published/public, tanpa review_note.
- MENYESATKAN (diperbaiki di src): /acara, /pustaka, /kompetisi untuk
  tamu menampilkan "Belum ada…" padahal data ada (acara 2, pustaka 7,
  kompetisi 1; RLS authenticated-only). Empty-state tamu kini
  "Masuk untuk melihat…" + tombol Masuk (pola Akademi).
- FAQ/cara belajar landing menyebut 10 kursus/20 minggu tanpa jenjang
  → diperjelas jalur SMA/SMK vs SMP 12 pertemuan (src).
- Pengumuman DB = 0 baris; halaman tamu menampilkan empty-state jujur.

## 2. Admin (dari kode + DB, tanpa login asli)
- Menu atas admin: Beranda, Akademi, Komunitas, Acara, Pustaka, Admin
  (6). Bottom nav: Beranda/Akademi/Admin/Komunitas + Lainnya.
  Beranda admin: 4 kartu angka + 5 jalan pintas; ?publik=1 pratinjau.
- Sidebar Panel Admin 5 grup/21 entri; semua rute /admin/* terjangkau
  (terbitkan sertifikat = tab; analitik-akademi redirect ke tab).
  Anchor #lamaran-mentor/#klaim-mengampu/#verifikasi-sekolah/
  #komunitas ada di AdminPage. Tautan internal statis: 0 mati
  (97 rute dicek silang semua to=/navigate di src).
- Semua rute admin RoleRoute(['admin']); hampir semua halaman juga
  punya penjaga peran di dalam halaman. Pengecualian:
  AdminSmpSafetyPage + AdminSchoolInterestsPage hanya mengandalkan
  RoleRoute (RLS tetap di belakangnya) — konsistenkan bila sempat.
- Data yang akan tampil: pengguna 7 (mentor 3, siswa 3, admin 1),
  lamaran menunggu 0, klaim menunggu 0, sekolah belum terverifikasi 0,
  tiket 0, pengumuman 0, sertifikat 0, pendaftaran 1, pengumpulan 0.
  Antrean admin saat ini kosong semua — bukan error.
- Jargon UI admin bersih (Quiz/Gradebook/Reply konsisten); "waitlist"
  di subtitle Pendaftaran sudah diganti audit paralel.
- Versi tampil di Pengaturan: v1.5 (12 Des 2026) — naikkan saat deploy
  berikutnya.

## 3. Mentor SMA/SMK (Mentor Dev + kode)
- Batasan: kredensial Mentor Uji tidak ada di accounts.json; Mentor
  Dev berperan mentor, jenjang_diampu smp/sma/smk, tapi hanya mengampu
  kursus SMP "Membuat Film Pertamaku". Permukaan mentor SMA/SMK
  diaudit dari kode + data; antrean penilaian dev kosong (0 submission).
- Menu atas mentor 7: Beranda, Akademi, Komunitas, Acara, Pustaka,
  Penilaian, Ruang Kerja. Bottom: Beranda/Akademi/Penilaian/
  Ruang Kerja + Lainnya. Ruang Kerja (MENTOR_NAV 9 tab) + kartu
  Ringkasan menjangkau semua rute mentor: course-builder, penilaian,
  diskusi, siswa, analitik, materi, video, kuis, rubrik, pengumuman,
  pendamping-smp, komunitas-mentor, jam-kantor, rps. 0 tautan mati.
- Beranda mentor: Ruang Komunikasi Mentor, Komunitas Siswa, Kursus
  Saya, Layanan Mentor, Antrean Penilaian Terbaru, Aktivitas &
  Pengumuman.
- Data mentor dev: 11 kursus terbaca (10 SMA/SMK + 1 SMP, semua
  bermentor, semua bersampul — sampul SMP kini terisi), 122 pelajaran,
  22 quiz, 24 tugas, public_profiles 7, profiles mentah hanya milik
  sendiri, lamaran mentor hanya milik sendiri (approved), tiket 0,
  audit_log 0, jawaban quiz_questions 0 baris terbaca.
- Lintas peran sesudah migrasi 107: Siswa SMP Dev hanya 1 kursus,
  12 pelajaran, 12 tugas SMP, 0 quiz; public_profiles 5 tanpa siswa
  SMA/SMK. Sebelum 107 siswa SMP sempat membaca 22 quiz/24 tugas
  lintas jenjang (temuan audit paralel, kini tertutup, terverifikasi
  dua kali).
- enrollment_key: 0 kursus berkode saat ini; tapi fetchCourses/
  fetchCourse select('*') dan cek kode di client — bila kode akses
  dipakai lagi, kode ikut terunduh ke semua pengguna login. Perlu
  RPC/cek server sebelum fitur kode akses diaktifkan.

## Perbaikan src oleh audit ini (belum deploy)
- EventsPage/LibraryPage/CompetitionsPage: empty-state tamu jujur +
  tombol Masuk.
- HomePage: FAQ + langkah belajar membedakan jalur SMA/SMK dan SMP.
- Build lolos (tsc -b && vite build).
