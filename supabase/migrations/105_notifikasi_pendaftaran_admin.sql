-- Migrasi 105: email notifikasi admin setiap pendaftaran baru
-- (perintah Founder 12 Des 2026 21:39). Trigger database (bukan
-- frontend, tidak bisa dipalsukan untuk spam) -> antrean
-- registration_notifications -> pg_net -> Edge Function
-- notify-new-registration -> email ke sineverse.id@gmail.com.
-- Isi email tanpa data sensitif anak. Rahasia bersama disimpan di
-- Vault (nama 'notify_registration_secret') + secret fungsi
-- NOTIFY_SECRET; nilai rahasia TIDAK ada di file ini.

create extension if not exists pg_net;

create table if not exists public.registration_notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('siswa', 'mentor')),
  status text not null default 'antre'
    check (status in ('antre', 'mengirim', 'terkirim', 'gagal')),
  error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (profile_id, kind)
);
alter table public.registration_notifications enable row level security;
drop policy if exists "registration_notifications_admin_all"
  on public.registration_notifications;
create policy "registration_notifications_admin_all"
  on public.registration_notifications for all
  using (public.is_admin()) with check (public.is_admin());

-- handle_new_user: ikut menulis jenjang dari metadata pendaftaran
-- (divalidasi daftar nilai) supaya notifikasi + gerbang SMP benar
-- sejak profil dibuat. Field lain sama seperti versi live.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_interests text[] := null;
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_jenjang text := nullif(v_meta ->> 'jenjang', '');
begin
  if v_meta ? 'interests' then
    if jsonb_typeof(v_meta -> 'interests') = 'array' then
      select array_agg(trim(x)) into v_interests
      from jsonb_array_elements_text(v_meta -> 'interests') as x
      where trim(x) <> '';
    elsif jsonb_typeof(v_meta -> 'interests') = 'string' then
      select array_agg(trim(x)) into v_interests
      from unnest(string_to_array(v_meta ->> 'interests', ',')) as x
      where trim(x) <> '';
    end if;
  end if;
  if v_jenjang not in ('smp', 'sma', 'smk') then
    v_jenjang := null;
  end if;
  insert into public.profiles
    (id, email, name, role, phone, city, birth_date, gender, address,
     school, kelas, interests, photo_url, jenjang)
  values (
    new.id,
    new.email,
    coalesce(v_meta ->> 'name', split_part(new.email, '@', 1)),
    'siswa',
    nullif(v_meta ->> 'phone', ''),
    nullif(v_meta ->> 'city', ''),
    nullif(v_meta ->> 'birth_date', '')::date,
    nullif(v_meta ->> 'gender', ''),
    nullif(v_meta ->> 'address', ''),
    nullif(v_meta ->> 'school', ''),
    nullif(v_meta ->> 'kelas', ''),
    v_interests,
    nullif(v_meta ->> 'photo_url', ''),
    v_jenjang
  )
  on conflict (id) do nothing;
  return new;
end;
$function$;

create or replace function public.enqueue_registration_notification(
  p_profile_id uuid,
  p_kind text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_secret text;
begin
  insert into public.registration_notifications (profile_id, kind)
  values (p_profile_id, p_kind)
  on conflict (profile_id, kind) do nothing
  returning id into v_id;
  if v_id is null then
    return;
  end if;
  select decrypted_secret into v_secret
  from vault.decrypted_secrets
  where name = 'notify_registration_secret'
  limit 1;
  if v_secret is null then
    update public.registration_notifications
    set status = 'gagal', error = 'notify_secret_missing'
    where id = v_id;
    return;
  end if;
  perform net.http_post(
    url := 'https://twdnlfzorenqitiixher.supabase.co/functions/v1/notify-new-registration',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-notify-secret', v_secret
    ),
    body := jsonb_build_object('notification_id', v_id),
    timeout_milliseconds := 15000
  );
exception when others then
  -- Notifikasi tidak boleh menggagalkan pendaftaran.
  update public.registration_notifications
  set status = 'gagal', error = left(sqlerrm, 500)
  where id = v_id;
end;
$$;

create or replace function public.notify_new_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role in ('siswa', 'mentor') then
    perform public.enqueue_registration_notification(new.id, 'siswa');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notify_new_profile on public.profiles;
create trigger trg_notify_new_profile
  after insert on public.profiles
  for each row execute function public.notify_new_profile();

create or replace function public.notify_new_mentor_application()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.enqueue_registration_notification(new.user_id, 'mentor');
  return new;
end;
$$;

drop trigger if exists trg_notify_new_mentor_application
  on public.mentor_applications;
create trigger trg_notify_new_mentor_application
  after insert on public.mentor_applications
  for each row execute function public.notify_new_mentor_application();
