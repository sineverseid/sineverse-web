-- 185: Gerbang Proyek Akhir kelulusan (21 Des 2026, keputusan Arif:
-- "Kunci Proyek Akhir kelulusan sampai 10 kursus selesai").
--
-- Menu "Proyek Akhir" (final_projects, film kelulusan setelah
-- 10 kursus Sineas Muda) sebelumnya bisa didaftarkan sejak awal,
-- bahkan 0/10 kursus selesai ("Idealnya setelah 10 kursus, tapi
-- boleh daftar sekarang"). Sekarang pendaftaran hanya terbuka
-- setelah sertifikat 10 kursus Sineas Muda terbit — definisi
-- "kursus selesai" yang sama dengan Ulasan Kursus (174) dan
-- Rating Mentor (182): baris certificates type='course'.
-- Dihitung hanya kursus Sineas Muda (jenjang sma/smk), kursus
-- berbeda (distinct). Sineas Cilik tidak diubah (sudah tertutup
-- is_muda_student sejak 165); data proyek yang sudah ada tetap
-- terbaca; mentor/admin/founder mode pantau tidak diubah.

begin;

create or replace function public.graduation_final_project_unlocked(
  p_user uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_muda_student(p_user)
     and (
       select count(distinct cert.course_id)
       from public.certificates cert
       join public.courses c on c.id = cert.course_id
       where cert.user_id = p_user
         and cert.type = 'course'
         and c.jenjang && array['sma', 'smk']
     ) >= 10;
$$;

revoke all on function public.graduation_final_project_unlocked(uuid) from public, anon;
grant execute on function public.graduation_final_project_unlocked(uuid) to authenticated;

-- Penjaga server: pendaftaran ditolak sebelum 10 sertifikat kursus
-- terbit, dari jalur mana pun. Isi lama guard (165) dipertahankan,
-- ditambah gerbang kelulusan. Seed/service role (auth.uid() null)
-- tetap dilewatkan seperti pola 165/182.
create or replace function public.guard_final_project_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new; -- seed/service role
  end if;
  if not public.is_muda_student(new.owner_id) then
    raise exception 'Proyek Akhir hanya untuk siswa SMA/SMK (Sineas Muda).';
  end if;
  if not public.graduation_final_project_unlocked(new.owner_id) then
    raise exception 'Proyek Akhir kelulusan masih terkunci. Selesaikan dulu 10 kursus Sineas Muda sampai sertifikatnya terbit.';
  end if;
  if new.mentor_id is not null and not exists (
    select 1 from public.profiles
    where id = new.mentor_id and role = 'mentor'
  ) then
    raise exception 'Mentor pendamping harus berperan mentor.';
  end if;
  if coalesce(new.status, 'draft') <> 'draft'
     and not (public.is_admin() or public.is_founder()) then
    raise exception 'Proyek Akhir baru selalu berstatus draf.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_final_project_insert on public.final_projects;
create trigger trg_guard_final_project_insert
  before insert on public.final_projects
  for each row execute function public.guard_final_project_insert();

drop policy if exists final_projects_insert_own on public.final_projects;
create policy final_projects_insert_own on public.final_projects
  for insert to authenticated
  with check (
    owner_id = auth.uid()
    and public.graduation_final_project_unlocked(auth.uid())
  );

commit;
