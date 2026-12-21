-- 212: Perbaikan audit Sineas Cilik 22 Des 2026.
-- (8) Gradebook 0/12: lesson_progress disinkronkan dari ketuntasan
--     semua langkah Cilik (trigger + backfill).
-- (9) Progres dari semua langkah (frontend memakai definisi yang sama
--     dengan cilik_lesson_complete di sini).
-- (10) record_cilik_quiz_score tidak lagi menerima skor bebas dari
--      klien; hanya submit_cilik_quiz (dinilai server) yang mencatat.
--      get_cilik_quiz cek kunci pertemuan + urutan posttest.
-- (11) Bukti tugas: file wajib objek storage milik siswa untuk tugas
--      itu, mime/ekstensi sesuai evidence_kind; URL palsu ditolak;
--      file asli tanpa ekstensi diterima bila mime cocok.
-- (12) Urutan server penuh: penugasan sesudah pretest+kenali+bahan
--      ajar, forum sesudah penugasan, posttest sesudah penugasan+forum.
-- (13) Gerbang akhir (kuesioner/sertifikat/badge Film Pertamaku)
--      mensyaratkan semua langkah 12 pertemuan, bukan tugas saja.

begin;

-- ---------------------------------------------------------------------
-- (13) Kursus Cilik tuntas = semua pertemuan tuntas semua langkah,
-- atau sertifikat valid sudah terbit.
-- ---------------------------------------------------------------------
create or replace function public.cilik_course_completed(p_user uuid, p_course uuid)
returns boolean
language sql
stable security definer
set search_path to 'public'
as $function$
  select exists (
    select 1 from public.certificates cert
    where cert.user_id = p_user and cert.course_id = p_course
      and cert.type = 'course' and cert.status = 'valid'
  ) or (
    exists (
      select 1 from public.lessons l
      join public.modules m on m.id = l.module_id
      where m.course_id = p_course
    )
    and not exists (
      select 1 from public.lessons l
      join public.modules m on m.id = l.module_id
      where m.course_id = p_course
        and not public.cilik_lesson_complete(p_user, l.id)
    )
  );
$function$;

-- ---------------------------------------------------------------------
-- (8) Sinkronisasi lesson_progress dari langkah Cilik.
-- ---------------------------------------------------------------------
create or replace function public.cilik_sync_lesson_progress(
  p_user uuid, p_lesson uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_course uuid;
  v_complete boolean;
  v_started boolean;
begin
  if p_user is null or p_lesson is null then return; end if;
  select m.course_id into v_course
  from public.lessons l join public.modules m on m.id = l.module_id
  where l.id = p_lesson;
  if v_course is null or not public.course_is_smp_pure(v_course) then
    return;
  end if;
  if not public.is_smp_student(p_user) then
    return;
  end if;
  v_complete := public.cilik_lesson_complete(p_user, p_lesson);
  v_started := v_complete
    or exists (select 1 from public.lesson_step_progress sp
               where sp.user_id = p_user and sp.lesson_id = p_lesson)
    or exists (select 1 from public.cilik_quiz_scores q
               where q.user_id = p_user and q.lesson_id = p_lesson)
    or exists (select 1 from public.submissions s
               join public.assignments a on a.id = s.assignment_id
               where a.lesson_id = p_lesson and s.user_id = p_user
                 and coalesce(s.is_draft, false) = false)
    or exists (select 1 from public.discussions d
               where d.lesson_id = p_lesson and d.user_id = p_user);
  if not v_started then
    return;
  end if;
  perform set_config('sineverse.cilik_sync', '1', true);
  insert into public.lesson_progress
    (user_id, lesson_id, status, started_at, completed_at)
  values (
    p_user, p_lesson,
    case when v_complete then 'completed' else 'in_progress' end,
    now(),
    case when v_complete then now() else null end
  )
  on conflict (user_id, lesson_id) do update set
    status = excluded.status,
    started_at = coalesce(public.lesson_progress.started_at, excluded.started_at),
    completed_at = case
      when excluded.status = 'completed'
        then coalesce(public.lesson_progress.completed_at, now())
      else null end;
  perform set_config('sineverse.cilik_sync', '', true);
end;
$function$;

create or replace function public.trg_cilik_sync_lesson_progress()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_user uuid;
  v_lesson uuid;
begin
  if tg_table_name = 'submissions' then
    if tg_op = 'DELETE' then
      v_user := old.user_id;
      select a.lesson_id into v_lesson from public.assignments a
      where a.id = old.assignment_id;
    else
      v_user := new.user_id;
      select a.lesson_id into v_lesson from public.assignments a
      where a.id = new.assignment_id;
    end if;
  elsif tg_op = 'DELETE' then
    v_user := old.user_id;
    v_lesson := old.lesson_id;
  else
    v_user := new.user_id;
    v_lesson := new.lesson_id;
  end if;
  begin
    perform public.cilik_sync_lesson_progress(v_user, v_lesson);
  exception when others then
    -- Sinkronisasi progres tidak boleh menggagalkan aksi belajar siswa;
    -- backfill/RPC berikutnya menyelaraskan lagi.
    null;
  end;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$function$;

drop trigger if exists trg_cilik_sync_steps on public.lesson_step_progress;
create trigger trg_cilik_sync_steps
  after insert or update or delete on public.lesson_step_progress
  for each row execute function public.trg_cilik_sync_lesson_progress();

drop trigger if exists trg_cilik_sync_quiz on public.cilik_quiz_scores;
create trigger trg_cilik_sync_quiz
  after insert or update or delete on public.cilik_quiz_scores
  for each row execute function public.trg_cilik_sync_lesson_progress();

drop trigger if exists trg_cilik_sync_submissions on public.submissions;
create trigger trg_cilik_sync_submissions
  after insert or update or delete on public.submissions
  for each row execute function public.trg_cilik_sync_lesson_progress();

drop trigger if exists trg_cilik_sync_discussions on public.discussions;
create trigger trg_cilik_sync_discussions
  after insert or update or delete on public.discussions
  for each row execute function public.trg_cilik_sync_lesson_progress();

-- Guard lesson_progress SMP: jalur sinkronisasi server dilewati dari
-- cek kunci (statusnya diturunkan dari langkah yang sudah tersimpan).
do $patch$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  select pg_get_functiondef(p.oid) into v_def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'guard_smp_lesson_progress';
  if v_def is null then raise exception 'guard_smp_lesson_progress tidak ditemukan'; end if;
  if position('sineverse.cilik_sync' in v_def) = 0 then
    v_old := '  if auth.uid() is null then';
    v_new := '  if coalesce(current_setting(''sineverse.cilik_sync'', true), '''') = ''1'' then' || chr(10) ||
             '    return new;' || chr(10) ||
             '  end if;' || chr(10) || v_old;
    if position(v_old in v_def) = 0 then
      raise exception 'guard_smp_lesson_progress: jangkar tidak ditemukan';
    end if;
    execute replace(v_def, v_old, v_new);
  end if;
end
$patch$;

-- Backfill dari data langkah yang sudah ada.
do $backfill$
declare
  r record;
begin
  for r in
    select distinct e.user_id, l.id as lesson_id
    from public.enrollments e
    join public.courses c on c.id = e.course_id
    join public.modules m on m.course_id = c.id
    join public.lessons l on l.module_id = m.id
    where public.course_is_smp_pure(c.id)
  loop
    perform public.cilik_sync_lesson_progress(r.user_id, r.lesson_id);
  end loop;
end
$backfill$;

-- ---------------------------------------------------------------------
-- (10)+(12) Kuis Cilik dinilai server, kunci pertemuan dicek.
-- ---------------------------------------------------------------------
create or replace function public.get_cilik_quiz(p_lesson_id uuid, p_kind text)
returns table(id uuid, question text, options jsonb, order_index integer)
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare
  v_kind text := case lower(coalesce(p_kind, ''))
    when 'pretest' then 'pretest'
    when 'awal' then 'pretest'
    when 'posttest' then 'posttest'
    when 'akhir' then 'posttest'
    else null
  end;
  v_quiz_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Harus masuk dulu.';
  end if;
  if v_kind is null then
    raise exception 'Jenis tes tidak valid.';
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
  if not (public.can_read_lesson(p_lesson_id)
          or public.is_admin() or public.is_founder()) then
    raise exception 'Pertemuan ini tidak bisa kamu buka.';
  end if;
  -- Siswa hanya membaca soal pertemuan yang sudah terbuka; posttest
  -- hanya sesudah penugasan + forum (soal masa depan terkunci).
  if public.is_smp_student(auth.uid()) then
    if not public.smp_lesson_unlocked(auth.uid(), p_lesson_id) then
      raise exception 'Pertemuan ini terkunci. Selesaikan semua langkah pertemuan sebelumnya, Posttest paling akhir.';
    end if;
    if v_kind = 'posttest' and not (
      public.cilik_step_done(auth.uid(), p_lesson_id, 'penugasan')
      and public.cilik_step_done(auth.uid(), p_lesson_id, 'forum')) then
      raise exception 'Posttest paling akhir. Selesaikan Penugasan Terstruktur dan Forum dulu.';
    end if;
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

  return query
    select qq.id, qq.question, qq.options, qq.order_index
    from public.quiz_questions qq
    where qq.quiz_id = v_quiz_id
    order by qq.order_index, qq.created_at;
end;
$function$;

-- record_cilik_quiz_score: jalur internal submit_cilik_quiz saja.
-- Skor bebas dari klien ditolak (audit 22 Des 2026).
do $patch$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  select pg_get_functiondef(p.oid) into v_def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'record_cilik_quiz_score';
  if v_def is null then raise exception 'record_cilik_quiz_score tidak ditemukan'; end if;
  if position('sineverse.cilik_submit' in v_def) = 0 then
    v_old := '  if v_uid is null then raise exception ''Harus masuk dulu.''; end if;';
    v_new := v_old || chr(10) ||
      '  if coalesce(current_setting(''sineverse.cilik_submit'', true), '''') <> ''1'' then' || chr(10) ||
      '    raise exception ''Skor tes hanya dicatat dari penilaian server. Kerjakan tesnya, lalu tekan Selesai.'';' || chr(10) ||
      '  end if;';
    if position(v_old in v_def) = 0 then
      raise exception 'record_cilik_quiz_score: jangkar tidak ditemukan';
    end if;
    execute replace(v_def, v_old, v_new);
  end if;
end
$patch$;

-- submit_cilik_quiz: cek kunci + urutan, lalu tandai jalur internal.
do $patch$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  select pg_get_functiondef(p.oid) into v_def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'submit_cilik_quiz';
  if v_def is null then raise exception 'submit_cilik_quiz tidak ditemukan'; end if;
  if position('sineverse.cilik_submit' in v_def) = 0 then
    v_old := '  v_score_kind := case v_kind when ''pretest'' then ''awal'' else ''akhir'' end;';
    v_new := v_old || chr(10) || chr(10) ||
      '  if not public.smp_lesson_unlocked(auth.uid(), p_lesson_id) then' || chr(10) ||
      '    raise exception ''Pertemuan ini terkunci. Selesaikan semua langkah pertemuan sebelumnya, Posttest paling akhir.'';' || chr(10) ||
      '  end if;' || chr(10) ||
      '  if v_kind = ''posttest'' and not (' || chr(10) ||
      '    public.cilik_step_done(auth.uid(), p_lesson_id, ''penugasan'')' || chr(10) ||
      '    and public.cilik_step_done(auth.uid(), p_lesson_id, ''forum'')) then' || chr(10) ||
      '    raise exception ''Posttest paling akhir. Selesaikan Penugasan Terstruktur dan Forum dulu.'';' || chr(10) ||
      '  end if;';
    if position(v_old in v_def) = 0 then
      raise exception 'submit_cilik_quiz: jangkar score_kind tidak ditemukan';
    end if;
    v_def := replace(v_def, v_old, v_new);
    v_old := '  select * into v_record';
    v_new := '  perform set_config(''sineverse.cilik_submit'', ''1'', true);' || chr(10) || v_old;
    if position(v_old in v_def) = 0 then
      raise exception 'submit_cilik_quiz: jangkar record tidak ditemukan';
    end if;
    v_def := replace(v_def, v_old, v_new);
    execute v_def;
  end if;
end
$patch$;

-- ---------------------------------------------------------------------
-- (11)+(12) Bukti tugas Cilik + urutan penugasan.
-- ---------------------------------------------------------------------
-- Path objek storage dari URL publik/tanda tangan bucket submission-files.
create or replace function public.submission_storage_path(p_url text)
returns text
language sql
immutable
as $function$
  select case
    when p_url is null then null
    when p_url like '%/storage/v1/object/public/submission-files/%'
      then split_part(split_part(p_url, '/storage/v1/object/public/submission-files/', 2), '?', 1)
    when p_url like '%/storage/v1/object/sign/submission-files/%'
      then split_part(split_part(p_url, '/storage/v1/object/sign/submission-files/', 2), '?', 1)
    else null
  end;
$function$;

create or replace function public.guard_smp_submission()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_lesson uuid;
  v_course uuid;
  v_kind text;
  v_url text := btrim(coalesce(new.file_url, ''));
  v_path text;
  v_mime text;
  v_is_image boolean;
  v_is_video boolean;
  v_link text;
begin
  if auth.uid() is null or coalesce(new.is_draft, false) then
    return new;
  end if;
  select a.lesson_id, m.course_id, coalesce(a.evidence_kind, 'teks')
    into v_lesson, v_course, v_kind
  from public.assignments a
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  where a.id = new.assignment_id;
  if not found or not public.course_is_smp_pure(v_course) then
    return new;
  end if;
  if not public.is_smp_student(new.user_id) then
    return new;
  end if;
  if not public.has_parent_consent(new.user_id, 'akun') then
    raise exception 'Akun Sineas Cilik aktif setelah izin orang tua/wali disetujui.';
  end if;
  if not public.smp_lesson_unlocked(new.user_id, v_lesson) then
    raise exception 'Pertemuan ini terkunci. Selesaikan semua langkah pertemuan sebelumnya, Posttest paling akhir.';
  end if;
  -- Urutan penuh: Pretest -> Kenali + bahan ajar -> Penugasan.
  if not public.cilik_step_done(new.user_id, v_lesson, 'pretest') then
    raise exception 'Selesaikan Pretest dulu, baru Penugasan Terstruktur.';
  end if;
  if not (public.cilik_step_done(new.user_id, v_lesson, 'kenali')
      and public.cilik_step_done(new.user_id, v_lesson, 'presentasi')
      and public.cilik_step_done(new.user_id, v_lesson, 'modul')
      and public.cilik_step_done(new.user_id, v_lesson, 'video')) then
    raise exception 'Selesaikan Kenali dan bahan ajar dulu, baru Penugasan Terstruktur.';
  end if;

  -- File yang dilampirkan wajib objek storage sungguhan milik siswa
  -- untuk kursus+tugas ini (path: <course>/<assignment>/<user>/...).
  -- URL palsu / file orang lain ditolak. Mime dari metadata storage
  -- menentukan jenis file, jadi file asli tanpa ekstensi diterima
  -- bila mime-nya cocok; ekstensi hanya cadangan bila mime kosong.
  if v_url <> '' then
    v_path := public.submission_storage_path(v_url);
    if v_path is null or v_path = '' then
      raise exception 'File bukti harus diunggah dari halaman tugas ini. Tautan file dari luar tidak diterima untuk tugas ini.';
    end if;
    select o.metadata ->> 'mimetype' into v_mime
    from storage.objects o
    where o.bucket_id = 'submission-files' and o.name = v_path;
    if not found then
      raise exception 'File bukti tidak ditemukan di penyimpanan. Unggah lagi filenya dari halaman tugas ini.';
    end if;
    if split_part(v_path, '/', 1) <> v_course::text
       or split_part(v_path, '/', 2) <> new.assignment_id::text
       or split_part(v_path, '/', 3) <> new.user_id::text then
      raise exception 'File bukti ini bukan unggahanmu untuk tugas ini. Unggah file karyamu sendiri.';
    end if;
    v_is_image := coalesce(v_mime, '') like 'image/%'
      or (coalesce(v_mime, '') in ('', 'application/octet-stream')
          and v_path ~* '\.(jpe?g|png|webp|heic|heif|gif)$');
    v_is_video := coalesce(v_mime, '') like 'video/%'
      or (coalesce(v_mime, '') in ('', 'application/octet-stream')
          and v_path ~* '\.(mp4|mov|webm|m4v|3gp)$');
  end if;

  if v_kind = 'foto' and not coalesce(v_is_image, false) then
    raise exception 'Tugas ini meminta foto. Lampirkan file fotonya, teks saja belum cukup.';
  end if;
  if v_kind = 'video' and not coalesce(v_is_video, false) then
    raise exception 'Tugas ini meminta video. Lampirkan file videonya, teks saja belum cukup.';
  end if;
  if v_kind = 'foto_atau_video'
     and not (coalesce(v_is_image, false) or coalesce(v_is_video, false)) then
    raise exception 'Tugas ini meminta foto atau klip video. Lampirkan filenya, teks saja belum cukup.';
  end if;
  if v_kind = 'file_atau_tautan' and v_url = '' then
    -- Tanpa file unggahan, tautan film di catatan proses wajib valid:
    -- https, host berdomain nyata (bukan contoh/localhost).
    v_link := (regexp_match(coalesce(new.content, ''),
                 'https://[A-Za-z0-9.-]+\.[A-Za-z]{2,}([^[:space:]]*)'))[0];
    if v_link is null
       or v_link ~* '^https://([^/]+\.)?(example\.(invalid|com|org|net)|localhost)(/|$|:)' then
      raise exception 'Lampirkan file filmmu atau tulis tautan filmnya yang valid (diawali https://). Teks saja belum cukup.';
    end if;
  end if;
  return new;
end;
$function$;

-- Baris submission_files juga wajib menunjuk objek storage milik siswa.
create or replace function public.guard_submission_file_object()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_user uuid;
  v_assignment uuid;
  v_course uuid;
  v_smp boolean;
begin
  if auth.uid() is null then
    return new;
  end if;
  select s.user_id, s.assignment_id, m.course_id
    into v_user, v_assignment, v_course
  from public.submissions s
  join public.assignments a on a.id = s.assignment_id
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  where s.id = new.submission_id;
  if not found then
    return new;
  end if;
  v_smp := public.course_is_smp_pure(v_course);
  if not v_smp then
    return new;
  end if;
  if split_part(new.file_path, '/', 1) <> v_course::text
     or split_part(new.file_path, '/', 2) <> v_assignment::text
     or split_part(new.file_path, '/', 3) <> v_user::text then
    raise exception 'File bukti ini bukan unggahanmu untuk tugas ini.';
  end if;
  if not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'submission-files' and o.name = new.file_path
  ) then
    raise exception 'File bukti tidak ditemukan di penyimpanan. Unggah lagi filenya.';
  end if;
  return new;
end;
$function$;

drop trigger if exists trg_guard_submission_file_object on public.submission_files;
create trigger trg_guard_submission_file_object
  before insert on public.submission_files
  for each row execute function public.guard_submission_file_object();

-- ---------------------------------------------------------------------
-- (13) Sertifikat Cilik + badge Film Pertamaku: semua langkah 12/12.
-- ---------------------------------------------------------------------
do $patch$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  select pg_get_functiondef(p.oid) into v_def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'issue_smp_completion_certificate';
  if v_def is null then raise exception 'issue_smp_completion_certificate tidak ditemukan'; end if;
  if position('cilik_lesson_complete' in v_def) = 0 then
    v_old := '  -- Semua tugas: submission non-draft.';
    v_new := '  -- Semua pertemuan tuntas semua langkah (audit 22 Des 2026).' || chr(10) ||
      '  if not public.cilik_course_completed(p_user_id, p_course_id) then' || chr(10) ||
      '    raise exception ''siswa belum menyelesaikan semua langkah di semua pertemuan (% dari % pertemuan tuntas)'',' || chr(10) ||
      '      (select count(*) from public.lessons l' || chr(10) ||
      '       join public.modules m on m.id = l.module_id' || chr(10) ||
      '       where m.course_id = p_course_id' || chr(10) ||
      '         and public.cilik_lesson_complete(p_user_id, l.id)),' || chr(10) ||
      '      (select count(*) from public.lessons l' || chr(10) ||
      '       join public.modules m on m.id = l.module_id' || chr(10) ||
      '       where m.course_id = p_course_id);' || chr(10) ||
      '  end if;' || chr(10) || chr(10) || v_old;
    if position(v_old in v_def) = 0 then
      raise exception 'issue_smp_completion_certificate: jangkar tidak ditemukan';
    end if;
    execute replace(v_def, v_old, v_new);
  end if;
end
$patch$;

do $patch$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  select pg_get_functiondef(p.oid) into v_def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'sync_smp_badge_awards';
  if v_def is null then raise exception 'sync_smp_badge_awards tidak ditemukan'; end if;
  if position('cilik_course_completed' in v_def) = 0 then
    v_old := '    where bkey is not null and total > 0 and done >= total';
    v_new := v_old || chr(10) ||
      '      and (bkey <> ''film-pertamaku-selesai''' || chr(10) ||
      '           or public.cilik_course_completed(v_student, p_course_id))';
    if position(v_old in v_def) = 0 then
      raise exception 'sync_smp_badge_awards: jangkar tidak ditemukan';
    end if;
    execute replace(v_def, v_old, v_new);
  end if;
end
$patch$;

commit;
