-- 124 (14 Des 2026) — SLA sertifikat per kursus Sineas Muda: paling lama
-- 1 hari sejak siswa siap. Siap = terdaftar, belum punya sertifikat kursus
-- valid, dan nilai akhir gradebook >= ambang lulus (aturan yang sama
-- dengan issue_course_certificate). Saat siap: antrean tercatat, mentor
-- kursus dinotifikasi, siswa melihat status menunggu mentor. Lewat 24 jam
-- belum terbit: admin dinotifikasi dan antrean ambil alih muncul di
-- halaman sertifikat admin. Penerbitan tetap oleh manusia (mentor/admin),
-- tidak pernah otomatis. Sertifikat kelulusan tetap Founder (migrasi 123).

create table if not exists public.course_certificate_queue (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','issued','cancelled')),
  final_grade numeric(5,2),
  ready_at timestamptz not null default now(),
  deadline_at timestamptz not null default (now() + interval '24 hours'),
  escalated_at timestamptz,
  certificate_id uuid references public.certificates(id) on delete set null,
  issued_by uuid references public.profiles(id) on delete set null,
  issued_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists course_cert_queue_one_pending
  on public.course_certificate_queue(user_id, course_id) where status = 'pending';
create index if not exists course_cert_queue_status_idx
  on public.course_certificate_queue(status, deadline_at);

alter table public.course_certificate_queue enable row level security;

drop policy if exists "course_cert_queue_select" on public.course_certificate_queue;
create policy "course_cert_queue_select"
  on public.course_certificate_queue for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_admin()
    or public.is_course_teacher(course_id)
  );
-- Tanpa policy insert/update/delete: semua tulis lewat fungsi security definer.

-- Deteksi siap + buat antrean. Idempotent.
create or replace function public.ensure_course_certificate_queue(p_user_id uuid, p_course_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_course record;
  v_grade numeric;
  v_passing numeric := 70;
  v_queue_id uuid;
  v_student_name text;
begin
  if p_user_id is null or p_course_id is null then return null; end if;

  select c.title, c.jenjang, c.mentor_id into v_course
  from public.courses c where c.id = p_course_id;
  if not found then return null; end if;
  -- Hanya kursus Sineas Muda (SMA/SMK). Sineas Cilik jalur penyelesaian.
  if not (v_course.jenjang && array['sma','smk']::text[]) then return null; end if;

  if not exists (
    select 1 from public.enrollments
    where course_id = p_course_id and user_id = p_user_id
  ) then return null; end if;

  if exists (
    select 1 from public.certificates
    where user_id = p_user_id and course_id = p_course_id
      and type = 'course' and status = 'valid'
  ) then
    update public.course_certificate_queue
    set status = 'issued', updated_at = now()
    where user_id = p_user_id and course_id = p_course_id and status = 'pending';
    return null;
  end if;

  select coalesce(r.passing_grade, 70) into v_passing
  from public.rps r where r.code = 'SVS-SEM1' limit 1;
  v_passing := coalesce(v_passing, 70);

  v_grade := public.course_final_grade(p_course_id, p_user_id);
  if v_grade is null or v_grade < v_passing then
    -- Belum/tidak lagi siap (mis. nilai berubah): batalkan antrean pending.
    update public.course_certificate_queue
    set status = 'cancelled', updated_at = now()
    where user_id = p_user_id and course_id = p_course_id and status = 'pending';
    return null;
  end if;

  select id into v_queue_id
  from public.course_certificate_queue
  where user_id = p_user_id and course_id = p_course_id and status = 'pending'
  limit 1;
  if found then
    update public.course_certificate_queue
    set final_grade = v_grade, updated_at = now()
    where id = v_queue_id;
    return v_queue_id;
  end if;

  insert into public.course_certificate_queue
    (user_id, course_id, status, final_grade, ready_at, deadline_at)
  values
    (p_user_id, p_course_id, 'pending', v_grade, now(), now() + interval '24 hours')
  on conflict do nothing
  returning id into v_queue_id;
  if v_queue_id is null then
    select id into v_queue_id
    from public.course_certificate_queue
    where user_id = p_user_id and course_id = p_course_id and status = 'pending'
    limit 1;
    return v_queue_id;
  end if;

  select name into v_student_name from public.profiles where id = p_user_id;
  begin
    -- Mentor kursus (utama + course_teachers) dinotifikasi.
    insert into public.notifications (user_id, kind, title, body, data)
    select distinct t.teacher_id, 'certificate_queue',
      'Sertifikat kursus siap diterbitkan',
      coalesce(v_student_name, 'Seorang siswa') || ' sudah lulus kursus "' || v_course.title ||
        '". Terbitkan sertifikatnya paling lama 1 hari.',
      jsonb_build_object('queue', 'course_certificate', 'item_id', v_queue_id,
        'course_id', p_course_id, 'link', '/admin/sertifikat/terbitkan')
    from (
      select v_course.mentor_id as teacher_id where v_course.mentor_id is not null
      union
      select ct.user_id from public.course_teachers ct where ct.course_id = p_course_id
    ) t
    join public.profiles p on p.id = t.teacher_id
    where p.role in ('mentor','admin') and t.teacher_id <> p_user_id;

    insert into public.notifications (user_id, kind, title, body, data)
    values (p_user_id, 'certificate_queue',
      'Sertifikat kursusmu sedang disiapkan',
      'Kamu sudah lulus kursus "' || v_course.title ||
        '". Sertifikatmu menunggu diterbitkan mentor, paling lama 1 hari.',
      jsonb_build_object('queue', 'course_certificate', 'item_id', v_queue_id,
        'course_id', p_course_id, 'link', '/sertifikat'));
  exception when others then
    null;
  end;
  return v_queue_id;
end;
$$;
revoke all on function public.ensure_course_certificate_queue(uuid, uuid) from public, anon, authenticated;

-- Pemicu deteksi siap dari perubahan nilai/aktivitas.
create or replace function public.trg_course_cert_queue_from_submission()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_course uuid;
begin
  begin
    select m.course_id into v_course
    from public.assignments a
    join public.lessons l on l.id = a.lesson_id
    join public.modules m on m.id = l.module_id
    where a.id = new.assignment_id;
    if v_course is not null then
      perform public.ensure_course_certificate_queue(new.user_id, v_course);
    end if;
  exception when others then null;
  end;
  return new;
end;
$$;
revoke all on function public.trg_course_cert_queue_from_submission() from public, anon, authenticated;

drop trigger if exists trg_course_cert_queue_submissions on public.submissions;
create trigger trg_course_cert_queue_submissions
  after insert or update of score on public.submissions
  for each row execute function public.trg_course_cert_queue_from_submission();

create or replace function public.trg_course_cert_queue_from_attempt()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_course uuid;
begin
  begin
    select m.course_id into v_course
    from public.quizzes q
    join public.lessons l on l.id = q.lesson_id
    join public.modules m on m.id = l.module_id
    where q.id = new.quiz_id;
    if v_course is not null then
      perform public.ensure_course_certificate_queue(new.user_id, v_course);
    end if;
  exception when others then null;
  end;
  return new;
end;
$$;
revoke all on function public.trg_course_cert_queue_from_attempt() from public, anon, authenticated;

drop trigger if exists trg_course_cert_queue_attempts on public.quiz_attempts;
create trigger trg_course_cert_queue_attempts
  after insert or update of score on public.quiz_attempts
  for each row execute function public.trg_course_cert_queue_from_attempt();

create or replace function public.trg_course_cert_queue_from_discussion()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_course uuid;
begin
  begin
    select m.course_id into v_course
    from public.lessons l
    join public.modules m on m.id = l.module_id
    where l.id = new.lesson_id;
    if v_course is not null then
      perform public.ensure_course_certificate_queue(new.user_id, v_course);
    end if;
  exception when others then null;
  end;
  return new;
end;
$$;
revoke all on function public.trg_course_cert_queue_from_discussion() from public, anon, authenticated;

drop trigger if exists trg_course_cert_queue_discussions on public.discussions;
create trigger trg_course_cert_queue_discussions
  after insert on public.discussions
  for each row execute function public.trg_course_cert_queue_from_discussion();

create or replace function public.trg_course_cert_queue_from_enrollment()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    perform public.ensure_course_certificate_queue(new.user_id, new.course_id);
  exception when others then null;
  end;
  return new;
end;
$$;
revoke all on function public.trg_course_cert_queue_from_enrollment() from public, anon, authenticated;

drop trigger if exists trg_course_cert_queue_enrollments on public.enrollments;
create trigger trg_course_cert_queue_enrollments
  after insert on public.enrollments
  for each row execute function public.trg_course_cert_queue_from_enrollment();

-- Sertifikat kursus terbit: tutup antrean + notifikasi siswa dari server
-- (satu sumber, menggantikan notifikasi client). Dicabut: deteksi siap lagi.
create or replace function public.trg_course_cert_queue_on_certificate()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_title text;
begin
  begin
    if new.type = 'course' and new.course_id is not null then
      if new.status = 'valid' then
        update public.course_certificate_queue
        set status = 'issued', certificate_id = new.id,
            issued_by = new.issued_by, issued_at = coalesce(new.issued_at, now()),
            updated_at = now()
        where user_id = new.user_id and course_id = new.course_id and status = 'pending';
        -- Notifikasi hanya untuk sertifikat kursus Sineas Muda yang baru
        -- terbit (insert). Sineas Cilik tetap notifikasi client.
        if tg_op = 'INSERT' and exists (
          select 1 from public.courses c
          where c.id = new.course_id and c.jenjang && array['sma','smk']::text[]
        ) then
          select title into v_title from public.courses where id = new.course_id;
          insert into public.notifications (user_id, kind, title, body, data)
          values (new.user_id, 'certificate',
            'Sertifikat kursus terbit: "' || coalesce(v_title, 'Kursus') || '"',
            'Sertifikat ' || new.serial || ' sudah terbit' ||
              case when new.score is not null then ' dengan nilai ' || new.score else '' end ||
              '. Lihat dan unduh di halaman Sertifikat.',
            jsonb_build_object('certificate_serial', new.serial,
              'certificate_type', 'course', 'course_id', new.course_id));
        end if;
      else
        perform public.ensure_course_certificate_queue(new.user_id, new.course_id);
      end if;
    end if;
  exception when others then null;
  end;
  return new;
end;
$$;
revoke all on function public.trg_course_cert_queue_on_certificate() from public, anon, authenticated;

drop trigger if exists trg_course_cert_queue_certificates on public.certificates;
create trigger trg_course_cert_queue_certificates
  after insert or update of status on public.certificates
  for each row execute function public.trg_course_cert_queue_on_certificate();

-- Eskalasi lewat 24 jam: notifikasi admin sekali per antrean.
create or replace function public.escalate_course_certificate_queue()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_count int := 0;
begin
  for r in
    select q.id, q.course_id, c.title as course_title,
           coalesce(sp.name, 'Seorang siswa') as student_name
    from public.course_certificate_queue q
    join public.courses c on c.id = q.course_id
    left join public.profiles sp on sp.id = q.user_id
    where q.status = 'pending'
      and q.deadline_at < now()
      and q.escalated_at is null
  loop
    update public.course_certificate_queue
    set escalated_at = now(), updated_at = now()
    where id = r.id;
    begin
      insert into public.notifications (user_id, kind, title, body, data)
      select p.id, 'certificate_queue',
        'Ambil alih: sertifikat kursus lewat 1 hari',
        'Sertifikat ' || r.student_name || ' untuk kursus "' || r.course_title ||
          '" belum diterbitkan mentor lewat 1 hari. Terbitkan dari antrean sertifikat admin.',
        jsonb_build_object('queue', 'course_certificate_admin', 'item_id', r.id,
          'course_id', r.course_id, 'link', '/admin/sertifikat?tab=terbitkan')
      from public.profiles p
      where p.role = 'admin';
    exception when others then null;
    end;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.escalate_course_certificate_queue() from public, anon, authenticated;

-- Sapuan berkala: deteksi siap yang terlewat pemicu + eskalasi.
create or replace function public.scan_course_certificate_queue()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare r record;
begin
  for r in
    select e.user_id, e.course_id
    from public.enrollments e
    join public.courses c on c.id = e.course_id
    where c.jenjang && array['sma','smk']::text[]
      and not exists (
        select 1 from public.certificates cert
        where cert.user_id = e.user_id and cert.course_id = e.course_id
          and cert.type = 'course' and cert.status = 'valid'
      )
  loop
    begin
      perform public.ensure_course_certificate_queue(r.user_id, r.course_id);
    exception when others then null;
    end;
  end loop;
  perform public.escalate_course_certificate_queue();
end;
$$;
revoke all on function public.scan_course_certificate_queue() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job
where jobname = 'course-certificate-queue-15min';
select cron.schedule(
  'course-certificate-queue-15min',
  '*/15 * * * *',
  $$select public.scan_course_certificate_queue()$$
);

-- Status antrean siswa yang login (sekalian deteksi pertama).
create or replace function public.get_my_course_certificate_queue()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  r record;
  v_rows jsonb;
begin
  if v_uid is null then raise exception 'harus login'; end if;
  for r in
    select e.course_id from public.enrollments e
    join public.courses c on c.id = e.course_id
    where e.user_id = v_uid and c.jenjang && array['sma','smk']::text[]
  loop
    begin
      perform public.ensure_course_certificate_queue(v_uid, r.course_id);
    exception when others then null;
    end;
  end loop;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', q.id,
      'course_id', q.course_id,
      'course_title', c.title,
      'final_grade', q.final_grade,
      'ready_at', q.ready_at,
      'deadline_at', q.deadline_at,
      'overdue', q.deadline_at < now()
    ) order by q.ready_at), '[]'::jsonb)
  into v_rows
  from public.course_certificate_queue q
  join public.courses c on c.id = q.course_id
  where q.user_id = v_uid and q.status = 'pending';
  return v_rows;
end;
$$;
grant execute on function public.get_my_course_certificate_queue() to authenticated;

-- Antrean admin/mentor: admin semua, mentor hanya kursusnya.
create or replace function public.get_course_certificate_queue()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_rows jsonb;
begin
  if v_uid is null then raise exception 'harus login'; end if;
  if not (public.is_admin() or exists (
    select 1 from public.profiles p where p.id = v_uid and p.role = 'mentor'
  )) then
    raise exception 'hanya admin atau mentor';
  end if;
  perform public.escalate_course_certificate_queue();
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', q.id,
      'user_id', q.user_id,
      'student_name', coalesce(sp.name, 'Siswa'),
      'course_id', q.course_id,
      'course_title', c.title,
      'mentor_name', coalesce(mp.name, 'Mentor Sineas'),
      'final_grade', q.final_grade,
      'ready_at', q.ready_at,
      'deadline_at', q.deadline_at,
      'overdue', q.deadline_at < now(),
      'escalated_at', q.escalated_at
    ) order by q.deadline_at), '[]'::jsonb)
  into v_rows
  from public.course_certificate_queue q
  join public.courses c on c.id = q.course_id
  left join public.profiles sp on sp.id = q.user_id
  left join public.profiles mp on mp.id = c.mentor_id
  where q.status = 'pending'
    and (public.is_admin() or public.is_course_teacher(q.course_id));
  return v_rows;
end;
$$;
grant execute on function public.get_course_certificate_queue() to authenticated;

-- Sapuan awal untuk yang sudah siap sebelum fitur ini.
select public.scan_course_certificate_queue();

-- SINEBOT: SLA sertifikat per kursus.
insert into public.ai_knowledge_base
  (title, category, content, status, audience_roles, version, published_at, updated_at)
values
  (
    'Sertifikat Per Kursus Sineas Muda',
    'Sertifikat',
    'Sertifikat per kursus Sineas Muda diterbitkan mentor kursus setelah kamu lulus (nilai akhir gradebook mencapai ambang lulus), paling lama 1 hari sejak kamu siap. Statusnya terlihat di halaman Sertifikat Saya: menunggu diterbitkan mentor. Bila lewat 1 hari belum terbit, admin mengambil alih menerbitkannya, jadi kamu tidak perlu mengajukan manual. Setelah terbit kamu menerima notifikasi dan bisa langsung mengunduhnya. Berbeda dengan sertifikat kelulusan seluruh 10 kursus: itu direview dan ditandatangani digital oleh Founder dengan estimasi terbit 2-3 hari.',
    'published', array['siswa','mentor','admin','founder']::text[], 1, now(), now()
  )
on conflict (title) do update
set category = excluded.category,
    content = excluded.content,
    status = 'published',
    audience_roles = excluded.audience_roles,
    published_at = coalesce(public.ai_knowledge_base.published_at, now()),
    updated_at = now();

-- Perbaikan penghitung serial: serial uji yang di-insert langsung membuat
-- counter tertinggal dari serial terbesar yang ada, sehingga penerbitan
-- berikutnya bentrok berulang. Selaraskan ke serial terbesar per prefix.
update public.certificate_serial_counters c
set last_n = greatest(c.last_n, coalesce((
  select max((regexp_match(cert.serial, '-(\d+)$'))[1]::int)
  from public.certificates cert
  where cert.serial like c.prefix || '-' || c.year || '-%'
), c.last_n));
