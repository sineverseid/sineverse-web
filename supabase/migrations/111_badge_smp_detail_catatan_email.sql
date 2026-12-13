-- Migrasi 111: fitur klik badge SMP (keputusan Founder 13 Des 2026).
-- Badge SMP sebelumnya murni hitungan client dari submissions.
-- Migrasi ini menambahkan catatan resmi perolehan badge supaya:
--   1. tanggal diraih tercatat (detail badge saat diklik),
--   2. ucapan selamat tampil sekali saja (celebrated_at),
--   3. orang tua/wali menerima kabar email saat badge diraih
--      (antrean email_logs -> Edge Function send-badge-parent-email,
--      pengirim resmi admin@sineverse.online, tanpa data sensitif),
--   4. mentor kursus bisa menulis catatan per siswa per badge yang
--      tampil di detail badge siswa itu.
-- Catatan Founder gaya D (surat singkat) hidup di frontend
-- (src/lib/smpBadges.ts), bukan di database.
-- Rahasia bersama antrean badge ada di Vault ('badge_queue_secret',
-- sama dengan secret fungsi BADGE_QUEUE_SECRET; nilai tidak ada di
-- file ini).

-- ---------------------------------------------------------------------------
-- 1. Tabel perolehan badge + catatan mentor
-- ---------------------------------------------------------------------------
create table if not exists public.smp_badge_awards (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  badge_key text not null check (badge_key in (
    'mata-film', 'penulis-cerita', 'juru-kamera-hp',
    'penyunting-hebat', 'pembuat-film', 'film-pertamaku-selesai'
  )),
  earned_at timestamptz not null default now(),
  celebrated_at timestamptz,
  parent_email_status text not null default 'belum'
    check (parent_email_status in ('belum', 'terantre', 'terkirim', 'gagal', 'tanpa_email')),
  parent_email_sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (student_id, course_id, badge_key)
);

create index if not exists smp_badge_awards_student_idx
  on public.smp_badge_awards (student_id, course_id);
create index if not exists smp_badge_awards_course_idx
  on public.smp_badge_awards (course_id, badge_key);

create table if not exists public.smp_badge_mentor_notes (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  badge_key text not null check (badge_key in (
    'mata-film', 'penulis-cerita', 'juru-kamera-hp',
    'penyunting-hebat', 'pembuat-film', 'film-pertamaku-selesai'
  )),
  mentor_id uuid not null references public.profiles (id) on delete cascade,
  note text not null check (char_length(btrim(note)) between 1 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, course_id, badge_key)
);

create index if not exists smp_badge_mentor_notes_student_idx
  on public.smp_badge_mentor_notes (student_id, course_id);
create index if not exists smp_badge_mentor_notes_course_idx
  on public.smp_badge_mentor_notes (course_id, badge_key);

-- Metadata antrean email (label badge + judul kursus untuk isi email).
alter table public.email_logs
  add column if not exists metadata jsonb;

-- ---------------------------------------------------------------------------
-- 2. RLS
--    Award: siswa membaca miliknya; mentor pengampu/admin membaca
--    peserta kursusnya. Penulisan HANYA lewat RPC security definer.
--    Catatan mentor: siswa membaca catatan untuk dirinya; mentor
--    pengampu/admin membaca + menulis untuk peserta kursusnya.
-- ---------------------------------------------------------------------------
alter table public.smp_badge_awards enable row level security;
alter table public.smp_badge_mentor_notes enable row level security;

drop policy if exists "smp_badge_awards_select" on public.smp_badge_awards;
create policy "smp_badge_awards_select"
  on public.smp_badge_awards for select to authenticated
  using (
    student_id = auth.uid()
    or public.is_admin()
    or public.is_course_teacher(course_id)
  );

drop policy if exists "smp_badge_mentor_notes_select" on public.smp_badge_mentor_notes;
create policy "smp_badge_mentor_notes_select"
  on public.smp_badge_mentor_notes for select to authenticated
  using (
    student_id = auth.uid()
    or public.is_admin()
    or public.is_course_teacher(course_id)
  );

drop policy if exists "smp_badge_mentor_notes_insert" on public.smp_badge_mentor_notes;
create policy "smp_badge_mentor_notes_insert"
  on public.smp_badge_mentor_notes for insert to authenticated
  with check (
    mentor_id = auth.uid()
    and (public.is_admin() or public.is_course_teacher(course_id))
    and exists (
      select 1 from public.enrollments e
      where e.course_id = smp_badge_mentor_notes.course_id
        and e.user_id = smp_badge_mentor_notes.student_id
    )
  );

drop policy if exists "smp_badge_mentor_notes_update" on public.smp_badge_mentor_notes;
create policy "smp_badge_mentor_notes_update"
  on public.smp_badge_mentor_notes for update to authenticated
  using (public.is_admin() or public.is_course_teacher(course_id))
  with check (
    mentor_id = auth.uid()
    and (public.is_admin() or public.is_course_teacher(course_id))
  );

drop policy if exists "smp_badge_mentor_notes_delete" on public.smp_badge_mentor_notes;
create policy "smp_badge_mentor_notes_delete"
  on public.smp_badge_mentor_notes for delete to authenticated
  using (public.is_admin() or public.is_course_teacher(course_id));

-- ---------------------------------------------------------------------------
-- 3. Pemanggilan Edge Function email orang tua (pola migrasi 110)
-- ---------------------------------------------------------------------------
create or replace function public.notify_badge_parent_email_queued(p_log_id uuid)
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
  where name = 'badge_queue_secret'
  limit 1;
  if v_secret is null or v_secret = '' then
    return;
  end if;
  begin
    perform net.http_post(
      url := 'https://twdnlfzorenqitiixher.supabase.co/functions/v1/send-badge-parent-email',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', 'sb_publishable_T-qiCuXK5MTb5aiAbZdchg_QwRwA2tf',
        'Authorization', 'Bearer sb_publishable_T-qiCuXK5MTb5aiAbZdchg_QwRwA2tf',
        'x-badge-queue-secret', v_secret
      ),
      body := jsonb_build_object('mode', 'queue', 'log_id', p_log_id),
      timeout_milliseconds := 15000
    );
  exception when others then
    null;
  end;
end;
$$;

revoke all on function public.notify_badge_parent_email_queued(uuid)
  from public, anon, authenticated;

-- Jaring pengaman berkala untuk baris antrean badge yang tertinggal.
create or replace function public.process_queued_badge_emails()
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
    where template_key = 'smp_badge_parent'
      and status in ('queued', 'retrying')
      and attempts < 5
      and created_at < now() - interval '2 minutes'
    order by created_at
    limit 20
  loop
    perform public.notify_badge_parent_email_queued(r.id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke all on function public.process_queued_badge_emails()
  from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job
where jobname = 'badge-email-queue-5min';

select cron.schedule(
  'badge-email-queue-5min',
  '*/5 * * * *',
  $$select public.process_queued_badge_emails()$$
);

-- ---------------------------------------------------------------------------
-- 4. RPC sinkronisasi badge siswa yang sedang login.
--    Menghitung badge yang diraih dengan aturan yang sama persis
--    dengan client (computeSmpBadges): semua tugas satu modul
--    terkumpul -> badge modul; tugas praktik akhir terkumpul ->
--    badge Film Pertamaku Selesai. Award baru dicatat sekali
--    (unique), tanggal diraih = waktu pengumpulan tugas terakhir
--    yang melengkapinya, dan email kabar ke orang tua/wali diantre
--    satu kali per badge. Mengembalikan semua award kursus ini.
-- ---------------------------------------------------------------------------
create or replace function public.sync_smp_badge_awards(p_course_id uuid)
returns table (
  badge_key text,
  earned_at timestamptz,
  celebrated_at timestamptz,
  is_new boolean
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_student uuid := auth.uid();
  v_course_title text;
  v_guardian_email text;
  r record;
  v_award_id uuid;
  v_log_id uuid;
  v_label text;
begin
  if v_student is null then
    raise exception 'Harus masuk dulu.';
  end if;

  select c.title into v_course_title
  from public.courses c
  where c.id = p_course_id and 'smp' = any(c.jenjang);
  if v_course_title is null then
    raise exception 'Kursus SMP tidak ditemukan.';
  end if;

  if not exists (
    select 1 from public.enrollments e
    where e.course_id = p_course_id and e.user_id = v_student
  ) then
    raise exception 'Kamu belum terdaftar di kursus ini.';
  end if;

  select pc.guardian_email into v_guardian_email
  from public.parent_consents pc
  where pc.student_id = v_student
    and pc.scope = 'akun'
    and pc.status = 'disetujui'
  order by pc.decided_at desc nulls last
  limit 1;

  for r in
    with module_badges as (
      select
        case m.order_index
          when 1 then 'mata-film'
          when 2 then 'penulis-cerita'
          when 3 then 'juru-kamera-hp'
          when 4 then 'penyunting-hebat'
          when 5 then 'pembuat-film'
        end as bkey,
        count(a.id) as total,
        count(s.id) as done,
        max(s.submitted_at) as last_submitted
      from public.modules m
      join public.lessons l on l.module_id = m.id
      left join public.assignments a on a.lesson_id = l.id
      left join public.submissions s
        on s.assignment_id = a.id and s.user_id = v_student
      where m.course_id = p_course_id
        and m.order_index between 1 and 5
      group by m.order_index
    ),
    final_badge as (
      select
        'film-pertamaku-selesai' as bkey,
        count(a.id) as total,
        count(s.id) as done,
        max(s.submitted_at) as last_submitted
      from public.assignments a
      join public.lessons l on l.id = a.lesson_id
      join public.modules m on m.id = l.module_id
      left join public.submissions s
        on s.assignment_id = a.id and s.user_id = v_student
      where m.course_id = p_course_id
        and a.kind = 'final_practice'
    )
    select bkey, last_submitted
    from (
      select * from module_badges
      union all
      select * from final_badge
    ) all_badges
    where bkey is not null and total > 0 and done >= total
  loop
    insert into public.smp_badge_awards (student_id, course_id, badge_key, earned_at)
    values (v_student, p_course_id, r.bkey, coalesce(r.last_submitted, now()))
    on conflict (student_id, course_id, badge_key) do nothing
    returning id into v_award_id;

    if v_award_id is not null then
      -- Award yang baru tercatat: antre email kabar ke orang tua/wali.
      v_label := case r.bkey
        when 'mata-film' then 'Mata Film'
        when 'penulis-cerita' then 'Penulis Cerita'
        when 'juru-kamera-hp' then 'Juru Kamera HP'
        when 'penyunting-hebat' then 'Penyunting Hebat'
        when 'pembuat-film' then 'Pembuat Film'
        when 'film-pertamaku-selesai' then 'Film Pertamaku Selesai'
        else r.bkey
      end;

      if v_guardian_email is null or btrim(v_guardian_email) = '' then
        update public.smp_badge_awards
        set parent_email_status = 'tanpa_email'
        where id = v_award_id;
      else
        insert into public.email_logs (
          user_id, event, template_key, recipient_email, status, metadata
        ) values (
          v_student,
          'smp_badge_' || r.bkey || '_' || p_course_id::text,
          'smp_badge_parent',
          lower(btrim(v_guardian_email)),
          'queued',
          jsonb_build_object(
            'award_id', v_award_id,
            'badge_key', r.bkey,
            'badge_label', v_label,
            'course_title', v_course_title
          )
        )
        on conflict (user_id, event) do nothing
        returning id into v_log_id;

        if v_log_id is not null then
          update public.smp_badge_awards
          set parent_email_status = 'terantre'
          where id = v_award_id;
          perform public.notify_badge_parent_email_queued(v_log_id);
        end if;
      end if;
    end if;
    v_award_id := null;
    v_log_id := null;
  end loop;

  return query
    select a.badge_key, a.earned_at, a.celebrated_at,
           (a.celebrated_at is null) as is_new
    from public.smp_badge_awards a
    where a.student_id = v_student and a.course_id = p_course_id
    order by a.earned_at;
end;
$$;

revoke all on function public.sync_smp_badge_awards(uuid) from public, anon;
grant execute on function public.sync_smp_badge_awards(uuid) to authenticated;

-- Tandai ucapan selamat badge sudah ditampilkan (sekali tampil).
create or replace function public.mark_smp_badge_celebrated(
  p_course_id uuid,
  p_badge_key text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.smp_badge_awards
  set celebrated_at = coalesce(celebrated_at, now())
  where student_id = auth.uid()
    and course_id = p_course_id
    and badge_key = p_badge_key;
end;
$$;

revoke all on function public.mark_smp_badge_celebrated(uuid, text) from public, anon;
grant execute on function public.mark_smp_badge_celebrated(uuid, text) to authenticated;
