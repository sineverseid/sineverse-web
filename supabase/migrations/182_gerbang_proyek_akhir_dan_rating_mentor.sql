-- 182: Gerbang Proyek Akhir kursus + Rating Mentor (21 Des 2026,
-- laporan Arif dari halaman kursus 0%).
--
-- 1) Praktik akhir (assignments.kind='final_practice', menempel di
--    pertemuan terakhir tiap kursus Sineas Muda) sebelumnya bisa
--    dibuka dan formulir kumpulnya tampil sejak awal kursus. Server
--    memang menolak lewat kunci antar-pertemuan (171), tetapi UI
--    memberi kesan bisa langsung dikerjakan.
--    Sekarang satu definisi gerbang dipakai UI + server:
--    final_practice_unlocked() = semua tugas mingguan dinilai kursus
--    terkumpul (bukan draf) DAN langkah wajib pertemuan terakhir
--    sebelum Tugas tuntas: pretest dikerjakan (bila ada), Materi
--    Inti dibuka, Video Ajar >=80% ditonton (bila ada), Presentasi
--    dibuka (bila ada). Itu urutan live Pretest -> Materi -> Tugas;
--    Forum/Posttest sesudah Tugas tidak mengunci praktik akhir.
--    Sineas Cilik tidak diubah; mentor/admin/founder mode pantau
--    tidak dikunci (sineverse_lock_applies).
--
-- 2) Rating mentor sebelumnya hanya digerbang enrollment, jadi bisa
--    diisi di awal kursus. Sekarang gerbangnya sama dengan Ulasan
--    Kursus (174): sertifikat kursus (type='course') sudah terbit.
--    Berlaku insert DAN update, supaya rating lama pun tidak bisa
--    diubah sebelum kursus selesai.

begin;

create or replace function public.final_practice_unlocked(
  p_user uuid,
  p_assignment uuid
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_kind text;
  v_lesson uuid;
  v_course uuid;
begin
  select coalesce(a.kind, 'weekly'), a.lesson_id, m.course_id
    into v_kind, v_lesson, v_course
  from public.assignments a
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  where a.id = p_assignment;
  if not found or v_kind <> 'final_practice' then
    return true;
  end if;
  if public.course_is_smp_pure(v_course) then
    return true;
  end if;
  if not public.sineverse_lock_applies(p_user, v_lesson) then
    return true;
  end if;

  -- Semua tugas mingguan dinilai di kursus ini terkumpul bukan draf.
  if exists (
    select 1
    from public.assignments a
    join public.lessons l on l.id = a.lesson_id
    join public.modules m on m.id = l.module_id
    where m.course_id = v_course
      and coalesce(a.kind, 'weekly') = 'weekly'
      and a.counts_toward_grade
      and not exists (
        select 1 from public.submissions s
        where s.assignment_id = a.id
          and s.user_id = p_user
          and coalesce(s.is_draft, false) = false
      )
  ) then
    return false;
  end if;

  -- Pretest pertemuan terakhir dikerjakan (bila ada).
  if exists (
    select 1 from public.quizzes q
    where q.lesson_id = v_lesson and q.kind = 'pretest'
      and not exists (
        select 1 from public.quiz_attempts qa
        where qa.quiz_id = q.id and qa.user_id = p_user
      )
  ) then
    return false;
  end if;

  -- Materi Inti pertemuan terakhir dibuka (ceklis per langkah 181,
  -- atau status lesson_progress lama).
  if not exists (
    select 1 from public.lesson_step_progress sp
    where sp.user_id = p_user and sp.lesson_id = v_lesson
      and sp.step_key = 'materi'
  ) and not exists (
    select 1 from public.lesson_progress lp
    where lp.user_id = p_user and lp.lesson_id = v_lesson
      and lp.status in ('in_progress', 'completed')
  ) then
    return false;
  end if;

  -- Video Ajar pertemuan terakhir >=80% ditonton (bila ada videonya).
  if exists (
    select 1 from public.lesson_resources lr
    where lr.lesson_id = v_lesson and lr.kind = 'video'
      and not exists (
        select 1 from public.video_watch_progress vw
        where vw.user_id = p_user
          and vw.lesson_resource_id = lr.id
          and vw.completed_at is not null
      )
  ) then
    return false;
  end if;

  -- Presentasi pertemuan terakhir dibuka (bila ada presentasinya).
  if exists (
    select 1 from public.lesson_resources lr
    where lr.lesson_id = v_lesson and lr.kind = 'pdf'
  ) and not exists (
    select 1 from public.lesson_step_progress sp
    where sp.user_id = p_user and sp.lesson_id = v_lesson
      and sp.step_key = 'presentasi'
  ) then
    return false;
  end if;

  return true;
end;
$$;

revoke all on function public.final_practice_unlocked(uuid, uuid) from public, anon;
grant execute on function public.final_practice_unlocked(uuid, uuid) to authenticated;

-- Penjaga server: pengumpulan praktik akhir ditolak sebelum gerbang
-- terbuka, dari jalur mana pun (kartu kursus, tab Tugas, tautan
-- langsung). Draf dan seed/service role tidak dijaga (pola 171).
create or replace function public.guard_final_practice_unlocked()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or coalesce(new.is_draft, false) then
    return new;
  end if;
  if not public.final_practice_unlocked(new.user_id, new.assignment_id) then
    raise exception 'Proyek akhir masih terkunci. Kumpulkan dulu semua tugas mingguan dan selesaikan langkah wajib pertemuan terakhir (pretest, materi, video, presentasi).';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_final_practice_182 on public.submissions;
create trigger trg_guard_final_practice_182
  before insert or update of is_draft on public.submissions
  for each row execute function public.guard_final_practice_unlocked();

-- Rating mentor: hanya setelah sertifikat kursus terbit (gerbang
-- yang sama dengan Ulasan Kursus migrasi 174). Pemeriksaan lewat
-- fungsi security definer: subquery policy lama ke profiles kena
-- RLS profiles (profil mentor tidak terbaca siswa), sehingga rating
-- sah pun selalu tertolak — terbukti saat uji migrasi ini.
create or replace function public.mentor_rating_allowed(
  p_student uuid,
  p_mentor uuid,
  p_course uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles p
                 where p.id = p_student and p.role = 'siswa')
     and exists (select 1 from public.enrollments e
                 where e.user_id = p_student and e.course_id = p_course)
     and exists (select 1 from public.certificates cert
                 where cert.user_id = p_student
                   and cert.course_id = p_course
                   and cert.type = 'course')
     and exists (select 1 from public.profiles p
                 where p.id = p_mentor and p.role = 'mentor')
     and (exists (select 1 from public.courses c
                  where c.id = p_course and c.mentor_id = p_mentor)
          or exists (select 1 from public.course_teachers ct
                     where ct.course_id = p_course and ct.user_id = p_mentor));
$$;

revoke all on function public.mentor_rating_allowed(uuid, uuid, uuid) from public, anon;
grant execute on function public.mentor_rating_allowed(uuid, uuid, uuid) to authenticated;

drop policy if exists mentor_ratings_insert on public.mentor_ratings;
create policy mentor_ratings_insert on public.mentor_ratings
  for insert to authenticated
  with check (
    student_id = auth.uid()
    and public.mentor_rating_allowed(student_id, mentor_id, course_id)
  );

drop policy if exists mentor_ratings_update on public.mentor_ratings;
create policy mentor_ratings_update on public.mentor_ratings
  for update to authenticated
  using (student_id = auth.uid())
  with check (
    student_id = auth.uid()
    and public.mentor_rating_allowed(student_id, mentor_id, course_id)
  );

commit;
