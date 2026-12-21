-- 196: Sineas Cilik — menu bahan ajar seperti Sineas Muda, urutan
-- berurutan ditegakkan server, forum langsung tampil (Arif 21 Des
-- 2026). Urutan langkah: Pretest, Kenali (+ Video Bahan Ajar,
-- Presentasi, Modul), Coba Sendiri, Forum, Kumpulkan, Posttest
-- paling akhir. Pertemuan berikut terbuka hanya setelah semua
-- langkah pertemuan sebelumnya selesai.
--
-- 1. Resource Presentasi + Modul 12 pertemuan (file di bucket privat
--    lesson-resources/cilik-bahan-ajar/, diunggah terpisah).
-- 2. Kunci langkah baru 'modul' + 'kumpulkan'.
-- 3. Fungsi penyelesaian langkah + smp_lesson_unlocked versi semua
--    langkah (sebelumnya hanya tugas terkumpul).
-- 4. mark_lesson_step_done + record_cilik_quiz_score menegakkan urutan.
-- 5. Forum diskusi pertemuan langsung tampil seperti Sineas Muda:
--    trigger pra-moderasi discussions dicabut (komunitas pelajar SMP
--    tetap pra-moderasi). Mentor/admin tetap bisa menyembunyikan/
--    menolak setelah tampil; laporan tetap jalan.

-- 1. Presentasi + Modul per pertemuan -----------------------------------
delete from public.lesson_resources r
 using public.lessons l, public.modules m, public.courses c
 where r.lesson_id = l.id and l.module_id = m.id and m.course_id = c.id
   and public.course_is_smp_pure(c.id)
   and r.file_path like 'cilik-bahan-ajar/%';

insert into public.lesson_resources (lesson_id, kind, title, url, body, file_path)
select l.id, 'pdf',
       'Presentasi SINEVERSE — Pertemuan ' || x.num,
       null,
       'Presentasi visual pertemuan ini. Preview langsung, bisa diunduh.',
       'cilik-bahan-ajar/pertemuan-' || lpad(x.num::text, 2, '0') || '/presentasi.pdf'
  from (values
    (1,'31000000-0000-4000-8000-000000000b01'::uuid),(2,'31000000-0000-4000-8000-000000000b02'::uuid),
    (3,'31000000-0000-4000-8000-000000000b03'::uuid),(4,'31000000-0000-4000-8000-000000000b04'::uuid),
    (5,'31000000-0000-4000-8000-000000000b05'::uuid),(6,'31000000-0000-4000-8000-000000000b06'::uuid),
    (7,'31000000-0000-4000-8000-000000000b07'::uuid),(8,'31000000-0000-4000-8000-000000000b08'::uuid),
    (9,'31000000-0000-4000-8000-000000000b09'::uuid),(10,'31000000-0000-4000-8000-000000000b10'::uuid),
    (11,'31000000-0000-4000-8000-000000000b11'::uuid),(12,'31000000-0000-4000-8000-000000000b12'::uuid)
  ) as x(num, lesson_id)
  join public.lessons l on l.id = x.lesson_id;

insert into public.lesson_resources (lesson_id, kind, title, url, body, file_path)
select l.id, 'pdf',
       'Modul Bahan Ajar SINEVERSE — Pertemuan ' || x.num,
       null,
       'Modul materi detail pertemuan ini. Bisa diunduh.',
       'cilik-bahan-ajar/pertemuan-' || lpad(x.num::text, 2, '0') || '/modul.pdf'
  from (values
    (1,'31000000-0000-4000-8000-000000000b01'::uuid),(2,'31000000-0000-4000-8000-000000000b02'::uuid),
    (3,'31000000-0000-4000-8000-000000000b03'::uuid),(4,'31000000-0000-4000-8000-000000000b04'::uuid),
    (5,'31000000-0000-4000-8000-000000000b05'::uuid),(6,'31000000-0000-4000-8000-000000000b06'::uuid),
    (7,'31000000-0000-4000-8000-000000000b07'::uuid),(8,'31000000-0000-4000-8000-000000000b08'::uuid),
    (9,'31000000-0000-4000-8000-000000000b09'::uuid),(10,'31000000-0000-4000-8000-000000000b10'::uuid),
    (11,'31000000-0000-4000-8000-000000000b11'::uuid),(12,'31000000-0000-4000-8000-000000000b12'::uuid)
  ) as x(num, lesson_id)
  join public.lessons l on l.id = x.lesson_id;

-- 2. Kunci langkah baru --------------------------------------------------
alter table public.lesson_step_progress
  drop constraint if exists lesson_step_progress_step_key_check;
alter table public.lesson_step_progress
  add constraint lesson_step_progress_step_key_check
  check (step_key in (
    'materi', 'video', 'presentasi', 'referensi', 'pendukung',
    'kenali', 'coba', 'kuis', 'pretest', 'posttest', 'forum',
    'modul', 'kumpulkan'
  ));

-- 3. Penyelesaian langkah ------------------------------------------------
create or replace function public.cilik_step_done(p_user uuid, p_lesson uuid, p_step text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select case p_step
    when 'pretest' then exists (
      select 1 from public.cilik_quiz_scores s
       where s.user_id = p_user and s.lesson_id = p_lesson and s.kind = 'awal')
    when 'posttest' then exists (
      select 1 from public.cilik_quiz_scores s
       where s.user_id = p_user and s.lesson_id = p_lesson and s.kind = 'akhir')
    when 'video' then
      not exists (
        select 1 from public.lesson_resources r
         where r.lesson_id = p_lesson and r.kind = 'video'
           and r.file_path is not null and r.title like 'Video Bahan Ajar%')
      or exists (
        select 1 from public.lesson_step_progress p
         where p.user_id = p_user and p.lesson_id = p_lesson and p.step_key = 'video')
    when 'coba' then
      not exists (select 1 from public.assignments a where a.lesson_id = p_lesson)
      or exists (
        select 1 from public.submissions s
          join public.assignments a on a.id = s.assignment_id
         where a.lesson_id = p_lesson and s.user_id = p_user
           and coalesce(s.is_draft, false) = false)
    when 'forum' then (
      select count(*) >= 2 from public.discussions d
       where d.lesson_id = p_lesson and d.user_id = p_user
         and d.moderation_status <> 'ditolak')
    when 'kumpulkan' then
      public.cilik_step_done(p_user, p_lesson, 'coba')
      and public.cilik_step_done(p_user, p_lesson, 'forum')
    else exists (
      select 1 from public.lesson_step_progress p
       where p.user_id = p_user and p.lesson_id = p_lesson and p.step_key = p_step)
  end;
$$;

create or replace function public.cilik_lesson_complete(p_user uuid, p_lesson uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.cilik_step_done(p_user, p_lesson, 'pretest')
     and public.cilik_step_done(p_user, p_lesson, 'kenali')
     and public.cilik_step_done(p_user, p_lesson, 'video')
     and public.cilik_step_done(p_user, p_lesson, 'presentasi')
     and public.cilik_step_done(p_user, p_lesson, 'modul')
     and public.cilik_step_done(p_user, p_lesson, 'coba')
     and public.cilik_step_done(p_user, p_lesson, 'forum')
     and public.cilik_step_done(p_user, p_lesson, 'kumpulkan')
     and public.cilik_step_done(p_user, p_lesson, 'posttest');
$$;

grant execute on function public.cilik_step_done(uuid, uuid, text) to authenticated;
grant execute on function public.cilik_lesson_complete(uuid, uuid) to authenticated;

-- Pertemuan berikut terbuka hanya setelah SEMUA langkah pertemuan
-- sebelumnya selesai (Posttest paling akhir termasuk).
create or replace function public.smp_lesson_unlocked(p_user uuid, p_lesson uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select case
    when not exists (
      select 1 from public.lessons l
        join public.modules m on m.id = l.module_id
       where l.id = p_lesson and public.course_is_smp_pure(m.course_id)
    ) then true
    else not exists (
      select 1
        from public.lessons cur
        join public.modules cur_m on cur_m.id = cur.module_id
        join public.modules prev_m on prev_m.course_id = cur_m.course_id
        join public.lessons prev on prev.module_id = prev_m.id
       where cur.id = p_lesson
         and (prev_m.order_index, prev.order_index, prev.id)
             < (cur_m.order_index, cur.order_index, cur.id)
         and not public.cilik_lesson_complete(p_user, prev.id)
    )
  end;
$$;

-- 4. Urutan di RPC -------------------------------------------------------
create or replace function public.mark_lesson_step_done(p_lesson uuid, p_step text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_course_id uuid;
  v_smp boolean;
begin
  if auth.uid() is null then raise exception 'Harus masuk dulu.'; end if;
  if p_step not in (
    'materi', 'video', 'presentasi', 'referensi', 'pendukung',
    'kenali', 'coba', 'kuis', 'pretest', 'posttest', 'forum',
    'modul', 'kumpulkan'
  ) then raise exception 'Langkah tidak dikenal.'; end if;
  select m.course_id into v_course_id
    from public.lessons l join public.modules m on m.id = l.module_id
   where l.id = p_lesson;
  if v_course_id is null then raise exception 'Pelajaran tidak ditemukan'; end if;
  if not public.is_course_participant(v_course_id) then
    raise exception 'Bukan peserta kursus ini';
  end if;
  v_smp := public.course_is_smp_pure(v_course_id)
           and public.is_smp_student(auth.uid());
  if v_smp then
    if p_step in ('kenali', 'presentasi', 'modul', 'video')
       and not public.cilik_step_done(auth.uid(), p_lesson, 'pretest') then
      raise exception 'Selesaikan Pretest dulu.';
    end if;
    if p_step = 'coba' and not (
      public.cilik_step_done(auth.uid(), p_lesson, 'kenali')
      and public.cilik_step_done(auth.uid(), p_lesson, 'presentasi')
      and public.cilik_step_done(auth.uid(), p_lesson, 'modul')
      and public.cilik_step_done(auth.uid(), p_lesson, 'video')) then
      raise exception 'Selesaikan Kenali dan bahan ajar dulu.';
    end if;
    if p_step = 'forum'
       and not public.cilik_step_done(auth.uid(), p_lesson, 'coba') then
      raise exception 'Kumpulkan hasil misimu dulu.';
    end if;
    if p_step = 'kumpulkan' and not (
      public.cilik_step_done(auth.uid(), p_lesson, 'forum')
      and public.cilik_step_done(auth.uid(), p_lesson, 'coba')) then
      raise exception 'Selesaikan Forum dan pengumpulan tugas dulu.';
    end if;
    if p_step = 'pretest'
       and not public.cilik_step_done(auth.uid(), p_lesson, 'pretest') then
      raise exception 'Kerjakan Pretest dulu.';
    end if;
    if p_step = 'posttest' and not (
      public.cilik_step_done(auth.uid(), p_lesson, 'posttest')
      and public.cilik_step_done(auth.uid(), p_lesson, 'kumpulkan')) then
      raise exception 'Posttest paling akhir, setelah Kumpulkan selesai.';
    end if;
  end if;
  insert into public.lesson_step_progress (user_id, lesson_id, step_key)
  values (auth.uid(), p_lesson, p_step)
  on conflict (user_id, lesson_id, step_key) do nothing;
  return jsonb_build_object('step_key', p_step, 'done', true);
end;
$$;
revoke all on function public.mark_lesson_step_done(uuid, text) from public, anon;
grant execute on function public.mark_lesson_step_done(uuid, text) to authenticated;

-- Skor tes: Posttest hanya setelah Kumpulkan; total soal berubah
-- (5/10) mengganti bintang terbaik lama yang skalanya beda.
create or replace function public.record_cilik_quiz_score(
  p_lesson_id uuid, p_kind text, p_score int, p_total int
)
returns table (quiz_kind text, best_score int, total int, attempts int)
language plpgsql security definer set search_path = public
as $$
declare v_uid uuid := auth.uid();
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
  if not public.can_read_lesson(p_lesson_id) then
    raise exception 'Pertemuan ini tidak bisa kamu buka.';
  end if;
  if not public.smp_lesson_unlocked(v_uid, p_lesson_id) then
    raise exception 'Pertemuan ini terkunci. Selesaikan semua langkah pertemuan sebelumnya, Posttest paling akhir.';
  end if;
  if p_kind = 'akhir'
     and not public.cilik_step_done(v_uid, p_lesson_id, 'kumpulkan') then
    raise exception 'Posttest paling akhir. Selesaikan Forum dan Kumpulkan dulu.';
  end if;
  insert into public.cilik_quiz_scores as s
    (user_id, lesson_id, kind, best_score, total, attempts)
  values (v_uid, p_lesson_id, p_kind, p_score, p_total, 1)
  on conflict (user_id, lesson_id, kind) do update
    set best_score = case when s.total = excluded.total
                          then greatest(s.best_score, excluded.best_score)
                          else excluded.best_score end,
        total = excluded.total,
        attempts = s.attempts + 1,
        updated_at = now();
  return query
    select s.kind, s.best_score, s.total, s.attempts
    from public.cilik_quiz_scores s
    where s.user_id = v_uid and s.lesson_id = p_lesson_id and s.kind = p_kind;
end;
$$;
grant execute on function public.record_cilik_quiz_score(uuid, text, int, int) to authenticated;

-- Forum hanya setelah hasil misi terkumpul (urutan berurutan).
create or replace function public.guard_smp_discussion()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then return new; end if;
  if public.is_smp_student(new.user_id) and public.lesson_is_smp(new.lesson_id) then
    if not public.smp_lesson_unlocked(new.user_id, new.lesson_id) then
      raise exception 'Pertemuan ini terkunci. Selesaikan semua langkah pertemuan sebelumnya, Posttest paling akhir.';
    end if;
    if not public.cilik_step_done(new.user_id, new.lesson_id, 'coba') then
      raise exception 'Kumpulkan hasil misimu dulu, baru Forum.';
    end if;
  end if;
  return new;
end;
$$;

-- 5. Forum pertemuan langsung tampil seperti Sineas Muda -----------------
drop trigger if exists smp_moderation_pending_insert on public.discussions;
update public.discussions d
   set moderation_status = 'disetujui'
 where d.moderation_status = 'menunggu'
   and public.lesson_is_smp(d.lesson_id);

-- Edit isi tanggapan forum pertemuan tidak mengantre ulang (langsung
-- tampil seperti Muda); komunitas tetap pra-moderasi.
create or replace function public.guard_moderation_status()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_school_id uuid;
  v_target_type text;
begin
  v_target_type := case tg_table_name
    when 'community_posts' then 'community_post'
    when 'community_post_replies' then 'community_reply'
    else 'discussion'
  end;
  if old.moderation_status is distinct from new.moderation_status then
    v_school_id := public.smp_content_school_id(v_target_type, old.id);
    if not (public.is_admin() or public.is_guardian_teacher(v_school_id)
            or public.can_moderate_smp()) then
      raise exception 'Status moderasi hanya bisa diubah mentor atau admin.';
    end if;
  elsif tg_table_name <> 'discussions'
        and public.is_smp_student(new.user_id)
        and old.body is distinct from new.body
        and auth.uid() = new.user_id then
    new.moderation_status := 'menunggu';
    new.moderated_by := null;
    new.moderated_at := null;
  end if;
  return new;
end;
$$;
