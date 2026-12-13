-- 109: penyelesaian audit 13 Des 2026.
--
-- 1. FAQ + KB "lupa password" basi. Isi lama (migrasi 100) menyebut
--    halaman Masuk belum punya tautan lupa password, password minimal
--    6 karakter, dan jalan keluar email ke admin. Alur sebenarnya sudah
--    ada sejak 24 Nov 2026: Masuk -> "Lupa password?" -> kode verifikasi
--    8 digit ke email (berlaku 1 jam) -> password baru minimal 8 karakter
--    (LoginPage.tsx + AuthContext.requestPasswordReset/verifyRecoveryCode,
--    template recovery memuat {{ .Token }}, mailer_otp_length = 8).
-- 2. Jenjang keluar dari 'smp' hanya admin. profiles_update_own
--    membiarkan siswa mengubah jenjangnya sendiri dari Edit Profil,
--    sehingga siswa SMP bisa menaikkan dirinya ke sma/smk dan lepas dari
--    seluruh perlindungan anak (persetujuan orang tua, tanpa DM 1-1,
--    minimisasi data) tanpa persetujuan siapa pun. Trigger meniru pola
--    enforce_role_change_admin_only (008): perubahan DARI 'smp' ke nilai
--    lain (termasuk NULL) oleh non-admin ditolak. Masuk ke 'smp' dan
--    perubahan sma<->smk tidak diubah perilakunya; pendaftaran tetap
--    jalan karena profil baru berjenjang NULL lalu diisi sekali.
--    Admin mengubah lewat AdminUsersPage (is_admin() true).
-- 3. discussions SELECT mengikuti jenjang lesson ditegaskan ulang
--    (sudah dipasang migrasi 107; ditulis lagi di sini supaya keadaan
--    akhir tercatat di satu migrasi dan lampiran/reaksi tidak hanya
--    bergantung pada RLS tabel discussions di dalam subquery EXISTS):
--    diskusi 'disetujui' hanya terbaca pemanggil yang boleh membaca
--    lesson-nya (can_read_lesson), pemilik dan moderator SMP tetap bisa.

-- 1a. FAQ lupa password.
update public.ai_faq set
  answer = 'Di halaman Masuk, tekan "Lupa password?", masukkan email pendaftaranmu, lalu masukkan kode verifikasi 8 digit yang dikirim ke email itu (berlaku 1 jam — periksa juga folder spam). Setelah kode terverifikasi, buat password baru minimal 8 karakter, lalu masuk lagi dengan password baru. Masih login di perangkat lain? Password juga bisa diganti dari halaman Profil (minimal 8 karakter).'
where question = 'Saya lupa password. Bagaimana cara masuk lagi?';

-- 1b. KB login: ganti kalimat basi yang sama, sisa artikel tidak diubah.
update public.ai_knowledge_base set
  content = replace(
    content,
    'Ganti password dari halaman Profil (minimal 6 karakter). Lupa password dan sudah keluar: email admin@sineverse.online dari email pendaftaranmu.',
    'Lupa password: di halaman Masuk tekan "Lupa password?", masukkan email pendaftaran, lalu masukkan kode verifikasi 8 digit yang dikirim ke email itu (berlaku 1 jam, periksa juga folder spam) dan buat password baru minimal 8 karakter. Masih login? Password juga bisa diganti dari halaman Profil (minimal 8 karakter).'
  )
where title = 'Cara Masuk ke SINEVERSE dan Mengatasi Kendala Login';

-- 2. Kunci perubahan jenjang keluar dari SMP hanya admin.
create or replace function public.enforce_smp_jenjang_change_admin_only()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.jenjang = 'smp'
     and new.jenjang is distinct from old.jenjang
     and not public.is_admin() then
    raise exception 'only an admin can change a profile jenjang out of smp';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_smp_jenjang_change_admin_only on public.profiles;
create trigger profiles_smp_jenjang_change_admin_only
  before update of jenjang on public.profiles
  for each row execute function public.enforce_smp_jenjang_change_admin_only();

-- 3. Diskusi lesson mengikuti jenjang lesson-nya.
drop policy if exists "discussions_select_authenticated" on public.discussions;
create policy "discussions_select_authenticated"
  on public.discussions for select to authenticated
  using (
    user_id = auth.uid()
    or public.can_moderate_smp()
    or (moderation_status = 'disetujui' and public.can_read_lesson(lesson_id))
  );

drop policy if exists "discussion_attachments_select_authenticated" on public.discussion_attachments;
create policy "discussion_attachments_select_authenticated"
  on public.discussion_attachments for select to authenticated
  using (exists (
    select 1 from public.discussions d
    where d.id = discussion_attachments.discussion_id
      and (
        d.user_id = auth.uid()
        or public.can_moderate_smp()
        or (d.moderation_status = 'disetujui' and public.can_read_lesson(d.lesson_id))
      )
  ));

drop policy if exists "discussion_reactions_select_authenticated" on public.discussion_reactions;
create policy "discussion_reactions_select_authenticated"
  on public.discussion_reactions for select to authenticated
  using (exists (
    select 1 from public.discussions d
    where d.id = discussion_reactions.discussion_id
      and (
        d.user_id = auth.uid()
        or public.can_moderate_smp()
        or (d.moderation_status = 'disetujui' and public.can_read_lesson(d.lesson_id))
      )
  ));
