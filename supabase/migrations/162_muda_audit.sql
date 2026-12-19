-- 162: Audit backend/data Sineas Muda (19 Des 2026).
-- Temuan audit pembelajaran yang diperbaiki di server (bukan hanya UI):
-- 1) Kuesioner hanya ada di Dasar Sinematografi; 9 course Muda lain kosong.
--    Seed kuesioner per lesson untuk semua course SMA/SMK yang belum punya,
--    menyalin 10 pertanyaan yes_no yang sama persis dari Dasar Sinematografi
--    (terverifikasi live: 11 kuesioner x 10 soal, 10 soal unik).
-- 2) Tugas [DATA UJI] KPI Mentor di Editing Film ikut menentukan sertifikat
--    (kind weekly, terhitung di course_final_grade). Ditandai
--    counts_toward_grade=false: keluar dari nilai akhir, gradebook, dan
--    langkah "tugas" kunci berurutan, dan tidak tampil ke siswa.
--    Baris + 5 submission historisnya TIDAK dihapus.
-- 3) Gerbang praktik akhir >= 70 ditegakkan di
--    course_certificate_eligible_grade (satu-satunya pintu sertifikat
--    course, dipakai jalur otomatis maupun manual mentor/admin).
-- 4) Gradebook tidak lagi menyatakan lulus dari hitungan klien:
--    get_course_gradebook + RPC baru get_my_grade_statuses mengembalikan
--    nilai akhir + kelayakan + sertifikat DARI SERVER; frontend hanya
--    menampilkan "Lulus" bila sertifikat valid sudah terbit di server.
-- 5) Catatan proses proyek kecil mingguan wajib di server (trigger):
--    content minimal 10 karakter untuk submission non-draf Sineas Muda.
-- 6) RPC kuis cek enrollment: submit_quiz_attempt menolak pengguna yang
--    tidak terdaftar di course kuis itu (sebelumnya siapa pun yang login
--    bisa mengerjakan kuis course mana pun lewat RPC).
-- 7) 22 kuis arsip Dasar Sinematografi ([ARSIP 18 Des 2026], kind quiz)
--    ditandai is_archived dan disembunyikan dari siswa lewat RLS +
--    get_quiz_questions + submit_quiz_attempt. Mentor/admin/founder
--    tetap bisa melihatnya; attempt historis tetap utuh.
-- 8) Kursus draf tidak tampil ke siswa/tamu: get_public_course hanya
--    untuk kursus terbit (RLS courses sudah menyaring siswa; frontend
--    katalog ikut menyaring is_published).
-- Video ajar / video referensi luar TIDAK disentuh migrasi ini.
-- Idempotent: aman dijalankan ulang.

begin;

-- ---------------------------------------------------------------------------
-- 1) Kuesioner Sineas Muda: seed per lesson dari template Dasar Sinematografi
-- ---------------------------------------------------------------------------
do $$
declare
  v_template_questions int;
begin
  select count(*) into v_template_questions
  from public.questionnaire_questions qq
  where qq.questionnaire_id = (
    select q.id
    from public.questionnaires q
    join public.lessons l on l.id = q.lesson_id
    join public.modules m on m.id = l.module_id
    join public.courses c on c.id = m.course_id
    where c.title = 'Dasar Sinematografi'
    order by m.order_index, l.order_index
    limit 1
  );
  if v_template_questions <> 10 then
    raise exception 'Template kuesioner Dasar Sinematografi tidak ditemukan / bukan 10 soal (dapat %). Seed kuesioner dibatalkan.', v_template_questions;
  end if;
end $$;

with template as (
  select qq.kind, qq.question, qq.options, qq.order_index
  from public.questionnaire_questions qq
  where qq.questionnaire_id = (
    select q.id
    from public.questionnaires q
    join public.lessons l on l.id = q.lesson_id
    join public.modules m on m.id = l.module_id
    join public.courses c on c.id = m.course_id
    where c.title = 'Dasar Sinematografi'
    order by m.order_index, l.order_index
    limit 1
  )
),
inserted as (
  insert into public.questionnaires (lesson_id, title)
  select l.id, 'Kuesioner - ' || l.title
  from public.lessons l
  join public.modules m on m.id = l.module_id
  join public.courses c on c.id = m.course_id
  where c.jenjang && array['sma', 'smk']::text[]
    and not exists (
      select 1 from public.questionnaires q where q.lesson_id = l.id
    )
  on conflict (lesson_id) do nothing
  returning id
)
insert into public.questionnaire_questions
  (questionnaire_id, kind, question, options, order_index)
select i.id, t.kind, t.question, t.options, t.order_index
from inserted i cross join template t;

-- ---------------------------------------------------------------------------
-- 2) Tugas DATA UJI keluar dari perhitungan/status (tanpa hard delete)
-- ---------------------------------------------------------------------------
alter table public.assignments
  add column if not exists counts_toward_grade boolean not null default true;
comment on column public.assignments.counts_toward_grade is
  'false = tugas data uji/arsip: tidak dihitung nilai akhir, gradebook, dan langkah tugas; tidak tampil ke siswa. Baris tetap disimpan untuk audit.';

update public.assignments
set counts_toward_grade = false
where title like '[DATA UJI]%'
  and counts_toward_grade is distinct from false;

-- Siswa tidak melihat tugas data uji; mentor pengampu/admin/founder tetap.
drop policy if exists assignments_select_authenticated on public.assignments;
create policy assignments_select_authenticated on public.assignments
  for select to authenticated
  using (
    public.can_read_lesson(lesson_id)
    and (
      counts_toward_grade
      or public.is_admin()
      or public.is_founder()
      or exists (
        select 1
        from public.lessons l
        join public.modules m on m.id = l.module_id
        where l.id = assignments.lesson_id
          and public.is_course_teacher(m.course_id)
      )
    )
  );

-- Kolom arsip kuis dibuat di sini karena dipakai sineverse_step_done
-- di bawah (detailnya di bagian 3).
alter table public.quizzes
  add column if not exists is_archived boolean not null default false;

-- Langkah "tugas" kunci berurutan (157) hanya menghitung tugas resmi.
create or replace function public.sineverse_step_done(p_user uuid, p_lesson uuid, p_step text)
returns boolean language plpgsql security definer set search_path = public stable as $$
begin
  if p_step = 'pretest' then
    return not exists (
      select 1 from public.quizzes q
      where q.lesson_id = p_lesson and coalesce(q.kind, 'quiz') = 'pretest'
        and not coalesce(q.is_archived, false)
    ) or exists (
      select 1 from public.quiz_attempts a
      join public.quizzes q on q.id = a.quiz_id
      where q.lesson_id = p_lesson and coalesce(q.kind, 'quiz') = 'pretest'
        and not coalesce(q.is_archived, false)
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
      select 1 from public.assignments a
      where a.lesson_id = p_lesson and a.counts_toward_grade
    ) or exists (
      select 1 from public.submissions s
      join public.assignments a on a.id = s.assignment_id
      where a.lesson_id = p_lesson and a.counts_toward_grade
        and s.user_id = p_user
    );
  elsif p_step = 'diskusi' then
    return (select count(*) from public.discussions d
            where d.lesson_id = p_lesson and d.user_id = p_user) >= 2;
  elsif p_step = 'posttest' then
    return not exists (
      select 1 from public.quizzes q
      where q.lesson_id = p_lesson and coalesce(q.kind, 'quiz') = 'posttest'
        and not coalesce(q.is_archived, false)
    ) or exists (
      select 1 from public.quiz_attempts a
      join public.quizzes q on q.id = a.quiz_id
      where q.lesson_id = p_lesson and coalesce(q.kind, 'quiz') = 'posttest'
        and not coalesce(q.is_archived, false)
        and a.user_id = p_user
    );
  end if;
  return true;
end $$;

-- ---------------------------------------------------------------------------
-- 3) Kuis arsip tidak tampil ke siswa (RLS + RPC), data historis utuh
-- ---------------------------------------------------------------------------
alter table public.quizzes
  add column if not exists is_archived boolean not null default false;
comment on column public.quizzes.is_archived is
  'true = kuis arsip: tidak tampil ke siswa, tidak bisa dikerjakan siswa, tidak dihitung nilai. Mentor/admin/founder tetap bisa melihat.';

update public.quizzes
set is_archived = true
where title like '[ARSIP %'
  and is_archived is distinct from true;

drop policy if exists quizzes_select_authenticated on public.quizzes;
create policy quizzes_select_authenticated on public.quizzes
  for select to authenticated
  using (
    public.can_read_lesson(lesson_id)
    and (
      not is_archived
      or public.is_admin()
      or public.is_founder()
      or exists (
        select 1
        from public.lessons l
        join public.modules m on m.id = l.module_id
        where l.id = quizzes.lesson_id
          and public.is_course_teacher(m.course_id)
      )
    )
  );

-- Insert attempt langsung (di luar RPC) juga menolak kuis arsip.
drop policy if exists quiz_attempts_insert_own on public.quiz_attempts;
create policy quiz_attempts_insert_own on public.quiz_attempts
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and not public.is_admin()
    and public.is_enrolled_in_course(auth.uid(), (
      select mo.course_id
      from public.quizzes q
      join public.lessons l on l.id = q.lesson_id
      join public.modules mo on mo.id = l.module_id
      where q.id = quiz_attempts.quiz_id
    ))
    and not exists (
      select 1 from public.quizzes q
      where q.id = quiz_attempts.quiz_id and q.is_archived
    )
  );

-- ---------------------------------------------------------------------------
-- 4) Catatan proses wajib di server (proyek kecil mingguan Sineas Muda)
-- ---------------------------------------------------------------------------
create or replace function public.guard_submission_catatan_proses()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_kind text;
  v_counts boolean;
  v_jenjang text[];
  v_smp boolean;
begin
  -- Insert tanpa sesi (seed/service role) dilewati, sama seperti 152/157.
  -- Jalur siswa selalu punya auth.uid() dan RLS mewajibkan user_id=auth.uid().
  if auth.uid() is null then
    return new;
  end if;
  if coalesce(new.is_draft, false) then
    return new;
  end if;

  select coalesce(a.kind, 'weekly'), a.counts_toward_grade, c.jenjang
    into v_kind, v_counts, v_jenjang
  from public.assignments a
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  join public.courses c on c.id = m.course_id
  where a.id = new.assignment_id;

  if not found or v_kind <> 'weekly' or not v_counts then
    return new;
  end if;

  v_smp := coalesce(v_jenjang, '{}') @> array['smp']
       and not (coalesce(v_jenjang, '{}') && array['sma', 'smk']);
  if v_smp then
    return new;
  end if;

  if char_length(btrim(coalesce(new.content, ''))) < 10 then
    raise exception 'Catatan proses wajib diisi. Ceritakan cara kamu membuat karya ini (minimal 10 karakter), lalu kirim lagi.';
  end if;

  return new;
end $$;
drop trigger if exists trg_guard_submission_catatan_proses on public.submissions;
create trigger trg_guard_submission_catatan_proses
  before insert on public.submissions
  for each row execute function public.guard_submission_catatan_proses();

-- ---------------------------------------------------------------------------
-- 5) Nilai akhir server: tugas data uji + kuis arsip tidak dihitung
--    (salinan course_final_grade live, hanya filter tambahan)
-- ---------------------------------------------------------------------------
create or replace function public.course_final_grade(p_course_id uuid, p_user_id uuid)
returns numeric
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare
  v_weights jsonb;
  v_w_pretest numeric := 5;
  v_w_posttest numeric := 15;
  v_w_weekly numeric := 30;
  v_w_final numeric := 40;
  v_w_discussion numeric := 10;
  v_total int;
  v_done int;
  v_pretest numeric;
  v_posttest numeric;
  v_weekly numeric;
  v_final_practice numeric;
  v_discussion numeric;
  v_has_lessons boolean;
  v_final numeric := 0;
  v_weight_sum numeric := 0;
begin
  select r.weights into v_weights from public.rps r where r.code = 'SVS-SEM1' limit 1;
  if v_weights is not null then
    v_w_pretest := coalesce((v_weights ->> 'pretest')::numeric, 5);
    v_w_posttest := coalesce((v_weights ->> 'posttest')::numeric, 15);
    v_w_weekly := coalesce((v_weights ->> 'tugas_mingguan')::numeric, 30);
    v_w_final := coalesce((v_weights ->> 'tugas_akhir')::numeric, 40);
    v_w_discussion := coalesce((v_weights ->> 'diskusi')::numeric, 10);
  end if;

  -- Pretest (kuis arsip tidak dihitung)
  select count(*) into v_total
  from public.quizzes q
  join public.lessons l on l.id = q.lesson_id
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course_id and q.kind = 'pretest'
    and not coalesce(q.is_archived, false);
  if v_total > 0 then
    select count(*), avg(b.best_score) into v_done, v_pretest
    from (
      select a.quiz_id, max(a.score) as best_score
      from public.quiz_attempts a
      join public.quizzes q on q.id = a.quiz_id
      join public.lessons l on l.id = q.lesson_id
      join public.modules m on m.id = l.module_id
      where m.course_id = p_course_id and q.kind = 'pretest'
        and not coalesce(q.is_archived, false)
        and a.user_id = p_user_id and a.score is not null
      group by a.quiz_id
    ) b;
    if v_done < v_total then return null; end if;
    v_final := v_final + v_pretest * v_w_pretest;
    v_weight_sum := v_weight_sum + v_w_pretest;
  end if;

  -- Posttest (kuis arsip tidak dihitung)
  select count(*) into v_total
  from public.quizzes q
  join public.lessons l on l.id = q.lesson_id
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course_id and q.kind = 'posttest'
    and not coalesce(q.is_archived, false);
  if v_total > 0 then
    select count(*), avg(b.best_score) into v_done, v_posttest
    from (
      select a.quiz_id, max(a.score) as best_score
      from public.quiz_attempts a
      join public.quizzes q on q.id = a.quiz_id
      join public.lessons l on l.id = q.lesson_id
      join public.modules m on m.id = l.module_id
      where m.course_id = p_course_id and q.kind = 'posttest'
        and not coalesce(q.is_archived, false)
        and a.user_id = p_user_id and a.score is not null
      group by a.quiz_id
    ) b;
    if v_done < v_total then return null; end if;
    v_final := v_final + v_posttest * v_w_posttest;
    v_weight_sum := v_weight_sum + v_w_posttest;
  end if;

  -- Tugas mingguan (tugas data uji tidak dihitung)
  select count(*) into v_total
  from public.assignments a
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course_id and coalesce(a.kind, 'weekly') = 'weekly'
    and a.counts_toward_grade;
  if v_total > 0 then
    select count(*), avg(b.score) into v_done, v_weekly
    from (
      select distinct on (s.assignment_id) s.assignment_id, s.score
      from public.submissions s
      join public.assignments a on a.id = s.assignment_id
      join public.lessons l on l.id = a.lesson_id
      join public.modules m on m.id = l.module_id
      where m.course_id = p_course_id and coalesce(a.kind, 'weekly') = 'weekly'
        and a.counts_toward_grade
        and s.user_id = p_user_id and s.score is not null
        and coalesce(s.is_draft, false) = false
      order by s.assignment_id, s.submitted_at desc, s.id desc
    ) b;
    if v_done < v_total then return null; end if;
    v_final := v_final + v_weekly * v_w_weekly;
    v_weight_sum := v_weight_sum + v_w_weekly;
  end if;

  -- Tugas praktik akhir
  select count(*) into v_total
  from public.assignments a
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course_id and a.kind = 'final_practice'
    and a.counts_toward_grade;
  if v_total > 0 then
    select count(*), avg(b.score) into v_done, v_final_practice
    from (
      select distinct on (s.assignment_id) s.assignment_id, s.score
      from public.submissions s
      join public.assignments a on a.id = s.assignment_id
      join public.lessons l on l.id = a.lesson_id
      join public.modules m on m.id = l.module_id
      where m.course_id = p_course_id and a.kind = 'final_practice'
        and a.counts_toward_grade
        and s.user_id = p_user_id and s.score is not null
        and coalesce(s.is_draft, false) = false
      order by s.assignment_id, s.submitted_at desc, s.id desc
    ) b;
    if v_done < v_total then return null; end if;
    v_final := v_final + v_final_practice * v_w_final;
    v_weight_sum := v_weight_sum + v_w_final;
  end if;

  -- Diskusi: komponen ada bila kursus punya pelajaran.
  select exists (
    select 1 from public.lessons l
    join public.modules m on m.id = l.module_id
    where m.course_id = p_course_id
  ) into v_has_lessons;
  if v_has_lessons then
    select case when count(*) = 0 then null
                else least(100, count(*) * 10 + sum(least(10, per_lesson.cnt * 2)))
           end
    into v_discussion
    from (
      select d.lesson_id, count(*) as cnt
      from public.discussions d
      join public.lessons l on l.id = d.lesson_id
      join public.modules m on m.id = l.module_id
      where m.course_id = p_course_id and d.user_id = p_user_id
        and coalesce(d.moderation_status, 'disetujui') = 'disetujui'
      group by d.lesson_id
    ) per_lesson;
    if v_discussion is null then return null; end if;
    v_final := v_final + v_discussion * v_w_discussion;
    v_weight_sum := v_weight_sum + v_w_discussion;
  end if;

  if v_weight_sum = 0 then return null; end if;
  return round(v_final / v_weight_sum, 1);
end;
$function$;
revoke all on function public.course_final_grade(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6) Gerbang praktik akhir >= 70 di pintu sertifikat server
--    (salinan course_certificate_eligible_grade live + gerbang praktik)
-- ---------------------------------------------------------------------------
create or replace function public.course_certificate_eligible_grade(p_course_id uuid, p_user_id uuid)
returns numeric
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare
  v_course record;
  v_profile record;
  v_passing numeric := 70;
  v_grade numeric;
  v_final_total int;
  v_final_done int;
  v_final_min numeric;
begin
  select c.title, c.jenjang into v_course
  from public.courses c where c.id = p_course_id;
  if not found then return null; end if;
  if not (v_course.jenjang && array['sma','smk']::text[]) then return null; end if;

  select p.role, p.jenjang into v_profile
  from public.profiles p where p.id = p_user_id;
  if not found or v_profile.role <> 'siswa' then return null; end if;
  if v_profile.jenjang is not null
     and not (v_profile.jenjang = any (v_course.jenjang)) then
    return null;
  end if;

  if not exists (
    select 1 from public.enrollments
    where course_id = p_course_id and user_id = p_user_id
  ) then return null; end if;

  select coalesce(r.passing_grade, 70) into v_passing
  from public.rps r where r.code = 'SVS-SEM1' limit 1;
  v_passing := coalesce(v_passing, 70);

  v_grade := public.course_final_grade(p_course_id, p_user_id);
  if v_grade is null or v_grade < v_passing then return null; end if;

  -- Gerbang praktik akhir: nilai akhir tinggi saja tidak cukup.
  -- Setiap praktik akhir resmi wajib sudah dinilai dan skor terbarunya
  -- minimal 70; di bawah itu sertifikat tidak terbit walau rata-rata lulus.
  select count(*) into v_final_total
  from public.assignments a
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course_id and a.kind = 'final_practice'
    and a.counts_toward_grade;
  if v_final_total > 0 then
    select count(*), min(b.score) into v_final_done, v_final_min
    from (
      select distinct on (s.assignment_id) s.assignment_id, s.score
      from public.submissions s
      join public.assignments a on a.id = s.assignment_id
      join public.lessons l on l.id = a.lesson_id
      join public.modules m on m.id = l.module_id
      where m.course_id = p_course_id and a.kind = 'final_practice'
        and a.counts_toward_grade
        and s.user_id = p_user_id and s.score is not null
        and coalesce(s.is_draft, false) = false
      order by s.assignment_id, s.submitted_at desc, s.id desc
    ) b;
    if v_final_done < v_final_total or coalesce(v_final_min, 0) < 70 then
      return null;
    end if;
  end if;

  return v_grade;
end;
$function$;
revoke all on function public.course_certificate_eligible_grade(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 7) RPC kuis: wajib terdaftar di course kuis itu; kuis arsip tertutup
-- ---------------------------------------------------------------------------
create or replace function public.submit_quiz_attempt(p_quiz_id uuid, p_answers jsonb, p_duration_seconds integer default null::integer)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_max int;
  v_count int;
  v_total int;
  v_correct int;
  v_score int;
  v_course_id uuid;
  v_archived boolean;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;
  -- (022) Admin memantau, bukan peserta: tidak boleh mengerjakan kuis.
  if public.is_admin() then
    raise exception 'admin tidak dapat mengerjakan kuis sebagai peserta';
  end if;
  if p_duration_seconds is not null and p_duration_seconds < 0 then
    raise exception 'durasi tidak valid';
  end if;

  select q.max_attempts, q.is_archived, m.course_id
    into v_max, v_archived, v_course_id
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
  -- Cek enrollment: hanya siswa terdaftar di course ini yang boleh
  -- mengerjakan kuisnya (mentor pratinjau tidak tercatat sebagai attempt).
  if not public.is_enrolled_in_course(auth.uid(), v_course_id) then
    raise exception 'kamu belum terdaftar di kursus ini. Daftar dulu di halaman kursus, lalu kerjakan kuisnya.';
  end if;

  if v_max is not null then
    select count(*) into v_count
    from public.quiz_attempts where quiz_id = p_quiz_id and user_id = auth.uid();
    if v_count >= v_max then
      raise exception 'batas percobaan kuis sudah tercapai';
    end if;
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
$function$;

-- Soal kuis arsip hanya untuk mentor pengampu/admin/founder (pratinjau),
-- bukan siswa terdaftar.
create or replace function public.get_quiz_questions(p_quiz_id uuid)
returns table(id uuid, quiz_id uuid, kind text, question text, options jsonb, explanation text, order_index integer, created_at timestamp with time zone)
language sql
stable security definer
set search_path to 'public'
as $function$
  select q.id, q.quiz_id, q.kind, q.question, q.options,
         q.explanation, q.order_index, q.created_at
  from public.quiz_questions q
  join public.quizzes z on z.id = q.quiz_id
  join public.lessons l on l.id = z.lesson_id
  join public.modules m on m.id = l.module_id
  where q.quiz_id = p_quiz_id
    and (
      public.is_admin()
      or public.is_founder()
      or public.is_course_teacher(m.course_id)
      or (
        not coalesce(z.is_archived, false)
        and public.is_enrolled_in_course(auth.uid(), m.course_id)
      )
    )
  order by q.order_index, q.created_at;
$function$;

-- ---------------------------------------------------------------------------
-- 8) Gradebook server: data uji keluar, skor tugas = submission terbaru,
--    skor diskusi selaras nilai akhir, status lulus dari server.
--    (salinan get_course_gradebook live + perbaikan di atas)
-- ---------------------------------------------------------------------------
create or replace function public.get_course_gradebook(p_course_id uuid)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare
  v_course_title text;
  v_mentor_id uuid;
  v_is_admin boolean;
  v_is_mentor boolean;
  v_is_student boolean;
  v_lessons_total int;
  v_vcon_scheduled int;
  v_passing numeric := 70;
  v_result jsonb;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;

  select c.title, c.mentor_id into v_course_title, v_mentor_id
  from public.courses c
  where c.id = p_course_id;
  if not found then
    raise exception 'course tidak ditemukan';
  end if;

  v_is_admin := public.is_admin();
  v_is_mentor := v_mentor_id is not distinct from auth.uid();
  select exists (
    select 1 from public.enrollments e
    where e.course_id = p_course_id and e.user_id = auth.uid()
  ) into v_is_student;

  if not (v_is_admin or v_is_mentor or v_is_student) then
    raise exception 'tidak memiliki akses ke Grade Book course ini';
  end if;

  select coalesce(r.passing_grade, 70) into v_passing
  from public.rps r where r.code = 'SVS-SEM1' limit 1;
  v_passing := coalesce(v_passing, 70);

  select count(*) into v_lessons_total
  from public.lessons l
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course_id;

  select count(*) into v_vcon_scheduled
  from public.live_classes lc
  where lc.course_id = p_course_id;

  with
  course_lessons as (
    select l.id as lesson_id
    from public.lessons l
    join public.modules m on m.id = l.module_id
    where m.course_id = p_course_id
  ),
  pretest_lessons as (
    select distinct q.lesson_id
    from public.quizzes q
    where q.lesson_id in (select lesson_id from course_lessons)
      and coalesce(q.kind, 'quiz') = 'pretest'
      and not coalesce(q.is_archived, false)
  ),
  posttest_lessons as (
    select distinct q.lesson_id
    from public.quizzes q
    where q.lesson_id in (select lesson_id from course_lessons)
      and coalesce(q.kind, 'quiz') = 'posttest'
      and not coalesce(q.is_archived, false)
  ),
  tugas_lessons as (
    select distinct a.lesson_id
    from public.assignments a
    where a.lesson_id in (select lesson_id from course_lessons)
      and a.counts_toward_grade
  ),
  forum_lessons as (
    select distinct d.lesson_id
    from public.discussions d
    where d.lesson_id in (select lesson_id from course_lessons)
  ),
  kuesioner_lessons as (
    select distinct q.lesson_id
    from public.questionnaires q
    where q.lesson_id in (select lesson_id from course_lessons)
  ),
  viewers as (
    select e.user_id
    from public.enrollments e
    where e.course_id = p_course_id
      and (v_is_admin or v_is_mentor or e.user_id = auth.uid())
  ),
  pre_best as (
    select a.user_id, q.lesson_id, max(a.score) as best
    from public.quiz_attempts a
    join public.quizzes q on q.id = a.quiz_id
    where a.user_id in (select user_id from viewers)
      and q.lesson_id in (select lesson_id from pretest_lessons)
      and coalesce(q.kind, 'quiz') = 'pretest'
      and not coalesce(q.is_archived, false)
      and a.score is not null
    group by a.user_id, q.lesson_id
  ),
  pre_done as (
    select distinct a.user_id, q.lesson_id
    from public.quiz_attempts a
    join public.quizzes q on q.id = a.quiz_id
    where a.user_id in (select user_id from viewers)
      and q.lesson_id in (select lesson_id from pretest_lessons)
      and coalesce(q.kind, 'quiz') = 'pretest'
      and not coalesce(q.is_archived, false)
  ),
  post_best as (
    select a.user_id, q.lesson_id, max(a.score) as best
    from public.quiz_attempts a
    join public.quizzes q on q.id = a.quiz_id
    where a.user_id in (select user_id from viewers)
      and q.lesson_id in (select lesson_id from posttest_lessons)
      and coalesce(q.kind, 'quiz') = 'posttest'
      and not coalesce(q.is_archived, false)
      and a.score is not null
    group by a.user_id, q.lesson_id
  ),
  post_done as (
    select distinct a.user_id, q.lesson_id
    from public.quiz_attempts a
    join public.quizzes q on q.id = a.quiz_id
    where a.user_id in (select user_id from viewers)
      and q.lesson_id in (select lesson_id from posttest_lessons)
      and coalesce(q.kind, 'quiz') = 'posttest'
      and not coalesce(q.is_archived, false)
  ),
  tugas_done as (
    select distinct s.user_id, a.lesson_id
    from public.submissions s
    join public.assignments a on a.id = s.assignment_id
    where s.user_id in (select user_id from viewers)
      and a.lesson_id in (select lesson_id from tugas_lessons)
      and a.counts_toward_grade
      and s.is_draft = false
  ),
  -- Skor tugas = submission dinilai TERBARU per tugas (selaras
  -- course_final_grade), bukan rata-rata semua versi.
  tugas_scores as (
    select distinct on (s.user_id, s.assignment_id)
      s.user_id, coalesce(a.kind, 'weekly') as kind, s.score
    from public.submissions s
    join public.assignments a on a.id = s.assignment_id
    where s.user_id in (select user_id from viewers)
      and a.lesson_id in (select lesson_id from tugas_lessons)
      and a.counts_toward_grade
      and s.is_draft = false
      and s.score is not null
    order by s.user_id, s.assignment_id, s.submitted_at desc, s.id desc
  ),
  forum_posts as (
    select d.user_id, d.lesson_id, count(*) as cnt
    from public.discussions d
    where d.user_id in (select user_id from viewers)
      and d.lesson_id in (select lesson_id from forum_lessons)
    group by d.user_id, d.lesson_id
  ),
  -- Skor partisipasi hanya dari postingan disetujui moderasi,
  -- selaras course_final_grade.
  forum_posts_approved as (
    select d.user_id, d.lesson_id, count(*) as cnt
    from public.discussions d
    where d.user_id in (select user_id from viewers)
      and d.lesson_id in (select lesson_id from forum_lessons)
      and coalesce(d.moderation_status, 'disetujui') = 'disetujui'
    group by d.user_id, d.lesson_id
  ),
  kues_done as (
    select distinct r.user_id, q.lesson_id
    from public.questionnaire_responses r
    join public.questionnaires q on q.id = r.questionnaire_id
    where r.user_id in (select user_id from viewers)
      and q.lesson_id in (select lesson_id from kuesioner_lessons)
  ),
  materi_done as (
    select distinct lp.user_id, lp.lesson_id
    from public.lesson_progress lp
    where lp.user_id in (select user_id from viewers)
      and lp.lesson_id in (select lesson_id from course_lessons)
      and lp.status in ('in_progress', 'completed')
  ),
  per_user as (
    select
      v.user_id,
      (select count(*) from pre_done pd where pd.user_id = v.user_id) as pre_done,
      (select count(*) from pretest_lessons) as pre_total,
      (select round(avg(pb.best), 1) from pre_best pb where pb.user_id = v.user_id) as pre_avg,
      (select count(*) from post_done pd where pd.user_id = v.user_id) as post_done,
      (select count(*) from posttest_lessons) as post_total,
      (select round(avg(pb.best), 1) from post_best pb where pb.user_id = v.user_id) as post_avg,
      (select count(*) from tugas_done td where td.user_id = v.user_id) as tugas_done,
      (select count(*) from tugas_lessons) as tugas_total,
      (select round(avg(ts.score), 1) from tugas_scores ts where ts.user_id = v.user_id and ts.kind = 'weekly') as tugas_avg_weekly,
      (select round(avg(ts.score), 1) from tugas_scores ts where ts.user_id = v.user_id and ts.kind = 'final_practice') as tugas_avg_final,
      (select min(ts.score) from tugas_scores ts where ts.user_id = v.user_id and ts.kind = 'final_practice') as final_practice_min,
      (select count(*) from forum_posts fp where fp.user_id = v.user_id and fp.cnt >= 2) as forum_done,
      (select count(*) from forum_lessons) as forum_total,
      (select coalesce(sum(fp.cnt), 0) from forum_posts fp where fp.user_id = v.user_id) as forum_posts,
      (select case when count(*) = 0 then null
              else least(100, count(*) * 10 + sum(least(10, fp.cnt * 2)))
              end
       from forum_posts_approved fp where fp.user_id = v.user_id) as discussion_score,
      (select count(*) from kues_done kd where kd.user_id = v.user_id) as kues_done,
      (select count(*) from kuesioner_lessons) as kues_total,
      (select count(*) from materi_done md where md.user_id = v.user_id) as materi_done,
      v_lessons_total as materi_total,
      -- Status resmi dari server (162): frontend tidak menghitung lulus.
      public.course_final_grade(p_course_id, v.user_id) as final_grade,
      public.course_certificate_eligible_grade(p_course_id, v.user_id) as eligible_grade,
      (select c.serial from public.certificates c
       where c.user_id = v.user_id and c.course_id = p_course_id
         and c.type = 'course' and c.status = 'valid'
       order by c.issued_at desc limit 1) as certificate_serial
    from viewers v
  )
  select jsonb_build_object(
    'course_id', p_course_id,
    'course_title', v_course_title,
    'lessons_total', v_lessons_total,
    'viewer_scope', case when (v_is_admin or v_is_mentor) then 'all' else 'self' end,
    'vcon_scheduled', v_vcon_scheduled,
    'passing_grade', v_passing,
    'participants', coalesce(
      (select jsonb_agg(
        jsonb_build_object(
          'user_id', u.user_id,
          'name', p.name,
          'province', coalesce(rp.name, s.province),
          'regency', coalesce(rr.name, s.regency),
          'school', coalesce(s.name, p.school),
          'pretest', jsonb_build_object('done', u.pre_done, 'total', u.pre_total, 'avg', u.pre_avg),
          'posttest', jsonb_build_object('done', u.post_done, 'total', u.post_total, 'avg', u.post_avg),
          'tugas', jsonb_build_object('done', u.tugas_done, 'total', u.tugas_total, 'avg_weekly', u.tugas_avg_weekly, 'avg_final', u.tugas_avg_final),
          'forum', jsonb_build_object('done', u.forum_done, 'total', u.forum_total, 'posts', u.forum_posts, 'discussion_score', u.discussion_score),
          'kuesioner', jsonb_build_object('done', u.kues_done, 'total', u.kues_total),
          'materi', jsonb_build_object('done', u.materi_done, 'total', u.materi_total),
          'final_grade', u.final_grade,
          'eligible_grade', u.eligible_grade,
          'certificate_serial', u.certificate_serial,
          'final_practice_min', u.final_practice_min
        ) order by p.name
      )
      from per_user u
      join public.profiles p on p.id = u.user_id
      left join public.schools s on s.id = p.school_id
      left join public.ref_provinces rp on rp.code = p.province
      left join public.ref_regencies rr on rr.code = p.regency),
      '[]'::jsonb
    )
  ) into v_result;

  return v_result;
end;
$function$;

-- Status nilai resmi milik sendiri untuk halaman Gradebook pribadi.
-- Hanya baris auth.uid(); "Lulus" di frontend hanya bila
-- certificate_serial terisi (sertifikat valid sudah terbit di server).
create or replace function public.get_my_grade_statuses()
returns jsonb
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'authentication required';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'course_id', e.course_id,
    'final_grade', public.course_final_grade(e.course_id, v_uid),
    'eligible_grade', public.course_certificate_eligible_grade(e.course_id, v_uid),
    'certificate_serial', (
      select c.serial from public.certificates c
      where c.user_id = v_uid and c.course_id = e.course_id
        and c.type = 'course' and c.status = 'valid'
      order by c.issued_at desc limit 1
    ),
    'final_practice_min', (
      select min(b.score) from (
        select distinct on (s.assignment_id) s.assignment_id, s.score
        from public.submissions s
        join public.assignments a on a.id = s.assignment_id
        join public.lessons l on l.id = a.lesson_id
        join public.modules m on m.id = l.module_id
        where m.course_id = e.course_id and a.kind = 'final_practice'
          and a.counts_toward_grade
          and s.user_id = v_uid and s.score is not null
          and coalesce(s.is_draft, false) = false
        order by s.assignment_id, s.submitted_at desc, s.id desc
      ) b
    )
  )), '[]'::jsonb)
  into v_result
  from public.enrollments e
  join public.courses c on c.id = e.course_id
  where e.user_id = v_uid
    and c.jenjang && array['sma', 'smk']::text[];
  return v_result;
end;
$function$;
revoke all on function public.get_my_grade_statuses() from public, anon;
grant execute on function public.get_my_grade_statuses() to authenticated;

-- ---------------------------------------------------------------------------
-- 9) Kursus draf tidak tampil ke tamu/siswa lewat ringkasan publik
--    (salinan get_public_course live + syarat is_published)
-- ---------------------------------------------------------------------------
create or replace function public.get_public_course(p_course_id uuid)
returns jsonb
language sql
stable security definer
set search_path to 'public'
as $function$
  select jsonb_build_object(
    'course', (
      select row_to_json(c)
      from (
        select id, title, description, category, level, mentor_id, cover_url, created_at
        from public.courses
        where id = p_course_id and is_published
      ) c
    ),
    'mentor_name', (
      select p.name
      from public.profiles p
      where p.id = (select mentor_id from public.courses where id = p_course_id and is_published)
    ),
    'modules', coalesce((
      select jsonb_agg(row_to_json(m))
      from (
        select id, course_id, title, order_index, release_label
        from public.modules
        where course_id = p_course_id
          and exists (
            select 1 from public.courses c
            where c.id = p_course_id and c.is_published
          )
      ) m
    ), '[]'::jsonb),
    'lessons', coalesce((
      select jsonb_agg(row_to_json(l))
      from (
        select l.id, l.module_id, l.title, l.lesson_code, l.order_index
        from public.lessons l
        join public.modules m on m.id = l.module_id
        join public.courses c on c.id = m.course_id
        where m.course_id = p_course_id and c.is_published
      ) l
    ), '[]'::jsonb)
  )
$function$;

-- ---------------------------------------------------------------------------
-- Verifikasi dalam transaksi: gagal = seluruh migrasi batal.
-- ---------------------------------------------------------------------------
do $$
declare
  v_bad int;
begin
  -- Setiap course Muda: kuesioner = jumlah lesson, tiap kuesioner 10 soal.
  select count(*) into v_bad
  from public.courses c
  where c.jenjang && array['sma', 'smk']::text[]
    and (
      (select count(*) from public.questionnaires q
       join public.lessons l on l.id = q.lesson_id
       join public.modules m on m.id = l.module_id
       where m.course_id = c.id)
      <>
      (select count(*) from public.lessons l
       join public.modules m on m.id = l.module_id
       where m.course_id = c.id)
    );
  if v_bad > 0 then
    raise exception 'Verifikasi 162 gagal: % course Muda kuesionernya tidak sama dengan jumlah lesson.', v_bad;
  end if;

  select count(*) into v_bad
  from public.questionnaires q
  join public.lessons l on l.id = q.lesson_id
  join public.modules m on m.id = l.module_id
  join public.courses c on c.id = m.course_id
  where c.jenjang && array['sma', 'smk']::text[]
    and (select count(*) from public.questionnaire_questions qq
         where qq.questionnaire_id = q.id) <> 10;
  if v_bad > 0 then
    raise exception 'Verifikasi 162 gagal: % kuesioner Muda soalnya bukan 10.', v_bad;
  end if;

  if exists (
    select 1 from public.assignments
    where title like '[DATA UJI]%' and counts_toward_grade
  ) then
    raise exception 'Verifikasi 162 gagal: tugas DATA UJI masih terhitung nilai.';
  end if;

  if exists (
    select 1 from public.quizzes
    where title like '[ARSIP %' and not is_archived
  ) then
    raise exception 'Verifikasi 162 gagal: kuis ARSIP belum ditandai is_archived.';
  end if;
end $$;

commit;

-- Ringkasan hasil (dibaca coordinator setelah apply):
select
  (select count(*) from public.questionnaires q
   join public.lessons l on l.id = q.lesson_id
   join public.modules m on m.id = l.module_id
   join public.courses c on c.id = m.course_id
   where c.jenjang && array['sma','smk']::text[]) as kuesioner_muda,
  (select count(*) from public.assignments
   where title like '[DATA UJI]%' and not counts_toward_grade) as data_uji_dikeluarkan,
  (select count(*) from public.quizzes where is_archived) as kuis_arsip;
