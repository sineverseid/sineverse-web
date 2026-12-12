-- SINEVERSE migration 090 — Fase 1 jalur SMP: penanda jenjang di data.
--
-- Konteks: SINEVERSE membuka jalur SMP dalam satu platform dua jenjang
-- (target launching 1 Jan 2027), tanpa maskot. Fase ini HANYA penanda
-- jenjang: kolom + indeks + RLS + pengisian awal. Persetujuan orang tua,
-- komunitas tertutup SMP, kurikulum/materi SMP, dan tampilan khusus siswa
-- SMP adalah fase berikutnya — TIDAK ada di migrasi ini.
--
-- Desain (keputusan Fase 1, lihat FASE1-JENJANG-2026-12-12.md):
--   * profiles.jenjang        text NULL, 'smp'|'sma'|'smk' — jenjang siswa.
--                             NULL = siswa lama belum ditandai, diperlakukan
--                             jalur SMA/SMK (perilaku lama persis). Siswa
--                             baru memilih saat pendaftaran.
--   * profiles.jenjang_diampu text[] NULL — jenjang yang diampu mentor
--                             (penanda untuk admin; alur klaim mengampu
--                             TIDAK berubah). NULL = belum ditandai.
--   * schools.jenjang         text NULL — jenjang sekolah. Direktori lama
--                             (SMA/SMK) diisi dari awalan nama yang jelas
--                             saja (SMPN/SMA/SMK/MTs/MAN dst.); yang tidak
--                             jelas tetap NULL, tidak ditebak.
--   * courses.jenjang         text[] NOT NULL DEFAULT '{sma,smk}' — jenjang
--                             yang boleh melihat/mengambil kursus. Array,
--                             bukan nilai tunggal, karena 10 kursus lama
--                             berlaku untuk SMA DAN SMK sekaligus; nilai
--                             tunggal 'sma' akan menyembunyikannya dari
--                             siswa SMK. Kursus SMP nanti diisi '{smp}'.
--   * school_submissions.jenjang text NULL — jenjang sekolah yang diajukan
--                             manual; RPC decide_school_submission
--                             menyalinnya ke schools saat disetujui.
--
-- RLS:
--   * courses: siswa hanya membaca kursus jenjangnya (jenjang NULL =
--     jalur SMA/SMK). Mentor, admin, dan siswa yang SUDAH mengambil
--     kursus itu tetap bisa membaca barisnya (Kursus Saya tidak hilang).
--   * enrollments: siswa tidak bisa mengambil kursus di luar jenjangnya.
--     Admin tetap bisa mendaftarkan siswa lain (kebijakan 022 utuh).
--   * schools/profiles: TIDAK berubah (direktori sekolah tetap terbaca
--     sesuai aturan sekarang, termasuk anon untuk sekolah terverifikasi).
--   * modules/lessons: TIDAK berubah di fase ini (catatan tindak lanjut:
--     perketat mengikuti courses setelah kurikulum SMP ada; id pelajaran
--     tidak bisa ditebak dari UI dan alur mentor/peserta tidak boleh pecah).
--
-- Keamanan penerapan:
--   * Idempotent-aman: ADD COLUMN IF NOT EXISTS, constraint dicek dulu,
--     policy di-drop-lalu-dibuat, backfill hanya menyentuh baris NULL.
--     Menjalankan file ini dua kali tidak merusak apa pun.
--   * Tidak menghapus data apa pun.
--   * Kode Fase 1 aman terdeploy SEBELUM migrasi ini (query jenjang
--     menurun ke perilaku lama bila kolomnya belum ada), jadi urutan
--     deploy vs migrasi tidak kritis. Setelah migrasi diterapkan,
--     penanda jenjang langsung aktif tanpa deploy ulang.
--
-- Cara menerapkan: Supabase Dashboard -> SQL Editor -> paste file ini
-- -> Run. TIDAK diterapkan otomatis; parent/Founder yang menerapkan
-- (akses DB platform saat ini tidak tersedia untuk agen).

-- ---------------------------------------------------------------------------
-- 1. Kolom jenjang
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists jenjang text;
alter table public.profiles
  add column if not exists jenjang_diampu text[];
alter table public.schools
  add column if not exists jenjang text;
alter table public.courses
  add column if not exists jenjang text[] not null default '{sma,smk}';
alter table public.school_submissions
  add column if not exists jenjang text;

-- ---------------------------------------------------------------------------
-- 2. Constraint nilai jenjang (dicek dulu supaya idempotent)
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_jenjang_check'
  ) then
    alter table public.profiles
      add constraint profiles_jenjang_check
      check (jenjang is null or jenjang in ('smp', 'sma', 'smk'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'profiles_jenjang_diampu_check'
  ) then
    alter table public.profiles
      add constraint profiles_jenjang_diampu_check
      check (
        jenjang_diampu is null
        or jenjang_diampu <@ array['smp', 'sma', 'smk']::text[]
      );
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'schools_jenjang_check'
  ) then
    alter table public.schools
      add constraint schools_jenjang_check
      check (jenjang is null or jenjang in ('smp', 'sma', 'smk'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'courses_jenjang_check'
  ) then
    alter table public.courses
      add constraint courses_jenjang_check
      check (
        cardinality(jenjang) > 0
        and jenjang <@ array['smp', 'sma', 'smk']::text[]
      );
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'school_submissions_jenjang_check'
  ) then
    alter table public.school_submissions
      add constraint school_submissions_jenjang_check
      check (jenjang is null or jenjang in ('smp', 'sma', 'smk'));
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Indeks
-- ---------------------------------------------------------------------------
create index if not exists profiles_jenjang_idx
  on public.profiles (jenjang);
create index if not exists schools_jenjang_idx
  on public.schools (jenjang);
create index if not exists courses_jenjang_idx
  on public.courses using gin (jenjang);

-- ---------------------------------------------------------------------------
-- 4. Pengisian awal (backfill) — hanya baris yang masih NULL/kosong
-- ---------------------------------------------------------------------------
-- 4a. Kursus lama: default kolom sudah mengisi '{sma,smk}' untuk baris
--     yang ada saat ADD COLUMN; jaga-jaga untuk baris kosong/null.
update public.courses
set jenjang = '{sma,smk}'
where jenjang is null or cardinality(jenjang) = 0;

-- 4b. Sekolah: dari awalan nama yang jelas saja. Direktori lama adalah
--     seed SMA/SMK; penandaan yang benar membuat pencarian sekolah SMP
--     jujur kosong sampai data SMP dimuat (fase berikutnya), dan siswa
--     SMP memakai jalur pengajuan manual yang sudah ada.
--     Pola terjangkar di awal nama + batas bukan-huruf, supaya nama
--     seperti "MANGGALA" atau "MASJID" tidak ikut tertandai.
update public.schools
set jenjang = 'smp'
where jenjang is null
  and upper(btrim(name)) ~ '^(SMP|SMPN|SMPS|MTS|MTSN|MTSS)([^A-Z]|$)';

update public.schools
set jenjang = 'smk'
where jenjang is null
  and upper(btrim(name)) ~ '^(SMK|SMKN|SMKS)([^A-Z]|$)';

update public.schools
set jenjang = 'sma'
where jenjang is null
  and upper(btrim(name)) ~ '^(SMA|SMAN|SMAS|MA|MAN|MAS)([^A-Z]|$)';

-- 4c. Siswa lama: ikuti jenjang sekolahnya bila sekolahnya sudah
--     tertandai. Yang sekolahnya belum tertandai tetap NULL (jalur
--     SMA/SMK) dan bisa ditandai admin dari halaman Pengguna.
update public.profiles p
set jenjang = s.jenjang
from public.schools s
where p.school_id = s.id
  and p.role = 'siswa'
  and p.jenjang is null
  and s.jenjang is not null;

-- 4d. Mentor lama: jenjang yang diampu dari kursus yang sedang diampu
--     (mentor kurikulum lama terisi {sma,smk}). Penanda saja.
update public.profiles p
set jenjang_diampu = sub.jenjangs
from (
  select mentor_id, array_agg(distinct j order by j) as jenjangs
  from public.courses c, unnest(c.jenjang) as j
  where c.mentor_id is not null
  group by mentor_id
) sub
where p.id = sub.mentor_id
  and p.role = 'mentor'
  and p.jenjang_diampu is null;

-- ---------------------------------------------------------------------------
-- 5. Helper: jenjang profil pengguna saat ini (NULL = belum ditandai).
--    SECURITY DEFINER seperti is_admin() supaya bisa membaca profiles
--    tanpa terhalang RLS profiles (migrasi 074).
-- ---------------------------------------------------------------------------
create or replace function public.current_profile_jenjang()
returns text
language sql
security definer
stable
set search_path = public
as $$
  select jenjang from public.profiles where id = auth.uid();
$$;

grant execute on function public.current_profile_jenjang() to authenticated;

-- ---------------------------------------------------------------------------
-- 6. RLS courses: siswa hanya melihat kursus jenjangnya.
--    Mentor/admin melihat semua (alur kerja mereka tidak berubah).
--    Siswa yang sudah mengambil kursus tetap bisa membaca barisnya,
--    supaya Kursus Saya tidak hilang bila jenjangnya berubah.
--    Jenjang NULL (siswa lama) = jalur SMA/SMK seperti sebelum Fase 1.
-- ---------------------------------------------------------------------------
drop policy if exists "courses_select_authenticated" on public.courses;
create policy "courses_select_authenticated"
  on public.courses for select to authenticated
  using (
    public.is_admin()
    or public.is_mentor()
    or exists (
      select 1 from public.enrollments e
      where e.course_id = courses.id and e.user_id = auth.uid()
    )
    or (
      case
        when public.current_profile_jenjang() is null
          then jenjang && array['sma', 'smk']::text[]
        else jenjang @> array[public.current_profile_jenjang()]
      end
    )
  );

-- ---------------------------------------------------------------------------
-- 7. RLS enrollments: siswa tidak bisa mengambil kursus di luar
--    jenjangnya. Aturan 022 dipertahankan (admin tidak mendaftar sebagai
--    peserta; admin mendaftarkan siswa lain lewat kebijakan terpisah
--    enrollments_admin_insert yang tidak diubah di sini).
-- ---------------------------------------------------------------------------
drop policy if exists "enrollments_insert_own" on public.enrollments;
create policy "enrollments_insert_own"
  on public.enrollments for insert to authenticated
  with check (
    user_id = auth.uid()
    and not public.is_admin()
    and (
      -- Mentor yang mengambil kursus (alur lama) tidak dibatasi jenjang;
      -- pembatasan hanya untuk siswa.
      public.is_mentor()
      or exists (
        select 1 from public.courses c
        where c.id = course_id
          and (
            case
              when public.current_profile_jenjang() is null
                then c.jenjang && array['sma', 'smk']::text[]
              else c.jenjang @> array[public.current_profile_jenjang()]
            end
          )
      )
    )
  );

-- ---------------------------------------------------------------------------
-- 8. RPC decide_school_submission (038) + salin jenjang pengajuan ke
--    sekolah yang dibuat/ditemukan. Badan fungsi sama persis dengan 038,
--    ditambah: insert sekolah membawa jenjang, dan sekolah lama yang
--    jenjangnya masih NULL diisi dari pengajuan.
-- ---------------------------------------------------------------------------
create or replace function public.decide_school_submission(
  p_submission_id uuid,
  p_decision text,
  p_note text,
  p_admin_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sub record;
  v_school_id uuid;
  v_province_name text;
  v_regency_name text;
  v_now timestamptz := now();
begin
  if not public.is_admin() then
    raise exception 'only an admin can decide a school submission';
  end if;
  if p_decision not in ('approved', 'rejected') then
    raise exception 'decision must be approved or rejected';
  end if;

  select * into v_sub
  from public.school_submissions
  where id = p_submission_id
  for update;
  if not found then
    raise exception 'school submission not found';
  end if;
  if v_sub.status <> 'pending' then
    raise exception 'school submission already decided (%)', v_sub.status;
  end if;

  if p_decision = 'rejected' then
    update public.school_submissions
    set status = 'rejected',
        decision_note = nullif(btrim(coalesce(p_note, '')), ''),
        decided_by = p_admin_id,
        decided_at = v_now
    where id = p_submission_id;
    return null;
  end if;

  -- B4: konversi kode wilayah -> nama referensi sebelum pencocokan/insert.
  if v_sub.province is not null then
    select name into v_province_name
    from public.ref_provinces
    where code = v_sub.province;
  end if;
  if v_sub.regency is not null then
    select name into v_regency_name
    from public.ref_regencies
    where code = v_sub.regency;
  end if;
  v_province_name := coalesce(v_province_name, v_sub.province);
  v_regency_name := coalesce(v_regency_name, v_sub.regency);

  -- Cari sekolah yang cocok dulu — jangan buat duplikat (NPSN dulu).
  if v_sub.npsn is not null and btrim(v_sub.npsn) <> '' then
    select id into v_school_id
    from public.schools
    where npsn = v_sub.npsn;
  end if;
  if v_school_id is null then
    select id into v_school_id
    from public.schools
    where lower(btrim(name)) = lower(btrim(v_sub.name))
      and province is not distinct from v_province_name
      and regency is not distinct from v_regency_name;
  end if;

  if v_school_id is null then
    insert into public.schools (name, npsn, province, regency, city, is_verified, created_by, jenjang)
    values (
      btrim(v_sub.name),
      nullif(btrim(coalesce(v_sub.npsn, '')), ''),
      v_province_name,
      v_regency_name,
      v_regency_name,
      true,
      p_admin_id,
      v_sub.jenjang
    )
    returning id into v_school_id;
  elsif v_sub.jenjang is not null then
    -- Sekolah lama yang belum tertandai: isi jenjang dari pengajuan.
    update public.schools
    set jenjang = v_sub.jenjang
    where id = v_school_id and jenjang is null;
  end if;

  update public.school_submissions
  set status = 'approved',
      school_id = v_school_id,
      decision_note = nullif(btrim(coalesce(p_note, '')), ''),
      decided_by = p_admin_id,
      decided_at = v_now
  where id = p_submission_id;

  update public.profiles
  set school_id = v_school_id
  where id = v_sub.user_id;

  return v_school_id;
end;
$$;

grant execute on function public.decide_school_submission(uuid, text, text, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Verifikasi setelah Run (jalankan terpisah, jangan ikut ter-apply):
--
--   select jenjang, count(*) from public.schools group by jenjang;
--   -- harapan: mayoritas sma/smk, smp sedikit/nol, null = nama tidak jelas
--
--   select id, title, jenjang from public.courses order by title;
--   -- harapan: 10 kursus lama semuanya {sma,smk}
--
--   select role, jenjang, count(*) from public.profiles
--   group by role, jenjang order by role, jenjang;
--
--   select name, jenjang_diampu from public.profiles where role = 'mentor';
--
--   select policyname, cmd, qual, with_check from pg_policies
--   where tablename in ('courses', 'enrollments')
--   order by tablename, policyname;
-- ---------------------------------------------------------------------------
