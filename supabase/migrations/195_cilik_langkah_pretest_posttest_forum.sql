-- 195: langkah Sineas Cilik jadi Pretest, Kenali, Coba Sendiri,
-- Posttest, Forum, Kumpulkan (Arif 21 Des 2026). Ceklis per langkah
-- memakai lesson_step_progress yang sama; tambah kunci
-- 'pretest', 'posttest', 'forum'. Kunci lama 'kuis' tetap diterima
-- supaya data lama tidak rusak.

alter table public.lesson_step_progress
  drop constraint if exists lesson_step_progress_step_key_check;
alter table public.lesson_step_progress
  add constraint lesson_step_progress_step_key_check
  check (step_key in (
    'materi', 'video', 'presentasi', 'referensi', 'pendukung',
    'kenali', 'coba', 'kuis', 'pretest', 'posttest', 'forum'
  ));

create or replace function public.mark_lesson_step_done(p_lesson uuid, p_step text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_course_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Harus masuk dulu.';
  end if;
  if p_step not in (
    'materi', 'video', 'presentasi', 'referensi', 'pendukung',
    'kenali', 'coba', 'kuis', 'pretest', 'posttest', 'forum'
  ) then
    raise exception 'Langkah tidak dikenal.';
  end if;
  select m.course_id into v_course_id
    from public.lessons l
    join public.modules m on m.id = l.module_id
   where l.id = p_lesson;
  if v_course_id is null then
    raise exception 'Pelajaran tidak ditemukan';
  end if;
  if not public.is_course_participant(v_course_id) then
    raise exception 'Bukan peserta kursus ini';
  end if;
  insert into public.lesson_step_progress (user_id, lesson_id, step_key)
  values (auth.uid(), p_lesson, p_step)
  on conflict (user_id, lesson_id, step_key) do nothing;
  return jsonb_build_object('step_key', p_step, 'done', true);
end;
$$;

revoke all on function public.mark_lesson_step_done(uuid, text) from public, anon;
grant execute on function public.mark_lesson_step_done(uuid, text) to authenticated;
