-- 203: Sineas Cilik — Pretest dan Posttest hanya 1 kali (Arif
-- 21 Des 2026 21:34 WIB: "Pretest harusnya hanya bisa dikerjakan
-- 1x begitupun postest jika sudah dikerjalan pretest dan postest
-- akan tertutup dan hanya muncul nilai").
--
-- Aturan baru:
--   * Satu siswa, satu pertemuan, satu jenis tes = satu pengerjaan.
--     Sesudah memilih Selesai / timer habis, tes tertutup; server
--     menolak pengerjaan kedua (record_cilik_quiz_score dan
--     submit_cilik_quiz sama-sama lewat pintu ini).
--   * Jawaban + hasil per soal (benar/salah, kunci, penjelasan)
--     disimpan di baris skor supaya sesudah tertutup yang tampil
--     hanya nilai dan pembahasannya, juga setelah halaman dimuat
--     ulang.
--   * Skor lama yang sudah ada tetap terbaca sebagai hasil final
--     (best_score lama tidak diubah, progres siswa tidak direset).
--   * Sineas Muda TIDAK diubah: posttest Muda tetap maks. 2 kali,
--     nilai tertinggi (QuizPage), jalurnya terpisah dari sini.

alter table public.cilik_quiz_scores
  add column if not exists answers jsonb,
  add column if not exists detail jsonb;

comment on column public.cilik_quiz_scores.answers is
  'Jawaban satu-satunya pengerjaan: {question_id: teks pilihan}.';
comment on column public.cilik_quiz_scores.detail is
  'Hasil per soal satu-satunya pengerjaan: [{id, correct, correct_answer, explanation}].';

-- Pintu pencatatan skor: sekarang INSERT saja. Baris yang sudah ada
-- = tes sudah dikerjakan = tertutup, pengerjaan kedua ditolak.
-- p_answers/p_detail opsional (jalur soal bawaan boleh mengisi juga).
drop function if exists public.record_cilik_quiz_score(uuid, text, int, int);

create or replace function public.record_cilik_quiz_score(
  p_lesson_id uuid,
  p_kind text,
  p_score int,
  p_total int,
  p_answers jsonb default null,
  p_detail jsonb default null
)
returns table (quiz_kind text, best_score int, total int, attempts int)
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_label text := case p_kind when 'awal' then 'Pretest' else 'Posttest' end;
  v_inserted int;
begin
  if v_uid is null then raise exception 'Harus masuk dulu.'; end if;
  if not public.is_smp_student(v_uid) then
    raise exception 'Pretest dan Posttest hanya untuk siswa Sineas Cilik.';
  end if;
  if p_kind not in ('awal', 'akhir') then raise exception 'Jenis tes tidak valid.'; end if;
  if p_total is null or p_total <= 0 or p_total > 20
     or p_score is null or p_score < 0 or p_score > p_total then
    raise exception 'Skor tes tidak valid.';
  end if;
  if p_answers is not null and jsonb_typeof(p_answers) <> 'object' then
    raise exception 'Jawaban tidak valid.';
  end if;
  if p_detail is not null and jsonb_typeof(p_detail) <> 'array' then
    raise exception 'Hasil tes tidak valid.';
  end if;
  if not public.can_read_lesson(p_lesson_id) then
    raise exception 'Pertemuan ini tidak bisa kamu buka.';
  end if;
  if not public.smp_lesson_unlocked(v_uid, p_lesson_id) then
    raise exception 'Pertemuan ini terkunci. Selesaikan semua langkah pertemuan sebelumnya, Posttest paling akhir.';
  end if;
  if p_kind = 'akhir' and not (
    public.cilik_step_done(v_uid, p_lesson_id, 'penugasan')
    and public.cilik_step_done(v_uid, p_lesson_id, 'forum')) then
    raise exception 'Posttest paling akhir. Selesaikan Penugasan Terstruktur dan Forum dulu.';
  end if;
  if exists (
    select 1 from public.cilik_quiz_scores s
    where s.user_id = v_uid and s.lesson_id = p_lesson_id and s.kind = p_kind
  ) then
    raise exception '% sudah dikerjakan. Tes ini hanya bisa 1 kali.', v_label;
  end if;
  insert into public.cilik_quiz_scores as s
    (user_id, lesson_id, kind, best_score, total, attempts, answers, detail)
  values (v_uid, p_lesson_id, p_kind, p_score, p_total, 1, p_answers, p_detail)
  on conflict (user_id, lesson_id, kind) do nothing;
  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    raise exception '% sudah dikerjakan. Tes ini hanya bisa 1 kali.', v_label;
  end if;
  return query
    select s.kind, s.best_score, s.total, s.attempts
    from public.cilik_quiz_scores s
    where s.user_id = v_uid and s.lesson_id = p_lesson_id and s.kind = p_kind;
end;
$$;

revoke all on function public.record_cilik_quiz_score(uuid, text, int, int, jsonb, jsonb)
  from public, anon;
grant execute on function public.record_cilik_quiz_score(uuid, text, int, int, jsonb, jsonb)
  to authenticated;

-- submit_cilik_quiz: sama seperti migrasi 199, ditambah menyimpan
-- jawaban + hasil per soal lewat pintu di atas (yang sekarang
-- menolak pengerjaan kedua).
create or replace function public.submit_cilik_quiz(
  p_lesson_id uuid,
  p_kind text,
  p_answers jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kind text := case lower(coalesce(p_kind, ''))
    when 'pretest' then 'pretest'
    when 'awal' then 'pretest'
    when 'posttest' then 'posttest'
    when 'akhir' then 'posttest'
    else null
  end;
  v_score_kind text;
  v_quiz_id uuid;
  v_total int;
  v_score int;
  v_results jsonb;
  v_record record;
begin
  if auth.uid() is null then
    raise exception 'Harus masuk dulu.';
  end if;
  if v_kind is null then
    raise exception 'Jenis tes tidak valid.';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then
    raise exception 'Jawaban tidak valid.';
  end if;
  if not public.is_smp_student(auth.uid()) then
    raise exception 'Pretest dan Posttest hanya untuk siswa Sineas Cilik.';
  end if;
  if not exists (
    select 1
    from public.lessons l
    join public.modules mo on mo.id = l.module_id
    join public.courses c on c.id = mo.course_id
    where l.id = p_lesson_id and c.jenjang @> array['smp']
  ) then
    raise exception 'Pertemuan Sineas Cilik tidak ditemukan.';
  end if;

  v_score_kind := case v_kind when 'pretest' then 'awal' else 'akhir' end;

  -- Tes tertutup sesudah 1 kali: tolak sebelum menilai ulang.
  if exists (
    select 1 from public.cilik_quiz_scores s
    where s.user_id = auth.uid()
      and s.lesson_id = p_lesson_id
      and s.kind = v_score_kind
  ) then
    raise exception '% sudah dikerjakan. Tes ini hanya bisa 1 kali.',
      case v_kind when 'pretest' then 'Pretest' else 'Posttest' end;
  end if;

  select q.id into v_quiz_id
  from public.quizzes q
  where q.lesson_id = p_lesson_id
    and q.kind = v_kind
    and not q.is_archived
  order by q.created_at desc
  limit 1;

  if v_quiz_id is null then
    raise exception 'Soal % pertemuan ini belum tersedia.', v_kind;
  end if;

  select count(*)::int,
         count(*) filter (where graded.is_correct)::int,
         coalesce(jsonb_agg(
           jsonb_build_object(
             'id', graded.id,
             'correct', graded.is_correct,
             'correct_answer', graded.correct_answer,
             'explanation', graded.explanation
           ) order by graded.order_index, graded.created_at
         ), '[]'::jsonb)
    into v_total, v_score, v_results
  from (
    select qq.id, qq.correct_answer, qq.explanation,
           qq.order_index, qq.created_at,
           coalesce(
             btrim(case
               when jsonb_typeof(p_answers -> qq.id::text) = 'number'
                 then qq.options ->> (p_answers ->> qq.id::text)::int
               else p_answers ->> qq.id::text
             end) = btrim(qq.correct_answer),
             false
           ) as is_correct
    from public.quiz_questions qq
    where qq.quiz_id = v_quiz_id
  ) graded;

  if v_total = 0 then
    raise exception 'Soal % pertemuan ini belum tersedia.', v_kind;
  end if;

  select * into v_record
  from public.record_cilik_quiz_score(
    p_lesson_id, v_score_kind, v_score, v_total, p_answers, v_results);

  return jsonb_build_object(
    'kind', v_kind,
    'score', v_score,
    'total', v_total,
    'best_score', v_record.best_score,
    'attempts', v_record.attempts,
    'results', v_results
  );
end;
$$;

revoke all on function public.submit_cilik_quiz(uuid, text, jsonb) from public, anon;
grant execute on function public.submit_cilik_quiz(uuid, text, jsonb) to authenticated;
