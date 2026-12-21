-- 205: Kuesioner, rating kursus, rating mentor, dan saran Sineas Cilik
-- (21 Des 2026, perintah Arif). Sama seperti Ulasan Kursus Sineas Muda
-- (174) tetapi disesuaikan untuk anak: pernyataan bahasa anak dan
-- pilihan wajah senang di frontend, rating Mentor Sineas ikut diisi.
--
-- Gerbang selesai Cilik: semua tugas kursus (12 Penugasan Terstruktur
-- termasuk film solo akhir) sudah terkumpul bukan draf, atau sertifikat
-- kursus terbit. Isi sekali per kursus, tidak bisa diubah (tetap tanpa
-- policy update/delete).
--
-- Rating mentor Cilik dicatat juga ke mentor_ratings (tempat yang sama
-- dengan rating mentor Muda / KPI mentor) lewat trigger security
-- definer, karena policy restrictive 163 menolak insert langsung dari
-- siswa SMP. Nama mentor tidak pernah ditampilkan ke anak.
--
-- Hasil masuk Admin (/admin/ulasan), tidak langsung tampil. Arif/Admin
-- memilih tampil/sembunyi sama seperti Muda. Bila ditampilkan, ulasan
-- anak hanya nama depan TANPA foto profil dan tanpa nama sekolah
-- (perlindungan anak / PP TUNAS).

begin;

alter table public.course_reviews
  add column if not exists mentor_id uuid references public.profiles (id) on delete set null,
  add column if not exists mentor_rating int check (mentor_rating between 1 and 5);

-- Kursus Sineas Cilik selesai untuk siswa ini?
create or replace function public.cilik_course_completed(p_user uuid, p_course uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.certificates cert
    where cert.user_id = p_user and cert.course_id = p_course and cert.type = 'course'
  ) or (
    exists (
      select 1 from public.assignments a
      join public.lessons l on l.id = a.lesson_id
      join public.modules m on m.id = l.module_id
      where m.course_id = p_course
    )
    and not exists (
      select 1 from public.assignments a
      join public.lessons l on l.id = a.lesson_id
      join public.modules m on m.id = l.module_id
      where m.course_id = p_course
        and not exists (
          select 1 from public.submissions s
          where s.assignment_id = a.id and s.user_id = p_user and not s.is_draft
        )
    )
  );
$$;

revoke all on function public.cilik_course_completed(uuid, uuid) from public, anon;
grant execute on function public.cilik_course_completed(uuid, uuid) to authenticated;

-- Policy insert: cabang Muda sama seperti 174, cabang Cilik baru.
drop policy if exists "course_reviews_insert_own" on public.course_reviews;
create policy "course_reviews_insert_own"
  on public.course_reviews for insert to authenticated
  with check (
    user_id = auth.uid()
    and (
      (
        exists (
          select 1 from public.certificates cert
          where cert.user_id = auth.uid()
            and cert.course_id = course_reviews.course_id
            and cert.type = 'course'
        )
        and exists (
          select 1 from public.profiles p
          where p.id = auth.uid()
            and p.role = 'siswa'
            and (p.jenjang is null or p.jenjang in ('sma', 'smk'))
        )
        and exists (
          select 1 from public.courses c
          where c.id = course_reviews.course_id
            and c.jenjang && array['sma', 'smk']::text[]
        )
      )
      or
      (
        public.is_smp_student()
        and public.course_is_smp_pure(course_reviews.course_id)
        and public.cilik_course_completed(auth.uid(), course_reviews.course_id)
        and mentor_rating is not null
        and mentor_id is not null
        and exists (
          select 1 from public.courses c
          where c.id = course_reviews.course_id
            and (c.mentor_id = course_reviews.mentor_id
              or exists (
                select 1 from public.course_teachers ct
                where ct.course_id = c.id and ct.user_id = course_reviews.mentor_id
              ))
        )
      )
    )
  );

-- Rating mentor dari kuesioner dicatat ke mentor_ratings (KPI mentor,
-- tempat yang sama dengan Sineas Muda). Sekali isi: konflik diabaikan
-- supaya rating yang sudah ada tidak tertimpa diam-diam.
create or replace function public.tg_course_review_mentor_rating()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.mentor_id is not null and new.mentor_rating is not null then
    insert into public.mentor_ratings (student_id, mentor_id, course_id, rating)
    values (new.user_id, new.mentor_id, new.course_id, new.mentor_rating)
    on conflict (student_id, mentor_id, course_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_course_review_mentor_rating on public.course_reviews;
create trigger trg_course_review_mentor_rating
  after insert on public.course_reviews
  for each row execute function public.tg_course_review_mentor_rating();

-- Landing: ulasan anak yang dipilih Admin tampil nama depan saja,
-- tanpa foto profil. Ulasan Muda tetap seperti 174.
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
    case when p.jenjang = 'smp' then null else p.photo_url end as photo_url,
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

commit;
