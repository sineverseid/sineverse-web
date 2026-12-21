-- 211: Perbaikan audit Sineas Muda 22 Des 2026.
-- (1) KRITIS: syarat kuesioner per pertemuan dihapus dari kelayakan
--     sertifikat kursus (UI-nya sudah diganti Ulasan Kursus akhir
--     kursus 20 Des, jadi sertifikat tidak akan pernah terbit).
-- (2) Sertifikat revoked/inactive tidak lagi membuka ulasan, rating
--     mentor, Proyek Akhir, dan hitungan kursus selesai.
-- (3) mentor_id ulasan wajib pengampu kursus (mentor utama/co-teacher).
-- (4) Skor Ruang Kendali dihitung ulang server dari pilihan+jawaban;
--     pelajaran terkunci / belum daftar ditolak.
-- (5) Gerbang server selaras frontend: tugas mensyaratkan Pretest +
--     Materi + Video Ajar 80% + Presentasi; mark_lesson_step_done
--     cek urutan; lesson_progress tidak bisa langsung completed.
-- (6) Proyek Akhir hanya 1 aktif per siswa; sertifikat kelulusan
--     mensyaratkan Proyek Akhir selesai/dinilai.
-- (7) Antar-kursus berurutan (keputusan Arif "course tetap
--     berurutan"): pendaftaran baru ke Kursus N+1 terkunci sampai
--     sertifikat valid Kursus N terbit. Pendaftaran lama yang sudah
--     ada TIDAK dicabut dan tetap bisa lanjut (grandfather), supaya
--     siswa yang sudah terdaftar di kursus lanjut tidak kehilangan
--     data/akses. Admin tetap bisa mendaftarkan manual (koreksi
--     operasional), siswa tidak bisa melompati urutan sendiri.

begin;

-- ---------------------------------------------------------------------
-- (1) Kelayakan sertifikat kursus tanpa kuesioner per pertemuan.
-- ---------------------------------------------------------------------
create or replace function public.course_certificate_eligible_grade(
  p_course_id uuid, p_user_id uuid)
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

  -- Kuesioner per pertemuan TIDAK lagi disyaratkan (audit 22 Des 2026):
  -- UI kuesioner per pertemuan sudah dihapus dan diganti Ulasan Kursus
  -- di akhir kursus sesudah sertifikat terbit. Syaratnya di sini membuat
  -- sertifikat tidak akan pernah terbit lewat UI.

  select coalesce(r.passing_grade, 70) into v_passing
  from public.rps r where r.code = 'SVS-SEM1' limit 1;
  v_passing := coalesce(v_passing, 70);

  v_grade := public.course_final_grade(p_course_id, p_user_id);
  if v_grade is null or v_grade < v_passing then return null; end if;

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

-- ---------------------------------------------------------------------
-- (2)+(3) Sertifikat valid saja; mentor ulasan wajib pengampu.
-- ---------------------------------------------------------------------
create or replace function public.mentor_rating_allowed(
  p_student uuid, p_mentor uuid, p_course uuid)
returns boolean
language sql
stable security definer
set search_path to 'public'
as $function$
  select exists (select 1 from public.profiles p
                 where p.id = p_student and p.role = 'siswa')
     and exists (select 1 from public.enrollments e
                 where e.user_id = p_student and e.course_id = p_course)
     and exists (select 1 from public.certificates cert
                 where cert.user_id = p_student
                   and cert.course_id = p_course
                   and cert.type = 'course'
                   and cert.status = 'valid')
     and exists (select 1 from public.profiles p
                 where p.id = p_mentor and p.role = 'mentor')
     and (exists (select 1 from public.courses c
                  where c.id = p_course and c.mentor_id = p_mentor)
          or exists (select 1 from public.course_teachers ct
                     where ct.course_id = p_course and ct.user_id = p_mentor));
$function$;

create or replace function public.graduation_final_project_unlocked(p_user uuid)
returns boolean
language sql
stable security definer
set search_path to 'public'
as $function$
  select public.is_muda_student(p_user)
     and (
       select count(distinct cert.course_id)
       from public.certificates cert
       join public.courses c on c.id = cert.course_id
       where cert.user_id = p_user
         and cert.type = 'course'
         and cert.status = 'valid'
         and c.jenjang && array['sma', 'smk']
     ) >= 10;
$function$;

-- Policy ulasan: cabang Muda mensyaratkan sertifikat VALID dan
-- mentor_id (bila diisi) adalah pengampu kursus; rating mentor tanpa
-- mentor pengampu ditolak. Cabang Cilik tidak berubah maknanya.
drop policy if exists course_reviews_insert_own on public.course_reviews;
create policy course_reviews_insert_own
  on public.course_reviews
  for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and (
      (
        exists (
          select 1 from public.certificates cert
          where cert.user_id = auth.uid()
            and cert.course_id = course_reviews.course_id
            and cert.type = 'course'
            and cert.status = 'valid'
        )
        and exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.role = 'siswa'
            and (p.jenjang is null or p.jenjang = any (array['sma','smk']::text[]))
        )
        and exists (
          select 1 from public.courses c
          where c.id = course_reviews.course_id
            and c.jenjang && array['sma','smk']::text[]
            and (
              course_reviews.mentor_id is null
              or c.mentor_id = course_reviews.mentor_id
              or exists (
                select 1 from public.course_teachers ct
                where ct.course_id = c.id
                  and ct.user_id = course_reviews.mentor_id
              )
            )
        )
        and (course_reviews.mentor_rating is null
             or course_reviews.mentor_id is not null)
      )
      or (
        public.is_smp_student()
        and public.course_is_smp_pure(course_id)
        and public.cilik_course_completed(auth.uid(), course_id)
        and mentor_rating is not null
        and mentor_id is not null
        and exists (
          select 1 from public.courses c
          where c.id = course_reviews.course_id
            and (
              c.mentor_id = course_reviews.mentor_id
              or exists (
                select 1 from public.course_teachers ct
                where ct.course_id = c.id
                  and ct.user_id = course_reviews.mentor_id
              )
            )
        )
      )
    )
  );

-- Trigger rating mentor: pertahanan kedua, hanya pengampu yang dicatat.
create or replace function public.tg_course_review_mentor_rating()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if new.mentor_id is not null and new.mentor_rating is not null
     and (
       exists (select 1 from public.courses c
               where c.id = new.course_id and c.mentor_id = new.mentor_id)
       or exists (select 1 from public.course_teachers ct
                  where ct.course_id = new.course_id
                    and ct.user_id = new.mentor_id)
     ) then
    insert into public.mentor_ratings (student_id, mentor_id, course_id, rating)
    values (new.user_id, new.mentor_id, new.course_id, new.mentor_rating)
    on conflict (student_id, mentor_id, course_id) do nothing;
  end if;
  return new;
end;
$function$;

-- Ulasan tampil di landing hanya bila kelayakannya masih berlaku:
-- Muda = sertifikat valid; Cilik = kursus tuntas semua langkah.
create or replace function public.get_featured_course_reviews(p_limit integer default 6)
returns table(first_name text, photo_url text, course_title text,
              rating integer, review text, created_at timestamp with time zone)
language sql
stable security definer
set search_path to 'public'
as $function$
  select
    split_part(btrim(coalesce(p.name, 'Siswa')), ' ', 1) as first_name,
    case when p.jenjang = 'smp' then null else p.photo_url end as photo_url,
    c.title as course_title,
    r.rating,
    r.review,
    r.created_at
  from public.course_reviews r
  join public.profiles p on p.id = r.user_id
  join public.courses c on c.id = r.course_id
  where r.is_featured
    and (
      exists (select 1 from public.certificates cert
              where cert.user_id = r.user_id
                and cert.course_id = r.course_id
                and cert.type = 'course' and cert.status = 'valid')
      or (public.course_is_smp_pure(r.course_id)
          and public.cilik_course_completed(r.user_id, r.course_id))
    )
  order by r.created_at desc
  limit greatest(1, least(coalesce(p_limit, 6), 24));
$function$;

create or replace function public.get_course_review_summary()
returns table(total_students bigint, total_reviews bigint, avg_rating numeric)
language sql
stable security definer
set search_path to 'public'
as $function$
  select
    (
      select count(distinct e.user_id)
      from public.enrollments e
      join public.courses c on c.id = e.course_id
      where c.jenjang && array['sma', 'smk']::text[]
    ) as total_students,
    (select count(*) from public.course_reviews r
     where exists (select 1 from public.certificates cert
                   where cert.user_id = r.user_id
                     and cert.course_id = r.course_id
                     and cert.type = 'course' and cert.status = 'valid')
        or (public.course_is_smp_pure(r.course_id)
            and public.cilik_course_completed(r.user_id, r.course_id))
    ) as total_reviews,
    (select round(avg(r.rating)::numeric, 1) from public.course_reviews r
     where exists (select 1 from public.certificates cert
                   where cert.user_id = r.user_id
                     and cert.course_id = r.course_id
                     and cert.type = 'course' and cert.status = 'valid')
        or (public.course_is_smp_pure(r.course_id)
            and public.cilik_course_completed(r.user_id, r.course_id))
    ) as avg_rating;
$function$;

-- ---------------------------------------------------------------------
-- (5) Gerbang langkah server selaras frontend.
-- ---------------------------------------------------------------------
create or replace function public.sineverse_step_done(
  p_user uuid, p_lesson uuid, p_step text)
returns boolean
language plpgsql
stable security definer
set search_path to 'public'
as $function$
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
    ) or exists (
      select 1 from public.lesson_step_progress sp
      where sp.user_id = p_user and sp.lesson_id = p_lesson
        and sp.step_key = 'materi'
    );
  elsif p_step = 'video' then
    -- Video Ajar SINEVERSE wajib >=80% (completed_at server). Tanpa
    -- Video Ajar di pertemuan ini, langkah video dianggap selesai
    -- (sama seperti frontend: kartu dibuka / tidak ada konten).
    return not exists (
      select 1 from public.lesson_resources lr
      where lr.lesson_id = p_lesson and lr.kind = 'video'
        and lr.title like 'Video Ajar SINEVERSE%'
    ) or exists (
      select 1 from public.video_watch_progress vw
      join public.lesson_resources lr on lr.id = vw.lesson_resource_id
      where lr.lesson_id = p_lesson and lr.kind = 'video'
        and lr.title like 'Video Ajar SINEVERSE%'
        and vw.user_id = p_user and vw.completed_at is not null
    );
  elsif p_step = 'presentasi' then
    return not exists (
      select 1 from public.lesson_resources lr
      where lr.lesson_id = p_lesson and lr.kind = 'pdf'
    ) or exists (
      select 1 from public.lesson_step_progress sp
      where sp.user_id = p_user and sp.lesson_id = p_lesson
        and sp.step_key = 'presentasi'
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
        and coalesce(s.is_draft, false) = false
    );
  elsif p_step = 'vcon' then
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
end
$function$;

create or replace function public.sineverse_guard_order(
  p_user uuid, p_lesson uuid, p_before text)
returns void
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare
  v_steps text[] := array['pretest', 'materi', 'video', 'presentasi',
                          'tugas', 'vcon', 'diskusi', 'posttest'];
  v_labels text[] := array['Pretest', 'Materi Inti',
                           'Video Ajar (tonton sampai 80%)', 'Presentasi',
                           'Penugasan Terstruktur', 'Tautan Kelas Daring',
                           'Forum Diskusi', 'Posttest'];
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
end $function$;

-- lesson_progress completed hanya bila semua langkah benar-benar
-- selesai (cermin tombol frontend yang mensyaratkan attendanceDone).
create or replace function public.guard_progress_berurutan()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_step text;
  v_label text;
begin
  if new.status in ('in_progress', 'completed') then
    perform public.sineverse_guard_order(new.user_id, new.lesson_id, 'materi');
  end if;
  if new.status = 'completed'
     and public.sineverse_lock_applies(new.user_id, new.lesson_id) then
    foreach v_step in array array['pretest','materi','video','presentasi',
                                  'tugas','vcon','diskusi','posttest'] loop
      if not public.sineverse_step_done(new.user_id, new.lesson_id, v_step) then
        v_label := case v_step
          when 'pretest' then 'Pretest'
          when 'materi' then 'Materi Inti'
          when 'video' then 'Video Ajar (tonton sampai 80%)'
          when 'presentasi' then 'Presentasi'
          when 'tugas' then 'Penugasan Terstruktur'
          when 'vcon' then 'Tautan Kelas Daring'
          when 'diskusi' then 'Forum Diskusi'
          else 'Posttest' end;
        raise exception
          'Pertemuan belum bisa ditandai selesai. Selesaikan dulu: %.', v_label;
      end if;
    end loop;
  end if;
  return new;
end $function$;

-- mark_lesson_step_done: cek urutan untuk Muda dan Cilik.
create or replace function public.mark_lesson_step_done(p_lesson uuid, p_step text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_course_id uuid;
  v_smp boolean;
begin
  if auth.uid() is null then raise exception 'Harus masuk dulu.'; end if;
  if p_step not in (
    'materi', 'video', 'presentasi', 'referensi', 'pendukung',
    'kenali', 'coba', 'kuis', 'pretest', 'posttest', 'forum',
    'modul', 'kumpulkan', 'penugasan'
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
    if not public.smp_lesson_unlocked(auth.uid(), p_lesson) then
      raise exception 'Pertemuan ini terkunci. Selesaikan semua langkah pertemuan sebelumnya, Posttest paling akhir.';
    end if;
    if p_step in ('kenali', 'presentasi', 'modul', 'video')
       and not public.cilik_step_done(auth.uid(), p_lesson, 'pretest') then
      raise exception 'Selesaikan Pretest dulu.';
    end if;
    if p_step = 'kenali' and not (
      public.cilik_step_done(auth.uid(), p_lesson, 'presentasi')
      and public.cilik_step_done(auth.uid(), p_lesson, 'modul')
      and public.cilik_step_done(auth.uid(), p_lesson, 'video')) then
      raise exception 'Lihat Presentasi, Modul, dan Video Bahan Ajar dulu.';
    end if;
    if p_step in ('penugasan', 'coba') and not (
      public.cilik_step_done(auth.uid(), p_lesson, 'pretest')
      and public.cilik_step_done(auth.uid(), p_lesson, 'kenali')
      and public.cilik_step_done(auth.uid(), p_lesson, 'presentasi')
      and public.cilik_step_done(auth.uid(), p_lesson, 'modul')
      and public.cilik_step_done(auth.uid(), p_lesson, 'video')
      and public.cilik_step_done(auth.uid(), p_lesson, 'penugasan')) then
      raise exception 'Kumpulkan tugas Penugasan Terstruktur dulu.';
    end if;
    if p_step = 'forum' and not (
      public.cilik_step_done(auth.uid(), p_lesson, 'penugasan')
      and public.cilik_step_done(auth.uid(), p_lesson, 'forum')) then
      raise exception 'Tulis 2 tanggapan Forum dulu.';
    end if;
    if p_step = 'kumpulkan' then
      raise exception 'Langkah Kumpulkan sudah digabung ke Penugasan Terstruktur.';
    end if;
    if p_step = 'pretest'
       and not public.cilik_step_done(auth.uid(), p_lesson, 'pretest') then
      raise exception 'Kerjakan Pretest dulu.';
    end if;
    if p_step = 'posttest' and not (
      public.cilik_step_done(auth.uid(), p_lesson, 'posttest')
      and public.cilik_step_done(auth.uid(), p_lesson, 'penugasan')
      and public.cilik_step_done(auth.uid(), p_lesson, 'forum')) then
      raise exception 'Posttest paling akhir, setelah Penugasan Terstruktur dan Forum selesai.';
    end if;
  elsif public.sineverse_lock_applies(auth.uid(), p_lesson) then
    -- Sineas Muda: urutan yang sama dengan kunci frontend.
    if not public.muda_lesson_unlocked(auth.uid(), p_lesson) then
      raise exception 'Pertemuan ini terkunci. Kumpulkan dulu tugas pertemuan sebelumnya.';
    end if;
    if p_step in ('kenali', 'modul', 'coba', 'kumpulkan', 'kuis') then
      raise exception 'Langkah ini bukan langkah Sineas Muda.';
    end if;
    if p_step = 'pretest'
       and not public.sineverse_step_done(auth.uid(), p_lesson, 'pretest') then
      raise exception 'Kerjakan Pretest dulu.';
    end if;
    if p_step in ('materi', 'video', 'presentasi', 'referensi', 'pendukung') then
      perform public.sineverse_guard_order(auth.uid(), p_lesson, 'materi');
    end if;
    if p_step = 'penugasan' then
      perform public.sineverse_guard_order(auth.uid(), p_lesson, 'vcon');
    end if;
    if p_step = 'forum' then
      perform public.sineverse_guard_order(auth.uid(), p_lesson, 'posttest');
      if not public.sineverse_step_done(auth.uid(), p_lesson, 'diskusi') then
        raise exception 'Tulis 2 tanggapan Forum dulu.';
      end if;
    end if;
    if p_step = 'posttest' then
      perform public.sineverse_guard_order(auth.uid(), p_lesson, 'posttest');
      if not public.sineverse_step_done(auth.uid(), p_lesson, 'posttest') then
        raise exception 'Kerjakan Posttest dulu.';
      end if;
    end if;
  end if;
  insert into public.lesson_step_progress (user_id, lesson_id, step_key)
  values (auth.uid(), p_lesson, p_step)
  on conflict (user_id, lesson_id, step_key) do nothing;
  return jsonb_build_object('step_key', p_step, 'done', true);
end;
$function$;

-- ---------------------------------------------------------------------
-- (4) Ruang Kendali: skor dihitung ulang server.
-- Penilaian jawaban ketik per adegan (maks 5 poin), cerminan
-- nilaiJawaban di LessonDetailPage: kesesuaian kata kunci adegan,
-- alasan, langkah konkret; ketikan ngasal = 0.
-- ---------------------------------------------------------------------
create or replace function public.kendali_akar_kata(p_kata text)
returns text
language sql
immutable
as $function$
  select regexp_replace(
           regexp_replace(
             regexp_replace(lower(regexp_replace(p_kata, '[^a-z0-9]', '', 'g')),
                            '(nya|lah|kah|pun)$', ''),
             '^(meng|meny|mem|men|me|peng|peny|pem|pen|pe|ber|ter|per|di|ke|se)', ''),
           '(kan|an|i)$', '');
$function$;

create or replace function public.kendali_nilai_ketik(p_teks text, p_adegan jsonb)
returns jsonb
language plpgsql
immutable
set search_path to 'public'
as $function$
declare
  v_stop text[] := array[
    'yang','dan','di','ke','dari','untuk','dengan','adalah','ini','itu',
    'saya','kamu','kita','mereka','dia','akan','sudah','belum','bisa',
    'harus','juga','atau','tetapi','tapi','karena','supaya','agar',
    'sehingga','saat','ketika','dalam','pada','oleh','sebagai','lebih',
    'sangat','hanya','saja','ada','tidak','bukan','jangan','mau','ingin',
    'perlu','tentang','seperti','misalnya','contohnya','pertama','kedua',
    'lalu','kemudian','setelah','sebelum','antara','setiap','semua','satu',
    'dua','tiga','apa','bagaimana','kenapa','mengapa','siapa','kapan',
    'dimana','mana','bila','jika','kalau','maka','jadi','tetap','masih',
    'lagi','pun','lah','kah','nya','aku','kau','anda','kami','kalian',
    'tersebut','yaitu','yakni','terhadap','melalui','bagi','para',
    'seorang','sebuah','suatu','hal','cara','biar','demi','tanpa','hingga',
    'sampai','sejak','sebab','akibat','namun','sedangkan','padahal',
    'meskipun','walaupun','andaikan','seandainya','asalkan','kecuali',
    'selain','melainkan','bahkan','justru','malah','apalagi','terutama',
    'khususnya','umumnya','biasanya','seringkali','kadang','selalu',
    'pernah','sedang','tengah','telah','selesai','mulai','berhenti',
    'lanjut','terus','kembali','datang','pergi','membuat','melakukan',
    'menggunakan','memakai','mengambil','memberi','melihat','mendengar',
    'merasa','berpikir','tahu','kenal','ingat','lupa','suka','harap',
    'coba','usaha','bantu','ajar','latih','kerja','tulis','baca','dengar',
    'tonton','buat','hasil','karya','pilih','memilih','keputusan',
    'alasan','langkah','konkret','jaga','menjaga','sengaja','siap',
    'siapkan','cek','kerjakan','rapi','bagus','penting','pelan','benar',
    'tepat','guna','gunakan','pakai','memakai','contoh','nyata',
    'langsung','semuanya','film','video','adegan','siswa','guru',
    'mentor','kelas','pertemuan','materi','tugas','penugasan','rumah',
    'sekolah','teman','orang','benda','tempat','waktu','hari','malam',
    'pagi','siang','sore'];
  v_t text := btrim(coalesce(p_teks, ''));
  v_judul text := coalesce(p_adegan ->> 'judul', '');
  v_aspek text := coalesce(nullif(btrim(p_adegan ->> 'aspek'), ''), v_judul);
  v_kata text[];
  v_isi text[];
  v_ngasal int := 0;
  v_kunci_akar text[] := '{}';
  v_kunci_asli text[] := '{}';
  v_nyambung text[] := '{}';
  v_sumber text;
  w text;
  v_akar text;
  v_idx int;
  v_alasan boolean;
  v_langkah boolean;
  v_belum_selesai boolean;
  v_poin int;
  v_disebut text;
  v_kurang text[] := '{}';
  v_umpan text;
begin
  if v_t = '' then
    return jsonb_build_object('poin', 0, 'umpan',
      'Belum ada jawaban untuk tantangan "' || v_judul ||
      '". Tulis keputusanmu sendiri soal ' || lower(v_aspek) ||
      ' dalam 2-3 kalimat.');
  end if;
  v_kata := array(select x from regexp_split_to_table(lower(v_t), '[^a-z0-9]+') x
                  where x <> '');
  v_isi := array(select x from unnest(v_kata) x
                 where length(x) >= 3 and not (x = any (v_stop)));
  select count(*) into v_ngasal from unnest(v_kata) x
   where length(x) >= 4 and (
     x !~ '[aiueo]'
     or (length(regexp_replace(x, '[^aiueo]', '', 'g'))::numeric
         / length(x)) < 0.18
     or x ~ '[^aiueo]{5,}'
     or x ~ '(.)\1\1');

  v_sumber := lower(
    v_judul || ' ' || v_aspek || ' ' ||
    coalesce(p_adegan ->> 'tantangan', '') || ' ' ||
    coalesce(p_adegan ->> 'situasi', '') || ' ' ||
    coalesce(p_adegan ->> 'penjelasan', '') || ' ' ||
    coalesce((select string_agg(
                coalesce(p ->> 'teks', '') || ' ' || coalesce(p ->> 'akibat', ''), ' ')
              from jsonb_array_elements(
                case when jsonb_typeof(p_adegan -> 'pilihan') = 'array'
                     then p_adegan -> 'pilihan' else '[]'::jsonb end) p), ''));
  for w in select x from regexp_split_to_table(v_sumber, '[^a-z0-9]+') x
           where length(x) >= 3 and not (x = any (v_stop)) loop
    v_akar := public.kendali_akar_kata(w);
    if length(v_akar) >= 3 and not (v_akar = any (v_kunci_akar)) then
      v_kunci_akar := array_append(v_kunci_akar, v_akar);
      v_kunci_asli := array_append(v_kunci_asli, w);
    end if;
  end loop;

  foreach w in array coalesce(v_isi, '{}'::text[]) loop
    v_akar := public.kendali_akar_kata(w);
    v_idx := array_position(v_kunci_akar, v_akar);
    if v_idx is null and length(v_akar) >= 4 then
      select i into v_idx from generate_series(1, coalesce(array_length(v_kunci_akar, 1), 0)) i
       where length(v_kunci_akar[i]) >= 4
         and (v_akar like v_kunci_akar[i] || '%'
              or v_kunci_akar[i] like v_akar || '%')
       limit 1;
    end if;
    if v_idx is not null and not (v_kunci_asli[v_idx] = any (v_nyambung)) then
      v_nyambung := array_append(v_nyambung, v_kunci_asli[v_idx]);
    end if;
  end loop;

  v_alasan := v_t ~* '(karena|supaya|agar|sehingga|alasannya|tujuannya|biar|demi)';
  v_langkah := v_t ~* '(pertama|kedua|lalu|kemudian|setelah itu|langkah|mulai|pakai|gunakan|menggunakan|dengan hp|di rumah|rekam|foto|tulis|buat|atur|pilih|tentukan|susun|cek|uji|coba)'
               or v_t ~ '[0-9]';
  v_belum_selesai := v_t ~* '\m(harus|dan|yang|untuk|karena|dengan|supaya|agar|di|ke|dari)$';

  if coalesce(array_length(v_kata, 1), 0) > 0
     and (v_ngasal::numeric / array_length(v_kata, 1) >= 0.3
          or (coalesce(array_length(v_nyambung, 1), 0) = 0 and v_ngasal > 0)) then
    return jsonb_build_object('poin', 0, 'umpan',
      'Jawabanmu belum menjawab tantangan "' || v_judul ||
      '", jadi belum dapat poin. Tulis keputusan nyatamu soal ' ||
      lower(v_aspek) || ': apa yang kamu pilih, kenapa, dan langkah pertamamu.');
  end if;
  if coalesce(array_length(v_nyambung, 1), 0) = 0 then
    return jsonb_build_object(
      'poin', case when coalesce(array_length(v_kata, 1), 0) >= 12 then 1 else 0 end,
      'umpan',
      'Jawabanmu belum menyentuh inti adegan "' || v_judul || '" (' ||
      lower(v_aspek) || '). Kaitkan keputusanmu langsung dengan ' ||
      'tantangannya, lalu beri alasan "karena..." dan satu langkah konkret.');
  end if;

  v_poin := case when array_length(v_nyambung, 1) >= 2 then 2 else 1 end;
  if v_alasan then v_poin := v_poin + 1; end if;
  if v_langkah then v_poin := v_poin + 1; end if;
  if coalesce(array_length(v_kata, 1), 0) >= 22
     and array_length(v_nyambung, 1) >= 4 then
    v_poin := v_poin + 1;
  end if;
  if v_belum_selesai then v_poin := least(v_poin, 1); end if;
  v_poin := least(5, v_poin);

  v_disebut := array_to_string(v_nyambung[1:3], ', ');
  if not v_alasan then
    v_kurang := array_append(v_kurang, 'alasan "karena..." di balik keputusanmu');
  end if;
  if not v_langkah then
    v_kurang := array_append(v_kurang, 'langkah konkret pertamamu');
  end if;
  if coalesce(array_length(v_kata, 1), 0) < 22 then
    v_kurang := array_append(v_kurang, 'satu contoh nyata dari rumah atau HP-mu');
  end if;

  if v_belum_selesai then
    v_umpan := 'Kalimatmu berhenti di tengah, jadi maksudmu soal ' ||
      v_disebut || ' belum terbaca utuh. Selesaikan kalimatnya, lalu tambahkan ' ||
      coalesce(v_kurang[1], 'alasanmu') || '.';
  elsif v_poin >= 5 then
    v_umpan := 'Kuat. Kamu menyebut ' || v_disebut ||
      ' dan mengaitkannya dengan alasan serta langkah nyata, jadi ' ||
      'keputusanmu soal ' || lower(v_aspek) ||
      ' terasa bisa langsung dikerjakan. Bawa cara berpikir ini ke Penugasan.';
  elsif v_poin >= 4 then
    v_umpan := 'Sudah nyambung dan beralasan: ' || v_disebut ||
      ' memang inti adegan ini. Supaya makin meyakinkan, tambahkan ' ||
      coalesce(v_kurang[1], 'satu detail konkret lagi') || '.';
  elsif v_poin >= 3 then
    v_umpan := 'Arahmu benar, ' || v_disebut ||
      ' sudah menyentuh tantangan "' || v_judul || '". Yang masih kurang: ' ||
      array_to_string(v_kurang, ' dan ') ||
      '. Tambahkan itu supaya keputusanmu tidak berhenti di niat.';
  elsif v_poin >= 2 then
    v_umpan := 'Baru menyentuh ' || v_disebut ||
      ', tapi jawabanmu masih terlalu tipis untuk tantangan "' || v_judul ||
      '". Tulis 2-3 kalimat: keputusanmu, ' ||
      array_to_string(v_kurang, ', ') || '.';
  else
    v_umpan := 'Kamu baru menyebut ' || v_disebut ||
      ' tanpa menjelaskan keputusanmu soal ' || lower(v_aspek) ||
      '. Lengkapi dengan ' || array_to_string(v_kurang, ', ') ||
      ' supaya jawabanmu benar-benar menjawab tantangannya.';
  end if;
  return jsonb_build_object('poin', v_poin, 'umpan', v_umpan);
end;
$function$;

create or replace function public.guard_kendali_hasil()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_course uuid;
  v_body text;
  v_data jsonb;
  v_adegan jsonb;
  v_total int;
  i int;
  v_pilih int;
  v_pilihan_adegan jsonb;
  v_tepat boolean;
  v_nilai jsonb;
  v_poin_pilihan int;
  v_poin_ketik int;
  v_skor_aspek int;
  v_total_poin int := 0;
  v_aspek jsonb := '[]'::jsonb;
  v_umpan jsonb := '[]'::jsonb;
  v_label text;
begin
  if auth.uid() is null then
    return new; -- seed/service role
  end if;
  if new.user_id <> auth.uid()
     and not (public.is_admin() or public.is_founder()) then
    raise exception 'Hasil Ruang Kendali hanya bisa disimpan untuk diri sendiri.';
  end if;
  select m.course_id into v_course
  from public.lessons l join public.modules m on m.id = l.module_id
  where l.id = new.lesson_id;
  if v_course is null then
    raise exception 'Pertemuan Ruang Kendali tidak ditemukan.';
  end if;
  if public.course_is_smp_pure(v_course) then
    raise exception 'Ruang Kendali Produksi hanya untuk Sineas Muda.';
  end if;
  if not public.is_enrolled_in_course(new.user_id, v_course)
     and not (public.is_admin() or public.is_founder()
              or public.is_course_teacher(v_course)) then
    raise exception 'Kamu belum terdaftar di kursus ini. Daftar dulu, lalu kerjakan Ruang Kendali.';
  end if;
  if public.sineverse_lock_applies(new.user_id, new.lesson_id)
     and not public.muda_lesson_unlocked(new.user_id, new.lesson_id) then
    raise exception 'Pertemuan ini terkunci. Kumpulkan dulu tugas pertemuan sebelumnya.';
  end if;

  select lr.body into v_body
  from public.lesson_resources lr
  where lr.lesson_id = new.lesson_id
    and lr.title like 'Ruang Kendali Produksi SINEVERSE%'
  order by lr.created_at desc
  limit 1;
  if v_body is null then
    raise exception 'Ruang Kendali pertemuan ini belum tersedia.';
  end if;
  begin
    v_data := v_body::jsonb;
  exception when others then
    raise exception 'Data Ruang Kendali pertemuan ini belum valid.';
  end;
  v_adegan := v_data -> 'adegan';
  if jsonb_typeof(v_adegan) <> 'array' or jsonb_array_length(v_adegan) = 0 then
    raise exception 'Data Ruang Kendali pertemuan ini belum valid.';
  end if;
  v_total := jsonb_array_length(v_adegan);
  if jsonb_typeof(new.pilihan) <> 'array'
     or jsonb_array_length(new.pilihan) <> v_total
     or jsonb_typeof(new.jawaban) <> 'array'
     or jsonb_array_length(new.jawaban) <> v_total then
    raise exception 'Jawaban Ruang Kendali belum lengkap untuk semua adegan.';
  end if;

  for i in 0 .. v_total - 1 loop
    if jsonb_typeof(new.pilihan -> i) <> 'number'
       or jsonb_typeof(new.jawaban -> i) <> 'string'
       or length(new.jawaban ->> i) > 4000 then
      raise exception 'Jawaban Ruang Kendali tidak valid.';
    end if;
    v_pilih := (new.pilihan ->> i)::int;
    v_pilihan_adegan := (v_adegan -> i) -> 'pilihan';
    if jsonb_typeof(v_pilihan_adegan) <> 'array'
       or v_pilih < 0 or v_pilih >= jsonb_array_length(v_pilihan_adegan) then
      raise exception 'Pilihan keputusan Ruang Kendali tidak valid.';
    end if;
    v_tepat := coalesce(((v_pilihan_adegan -> v_pilih) ->> 'tepat')::boolean, false);
    v_poin_pilihan := case when v_tepat then 20 else 0 end;
    v_nilai := public.kendali_nilai_ketik(new.jawaban ->> i, v_adegan -> i);
    v_poin_ketik := (v_nilai ->> 'poin')::int;
    v_total_poin := v_total_poin + v_poin_pilihan + v_poin_ketik;
    v_skor_aspek := round(((v_poin_pilihan + v_poin_ketik)::numeric / 25) * 100)::int;
    v_label := coalesce(nullif(btrim((v_adegan -> i) ->> 'aspek'), ''),
                        (v_adegan -> i) ->> 'judul');
    v_aspek := v_aspek || jsonb_build_object(
      'label', v_label,
      'skor', v_skor_aspek,
      'verdict', case when v_skor_aspek >= 85 then 'Sangat kuat'
                      when v_skor_aspek >= 65 then 'Kuat'
                      when v_skor_aspek >= 45 then 'Cukup'
                      else 'Perlu diperkuat' end);
    v_umpan := v_umpan || to_jsonb(v_nilai ->> 'umpan');
  end loop;

  -- Skor/aspek/umpan/attempts dari klien tidak dipercaya.
  new.skor := round(v_total_poin::numeric * 100 / (v_total * 25))::int;
  new.aspek := v_aspek;
  new.umpan := v_umpan;
  if tg_op = 'INSERT' then
    new.attempts := 1;
  else
    new.attempts := coalesce(old.attempts, 0) + 1;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$function$;

drop trigger if exists trg_guard_kendali_hasil on public.kendali_hasil;
create trigger trg_guard_kendali_hasil
  before insert or update on public.kendali_hasil
  for each row execute function public.guard_kendali_hasil();

-- ---------------------------------------------------------------------
-- (6) Proyek Akhir 1 aktif + syarat sertifikat kelulusan.
-- ---------------------------------------------------------------------
create or replace function public.graduation_final_project_done(p_user uuid)
returns boolean
language sql
stable security definer
set search_path to 'public'
as $function$
  select exists (
    select 1 from public.final_projects fp
    where fp.owner_id = p_user
      and (
        fp.status in ('approved', 'published')
        or (
          fp.status in ('submitted', 'under_review')
          and exists (
            select 1 from public.final_project_reviews r
            where r.project_id = fp.id and r.score is not null
          )
        )
      )
  );
$function$;

create or replace function public.guard_final_project_insert()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if auth.uid() is null then
    return new; -- seed/service role
  end if;
  if not public.is_muda_student(new.owner_id) then
    raise exception 'Proyek Akhir hanya untuk siswa SMA/SMK (Sineas Muda).';
  end if;
  if not public.graduation_final_project_unlocked(new.owner_id) then
    raise exception 'Proyek Akhir kelulusan masih terkunci. Selesaikan dulu 10 kursus Sineas Muda sampai sertifikatnya terbit.';
  end if;
  if exists (
    select 1 from public.final_projects fp
    where fp.owner_id = new.owner_id
      and fp.status in ('draft', 'in_progress', 'submitted',
                        'under_review', 'revision', 'approved', 'published')
  ) then
    raise exception 'Kamu sudah punya satu Proyek Akhir aktif. Selesaikan proyek itu dulu; proyek baru hanya bisa dibuat bila proyek sebelumnya ditolak.';
  end if;
  if new.mentor_id is not null and not exists (
    select 1 from public.profiles
    where id = new.mentor_id and role = 'mentor'
  ) then
    raise exception 'Mentor pendamping harus berperan mentor.';
  end if;
  if coalesce(new.status, 'draft') <> 'draft'
     and not (public.is_admin() or public.is_founder()) then
    raise exception 'Proyek Akhir baru selalu berstatus draf.';
  end if;
  return new;
end;
$function$;

create unique index if not exists final_projects_one_active_per_owner
  on public.final_projects (owner_id)
  where status in ('draft', 'in_progress', 'submitted',
                   'under_review', 'revision', 'approved', 'published');

-- ensure_graduation_request: wajib Proyek Akhir selesai/dinilai.
do $patch$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  select pg_get_functiondef(p.oid) into v_def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'ensure_graduation_request';
  if v_def is null then raise exception 'ensure_graduation_request tidak ditemukan'; end if;
  if position('graduation_final_project_done' in v_def) = 0 then
    v_old := '  v_snapshot := public.graduation_transcript_snapshot(p_user_id);';
    v_new := '  if not public.graduation_final_project_done(p_user_id) then' || chr(10) ||
             '    return null; -- Proyek Akhir belum selesai/dinilai' || chr(10) ||
             '  end if;' || chr(10) || chr(10) || v_old;
    if position(v_old in v_def) = 0 then
      raise exception 'ensure_graduation_request: jangkar snapshot tidak ditemukan';
    end if;
    v_def := replace(v_def, v_old, v_new);
    -- Penolakan lama tidak mengunci selamanya bila Proyek Akhir
    -- diselesaikan/dinilai sesudah penolakan.
    v_old := '     and coalesce(v_latest.transcript_snapshot -> ''rows'', ''[]''::jsonb)';
    if position(v_old in v_def) > 0 then
      v_new := '     and not exists (' || chr(10) ||
               '       select 1 from public.final_projects fp' || chr(10) ||
               '       where fp.owner_id = p_user_id' || chr(10) ||
               '         and fp.updated_at > coalesce(v_latest.reviewed_at, v_latest.requested_at)' || chr(10) ||
               '         and public.graduation_final_project_done(p_user_id)' || chr(10) ||
               '     )' || chr(10) || v_old;
      v_def := replace(v_def, v_old, v_new);
    end if;
    execute v_def;
  end if;
end
$patch$;

-- founder_review_graduation: approve wajib Proyek Akhir selesai/dinilai.
do $patch$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  select pg_get_functiondef(p.oid) into v_def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'founder_review_graduation';
  if v_def is null then raise exception 'founder_review_graduation tidak ditemukan'; end if;
  if position('graduation_final_project_done' in v_def) = 0 then
    v_old := '  select serial into v_existing_serial';
    v_new := '  if not public.graduation_final_project_done(v_request.user_id) then' || chr(10) ||
             '    raise exception ''Proyek Akhir kelulusan belum selesai/dinilai; sertifikat kelulusan belum bisa diterbitkan.'';' || chr(10) ||
             '  end if;' || chr(10) || v_old;
    if position(v_old in v_def) = 0 then
      raise exception 'founder_review_graduation: jangkar serial tidak ditemukan';
    end if;
    execute replace(v_def, v_old, v_new);
  end if;
end
$patch$;

-- get_my_graduation_status: tampilkan status Proyek Akhir ke siswa.
do $patch$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  select pg_get_functiondef(p.oid) into v_def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'get_my_graduation_status';
  if v_def is null then raise exception 'get_my_graduation_status tidak ditemukan'; end if;
  if position('final_project_done' in v_def) = 0 then
    v_old := '''estimate_days'', ''3''';
    v_new := '''final_project_done'', public.graduation_final_project_done(v_uid),' || chr(10) ||
             '    ''final_project_status'', (' || chr(10) ||
             '      select fp.status from public.final_projects fp' || chr(10) ||
             '      where fp.owner_id = v_uid order by fp.created_at desc limit 1),' || chr(10) ||
             '    ' || v_old;
    if position(v_old in v_def) = 0 then
      raise exception 'get_my_graduation_status: jangkar estimate_days tidak ditemukan';
    end if;
    execute replace(v_def, v_old, v_new);
  end if;
end
$patch$;

-- Proyek Akhir disetujui/dinilai -> pengajuan kelulusan otomatis.
create or replace function public.trg_ensure_graduation_from_final_project()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_owner uuid;
begin
  if tg_table_name = 'final_projects' then
    v_owner := new.owner_id;
  else
    select fp.owner_id into v_owner
    from public.final_projects fp where fp.id = new.project_id;
  end if;
  if v_owner is not null then
    begin
      perform public.ensure_graduation_request(v_owner);
    exception when others then
      null;
    end;
  end if;
  return new;
end;
$function$;

drop trigger if exists trg_graduation_request_on_final_project on public.final_projects;
create trigger trg_graduation_request_on_final_project
  after insert or update of status on public.final_projects
  for each row execute function public.trg_ensure_graduation_from_final_project();

drop trigger if exists trg_graduation_request_on_final_review on public.final_project_reviews;
create trigger trg_graduation_request_on_final_review
  after insert or update on public.final_project_reviews
  for each row execute function public.trg_ensure_graduation_from_final_project();

-- ---------------------------------------------------------------------
-- (7) Antar-kursus berurutan untuk pendaftaran baru siswa Muda.
-- Urutan RPS yang sama dengan brand.ts RPS_COURSE_ORDER.
-- ---------------------------------------------------------------------
create or replace function public.muda_course_order(p_course uuid)
returns int
language sql
immutable
as $function$
  select case p_course
    when '10000000-0000-4000-8000-000000000001'::uuid then 1
    when '10000000-0000-4000-8000-000000000002'::uuid then 2
    when '10000000-0000-4000-8000-000000000003'::uuid then 3
    when '10000000-0000-4000-8000-000000000004'::uuid then 4
    when '10000000-0000-4000-8000-000000000005'::uuid then 5
    when '10000000-0000-4000-8000-000000000006'::uuid then 6
    when '10000000-0000-4000-8000-000000000007'::uuid then 7
    when '10000000-0000-4000-8000-000000000008'::uuid then 8
    when '10000000-0000-4000-8000-000000000009'::uuid then 9
    when '10000000-0000-4000-8000-00000000000a'::uuid then 10
    else null
  end;
$function$;

create or replace function public.muda_previous_course(p_course uuid)
returns uuid
language sql
immutable
as $function$
  select case public.muda_course_order(p_course)
    when 2 then '10000000-0000-4000-8000-000000000001'::uuid
    when 3 then '10000000-0000-4000-8000-000000000002'::uuid
    when 4 then '10000000-0000-4000-8000-000000000003'::uuid
    when 5 then '10000000-0000-4000-8000-000000000004'::uuid
    when 6 then '10000000-0000-4000-8000-000000000005'::uuid
    when 7 then '10000000-0000-4000-8000-000000000006'::uuid
    when 8 then '10000000-0000-4000-8000-000000000007'::uuid
    when 9 then '10000000-0000-4000-8000-000000000008'::uuid
    when 10 then '10000000-0000-4000-8000-000000000009'::uuid
    else null
  end;
$function$;

create or replace function public.muda_course_sequential_unlocked(
  p_user uuid, p_course uuid)
returns boolean
language sql
stable security definer
set search_path to 'public'
as $function$
  select public.muda_course_order(p_course) is null
      or public.muda_course_order(p_course) <= 1
      or exists (select 1 from public.enrollments e
                 where e.user_id = p_user and e.course_id = p_course)
      or exists (select 1 from public.certificates cert
                 where cert.user_id = p_user
                   and cert.course_id = public.muda_previous_course(p_course)
                   and cert.type = 'course' and cert.status = 'valid');
$function$;

create or replace function public.guard_enrollment_sequential()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_order int;
  v_prev uuid;
  v_prev_title text;
  v_role text;
begin
  if auth.uid() is null then
    return new; -- seed/service role
  end if;
  -- Admin mendaftarkan manual = koreksi operasional, tidak dikunci.
  if public.is_admin() or public.is_founder() then
    return new;
  end if;
  select role into v_role from public.profiles where id = new.user_id;
  if coalesce(v_role, '') <> 'siswa' then
    return new;
  end if;
  v_order := public.muda_course_order(new.course_id);
  if v_order is null or v_order <= 1 then
    return new;
  end if;
  -- Pendaftaran lama (grandfather) / upsert idempotent: tetap bisa lanjut.
  if exists (select 1 from public.enrollments e
             where e.user_id = new.user_id and e.course_id = new.course_id) then
    return new;
  end if;
  v_prev := public.muda_previous_course(new.course_id);
  if exists (select 1 from public.certificates cert
             where cert.user_id = new.user_id and cert.course_id = v_prev
               and cert.type = 'course' and cert.status = 'valid') then
    return new;
  end if;
  select title into v_prev_title from public.courses where id = v_prev;
  raise exception
    'Kursus ini terkunci berurutan. Selesaikan dulu Kursus %: % sampai sertifikatnya terbit, lalu daftar kursus ini.',
    v_order - 1, coalesce(v_prev_title, 'sebelumnya');
end;
$function$;

drop trigger if exists trg_guard_enrollment_sequential on public.enrollments;
create trigger trg_guard_enrollment_sequential
  before insert on public.enrollments
  for each row execute function public.guard_enrollment_sequential();

commit;
