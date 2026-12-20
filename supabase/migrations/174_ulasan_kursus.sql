-- 174: Ulasan Kursus (20 Des 2026, perintah Arif).
--
-- Siswa Sineas Muda yang menyelesaikan satu kursus (sertifikat
-- type='course' terbit) mengisi SEKALI per kursus: rating bintang 1-5,
-- kuesioner akhir kursus (8 pernyataan skala 1-5), saran (boleh kosong),
-- dan ulasan tertulis. Ulasan TIDAK bisa diubah/dihapus siswa setelah
-- terkirim (tidak ada policy update/delete). Selesai kursus berikutnya =
-- ulasan baru untuk kursus itu (unique user_id + course_id).
--
-- Admin memilih ulasan yang ditampilkan di halaman depan
-- (is_featured) lewat RPC set_course_review_featured; isi ulasan tidak
-- bisa diubah admin. Landing membaca lewat RPC security definer
-- (anon tidak membaca tabel langsung): hanya nama depan + foto profil.
--
-- Sineas Cilik (jenjang smp) tidak ikut: menampilkan nama/foto anak SMP
-- ke publik menyentuh perlindungan anak (PP TUNAS). profiles.jenjang
-- null = siswa lama Sineas Muda (migrasi 090), tetap boleh.
--
-- Kuesioner lama per pertemuan (tabel questionnaires, migrasi 084)
-- TIDAK dihapus: data historis dipertahankan, UI-nya saja yang diganti
-- kuesioner akhir kursus ini.

-- Validasi kuesioner: tepat 8 angka bulat 1-5. Fungsi immutable karena
-- CHECK constraint tidak boleh berisi subquery.
create or replace function public.valid_course_questionnaire(value jsonb)
returns boolean
language plpgsql
immutable
as $$
declare
  item jsonb;
begin
  if jsonb_typeof(value) <> 'array' or jsonb_array_length(value) <> 8 then
    return false;
  end if;
  for item in select * from jsonb_array_elements(value) loop
    if jsonb_typeof(item) <> 'number'
      or (item)::numeric <> trunc((item)::numeric)
      or (item)::numeric < 1
      or (item)::numeric > 5 then
      return false;
    end if;
  end loop;
  return true;
end;
$$;

create table if not exists public.course_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  -- 8 jawaban skala 1-5 (Sangat tidak setuju .. Sangat setuju).
  questionnaire jsonb not null
    check (public.valid_course_questionnaire(questionnaire)),
  suggestion text,
  review text not null check (char_length(btrim(review)) >= 10),
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, course_id)
);

create index if not exists course_reviews_course_id_idx
  on public.course_reviews (course_id);
create index if not exists course_reviews_featured_idx
  on public.course_reviews (is_featured, created_at desc);

alter table public.course_reviews enable row level security;

-- Siswa mengirim ulasannya sendiri, hanya untuk kursus yang sudah
-- selesai (sertifikat kursus terbit) dan hanya Sineas Muda.
drop policy if exists "course_reviews_insert_own" on public.course_reviews;
create policy "course_reviews_insert_own"
  on public.course_reviews for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1
      from public.certificates cert
      where cert.user_id = auth.uid()
        and cert.course_id = course_reviews.course_id
        and cert.type = 'course'
    )
    and exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role = 'siswa'
        and (p.jenjang is null or p.jenjang in ('sma', 'smk'))
    )
    and exists (
      select 1
      from public.courses c
      where c.id = course_reviews.course_id
        and c.jenjang && array['sma', 'smk']::text[]
    )
  );

-- Baca: pemilik sendiri, Admin, Founder. Anon tidak membaca tabel;
-- landing memakai RPC get_featured_course_reviews di bawah.
drop policy if exists "course_reviews_select_own_admin" on public.course_reviews;
create policy "course_reviews_select_own_admin"
  on public.course_reviews for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_admin()
    or public.is_founder()
  );

-- Sengaja TIDAK ada policy update/delete: ulasan sekali kirim tidak
-- bisa diubah/dihapus siswa maupun admin. Satu-satunya perubahan yang
-- diizinkan adalah is_featured lewat RPC berikut.

create or replace function public.set_course_review_featured(
  p_id uuid,
  p_featured boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not (public.is_admin() or public.is_founder()) then
    raise exception 'Hanya Admin/Founder yang dapat memilih ulasan tampil.';
  end if;
  update public.course_reviews
  set is_featured = p_featured
  where id = p_id;
  if not found then
    raise exception 'Ulasan tidak ditemukan.';
  end if;
end;
$$;

revoke all on function public.set_course_review_featured(uuid, boolean) from public, anon;
grant execute on function public.set_course_review_featured(uuid, boolean) to authenticated;

-- Ulasan terpilih untuk landing (sebelum login): nama depan saja +
-- foto profil akun. Tanpa nama lengkap, tanpa data pribadi lain.
create or replace function public.get_featured_course_reviews(
  p_limit int default 6
)
returns table (
  first_name text,
  photo_url text,
  course_title text,
  rating int,
  review text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    split_part(btrim(coalesce(p.name, 'Siswa')), ' ', 1) as first_name,
    p.photo_url,
    c.title as course_title,
    r.rating,
    r.review,
    r.created_at
  from public.course_reviews r
  join public.profiles p on p.id = r.user_id
  join public.courses c on c.id = r.course_id
  where r.is_featured
  order by r.created_at desc
  limit greatest(1, least(coalesce(p_limit, 6), 24));
$$;

revoke all on function public.get_featured_course_reviews(int) from public;
grant execute on function public.get_featured_course_reviews(int) to anon, authenticated;

-- Ringkasan landing: jumlah siswa Sineas Muda terdaftar, jumlah
-- ulasan, rata-rata rating. Angka asli dari database, tanpa karangan.
create or replace function public.get_course_review_summary()
returns table (
  total_students bigint,
  total_reviews bigint,
  avg_rating numeric
)
language sql
stable
security definer
set search_path = public
as $$
  select
    (
      select count(distinct e.user_id)
      from public.enrollments e
      join public.courses c on c.id = e.course_id
      where c.jenjang && array['sma', 'smk']::text[]
    ) as total_students,
    (select count(*) from public.course_reviews) as total_reviews,
    (select round(avg(rating)::numeric, 1) from public.course_reviews) as avg_rating;
$$;

revoke all on function public.get_course_review_summary() from public;
grant execute on function public.get_course_review_summary() to anon, authenticated;
