-- 164: Pengakuan Kelas Daring tersimpan (19 Des 2026).
-- Audit pembelajaran: langkah "Tautan Kelas Daring" hanya pengakuan
-- klik client-side (state sesi di halaman lesson) — hilang saat
-- halaman dimuat ulang, tidak terlihat di halaman course, dan tidak
-- dijaga di server (catatan migrasi 157). Migrasi ini:
--   1. Tabel live_class_acknowledgements: pengakuan per
--      (siswa, lesson, kelas live). Kelas live sendiri level course
--      (live_classes tanpa lesson_id), tetapi langkahnya ada di tiap
--      lesson, jadi mengakui di Pertemuan 1 tidak membuka langkah
--      yang sama di Pertemuan 2.
--   2. RLS: siswa hanya membaca/menulis pengakuannya sendiri, hanya
--      untuk lesson di course tempat ia terdaftar, dan kelas live
--      harus milik course yang sama. Mentor pengampu + admin/founder
--      boleh membaca (pantau). Tidak ada update/delete: pengakuan
--      bersifat catatan, bukan status yang bisa diutak-atik.
--   3. Langkah 'vcon' masuk urutan guard migrasi 157:
--      Pretest -> Materi -> Tugas -> Kelas Daring -> Forum ->
--      Posttest -> Kuesioner. Trigger 157 yang sudah ada
--      (diskusi/posttest/kuesioner) otomatis ikut menegakkannya
--      lewat sineverse_guard_order di bawah.
--
-- Semantik selesai (cerminan halaman course/lesson): tidak ada kelas
-- live terjadwal mendatang untuk course ini, ATAU siswa sudah
-- mengakui salah satu kelas mendatang itu untuk lesson ini. Kelas
-- yang jadwalnya sudah lewat tidak mengunci siapa pun.
--
-- Catatan penerapan: siswa lama yang belum pernah mengakui akan
-- diminta mengakui dulu sebelum posting forum berikutnya bila ada
-- kelas mendatang terjadwal — langkahnya tampil di halaman lesson.
-- Hanya siswa Sineas Muda yang dijaga (sineverse_lock_applies 157);
-- Sineas Cilik dan mode pantau mentor/admin tidak berubah.
-- Bergantung pada migrasi 157 (sineverse_lock_applies + trigger).

create table if not exists public.live_class_acknowledgements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  live_class_id uuid not null references public.live_classes (id) on delete cascade,
  acknowledged_at timestamptz not null default now(),
  unique (user_id, lesson_id, live_class_id)
);

create index if not exists live_class_ack_user_lesson_idx
  on public.live_class_acknowledgements (user_id, lesson_id);
create index if not exists live_class_ack_live_class_idx
  on public.live_class_acknowledgements (live_class_id);

alter table public.live_class_acknowledgements enable row level security;

grant select, insert on table public.live_class_acknowledgements to authenticated;
grant all on table public.live_class_acknowledgements to service_role;

-- Baca: pemilik pengakuan, mentor pengampu course-nya, admin/founder.
drop policy if exists "live_class_ack_select" on public.live_class_acknowledgements;
create policy "live_class_ack_select"
  on public.live_class_acknowledgements for select to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('admin', 'founder')
    )
    or exists (
      select 1
      from public.lessons l
      join public.modules m on m.id = l.module_id
      join public.courses c on c.id = m.course_id
      where l.id = lesson_id and c.mentor_id = auth.uid()
    )
  );

-- Tulis: hanya pengakuan sendiri, hanya siswa terdaftar di course
-- pemilik lesson, dan kelas live harus milik course yang sama.
drop policy if exists "live_class_ack_insert_own" on public.live_class_acknowledgements;
create policy "live_class_ack_insert_own"
  on public.live_class_acknowledgements for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1
      from public.lessons l
      join public.modules m on m.id = l.module_id
      join public.live_classes lc on lc.id = live_class_id
      join public.enrollments e
        on e.course_id = m.course_id and e.user_id = auth.uid()
      where l.id = lesson_id and lc.course_id = m.course_id
    )
  );

-- Langkah Kelas Daring masuk derivasi selesai (salinan 157 + 'vcon').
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
  elsif p_step = 'vcon' then
    -- Selesai bila tidak ada kelas mendatang terjadwal untuk course
    -- lesson ini, atau pengakuannya tersimpan untuk lesson ini.
    return not exists (
      select 1
      from public.lessons l
      join public.modules m on m.id = l.module_id
      join public.live_classes lc on lc.course_id = m.course_id
      where l.id = p_lesson
        and lc.scheduled_at is not null
        and lc.scheduled_at >= now()
    ) or exists (
      select 1
      from public.live_class_acknowledgements ack
      join public.lessons l on l.id = ack.lesson_id
      join public.modules m on m.id = l.module_id
      join public.live_classes lc
        on lc.id = ack.live_class_id and lc.course_id = m.course_id
      where ack.user_id = p_user and ack.lesson_id = p_lesson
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

-- Urutan guard 157 + Kelas Daring sebelum Forum (salinan 157).
create or replace function public.sineverse_guard_order(p_user uuid, p_lesson uuid, p_before text)
returns void language plpgsql security definer set search_path = public stable as $$
declare
  v_steps text[] := array['pretest', 'materi', 'tugas', 'vcon', 'diskusi', 'posttest'];
  v_labels text[] := array['Pretest', 'Materi', 'Penugasan Terstruktur', 'Tautan Kelas Daring', 'Forum Diskusi', 'Posttest'];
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
