-- 223: Buka pendaftaran Mentor Sineas saja (25 Des 2026).
-- Pendaftaran pelajar tetap mengikuti sakelar registration_open
-- (pra-launching = tertutup/waitlist). Jalur mentor mempunyai sakelar
-- sendiri agar calon mentor dapat membuat akun dan mengirim lamaran
-- lengkap sebelum launching, tanpa membuka pendaftaran siswa.

insert into public.platform_settings (key, value, updated_at)
values ('mentor_registration_open', 'true'::jsonb, now())
on conflict (key) do update
  set value = excluded.value,
      updated_at = excluded.updated_at;

-- Penanda jalur asal akun. Akun yang dibuat lewat jalur mentor selama
-- pendaftaran pelajar tertutup tidak boleh memakai akunnya untuk
-- enrollment siswa sebelum lamarannya disetujui / pendaftaran pelajar
-- dibuka. Akun lama bernilai null dan tidak terpengaruh.
alter table public.profiles
  add column if not exists registration_path text
  check (registration_path is null or registration_path in ('siswa', 'mentor'));

create or replace function public.get_mentor_registration_open()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.get_registration_open() or coalesce(
    (select (value #>> '{}')::boolean
       from public.platform_settings
      where key = 'mentor_registration_open'),
    false
  );
$$;

revoke all on function public.get_mentor_registration_open() from public;
grant execute on function public.get_mentor_registration_open()
  to anon, authenticated;

create or replace function public.get_registration_status()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'student', public.get_registration_open(),
    'mentor', public.get_mentor_registration_open()
  );
$$;

revoke all on function public.get_registration_status() from public;
grant execute on function public.get_registration_status()
  to anon, authenticated;

create or replace function public.set_mentor_registration_open(p_open boolean)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not (public.is_admin() or public.is_founder()) then
    raise exception 'Hanya admin atau Founder yang dapat mengubah status pendaftaran mentor.';
  end if;

  insert into public.platform_settings (key, value, updated_at, updated_by)
  values ('mentor_registration_open', to_jsonb(p_open), now(), auth.uid())
  on conflict (key) do update
    set value = excluded.value,
        updated_at = excluded.updated_at,
        updated_by = excluded.updated_by;

  insert into public.audit_log (actor_id, action, target_type, target_id, detail)
  values (
    auth.uid(),
    case when p_open then 'mentor_registration.opened'
         else 'mentor_registration.closed' end,
    'platform_settings',
    null,
    jsonb_build_object('mentor_registration_open', p_open)
  );

  return public.get_mentor_registration_open();
end;
$$;

revoke all on function public.set_mentor_registration_open(boolean)
  from public, anon;
grant execute on function public.set_mentor_registration_open(boolean)
  to authenticated;

-- Simpan jalur pendaftaran dari metadata signup ke profil.
-- Isi fungsi sama dengan migrasi 105, ditambah registration_path.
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
  v_registration_path text := nullif(v_meta ->> 'registration_path', '');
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
  if v_registration_path not in ('siswa', 'mentor') then
    v_registration_path := null;
  end if;
  insert into public.profiles
    (id, email, name, role, phone, city, birth_date, gender, address,
     school, kelas, interests, photo_url, jenjang, registration_path)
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
    v_jenjang,
    v_registration_path
  )
  on conflict (id) do nothing;
  return new;
end;
$function$;

-- Pengguna tidak boleh menghapus penanda jalur mentornya sendiri untuk
-- menghindari gerbang enrollment pra-launching.
create or replace function public.guard_registration_path()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.registration_path is distinct from old.registration_path
     and not (public.is_admin() or public.is_founder()) then
    raise exception 'Jalur pendaftaran tidak dapat diubah sendiri.';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_registration_path on public.profiles;
create trigger guard_registration_path
  before update of registration_path on public.profiles
  for each row execute function public.guard_registration_path();

-- Gerbang akun baru: pendaftaran pelajar tertutup tetap menolak signup
-- siswa/umum. Pengecualian hanya signup yang secara eksplisit memakai
-- jalur mentor saat sakelar mentor terbuka.
create or replace function public.guard_registration_closed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.get_registration_open() then
    return new;
  end if;

  if public.get_mentor_registration_open()
     and coalesce(new.raw_user_meta_data ->> 'registration_path', '') = 'mentor' then
    return new;
  end if;

  raise exception 'registration_closed: Pendaftaran pelajar belum dibuka. Silakan ikut daftar tunggu atau daftar sebagai Mentor Sineas.';
end;
$$;

drop trigger if exists guard_registration_closed on auth.users;
create trigger guard_registration_closed
  before insert on auth.users
  for each row execute function public.guard_registration_closed();

-- Lamaran mentor boleh masuk saat sakelar mentor terbuka, walaupun
-- pendaftaran pelajar masih tertutup.
create or replace function public.guard_mentor_application_closed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.get_mentor_registration_open()
     and not (public.is_admin() or public.is_founder()) then
    raise exception 'registration_closed: Pendaftaran Mentor Sineas belum dibuka. Silakan hubungi admin di admin@sineverse.online.';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_mentor_application_closed
  on public.mentor_applications;
create trigger guard_mentor_application_closed
  before insert on public.mentor_applications
  for each row execute function public.guard_mentor_application_closed();

-- Akun calon mentor pra-launching belum menjadi siswa: enrollment kursus
-- ditolak sampai pendaftaran pelajar dibuka atau role-nya berubah
-- menjadi mentor setelah lamaran disetujui.
create or replace function public.guard_mentor_applicant_enrollment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.get_registration_open()
     and not (public.is_admin() or public.is_founder())
     and exists (
       select 1
         from public.profiles p
        where p.id = new.user_id
          and p.registration_path = 'mentor'
          and p.role = 'siswa'
     ) then
    raise exception 'registration_closed: Akun calon mentor belum dapat mengikuti kursus siswa sebelum pendaftaran pelajar dibuka atau lamaran mentor disetujui.';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_mentor_applicant_enrollment
  on public.enrollments;
create trigger guard_mentor_applicant_enrollment
  before insert on public.enrollments
  for each row execute function public.guard_mentor_applicant_enrollment();
