-- 172: Posttest Sineas Muda — maks. 2 percobaan, nilai tertinggi dipakai,
-- timer 20 menit (20 soal, 1 menit/soal) ditegakkan server.
-- Keputusan Arif 19 Des 2026 23:03 WIB.
-- Nilai tertinggi sudah dipakai gradebook server (max(score), migrasi
-- 162/165) dan klien (bestScoresByQuiz); migrasi ini mengunci batas
-- percobaan + timer di server supaya tidak bisa dilewati dari klien.

begin;

-- 1) Semua posttest: max_attempts = 2 (sekarang dan yang akan datang).
update public.quizzes set max_attempts = 2
where kind = 'posttest' and coalesce(max_attempts, 0) <> 2;

create or replace function public.guard_posttest_max_attempts()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.kind = 'posttest' then
    new.max_attempts := 2;
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_posttest_max_attempts on public.quizzes;
create trigger trg_guard_posttest_max_attempts
  before insert or update on public.quizzes
  for each row execute function public.guard_posttest_max_attempts();

-- 2) Sesi timer posttest: satu sesi aktif per siswa per posttest.
--    Hanya diakses lewat RPC security definer; RLS tanpa policy = tertutup.
create table if not exists public.quiz_sessions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  started_at timestamptz not null default now(),
  deadline_at timestamptz not null,
  submitted_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists quiz_sessions_one_active
  on public.quiz_sessions (quiz_id, user_id) where submitted_at is null;
alter table public.quiz_sessions enable row level security;
revoke all on public.quiz_sessions from anon, authenticated;

-- 3) Mulai/lanjutkan posttest: server yang menentukan deadline.
--    Sesi aktif yang belum habis dilanjutkan apa adanya (refresh aman,
--    timer tidak reset). Sesi yang sudah habis tanpa terkirim dicatat
--    sebagai percobaan kosong (nilai 0) — menutup tab tidak mengulang
--    timer. Durasi: 60 detik per soal (posttest 20 soal = 20 menit).
create or replace function public.start_posttest(p_quiz_id uuid)
returns table(deadline_at timestamptz, duration_seconds integer,
              attempt_number integer, attempts_used integer)
language plpgsql security definer set search_path = public as $$
declare
  v_kind text;
  v_archived boolean;
  v_lesson uuid;
  v_course uuid;
  v_questions int;
  v_used int;
  v_sess record;
  v_duration int;
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  if public.is_admin() or public.is_founder() then
    raise exception 'admin/founder tidak dapat mengerjakan kuis sebagai peserta';
  end if;
  select q.kind, q.is_archived, q.lesson_id, m.course_id
    into v_kind, v_archived, v_lesson, v_course
  from public.quizzes q
  join public.lessons l on l.id = q.lesson_id
  join public.modules m on m.id = l.module_id
  where q.id = p_quiz_id;
  if not found then raise exception 'kuis tidak ditemukan'; end if;
  if v_kind <> 'posttest' then raise exception 'kuis ini bukan posttest'; end if;
  if coalesce(v_archived, false) then
    raise exception 'kuis ini sudah diarsipkan dan tidak bisa dikerjakan';
  end if;
  if not public.is_enrolled_in_course(auth.uid(), v_course) then
    raise exception 'kamu belum terdaftar di kursus ini. Daftar dulu di halaman kursus, lalu kerjakan kuisnya.';
  end if;
  perform public.sineverse_guard_order(auth.uid(), v_lesson, 'posttest');

  perform pg_advisory_xact_lock(
    hashtextextended('quiz-attempt:' || auth.uid()::text || ':' || p_quiz_id::text, 172));

  select * into v_sess from public.quiz_sessions
  where quiz_id = p_quiz_id and user_id = auth.uid() and submitted_at is null;
  if found and v_sess.deadline_at > now() then
    select count(*) into v_used from public.quiz_attempts
    where quiz_id = p_quiz_id and user_id = auth.uid();
    return query select v_sess.deadline_at,
      greatest(0, extract(epoch from (v_sess.deadline_at - v_sess.started_at))::int),
      v_used + 1, v_used;
    return;
  end if;
  if found then
    -- Waktu habis tanpa terkirim: percobaan hangus, nilai 0.
    update public.quiz_sessions set submitted_at = now() where id = v_sess.id;
    insert into public.quiz_attempts (quiz_id, user_id, score, answers, duration_seconds)
    values (p_quiz_id, auth.uid(), 0, '{}'::jsonb,
            greatest(0, extract(epoch from (v_sess.deadline_at - v_sess.started_at))::int));
  end if;

  select count(*) into v_used from public.quiz_attempts
  where quiz_id = p_quiz_id and user_id = auth.uid();
  if v_used >= 2 then
    raise exception 'batas percobaan posttest sudah tercapai (maksimal 2 kali). Nilai tertinggi yang dipakai.';
  end if;
  select count(*) into v_questions from public.quiz_questions where quiz_id = p_quiz_id;
  v_duration := greatest(v_questions, 1) * 60;
  insert into public.quiz_sessions (quiz_id, user_id, deadline_at)
  values (p_quiz_id, auth.uid(), now() + make_interval(secs => v_duration))
  returning quiz_sessions.deadline_at into deadline_at;
  return query select deadline_at, v_duration, v_used + 1, v_used;
end $$;
revoke all on function public.start_posttest(uuid) from public, anon;
grant execute on function public.start_posttest(uuid) to authenticated;

-- 4) Submit: posttest wajib sesi timer aktif, maks. 2 percobaan apa pun
--    isi kolom max_attempts. Kirim otomatis saat waktu habis diterima
--    dalam tenggang 120 detik untuk jaringan; lewat itu jawaban tidak
--    dinilai dan percobaan tercatat 0 (timer tidak bisa diakali dengan
--    menahan kiriman). Salinan submit_quiz_attempt 169 + aturan ini.
create or replace function public.submit_quiz_attempt(
  p_quiz_id uuid, p_answers jsonb, p_duration_seconds integer default null::integer
)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_max int;
  v_kind text;
  v_count int;
  v_total int;
  v_correct int;
  v_score int;
  v_course_id uuid;
  v_archived boolean;
  v_sess record;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;
  if public.is_admin() or public.is_founder() then
    raise exception 'admin/founder tidak dapat mengerjakan kuis sebagai peserta';
  end if;
  if p_duration_seconds is not null and p_duration_seconds < 0 then
    raise exception 'durasi tidak valid';
  end if;

  select q.max_attempts, q.kind, q.is_archived, m.course_id
    into v_max, v_kind, v_archived, v_course_id
  from public.quizzes q
  join public.lessons l on l.id = q.lesson_id
  join public.modules m on m.id = l.module_id
  where q.id = p_quiz_id;
  if not found then
    raise exception 'kuis tidak ditemukan';
  end if;
  if coalesce(v_archived, false) then
    raise exception 'kuis ini sudah diarsipkan dan tidak bisa dikerjakan';
  end if;
  if not public.is_enrolled_in_course(auth.uid(), v_course_id) then
    raise exception 'kamu belum terdaftar di kursus ini. Daftar dulu di halaman kursus, lalu kerjakan kuisnya.';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('quiz-attempt:' || auth.uid()::text || ':' || p_quiz_id::text, 172));
  if v_kind = 'posttest' then
    v_max := 2;
    select * into v_sess from public.quiz_sessions
    where quiz_id = p_quiz_id and user_id = auth.uid() and submitted_at is null;
    if not found then
      raise exception 'posttest belum dimulai. Klik KERJAKAN QUIZ untuk memulai timer.';
    end if;
  end if;
  if v_max is not null then
    select count(*) into v_count
    from public.quiz_attempts where quiz_id = p_quiz_id and user_id = auth.uid();
    if v_count >= v_max then
      raise exception 'batas percobaan posttest sudah tercapai (maksimal 2 kali). Nilai tertinggi yang dipakai.';
    end if;
  end if;
  if v_kind = 'posttest' then
    update public.quiz_sessions set submitted_at = now() where id = v_sess.id;
    if now() > v_sess.deadline_at + interval '120 seconds' then
      insert into public.quiz_attempts (quiz_id, user_id, score, answers, duration_seconds)
      values (p_quiz_id, auth.uid(), 0, '{}'::jsonb,
              greatest(0, extract(epoch from (v_sess.deadline_at - v_sess.started_at))::int));
      return 0;
    end if;
    -- Durasi tercatat dari jam server, bukan kiriman klien.
    p_duration_seconds := least(
      greatest(0, extract(epoch from (now() - v_sess.started_at))::int),
      greatest(0, extract(epoch from (v_sess.deadline_at - v_sess.started_at))::int));
  end if;
  select count(*) into v_total from public.quiz_questions where quiz_id = p_quiz_id;
  if v_total = 0 then
    insert into public.quiz_attempts (quiz_id, user_id, score, answers, duration_seconds)
    values (p_quiz_id, auth.uid(), null, p_answers, p_duration_seconds);
    return null;
  end if;
  select count(*) into v_correct
  from public.quiz_questions q
  where q.quiz_id = p_quiz_id
    and (
      (q.kind in ('mc', 'true_false') and q.correct_answer = (p_answers ->> q.id::text))
      or (q.kind = 'short' and lower(btrim(q.correct_answer)) = lower(btrim(p_answers ->> q.id::text)))
    );
  v_score := round(v_correct::numeric * 100 / v_total);
  insert into public.quiz_attempts (quiz_id, user_id, score, answers, duration_seconds)
  values (p_quiz_id, auth.uid(), v_score, p_answers, p_duration_seconds);
  return v_score;
end;
$$;

commit;
