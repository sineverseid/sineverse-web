-- 130: Tutup pendaftaran publik pra-launching (14 Des 2026).
-- Sakelar registration_open=false: server menolak akun baru dan lamaran
-- mentor baru. Akun lama tetap login; tautan persetujuan orang tua tidak
-- disentuh. Admin/Founder membuka lagi lewat set_registration_open(true)
-- (panel Admin > Pengaturan Sistem / Menu Founder > Pengaturan).

create table if not exists public.platform_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);

alter table public.platform_settings enable row level security;
-- Tanpa policy publik: dibaca/ditulis hanya lewat RPC di bawah.

insert into public.platform_settings (key, value)
values ('registration_open', 'false'::jsonb)
on conflict (key) do nothing;

create or replace function public.get_registration_open()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select (value #>> '{}')::boolean
       from public.platform_settings
      where key = 'registration_open'),
    false
  );
$$;

revoke all on function public.get_registration_open() from public;
grant execute on function public.get_registration_open() to anon, authenticated;

create or replace function public.set_registration_open(p_open boolean)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not (public.is_admin() or public.is_founder()) then
    raise exception 'Hanya admin atau Founder yang dapat mengubah status pendaftaran.';
  end if;

  insert into public.platform_settings (key, value, updated_at, updated_by)
  values ('registration_open', to_jsonb(p_open), now(), auth.uid())
  on conflict (key) do update
    set value = excluded.value,
        updated_at = excluded.updated_at,
        updated_by = excluded.updated_by;

  insert into public.audit_log (actor_id, action, target_type, target_id, detail)
  values (
    auth.uid(),
    case when p_open then 'registration.opened' else 'registration.closed' end,
    'platform_settings',
    null,
    jsonb_build_object('registration_open', p_open)
  );

  return p_open;
end;
$$;

revoke all on function public.set_registration_open(boolean) from public, anon;
grant execute on function public.set_registration_open(boolean) to authenticated;

-- Gerbang akun baru di server (bukan hanya UI): insert auth.users ditolak
-- selama pendaftaran ditutup, termasuk signup langsung lewat API/OAuth
-- pertama kali. Login akun lama tidak melewati trigger ini.
create or replace function public.guard_registration_closed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.get_registration_open() then
    raise exception 'registration_closed: Platform masih dalam tahap pengembangan. Pendaftaran belum dibuka. Silakan hubungi admin di admin@sineverse.online.';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_registration_closed on auth.users;
create trigger guard_registration_closed
  before insert on auth.users
  for each row execute function public.guard_registration_closed();

-- Lamaran mentor baru juga ditolak selama ditutup (admin/Founder tetap bisa
-- mencatat manual bila perlu).
create or replace function public.guard_mentor_application_closed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.get_registration_open()
     and not (public.is_admin() or public.is_founder()) then
    raise exception 'registration_closed: Platform masih dalam tahap pengembangan. Pendaftaran belum dibuka. Silakan hubungi admin di admin@sineverse.online.';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_mentor_application_closed on public.mentor_applications;
create trigger guard_mentor_application_closed
  before insert on public.mentor_applications
  for each row execute function public.guard_mentor_application_closed();
