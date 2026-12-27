-- Migrasi 232: Ruang Naskah — selesaikan semua (28 Des 2026).
-- 1) Menulis bareng real-time Sineas Muda: screenplay_collaborators
--    (izin lihat/sunting, cabut kapan saja), Realtime postgres_changes
--    + presence di klien. Sineas Cilik/SMP TIDAK ikut co-writing:
--    ditolak di policy + trigger server (mode cilik, pemilik SMP, atau
--    kolaborator SMP semuanya ditolak), bukan hanya UI. Tanpa chat bebas.
-- 2) Breakdown produksi + jadwal + anggaran + call sheet: production jsonb.
-- 3) Shot list/storyboard teks: shots jsonb.
-- 4) Revisi berwarna: revisions jsonb (snapshot + warna berurutan).
-- RLS lama (229) diperluas: kolaborator membaca; kolaborator 'edit'
-- boleh mengubah isi naskah tetapi trigger melarang mengubah kolom
-- kepemilikan/pengaturan pemilik. Mentor terbagi tetap hanya membaca.

alter table public.screenplays
  add column if not exists production jsonb not null default '{}'::jsonb
    check (jsonb_typeof(production) = 'object'),
  add column if not exists shots jsonb not null default '[]'::jsonb
    check (jsonb_typeof(shots) = 'array'),
  add column if not exists revisions jsonb not null default '[]'::jsonb
    check (jsonb_typeof(revisions) = 'array');

create table if not exists public.screenplay_collaborators (
  id uuid primary key default gen_random_uuid(),
  screenplay_id uuid not null references public.screenplays(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  permission text not null default 'view' check (permission in ('view', 'edit')),
  display_name text not null default '' check (char_length(display_name) <= 200),
  role_label text not null default '' check (char_length(role_label) <= 60),
  invited_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (screenplay_id, user_id)
);

create index if not exists screenplay_collaborators_screenplay_idx
  on public.screenplay_collaborators(screenplay_id);
create index if not exists screenplay_collaborators_user_idx
  on public.screenplay_collaborators(user_id);

drop trigger if exists screenplay_collaborators_touch
  on public.screenplay_collaborators;
create trigger screenplay_collaborators_touch
  before update on public.screenplay_collaborators
  for each row execute function public.ruang_naskah_touch();

-- Helper security definer supaya policy tidak rekursif.
create or replace function public.is_screenplay_collaborator(
  p_screenplay_id uuid,
  p_need_edit boolean default false
)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.screenplay_collaborators c
    join public.screenplays s on s.id = c.screenplay_id
    where c.screenplay_id = p_screenplay_id
      and c.user_id = auth.uid()
      and s.mode = 'muda'
      and (not p_need_edit or c.permission = 'edit')
  );
$$;

create or replace function public.screenplay_collab_allowed(
  p_screenplay_id uuid,
  p_user_id uuid
)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.screenplays s
    join public.profiles owner_p on owner_p.id = s.owner_id
    join public.profiles invitee on invitee.id = p_user_id
    where s.id = p_screenplay_id
      and s.mode = 'muda'
      and s.owner_id <> p_user_id
      and not (owner_p.role = 'siswa' and owner_p.jenjang = 'smp')
      and not (invitee.role = 'siswa' and invitee.jenjang = 'smp')
      and invitee.role in ('siswa', 'mentor', 'admin', 'founder')
  );
$$;

alter table public.screenplay_collaborators enable row level security;
revoke all on public.screenplay_collaborators from public, anon;
grant select, insert, update, delete
  on public.screenplay_collaborators to authenticated;

-- Baca daftar kolaborator: pemilik, kolaborator itu sendiri/sesama
-- kolaborator naskah yang sama, admin/founder pengawasan.
drop policy if exists screenplay_collaborators_select
  on public.screenplay_collaborators;
create policy screenplay_collaborators_select
  on public.screenplay_collaborators
  for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_screenplay_collaborator(screenplay_id)
    or exists (
      select 1 from public.screenplays s
      where s.id = screenplay_id and s.owner_id = auth.uid()
    )
    or public.is_admin() or public.is_founder()
  );

-- Undang: hanya pemilik naskah Muda, kolaborator bukan SMP (server).
drop policy if exists screenplay_collaborators_insert
  on public.screenplay_collaborators;
create policy screenplay_collaborators_insert
  on public.screenplay_collaborators
  for insert to authenticated
  with check (
    invited_by = auth.uid()
    and exists (
      select 1 from public.screenplays s
      where s.id = screenplay_id and s.owner_id = auth.uid()
    )
    and public.screenplay_collab_allowed(screenplay_id, user_id)
  );

-- Ubah izin: hanya pemilik, dan tetap harus lolos gerbang Cilik.
drop policy if exists screenplay_collaborators_update
  on public.screenplay_collaborators;
create policy screenplay_collaborators_update
  on public.screenplay_collaborators
  for update to authenticated
  using (
    exists (
      select 1 from public.screenplays s
      where s.id = screenplay_id and s.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.screenplays s
      where s.id = screenplay_id and s.owner_id = auth.uid()
    )
    and public.screenplay_collab_allowed(screenplay_id, user_id)
  );

-- Cabut: pemilik, atau kolaborator keluar sendiri.
drop policy if exists screenplay_collaborators_delete
  on public.screenplay_collaborators;
create policy screenplay_collaborators_delete
  on public.screenplay_collaborators
  for delete to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.screenplays s
      where s.id = screenplay_id and s.owner_id = auth.uid()
    )
  );

-- screenplays: perluas baca ke kolaborator; sunting ke kolaborator edit.
drop policy if exists screenplays_select on public.screenplays;
create policy screenplays_select on public.screenplays
  for select to authenticated
  using (
    owner_id = auth.uid()
    or public.is_screenplay_collaborator(id)
    or (shared_with_mentor and (public.is_mentor() or public.is_admin() or public.is_founder()))
  );

drop policy if exists screenplays_update on public.screenplays;
create policy screenplays_update on public.screenplays
  for update to authenticated
  using (
    owner_id = auth.uid()
    or public.is_screenplay_collaborator(id, true)
  )
  with check (
    owner_id = auth.uid()
    or public.is_screenplay_collaborator(id, true)
  );

-- Trigger penjaga: kolaborator edit tidak boleh mengubah kolom milik
-- pemilik; naskah Cilik tidak pernah bisa diubah kolaborator.
create or replace function public.guard_screenplay_collaborator_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and auth.uid() <> old.owner_id then
    if old.mode = 'cilik' or new.mode = 'cilik' then
      raise exception 'Kolaborasi tidak tersedia untuk Sineas Cilik.';
    end if;
    if new.owner_id <> old.owner_id
       or new.template <> old.template
       or new.shared_with_mentor <> old.shared_with_mentor
       or new.assignment_id is distinct from old.assignment_id
       or new.final_project_id is distinct from old.final_project_id
       or new.archived_at is distinct from old.archived_at then
      raise exception 'Kolaborator tidak boleh mengubah pengaturan pemilik naskah.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists screenplays_collab_guard on public.screenplays;
create trigger screenplays_collab_guard
  before update on public.screenplays
  for each row execute function public.guard_screenplay_collaborator_update();

-- Komentar terikat baris: kolaborator ikut membaca/menulis (bukan DM).
drop policy if exists screenplay_comments_select on public.screenplay_comments;
create policy screenplay_comments_select on public.screenplay_comments
  for select to authenticated
  using (
    public.is_screenplay_collaborator(screenplay_id)
    or exists (
      select 1 from public.screenplays s
      where s.id = screenplay_id
        and (s.owner_id = auth.uid()
             or (s.shared_with_mentor and (public.is_mentor() or public.is_admin() or public.is_founder())))
    )
  );

drop policy if exists screenplay_comments_insert on public.screenplay_comments;
create policy screenplay_comments_insert on public.screenplay_comments
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and (
      public.is_screenplay_collaborator(screenplay_id)
      or exists (
        select 1 from public.screenplays s
        where s.id = screenplay_id
          and (s.owner_id = auth.uid()
               or (s.shared_with_mentor and (public.is_mentor() or public.is_admin() or public.is_founder())))
      )
    )
  );

-- Cari calon kolaborator: profiles tidak bisa dibaca siswa lain (RLS),
-- jadi RPC terbatas ini hanya mengembalikan id/nama/peran/jenjang untuk
-- siswa Muda + mentor, pemanggil SMP ditolak, hasil SMP tidak pernah ada.
create or replace function public.search_screenplay_collaborators(p_query text)
returns table (id uuid, name text, role text, jenjang text)
language plpgsql
security definer
stable
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_smp_student(auth.uid()) then
    return;
  end if;
  if char_length(btrim(coalesce(p_query, ''))) < 3 then
    return;
  end if;
  return query
    select p.id,
           case when p.role = 'mentor' then 'Mentor Sineas' else p.name end,
           p.role,
           p.jenjang
    from public.profiles p
    where p.id <> auth.uid()
      and (
        (p.role = 'siswa' and p.jenjang in ('sma', 'smk'))
        or p.role in ('mentor', 'admin', 'founder')
      )
      and (
        p.name ilike '%' || btrim(p_query) || '%'
        or p.email ilike '%' || btrim(p_query) || '%'
      )
    order by p.role, p.name
    limit 10;
end;
$$;

revoke all on function public.search_screenplay_collaborators(text) from public, anon;
grant execute on function public.search_screenplay_collaborators(text) to authenticated;

-- Realtime: perubahan naskah + daftar kolaborator disiarkan dengan RLS
-- (hanya yang berhak membaca yang menerima). Presence lewat channel
-- klien, tanpa tabel.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename = 'screenplays'
  ) then
    alter publication supabase_realtime add table public.screenplays;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename = 'screenplay_collaborators'
  ) then
    alter publication supabase_realtime add table public.screenplay_collaborators;
  end if;
end $$;

comment on table public.screenplay_collaborators is
  'Kolaborator menulis bareng Ruang Naskah (Sineas Muda saja; Cilik/SMP ditolak server). permission view/edit, pemilik bisa cabut kapan saja.';
comment on column public.screenplays.production is
  'Breakdown produksi + jadwal + anggaran + call sheet per naskah: {breakdown,schedule,budget,callSheet}.';
comment on column public.screenplays.shots is
  'Shot list/storyboard teks per naskah: [{id,scene,number,type,angle,movement,duration,note,image}].';
comment on column public.screenplays.revisions is
  'Revisi berwarna per naskah: [{id,color,label,note,created_at,elements,cards}] urutan putih,biru,pink,kuning,hijau.';
