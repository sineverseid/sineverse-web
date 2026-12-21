-- 192: Sineas Cilik — hapus klaim "12 minggu" (12 pertemuan, tanpa
-- janji durasi; siswa bisa selesai lebih cepat) dan perluas ceklis
-- per langkah untuk langkah Cilik (kenali/coba/kuis) memakai tabel
-- lesson_step_progress yang sama dengan Sineas Muda (181).

update public.courses
   set description = replace(replace(description,
     '12 pertemuan dalam 12 minggu', '12 pertemuan'),
     '12 pertemuan dalam 12 minggu.', '12 pertemuan.')
 where description ilike '%12 minggu%';

update public.lessons
   set content = replace(replace(replace(replace(content,
     'Selama 12 minggu, kamu belajar online bersama pelajar SMP dari berbagai daerah di Indonesia, dan di akhir kursus kamu membuat film solo 1-3 menit yang kamu produksi sendiri di rumah, hanya dengan HP.',
     'Dalam 12 pertemuan ini, kamu belajar online bersama pelajar SMP dari berbagai daerah di Indonesia, dan di akhir kursus kamu membuat film solo 1–3 menit yang kamu produksi sendiri di rumah, hanya dengan HP. Kamu boleh belajar dengan ritmemu sendiri, tidak harus menunggu berminggu-minggu.'),
     'Selama 12 minggu', 'Dalam 12 pertemuan ini'),
     'kerja keras dua belas minggu', 'kerja kerasmu selama kursus ini'),
     'Minggu ini kamu menyunting', 'Di pertemuan terakhir ini kamu menyunting')
 where content ilike '%12 minggu%' or content ilike '%dua belas minggu%';

update public.assignments
   set description = replace(description, '12 minggu', '12 pertemuan')
 where description ilike '%12 minggu%';

update public.lesson_resources
   set body = replace(body, '12 minggu', '12 pertemuan')
 where body ilike '%12 minggu%';

-- Ceklis langkah Cilik: kenali, coba, kuis (kumpulkan dari tugas).
alter table public.lesson_step_progress
  drop constraint if exists lesson_step_progress_step_key_check;
alter table public.lesson_step_progress
  add constraint lesson_step_progress_step_key_check
  check (step_key in ('materi','video','presentasi','referensi','pendukung','kenali','coba','kuis'));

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
  if p_step not in ('materi','video','presentasi','referensi','pendukung','kenali','coba','kuis') then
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

-- Sisa frasa durasi Cilik yang ditemukan saat verifikasi live.
update public.lessons
   set content = replace(replace(replace(content,
     'Dua belas minggu lalu kamu mulai', 'Di pertemuan pertama kamu mulai'),
     'Ada empat hal yang disiapkan minggu ini.', 'Ada empat hal yang disiapkan di pertemuan ini.'),
     'tidak harus menunggu berminggu-minggu. ', '')
 where title in ('Tayang dan Merayakan Karya', 'Merencanakan Film Soloku', 'Film Itu Bercerita dengan Gambar');
update public.lessons
   set content = replace(content,
     'Kamu juga bisa bertanya kepada teman: pengalaman apa yang paling berkesan minggu ini?',
     'Kamu juga bisa bertanya kepada keluarga di rumah: pengalaman apa yang paling berkesan akhir-akhir ini?')
 where title = 'Ide Cerita dari Sekitar Kita';
