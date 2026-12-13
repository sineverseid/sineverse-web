# Audit Mentor + Siswa — 13 Desember 2026 (malam)

Perbaikan temuan audit mentor dan siswa. Migrasi berikutnya yang
dipakai adalah **121** (`121_audit_mentor_siswa.sql`) karena 120 sudah
terpakai audit Founder. Pembagian kursus 8–2 untuk Mentor Uji **tidak
diputuskan** di pekerjaan ini — itu keputusan pemilik.

## Uji sebelum (simulasi RLS, semua rollback)

- Mentor Uji: `can_moderate_smp()=true`, membaca 11 kursus, 122
  pelajaran, 8 profil publik; moderasi film non-SMP **diizinkan**;
  enroll kursus SMP, klaim kursus SMP, buat kursus, diskusi di
  pelajaran SMP, dan mengubah `jenjang_diampu` sendiri **diizinkan**.
- Mentor Dev: buat jam konsultasi dan catatan badge sebelum badge
  diraih **diizinkan**.
- Siswa Uji (SMK): insert submission `score=100`, quiz attempt
  `score=100`, progres pelajaran SMP, dan pindah jenjang ke SMP
  **diizinkan**; `badge_notes` Founder terbaca.

## Perbaikan

### Mentor

- **A1** Moderator SMP = admin + mentor pengampu kursus SMP
  (`mentor_id`/`course_teachers` kursus jenjang SMP).
  `moderate_smp_content()` memverifikasi target benar-benar konten
  SMP. Baca diskusi/post/chat pra-moderasi dan komunitas SMP hanya
  moderator SMP/admin + pemilik; mentor SMA/SMK tetap membaca diskusi
  kursusnya. Insert diskusi wajib `can_read_lesson`. Tab Moderator
  SMP hanya tampil untuk admin/mentor SMP, dan halaman itu sendiri
  menolak mentor lain dengan tombol kembali.
- **A2** Klaim disetujui ditampilkan "Disetujui — menunggu penugasan
  admin" di Beranda, Ruang Kerja, dan Akademi; pesan klaim tidak lagi
  menjanjikan otomatis jadi mentor; mentor tanpa kursus tapi punya
  pengajuan dibuka ke tab Pengajuan. Data: Mentor Uji
  `jenjang_diampu=[sma,smk]`, username `mentor-uji`; Mentor Dev
  `jenjang_diampu=[smp]`.
- **A3** Tautan Terbitkan Sertifikat di Ruang Kerja dan Beranda
  mentor (Layanan Mentor); halaman terbitkan punya WorkspaceNav dan
  tombol kembali; jargon "co-mentor (course_teachers)" dan "SVS-CRS"
  diganti bahasa biasa.
- **A4** Penilaian SMP memakai pilihan rubrik kualitatif
  (`smpRubricLevelLabel`) di form, notifikasi, dan rekap; SMP tidak
  masuk rata-rata persen/predikat.
- **A5** Analitik kursus SMP terpisah: pertemuan selesai x dari 12,
  tugas terkumpul, menunggu umpan balik, hasil rubrik — tanpa
  Pretest/Posttest/rata-rata/bobot/ambang. Daftar siswa SMP tanpa
  persen.
- **A6** Catatan badge hanya bisa ditulis/dibaca setelah award ada
  (policy + UI hanya badge yang sudah diraih, badge terkunci
  dijelaskan). `badge_notes` Founder tidak lagi publik: dibaca per
  badge lewat RPC `get_founder_badge_note` yang memeriksa award;
  `daily_quote` tetap publik.
- **A7** `jenjang_diampu` hanya bisa diubah admin (trigger + UI
  baca-saja). Mentor hanya membaca isi kursus yang diampu + katalog
  dasar jenjangnya; profil siswa SMP hanya mentor SMP/admin, siswa
  SMA/SMK hanya mentor SMA/SMK/admin. Klaim kursus wajib sesuai
  jenjang yang diampu (mentor non-SMP tidak bisa klaim SMP); insert
  kursus hanya admin; jam konsultasi hanya mentor SMA/SMK.
- **A8** Mentor tidak bisa enroll kursus SMP/kursusnya sendiri
  (policy + trigger, siapa pun yang memasukkan); semua RPC
  sertifikat menolak penerima = penerbit; menilai submission sendiri
  ditolak trigger.
- **A9** Total siswa Beranda mentor = siswa unik (sama dengan Ruang
  Kerja); kartu angka Beranda dan Ruang Kerja jadi tautan; halaman
  Akses terbatas punya tombol kembali.
- **A10** `btn-small`/`pill-tab` minimal 44px di layar HP.
- **A11** Empat artikel KB mentor baru (penilaian, sertifikat,
  moderasi SMP, catatan badge), status published, audience
  mentor+admin.
- **A12** `fetchCourses`/`fetchCourse` memilih kolom eksplisit tanpa
  `enrollment_key`; hak baca kolom itu dicabut dari anon/authenticated
  dan kode akses dicek lewat RPC server.

### Siswa

- **S-A1** Insert submission oleh pemilik dipaksa
  score/feedback/graded_at null. Insert langsung quiz/exam attempt
  (bukan RPC penilaian) dipaksa score null (exam juga passed null);
  RPC `submit_quiz_attempt`/`submit_exam_attempt` tetap menilai dan
  fallback UI score null tetap jalan. `questionnaire_responses`
  tidak punya kolom nilai.
- **S-A2** Blok Nilai/Tenggat/Ujian di Akademi hanya untuk siswa
  non-SMP (tidak tampil untuk SMP/founder).
- **S-A3** `lesson_progress` insert/update wajib `can_read_lesson`.
- **S-A4** Aria-label CourseCard SMP "x dari y pertemuan selesai";
  teks basi "Kursus SMP sedang disiapkan" diganti arahan yang benar.
- **S-B1** Pindah masuk SMP hanya admin (SMA↔SMK tetap boleh, keluar
  SMP tetap admin); dropdown edit profil menyesuaikan.
- **S-B6** Bottomnav SMP label "Kru" (menu tetap sama).

Yang sudah lulus tidak diubah: consent orang tua, larangan DM,
pra-moderasi SMP, badge bintang→perisai, RPC sertifikat, enroll
lintas jenjang siswa ditolak, minimisasi data SMP.

## Uji sesudah

Diisi setelah migrasi 121 diterapkan dan situs live terverifikasi
(simulasi RLS rollback per akun + alur sah).
