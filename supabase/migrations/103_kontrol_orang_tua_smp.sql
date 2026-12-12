-- Migrasi 103: kontrol orang tua jalur SMP (12 Des 2026).
-- Orang tua/wali lewat tautan token yang sama dapat: (1) melihat
-- ringkasan aktivitas anak (angka saja, tanpa isi pesan/karya),
-- (2) mengajukan permintaan penghapusan akun/data yang tercatat dan
-- ditindaklanjuti admin/DPO. Token tidak pernah sampai ke siswa;
-- validasi hash + manage_expires_at sama seperti migrasi 091.

create table if not exists public.parent_data_requests (
  id uuid primary key default gen_random_uuid(),
  consent_id uuid not null references public.parent_consents (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  request_type text not null check (request_type in ('hapus_akun_data', 'akses_data', 'koreksi_data')),
  note text,
  status text not null default 'baru'
    check (status in ('baru', 'diproses', 'selesai', 'ditolak')),
  handled_by uuid references public.profiles (id) on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists parent_data_requests_status_idx
  on public.parent_data_requests (status, created_at);

alter table public.parent_data_requests enable row level security;
drop policy if exists "parent_data_requests_admin_all" on public.parent_data_requests;
create policy "parent_data_requests_admin_all"
  on public.parent_data_requests for all
  using (public.is_admin()) with check (public.is_admin());

-- Ringkasan aktivitas anak untuk orang tua (angka agregat saja).
create or replace function public.get_parent_activity_by_token(p_token text)
returns table (
  student_name text,
  consent_status text,
  lessons_completed bigint,
  community_posts_approved bigint,
  community_posts_pending bigint,
  projects_joined bigint,
  films_total bigint,
  films_public bigint,
  last_activity_at timestamptz
)
language sql
security definer
stable
set search_path = public
as $$
  select p.name, pc.status,
    (select count(*) from public.lesson_progress lp
      where lp.user_id = pc.student_id and lp.status = 'completed'),
    (select count(*) from public.community_posts cp
      where cp.user_id = pc.student_id and cp.moderation_status = 'disetujui'),
    (select count(*) from public.community_posts cp
      where cp.user_id = pc.student_id and cp.moderation_status = 'menunggu'),
    (select count(*) from public.project_members pm
      where pm.user_id = pc.student_id),
    (select count(*) from public.films f where f.owner_id = pc.student_id),
    (select count(*) from public.films f
      where f.owner_id = pc.student_id and f.visibility = 'public'),
    greatest(
      (select max(lp.completed_at) from public.lesson_progress lp where lp.user_id = pc.student_id),
      (select max(cp.created_at) from public.community_posts cp where cp.user_id = pc.student_id)
    )
  from public.parent_consents pc
  join public.profiles p on p.id = pc.student_id
  where pc.token_hash = public.consent_token_hash(p_token)
    and pc.scope = 'akun'
    and pc.manage_expires_at > now()
  limit 1;
$$;
grant execute on function public.get_parent_activity_by_token(text) to anon, authenticated;

-- Permintaan hak subjek data oleh orang tua (hapus/akses/koreksi).
create or replace function public.request_parent_data_action(
  p_token text,
  p_request_type text,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.parent_consents%rowtype;
  v_id uuid;
begin
  if p_request_type not in ('hapus_akun_data', 'akses_data', 'koreksi_data') then
    raise exception 'Jenis permintaan tidak dikenal.';
  end if;
  select * into v_row
  from public.parent_consents
  where token_hash = public.consent_token_hash(p_token)
    and scope = 'akun'
    and manage_expires_at > now()
  for update;
  if not found then
    raise exception 'Tautan tidak ditemukan atau sudah kedaluwarsa.';
  end if;
  insert into public.parent_data_requests (consent_id, student_id, request_type, note)
  values (v_row.id, v_row.student_id, p_request_type, nullif(trim(coalesce(p_note, '')), ''))
  returning id into v_id;
  return v_id;
end;
$$;
grant execute on function public.request_parent_data_action(text, text, text) to anon, authenticated;
