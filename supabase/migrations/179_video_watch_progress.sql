-- 179: Pelacakan tontonan Video Ajar SINEVERSE (ceklis 80%).
-- Siswa menonton inline; player mengirim rentang detik yang benar-benar
-- diputar tiap heartbeat. Server menggabungkan (union) semua rentang,
-- menghitung detik unik yang ditonton, dan mengisi completed_at begitu
-- >= 80% durasi. Tulis HANYA lewat RPC security definer di bawah —
-- tidak ada policy insert/update/delete untuk authenticated.

create table if not exists public.video_watch_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  lesson_resource_id uuid not null references public.lesson_resources (id) on delete cascade,
  watched_ranges jsonb not null default '[]'::jsonb,
  watched_seconds int not null default 0,
  duration_seconds int not null default 0,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_resource_id)
);

alter table public.video_watch_progress enable row level security;

-- Siswa hanya boleh membaca barisnya sendiri (status awal setelah reload).
drop policy if exists video_watch_progress_select_own on public.video_watch_progress;
create policy video_watch_progress_select_own
  on public.video_watch_progress
  for select
  to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- record_video_watch: catat satu rentang tontonan [p_from, p_to] (detik).
-- Validasi: login, resource adalah Video Ajar SINEVERSE, pemanggil peserta
-- course pemilik resource (atau admin/founder), rentang di dalam durasi,
-- panjang rentang <= 20 detik per panggilan (anti-lompat: tidak bisa
-- mengklaim menonton 10 menit dalam satu panggilan).
-- Durasi efektif: angka di lesson_resources.body (diisi saat resource
-- dibuat) lebih dipercaya daripada p_duration dari klien, supaya durasi
-- tidak bisa dikecilkan untuk mempercepat 80%. p_duration hanya cadangan
-- untuk resource lama yang body-nya bukan angka.
-- ---------------------------------------------------------------------------
create or replace function public.record_video_watch(
  p_resource uuid,
  p_from int,
  p_to int,
  p_duration int
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_course_id uuid;
  v_body text;
  v_duration int;
  v_existing jsonb;
  v_ranges jsonb;
  v_watched int;
  v_completed_at timestamptz;
begin
  if v_uid is null then
    raise exception 'harus login';
  end if;

  select m.course_id, lr.body
    into v_course_id, v_body
  from public.lesson_resources lr
  join public.lessons l on l.id = lr.lesson_id
  join public.modules m on m.id = l.module_id
  where lr.id = p_resource
    and lr.kind = 'video'
    and lr.title like 'Video Ajar SINEVERSE%';

  if v_course_id is null then
    raise exception 'resource video ajar tidak ditemukan';
  end if;

  if not (
    public.is_course_participant(v_course_id)
    or public.is_admin()
    or public.is_founder()
  ) then
    raise exception 'tidak berhak atas course ini';
  end if;

  if v_body ~ '^[0-9]+$' then
    v_duration := v_body::int;
  else
    v_duration := p_duration;
  end if;

  if v_duration is null or v_duration <= 0 or v_duration > 14400 then
    raise exception 'durasi tidak valid';
  end if;
  if p_from is null or p_to is null
     or p_from < 0 or p_from >= p_to or p_to > v_duration then
    raise exception 'rentang tidak valid';
  end if;
  if p_to - p_from > 20 then
    raise exception 'rentang terlalu panjang';
  end if;

  -- Serialkan heartbeat bersamaan untuk baris yang sama.
  perform pg_advisory_xact_lock(hashtext(v_uid::text || ':' || p_resource::text));

  select watched_ranges, completed_at
    into v_existing, v_completed_at
  from public.video_watch_progress
  where user_id = v_uid and lesson_resource_id = p_resource;
  v_existing := coalesce(v_existing, '[]'::jsonb);

  -- Union rentang lama + rentang baru (gaps-and-islands).
  with raw as (
    select (e ->> 0)::int as s, (e ->> 1)::int as en
    from jsonb_array_elements(v_existing) e
    union all
    select p_from, p_to
  ),
  sorted as (
    select s, en,
           max(en) over (
             order by s, en
             rows between unbounded preceding and 1 preceding
           ) as prev_max
    from raw
  ),
  flagged as (
    select s, en,
           case when prev_max is null or s > prev_max then 1 else 0 end as is_new
    from sorted
  ),
  grouped as (
    select s, en, sum(is_new) over (order by s, en) as grp
    from flagged
  ),
  merged as (
    select min(s) as s, max(en) as en
    from grouped
    group by grp
  )
  select coalesce(jsonb_agg(jsonb_build_array(s, en) order by s), '[]'::jsonb),
         coalesce(sum(en - s), 0)::int
    into v_ranges, v_watched
  from merged;

  -- Ceklis di >= 80% durasi; sekali terisi tidak pernah dicabut.
  if v_completed_at is null and v_watched * 5 >= v_duration * 4 then
    v_completed_at := now();
  end if;

  insert into public.video_watch_progress as vwp (
    user_id, lesson_resource_id, watched_ranges, watched_seconds,
    duration_seconds, completed_at, updated_at
  ) values (
    v_uid, p_resource, v_ranges, v_watched, v_duration, v_completed_at, now()
  )
  on conflict (user_id, lesson_resource_id) do update set
    watched_ranges = excluded.watched_ranges,
    watched_seconds = excluded.watched_seconds,
    duration_seconds = excluded.duration_seconds,
    completed_at = coalesce(vwp.completed_at, excluded.completed_at),
    updated_at = now();

  return jsonb_build_object(
    'watched_seconds', v_watched,
    'duration_seconds', v_duration,
    'percent', least(100, (v_watched * 100) / v_duration),
    'completed', v_completed_at is not null
  );
end;
$$;

revoke all on function public.record_video_watch(uuid, int, int, int) from public, anon;
grant execute on function public.record_video_watch(uuid, int, int, int) to authenticated;

-- ---------------------------------------------------------------------------
-- get_video_watch: status awal untuk player (ceklis bertahan setelah reload).
-- Mengembalikan nol bila belum pernah menonton.
-- ---------------------------------------------------------------------------
create or replace function public.get_video_watch(p_resource uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_uid uuid := auth.uid();
  v_course_id uuid;
  v_body text;
  v_row public.video_watch_progress%rowtype;
  v_duration int;
begin
  if v_uid is null then
    raise exception 'harus login';
  end if;

  select m.course_id, lr.body
    into v_course_id, v_body
  from public.lesson_resources lr
  join public.lessons l on l.id = lr.lesson_id
  join public.modules m on m.id = l.module_id
  where lr.id = p_resource
    and lr.kind = 'video'
    and lr.title like 'Video Ajar SINEVERSE%';

  if v_course_id is null then
    raise exception 'resource video ajar tidak ditemukan';
  end if;

  if not (
    public.is_course_participant(v_course_id)
    or public.is_admin()
    or public.is_founder()
  ) then
    raise exception 'tidak berhak atas course ini';
  end if;

  select * into v_row
  from public.video_watch_progress
  where user_id = v_uid and lesson_resource_id = p_resource;

  v_duration := coalesce(
    nullif(v_row.duration_seconds, 0),
    case when v_body ~ '^[0-9]+$' then v_body::int else 0 end
  );

  return jsonb_build_object(
    'watched_seconds', coalesce(v_row.watched_seconds, 0),
    'duration_seconds', v_duration,
    'percent', case when v_duration > 0
      then least(100, (coalesce(v_row.watched_seconds, 0) * 100) / v_duration)
      else 0 end,
    'completed', v_row.completed_at is not null
  );
end;
$$;

revoke all on function public.get_video_watch(uuid) from public, anon;
grant execute on function public.get_video_watch(uuid) to authenticated;
