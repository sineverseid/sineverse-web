-- SINEVERSE migration 094 — Fase 6 jalur SMP: publik + minat sekolah
-- mitra + kategori jenjang kompetisi/festival.
--
-- Konteks: satu platform dua jenjang (target launching 1 Jan 2027),
-- tanpa maskot. Fase 1 (090) penanda jenjang, Fase 2 (091) keamanan
-- anak + persetujuan orang tua, Fase 3 (092) kurikulum SMP, Fase 4
-- (093) tampilan siswa SMP + penanda jenjang karya. Fase 6: halaman
-- publik jalur SMP (/smp) dengan formulir minat SEKOLAH mitra (bukan
-- pendaftaran siswa langsung — jalur SMP dibuka bertahap lewat sekolah
-- mitra), materi penawaran sekolah, dan kategori festival SMP.
--
-- Isi migrasi ini:
--   * tabel school_partner_interests — minat sekolah mitra dari
--     formulir publik /smp. Tamu (anon) dan pengguna login hanya bisa
--     MENYISIPKAN; membaca/mengubah/menghapus hanya admin. Data kontak
--     sekolah tidak pernah terbaca publik.
--   * competitions.jenjang text[] — kategori jenjang kompetisi:
--     '{smp}' = kategori Film Pendek SMP, '{sma,smk}' = SMA/SMK,
--     null = kompetisi lama (era SMA/SMK, perilaku lama).
--   * trigger penjaga pengiriman karya kompetisi per jenjang:
--     siswa SMP hanya boleh mengirim ke kategori SMP dan hanya bila
--     persetujuan orang tua aktif (091); bukan siswa SMP tidak boleh
--     masuk kategori SMP. Penilaian rubrik proses+karya dan syarat
--     izin penayangan diatur di rancangan festival
--     (RANCANGAN-FESTIVAL-SMP.md), bukan di skema.
--
-- PRASYARAT: jalankan SETELAH 089, 090, 091, 092, 093. Migrasi ini
-- menolak jalan bila helper Fase 2 belum ada (091 belum diterapkan).
-- Idempotent: tabel/kolom if-not-exists, policy drop-lalu-buat,
-- trigger drop-lalu-buat. Menjalankan dua kali tidak merusak apa pun.
--
-- Cara menerapkan: Supabase Dashboard -> SQL Editor -> paste file ini
-- -> Run. TIDAK diterapkan otomatis (akses DB platform belum tersedia).
-- Sampai migrasi ini diterapkan, formulir minat di /smp menampilkan
-- pesan jujur bahwa formulir belum aktif (kode menurun aman), dan
-- kompetisi berjalan persis seperti sebelumnya.

-- ---------------------------------------------------------------------------
-- 0. Prasyarat Fase 1 + Fase 2
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'jenjang'
  ) then
    raise exception 'Kolom profiles.jenjang belum ada — jalankan migrasi 090 (Fase 1) sebelum 094.';
  end if;
  if to_regprocedure('public.is_smp_student(uuid)') is null
     or to_regprocedure('public.smp_account_active(uuid)') is null then
    raise exception 'Helper keamanan SMP belum ada — jalankan migrasi 091 (Fase 2) sebelum 094.';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 1. Minat sekolah mitra (formulir publik /smp)
-- ---------------------------------------------------------------------------
create table if not exists public.school_partner_interests (
  id uuid primary key default gen_random_uuid(),
  school_name text not null check (char_length(btrim(school_name)) between 2 and 160),
  city text not null check (char_length(btrim(city)) between 2 and 80),
  contact_name text not null check (char_length(btrim(contact_name)) between 2 and 120),
  -- Peran kontak di sekolah, mis. Kepala Sekolah / Guru Informatika /
  -- Pembina Ekskul. Teks bebas pendek, boleh kosong.
  contact_role text check (contact_role is null or char_length(contact_role) <= 80),
  email text not null check (char_length(email) between 3 and 160 and position('@' in email) > 1),
  phone text check (phone is null or char_length(phone) between 6 and 32),
  estimated_students int check (estimated_students is null or estimated_students between 1 and 10000),
  message text check (message is null or char_length(message) <= 2000),
  status text not null default 'baru'
    check (status in ('baru', 'dihubungi', 'pilot', 'selesai', 'tidak_lanjut')),
  admin_note text check (admin_note is null or char_length(admin_note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.school_partner_interests is
  'Minat sekolah mitra jalur SMP dari formulir publik /smp (Fase 6, migrasi 094). Bukan pendaftaran siswa. Hanya admin yang bisa membaca; tamu hanya menyisipkan.';

create index if not exists school_partner_interests_status_idx
  on public.school_partner_interests (status, created_at desc);

alter table public.school_partner_interests enable row level security;

-- Tamu dan pengguna login boleh menyatakan minat (insert saja).
-- Status awal dipaksa 'baru' dan catatan admin harus kosong supaya
-- pengirim tidak bisa memalsukan tindak lanjut.
drop policy if exists school_partner_interests_insert_public
  on public.school_partner_interests;
create policy school_partner_interests_insert_public
  on public.school_partner_interests
  for insert
  to anon, authenticated
  with check (status = 'baru' and admin_note is null);

-- Hanya admin membaca, menindaklanjuti, dan menghapus.
drop policy if exists school_partner_interests_admin_all
  on public.school_partner_interests;
create policy school_partner_interests_admin_all
  on public.school_partner_interests
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant insert on public.school_partner_interests to anon, authenticated;
grant select, update, delete on public.school_partner_interests to authenticated;

-- updated_at mengikuti pola tabel lain yang memakai trigger bersama
-- bila tersedia; bila tidak, kolom cukup diisi client admin.
do $$
begin
  if to_regprocedure('public.set_updated_at()') is not null then
    execute 'drop trigger if exists school_partner_interests_set_updated_at on public.school_partner_interests';
    execute 'create trigger school_partner_interests_set_updated_at before update on public.school_partner_interests for each row execute function public.set_updated_at()';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Kategori jenjang kompetisi / festival
-- ---------------------------------------------------------------------------
alter table public.competitions
  add column if not exists jenjang text[]
  check (
    jenjang is null
    or (
      cardinality(jenjang) between 1 and 3
      and jenjang <@ array['smp', 'sma', 'smk']::text[]
    )
  );

comment on column public.competitions.jenjang is
  'Kategori jenjang kompetisi (Fase 6 SMP, migrasi 094). {smp} = kategori Film Pendek SMP; {sma,smk} = SMA/SMK; null = kompetisi lama era SMA/SMK.';

-- Penjaga pengiriman karya: jenjang peserta harus sesuai kategori.
-- Hanya berlaku untuk profil siswa; mentor/admin (pengujian/pengelolaan)
-- tidak dibatasi trigger ini. Siswa SMP wajib persetujuan orang tua
-- aktif (091) untuk kategori apa pun yang memuat SMP.
create or replace function public.guard_competition_submission_jenjang()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_comp_jenjang text[];
  v_role text;
  v_is_smp boolean;
begin
  select jenjang into v_comp_jenjang
  from public.competitions
  where id = new.competition_id;

  select role into v_role
  from public.profiles
  where id = new.user_id;

  if v_role is distinct from 'siswa' then
    return new;
  end if;

  v_is_smp := public.is_smp_student(new.user_id);

  if v_is_smp then
    -- Siswa SMP hanya ke kategori yang secara eksplisit memuat SMP.
    -- Kompetisi lama (jenjang null) adalah era SMA/SMK: tertutup.
    if v_comp_jenjang is null or not ('smp' = any (v_comp_jenjang)) then
      raise exception 'Kategori kompetisi ini bukan untuk siswa SMP. Siswa SMP hanya dapat mengikuti kategori Film Pendek SMP.';
    end if;
    if not public.smp_account_active(new.user_id) then
      raise exception 'Akun siswa SMP belum aktif. Persetujuan orang tua/wali harus disetujui sebelum mengikuti kompetisi.';
    end if;
  else
    -- Bukan siswa SMP tidak masuk kategori khusus SMP.
    if v_comp_jenjang is not null
       and 'smp' = any (v_comp_jenjang)
       and not ('sma' = any (v_comp_jenjang) or 'smk' = any (v_comp_jenjang)) then
      raise exception 'Kategori Film Pendek SMP khusus untuk siswa SMP.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists competition_submissions_guard_jenjang
  on public.competition_submissions;
create trigger competition_submissions_guard_jenjang
  before insert on public.competition_submissions
  for each row execute function public.guard_competition_submission_jenjang();

-- ---------------------------------------------------------------------------
-- Verifikasi manual setelah Run (jalankan terpisah, baca hasilnya):
--   select count(*) from public.school_partner_interests;
--   select column_name from information_schema.columns
--     where table_name = 'competitions' and column_name = 'jenjang';
--   select tgname from pg_trigger
--     where tgname = 'competition_submissions_guard_jenjang';
-- Uji formulir: kirim minat dari /smp sebagai tamu, lalu pastikan
-- barisnya muncul di Admin -> Minat Sekolah SMP dan TIDAK terbaca
-- lewat REST anon (select harus kosong/ditolak).
-- ---------------------------------------------------------------------------
