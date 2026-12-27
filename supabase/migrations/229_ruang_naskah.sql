-- Migrasi 229: Ruang Naskah SINEVERSE (27 Des 2026).
-- Editor naskah film untuk siswa (Sineas Muda + mode sederhana Sineas
-- Cilik): kartu adegan, elemen naskah format standar, catatan mentor
-- terikat baris, riwayat versi. Naskah milik siswa; mentor/admin hanya
-- membaca naskah yang dibagikan siswa (shared_with_mentor), tanpa DM
-- bebas dan tanpa hak mengubah teks siswa.

create table if not exists public.screenplays (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  author_name text check (author_name is null or char_length(author_name) <= 200),
  template text not null default 'film-pendek'
    check (template in ('film-pendek', 'tugas-kursus', 'proyek-akhir', 'cilik', 'kosong')),
  mode text not null default 'muda' check (mode in ('muda', 'cilik')),
  elements jsonb not null default '[]'::jsonb check (jsonb_typeof(elements) = 'array'),
  cards jsonb not null default '[]'::jsonb check (jsonb_typeof(cards) = 'array'),
  notes text not null default '' check (char_length(notes) <= 20000),
  shared_with_mentor boolean not null default false,
  assignment_id uuid references public.assignments(id) on delete set null,
  final_project_id uuid references public.final_projects(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.screenplay_versions (
  id uuid primary key default gen_random_uuid(),
  screenplay_id uuid not null references public.screenplays(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 200),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  created_at timestamptz not null default now()
);

create table if not exists public.screenplay_comments (
  id uuid primary key default gen_random_uuid(),
  screenplay_id uuid not null references public.screenplays(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  element_id text check (element_id is null or char_length(element_id) <= 100),
  quote text check (quote is null or char_length(quote) <= 500),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists screenplays_owner_idx on public.screenplays(owner_id, updated_at desc);
create index if not exists screenplays_shared_idx on public.screenplays(shared_with_mentor, updated_at desc);
create index if not exists screenplay_versions_parent_idx on public.screenplay_versions(screenplay_id, created_at desc);
create index if not exists screenplay_comments_parent_idx on public.screenplay_comments(screenplay_id, created_at);

create or replace function public.ruang_naskah_touch()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists screenplays_touch on public.screenplays;
create trigger screenplays_touch
  before update on public.screenplays
  for each row execute function public.ruang_naskah_touch();

alter table public.screenplays enable row level security;
alter table public.screenplay_versions enable row level security;
alter table public.screenplay_comments enable row level security;

revoke all on public.screenplays, public.screenplay_versions, public.screenplay_comments from public, anon;
grant select, insert, update, delete on public.screenplays, public.screenplay_versions, public.screenplay_comments to authenticated;

-- screenplays: pemilik penuh; mentor/admin/founder hanya membaca yang dibagikan.
drop policy if exists screenplays_select on public.screenplays;
create policy screenplays_select on public.screenplays
  for select to authenticated
  using (
    owner_id = auth.uid()
    or (shared_with_mentor and (public.is_mentor() or public.is_admin() or public.is_founder()))
  );

drop policy if exists screenplays_insert on public.screenplays;
create policy screenplays_insert on public.screenplays
  for insert to authenticated
  with check (owner_id = auth.uid());

drop policy if exists screenplays_update on public.screenplays;
create policy screenplays_update on public.screenplays
  for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists screenplays_delete on public.screenplays;
create policy screenplays_delete on public.screenplays
  for delete to authenticated
  using (owner_id = auth.uid());

-- versions: pemilik penuh; mentor/admin/founder membaca versi naskah terbagi.
drop policy if exists screenplay_versions_select on public.screenplay_versions;
create policy screenplay_versions_select on public.screenplay_versions
  for select to authenticated
  using (
    owner_id = auth.uid()
    or exists (
      select 1 from public.screenplays s
      where s.id = screenplay_id and s.shared_with_mentor
        and (public.is_mentor() or public.is_admin() or public.is_founder())
    )
  );

drop policy if exists screenplay_versions_insert on public.screenplay_versions;
create policy screenplay_versions_insert on public.screenplay_versions
  for insert to authenticated
  with check (
    owner_id = auth.uid()
    and exists (select 1 from public.screenplays s where s.id = screenplay_id and s.owner_id = auth.uid())
  );

drop policy if exists screenplay_versions_delete on public.screenplay_versions;
create policy screenplay_versions_delete on public.screenplay_versions
  for delete to authenticated
  using (owner_id = auth.uid());

-- comments: pemilik + mentor/admin/founder pada naskah terbagi boleh
-- membaca & menulis komentar terikat baris. Tidak ada DM bebas.
drop policy if exists screenplay_comments_select on public.screenplay_comments;
create policy screenplay_comments_select on public.screenplay_comments
  for select to authenticated
  using (
    exists (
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
    and exists (
      select 1 from public.screenplays s
      where s.id = screenplay_id
        and (s.owner_id = auth.uid()
             or (s.shared_with_mentor and (public.is_mentor() or public.is_admin() or public.is_founder())))
    )
  );

-- Tandai selesai: penulis komentar, pemilik naskah, atau mentor/admin/founder terbagi.
drop policy if exists screenplay_comments_update on public.screenplay_comments;
create policy screenplay_comments_update on public.screenplay_comments
  for update to authenticated
  using (
    author_id = auth.uid()
    or exists (
      select 1 from public.screenplays s
      where s.id = screenplay_id
        and (s.owner_id = auth.uid()
             or (s.shared_with_mentor and (public.is_mentor() or public.is_admin() or public.is_founder())))
    )
  )
  with check (
    exists (
      select 1 from public.screenplays s
      where s.id = screenplay_id
        and (s.owner_id = auth.uid()
             or (s.shared_with_mentor and (public.is_mentor() or public.is_admin() or public.is_founder())))
    )
  );

drop policy if exists screenplay_comments_delete on public.screenplay_comments;
create policy screenplay_comments_delete on public.screenplay_comments
  for delete to authenticated
  using (author_id = auth.uid());
