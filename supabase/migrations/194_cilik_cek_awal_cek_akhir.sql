-- 194: Sineas Cilik — pretest dan posttest sungguhan tiap pertemuan
-- (penegasan Arif 21 Des 2026). Sebutan versi anak:
--   Cek Awal  = pretest, sebelum materi, mengukur pemahaman awal.
--   Cek Akhir = posttest, setelah materi dan latihan.
-- Keduanya masuk penilaian bintang terbaik (0–3), tercatat per
-- pertemuan, tampil untuk siswa dan mentor, ikut syarat badge
-- (Cek Akhir dikerjakan + tugas terkumpul), tanpa peringkat dan
-- tanpa persen. Skor lama Kuis Seru dihitung sebagai Cek Akhir.

alter table public.cilik_quiz_scores
  add column if not exists kind text not null default 'akhir'
    check (kind in ('awal', 'akhir'));

alter table public.cilik_quiz_scores
  drop constraint if exists cilik_quiz_scores_pkey;
alter table public.cilik_quiz_scores
  add primary key (user_id, lesson_id, kind);

drop function if exists public.record_cilik_quiz_score(uuid, int, int);
drop function if exists public.record_cilik_quiz_score(uuid, text, int, int);

create or replace function public.record_cilik_quiz_score(
  p_lesson_id uuid,
  p_kind text,
  p_score int,
  p_total int
)
returns table (quiz_kind text, best_score int, total int, attempts int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Harus masuk dulu.';
  end if;
  if not public.is_smp_student(v_uid) then
    raise exception 'Cek Awal dan Cek Akhir hanya untuk siswa Sineas Cilik.';
  end if;
  if p_kind not in ('awal', 'akhir') then
    raise exception 'Jenis tes tidak valid.';
  end if;
  if p_total is null or p_total <= 0 or p_total > 20
     or p_score is null or p_score < 0 or p_score > p_total then
    raise exception 'Skor tes tidak valid.';
  end if;
  if not public.can_read_lesson(p_lesson_id) then
    raise exception 'Pertemuan ini tidak bisa kamu buka.';
  end if;

  insert into public.cilik_quiz_scores as s
    (user_id, lesson_id, kind, best_score, total, attempts)
  values (v_uid, p_lesson_id, p_kind, p_score, p_total, 1)
  on conflict (user_id, lesson_id, kind) do update
    set best_score = greatest(s.best_score, excluded.best_score),
        total = excluded.total,
        attempts = s.attempts + 1,
        updated_at = now();

  return query
    select s.kind, s.best_score, s.total, s.attempts
    from public.cilik_quiz_scores s
    where s.user_id = v_uid and s.lesson_id = p_lesson_id and s.kind = p_kind;
end;
$$;

grant execute on function public.record_cilik_quiz_score(uuid, text, int, int)
  to authenticated;
