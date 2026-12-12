-- Migrasi 104: minimisasi data SMP + laporan bulanan orang tua
-- (12 Des 2026, persetujuan Founder "Oke jalankan").
-- Minimisasi (DPIA §5): profil jenjang SMP tidak menyimpan alamat,
-- telepon siswa, jenis kelamin, dan kota — field itu tidak esensial
-- untuk anak; kontak lewat email akun + email orang tua. Trigger
-- mengosongkan field tersebut pada setiap insert/update profil SMP,
-- apa pun yang dikirim klien. SMA/SMK/mentor tidak berubah.
-- Laporan bulanan: RPC token yang sama seperti 091/103, agregat
-- per bulan (zona Asia/Jakarta), tanpa isi obrolan/karya.

create or replace function public.enforce_smp_data_minimisation()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.role = 'siswa' and new.jenjang = 'smp' then
    new.address := null;
    new.phone := null;
    new.gender := null;
    new.city := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_smp_data_minimisation on public.profiles;
create trigger trg_enforce_smp_data_minimisation
  before insert or update on public.profiles
  for each row execute function public.enforce_smp_data_minimisation();

-- Kosongkan data lama profil SMP yang sudah terlanjur terisi.
update public.profiles
set address = null, phone = null, gender = null, city = null
where role = 'siswa' and jenjang = 'smp'
  and (address is not null or phone is not null
    or gender is not null or city is not null);

-- Laporan bulanan orang tua: p_month_offset 0 = bulan berjalan,
-- 1 = bulan lalu (dibatasi 0..11). Angka agregat saja.
create or replace function public.get_parent_monthly_report_by_token(
  p_token text,
  p_month_offset integer default 0
)
returns table (
  student_name text,
  period_start date,
  period_end date,
  lessons_completed bigint,
  community_posts_approved bigint,
  community_posts_pending bigint,
  community_posts_rejected bigint,
  projects_joined bigint,
  films_created bigint,
  films_public bigint,
  reports_filed bigint
)
language sql
security definer
stable
set search_path = public
as $$
  with consent as (
    select pc.student_id, p.name
    from public.parent_consents pc
    join public.profiles p on p.id = pc.student_id
    where pc.token_hash = public.consent_token_hash(p_token)
      and pc.scope = 'akun'
      and pc.manage_expires_at > now()
    limit 1
  ),
  period as (
    select
      (date_trunc('month', now() at time zone 'Asia/Jakarta')
        - make_interval(months => least(greatest(coalesce(p_month_offset, 0), 0), 11)))::date as starts,
      (date_trunc('month', now() at time zone 'Asia/Jakarta')
        - make_interval(months => least(greatest(coalesce(p_month_offset, 0), 0), 11))
        + interval '1 month')::date as ends
  )
  select c.name, pr.starts, pr.ends,
    (select count(*) from public.lesson_progress lp
      where lp.user_id = c.student_id and lp.status = 'completed'
        and (lp.completed_at at time zone 'Asia/Jakarta')::date >= pr.starts
        and (lp.completed_at at time zone 'Asia/Jakarta')::date < pr.ends),
    (select count(*) from public.community_posts cp
      where cp.user_id = c.student_id and cp.moderation_status = 'disetujui'
        and (cp.created_at at time zone 'Asia/Jakarta')::date >= pr.starts
        and (cp.created_at at time zone 'Asia/Jakarta')::date < pr.ends),
    (select count(*) from public.community_posts cp
      where cp.user_id = c.student_id and cp.moderation_status = 'menunggu'
        and (cp.created_at at time zone 'Asia/Jakarta')::date >= pr.starts
        and (cp.created_at at time zone 'Asia/Jakarta')::date < pr.ends),
    (select count(*) from public.community_posts cp
      where cp.user_id = c.student_id and cp.moderation_status = 'ditolak'
        and (cp.created_at at time zone 'Asia/Jakarta')::date >= pr.starts
        and (cp.created_at at time zone 'Asia/Jakarta')::date < pr.ends),
    (select count(*) from public.project_members pm
      where pm.user_id = c.student_id
        and (pm.created_at at time zone 'Asia/Jakarta')::date >= pr.starts
        and (pm.created_at at time zone 'Asia/Jakarta')::date < pr.ends),
    (select count(*) from public.films f
      where f.owner_id = c.student_id
        and (f.created_at at time zone 'Asia/Jakarta')::date >= pr.starts
        and (f.created_at at time zone 'Asia/Jakarta')::date < pr.ends),
    (select count(*) from public.films f
      where f.owner_id = c.student_id and f.visibility = 'public'
        and (f.created_at at time zone 'Asia/Jakarta')::date >= pr.starts
        and (f.created_at at time zone 'Asia/Jakarta')::date < pr.ends),
    (select count(*) from public.moderation_reports mr
      where mr.reporter_id = c.student_id
        and (mr.created_at at time zone 'Asia/Jakarta')::date >= pr.starts
        and (mr.created_at at time zone 'Asia/Jakarta')::date < pr.ends)
  from consent c cross join period pr;
$$;
grant execute on function public.get_parent_monthly_report_by_token(text, integer)
  to anon, authenticated;
