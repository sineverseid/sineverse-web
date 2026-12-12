-- SINEVERSE migration 093 — Fase 4 jalur SMP: penanda jenjang karya.
--
-- Konteks: satu platform dua jenjang (target launching 1 Jan 2027), tanpa
-- maskot. Fase 1 (090) penanda jenjang, Fase 2 (091) keamanan anak +
-- persetujuan orang tua (izin tampil karya berlapis), Fase 3 (092)
-- kurikulum SMP. Fase 4: tampilan siswa SMP — menu ramping 6, beranda,
-- pelajaran ringkas, halaman Karya + Etalase SMP terpisah, halaman
-- Proyek kelompok, profil SMP.
--
-- Masalah yang diselesaikan migrasi ini: tabel films tidak punya penanda
-- jenjang, sehingga Etalase SMP tidak bisa dibedakan dari etalase umum
-- SMA/SMK di client tanpa membaca profil pemilik (RLS profiles menutup
-- baris pengguna lain). Penegakan izin tampil karya SMP sudah ada di 091
-- (film_public_allowed + trigger); migrasi ini hanya menambah penanda
-- jenjang pada karya itu sendiri:
--   * films.jenjang ('smp'/'sma'/'smk', null = karya lama belum ditandai)
--   * backfill dari profiles.jenjang pemilik karya
--   * trigger insert: jenjang karya diisi dari jenjang pemilik bila
--     client tidak mengisinya (client Fase 4 sengaja tidak mengisi,
--     supaya tetap jalan sebelum migrasi ini diterapkan)
--   * indeks etalase per jenjang
-- Etalase umum di client menyaring jenjang 'smp' keluar; Etalase SMP
-- hanya mengambil jenjang 'smp' terbit + publik (izin lengkap + kurasi
-- tetap ditegakkan 091).
--
-- PRASYARAT: jalankan SETELAH 089, 090, 091, 092. Migrasi ini menolak
-- jalan bila kolom profiles.jenjang belum ada (090 belum diterapkan).
-- Idempotent: kolom if-not-exists, backfill hanya baris null, trigger
-- drop-lalu-buat. Menjalankan dua kali tidak merusak apa pun.
--
-- Cara menerapkan: Supabase Dashboard -> SQL Editor -> paste file ini
-- -> Run. TIDAK diterapkan otomatis (akses DB platform belum tersedia).

-- ---------------------------------------------------------------------------
-- 0. Prasyarat Fase 1
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'jenjang'
  ) then
    raise exception 'Kolom profiles.jenjang belum ada — jalankan migrasi 090 (Fase 1) sebelum 093.';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 1. Kolom penanda jenjang karya
-- ---------------------------------------------------------------------------
alter table public.films
  add column if not exists jenjang text
  check (jenjang is null or jenjang in ('smp', 'sma', 'smk'));

comment on column public.films.jenjang is
  'Jenjang pemilik karya (Fase 4 SMP, migrasi 093). null = karya lama belum ditandai. Etalase SMP hanya jenjang smp; etalase umum menyaring smp keluar.';

-- Backfill karya yang sudah ada dari jenjang pemiliknya. Karya pemilik
-- tanpa penanda (siswa lama) tetap null = jalur SMA/SMK seperti semula.
update public.films f
set jenjang = p.jenjang
from public.profiles p
where p.id = f.owner_id
  and f.jenjang is null
  and p.jenjang is not null;

-- ---------------------------------------------------------------------------
-- 2. Trigger: isi jenjang karya dari pemilik saat insert
-- ---------------------------------------------------------------------------
create or replace function public.set_film_jenjang()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.jenjang is null then
    select p.jenjang into new.jenjang
    from public.profiles p
    where p.id = new.owner_id;
  end if;
  return new;
end;
$$;

drop trigger if exists films_set_jenjang on public.films;
create trigger films_set_jenjang
  before insert on public.films
  for each row execute function public.set_film_jenjang();

-- ---------------------------------------------------------------------------
-- 3. Indeks etalase per jenjang
-- ---------------------------------------------------------------------------
create index if not exists films_etalase_jenjang_idx
  on public.films (jenjang, status, visibility, created_at desc);

-- ---------------------------------------------------------------------------
-- Verifikasi (jalankan manual setelah Run):
--   select jenjang, status, visibility, count(*) from public.films
--   group by 1, 2, 3 order by 1, 2, 3;
--   -- Karya SMP tampil publik harus 0 sebelum izin tampil + kurasi:
--   select count(*) from public.films
--   where jenjang = 'smp' and status = 'published' and visibility = 'public';
-- ---------------------------------------------------------------------------
