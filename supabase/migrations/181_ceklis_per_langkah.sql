-- 181: Ceklis per langkah pertemuan (perbaikan bug 21 Des 2026).
-- Sebelumnya langkah 2-6 (Materi Inti, Video, Presentasi, Referensi
-- Luar, Pendukung Lainnya) semua membaca satu status lesson_progress,
-- jadi membuka Materi Inti mencentang semuanya sekaligus.
-- Sekarang tiap langkah punya baris sendiri: hanya tercentang setelah
-- langkah itu sendiri dibuka. Video Ajar tetap dari video_watch_progress
-- (>=80% ditonton), bukan dari tabel ini.

create table if not exists public.lesson_step_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  step_key text not null check (step_key in ('materi','video','presentasi','referensi','pendukung')),
  done_at timestamptz not null default now(),
  primary key (user_id, lesson_id, step_key)
);

alter table public.lesson_step_progress enable row level security;

drop policy if exists lesson_step_progress_select_own on public.lesson_step_progress;
create policy lesson_step_progress_select_own
  on public.lesson_step_progress
  for select
  to authenticated
  using (user_id = auth.uid());

-- Tandai satu langkah selesai. Hanya peserta course pemilik lesson
-- (atau admin/founder untuk pemantauan tidak menulis: klien tidak
-- memanggil untuk mereka, dan RPC menolak peran non-siswa).
create or replace function public.mark_lesson_step_done(p_lesson uuid, p_step text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_course_id uuid;
begin
  if v_uid is null then
    raise exception 'Harus login';
  end if;
  if p_step not in ('materi','video','presentasi','referensi','pendukung') then
    raise exception 'Langkah tidak dikenal';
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
  values (v_uid, p_lesson, p_step)
  on conflict (user_id, lesson_id, step_key) do nothing;
  return jsonb_build_object('step_key', p_step, 'done', true);
end $$;

revoke all on function public.mark_lesson_step_done(uuid, text) from public, anon;
grant execute on function public.mark_lesson_step_done(uuid, text) to authenticated;
