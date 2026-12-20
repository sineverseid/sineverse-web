-- Migrasi 175: notifikasi Telegram satu grup internal Founder/Admin/Mentor.
-- Desain siap dipisah per peran: role_targets jsonb (default semua null =
-- pakai chat_id grup utama). Token bot TIDAK di database/kode: secret
-- Edge Function TELEGRAM_BOT_TOKEN. Pemicu pg_net memakai rahasia bersama
-- Vault 'notify_registration_secret' yang sama dengan migrasi 105.
-- Pesan tanpa data pribadi anak: Cilik hanya sebutan umum, Muda nama depan.

create extension if not exists pg_net;

create table if not exists public.telegram_notification_settings (
  id int primary key check (id = 1),
  chat_id text,
  enabled boolean not null default true,
  events jsonb not null default '{"pendaftaran":true,"daftar_tunggu":true,"tiket":true,"laporan":true,"tugas":true,"sertifikat":true,"ulasan":true}'::jsonb,
  role_targets jsonb not null default '{"founder":null,"admin":null,"mentor":null}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);
insert into public.telegram_notification_settings (id) values (1)
on conflict (id) do nothing;
alter table public.telegram_notification_settings enable row level security;
drop policy if exists "telegram_settings_read" on public.telegram_notification_settings;
create policy "telegram_settings_read" on public.telegram_notification_settings
  for select using (public.is_admin() or public.is_founder());
drop policy if exists "telegram_settings_founder_update" on public.telegram_notification_settings;
create policy "telegram_settings_founder_update" on public.telegram_notification_settings
  for update using (public.is_founder()) with check (public.is_founder());

create table if not exists public.telegram_notifications (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  dedupe_key text not null unique,
  title text not null,
  message text not null,
  url_path text not null default '/',
  status text not null default 'antre'
    check (status in ('antre','mengirim','terkirim','gagal','dilewati')),
  error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists telegram_notifications_created_idx
  on public.telegram_notifications (created_at desc);
alter table public.telegram_notifications enable row level security;
drop policy if exists "telegram_notifications_read" on public.telegram_notifications;
create policy "telegram_notifications_read" on public.telegram_notifications
  for select using (public.is_admin() or public.is_founder());

create or replace function public.enqueue_telegram_notification(
  p_event text, p_dedupe text, p_title text, p_message text, p_url text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid; v_secret text; v_enabled boolean; v_event_on boolean;
begin
  select enabled, coalesce((events ->> p_event)::boolean, true)
    into v_enabled, v_event_on
    from public.telegram_notification_settings where id = 1;
  insert into public.telegram_notifications
    (event_type, dedupe_key, title, message, url_path, status, error)
  values (p_event, p_dedupe, p_title, p_message, p_url,
    case when coalesce(v_enabled,true) and coalesce(v_event_on,true)
         then 'antre' else 'dilewati' end,
    case when coalesce(v_enabled,true) and coalesce(v_event_on,true)
         then null else 'dimatikan_di_pengaturan' end)
  on conflict (dedupe_key) do nothing
  returning id into v_id;
  if v_id is null then return null; end if;
  if not (coalesce(v_enabled,true) and coalesce(v_event_on,true)) then
    return v_id;
  end if;
  select decrypted_secret into v_secret from vault.decrypted_secrets
   where name = 'notify_registration_secret' limit 1;
  if v_secret is null then
    update public.telegram_notifications
       set error = 'notify_secret_missing' where id = v_id;
    return v_id;
  end if;
  perform net.http_post(
    url := 'https://twdnlfzorenqitiixher.supabase.co/functions/v1/telegram-notify',
    headers := jsonb_build_object('Content-Type','application/json',
      'x-notify-secret', v_secret),
    body := jsonb_build_object('notification_id', v_id),
    timeout_milliseconds := 15000);
  return v_id;
exception when others then
  -- Notifikasi tidak boleh menggagalkan aksi utama pengguna.
  update public.telegram_notifications
     set error = left(sqlerrm, 500) where id = v_id;
  return v_id;
end $$;

-- Sebutan aman: Cilik tanpa nama, Muda nama depan saja.
create or replace function public.telegram_student_label(p_user uuid)
returns text language plpgsql stable security definer set search_path = public as $$
declare v_name text; v_jenjang text;
begin
  select name, jenjang into v_name, v_jenjang from public.profiles where id = p_user;
  if v_jenjang = 'smp' then return 'Siswa Sineas Cilik'; end if;
  return coalesce(nullif(split_part(btrim(coalesce(v_name,'')), ' ', 1), ''), 'Siswa Sineas Muda');
end $$;

create or replace function public.tg_telegram_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role in ('siswa','mentor') then
    perform public.enqueue_telegram_notification('pendaftaran',
      'pendaftaran:' || new.id,
      'Pendaftaran baru',
      public.telegram_student_label(new.id) || ' baru bergabung sebagai ' ||
        case when new.role='mentor' then 'Mentor Sineas' else 'siswa' end || '.',
      '/admin');
  end if;
  return new;
end $$;
drop trigger if exists trg_telegram_profile on public.profiles;
create trigger trg_telegram_profile after insert on public.profiles
  for each row execute function public.tg_telegram_profile();

create or replace function public.tg_telegram_waitlist() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.enqueue_telegram_notification('daftar_tunggu',
    'daftar_tunggu:' || new.id, 'Daftar tunggu baru',
    'Satu orang masuk daftar tunggu (' ||
      case new.interest when 'sineas_cilik' then 'Sineas Cilik'
        when 'sineas_muda' then 'Sineas Muda' else 'Mentor' end || ').',
    '/admin/pengaturan');
  return new;
end $$;
drop trigger if exists trg_telegram_waitlist on public.launch_waitlist;
create trigger trg_telegram_waitlist after insert on public.launch_waitlist
  for each row execute function public.tg_telegram_waitlist();

create or replace function public.tg_telegram_ticket() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.enqueue_telegram_notification('tiket',
    'tiket:' || new.id, 'Tiket bantuan masuk',
    'Kategori ' || new.category || ', prioritas ' || new.priority ||
      '. Judul: ' || left(new.subject, 120),
    '/admin/tiket');
  return new;
end $$;
drop trigger if exists trg_telegram_ticket on public.support_tickets;
create trigger trg_telegram_ticket after insert on public.support_tickets
  for each row execute function public.tg_telegram_ticket();

create or replace function public.tg_telegram_report() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.enqueue_telegram_notification('laporan',
    'laporan:' || new.id, 'Laporan moderasi masuk',
    'Laporan baru untuk ' || new.target_type || ' menunggu ditinjau.',
    '/admin');
  return new;
end $$;
drop trigger if exists trg_telegram_report on public.moderation_reports;
create trigger trg_telegram_report after insert on public.moderation_reports
  for each row execute function public.tg_telegram_report();

create or replace function public.tg_telegram_submission() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_course text; v_lesson text;
begin
  select c.title, l.title into v_course, v_lesson
    from public.assignments a
    join public.lessons l on l.id = a.lesson_id
    join public.modules m on m.id = l.module_id
    join public.courses c on c.id = m.course_id
   where a.id = new.assignment_id;
  perform public.enqueue_telegram_notification('tugas',
    'tugas:' || new.id, 'Tugas terkumpul',
    public.telegram_student_label(new.user_id) || ' mengumpulkan tugas' ||
      coalesce(' ' || v_course, '') || coalesce(' — ' || v_lesson, '') ||
      '. Menunggu penilaian mentor.',
    '/mentor/penilaian');
  return new;
end $$;
drop trigger if exists trg_telegram_submission on public.submissions;
create trigger trg_telegram_submission after insert on public.submissions
  for each row execute function public.tg_telegram_submission();

create or replace function public.tg_telegram_certificate() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_course text;
begin
  select title into v_course from public.courses where id = new.course_id;
  perform public.enqueue_telegram_notification('sertifikat',
    'sertifikat:' || new.id, 'Sertifikat terbit',
    public.telegram_student_label(new.user_id) || ' menyelesaikan ' ||
      coalesce(v_course, 'kursus') || ', sertifikat terbit.',
    '/admin/sertifikat');
  return new;
end $$;
drop trigger if exists trg_telegram_certificate on public.certificates;
create trigger trg_telegram_certificate after insert on public.certificates
  for each row execute function public.tg_telegram_certificate();

create or replace function public.tg_telegram_review() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_course text;
begin
  select title into v_course from public.courses where id = new.course_id;
  perform public.enqueue_telegram_notification('ulasan',
    'ulasan:' || new.id, 'Ulasan kursus masuk',
    'Ulasan bintang ' || new.rating || ' untuk ' ||
      coalesce(v_course, 'kursus') || ' menunggu dipilih Admin.',
    '/admin/ulasan');
  return new;
end $$;
drop trigger if exists trg_telegram_review on public.course_reviews;
create trigger trg_telegram_review after insert on public.course_reviews
  for each row execute function public.tg_telegram_review();

-- Tombol uji dari halaman pengaturan (Founder/Admin).
create or replace function public.telegram_test_notification()
returns uuid language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_admin() or public.is_founder()) then
    raise exception 'Hanya Founder/Admin';
  end if;
  return public.enqueue_telegram_notification('uji',
    'uji:' || gen_random_uuid(), 'Notif uji SINEVERSE',
    'Halo, ini notifikasi uji dari SINEVERSE. Integrasi Telegram berjalan.',
    '/telegram-notifikasi');
end $$;
revoke all on function public.telegram_test_notification() from public, anon;
grant execute on function public.telegram_test_notification() to authenticated;
revoke all on function public.enqueue_telegram_notification(text,text,text,text,text)
  from public, anon, authenticated;
