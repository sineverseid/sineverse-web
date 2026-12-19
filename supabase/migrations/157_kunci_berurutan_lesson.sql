-- 157: Kunci berurutan penuh langkah lesson Sineas Muda (19 Des 2026).
-- Arif menemukan materi dan bahkan Kuesioner terbuka padahal pengerjaan
-- harus berurutan. Penyebab di halaman: materi otomatis ditandai mulai
-- saat lesson dibuka dan kunci tiap langkah hanya melihat langkah tepat
-- sebelumnya. Halaman diperbaiki terpisah; migrasi ini menegakkan urutan
-- yang sama di server supaya jalan pintas (tautan langsung / insert
-- langsung) tetap tertutup:
--   Pretest -> Materi -> Tugas -> Forum (2 posting) -> Posttest -> Kuesioner
-- Tautan Kelas Daring tidak dijaga di server: pengakuannya hanya klik
-- client-side dan kelasnya level course, bukan lesson; langkah itu
-- tetap terkunci kumulatif di halaman.
--
-- Hanya berlaku untuk siswa Sineas Muda: admin/founder/mentor pengampu
-- mode pantau dan Sineas Cilik (alur ringkas sendiri) tidak dijaga.
-- Insert tanpa sesi (auth.uid() null, seed/service role) dilewati,
-- sama seperti migrasi 152.

create or replace function public.sineverse_lock_applies(p_user uuid, p_lesson uuid)
returns boolean language plpgsql security definer set search_path = public stable as $$
declare
  v_role text;
  v_mentor uuid;
  v_jenjang text[];
  v_smp boolean;
begin
  if auth.uid() is null or p_user is null or p_lesson is null then
    return false;
  end if;
  select role into v_role from public.profiles where id = p_user;
  if coalesce(v_role, '') <> 'siswa' then
    return false;
  end if;
  select c.mentor_id, c.jenjang into v_mentor, v_jenjang
  from public.lessons l
  join public.modules m on m.id = l.module_id
  join public.courses c on c.id = m.course_id
  where l.id = p_lesson;
  if not found or v_mentor = p_user then
    return false;
  end if;
  v_smp := coalesce(v_jenjang, '{}') @> array['smp']
       and not (coalesce(v_jenjang, '{}') && array['sma', 'smk']);
  return not v_smp;
end $$;

create or replace function public.sineverse_step_done(p_user uuid, p_lesson uuid, p_step text)
returns boolean language plpgsql security definer set search_path = public stable as $$
begin
  if p_step = 'pretest' then
    return not exists (
      select 1 from public.quizzes q
      where q.lesson_id = p_lesson and coalesce(q.kind, 'quiz') = 'pretest'
    ) or exists (
      select 1 from public.quiz_attempts a
      join public.quizzes q on q.id = a.quiz_id
      where q.lesson_id = p_lesson and coalesce(q.kind, 'quiz') = 'pretest'
        and a.user_id = p_user
    );
  elsif p_step = 'materi' then
    return exists (
      select 1 from public.lesson_progress lp
      where lp.user_id = p_user and lp.lesson_id = p_lesson
        and lp.status in ('in_progress', 'completed')
    );
  elsif p_step = 'tugas' then
    return not exists (
      select 1 from public.assignments a where a.lesson_id = p_lesson
    ) or exists (
      select 1 from public.submissions s
      join public.assignments a on a.id = s.assignment_id
      where a.lesson_id = p_lesson and s.user_id = p_user
    );
  elsif p_step = 'diskusi' then
    return (select count(*) from public.discussions d
            where d.lesson_id = p_lesson and d.user_id = p_user) >= 2;
  elsif p_step = 'posttest' then
    return not exists (
      select 1 from public.quizzes q
      where q.lesson_id = p_lesson and coalesce(q.kind, 'quiz') = 'posttest'
    ) or exists (
      select 1 from public.quiz_attempts a
      join public.quizzes q on q.id = a.quiz_id
      where q.lesson_id = p_lesson and coalesce(q.kind, 'quiz') = 'posttest'
        and a.user_id = p_user
    );
  end if;
  return true;
end $$;

-- Naikkan exception menyebut langkah pertama yang belum selesai,
-- memeriksa langkah-langkah sebelum p_before secara berurutan.
create or replace function public.sineverse_guard_order(p_user uuid, p_lesson uuid, p_before text)
returns void language plpgsql security definer set search_path = public stable as $$
declare
  v_steps text[] := array['pretest', 'materi', 'tugas', 'diskusi', 'posttest'];
  v_labels text[] := array['Pretest', 'Materi', 'Penugasan Terstruktur', 'Forum Diskusi', 'Posttest'];
  v_limit int;
  i int;
begin
  if not public.sineverse_lock_applies(p_user, p_lesson) then
    return;
  end if;
  v_limit := array_position(v_steps, p_before);
  if v_limit is null then
    v_limit := array_length(v_steps, 1) + 1; -- kuesioner: semua langkah
  end if;
  for i in 1 .. v_limit - 1 loop
    if not public.sineverse_step_done(p_user, p_lesson, v_steps[i]) then
      raise exception 'Terkunci. Selesaikan dulu: %.', v_labels[i];
    end if;
  end loop;
end $$;

-- 1) Materi tidak bisa ditandai mulai/selesai sebelum Pretest.
create or replace function public.guard_progress_berurutan()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status in ('in_progress', 'completed') then
    perform public.sineverse_guard_order(new.user_id, new.lesson_id, 'materi');
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_progress_berurutan on public.lesson_progress;
create trigger trg_guard_progress_berurutan
  before insert or update of status on public.lesson_progress
  for each row execute function public.guard_progress_berurutan();

-- 2) Tugas mingguan: Pretest + Materi dulu (melengkapi migrasi 152).
create or replace function public.guard_submission_berurutan()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_lesson uuid;
  v_kind text;
begin
  select a.lesson_id, coalesce(a.kind, 'weekly') into v_lesson, v_kind
  from public.assignments a where a.id = new.assignment_id;
  if found and v_kind = 'weekly' then
    perform public.sineverse_guard_order(new.user_id, v_lesson, 'tugas');
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_submission_berurutan on public.submissions;
create trigger trg_guard_submission_berurutan
  before insert on public.submissions
  for each row execute function public.guard_submission_berurutan();

-- 3) Forum Diskusi: Pretest + Materi + Tugas dulu.
create or replace function public.guard_discussion_berurutan()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.sineverse_guard_order(new.user_id, new.lesson_id, 'diskusi');
  return new;
end $$;
drop trigger if exists trg_guard_discussion_berurutan on public.discussions;
create trigger trg_guard_discussion_berurutan
  before insert on public.discussions
  for each row execute function public.guard_discussion_berurutan();

-- 4) Posttest: semua langkah sebelumnya dulu. Pretest bebas (langkah 1).
create or replace function public.guard_quiz_attempt_berurutan()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_lesson uuid;
  v_kind text;
begin
  select q.lesson_id, coalesce(q.kind, 'quiz') into v_lesson, v_kind
  from public.quizzes q where q.id = new.quiz_id;
  if found and v_kind = 'posttest' then
    perform public.sineverse_guard_order(new.user_id, v_lesson, 'posttest');
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_quiz_attempt_berurutan on public.quiz_attempts;
create trigger trg_guard_quiz_attempt_berurutan
  before insert on public.quiz_attempts
  for each row execute function public.guard_quiz_attempt_berurutan();

-- 5) Kuesioner paling akhir: semua langkah termasuk Posttest dulu.
create or replace function public.guard_questionnaire_berurutan()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_lesson uuid;
begin
  select q.lesson_id into v_lesson
  from public.questionnaires q where q.id = new.questionnaire_id;
  if found then
    perform public.sineverse_guard_order(new.user_id, v_lesson, 'kuesioner');
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_questionnaire_berurutan on public.questionnaire_responses;
create trigger trg_guard_questionnaire_berurutan
  before insert on public.questionnaire_responses
  for each row execute function public.guard_questionnaire_berurutan();
