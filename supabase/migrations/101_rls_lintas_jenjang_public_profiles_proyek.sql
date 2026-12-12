-- 101 — RLS lintas jenjang: public_profiles + visibilitas proyek/kru.
--
-- Temuan uji API 12 Des 2026 (sebelum migrasi ini):
--   * View public_profiles (097) TIDAK punya WHERE: Siswa SMP Dev membaca
--     7/7 profil mentah lewat REST, termasuk siswa SMA (Raihan Ramadhan)
--     dan siswa SMK (Siswa Uji). Kolom sensitif memang sudah tidak ada
--     sejak 073, tapi nama/sekolah/kota/bio/skills lintas jenjang bocor.
--   * projects_select_visible membuka proyek open/approval ke SEMUA
--     pengguna login tanpa cek jenjang: siswa SMP melihat proyek terbuka
--     milik kelompok SMA/SMK (dan mentor) yang tidak bisa ia masuki.
--   * Yang sudah benar (097, terbukti 403 saat diuji): join proyek
--     terbuka lintas jenjang ditolak project_members_insert_owner_or_open,
--     undangan lintas jenjang ditolak project_invites_insert_owner.
--
-- Aturan Founder: siswa SMP tidak membaca profil siswa SMA/SMK dan
-- sebaliknya; mentor/admin tetap bisa; nama tampil sejenjang
-- (komunitas/etalase/kru) tidak patah.
--
-- Keputusan:
--   1. public_profiles difilter per pemanggil (auth.uid()):
--      - diri sendiri: selalu;
--      - mentor/admin (can_moderate_smp): semua profil;
--      - profil mentor/admin: terlihat siswa (nama mentor di komunitas
--        SMP, pemilih mentor proyek akhir, direktori mentor SMA/SMK);
--      - profil siswa: hanya bila pemanggil siswa sekelompok jenjang
--        (SMP vs SMA/SMK, memakai same_student_jenjang_group dari 097;
--        jenjang NULL siswa lama = kelompok SMA/SMK);
--      - pemanggil login tanpa baris profil: hanya mentor/admin
--        (same_student_jenjang_group saja akan meloloskan mereka);
--      - auth.uid() NULL = service_role/SQL langsung (anon tidak punya
--        grant select pada view), dibiarkan penuh untuk backend.
--   2. projects_select_visible: proyek open/approval hanya terlihat
--      mentor/admin atau siswa sekelompok jenjang dengan pemiliknya —
--      selaras dengan aturan join 097 (proyek mentor tidak terlihat
--      siswa SMP karena memang tidak bisa dimasuki; siswa SMA/SMK
--      tetap melihatnya). Pemilik/anggota/undangan pending tetap bisa.
--   3. project_members_select_member: mentor/admin boleh membaca
--      daftar anggota proyek mana pun (moderasi; sebelumnya mentor
--      membuka proyek SMP melihat daftar anggota kosong). Admin sudah
--      tercakup project_members_admin_all, ini menambah mentor.

-- ---------------------------------------------------------------------------
-- 1. public_profiles: filter jenjang per pemanggil.
-- ---------------------------------------------------------------------------

create or replace view public.public_profiles
with (security_invoker = false) as
select
  id, name, role, photo_url, city, province, regency, school,
  school_id, bio, skills, interests, availability, is_open_to_crew,
  kelas, username, created_at, jenjang
from public.profiles
where
  auth.uid() is null
  or id = auth.uid()
  or public.can_moderate_smp()
  or role in ('mentor', 'admin')
  or (
    role = 'siswa'
    and exists (
      select 1 from public.profiles caller
      where caller.id = auth.uid() and caller.role = 'siswa'
    )
    and public.same_student_jenjang_group(auth.uid(), id)
  );

revoke all on public.public_profiles from public;
grant select on public.public_profiles to authenticated;
grant select on public.public_profiles to service_role;

-- ---------------------------------------------------------------------------
-- 2. Proyek terbuka: hanya sekelompok jenjang / mentor / admin.
-- ---------------------------------------------------------------------------

drop policy if exists "projects_select_visible" on public.projects;
create policy "projects_select_visible"
  on public.projects for select to authenticated
  using (
    owner_id = auth.uid()
    or is_project_member(id)
    or exists (
      select 1 from public.project_invites
      where project_invites.project_id = projects.id
        and project_invites.invitee_id = auth.uid()
        and project_invites.status = 'pending'
    )
    or (
      access_mode in ('open', 'approval')
      and (
        public.can_moderate_smp()
        or (
          exists (
            select 1 from public.profiles caller
            where caller.id = auth.uid() and caller.role = 'siswa'
          )
          and public.same_student_jenjang_group(auth.uid(), owner_id)
        )
      )
    )
  );

-- ---------------------------------------------------------------------------
-- 3. Daftar anggota proyek: anggota + mentor/admin (moderasi).
-- ---------------------------------------------------------------------------

drop policy if exists "project_members_select_member" on public.project_members;
create policy "project_members_select_member"
  on public.project_members for select to authenticated
  using (
    is_project_member(project_id)
    or public.can_moderate_smp()
  );
