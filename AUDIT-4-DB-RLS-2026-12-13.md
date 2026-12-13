# AUDIT 4 — Database/RLS SINEVERSE (13 Desember 2026)

Proyek Supabase `twdnlfzorenqitiixher` via Management API. Tidak mengulang
AUDIT-2/3 (12 Des): profil/proyek/komunitas/kursus lintas jenjang sudah
tertutup dan terverifikasi ulang di bawah. Migrasi **107** diterapkan live
(HTTP 201), file `supabase/migrations/107_rls_lintas_jenjang_materi_profil_anon_kb.sql`.

## Bocor terbukti (simulasi SET ROLE + JWT dev) — DITUTUP migrasi 107

1. **Materi turunan lesson lintas jenjang.** Policy SELECT `true` pada
   assignments/lesson_resources/quizzes/questionnaires(+questions)/
   competency_exams/discussions(+attachments/reactions), padahal
   courses/modules/lessons terkunci (095). Sebelum: Siswa SMP Dev membaca
   24 assignments, 46 resources, 22 quizzes (12/34/22 di antaranya milik
   SMA/SMK); Siswa Uji (SMK) membaca materi SMP juga. Sesudah: SMP
   12/12/0, SMK 12/34/22, Mentor Dev tetap 24/46/22. Helper baru
   `can_read_course`/`can_read_lesson` mencerminkan policy lessons.
2. **Anon membaca semua profil.** View `public_profiles` memuat
   `auth.uid() is null or ...` → anon 7/7 profil termasuk siswa SMP
   (nama/sekolah/kelas/bio). Sesudah: anon 4 (admin+3 mentor saja);
   authenticated tidak berubah (SMP 5, SMK 6, mentor 7).
3. **KB SINEBOT audience tidak ditegakkan RLS.** Anon membaca 20/20
   ai_knowledge_base termasuk artikel audience {admin}
   ("Panduan Dasar untuk Admin…"); audience hanya filter client.
   Sesudah: anon KB 6 (guest), FAQ 5, artikel admin 0; siswa KB 18.
   Helper `current_audience_role()`.
4. **Jam konsultasi untuk SMP.** office_hours SELECT `true` + booking
   insert tanpa gerbang jenjang (kontak 1-1, UI SMP tertutup, data 0).
   Sesudah: siswa SMP tidak bisa membaca/menbooking.
5. Kompetisi kini digerbang kolom jenjang bila terisi (data lama
   jenjang kosong tetap terbuka; 1 kompetisi selesai).

## Lulus / tidak bocor

- 120 tabel public, **0 tanpa RLS**. Policy SELECT `true` tersisa 10:
  community_categories, event_sessions, events, film_clubs,
  library_items, project_templates, ref_provinces, ref_regencies, rps,
  schools — katalog publik/program, bukan data pribadi. Catatan: rps
  (bobot penilaian SMA/SMK) terbaca siswa SMP; library 7 item terbaca
  semua jenjang (pustaka umum, disengaja?).
- Kursus/pelajaran/modul: SMP 1/12/5, SMK 10/110/30, mentor 11/122/35.
- Komunitas: SMP 1 (nasional), SMK 6, mentor 7; posts 0, proyek 0,
  profil mentah hanya milik sendiri (1) untuk semua siswa.
- Karya: 4 film public/published milik admin terbaca semua termasuk
  anon (etalase publik, `film_public_allowed` + persetujuan tampil
  publik SMP tetap berlaku). Jenjang film masih NULL ×4.
- Anon selain di atas: profiles 0, courses 0, communities 0,
  schools 64.708 (direktori, is_verified semua true — flag tak bermakna,
  sudah dicatat audit 2, tidak diubah), KB/FAQ sesuai audience.
- 46 fungsi SECURITY DEFINER lama tanpa `search_path` (is_admin dll.) —
  risiko hardening, bukan bocor terbukti; fungsi baru 107 sudah
  `set search_path = public`. Perbaikan massal perlu uji regresi.

## Edge Functions (semua ACTIVE)

sinebot-chat v23 (verify_jwt=false), notify-new-registration v5
(verify_jwt=false, rahasia bersama), send-parent-consent-email v6
(verify_jwt=true), verify-certificate v13 (true), platform-catalog v8
(false), send-welcome-email v13 (true).

## Antrean email

- `registration_notifications`: kosong (trigger 105 aktif, belum ada
  pendaftaran baru sejak dipasang).
- `parent_consents`: 1, email_status terkirim 12 Des.
- `email_logs`: 6 sent, **2 queued macet** sejak 12 Des 05:06/05:14 UTC
  (welcome_student + welcome_mentor, attempts 0, penerima akun dev
  mentor-dev) — tidak ada cron/retry otomatis (pg_cron tidak terpasang).
  Tidak dikirim/dihapus: keputusan parent (kirim ulang via panel admin
  atau hapus baris uji).

## Data kotor tersisa (tidak ditebak, perlu keputusan)

- 1 auth user tanpa profil: terdaftar 25 Nov, email terkonfirmasi,
  pernah menerima welcome email; jenjang/role tidak diketahui — jangan
  dibuatkan profil tebakan.
- Username NULL ×4 (admin, Siswa Uji, Mentor Uji, Raihan); nama bersih,
  jenjang siswa lengkap (sma/smk/smp), phone placeholder sudah bersih,
  modul "Section" 0, kategori KB/FAQ/Pustaka Indonesia.
- Kategori komunitas Inggris ×11 + nama "Student Community" adalah
  KUNCI data: UI memetakan label (studentCommunity.ts,
  communityAvatar.ts) dan default composer "General Discussion" —
  mengubah DB saja akan memutus pencocokan; perlu perubahan kode+data
  bersamaan bila mau diindonesiakan di DB.
- 5 komunitas seed 0 anggota (jenjang NULL), Student Community jenjang
  NULL; 2 event sudah lewat (28 Nov, 11 Des) tanpa status arsip;
  provinsi/regency profil campuran kode ("36"/"3603") vs NULL.
- KB audience {siswa} tidak dipisah jenjang: artikel Jalur SMP terbaca
  siswa SMA/SMK dan sebaliknya (konten bantuan, bukan data pribadi).

## Belum di-deploy

File migrasi 107 + laporan ini di repo lokal; migrasi sudah live di DB.
Parent yang push ke GitHub.
