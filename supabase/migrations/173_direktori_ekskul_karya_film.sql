-- ============================================================================
-- SINEVERSE — Migrasi 173: Direktori ekskul & karya film sekolah (19 Des 2026)
--
-- Keputusan Arif: tampilkan 9 ekskul terverifikasi + 5 menunggu konfirmasi
-- + 63 pernah berkarya film, dengan label berbeda dan jujur.
-- Sumber: riset 11-12 Des 2026 (klasifikasi-ekskul-film.md).
--
--   * film_clubs.category: 'terverifikasi' | 'menunggu_konfirmasi' |
--     'pernah_berkarya'. Yang 63 TIDAK dilabeli ekskul: nama barisnya
--     'Pernah Berkarya Film', tampil atas nama sekolahnya.
--   * school_name/region: snapshot nama sekolah hasil riset, supaya
--     sekolah yang tidak ada di direktori schools (mis. madrasah MAN/MA,
--     direktori hanya SMA/SMK/SMP) tetap tampil jujur TANPA dibuatkan
--     baris sekolah palsu. school_id hanya diisi bila nama cocok persis
--     (nama + kabupaten/kota) di direktori live.
--   * evidence_year: label tahun karya/data bila ada di riset.
--   * Gabung klub (club_members) hanya untuk category 'terverifikasi'
--     (server-side): yang menunggu konfirmasi & pernah berkarya tidak
--     punya tombol gabung dan tidak bisa digabungi lewat API.
--   * Perbaikan data lama: 'Movie Mansagres' (MAN 1 Gresik) sebelumnya
--     nyangkut ke SMAN 1 Gresik karena pola ilike '%MAN 1 Gresik%' di
--     migrasi 136. MAN tidak ada di direktori, jadi school_id dikosongkan
--     dan nama sekolahnya disimpan di school_name.
--
-- Idempotent: insert dilewati bila baris kategori+sekolah yang sama ada.
-- ============================================================================

alter table public.film_clubs
  add column if not exists category text not null default 'terverifikasi',
  add column if not exists school_name text,
  add column if not exists region text,
  add column if not exists evidence_year text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'film_clubs_category_check'
       and conrelid = 'public.film_clubs'::regclass
  ) then
    alter table public.film_clubs
      add constraint film_clubs_category_check
      check (category in ('terverifikasi', 'menunggu_konfirmasi', 'pernah_berkarya'));
  end if;
end $$;

-- Trigger penjaga: kategori hanya boleh diubah admin (auth.uid() null =
-- migrasi/service, diizinkan). Status tetap seperti migrasi 135.
create or replace function public.guard_film_club_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if new.status is distinct from old.status then
    if auth.uid() is not null and not public.is_admin() then
      raise exception 'Status ekskul film hanya bisa diubah oleh admin.';
    end if;
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
  end if;
  if new.category is distinct from old.category then
    if auth.uid() is not null and not public.is_admin() then
      raise exception 'Kategori ekskul film hanya bisa diubah oleh admin.';
    end if;
  end if;
  return new;
end;
$fn$;

-- 9 terverifikasi yang sudah ada (migrasi 136): beri snapshot sekolah.
update public.film_clubs set category='terverifikasi', school_name='SMA Al Ma''soem', region='Bandung, Jawa Barat' where name='Filmmaker Club';
update public.film_clubs set category='terverifikasi', school_name='SMAN 45 Jakarta', region='Jakarta Timur, DKI Jakarta' where name='SPECTR45 Cinematography';
update public.film_clubs set category='terverifikasi', school_name='SMK PGRI 3 Malang (Skariga)', region='Malang, Jawa Timur' where name='Broadcasting & Film Maker';
update public.film_clubs set category='terverifikasi', school_name='SMA Muhammadiyah 1 Temanggung', region='Temanggung, Jawa Tengah' where name='MUHITA Studio';
update public.film_clubs set category='terverifikasi', school_name='SMAN 1 Gresik (SMANSIGRES)', region='Gresik, Jawa Timur' where name='EXPOSE';
update public.film_clubs set category='terverifikasi', school_name='MAN 1 Gresik', region='Gresik, Jawa Timur' where name='Movie Mansagres';
update public.film_clubs set category='terverifikasi', school_name='SMAN 2 Sangatta Utara', region='Kutai Timur, Kalimantan Timur' where name='Cinema Mandara';
update public.film_clubs set category='terverifikasi', school_name='SMAN 9 Manado', region='Manado, Sulawesi Utara' where name='Binix Sinematografi';
update public.film_clubs set category='terverifikasi', school_name='SMKS Katolik Kefamenanu', region='Timor Tengah Utara, NTT' where name='Kefaska Film Community';
update public.film_clubs set school_id = null where name = 'Movie Mansagres';

-- 5 menunggu konfirmasi (bernama, status aktif belum terkonfirmasi).
insert into public.film_clubs (school_id, name, description, status, category, school_name, region, evidence_year)
select v.school_id, v.name, v.description, v.status, v.category, v.school_name, v.region, v.evidence_year
from (values
  ((select id from public.schools where name='SMAN 14 BEKASI' and regency='Kota Bekasi' limit 1), 'Poetranesia', 'Ekskul film Poetranesia (dulu Elang Jawa), divisi film SPASI. Data lama, status aktif masih menunggu konfirmasi.', 'approved', 'menunggu_konfirmasi', 'SMAN 14 Kota Bekasi', 'Bekasi, Jawa Barat', 'Data 2015–2016'),
  ((select id from public.schools where name='SMKN 10 BANDUNG' and regency='Kota Bandung' limit 1), 'Sinematografi', 'Ekskul Sinematografi; sekolah juga punya jurusan Produksi Film. Aktivitas lomba dan status aktif masih menunggu konfirmasi.', 'approved', 'menunggu_konfirmasi', 'SMKN 10 Bandung', 'Bandung, Jawa Barat', null),
  ((select id from public.schools where name='SMAN 22 SURABAYA' and regency='Kota Surabaya' limit 1), 'Sinematografi', 'Ekskul Sinematografi (film). Tahun prestasi dan status aktif masih menunggu konfirmasi.', 'approved', 'menunggu_konfirmasi', 'SMAN 22 Surabaya', 'Surabaya, Jawa Timur', null),
  ((select id from public.schools where name='SMKS BINA AM MAMUR' and regency='Kabupaten Tangerang' limit 1), 'Sinematografi', 'Ekskul Sinematografi tercatat di daftar ekskul sekolah. Status aktif dan prestasi lomba masih menunggu konfirmasi.', 'approved', 'menunggu_konfirmasi', 'SMKS Bina Am Ma''mur (SMK BAM)', 'Cikupa, Kabupaten Tangerang, Banten', null),
  ((select id from public.schools where name='SMAN 1 MANGGAR' and regency='Kabupaten Belitung Timur' limit 1), 'JURNIFO', 'JURNIFO (Jurnalis dan Fotografi). Status aktif sebagai ekskul film masih menunggu konfirmasi.', 'approved', 'menunggu_konfirmasi', 'SMAN 1 Manggar', 'Belitung Timur, Kep. Bangka Belitung', null)
) as v(school_id, name, description, status, category, school_name, region, evidence_year)
where not exists (
  select 1 from public.film_clubs f
   where f.category = v.category and f.school_name = v.school_name
);

-- 63 pernah berkarya film (bukti lomba/partisipasi saja, BUKAN ekskul).
insert into public.film_clubs (school_id, name, description, status, category, school_name, region, evidence_year)
select v.school_id, v.name, v.description, v.status, v.category, v.school_name, v.region, v.evidence_year
from (values
  ((select id from public.schools where name='SMA ISLAM AL AZHAR 9 YOGYAKARTA' and regency='Kabupaten Sleman' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (terverifikasi (situs sekolah + sk puspresnas)). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMA Islam Al Azhar 9 Yogyakarta', 'Yogyakarta, DI Yogyakarta', null),
  ((select id from public.schools where name='SMAN 1 SRAGEN' and regency='Kabupaten Sragen' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (terverifikasi). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 1 Sragen', 'Sragen, Jawa Tengah', null),
  ((select id from public.schools where name='SMAN 1 SLAWI' and regency='Kabupaten Tegal' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 1 Slawi', 'Tegal, Jawa Tengah', null),
  ((select id from public.schools where name='SMKN 3 BANYUMAS' and regency='Kabupaten Banyumas' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMKN 3 Banyumas', 'Banyumas, Jawa Tengah', null),
  ((select id from public.schools where name='SMAN 2 PURWOKERTO' and regency='Kabupaten Banyumas' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (terverifikasi (situs sekolah)). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 2 Purwokerto', 'Purwokerto, Jawa Tengah', null),
  ((select id from public.schools where name='SMA NEGERI 1 SANDEN' and regency='Kabupaten Bantul' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 1 Sanden', 'Bantul, DI Yogyakarta', null),
  ((select id from public.schools where name='SMK NEGERI 1 PAJANGAN' and regency='Kabupaten Bantul' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMK Negeri 1 Pajangan', 'Bantul, DI Yogyakarta', null),
  ((select id from public.schools where name='SMA NEGERI 1 IMOGIRI' and regency='Kabupaten Bantul' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMA Negeri 1 Imogiri', 'Bantul, DI Yogyakarta', null),
  ((select id from public.schools where name='SMK TI PEMBANGUNAN' and regency='Kota Cimahi' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMK TI Pembangunan Cimahi', 'Cimahi, Jawa Barat', null),
  ((select id from public.schools where name='SMKS MUHAMMADIYAH 1 SUKOHARJO' and regency='Kabupaten Sukoharjo' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMK Muhammadiyah 01 Sukoharjo', 'Sukoharjo, Jawa Tengah', null),
  ((select id from public.schools where name='SMAN 3 WONOGIRI' and regency='Kabupaten Wonogiri' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMA Negeri 3 Wonogiri', 'Wonogiri, Jawa Tengah', null),
  (null, 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMA Unggulan CT ARSA Foundation', 'Sukoharjo, Jawa Tengah', null),
  ((select id from public.schools where name='SMAN 1 POLOKARTO' and regency='Kabupaten Sukoharjo' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 1 Polokarto', 'Sukoharjo, Jawa Tengah', null),
  ((select id from public.schools where name='SMKN 1 SUKALARANG' and regency='Kabupaten Sukabumi' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMK Negeri 1 Sukalarang', 'Sukabumi, Jawa Barat', null),
  ((select id from public.schools where name='SMAN 1 SUMBERPUCUNG' and regency='Kabupaten Malang' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 1 Sumberpucung', 'Malang, Jawa Timur', null),
  (null, 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMK IDN Boarding School Jonggol', 'Bogor, Jawa Barat', null),
  ((select id from public.schools where name='SMK NEGERI 1 PEKANBARU' and regency='Kota Pekanbaru' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (terverifikasi). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMK Negeri 1 Pekanbaru', 'Pekanbaru, Riau', null),
  ((select id from public.schools where name='SMKS PELITA GEDONG TATAAN' and regency='Kabupaten Pesawaran' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (terverifikasi). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMKS Pelita Gedong Tataan', 'Pesawaran, Lampung', null),
  ((select id from public.schools where name='SMAN 4 KOTA JAMBI' and regency='Kota Jambi' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (terverifikasi). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 4 Kota Jambi', 'Jambi, Jambi', null),
  ((select id from public.schools where name='SMAN TITIAN TERAS' and regency='Kabupaten Muaro Jambi' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN Titian Teras', 'Muaro Jambi, Jambi', null),
  (null, 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (terverifikasi (berita)). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 1 Semendawai Timur', 'OKU Timur, Sumatera Selatan', null),
  (null, 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (terverifikasi (situs sekolah)). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'MAN 1 Palembang', 'Palembang, Sumatera Selatan', null),
  ((select id from public.schools where name='SMAN 1 TEMBILAHAN' and regency='Kabupaten Indragiri Hilir' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 1 Tembilahan', 'Indragiri Hilir, Riau', null),
  ((select id from public.schools where name='SMAN 1 HARAU' and regency='Kabupaten Lima Puluh Kota' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba — tahun juara nasional belum terverifikasi). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 1 Harau', 'Lima Puluh Kota, Sumatera Barat', null),
  ((select id from public.schools where name='SMKN 1 BUKIT SUNDI' and regency='Kabupaten Solok' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMKN 1 Bukit Sundi', 'Solok, Sumatera Barat', null),
  (null, 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'MAN 1 Kota Batam', 'Batam, Kep. Riau', null),
  ((select id from public.schools where name='SMAN 6 PONTIANAK' and regency='Kota Pontianak' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti partisipasi festival). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 6 Pontianak', 'Pontianak, Kalimantan Barat', null),
  ((select id from public.schools where name='SMKN 2 SINGKAWANG' and regency='Kota Singkawang' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti partisipasi festival). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMKN 2 Singkawang', 'Singkawang, Kalimantan Barat', null),
  ((select id from public.schools where name='SMAN 5 PONTIANAK' and regency='Kota Pontianak' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 5 Pontianak', 'Pontianak, Kalimantan Barat', null),
  ((select id from public.schools where name='SMAN 1 BATU AMPAR' and regency='Kabupaten Kubu Raya' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMA Negeri 1 Batu Ampar', 'Kubu Raya, Kalimantan Barat', null),
  (null, 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba — kota belum terverifikasi). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMA Harapan Bangsa', 'Pontianak, Kalimantan Barat', null),
  ((select id from public.schools where name='SMAN 1 PONTIANAK' and regency='Kota Pontianak' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 1 Pontianak', 'Pontianak, Kalimantan Barat', null),
  (null, 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba — kota belum terverifikasi). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMA Binjai Hulu', 'Sintang, Kalimantan Barat', null),
  ((select id from public.schools where name='SMAN 1 SUNGAI RAYA' and regency='Kabupaten Kubu Raya' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 1 Sungai Raya', 'Kubu Raya, Kalimantan Barat', null),
  ((select id from public.schools where name='SMAN 1 BANJARBARU' and regency='Kota Banjarbaru' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 1 Banjarbaru', 'Banjarbaru, Kalimantan Selatan', null),
  (null, 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (terverifikasi). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'MAN Kotawaringin Timur', 'Kotawaringin Timur, Kalimantan Tengah', null),
  (null, 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba — tingkat belum terverifikasi). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'MAN Barito Selatan', 'Barito Selatan, Kalimantan Tengah', null),
  (null, 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (terverifikasi (situs pesantren)). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'MA Al-Ikhlas Ujung', 'Bone, Sulawesi Selatan', null),
  ((select id from public.schools where name='SMAN 1 PASANGKAYU' and regency='Kabupaten Pasangkayu' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba — sumber video, perlu konfirmasi). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'UPTD SMAN 1 Pasangkayu', 'Pasangkayu, Sulawesi Barat', null),
  (null, 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 2 Sidrap', 'Sidenreng Rappang, Sulawesi Selatan', null),
  (null, 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 3 Sidrap', 'Sidenreng Rappang, Sulawesi Selatan', null),
  (null, 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMKN 3 Sidrap', 'Sidenreng Rappang, Sulawesi Selatan', null),
  ((select id from public.schools where name='SMAN 1 TOILI BARAT' and regency='Kabupaten Banggai' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 1 Toili Barat', 'Banggai, Sulawesi Tengah', null),
  (null, 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'MA Darul Ulum Toili', 'Banggai, Sulawesi Tengah', null),
  ((select id from public.schools where name='SMKN 3 LUWUK' and regency='Kabupaten Banggai' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMK 3 Luwuk', 'Banggai, Sulawesi Tengah', null),
  ((select id from public.schools where name='SMA NEGERI 2 SIGI' and regency='Kabupaten Sigi' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 2 Sigi', 'Sigi, Sulawesi Tengah', null),
  ((select id from public.schools where name='SMAS YPST PORAME' and regency='Kabupaten Sigi' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMA Swasta YPST Porame', 'Sigi, Sulawesi Tengah', null),
  ((select id from public.schools where name='SMKS KRISTEN MAKALE' and regency='Kabupaten Tana Toraja' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba (2021, lama)). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMK Kristen Makale', 'Tana Toraja, Sulawesi Selatan', 'Karya 2021'),
  ((select id from public.schools where name='SMA NEGERI  7 PINRANG' and regency='Kabupaten Pinrang' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 7 Pinrang', 'Pinrang, Sulawesi Selatan', null),
  ((select id from public.schools where name='SMA NEGERI 1 PINRANG' and regency='Kabupaten Pinrang' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 1 Pinrang', 'Pinrang, Sulawesi Selatan', null),
  ((select id from public.schools where name='SMAN BALI MANDARA' and regency='Kabupaten Buleleng' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba — tahun belum terverifikasi). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN Bali Mandara', 'Buleleng, Bali', null),
  ((select id from public.schools where name='SMAN 1 DENPASAR' and regency='Kota Denpasar' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (terverifikasi (situs sekolah + pemprov bali)). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 1 Denpasar', 'Denpasar, Bali', null),
  ((select id from public.schools where name='SMKN 3 DENPASAR' and regency='Kota Denpasar' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMK Negeri 3 Denpasar', 'Denpasar, Bali', null),
  ((select id from public.schools where name='SMAS KATOLIK SOVERDI TUBAN' and regency='Kabupaten Badung' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMA Katolik Soverdi Tuban', 'Badung, Bali', null),
  ((select id from public.schools where name='SMAN 2 MENGWI' and regency='Kabupaten Badung' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba (2022)). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 2 Mengwi', 'Badung, Bali', 'Karya 2022'),
  (null, 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'MAS Al-Muhajirin Pepela', 'Rote Ndao, NTT', null),
  ((select id from public.schools where name='SMAN 2 LANGKE REMBONG' and regency='Kabupaten Manggarai' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba (2023)). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 2 Langke Rembong', 'Manggarai, NTT', 'Karya 2023'),
  ((select id from public.schools where name='SMKN 1 PRAYA' and regency='Kabupaten Lombok Tengah' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMKN 1 Praya', 'Lombok Tengah, NTB', null),
  ((select id from public.schools where name='SMAN 4 PRAYA' and regency='Kabupaten Lombok Tengah' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMAN 4 Praya', 'Lombok Tengah, NTB', null),
  ((select id from public.schools where name='SMKN 1 PRAYA TENGAH' and regency='Kabupaten Lombok Tengah' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMKN 1 Praya Tengah', 'Lombok Tengah, NTB', null),
  ((select id from public.schools where name='SMAN 8 AMBON' and regency='Kota Ambon' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMA Negeri 8 Ambon', 'Ambon, Maluku', null),
  ((select id from public.schools where name='SMAN 11 AMBON' and regency='Kota Ambon' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMA Negeri 11 Ambon', 'Ambon, Maluku', null),
  ((select id from public.schools where name='SMAN 4 AMBON' and regency='Kota Ambon' limit 1), 'Pernah Berkarya Film', 'Terbukti pernah berkarya/ikut lomba film (bukti lomba). Nama ekskul formal belum terverifikasi, jadi sekolah ini tidak dilabeli punya ekskul film.', 'approved', 'pernah_berkarya', 'SMA Negeri 4 Ambon', 'Ambon, Maluku', null)
) as v(school_id, name, description, status, category, school_name, region, evidence_year)
where not exists (
  select 1 from public.film_clubs f
   where f.category = v.category and f.school_name = v.school_name
);

-- Gabung hanya ekskul terverifikasi yang disetujui.
drop policy if exists "club_members_insert_own" on public.club_members;
create policy "club_members_insert_own"
  on public.club_members for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.film_clubs
       where id = club_id and status = 'approved' and category = 'terverifikasi'
    )
  );

-- Verifikasi: select category, count(*) from public.film_clubs
--   where status='approved' group by category;
-- Harus: terverifikasi 9, menunggu_konfirmasi 5, pernah_berkarya 63.
