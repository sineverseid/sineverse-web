-- ============================================================================
-- SINEVERSE — Migrasi 135: Ekskul film sekolah dengan persetujuan admin
-- (Revisi 11, 15 Des 2026)
--
-- Kebutuhan: bila sekolah siswa sudah punya ekskul film (baris film_clubs
-- untuk sekolah itu), ekskul tampil otomatis di menu Sekolah siswa itu.
-- Bila belum ada, siswa boleh MENGUSULKAN ekskul, tetapi usulan TIDAK
-- langsung terbit — harus disetujui admin dulu.
--
-- Yang ditambah:
--   * film_clubs.status: 'pending' | 'approved' | 'rejected'.
--     Baris yang sudah ada sebelum migrasi ini = 'approved' (sudah terbit
--     selama ini, jangan tiba-tiba disembunyikan). Baris baru default
--     'pending'.
--   * film_clubs.reviewed_by / reviewed_at: siapa admin yang memutuskan.
--   * RLS: siswa hanya melihat ekskul 'approved' + usulannya sendiri;
--     admin (is_admin(), migrasi 001) dan founder (is_founder(), 112,
--     hanya memantau) melihat semua. Policy admin_all dari 004 tetap.
--   * Insert non-admin hanya boleh 'pending' (tidak bisa mengusulkan
--     sambil langsung menyetujui diri sendiri).
--   * Trigger: status hanya boleh diubah admin — policy update_creator
--     dari 004 tetap mengizinkan pembuat mengedit nama/deskripsi, tetapi
--     tidak boleh menaikkan status usulannya sendiri.
--   * Gabung klub (club_members) dan aktivitas klub hanya untuk ekskul
--     'approved'.
--
-- Catatan data: TIDAK ada dataset ekskul nasional hasil riset di repo
-- (school-data/ hanya berisi daftar sekolah SMA/SMK + alamat, tanpa data
-- ekskul per sekolah), jadi migrasi ini TIDAK mengarang baris ekskul
-- untuk sekolah mana pun. Ekskul muncul dari baris yang sudah ada atau
-- dari usulan siswa yang disetujui admin.
--
-- Cara apply: Supabase Dashboard -> SQL Editor -> tempel file ini -> Run.
-- Idempotent: aman dijalankan ulang.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Kolom status + peninjau
-- ---------------------------------------------------------------------------
alter table public.film_clubs
  add column if not exists status text;

-- Baris lama sudah terbit sebelum ada status: anggap disetujui.
update public.film_clubs
   set status = 'approved'
 where status is null;

alter table public.film_clubs
  alter column status set default 'pending',
  alter column status set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'film_clubs_status_check'
       and conrelid = 'public.film_clubs'::regclass
  ) then
    alter table public.film_clubs
      add constraint film_clubs_status_check
      check (status in ('pending', 'approved', 'rejected'));
  end if;
end $$;

alter table public.film_clubs
  add column if not exists reviewed_by uuid references public.profiles (id) on delete set null,
  add column if not exists reviewed_at timestamptz;

create index if not exists film_clubs_school_status_idx
  on public.film_clubs (school_id, status);

-- ---------------------------------------------------------------------------
-- Trigger: hanya admin yang boleh mengubah status; catat peninjau.
-- (RLS update_creator dari 004 tidak bisa membatasi satu kolom, jadi
-- penjagaan kolom status dilakukan di sini — pola yang sama seperti
-- is_approved/is_verified di migrasi 004.)
-- ---------------------------------------------------------------------------
create or replace function public.guard_film_club_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    if not public.is_admin() then
      raise exception 'Status ekskul film hanya bisa diubah oleh admin.';
    end if;
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_film_club_status on public.film_clubs;
create trigger trg_guard_film_club_status
  before update on public.film_clubs
  for each row execute function public.guard_film_club_status();

-- ---------------------------------------------------------------------------
-- RLS — film_clubs (menggantikan policy baca/insert dari 004;
-- update_creator, delete_creator, dan admin_all dari 004 tetap berlaku)
-- ---------------------------------------------------------------------------
-- Baca: ekskul approved untuk semua yang login; pending/rejected hanya
-- pengusulnya sendiri, admin, dan founder (memantau).
drop policy if exists "film_clubs_select_authenticated" on public.film_clubs;
create policy "film_clubs_select_authenticated"
  on public.film_clubs for select to authenticated
  using (
    status = 'approved'
    or created_by = auth.uid()
    or public.is_admin()
    or public.is_founder()
  );

-- Insert: sebagai diri sendiri; non-admin hanya boleh mengusulkan
-- ('pending'), admin boleh langsung membuat yang 'approved'.
drop policy if exists "film_clubs_insert_own" on public.film_clubs;
create policy "film_clubs_insert_own"
  on public.film_clubs for insert to authenticated
  with check (
    created_by = auth.uid()
    and (status = 'pending' or public.is_admin())
  );

-- ---------------------------------------------------------------------------
-- RLS — club_members: hanya bisa gabung ekskul yang sudah disetujui
-- (policy lain dari 004 tetap; admin_all tetap).
-- ---------------------------------------------------------------------------
drop policy if exists "club_members_insert_own" on public.club_members;
create policy "club_members_insert_own"
  on public.club_members for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.film_clubs
       where id = club_id and status = 'approved'
    )
  );

-- ---------------------------------------------------------------------------
-- RLS — club_activities: aktivitas hanya untuk ekskul yang sudah
-- disetujui (pembuat/admin, seperti 004).
-- ---------------------------------------------------------------------------
drop policy if exists "club_activities_insert_creator" on public.club_activities;
create policy "club_activities_insert_creator"
  on public.club_activities for insert to authenticated
  with check (created_by = auth.uid() and exists (
    select 1 from public.film_clubs
     where id = club_id and created_by = auth.uid() and status = 'approved'
  ));

-- ============================================================================
-- Verifikasi setelah apply (SQL Editor):
--   select status, count(*) from public.film_clubs group by status;
--   -- baris lama harus 'approved'; usulan siswa baru 'pending'.
--   select policyname, cmd from pg_policies
--    where tablename in ('film_clubs', 'club_members', 'club_activities')
--    order by tablename, policyname;
-- ============================================================================
