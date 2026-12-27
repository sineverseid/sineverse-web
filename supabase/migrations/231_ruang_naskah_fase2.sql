-- Migrasi 231: Ruang Naskah Fase 2 (28 Des 2026).
-- Kartu Tokoh + Parkir Ide tersimpan per naskah (jsonb di baris
-- screenplays, RLS 229 yang sama: pemilik penuh, mentor/admin/founder
-- hanya membaca naskah yang dibagikan). Arsip: archived_at menyembunyikan
-- naskah dari daftar aktif pemilik, bisa dikembalikan (null lagi).
-- Sinopsis per adegan tinggal di cards jsonb (field synopsis), tanpa
-- kolom baru.
-- Template tugas mentor: Mentor Sineas membuat template penugasan naskah;
-- yang diterbitkan (published) bisa dibaca semua pengguna login dan
-- dipakai siswa jadi naskah baru. Panel progres mentor membaca naskah
-- terbagi lewat RLS 229 yang sudah ada, tanpa tabel baru.

alter table public.screenplays
  add column if not exists archived_at timestamptz,
  add column if not exists character_cards jsonb not null default '[]'::jsonb
    check (jsonb_typeof(character_cards) = 'array'),
  add column if not exists ideas jsonb not null default '[]'::jsonb
    check (jsonb_typeof(ideas) = 'array');

create table if not exists public.mentor_screenplay_templates (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  instruction text not null default '' check (char_length(instruction) <= 5000),
  template_key text not null default 'tugas-kursus'
    check (template_key in ('film-pendek', 'tugas-kursus', 'proyek-akhir', 'cilik', 'kosong')),
  target_pages integer not null default 5 check (target_pages between 1 and 120),
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists mentor_screenplay_templates_idx
  on public.mentor_screenplay_templates(published, updated_at desc);
create index if not exists mentor_screenplay_templates_mentor_idx
  on public.mentor_screenplay_templates(mentor_id, updated_at desc);

drop trigger if exists mentor_screenplay_templates_touch
  on public.mentor_screenplay_templates;
create trigger mentor_screenplay_templates_touch
  before update on public.mentor_screenplay_templates
  for each row execute function public.ruang_naskah_touch();

alter table public.mentor_screenplay_templates enable row level security;

revoke all on public.mentor_screenplay_templates from public, anon;
grant select, insert, update, delete
  on public.mentor_screenplay_templates to authenticated;

-- Baca: template terbit untuk semua login; draf hanya pemiliknya;
-- admin/founder membaca semua untuk pengawasan.
drop policy if exists mentor_templates_select
  on public.mentor_screenplay_templates;
create policy mentor_templates_select
  on public.mentor_screenplay_templates
  for select to authenticated
  using (
    published
    or mentor_id = auth.uid()
    or public.is_admin()
    or public.is_founder()
  );

-- Tulis: hanya mentor/admin/founder, dan hanya atas nama sendiri.
drop policy if exists mentor_templates_insert
  on public.mentor_screenplay_templates;
create policy mentor_templates_insert
  on public.mentor_screenplay_templates
  for insert to authenticated
  with check (
    mentor_id = auth.uid()
    and (public.is_mentor() or public.is_admin() or public.is_founder())
  );

drop policy if exists mentor_templates_update
  on public.mentor_screenplay_templates;
create policy mentor_templates_update
  on public.mentor_screenplay_templates
  for update to authenticated
  using (mentor_id = auth.uid())
  with check (
    mentor_id = auth.uid()
    and (public.is_mentor() or public.is_admin() or public.is_founder())
  );

drop policy if exists mentor_templates_delete
  on public.mentor_screenplay_templates;
create policy mentor_templates_delete
  on public.mentor_screenplay_templates
  for delete to authenticated
  using (mentor_id = auth.uid());

comment on table public.mentor_screenplay_templates is
  'Template tugas naskah buatan Mentor Sineas (Fase 2 Ruang Naskah). published=true bisa dibaca semua login dan dipakai siswa; draf hanya pemilik + admin/founder. Tulis hanya mentor/admin/founder atas nama sendiri.';
comment on column public.screenplays.archived_at is
  'Arsip naskah (Fase 2): terisi = tersembunyi dari daftar aktif pemilik, bisa dikembalikan dengan mengosongkan.';
comment on column public.screenplays.character_cards is
  'Kartu Tokoh per naskah (Fase 2): [{id,name,want,fear,change,voice}].';
comment on column public.screenplays.ideas is
  'Parkir Ide per naskah (Fase 2): [{id,text,created_at}].';
