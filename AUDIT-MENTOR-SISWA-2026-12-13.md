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

## Uji sesudah (simulasi RLS, semua rollback)

Commit kode+migrasi+log: `6bf23c839c844c2e41faf5a2f1fa3c5d5f89be53`.
UI dideploy dulu (chunk live `index-DhEWbE9c.js` identik hasil build
lokal, situs HTTP 200), baru migrasi 121 diterapkan, karena migrasi
mencabut hak baca `enrollment_key`. Tiga koreksi ditemukan saat
verifikasi dan ikut masuk file migrasi 121: grant `enrollment_key`
harus dicabut di level tabel lalu diberi lagi per kolom; anchor patch
sertifikat disesuaikan dengan definisi tersimpan (6/6 RPC kini
menolak penerima = penerbit); fungsi guard quiz/exam harus SECURITY
INVOKER agar `current_user` adalah peran pemanggil.

- **Mentor Uji**: `can_moderate_smp=false`; katalog 10 kursus
  {sma,smk}, pelajaran 0, profil siswa SMP 0; moderasi film non-SMP,
  baca diskusi/post SMP menunggu, enroll SMP, klaim SMP, buat kursus,
  diskusi SMP, ubah `jenjang_diampu`, dan baca `enrollment_key`
  semuanya ditolak.
- **Mentor Dev**: `can_moderate_smp=true`; katalog 1 kursus {smp},
  12 pelajaran; profil siswa SMP terlihat, siswa SMK tidak; diskusi
  SMP menunggu terbaca dan moderasi setujui berhasil (status jadi
  disetujui); moderasi film non-SMP ditolak; jam konsultasi ditolak;
  catatan badge sebelum award ditolak, setelah award (simulasi)
  berhasil; edit kursus SMP berhasil; enroll kursus sendiri ditolak.
- **Arif (mentor)**: bukan moderator SMP; diskusi/post SMP menunggu
  tidak terbaca; diskusi kursusnya terbaca; edit kursus berhasil;
  enroll kursus sendiri/SMP ditolak; sertifikat untuk diri sendiri
  ditolak; profil siswa SMP tidak terbaca.
- **Siswa Uji (SMK)**: submission score 100 dipaksa
  score/feedback/graded_at null; quiz attempt langsung score 100
  dipaksa null; RPC `submit_quiz_attempt` tetap menilai (skor 0 untuk
  jawaban kosong, tersimpan dari server); progres pelajaran SMP
  ditolak; pindah ke SMP ditolak, pindah SMK→SMA diizinkan (rollback);
  `badge_notes` tidak terbaca, `daily_quote` terbaca; katalog 10
  kursus {sma,smk}.
- **Siswa SMP Dev**: katalog 1 kursus {smp}, 12 pelajaran; submission
  SMP score dipaksa null; diskusi SMP masuk status menunggu;
  catatan Founder badge terbaca hanya untuk badge yang sudah diraih
  (simulasi award), badge lain null; catatan mentor terbaca setelah
  award; keluar jenjang SMP ditolak.
- **Siswa SMA (struktur, baca saja)**: katalog 10 kursus {sma,smk};
  pelajaran SMP tidak terlihat.

Data akhir bersih: enrollments 2, submissions 0, quiz_attempts 0,
badge awards 0, catatan badge 0, diskusi 0, post komunitas 0.
KB published 24 artikel, 11 memuat audience mentor (sebelumnya
20/7). Situs live HTTP 200, chunk identik lokal.

## Sisa keputusan pemilik

- Pembagian kursus Mentor Uji 8–2 (dua klaim approved menunggu
  penugasan admin) — belum diputuskan, menunggu pemilik.
