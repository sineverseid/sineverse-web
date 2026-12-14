-- 131: Daftar tunggu peluncuran pra-launching (14 Des 2026).
-- Form publik di halaman daftar tertutup: nama, email, minat, persetujuan
-- dihubungi. Bukan data anak: untuk orang tua/wali, pelajar SMA/SMK, mentor.
-- Anti-duplikat email unik, honeypot anti-spam, notifikasi ke semua admin,
-- email konfirmasi antrean template 'launch_waitlist' dari
-- admin@sineverse.online (Edge Function send-launch-waitlist-email).

create extension if not exists pg_net;
create extension if not exists pg_cron;

create table if not exists public.launch_waitlist (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 100),
  email text not null check (email = lower(btrim(email))),
  interest text not null check (interest in ('sineas_cilik', 'sineas_muda', 'mentor')),
  consent boolean not null default false check (consent),
  email_log_id uuid references public.email_logs (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (email)
);

create index if not exists launch_waitlist_created_idx
  on public.launch_waitlist (created_at desc);

alter table public.launch_waitlist enable row level security;
revoke all on table public.launch_waitlist from public, anon, authenticated;
grant all on table public.launch_waitlist to service_role;

create or replace function public.notify_launch_waitlist_email_queued(p_log_id uuid)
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
      url := 'https://twdnlfzorenqitiixher.supabase.co/functions/v1/send-launch-waitlist-email',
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

revoke all on function public.notify_launch_waitlist_email_queued(uuid)
  from public, anon, authenticated;

create or replace function public.process_queued_launch_waitlist_emails()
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
    where template_key = 'launch_waitlist'
      and status in ('queued', 'retrying')
      and attempts < 5
      and created_at < now() - interval '2 minutes'
    order by created_at
    limit 20
  loop
    perform public.notify_launch_waitlist_email_queued(r.id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke all on function public.process_queued_launch_waitlist_emails()
  from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job
where jobname = 'launch-waitlist-email-queue-5min';

select cron.schedule(
  'launch-waitlist-email-queue-5min',
  '*/5 * * * *',
  $$select public.process_queued_launch_waitlist_emails()$$
);

create or replace function public.join_launch_waitlist(
  p_name text,
  p_email text,
  p_interest text,
  p_consent boolean,
  p_website text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_id uuid;
  v_log_id uuid;
  v_label text;
begin
  -- Honeypot: bot mengisi field tersembunyi, balas sukses semu tanpa data.
  if btrim(coalesce(p_website, '')) <> '' then
    return jsonb_build_object('ok', true, 'already', false);
  end if;
  if char_length(v_name) not between 2 and 100 then
    raise exception 'Nama wajib diisi (2-100 karakter).';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_email) > 254 then
    raise exception 'Alamat email tidak valid.';
  end if;
  if p_interest not in ('sineas_cilik', 'sineas_muda', 'mentor') then
    raise exception 'Pilih minat yang tersedia.';
  end if;
  if coalesce(p_consent, false) is not true then
    raise exception 'Persetujuan untuk dihubungi wajib dicentang.';
  end if;

  insert into public.launch_waitlist (name, email, interest, consent)
  values (v_name, v_email, p_interest, true)
  on conflict (email) do nothing
  returning id into v_id;

  if v_id is null then
    return jsonb_build_object('ok', true, 'already', true);
  end if;

  v_label := case p_interest
    when 'sineas_cilik' then 'Sineas Cilik'
    when 'sineas_muda' then 'Sineas Muda'
    else 'Mentor Sineas'
  end;

  insert into public.notifications (user_id, kind, title, body, data)
  select
    p.id,
    'launch_waitlist',
    'Pendaftar daftar tunggu baru',
    v_name || ' menunggu peluncuran (' || v_label || '). Lihat di Admin > Pengaturan Sistem.',
    jsonb_build_object('waitlist_id', v_id, 'interest', p_interest)
  from public.profiles p
  where p.role = 'admin';

  insert into public.email_logs (
    user_id, event, template_key, recipient_email, status, metadata
  ) values (
    null,
    'launch_waitlist_' || v_id::text,
    'launch_waitlist',
    v_email,
    'queued',
    jsonb_build_object('waitlist_id', v_id, 'name', v_name, 'interest_label', v_label)
  )
  returning id into v_log_id;

  update public.launch_waitlist set email_log_id = v_log_id where id = v_id;
  perform public.notify_launch_waitlist_email_queued(v_log_id);

  return jsonb_build_object('ok', true, 'already', false);
end;
$$;

revoke all on function public.join_launch_waitlist(text, text, text, boolean, text) from public;
grant execute on function public.join_launch_waitlist(text, text, text, boolean, text)
  to anon, authenticated;

create or replace function public.get_launch_waitlist_count()
returns bigint
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not (public.is_admin() or public.is_founder()) then
    raise exception 'Hanya admin dan Founder yang dapat melihat jumlah daftar tunggu.';
  end if;
  return (select count(*) from public.launch_waitlist);
end;
$$;

revoke all on function public.get_launch_waitlist_count() from public, anon;
grant execute on function public.get_launch_waitlist_count() to authenticated;

create or replace function public.admin_list_launch_waitlist()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v jsonb;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat membuka daftar tunggu.';
  end if;
  select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb)
  into v
  from (
    select id, name, email, interest, consent, created_at
    from public.launch_waitlist
    order by created_at desc
    limit 1000
  ) x;
  return v;
end;
$$;

revoke all on function public.admin_list_launch_waitlist() from public, anon;
grant execute on function public.admin_list_launch_waitlist() to authenticated;
