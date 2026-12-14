-- 133: Webinar umum berbayar (15 Des 2026).
-- Publik tanpa akun: daftar nama/email/WhatsApp, pembayaran manual
-- dikonfirmasi admin, tautan masuk hanya dikirim admin lewat email setelah
-- pembayaran terkonfirmasi. Webinar gratis (harga 0) didukung.
-- Data peserta hanya admin (agregat untuk Founder), anti-duplikat email per
-- webinar, honeypot anti-spam, validasi server. Form untuk umum
-- dewasa/orang tua, bukan data anak.
-- Sertifikat acara peserta hadir masuk tabel certificates resmi
-- (type 'event', serial SVS-EVT) walau peserta tidak punya akun:
-- user_id boleh null khusus baris webinar (webinar_registration_id).

create extension if not exists pg_net;
create extension if not exists pg_cron;

create table if not exists public.webinars (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 3 and 160),
  speaker text not null default '' check (char_length(speaker) <= 160),
  description text not null default '' check (char_length(description) <= 4000),
  starts_at timestamptz not null,
  ends_at timestamptz,
  price_idr int not null default 0 check (price_idr >= 0),
  quota int check (quota is null or quota > 0),
  poster_url text check (poster_url is null or char_length(poster_url) <= 1000),
  join_url text check (join_url is null or char_length(join_url) <= 1000),
  status text not null default 'draft'
    check (status in ('draft', 'published', 'closed', 'cancelled')),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);

create table if not exists public.webinar_settings (
  id int primary key check (id = 1),
  payment_instructions text not null default
    'Instruksi pembayaran belum diatur admin. Hubungi admin@sineverse.online untuk info pembayaran.',
  updated_at timestamptz not null default now()
);
insert into public.webinar_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.webinar_registrations (
  id uuid primary key default gen_random_uuid(),
  webinar_id uuid not null references public.webinars (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 100),
  email text not null check (email = lower(btrim(email))),
  whatsapp text not null check (char_length(whatsapp) between 9 and 20),
  consent boolean not null default false check (consent),
  amount_idr int not null default 0 check (amount_idr >= 0),
  payment_status text not null default 'menunggu'
    check (payment_status in ('menunggu', 'terkonfirmasi', 'ditolak')),
  proof_note text not null default '' check (char_length(proof_note) <= 500),
  attended boolean not null default false,
  certificate_serial text,
  join_email_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (webinar_id, email)
);

create index if not exists webinar_registrations_webinar_idx
  on public.webinar_registrations (webinar_id, created_at desc);

alter table public.webinars enable row level security;
alter table public.webinar_settings enable row level security;
alter table public.webinar_registrations enable row level security;
revoke all on table public.webinars from public, anon, authenticated;
revoke all on table public.webinar_settings from public, anon, authenticated;
revoke all on table public.webinar_registrations from public, anon, authenticated;
grant all on table public.webinars to service_role;
grant all on table public.webinar_settings to service_role;
grant all on table public.webinar_registrations to service_role;

-- Sertifikat acara peserta webinar tanpa akun.
alter table public.certificates alter column user_id drop not null;
alter table public.certificates
  add column if not exists webinar_registration_id uuid
    references public.webinar_registrations (id) on delete set null;
create unique index if not exists certificates_one_valid_webinar
  on public.certificates (webinar_registration_id)
  where webinar_registration_id is not null and status = 'valid';

-- ---------------------------------------------------------------------------
-- Antrean email webinar (template 'webinar', Edge Function send-webinar-email)
-- ---------------------------------------------------------------------------
create or replace function public.notify_webinar_email_queued(p_log_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_secret text;
begin
  if p_log_id is null then return; end if;
  select decrypted_secret into v_secret
  from vault.decrypted_secrets
  where name = 'warning_queue_secret'
  limit 1;
  if v_secret is null or v_secret = '' then return; end if;
  begin
    perform net.http_post(
      url := 'https://twdnlfzorenqitiixher.supabase.co/functions/v1/send-webinar-email',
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
revoke all on function public.notify_webinar_email_queued(uuid)
  from public, anon, authenticated;

create or replace function public.process_queued_webinar_emails()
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
    where template_key = 'webinar'
      and status in ('queued', 'retrying')
      and attempts < 5
      and created_at < now() - interval '2 minutes'
    order by created_at
    limit 20
  loop
    perform public.notify_webinar_email_queued(r.id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.process_queued_webinar_emails()
  from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job
where jobname = 'webinar-email-queue-5min';
select cron.schedule(
  'webinar-email-queue-5min',
  '*/5 * * * *',
  $$select public.process_queued_webinar_emails()$$
);

create or replace function public.queue_webinar_email(
  p_registration_id uuid,
  p_kind text,
  p_extra jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reg record;
  v_log_id uuid;
begin
  select r.id, r.name, r.email, r.amount_idr, r.payment_status,
         w.title, w.speaker, w.starts_at, w.price_idr
  into v_reg
  from public.webinar_registrations r
  join public.webinars w on w.id = r.webinar_id
  where r.id = p_registration_id;
  if not found then raise exception 'pendaftaran webinar tidak ditemukan'; end if;

  insert into public.email_logs (
    user_id, event, template_key, recipient_email, status, metadata
  ) values (
    null,
    'webinar_' || p_kind || '_' || v_reg.id::text || '_' ||
      extract(epoch from clock_timestamp())::bigint::text,
    'webinar',
    v_reg.email,
    'queued',
    jsonb_build_object(
      'kind', p_kind,
      'registration_id', v_reg.id,
      'name', v_reg.name,
      'webinar_title', v_reg.title,
      'speaker', v_reg.speaker,
      'starts_at', v_reg.starts_at,
      'amount_idr', v_reg.amount_idr,
      'payment_status', v_reg.payment_status
    ) || coalesce(p_extra, '{}'::jsonb)
  )
  returning id into v_log_id;

  perform public.notify_webinar_email_queued(v_log_id);
  return v_log_id;
end;
$$;
revoke all on function public.queue_webinar_email(uuid, text, jsonb)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Publik
-- ---------------------------------------------------------------------------
create or replace function public.public_list_webinars()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v jsonb;
begin
  select coalesce(jsonb_agg(x order by x.starts_at), '[]'::jsonb)
  into v
  from (
    select w.id, w.title, w.speaker, w.description, w.starts_at, w.ends_at,
           w.price_idr, w.quota, w.poster_url, w.status,
           case when w.quota is null then null
                else greatest(w.quota - (
                  select count(*) from public.webinar_registrations r
                  where r.webinar_id = w.id and r.payment_status <> 'ditolak'
                ), 0)
           end as seats_left
    from public.webinars w
    where w.status = 'published'
      and w.starts_at > now() - interval '1 day'
    order by w.starts_at
    limit 50
  ) x;
  return v;
end;
$$;
revoke all on function public.public_list_webinars() from public;
grant execute on function public.public_list_webinars() to anon, authenticated;

create or replace function public.public_register_webinar(
  p_webinar_id uuid,
  p_name text,
  p_email text,
  p_whatsapp text,
  p_consent boolean,
  p_proof_note text default '',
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
  v_wa text := regexp_replace(coalesce(p_whatsapp, ''), '[^0-9+]', '', 'g');
  v_webinar record;
  v_existing record;
  v_id uuid;
  v_status text;
  v_instructions text;
begin
  if btrim(coalesce(p_website, '')) <> '' then
    return jsonb_build_object('ok', true, 'already', false);
  end if;
  if char_length(v_name) not between 2 and 100 then
    raise exception 'Nama wajib diisi (2-100 karakter).';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_email) > 254 then
    raise exception 'Alamat email tidak valid.';
  end if;
  if char_length(regexp_replace(v_wa, '\D', '', 'g')) not between 9 and 15 then
    raise exception 'Nomor WhatsApp tidak valid.';
  end if;
  if coalesce(p_consent, false) is not true then
    raise exception 'Persetujuan wajib dicentang.';
  end if;

  select * into v_webinar from public.webinars where id = p_webinar_id;
  if not found or v_webinar.status <> 'published' then
    raise exception 'Webinar tidak ditemukan atau pendaftaran belum dibuka.';
  end if;
  if v_webinar.starts_at <= now() then
    raise exception 'Webinar ini sudah dimulai atau selesai.';
  end if;

  select payment_instructions into v_instructions
  from public.webinar_settings where id = 1;

  select id, payment_status into v_existing
  from public.webinar_registrations
  where webinar_id = p_webinar_id and email = v_email;
  if found then
    return jsonb_build_object(
      'ok', true, 'already', true,
      'payment_status', v_existing.payment_status,
      'amount_idr', v_webinar.price_idr,
      'payment_instructions',
        case when v_webinar.price_idr > 0 then v_instructions else null end
    );
  end if;

  if v_webinar.quota is not null and (
    select count(*) from public.webinar_registrations
    where webinar_id = p_webinar_id and payment_status <> 'ditolak'
  ) >= v_webinar.quota then
    raise exception 'Kuota webinar sudah penuh.';
  end if;

  v_status := case when v_webinar.price_idr = 0 then 'terkonfirmasi' else 'menunggu' end;

  insert into public.webinar_registrations
    (webinar_id, name, email, whatsapp, consent, amount_idr, payment_status, proof_note)
  values
    (p_webinar_id, v_name, v_email, v_wa, true, v_webinar.price_idr, v_status,
     left(btrim(coalesce(p_proof_note, '')), 500))
  returning id into v_id;

  insert into public.notifications (user_id, kind, title, body, data)
  select p.id, 'webinar_registration', 'Pendaftar webinar baru',
    v_name || ' mendaftar webinar "' || v_webinar.title || '" (' ||
      case when v_webinar.price_idr = 0 then 'gratis'
           else 'menunggu konfirmasi pembayaran' end ||
      '). Lihat di Admin > Webinar.',
    jsonb_build_object('webinar_id', p_webinar_id, 'registration_id', v_id)
  from public.profiles p
  where p.role = 'admin';

  perform public.queue_webinar_email(v_id, 'registered',
    jsonb_build_object('payment_instructions',
      case when v_webinar.price_idr > 0 then v_instructions else null end));

  return jsonb_build_object(
    'ok', true, 'already', false,
    'payment_status', v_status,
    'amount_idr', v_webinar.price_idr,
    'payment_instructions',
      case when v_webinar.price_idr > 0 then v_instructions else null end
  );
end;
$$;
revoke all on function public.public_register_webinar(uuid, text, text, text, boolean, text, text) from public;
grant execute on function public.public_register_webinar(uuid, text, text, text, boolean, text, text)
  to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Admin
-- ---------------------------------------------------------------------------
create or replace function public.admin_list_webinars()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v jsonb;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat mengelola webinar.';
  end if;
  select coalesce(jsonb_agg(x order by x.starts_at desc), '[]'::jsonb)
  into v
  from (
    select w.*,
      (select count(*) from public.webinar_registrations r
        where r.webinar_id = w.id) as registrants,
      (select count(*) from public.webinar_registrations r
        where r.webinar_id = w.id and r.payment_status = 'menunggu') as waiting,
      (select count(*) from public.webinar_registrations r
        where r.webinar_id = w.id and r.payment_status = 'terkonfirmasi') as confirmed,
      (select count(*) from public.webinar_registrations r
        where r.webinar_id = w.id and r.attended) as attended_count,
      (select coalesce(sum(r.amount_idr), 0) from public.webinar_registrations r
        where r.webinar_id = w.id and r.payment_status = 'terkonfirmasi') as revenue_idr
    from public.webinars w
    order by w.starts_at desc
    limit 200
  ) x;
  return v;
end;
$$;
revoke all on function public.admin_list_webinars() from public, anon;
grant execute on function public.admin_list_webinars() to authenticated;

create or replace function public.admin_upsert_webinar(p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid := nullif(p_payload->>'id', '')::uuid;
  v_title text := btrim(coalesce(p_payload->>'title', ''));
  v_status text := coalesce(nullif(p_payload->>'status', ''), 'draft');
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat mengelola webinar.';
  end if;
  if char_length(v_title) not between 3 and 160 then
    raise exception 'Judul webinar wajib diisi (3-160 karakter).';
  end if;
  if v_status not in ('draft', 'published', 'closed', 'cancelled') then
    raise exception 'Status webinar tidak valid.';
  end if;
  if coalesce((p_payload->>'price_idr')::int, 0) < 0 then
    raise exception 'Harga tidak boleh negatif.';
  end if;

  if v_id is null then
    insert into public.webinars
      (title, speaker, description, starts_at, ends_at, price_idr, quota,
       poster_url, join_url, status, created_by)
    values
      (v_title,
       btrim(coalesce(p_payload->>'speaker', '')),
       coalesce(p_payload->>'description', ''),
       (p_payload->>'starts_at')::timestamptz,
       nullif(p_payload->>'ends_at', '')::timestamptz,
       coalesce((p_payload->>'price_idr')::int, 0),
       nullif(p_payload->>'quota', '')::int,
       nullif(btrim(coalesce(p_payload->>'poster_url', '')), ''),
       nullif(btrim(coalesce(p_payload->>'join_url', '')), ''),
       v_status, auth.uid())
    returning id into v_id;
  else
    update public.webinars set
      title = v_title,
      speaker = btrim(coalesce(p_payload->>'speaker', '')),
      description = coalesce(p_payload->>'description', ''),
      starts_at = (p_payload->>'starts_at')::timestamptz,
      ends_at = nullif(p_payload->>'ends_at', '')::timestamptz,
      price_idr = coalesce((p_payload->>'price_idr')::int, 0),
      quota = nullif(p_payload->>'quota', '')::int,
      poster_url = nullif(btrim(coalesce(p_payload->>'poster_url', '')), ''),
      join_url = nullif(btrim(coalesce(p_payload->>'join_url', '')), ''),
      status = v_status,
      updated_at = now()
    where id = v_id;
    if not found then raise exception 'Webinar tidak ditemukan.'; end if;
  end if;
  return v_id;
end;
$$;
revoke all on function public.admin_upsert_webinar(jsonb) from public, anon;
grant execute on function public.admin_upsert_webinar(jsonb) to authenticated;

create or replace function public.admin_webinar_settings(p_instructions text default null)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare v text;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat mengatur pembayaran webinar.';
  end if;
  if p_instructions is not null then
    update public.webinar_settings
    set payment_instructions = left(p_instructions, 2000), updated_at = now()
    where id = 1;
  end if;
  select payment_instructions into v from public.webinar_settings where id = 1;
  return v;
end;
$$;
revoke all on function public.admin_webinar_settings(text) from public, anon;
grant execute on function public.admin_webinar_settings(text) to authenticated;

create or replace function public.admin_list_webinar_registrations(p_webinar_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v jsonb;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat melihat peserta webinar.';
  end if;
  select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb)
  into v
  from (
    select id, webinar_id, name, email, whatsapp, amount_idr, payment_status,
           proof_note, attended, certificate_serial, join_email_sent_at, created_at
    from public.webinar_registrations
    where webinar_id = p_webinar_id
    order by created_at desc
    limit 2000
  ) x;
  return v;
end;
$$;
revoke all on function public.admin_list_webinar_registrations(uuid) from public, anon;
grant execute on function public.admin_list_webinar_registrations(uuid) to authenticated;

create or replace function public.admin_confirm_webinar_payment(
  p_registration_id uuid, p_approve boolean
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare v_status text;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat mengonfirmasi pembayaran.';
  end if;
  v_status := case when coalesce(p_approve, false) then 'terkonfirmasi' else 'ditolak' end;
  update public.webinar_registrations
  set payment_status = v_status, updated_at = now()
  where id = p_registration_id;
  if not found then raise exception 'Pendaftaran tidak ditemukan.'; end if;
  perform public.queue_webinar_email(p_registration_id,
    case when v_status = 'terkonfirmasi' then 'payment_confirmed' else 'payment_rejected' end);
  return v_status;
end;
$$;
revoke all on function public.admin_confirm_webinar_payment(uuid, boolean) from public, anon;
grant execute on function public.admin_confirm_webinar_payment(uuid, boolean) to authenticated;

create or replace function public.admin_send_webinar_join_link(p_registration_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reg record;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat mengirim tautan masuk.';
  end if;
  select r.payment_status, w.join_url into v_reg
  from public.webinar_registrations r
  join public.webinars w on w.id = r.webinar_id
  where r.id = p_registration_id;
  if not found then raise exception 'Pendaftaran tidak ditemukan.'; end if;
  if v_reg.payment_status <> 'terkonfirmasi' then
    raise exception 'Pembayaran belum terkonfirmasi, tautan masuk belum boleh dikirim.';
  end if;
  if coalesce(btrim(v_reg.join_url), '') = '' then
    raise exception 'Tautan masuk webinar belum diisi admin.';
  end if;
  perform public.queue_webinar_email(p_registration_id, 'join_link',
    jsonb_build_object('join_url', v_reg.join_url));
  update public.webinar_registrations
  set join_email_sent_at = now(), updated_at = now()
  where id = p_registration_id;
  return true;
end;
$$;
revoke all on function public.admin_send_webinar_join_link(uuid) from public, anon;
grant execute on function public.admin_send_webinar_join_link(uuid) to authenticated;

create or replace function public.admin_mark_webinar_attendance(
  p_registration_id uuid, p_attended boolean
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat menandai kehadiran webinar.';
  end if;
  update public.webinar_registrations
  set attended = coalesce(p_attended, false), updated_at = now()
  where id = p_registration_id;
  if not found then raise exception 'Pendaftaran tidak ditemukan.'; end if;
  return coalesce(p_attended, false);
end;
$$;
revoke all on function public.admin_mark_webinar_attendance(uuid, boolean) from public, anon;
grant execute on function public.admin_mark_webinar_attendance(uuid, boolean) to authenticated;

create or replace function public.admin_issue_webinar_certificate(p_registration_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reg record;
  v_existing text;
  v_seq int;
  v_serial text;
  v_year int := extract(year from now())::int;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat menerbitkan sertifikat webinar.';
  end if;
  select r.name, r.attended, r.payment_status, r.certificate_serial, w.title
  into v_reg
  from public.webinar_registrations r
  join public.webinars w on w.id = r.webinar_id
  where r.id = p_registration_id;
  if not found then raise exception 'Pendaftaran tidak ditemukan.'; end if;
  if v_reg.payment_status <> 'terkonfirmasi' then
    raise exception 'Pembayaran peserta belum terkonfirmasi.';
  end if;
  if not v_reg.attended then
    raise exception 'Peserta belum ditandai hadir.';
  end if;

  select serial into v_existing from public.certificates
  where webinar_registration_id = p_registration_id and status = 'valid'
  limit 1;
  if v_existing is not null then
    return v_existing;
  end if;

  insert into public.certificate_serial_counters (prefix, year, last_n)
  values ('SVS-EVT', v_year, 1)
  on conflict (prefix, year) do update
    set last_n = public.certificate_serial_counters.last_n + 1
  returning last_n into v_seq;
  v_serial := 'SVS-EVT-' || v_year::text || '-' || lpad(v_seq::text, 4, '0');

  insert into public.certificates
    (user_id, course_id, type, serial, verification_token_hash, issued_by,
     recipient_name_snapshot, program_name, achievement_description,
     webinar_registration_id)
  values
    (null, null, 'event', v_serial,
     encode(digest(gen_random_bytes(32), 'sha256'), 'hex'), auth.uid(),
     v_reg.name, v_reg.title,
     'Menghadiri webinar SINEVERSE untuk umum.', p_registration_id);

  update public.webinar_registrations
  set certificate_serial = v_serial, updated_at = now()
  where id = p_registration_id;

  perform public.queue_webinar_email(p_registration_id, 'certificate',
    jsonb_build_object('certificate_serial', v_serial));
  return v_serial;
end;
$$;
revoke all on function public.admin_issue_webinar_certificate(uuid) from public, anon;
grant execute on function public.admin_issue_webinar_certificate(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Founder: laporan agregat saja, hanya lihat
-- ---------------------------------------------------------------------------
create or replace function public.founder_webinar_report()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v jsonb;
begin
  if not (public.is_admin() or public.is_founder()) then
    raise exception 'Hanya admin dan Founder yang dapat melihat laporan webinar.';
  end if;
  select jsonb_build_object(
    'totals', jsonb_build_object(
      'webinars', (select count(*) from public.webinars),
      'published', (select count(*) from public.webinars where status = 'published'),
      'registrants', (select count(*) from public.webinar_registrations),
      'confirmed', (select count(*) from public.webinar_registrations
                     where payment_status = 'terkonfirmasi'),
      'waiting', (select count(*) from public.webinar_registrations
                   where payment_status = 'menunggu'),
      'attended', (select count(*) from public.webinar_registrations where attended),
      'revenue_idr', (select coalesce(sum(amount_idr), 0)
                       from public.webinar_registrations
                       where payment_status = 'terkonfirmasi'),
      'certificates', (select count(*) from public.webinar_registrations
                        where certificate_serial is not null)
    ),
    'rows', coalesce((
      select jsonb_agg(x order by x.starts_at desc)
      from (
        select w.id, w.title, w.speaker, w.starts_at, w.price_idr, w.status,
          (select count(*) from public.webinar_registrations r
            where r.webinar_id = w.id) as registrants,
          (select count(*) from public.webinar_registrations r
            where r.webinar_id = w.id and r.payment_status = 'terkonfirmasi') as confirmed,
          (select count(*) from public.webinar_registrations r
            where r.webinar_id = w.id and r.attended) as attended,
          (select coalesce(sum(r.amount_idr), 0) from public.webinar_registrations r
            where r.webinar_id = w.id and r.payment_status = 'terkonfirmasi') as revenue_idr
        from public.webinars w
        order by w.starts_at desc
        limit 100
      ) x
    ), '[]'::jsonb)
  ) into v;
  return v;
end;
$$;
revoke all on function public.founder_webinar_report() from public, anon;
grant execute on function public.founder_webinar_report() to authenticated;

-- Contoh draf, belum terbit publik sampai admin menerbitkan.
insert into public.webinars
  (title, speaker, description, starts_at, ends_at, price_idr, quota, status)
select
  '[CONTOH DRAF] Webinar: Membuat Film Pendek Pertama dengan HP',
  'Mentor Sineas',
  'Contoh draf webinar umum SINEVERSE. Ubah judul, pembicara, jadwal, harga, kuota, dan tautan masuk, lalu terbitkan dari Admin > Webinar.',
  now() + interval '30 days',
  now() + interval '30 days 2 hours',
  50000, 100, 'draft'
where not exists (
  select 1 from public.webinars where title like '[CONTOH DRAF] Webinar:%'
);
