-- SINEVERSE migrasi 091 — Fase 2 jalur SMP: keamanan anak +
-- persetujuan orang tua/wali.
--
-- Konteks: satu platform dua jenjang (SMP terpisah dari SMA/SMK),
-- target launching 1 Jan 2027, tanpa maskot. Prasyarat: migrasi 089
-- dan 090 (penanda jenjang) diterapkan lebih dulu. Migrasi ini BELUM
-- diterapkan otomatis — Founder/parent menjalankannya di Supabase
-- SQL Editor setelah 089 + 090. Kode Fase 2 aman terdeploy sebelum
-- migrasi ini: query tabel/kolom baru menurun aman dan alur SMA/SMK
-- tidak berubah.
--
-- Dasar regulasi (riset 12 Des 2026):
--   * PP TUNAS 17/2025 Pasal 21: anak 13-<16 hanya boleh berakun pada
--     layanan berprofil risiko rendah dengan persetujuan orang tua;
--     <13 hanya layanan khusus anak risiko rendah + persetujuan
--     orang tua. Jalur SMP dirancang risiko rendah: tanpa DM, tanpa
--     kontak antar-sekolah, komunitas tertutup per sekolah, komentar
--     pra-moderasi, etalase publik hanya opt-in berlapis.
--   * UU PDP Pasal 25: pemrosesan data anak wajib persetujuan orang
--     tua/wali. Guru pendamping TIDAK menggantikan persetujuan itu.
--
-- Keputusan desain kunci:
--   1. Akun siswa SMP berstatus menunggu sampai persetujuan akun
--      disetujui orang tua/wali. Sebelum itu siswa SMP tidak bisa
--      mengambil kursus, masuk komunitas, berkomentar, atau tampil
--      di etalase (paling aman; materi pun menunggu persetujuan).
--   2. Token tautan persetujuan hanya disimpan sebagai hash SHA-256.
--      Token mentah dibuat Edge Function send-parent-consent-email
--      (service role) dan dikirim ke email orang tua — tidak pernah
--      dikembalikan ke client siswa, supaya siswa tidak bisa
--      menyetujui sendiri. Keputusan setuju/tolak sekali pakai
--      (tautan keputusan kedaluwarsa 14 hari); tautan yang sama tetap
--      bisa dipakai orang tua untuk MENARIK persetujuan sampai
--      manage_expires_at (365 hari). Admin bisa memutar token baru
--      (RPC admin) untuk pengiriman manual bila email gagal.
--   3. Guru pendamping = profil mentor yang ditandai sekolah
--      dampingan di guardian_teachers dan diverifikasi admin. Bukan
--      sistem peran baru. Guru pendamping melihat siswa sekolahnya
--      dan memoderasi komunitas sekolahnya.
--   4. Komunitas SMP = satu komunitas tertutup per sekolah
--      (communities.school_id + is_smp_school_community). Siswa SMP
--      dikeluarkan dari ruang resmi campuran dan komunitas lain.
--      Postingan/balasan/diskusi pelajaran siswa SMP masuk antrean
--      pra-moderasi (moderation_status='menunggu') sebelum tampil —
--      pola moderasi lama (sembunyikan + lapor) tetap berlaku untuk
--      konten yang sudah tampil.
--   5. Karya SMP default tidak tampil publik. Tampil publik butuh
--      opt-in siswa per karya + persetujuan orang tua scope
--      'tampil_publik' untuk karya itu + pernyataan semua anak yang
--      muncul sudah berizin (all_children_consented). RLS etalase
--      (termasuk anon) menegakkannya, bukan hanya UI.
--   6. Tidak ada DM untuk SMP: chat proyek ditutup untuk siswa SMP
--      di RLS (fitur pesan pribadi memang tidak ada di platform;
--      chat proyek adalah satu-satunya ruang pesan kelompok yang
--      bisa berisi kontak bebas, jadi dimatikan untuk jenjang SMP).
--
-- Idempotent-aman sejauh praktis: create table if not exists,
-- add column if not exists, policy drop-lalu-buat, trigger
-- drop-lalu-buat. Tidak menghapus data selain keanggotaan komunitas
-- siswa SMP di ruang campuran (memang harus tertutup).
-- Tidak ada backslash literal di file ini (jalur paste browser).

-- ---------------------------------------------------------------------------
-- 1. Tabel baru
-- ---------------------------------------------------------------------------

create table if not exists public.parent_consents (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  -- null untuk scope 'akun'; terisi untuk scope 'tampil_publik'.
  film_id uuid references public.films (id) on delete cascade,
  scope text not null check (scope in ('akun', 'tampil_publik')),
  guardian_name text not null,
  guardian_relation text not null,
  guardian_email text not null,
  guardian_phone text,
  policy_version text not null default '2026-12-12',
  status text not null default 'menunggu'
    check (status in ('menunggu', 'disetujui', 'ditolak', 'dicabut', 'kedaluwarsa')),
  -- Pernyataan siswa bahwa semua anak yang muncul/terdengar di karya
  -- sudah berizin (hanya relevan scope tampil_publik).
  all_children_consented boolean not null default false,
  student_opt_in_at timestamptz,
  token_hash text,
  token_expires_at timestamptz,
  manage_expires_at timestamptz,
  email_status text not null default 'belum_dikirim'
    check (email_status in ('belum_dikirim', 'terkirim', 'gagal')),
  email_sent_at timestamptz,
  email_error text,
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  revoked_at timestamptz,
  decision_note text,
  created_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  check (
    (scope = 'akun' and film_id is null)
    or (scope = 'tampil_publik' and film_id is not null)
  )
);

-- Satu persetujuan aktif (menunggu/disetujui) per siswa untuk akun,
-- dan per karya untuk tampil publik.
create unique index if not exists parent_consents_active_account_idx
  on public.parent_consents (student_id)
  where scope = 'akun' and status in ('menunggu', 'disetujui');
create unique index if not exists parent_consents_active_film_idx
  on public.parent_consents (film_id)
  where scope = 'tampil_publik' and status in ('menunggu', 'disetujui');
create index if not exists parent_consents_student_idx
  on public.parent_consents (student_id, scope, status);
create index if not exists parent_consents_token_hash_idx
  on public.parent_consents (token_hash)
  where token_hash is not null;

create table if not exists public.parent_consent_events (
  id uuid primary key default gen_random_uuid(),
  consent_id uuid not null references public.parent_consents (id) on delete cascade,
  event text not null
    check (event in ('diminta', 'email_dikirim', 'email_gagal', 'disetujui',
                     'ditolak', 'dicabut_orang_tua', 'dicabut_admin',
                     'token_diputar_admin')),
  actor_id uuid references public.profiles (id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists parent_consent_events_consent_idx
  on public.parent_consent_events (consent_id, created_at);

create table if not exists public.guardian_teachers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  school_id uuid not null references public.schools (id) on delete cascade,
  status text not null default 'menunggu'
    check (status in ('menunggu', 'disetujui', 'ditolak', 'dicabut')),
  note text,
  requested_by uuid references public.profiles (id) on delete set null,
  verified_by uuid references public.profiles (id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, school_id)
);
create index if not exists guardian_teachers_school_idx
  on public.guardian_teachers (school_id, status);
create index if not exists guardian_teachers_profile_idx
  on public.guardian_teachers (profile_id, status);

-- Komunitas sekolah SMP: satu per sekolah, tertutup.
alter table public.communities
  add column if not exists school_id uuid references public.schools (id) on delete set null,
  add column if not exists jenjang text,
  add column if not exists is_smp_school_community boolean not null default false;
create unique index if not exists communities_one_smp_school_idx
  on public.communities (school_id)
  where is_smp_school_community and school_id is not null;

-- Pra-moderasi komentar SMP.
alter table public.community_posts
  add column if not exists moderation_status text not null default 'disetujui',
  add column if not exists moderated_by uuid references public.profiles (id) on delete set null,
  add column if not exists moderated_at timestamptz,
  add column if not exists moderation_note text;
alter table public.community_post_replies
  add column if not exists moderation_status text not null default 'disetujui',
  add column if not exists moderated_by uuid references public.profiles (id) on delete set null,
  add column if not exists moderated_at timestamptz,
  add column if not exists moderation_note text;
alter table public.discussions
  add column if not exists moderation_status text not null default 'disetujui',
  add column if not exists moderated_by uuid references public.profiles (id) on delete set null,
  add column if not exists moderated_at timestamptz,
  add column if not exists moderation_note text;
alter table public.films
  add column if not exists is_hidden boolean not null default false,
  add column if not exists hidden_by uuid references public.profiles (id) on delete set null,
  add column if not exists hidden_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'community_posts_moderation_status_check') then
    alter table public.community_posts
      add constraint community_posts_moderation_status_check
      check (moderation_status in ('menunggu', 'disetujui', 'ditolak'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'community_post_replies_moderation_status_check') then
    alter table public.community_post_replies
      add constraint community_post_replies_moderation_status_check
      check (moderation_status in ('menunggu', 'disetujui', 'ditolak'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'discussions_moderation_status_check') then
    alter table public.discussions
      add constraint discussions_moderation_status_check
      check (moderation_status in ('menunggu', 'disetujui', 'ditolak'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'communities_jenjang_check') then
    alter table public.communities
      add constraint communities_jenjang_check
      check (jenjang is null or jenjang in ('smp', 'sma', 'smk'));
  end if;
end $$;

-- Tindakan moderasi baru untuk antrean SMP.
alter table public.moderation_actions
  drop constraint if exists moderation_actions_action_check;
alter table public.moderation_actions
  add constraint moderation_actions_action_check
  check (action in (
    'hapus_pesan', 'sembunyikan', 'tampilkan_kembali',
    'peringatan', 'blokir', 'buka_blokir',
    'setujui_komentar', 'tolak_komentar', 'hapus_konten'
  ));

alter table public.parent_consents enable row level security;
alter table public.parent_consent_events enable row level security;
alter table public.guardian_teachers enable row level security;

-- ---------------------------------------------------------------------------
-- 2. Helper (security definer, pola is_admin)
-- ---------------------------------------------------------------------------

create or replace function public.is_smp_student(p_user_id uuid default auth.uid())
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = p_user_id and role = 'siswa' and jenjang = 'smp'
  );
$$;

create or replace function public.has_parent_consent(
  p_student_id uuid,
  p_scope text,
  p_film_id uuid default null
)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.parent_consents
    where student_id = p_student_id
      and scope = p_scope
      and status = 'disetujui'
      and (p_scope = 'akun' or film_id = p_film_id)
      and (p_scope = 'akun' or all_children_consented)
  );
$$;

/** Akun SMP aktif = persetujuan akun disetujui. Bukan SMP selalu true
 *  (alur SMA/SMK/mentor/admin tidak berubah). */
create or replace function public.smp_account_active(p_user_id uuid default auth.uid())
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select case
    when public.is_smp_student(p_user_id)
      then public.has_parent_consent(p_user_id, 'akun')
    else true
  end;
$$;

create or replace function public.profile_school_id(p_user_id uuid)
returns uuid
language sql
security definer
stable
set search_path = public
as $$
  select school_id from public.profiles where id = p_user_id;
$$;

create or replace function public.is_guardian_teacher(
  p_school_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select p_school_id is not null and exists (
    select 1 from public.guardian_teachers
    where school_id = p_school_id
      and profile_id = p_user_id
      and status = 'disetujui'
  );
$$;

create or replace function public.can_moderate_smp_school(p_school_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.is_admin() or public.is_guardian_teacher(p_school_id);
$$;

/** Bolehkan pemanggil mengakses komunitas ini?
 *  Komunitas sekolah SMP: hanya siswa SMP sekolah yang sama yang
 *  persetujuannya disetujui, guru pendamping sekolah itu, admin.
 *  Siswa SMP tidak boleh mengakses komunitas lain apa pun.
 *  Selain itu perilaku lama: komunitas disetujui / pembuat / anggota. */
create or replace function public.can_access_community(p_community_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.communities c
    where c.id = p_community_id
      and (
        public.is_admin()
        or (
          c.is_smp_school_community
          and (
            public.is_guardian_teacher(c.school_id)
            or (
              public.is_smp_student()
              and public.profile_school_id(auth.uid()) = c.school_id
              and public.has_parent_consent(auth.uid(), 'akun')
            )
          )
        )
        or (
          not c.is_smp_school_community
          and not public.is_smp_student()
          and (
            c.is_approved
            or c.created_by = auth.uid()
            or public.is_community_member(c.id)
          )
        )
      )
  );
$$;

create or replace function public.consent_token_hash(p_token text)
returns text
language sql
immutable
as $$
  select encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
$$;

grant execute on function public.is_smp_student(uuid) to authenticated;
grant execute on function public.has_parent_consent(uuid, text, uuid) to authenticated;
grant execute on function public.smp_account_active(uuid) to authenticated;
grant execute on function public.is_guardian_teacher(uuid, uuid) to authenticated;
grant execute on function public.can_moderate_smp_school(uuid) to authenticated;
grant execute on function public.can_access_community(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. RPC persetujuan orang tua
-- ---------------------------------------------------------------------------

/** Minta / perbarui permintaan persetujuan. Pemanggil: siswa pemilik
 *  atau admin. Mengembalikan id persetujuan SAJA — token dibuat dan
 *  dikirim Edge Function, tidak pernah sampai ke client siswa. */
create or replace function public.request_parent_consent(
  p_student_id uuid,
  p_scope text,
  p_guardian_name text,
  p_guardian_relation text,
  p_guardian_email text,
  p_guardian_phone text default null,
  p_film_id uuid default null,
  p_all_children_consented boolean default false,
  p_policy_version text default '2026-12-12'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_status text;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;
  if auth.uid() <> p_student_id and not public.is_admin() then
    raise exception 'Hanya siswa pemilik akun atau admin yang bisa meminta persetujuan.';
  end if;
  if p_scope not in ('akun', 'tampil_publik') then
    raise exception 'Cakupan persetujuan tidak dikenal.';
  end if;
  if btrim(coalesce(p_guardian_name, '')) = ''
     or btrim(coalesce(p_guardian_relation, '')) = ''
     or position('@' in coalesce(p_guardian_email, '')) = 0 then
    raise exception 'Nama, hubungan, dan email orang tua/wali wajib diisi dengan benar.';
  end if;
  if p_scope = 'tampil_publik' then
    if p_film_id is null or not p_all_children_consented then
      raise exception 'Izin tampil publik butuh karya dan pernyataan semua anak yang muncul sudah berizin.';
    end if;
    if not exists (
      select 1 from public.films
      where id = p_film_id and owner_id = p_student_id
    ) then
      raise exception 'Karya tidak ditemukan atau bukan milik siswa ini.';
    end if;
  end if;

  select id, status into v_id, v_status
  from public.parent_consents
  where student_id = p_student_id
    and scope = p_scope
    and (p_scope = 'akun' or film_id = p_film_id)
    and status in ('menunggu', 'disetujui')
  order by requested_at desc
  limit 1;

  if v_id is not null and v_status = 'disetujui' then
    return v_id;
  end if;

  if v_id is null then
    insert into public.parent_consents (
      student_id, film_id, scope, guardian_name, guardian_relation,
      guardian_email, guardian_phone, policy_version,
      all_children_consented, student_opt_in_at, created_by
    ) values (
      p_student_id, p_film_id, p_scope, btrim(p_guardian_name),
      btrim(p_guardian_relation), lower(btrim(p_guardian_email)),
      nullif(btrim(coalesce(p_guardian_phone, '')), ''),
      coalesce(nullif(btrim(coalesce(p_policy_version, '')), ''), '2026-12-12'),
      p_all_children_consented, now(), auth.uid()
    )
    returning id into v_id;
  else
    update public.parent_consents
    set guardian_name = btrim(p_guardian_name),
        guardian_relation = btrim(p_guardian_relation),
        guardian_email = lower(btrim(p_guardian_email)),
        guardian_phone = nullif(btrim(coalesce(p_guardian_phone, '')), ''),
        policy_version = coalesce(nullif(btrim(coalesce(p_policy_version, '')), ''), policy_version),
        all_children_consented = p_all_children_consented,
        student_opt_in_at = now(),
        requested_at = now(),
        email_status = 'belum_dikirim',
        email_error = null,
        updated_at = now()
    where id = v_id;
  end if;

  insert into public.parent_consent_events (consent_id, event, actor_id)
  values (v_id, 'diminta', auth.uid());
  return v_id;
end;
$$;

grant execute on function public.request_parent_consent(uuid, text, text, text, text, text, uuid, boolean, text)
  to authenticated;

/** Ringkasan persetujuan untuk halaman publik orang tua (tanpa login).
 *  Hanya data minimum: nama siswa, sekolah, cakupan, judul karya. */
create or replace function public.get_parent_consent_by_token(p_token text)
returns table (
  consent_id uuid,
  scope text,
  status text,
  guardian_name text,
  student_name text,
  school_name text,
  film_title text,
  policy_version text,
  token_expires_at timestamptz,
  manage_expires_at timestamptz,
  decided_at timestamptz
)
language sql
security definer
stable
set search_path = public
as $$
  select pc.id, pc.scope, pc.status, pc.guardian_name,
         p.name, s.name, f.title, pc.policy_version,
         pc.token_expires_at, pc.manage_expires_at, pc.decided_at
  from public.parent_consents pc
  join public.profiles p on p.id = pc.student_id
  left join public.schools s on s.id = p.school_id
  left join public.films f on f.id = pc.film_id
  where pc.token_hash = public.consent_token_hash(p_token)
    and pc.manage_expires_at > now()
  limit 1;
$$;

grant execute on function public.get_parent_consent_by_token(text) to anon, authenticated;

/** Keputusan orang tua: setuju / tolak. Sekali pakai — hanya dari
 *  status menunggu dan sebelum token_expires_at. */
create or replace function public.decide_parent_consent(
  p_token text,
  p_decision text
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.parent_consents%rowtype;
begin
  if p_decision not in ('disetujui', 'ditolak') then
    raise exception 'Keputusan harus disetujui atau ditolak.';
  end if;
  select * into v_row
  from public.parent_consents
  where token_hash = public.consent_token_hash(p_token)
  for update;
  if not found then
    raise exception 'Tautan persetujuan tidak ditemukan.';
  end if;
  if v_row.status <> 'menunggu' then
    raise exception 'Persetujuan ini sudah diputuskan sebelumnya.';
  end if;
  if v_row.token_expires_at is null or v_row.token_expires_at <= now() then
    update public.parent_consents
    set status = 'kedaluwarsa', updated_at = now()
    where id = v_row.id;
    raise exception 'Tautan persetujuan sudah kedaluwarsa. Minta tautan baru lewat siswa atau admin.';
  end if;

  update public.parent_consents
  set status = p_decision, decided_at = now(), updated_at = now()
  where id = v_row.id;
  insert into public.parent_consent_events (consent_id, event)
  values (v_row.id, p_decision);
  return p_decision;
end;
$$;

grant execute on function public.decide_parent_consent(text, text) to anon, authenticated;

/** Tarik persetujuan lewat tautan yang sama (orang tua). */
create or replace function public.revoke_parent_consent_by_token(p_token text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.parent_consents%rowtype;
begin
  select * into v_row
  from public.parent_consents
  where token_hash = public.consent_token_hash(p_token)
  for update;
  if not found then
    raise exception 'Tautan persetujuan tidak ditemukan.';
  end if;
  if v_row.manage_expires_at is null or v_row.manage_expires_at <= now() then
    raise exception 'Tautan pengelolaan persetujuan sudah kedaluwarsa. Hubungi pengelola SINEVERSE.';
  end if;
  if v_row.status = 'dicabut' then
    return 'dicabut';
  end if;
  update public.parent_consents
  set status = 'dicabut', revoked_at = now(), updated_at = now()
  where id = v_row.id;
  insert into public.parent_consent_events (consent_id, event)
  values (v_row.id, 'dicabut_orang_tua');
  return 'dicabut';
end;
$$;

grant execute on function public.revoke_parent_consent_by_token(text) to anon, authenticated;

/** Admin: tarik persetujuan. */
create or replace function public.admin_revoke_parent_consent(p_consent_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang bisa menarik persetujuan dari panel.';
  end if;
  update public.parent_consents
  set status = 'dicabut', revoked_at = now(), updated_at = now()
  where id = p_consent_id and status <> 'dicabut';
  if not found then
    raise exception 'Persetujuan tidak ditemukan atau sudah dicabut.';
  end if;
  insert into public.parent_consent_events (consent_id, event, actor_id)
  values (p_consent_id, 'dicabut_admin', auth.uid());
end;
$$;

grant execute on function public.admin_revoke_parent_consent(uuid) to authenticated;

/** Admin: putar token baru dan kembalikan token mentah SEKALI untuk
 *  pengiriman manual (mis. email gagal). Hanya admin — siswa tidak
 *  pernah menerima token. */
create or replace function public.admin_rotate_consent_token(p_consent_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token text;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang bisa membuat tautan persetujuan manual.';
  end if;
  v_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  update public.parent_consents
  set token_hash = public.consent_token_hash(v_token),
      token_expires_at = now() + interval '14 days',
      manage_expires_at = now() + interval '365 days',
      status = case when status = 'kedaluwarsa' then 'menunggu' else status end,
      updated_at = now()
  where id = p_consent_id and status in ('menunggu', 'kedaluwarsa', 'disetujui');
  if not found then
    raise exception 'Persetujuan tidak ditemukan atau statusnya tidak bisa diberi tautan baru.';
  end if;
  insert into public.parent_consent_events (consent_id, event, actor_id)
  values (p_consent_id, 'token_diputar_admin', auth.uid());
  return v_token;
end;
$$;

grant execute on function public.admin_rotate_consent_token(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. RLS tabel baru
-- ---------------------------------------------------------------------------

drop policy if exists "parent_consents_select_own_or_admin" on public.parent_consents;
create policy "parent_consents_select_own_or_admin"
  on public.parent_consents for select to authenticated
  using (student_id = auth.uid() or public.is_admin());
-- Tulis hanya lewat RPC security definer / Edge Function service role.
drop policy if exists "parent_consents_admin_all" on public.parent_consents;
create policy "parent_consents_admin_all"
  on public.parent_consents for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "parent_consent_events_select_admin" on public.parent_consent_events;
create policy "parent_consent_events_select_admin"
  on public.parent_consent_events for select to authenticated
  using (public.is_admin());

drop policy if exists "guardian_teachers_select_own_or_admin" on public.guardian_teachers;
create policy "guardian_teachers_select_own_or_admin"
  on public.guardian_teachers for select to authenticated
  using (profile_id = auth.uid() or public.is_admin());
-- Mentor mengajukan diri sebagai guru pendamping (status menunggu);
-- verifikasi hanya admin (kebijakan admin_all + trigger di bawah).
drop policy if exists "guardian_teachers_insert_own" on public.guardian_teachers;
create policy "guardian_teachers_insert_own"
  on public.guardian_teachers for insert to authenticated
  with check (
    profile_id = auth.uid()
    and requested_by = auth.uid()
    and status = 'menunggu'
    and exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'mentor'
    )
  );
drop policy if exists "guardian_teachers_admin_all" on public.guardian_teachers;
create policy "guardian_teachers_admin_all"
  on public.guardian_teachers for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create or replace function public.enforce_guardian_verification_admin_only()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
     and old.status is distinct from new.status
     and not public.is_admin() then
    raise exception 'Hanya admin yang bisa memverifikasi guru pendamping.';
  end if;
  if tg_op = 'UPDATE' and new.status = 'disetujui' and old.status <> 'disetujui' then
    new.verified_by := coalesce(new.verified_by, auth.uid());
    new.verified_at := coalesce(new.verified_at, now());
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists guardian_teachers_verification_admin_only on public.guardian_teachers;
create trigger guardian_teachers_verification_admin_only
  before update on public.guardian_teachers
  for each row execute function public.enforce_guardian_verification_admin_only();

-- ---------------------------------------------------------------------------
-- 5. RPC guru pendamping + komunitas sekolah + moderasi SMP
-- ---------------------------------------------------------------------------

/** Daftar siswa SMP sekolah dampingan (guru pendamping / admin). */
create or replace function public.fetch_guardian_students(p_school_id uuid)
returns table (
  student_id uuid,
  student_name text,
  kelas text,
  consent_status text
)
language plpgsql
security definer
stable
set search_path = public
as $$
begin
  if not public.can_moderate_smp_school(p_school_id) then
    raise exception 'Hanya guru pendamping sekolah ini atau admin yang bisa melihat daftar siswa.';
  end if;
  return query
    select p.id, p.name, p.kelas,
           coalesce((
             select pc.status from public.parent_consents pc
             where pc.student_id = p.id and pc.scope = 'akun'
             order by pc.requested_at desc limit 1
           ), 'belum_diminta')
    from public.profiles p
    where p.role = 'siswa' and p.jenjang = 'smp' and p.school_id = p_school_id
    order by p.name;
end;
$$;

grant execute on function public.fetch_guardian_students(uuid) to authenticated;

/** Buat (atau ambil) komunitas tertutup sekolah SMP. Admin / guru
 *  pendamping sekolah itu. Anggota awal: guru pendamping + siswa SMP
 *  sekolah itu yang persetujuannya sudah disetujui. */
create or replace function public.ensure_smp_school_community(p_school_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_school_name text;
begin
  if not public.can_moderate_smp_school(p_school_id) then
    raise exception 'Hanya admin atau guru pendamping sekolah ini yang bisa membuat komunitas sekolah.';
  end if;
  select name into v_school_name from public.schools where id = p_school_id;
  if v_school_name is null then
    raise exception 'Sekolah tidak ditemukan.';
  end if;

  select id into v_id from public.communities
  where is_smp_school_community and school_id = p_school_id;
  if v_id is null then
    insert into public.communities (
      name, description, created_by, is_approved,
      school_id, jenjang, is_smp_school_community
    ) values (
      'Komunitas ' || v_school_name,
      'Ruang tertutup siswa SMP ' || v_school_name || ' bersama guru pendamping.',
      auth.uid(), true, p_school_id, 'smp', true
    )
    returning id into v_id;
  end if;

  insert into public.community_members (community_id, user_id, role)
  select v_id, gt.profile_id, 'mentor'
  from public.guardian_teachers gt
  where gt.school_id = p_school_id and gt.status = 'disetujui'
  on conflict (community_id, user_id) do nothing;

  insert into public.community_members (community_id, user_id, role)
  select v_id, p.id, 'member'
  from public.profiles p
  where p.role = 'siswa' and p.jenjang = 'smp' and p.school_id = p_school_id
    and public.has_parent_consent(p.id, 'akun')
  on conflict (community_id, user_id) do nothing;

  return v_id;
end;
$$;

grant execute on function public.ensure_smp_school_community(uuid) to authenticated;

/** Sekolah terkait sebuah konten SMP (untuk hak moderasi/laporan). */
create or replace function public.smp_content_school_id(
  p_target_type text,
  p_target_id uuid
)
returns uuid
language sql
security definer
stable
set search_path = public
as $$
  select case p_target_type
    when 'community_post' then (
      select c.school_id from public.community_posts cp
      join public.communities c on c.id = cp.community_id
      where cp.id = p_target_id
    )
    when 'community_reply' then (
      select c.school_id from public.community_post_replies r
      join public.community_posts cp on cp.id = r.post_id
      join public.communities c on c.id = cp.community_id
      where r.id = p_target_id
    )
    when 'discussion' then (
      select p.school_id from public.discussions d
      join public.profiles p on p.id = d.user_id
      where d.id = p_target_id
    )
    when 'film' then (
      select p.school_id from public.films f
      join public.profiles p on p.id = f.owner_id
      where f.id = p_target_id
    )
    else null
  end;
$$;

grant execute on function public.smp_content_school_id(text, uuid) to authenticated;

/** Moderasi antrean SMP: setujui / tolak / sembunyikan / hapus konten
 *  komunitas, diskusi, atau karya. Guru pendamping sekolah terkait
 *  atau admin. Semua tindakan tercatat di moderation_actions
 *  (trigger 070 menulis audit_log). */
create or replace function public.moderate_smp_content(
  p_target_type text,
  p_target_id uuid,
  p_action text,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_school_id uuid;
  v_rows int := 0;
  v_action text;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;
  if p_action not in ('setujui', 'tolak', 'sembunyikan', 'tampilkan', 'hapus') then
    raise exception 'Tindakan moderasi tidak dikenal.';
  end if;
  v_school_id := public.smp_content_school_id(p_target_type, p_target_id);
  if not (public.is_admin() or public.is_guardian_teacher(v_school_id)) then
    raise exception 'Hanya guru pendamping sekolah terkait atau admin yang bisa memoderasi konten ini.';
  end if;

  if p_target_type = 'community_post' then
    if p_action = 'hapus' then
      delete from public.community_posts where id = p_target_id;
    elsif p_action in ('setujui', 'tolak') then
      update public.community_posts
      set moderation_status = case when p_action = 'setujui' then 'disetujui' else 'ditolak' end,
          moderated_by = auth.uid(), moderated_at = now(),
          moderation_note = p_reason,
          is_hidden = case when p_action = 'tolak' then true else is_hidden end
      where id = p_target_id;
    else
      update public.community_posts
      set is_hidden = (p_action = 'sembunyikan')
      where id = p_target_id;
    end if;
  elsif p_target_type = 'community_reply' then
    if p_action = 'hapus' then
      delete from public.community_post_replies where id = p_target_id;
    elsif p_action in ('setujui', 'tolak') then
      update public.community_post_replies
      set moderation_status = case when p_action = 'setujui' then 'disetujui' else 'ditolak' end,
          moderated_by = auth.uid(), moderated_at = now(),
          moderation_note = p_reason,
          is_hidden = case when p_action = 'tolak' then true else is_hidden end
      where id = p_target_id;
    else
      update public.community_post_replies
      set is_hidden = (p_action = 'sembunyikan')
      where id = p_target_id;
    end if;
  elsif p_target_type = 'discussion' then
    if p_action = 'hapus' then
      delete from public.discussions where id = p_target_id;
    elsif p_action in ('setujui', 'tolak') then
      update public.discussions
      set moderation_status = case when p_action = 'setujui' then 'disetujui' else 'ditolak' end,
          moderated_by = auth.uid(), moderated_at = now(),
          moderation_note = p_reason
      where id = p_target_id;
    else
      raise exception 'Diskusi pelajaran hanya bisa disetujui, ditolak, atau dihapus.';
    end if;
  elsif p_target_type = 'film' then
    if p_action = 'hapus' then
      delete from public.films where id = p_target_id;
    elsif p_action in ('sembunyikan', 'tampilkan') then
      update public.films
      set is_hidden = (p_action = 'sembunyikan'),
          hidden_by = case when p_action = 'sembunyikan' then auth.uid() else null end,
          hidden_at = case when p_action = 'sembunyikan' then now() else null end
      where id = p_target_id;
    else
      raise exception 'Karya hanya bisa disembunyikan, ditampilkan kembali, atau dihapus.';
    end if;
  else
    raise exception 'Jenis konten tidak dikenal.';
  end if;

  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    raise exception 'Konten tidak ditemukan.';
  end if;

  v_action := case p_action
    when 'setujui' then 'setujui_komentar'
    when 'tolak' then 'tolak_komentar'
    when 'sembunyikan' then 'sembunyikan'
    when 'tampilkan' then 'tampilkan_kembali'
    else 'hapus_konten'
  end;
  insert into public.moderation_actions (actor_id, action, target_type, target_id, reason)
  values (auth.uid(), v_action, p_target_type, p_target_id, p_reason);
end;
$$;

grant execute on function public.moderate_smp_content(text, uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Trigger pra-moderasi + penjaga status moderasi
-- ---------------------------------------------------------------------------

create or replace function public.set_smp_moderation_pending()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_smp_student(new.user_id) then
    new.moderation_status := 'menunggu';
    new.moderated_by := null;
    new.moderated_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists smp_moderation_pending_insert on public.community_posts;
create trigger smp_moderation_pending_insert
  before insert on public.community_posts
  for each row execute function public.set_smp_moderation_pending();
drop trigger if exists smp_moderation_pending_insert on public.community_post_replies;
create trigger smp_moderation_pending_insert
  before insert on public.community_post_replies
  for each row execute function public.set_smp_moderation_pending();
drop trigger if exists smp_moderation_pending_insert on public.discussions;
create trigger smp_moderation_pending_insert
  before insert on public.discussions
  for each row execute function public.set_smp_moderation_pending();

/** Status moderasi hanya berubah oleh admin / guru pendamping sekolah
 *  terkait. Siswa SMP yang mengedit isi komentarnya kembali antre. */
create or replace function public.guard_moderation_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_school_id uuid;
  v_target_type text;
begin
  v_target_type := case tg_table_name
    when 'community_posts' then 'community_post'
    when 'community_post_replies' then 'community_reply'
    else 'discussion'
  end;
  if old.moderation_status is distinct from new.moderation_status then
    v_school_id := public.smp_content_school_id(v_target_type, old.id);
    if not (public.is_admin() or public.is_guardian_teacher(v_school_id)) then
      raise exception 'Status moderasi hanya bisa diubah guru pendamping atau admin.';
    end if;
  elsif public.is_smp_student(new.user_id)
        and old.body is distinct from new.body
        and auth.uid() = new.user_id then
    new.moderation_status := 'menunggu';
    new.moderated_by := null;
    new.moderated_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_moderation_status_update on public.community_posts;
create trigger guard_moderation_status_update
  before update on public.community_posts
  for each row execute function public.guard_moderation_status();
drop trigger if exists guard_moderation_status_update on public.community_post_replies;
create trigger guard_moderation_status_update
  before update on public.community_post_replies
  for each row execute function public.guard_moderation_status();
drop trigger if exists guard_moderation_status_update on public.discussions;
create trigger guard_moderation_status_update
  before update on public.discussions
  for each row execute function public.guard_moderation_status();

/** enforce_hide_permission (070) + guru pendamping sekolah terkait. */
create or replace function public.enforce_hide_permission()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target_type text;
begin
  if old.is_hidden is distinct from new.is_hidden then
    v_target_type := case tg_table_name
      when 'community_posts' then 'community_post'
      when 'community_post_replies' then 'community_reply'
      else null
    end;
    if not (
      public.is_admin()
      or public.mentor_hide_allowed()
      or (
        v_target_type is not null
        and public.is_guardian_teacher(
          public.smp_content_school_id(v_target_type, old.id)
        )
      )
    ) then
      raise exception 'Hanya admin atau mentor yang diberi wewenang yang bisa menyembunyikan konten.';
    end if;
    if new.is_hidden then
      new.hidden_by := coalesce(new.hidden_by, auth.uid());
      new.hidden_at := coalesce(new.hidden_at, now());
    else
      new.hidden_by := null;
      new.hidden_at := null;
    end if;
  end if;
  return new;
end;
$$;

-- Siswa SMP keluar dari ruang resmi campuran + komunitas lain;
-- hanya komunitas sekolahnya sendiri yang boleh.
delete from public.community_members cm
using public.profiles p, public.communities c
where cm.user_id = p.id
  and cm.community_id = c.id
  and p.role = 'siswa' and p.jenjang = 'smp'
  and not (
    c.is_smp_school_community
    and c.school_id is not distinct from p.school_id
  );

/** Keanggotaan otomatis ruang resmi (063) tidak lagi memasukkan
 *  siswa SMP. Perilaku lain sama persis. */
create or replace function public.sync_student_community_membership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (tg_op = 'INSERT' or old.role is distinct from new.role)
     and new.role in ('siswa', 'mentor', 'admin')
     and not (new.role = 'siswa' and new.jenjang = 'smp') then
    insert into public.community_members (community_id, user_id)
    select id, new.id
    from public.communities
    where is_student_community
    on conflict (community_id, user_id) do nothing;
  elsif tg_op = 'UPDATE'
     and old.role in ('siswa', 'mentor', 'admin')
     and (
       new.role not in ('siswa', 'mentor', 'admin')
       or (new.role = 'siswa' and new.jenjang = 'smp')
     ) then
    delete from public.community_members
    where user_id = new.id
      and community_id in (select id from public.communities where is_student_community);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_student_community_membership on public.profiles;
create trigger trg_sync_student_community_membership
  after insert or update of role, jenjang on public.profiles
  for each row execute function public.sync_student_community_membership();

-- ---------------------------------------------------------------------------
-- 7. RLS komunitas tertutup SMP (perilaku SMA/SMK dipertahankan)
-- ---------------------------------------------------------------------------

drop policy if exists "communities_select_approved" on public.communities;
create policy "communities_select_approved"
  on public.communities for select to authenticated
  using (public.can_access_community(id));

drop policy if exists "communities_insert_own" on public.communities;
create policy "communities_insert_own"
  on public.communities for insert to authenticated
  with check (
    created_by = auth.uid()
    and not public.is_smp_student()
    and not is_smp_school_community
  );

drop policy if exists "communities_update_creator" on public.communities;
create policy "communities_update_creator"
  on public.communities for update to authenticated
  using (
    created_by = auth.uid()
    and not is_smp_school_community
    and not public.is_smp_student()
  )
  with check (
    created_by = auth.uid()
    and not is_smp_school_community
  );

drop policy if exists "community_members_select_member" on public.community_members;
create policy "community_members_select_member"
  on public.community_members for select to authenticated
  using (
    public.can_access_community(community_id)
    and (
      public.is_community_member(community_id)
      or public.is_admin()
      or exists (
        select 1 from public.communities c
        where c.id = community_id
          and c.is_smp_school_community
          and public.is_guardian_teacher(c.school_id)
      )
    )
  );

drop policy if exists "community_members_insert_own" on public.community_members;
create policy "community_members_insert_own"
  on public.community_members for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.can_access_community(community_id)
    and (
      not public.is_smp_student()
      or exists (
        select 1 from public.communities c
        where c.id = community_id and c.is_smp_school_community
      )
    )
  );

drop policy if exists "community_posts_select_member" on public.community_posts;
create policy "community_posts_select_member"
  on public.community_posts for select to authenticated
  using (
    public.can_access_community(community_id)
    and (
      public.is_admin()
      or user_id = auth.uid()
      or (
        public.is_community_member(community_id)
        and is_hidden is not true
        and moderation_status = 'disetujui'
        and not public.is_user_blocked(user_id)
      )
      or exists (
        select 1 from public.communities c
        where c.id = community_id
          and c.is_smp_school_community
          and public.is_guardian_teacher(c.school_id)
      )
    )
  );

drop policy if exists "community_posts_insert_member" on public.community_posts;
create policy "community_posts_insert_member"
  on public.community_posts for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.can_access_community(community_id)
    and (
      public.is_community_member(community_id)
      or exists (
        select 1 from public.communities c
        where c.id = community_id
          and c.is_smp_school_community
          and public.is_guardian_teacher(c.school_id)
      )
    )
    and (is_pinned = false or public.is_admin()
      or exists (
        select 1 from public.communities c
        where c.id = community_id and c.created_by = auth.uid()
      ))
    and not public.is_user_blocked(auth.uid())
    and public.smp_account_active()
  );

drop policy if exists "community_post_replies_select_member" on public.community_post_replies;
create policy "community_post_replies_select_member"
  on public.community_post_replies for select to authenticated
  using (
    exists (
      select 1 from public.community_posts p
      where p.id = post_id
        and public.can_access_community(p.community_id)
        and (
          public.is_admin()
          or community_post_replies.user_id = auth.uid()
          or (
            public.is_community_member(p.community_id)
            and p.is_hidden is not true
            and p.moderation_status = 'disetujui'
            and community_post_replies.is_hidden is not true
            and community_post_replies.moderation_status = 'disetujui'
            and not public.is_user_blocked(community_post_replies.user_id)
          )
          or exists (
            select 1 from public.communities c
            where c.id = p.community_id
              and c.is_smp_school_community
              and public.is_guardian_teacher(c.school_id)
          )
        )
    )
  );

drop policy if exists "community_post_replies_insert_member" on public.community_post_replies;
create policy "community_post_replies_insert_member"
  on public.community_post_replies for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.smp_account_active()
    and not public.is_user_blocked(auth.uid())
    and exists (
      select 1 from public.community_posts p
      where p.id = post_id
        and public.can_access_community(p.community_id)
        and (
          p.moderation_status = 'disetujui'
          or p.user_id = auth.uid()
          or public.is_admin()
          or exists (
            select 1 from public.communities c
            where c.id = p.community_id
              and c.is_smp_school_community
              and public.is_guardian_teacher(c.school_id)
          )
        )
        and (
          public.is_community_member(p.community_id)
          or exists (
            select 1 from public.communities c
            where c.id = p.community_id
              and c.is_smp_school_community
              and public.is_guardian_teacher(c.school_id)
          )
        )
    )
  );

-- Diskusi pelajaran: komentar SMP pra-moderasi; yang lain seperti lama.
drop policy if exists "discussions_select_authenticated" on public.discussions;
create policy "discussions_select_authenticated"
  on public.discussions for select to authenticated
  using (
    moderation_status = 'disetujui'
    or user_id = auth.uid()
    or public.is_admin()
    or public.is_guardian_teacher(public.profile_school_id(user_id))
  );

drop policy if exists "discussions_insert_own" on public.discussions;
create policy "discussions_insert_own"
  on public.discussions for insert to authenticated
  with check (
    user_id = auth.uid()
    and not public.is_admin()
    and public.smp_account_active()
  );

-- ---------------------------------------------------------------------------
-- 8. Etalase karya SMP: publik hanya dengan izin berlapis
-- ---------------------------------------------------------------------------

create or replace function public.film_public_allowed(p_film_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.films f
    where f.id = p_film_id
      and f.is_hidden is not true
      and (
        not public.is_smp_student(f.owner_id)
        or public.has_parent_consent(f.owner_id, 'tampil_publik', f.id)
      )
  );
$$;

grant execute on function public.film_public_allowed(uuid) to anon, authenticated;

drop policy if exists "films_select_visible" on public.films;
create policy "films_select_visible"
  on public.films for select to authenticated
  using (
    owner_id = auth.uid()
    or public.is_admin()
    or public.is_guardian_teacher(public.profile_school_id(owner_id))
    or (
      visibility = 'public' and status = 'published'
      and public.film_public_allowed(id)
    )
  );

drop policy if exists "films_select_public_anon" on public.films;
create policy "films_select_public_anon"
  on public.films for select to anon
  using (
    visibility = 'public' and status = 'published'
    and public.film_public_allowed(id)
  );

drop policy if exists "films_insert_own" on public.films;
create policy "films_insert_own"
  on public.films for insert to authenticated
  with check (
    owner_id = auth.uid()
    and public.smp_account_active()
    and (
      not public.is_smp_student()
      or (visibility = 'private' and status = 'draft')
    )
  );

/** Penjaga karya SMP: tidak bisa menjadi publik/terbit tanpa izin
 *  tampil orang tua untuk karya itu. Kurasi admin tetap jalan untuk
 *  SMA/SMK; untuk SMP admin pun terikat izin ini. */
create or replace function public.guard_smp_film_public()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_smp_student(new.owner_id)
     and (new.visibility = 'public' or new.status = 'published')
     and not public.has_parent_consent(new.owner_id, 'tampil_publik', new.id) then
    raise exception 'Karya siswa SMP hanya bisa tampil publik setelah izin tampil orang tua/wali disetujui untuk karya ini.';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_smp_film_public_update on public.films;
create trigger guard_smp_film_public_update
  before update on public.films
  for each row execute function public.guard_smp_film_public();

-- Ulasan karya: siswa SMP tidak memberi ulasan bebas di etalase
-- (komentar SMP hanya di ruang termoderasi sekolah/diskusi).
drop policy if exists "film_reviews_insert_own" on public.film_reviews;
create policy "film_reviews_insert_own"
  on public.film_reviews for insert to authenticated
  with check (
    user_id = auth.uid()
    and not public.is_smp_student()
  );

-- ---------------------------------------------------------------------------
-- 9. Tanpa DM/kontak bebas untuk SMP + gerbang belajar
-- ---------------------------------------------------------------------------

drop policy if exists "project_chat_messages_select_member" on public.project_chat_messages;
create policy "project_chat_messages_select_member"
  on public.project_chat_messages for select to authenticated
  using (
    (
      public.is_project_member(project_id)
      and deleted_at is null
      and is_hidden is not true
      and not public.is_user_blocked(sender_id)
      and not public.is_smp_student()
    )
    or public.is_admin()
  );

drop policy if exists "project_chat_messages_insert_member" on public.project_chat_messages;
create policy "project_chat_messages_insert_member"
  on public.project_chat_messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and public.is_project_member(project_id)
    and is_pinned = false
    and not public.is_user_blocked(auth.uid())
    and not public.is_smp_student()
  );

-- Kursus: siswa SMP yang persetujuannya belum disetujui belum bisa
-- membaca katalog SMP (materi menunggu persetujuan). Cabang lain
-- sama persis dengan migrasi 090.
drop policy if exists "courses_select_authenticated" on public.courses;
create policy "courses_select_authenticated"
  on public.courses for select to authenticated
  using (
    public.is_admin()
    or public.is_mentor()
    or exists (
      select 1 from public.enrollments e
      where e.course_id = courses.id and e.user_id = auth.uid()
    )
    or (
      public.smp_account_active()
      and case
        when public.current_profile_jenjang() is null
          then jenjang && array['sma', 'smk']::text[]
        else jenjang @> array[public.current_profile_jenjang()]
      end
    )
  );

drop policy if exists "enrollments_insert_own" on public.enrollments;
create policy "enrollments_insert_own"
  on public.enrollments for insert to authenticated
  with check (
    user_id = auth.uid()
    and not public.is_admin()
    and public.smp_account_active()
    and (
      public.is_mentor()
      or exists (
        select 1 from public.courses c
        where c.id = course_id
          and (
            case
              when public.current_profile_jenjang() is null
                then c.jenjang && array['sma', 'smk']::text[]
              else c.jenjang @> array[public.current_profile_jenjang()]
            end
          )
      )
    )
  );

-- Laporan SMP: guru pendamping sekolah terkait bisa melihat dan
-- menyelesaikan laporan konten sekolahnya (selain admin).
drop policy if exists "moderation_reports_guardian_select" on public.moderation_reports;
create policy "moderation_reports_guardian_select"
  on public.moderation_reports for select to authenticated
  using (
    public.is_guardian_teacher(
      public.smp_content_school_id(target_type, target_id)
    )
  );

drop policy if exists "moderation_reports_guardian_update" on public.moderation_reports;
create policy "moderation_reports_guardian_update"
  on public.moderation_reports for update to authenticated
  using (
    public.is_guardian_teacher(
      public.smp_content_school_id(target_type, target_id)
    )
  )
  with check (
    public.is_guardian_teacher(
      public.smp_content_school_id(target_type, target_id)
    )
  );

-- ---------------------------------------------------------------------------
-- Verifikasi setelah Run (jalankan terpisah):
--
--   select scope, status, count(*) from public.parent_consents
--   group by scope, status;
--   select status, count(*) from public.guardian_teachers group by status;
--   select id, name, school_id from public.communities
--   where is_smp_school_community;
--   -- Siswa SMP tidak boleh tersisa di komunitas campuran:
--   select count(*) from public.community_members cm
--   join public.profiles p on p.id = cm.user_id
--   join public.communities c on c.id = cm.community_id
--   where p.jenjang = 'smp' and not c.is_smp_school_community;
--   -- harapan: 0
--   select policyname, cmd from pg_policies
--   where tablename in ('parent_consents','guardian_teachers',
--     'communities','community_posts','films','project_chat_messages')
--   order by tablename, policyname;
-- ---------------------------------------------------------------------------
