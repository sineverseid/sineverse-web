-- SINEVERSE migrasi 089 — notifikasi sertifikat yatim (serial tanpa baris).
--
-- Masalah (12 Des 2026): Siswa Uji memegang notifikasi "Sertifikat course
-- terbit: ... SVS-CRS-2026-0012 sudah terbit dengan nilai 100", padahal
-- register admin menunjukkan 0 sertifikat dan halaman Sertifikat siswa
-- kosong.
--
-- Akar penyebab (dari kode, bukan dugaan):
--   * Notifikasi sertifikat HANYA dibuat client, SETELAH RPC
--     issue_course_certificate() berhasil dan hanya bila sertifikat baru
--     terbit (IssueCourseCertificatePage.tsx / AdminCertificatesPage.tsx,
--     gerbang !alreadyIssued). RPC sendiri insert baris certificates lalu
--     mengembalikan serial dalam satu transaksi (migrasi 036) — serial
--     tidak pernah dikembalikan tanpa baris yang ter-insert. Tidak ada
--     trigger/seed database yang membuat notifikasi sertifikat.
--   * Jadi baris SVS-CRS-2026-0012 PASTI pernah ada saat notifikasi
--     dibuat, lalu barisnya dihapus belakangan (pola cleanup data uji:
--     notification-center/QA-FASE-3-RUNBOOK.md §4b langkah 3 menghapus
--     sertifikat uji via SQL; presedennya SVS-CRS-2026-0011 nilai 100
--     course 1 pada QA Fase 3, 24 Nov 2026, ikut terhapus saat cleanup).
--   * Notifikasi TIDAK ikut terhapus karena notifications tidak punya FK
--     ke certificates — serial hanya tersimpan sebagai teks di
--     data->>'certificate_serial' (migrasi 008). Bandingkan
--     certificate_audit_logs yang ON DELETE CASCADE (migrasi 024).
--     Pembersihan notifikasi selama ini langkah manual terpisah berbasis
--     jendela created_at (runbook §4b langkah 6) — mudah terlewat.
--
-- Perbaikan migrasi ini:
--   1. Trigger AFTER DELETE pada public.certificates: menghapus
--      notifikasi kind='certificate' yang data->>'certificate_serial'
--      sama dengan serial baris yang dihapus. Berlaku untuk semua jenis
--      sertifikat (course/exam/mentor/academy/event/work — semuanya
--      memakai kunci data certificate_serial yang sama).
--      Pencabutan (status='revoked') SENGAJA tidak menghapus notifikasi:
--      barisnya masih ada dan tetap tampil di halaman Sertifikat siswa.
--   2. Pembersihan sekali jalan: hapus notifikasi sertifikat yatim yang
--      serialnya sudah tidak ada di public.certificates (termasuk
--      SVS-CRS-2026-0012 milik Siswa Uji).
--
-- Idempotent: CREATE OR REPLACE FUNCTION + DROP TRIGGER IF EXISTS;
-- delete yatim aman dijalankan ulang (run kedua menghapus 0 baris).
-- Cara menerapkan: Supabase Dashboard -> SQL Editor -> paste file ini.
-- Verifikasi sesudahnya (harus 0):
--   select count(*) from public.notifications n
--   where n.kind = 'certificate'
--     and n.data->>'certificate_serial' is not null
--     and not exists (select 1 from public.certificates c
--                     where c.serial = n.data->>'certificate_serial');

-- ---------------------------------------------------------------------------
-- 1. Fungsi + trigger: baris sertifikat dihapus -> notifikasinya ikut hapus.
--    SECURITY DEFINER + search_path tetap, pola yang sama dengan fungsi
--    trigger notifikasi lain (mis. notify_mentor_group_message, 061),
--    supaya delete notifikasi tidak terhalang RLS notifications
--    (pemilik notifikasi bukan orang yang menghapus sertifikat).
-- ---------------------------------------------------------------------------
create or replace function public.delete_certificate_notifications()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.serial is not null then
    delete from public.notifications
    where kind = 'certificate'
      and data->>'certificate_serial' = old.serial;
  end if;
  return old;
end;
$$;

drop trigger if exists trg_delete_certificate_notifications on public.certificates;
create trigger trg_delete_certificate_notifications
  after delete on public.certificates
  for each row execute function public.delete_certificate_notifications();

-- ---------------------------------------------------------------------------
-- 2. Pembersihan notifikasi yatim yang sudah terlanjur ada: serial di
--    data->>'certificate_serial' tidak ditemukan lagi di certificates.
--    Hanya kind='certificate' dan hanya yang membawa serial — notifikasi
--    lain tidak disentuh.
-- ---------------------------------------------------------------------------
delete from public.notifications n
where n.kind = 'certificate'
  and n.data->>'certificate_serial' is not null
  and not exists (
    select 1
    from public.certificates c
    where c.serial = n.data->>'certificate_serial'
  );
