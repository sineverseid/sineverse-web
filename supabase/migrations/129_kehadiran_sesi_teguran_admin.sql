-- ============================================================================
-- 129: Kehadiran (sesi login) + teguran admin (14 Des 2026)
-- ----------------------------------------------------------------------------
-- 1. presence_sessions: sesi kehadiran mentor & siswa. Ditulis HANYA
--    lewat RPC security definer (presence_start/heartbeat/end);
--    RLS aktif tanpa policy langsung, jadi client tidak bisa membaca
--    atau menulis tabel ini sama sekali.
--    - presence_start: auth wajib; peran selain mentor/siswa tidak
--      dicatat (return null). Sesi menggantung milik user yang
--      last_seen > 10 menit ditutup sebagai 'idle' (ended_at =
--      last_seen_at). Sesi terbuka dengan client_key sama dan
--      last_seen < 10 menit dipakai ulang (last_seen diperbarui).
--    - presence_heartbeat / presence_end: hanya pemilik sesi.
-- 2. admin_warnings: teguran tertulis admin ke mentor/siswa.
--    RPC admin_send_warning HANYA untuk is_admin() (Founder hanya
--    memantau, ditolak). Sekali kirim: baris teguran + notifikasi
--    in-app kind 'admin_warning' + antrean email_logs template
--    'admin_warning' ke email auth.users target, diproses Edge
--    Function send-admin-warning-email lewat pg_net (pola 110/111,
--    rahasia bersama Vault 'warning_queue_secret' = secret fungsi
--    WARNING_QUEUE_SECRET; nilai tidak ada di file ini) + cron 5
--    menit untuk baris tertinggal.
--    RLS select: admin, Founder, dan target itu sendiri.
-- 3. RPC pantau admin/Founder: get_presence_overview (daftar mentor
--    + siswa: online bila last_seen < 3 menit dan belum berakhir,
--    terakhir login/keluar, durasi hari ini / 7 hari / 30 hari
--    kalender WIB termasuk hari ini; sesi terbuka dihitung sampai
--    last_seen_at), get_presence_sessions (50 sesi terakhir satu
--    user), get_admin_warnings (daftar teguran + nama target/admin).
-- 4. Definisi aktivitas mentor disamakan di get_founder_overview &
--    get_founder_monthly_report (definisi live dari migrasi 120,
--    di-patch utuh lewat DO block agar kolom lain tidak regresi):
--    presence_sessions.last_seen_at + submissions yang dinilai
--    mentor itu sendiri (graded_by, migrasi 127) + diskusi/posting.
--    tugas_dinilai kini menghitung graded_by = mentor, bukan lagi
--    semua tugas ternilai di kelas ampuannya.
-- 5. process_queued_welcome_emails (110) kini memfilter template
--    welcome saja; sebelumnya ia mengambil SEMUA baris queued
--    (termasuk badge/admin_warning) dan fungsi welcome menandainya
--    gagal 'template_tidak_ditemukan'.
-- ============================================================================

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- ---------------------------------------------------------------------------
-- 1. Tabel sesi kehadiran
-- ---------------------------------------------------------------------------
create table if not exists public.presence_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  ended_at timestamptz,
  end_reason text,
  client_key text,
  created_at timestamptz not null default now()
);

create index if not exists presence_sessions_user_started_idx
  on public.presence_sessions (user_id, started_at desc);
create index if not exists presence_sessions_open_idx
  on public.presence_sessions (user_id)
  where ended_at is null;
create index if not exists presence_sessions_last_seen_idx
  on public.presence_sessions (last_seen_at desc);

alter table public.presence_sessions enable row level security;
-- Tanpa policy langsung: hanya RPC security definer di bawah.
revoke all on table public.presence_sessions from public, anon, authenticated;
grant all on table public.presence_sessions to service_role;

-- ---------------------------------------------------------------------------
-- 2. Tabel teguran admin
-- ---------------------------------------------------------------------------
create table if not exists public.admin_warnings (
  id uuid primary key default gen_random_uuid(),
  target_id uuid not null references public.profiles (id) on delete cascade,
  admin_id uuid references public.profiles (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  email_log_id uuid references public.email_logs (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists admin_warnings_target_idx
  on public.admin_warnings (target_id, created_at desc);
create index if not exists admin_warnings_created_idx
  on public.admin_warnings (created_at desc);

alter table public.admin_warnings enable row level security;

drop policy if exists "admin_warnings_select" on public.admin_warnings;
create policy "admin_warnings_select"
  on public.admin_warnings for select to authenticated
  using (
    public.is_admin()
    or public.is_founder()
    or target_id = auth.uid()
  );
-- Penulisan hanya lewat RPC admin_send_warning (security definer).
revoke all on table public.admin_warnings from public, anon, authenticated;
grant select on table public.admin_warnings to authenticated;
grant all on table public.admin_warnings to service_role;

-- ---------------------------------------------------------------------------
-- 3. RPC kehadiran
-- ---------------------------------------------------------------------------
create or replace function public.presence_start(p_client_key text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_key text := nullif(btrim(coalesce(p_client_key, '')), '');
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Harus masuk untuk mencatat kehadiran.';
  end if;
  select role into v_role from public.profiles where id = v_uid;
  if v_role is null or v_role not in ('mentor', 'siswa') then
    return null;
  end if;

  -- Tutup sesi menggantung milik user ini (tab ditutup tanpa logout,
  -- koneksi putus, dsb): berakhir pada last_seen terakhir.
  update public.presence_sessions
  set ended_at = last_seen_at, end_reason = 'idle'
  where user_id = v_uid
    and ended_at is null
    and last_seen_at < now() - interval '10 minutes';

  -- Pakai ulang sesi terbuka dari client yang sama (refresh halaman
  -- tidak membuat sesi baru).
  select id into v_id
  from public.presence_sessions
  where user_id = v_uid
    and ended_at is null
    and client_key is not distinct from v_key
    and last_seen_at >= now() - interval '10 minutes'
  order by last_seen_at desc
  limit 1;

  if v_id is not null then
    update public.presence_sessions
    set last_seen_at = now()
    where id = v_id;
    return v_id;
  end if;

  insert into public.presence_sessions (user_id, client_key)
  values (v_uid, v_key)
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.presence_start(text) from public, anon;
grant execute on function public.presence_start(text) to authenticated;

create or replace function public.presence_heartbeat(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rows int;
begin
  if auth.uid() is null or p_id is null then
    return false;
  end if;
  update public.presence_sessions
  set last_seen_at = now()
  where id = p_id
    and user_id = auth.uid()
    and ended_at is null;
  get diagnostics v_rows = row_count;
  return v_rows > 0;
end;
$$;

revoke all on function public.presence_heartbeat(uuid) from public, anon;
grant execute on function public.presence_heartbeat(uuid) to authenticated;

create or replace function public.presence_end(p_id uuid, p_reason text default 'logout')
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rows int;
begin
  if auth.uid() is null or p_id is null then
    return false;
  end if;
  update public.presence_sessions
  set ended_at = now(),
      last_seen_at = greatest(last_seen_at, now()),
      end_reason = left(coalesce(nullif(btrim(coalesce(p_reason, '')), ''), 'logout'), 40)
  where id = p_id
    and user_id = auth.uid()
    and ended_at is null;
  get diagnostics v_rows = row_count;
  return v_rows > 0;
end;
$$;

revoke all on function public.presence_end(uuid, text) from public, anon;
grant execute on function public.presence_end(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. RPC pantau kehadiran (admin + Founder)
--    Durasi = tumpang tindih sesi [started_at, coalesce(ended_at,
--    last_seen_at)] dengan jendela kalender WIB yang berakhir sekarang:
--    hari ini, 7 hari terakhir termasuk hari ini, 30 hari terakhir
--    termasuk hari ini.
-- ---------------------------------------------------------------------------
create or replace function public.get_presence_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_hari_ini timestamptz := ((now() at time zone 'Asia/Jakarta')::date::timestamp
    at time zone 'Asia/Jakarta');
  v_7 timestamptz := v_hari_ini - interval '6 days';
  v_30 timestamptz := v_hari_ini - interval '29 days';
  v jsonb;
begin
  if not (public.is_admin() or public.is_founder()) then
    raise exception 'Hanya admin dan Founder yang dapat membuka kehadiran.';
  end if;

  select coalesce(jsonb_agg(x), '[]'::jsonb)
  into v
  from (
    select
      p.id,
      coalesce(p.name, 'Pengguna') as nama,
      p.role,
      p.jenjang,
      exists (
        select 1 from public.presence_sessions s
        where s.user_id = p.id
          and s.ended_at is null
          and s.last_seen_at >= now() - interval '3 minutes'
      ) as online,
      (select max(s.started_at) from public.presence_sessions s
        where s.user_id = p.id) as terakhir_login,
      (select max(s.ended_at) from public.presence_sessions s
        where s.user_id = p.id and s.ended_at is not null) as terakhir_keluar,
      coalesce((select floor(sum(greatest(0, extract(epoch from
          least(coalesce(s.ended_at, s.last_seen_at), now())
          - greatest(s.started_at, v_hari_ini)))))::bigint
        from public.presence_sessions s
        where s.user_id = p.id
          and s.started_at < now()
          and coalesce(s.ended_at, s.last_seen_at) > v_hari_ini), 0)
        as durasi_hari_ini_detik,
      coalesce((select floor(sum(greatest(0, extract(epoch from
          least(coalesce(s.ended_at, s.last_seen_at), now())
          - greatest(s.started_at, v_7)))))::bigint
        from public.presence_sessions s
        where s.user_id = p.id
          and s.started_at < now()
          and coalesce(s.ended_at, s.last_seen_at) > v_7), 0)
        as durasi_7_hari_detik,
      coalesce((select floor(sum(greatest(0, extract(epoch from
          least(coalesce(s.ended_at, s.last_seen_at), now())
          - greatest(s.started_at, v_30)))))::bigint
        from public.presence_sessions s
        where s.user_id = p.id
          and s.started_at < now()
          and coalesce(s.ended_at, s.last_seen_at) > v_30), 0)
        as durasi_30_hari_detik
    from public.profiles p
    where p.role in ('mentor', 'siswa')
    order by online desc, terakhir_login desc nulls last, nama
  ) x;
  return v;
end;
$$;

revoke all on function public.get_presence_overview() from public, anon;
grant execute on function public.get_presence_overview() to authenticated;

create or replace function public.get_presence_sessions(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v jsonb;
begin
  if not (public.is_admin() or public.is_founder()) then
    raise exception 'Hanya admin dan Founder yang dapat membuka kehadiran.';
  end if;

  select coalesce(jsonb_agg(x), '[]'::jsonb)
  into v
  from (
    select
      s.id,
      s.started_at as mulai,
      s.ended_at as selesai,
      s.last_seen_at as last_seen,
      greatest(0, floor(extract(epoch from
        coalesce(s.ended_at, s.last_seen_at) - s.started_at))::bigint)
        as durasi_detik,
      s.end_reason as alasan,
      (s.ended_at is null
        and s.last_seen_at >= now() - interval '3 minutes') as online
    from public.presence_sessions s
    where s.user_id = p_user
    order by s.started_at desc
    limit 50
  ) x;
  return v;
end;
$$;

revoke all on function public.get_presence_sessions(uuid) from public, anon;
grant execute on function public.get_presence_sessions(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Antrean email teguran (pola migrasi 110/111)
-- ---------------------------------------------------------------------------
create or replace function public.notify_admin_warning_email_queued(p_log_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_secret text;
begin
  if p_log_id is null then
    return;
  end if;
  select decrypted_secret into v_secret
  from vault.decrypted_secrets
  where name = 'warning_queue_secret'
  limit 1;
  if v_secret is null or v_secret = '' then
    return;
  end if;
  begin
    perform net.http_post(
      url := 'https://twdnlfzorenqitiixher.supabase.co/functions/v1/send-admin-warning-email',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', 'sb_publishable_T-qiCuXK5MTb5aiAbZdchg_QwRwA2tf',
        'Authorization', 'Bearer sb_publishable_T-qiCuXK5MTb5aiAbZdchg_QwRwA2tf',
        'x-warning-queue-secret', v_secret
      ),
      body := jsonb_build_object('mode', 'queue', 'log_id', p_log_id),
      timeout_milliseconds := 15000
    );
  exception when others then
    null;
  end;
end;
$$;

revoke all on function public.notify_admin_warning_email_queued(uuid)
  from public, anon, authenticated;

create or replace function public.process_queued_admin_warning_emails()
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
    select id from public.email_logs
    where template_key = 'admin_warning'
      and status in ('queued', 'retrying')
      and attempts < 5
      and created_at < now() - interval '2 minutes'
    order by created_at
    limit 20
  loop
    perform public.notify_admin_warning_email_queued(r.id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke all on function public.process_queued_admin_warning_emails()
  from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job
where jobname = 'admin-warning-email-queue-5min';

select cron.schedule(
  'admin-warning-email-queue-5min',
  '*/5 * * * *',
  $$select public.process_queued_admin_warning_emails()$$
);

-- Pemroses welcome (110) jangan mengambil antrean template lain.
create or replace function public.process_queued_welcome_emails()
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
    select id from public.email_logs
    where template_key in ('welcome_student', 'welcome_mentor', 'mentor_rejected')
      and status in ('queued', 'retrying')
      and attempts < 5
      and created_at < now() - interval '2 minutes'
    order by created_at
    limit 20
  loop
    perform public.notify_welcome_email_queued(r.id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke all on function public.process_queued_welcome_emails()
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. Kirim teguran (hanya admin; Founder ditolak) + daftar teguran
-- ---------------------------------------------------------------------------
create or replace function public.admin_send_warning(
  p_target uuid,
  p_title text,
  p_body text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin uuid := auth.uid();
  v_title text := btrim(coalesce(p_title, ''));
  v_body text := btrim(coalesce(p_body, ''));
  v_target record;
  v_admin_name text;
  v_email text;
  v_warning_id uuid;
  v_log_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat mengirim teguran. Founder hanya memantau.';
  end if;
  if char_length(v_title) not between 1 and 200 then
    raise exception 'Judul teguran wajib diisi (maksimal 200 karakter).';
  end if;
  if char_length(v_body) not between 1 and 4000 then
    raise exception 'Isi teguran wajib diisi (maksimal 4000 karakter).';
  end if;

  select id, name, role, email into v_target
  from public.profiles
  where id = p_target;
  if v_target.id is null or v_target.role not in ('mentor', 'siswa') then
    raise exception 'Teguran hanya dapat dikirim ke mentor atau siswa.';
  end if;

  select name into v_admin_name from public.profiles where id = v_admin;

  insert into public.admin_warnings (target_id, admin_id, title, body)
  values (p_target, v_admin, v_title, v_body)
  returning id into v_warning_id;

  insert into public.notifications (user_id, kind, title, body, data)
  values (
    p_target,
    'admin_warning',
    v_title,
    v_body,
    jsonb_build_object('warning_id', v_warning_id, 'admin_id', v_admin)
  );

  select email into v_email from auth.users where id = p_target;
  v_email := lower(btrim(coalesce(nullif(btrim(coalesce(v_email, '')), ''),
    coalesce(v_target.email, ''))));

  if v_email <> '' then
    insert into public.email_logs (
      user_id, event, template_key, recipient_email, status, metadata
    ) values (
      p_target,
      'admin_warning_' || v_warning_id::text,
      'admin_warning',
      v_email,
      'queued',
      jsonb_build_object(
        'warning_id', v_warning_id,
        'title', v_title,
        'body', v_body,
        'name', coalesce(v_target.name, 'Pengguna'),
        'admin_name', coalesce(v_admin_name, 'Admin SINEVERSE')
      )
    )
    returning id into v_log_id;

    update public.admin_warnings
    set email_log_id = v_log_id
    where id = v_warning_id;

    perform public.notify_admin_warning_email_queued(v_log_id);
  end if;

  return v_warning_id;
end;
$$;

revoke all on function public.admin_send_warning(uuid, text, text) from public, anon;
grant execute on function public.admin_send_warning(uuid, text, text) to authenticated;

create or replace function public.get_admin_warnings()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v jsonb;
begin
  if not (public.is_admin() or public.is_founder()) then
    raise exception 'Hanya admin dan Founder yang dapat membuka daftar teguran.';
  end if;

  select coalesce(jsonb_agg(x), '[]'::jsonb)
  into v
  from (
    select
      w.id,
      w.target_id,
      coalesce(tp.name, 'Pengguna') as target_nama,
      tp.role as target_role,
      tp.jenjang as target_jenjang,
      w.admin_id,
      coalesce(ap.name, 'Admin') as admin_nama,
      w.title,
      w.body,
      w.email_log_id,
      el.status as email_status,
      w.created_at
    from public.admin_warnings w
    left join public.profiles tp on tp.id = w.target_id
    left join public.profiles ap on ap.id = w.admin_id
    left join public.email_logs el on el.id = w.email_log_id
    order by w.created_at desc
    limit 100
  ) x;
  return v;
end;
$$;

revoke all on function public.get_admin_warnings() from public, anon;
grant execute on function public.get_admin_warnings() to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Samakan definisi aktivitas mentor (patch definisi live migrasi 120)
--    get_founder_overview: mentor_aktif_30, tugas_dinilai,
--    aktivitas_terakhir per mentor.
-- ---------------------------------------------------------------------------
do $patch$
declare
  v_def text;
begin
  select pg_get_functiondef(oid) into v_def
  from pg_proc
  where pronamespace = 'public'::regnamespace
    and proname = 'get_founder_overview';

  if v_def like '%presence_sessions%' then
    return; -- sudah ter-patch (migrasi dijalankan ulang)
  end if;

  if position($old$          select mk.user_id, s.graded_at as ts from submissions s
            join assignments a on a.id=s.assignment_id join lessons l on l.id=a.lesson_id
            join modules m on m.id=l.module_id
            join (select user_id, course_id from course_teachers
                  union select mentor_id, id from courses where mentor_id is not null) mk
              on mk.course_id=m.course_id
            where s.graded_at is not null$old$ in v_def) = 0
     or position($old$          (select count(*) from submissions s where s.graded_at is not null
            and s.assignment_id in (select a.id from assignments a
              join lessons l on l.id=a.lesson_id
              join modules m on m.id=l.module_id
              where m.course_id in (select course_id from course_teachers where user_id=p.id)
                 or m.course_id in (select id from courses where mentor_id=p.id))) as tugas_dinilai,$old$ in v_def) = 0
     or position($old$          (select max(s.graded_at) from submissions s
            join assignments a on a.id=s.assignment_id
            join lessons l on l.id=a.lesson_id
            join modules m on m.id=l.module_id
            where m.course_id in (select course_id from course_teachers where user_id=p.id)
               or m.course_id in (select id from courses where mentor_id=p.id)) as aktivitas_terakhir$old$ in v_def) = 0
  then
    raise exception 'Fragmen aktivitas mentor get_founder_overview tidak ditemukan; patch 129 dibatalkan.';
  end if;

  v_def := replace(v_def,
    $old$          select mk.user_id, s.graded_at as ts from submissions s
            join assignments a on a.id=s.assignment_id join lessons l on l.id=a.lesson_id
            join modules m on m.id=l.module_id
            join (select user_id, course_id from course_teachers
                  union select mentor_id, id from courses where mentor_id is not null) mk
              on mk.course_id=m.course_id
            where s.graded_at is not null$old$,
    $new$          select user_id, last_seen_at as ts from presence_sessions
          union all select graded_by, graded_at from submissions
            where graded_by is not null and graded_at is not null$new$);

  v_def := replace(v_def,
    $old$          (select count(*) from submissions s where s.graded_at is not null
            and s.assignment_id in (select a.id from assignments a
              join lessons l on l.id=a.lesson_id
              join modules m on m.id=l.module_id
              where m.course_id in (select course_id from course_teachers where user_id=p.id)
                 or m.course_id in (select id from courses where mentor_id=p.id))) as tugas_dinilai,$old$,
    $new$          (select count(*) from submissions s
            where s.graded_by = p.id and s.graded_at is not null) as tugas_dinilai,$new$);

  v_def := replace(v_def,
    $old$          (select max(s.graded_at) from submissions s
            join assignments a on a.id=s.assignment_id
            join lessons l on l.id=a.lesson_id
            join modules m on m.id=l.module_id
            where m.course_id in (select course_id from course_teachers where user_id=p.id)
               or m.course_id in (select id from courses where mentor_id=p.id)) as aktivitas_terakhir$old$,
    $new$          (select max(akt.ts) from (
             select last_seen_at as ts from presence_sessions where user_id = p.id
             union all select graded_at from submissions
               where graded_by = p.id and graded_at is not null
             union all select created_at from discussions where user_id = p.id
             union all select created_at from community_posts where user_id = p.id) akt) as aktivitas_terakhir$new$);

  execute v_def;
end;
$patch$;

-- get_founder_monthly_report: CTE mentor_aktivitas (dipakai untuk
-- mentor_aktif bulan ini/lalu + aktivitas_terakhir + hari_tidak_aktif).
do $patch$
declare
  v_def text;
begin
  select pg_get_functiondef(oid) into v_def
  from pg_proc
  where pronamespace = 'public'::regnamespace
    and proname = 'get_founder_monthly_report';

  if v_def like '%presence_sessions%' then
    return;
  end if;

  if position($old$  mentor_aktivitas as (
    select mk.user_id, s.graded_at as ts
    from submissions s
    join assignments a on a.id = s.assignment_id
    join lessons l on l.id = a.lesson_id
    join modules m on m.id = l.module_id
    join mentor_kelas mk on mk.course_id = m.course_id
    where s.graded_at is not null$old$ in v_def) = 0
  then
    raise exception 'Fragmen mentor_aktivitas get_founder_monthly_report tidak ditemukan; patch 129 dibatalkan.';
  end if;

  v_def := replace(v_def,
    $old$  mentor_aktivitas as (
    select mk.user_id, s.graded_at as ts
    from submissions s
    join assignments a on a.id = s.assignment_id
    join lessons l on l.id = a.lesson_id
    join modules m on m.id = l.module_id
    join mentor_kelas mk on mk.course_id = m.course_id
    where s.graded_at is not null$old$,
    $new$  mentor_aktivitas as (
    select user_id, last_seen_at as ts from presence_sessions
    union all select graded_by, graded_at from submissions
      where graded_by is not null and graded_at is not null$new$);

  execute v_def;
end;
$patch$;
