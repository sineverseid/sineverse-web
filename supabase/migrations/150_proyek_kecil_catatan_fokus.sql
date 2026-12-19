-- 150: Proyek kecil mingguan + catatan perbaikan wajib + fokus siswa
-- (19 Des 2026, perintah Founder dari acuan B Film School).
-- Kurikulum terkunci tidak diubah: judul, isi, bobot, dan urutan tugas
-- tetap. Yang berubah cara belajarnya saja:
-- 1) Tugas mingguan ditandai proyek kecil nyata (mini_project) dan
--    siswa Sineas Muda wajib melampirkan bukti karya (file/tautan,
--    ditegakkan di AssignmentPage).
-- 2) Submission yang dinilai wajib punya catatan perbaikan mentor
--    (feedback minimal 10 karakter) — constraint server, bukan hanya UI.
-- 3) Siswa yang lulus Dasar Sinematografi (sertifikat course valid)
--    memilih fokus kamera / editing / naskah; gerbang ditegakkan
--    trigger + RPC, bukan hanya tampilan.

-- 1) Penanda proyek kecil pada tugas mingguan
alter table public.assignments
  add column if not exists mini_project boolean not null default false;
update public.assignments
  set mini_project = true
  where coalesce(kind, 'weekly') = 'weekly' and mini_project is distinct from true;
comment on column public.assignments.mini_project is
  'Tugas mingguan = proyek kecil nyata: siswa membuat karya dan melampirkan bukti (file/tautan), bukan hanya menjawab soal.';

-- Tugas mingguan baru otomatis proyek kecil.
create or replace function public.mark_weekly_mini_project()
returns trigger language plpgsql set search_path = public as $$
begin
  if coalesce(new.kind, 'weekly') = 'weekly' then
    new.mini_project := true;
  end if;
  return new;
end $$;
drop trigger if exists trg_mark_weekly_mini_project on public.assignments;
create trigger trg_mark_weekly_mini_project
  before insert or update of kind on public.assignments
  for each row execute function public.mark_weekly_mini_project();

-- 2) Catatan perbaikan mentor wajib untuk setiap penilaian
alter table public.submissions
  drop constraint if exists submissions_graded_feedback_required;
alter table public.submissions
  add constraint submissions_graded_feedback_required
  check (score is null or char_length(btrim(coalesce(feedback, ''))) >= 10);

-- 3) Fokus siswa setelah lulus dasar
alter table public.profiles
  add column if not exists focus_area text
  check (focus_area is null or focus_area in ('kamera', 'editing', 'naskah'));
alter table public.profiles
  add column if not exists focus_chosen_at timestamptz;
comment on column public.profiles.focus_area is
  'Fokus Sineas Muda setelah lulus Dasar Sinematografi: kamera, editing, atau naskah.';

create or replace function public.has_passed_dasar(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.certificates c
    where c.user_id = p_user
      and c.type = 'course'
      and c.status = 'valid'
      and c.course_id = '10000000-0000-4000-8000-000000000001'::uuid
  );
$$;
revoke all on function public.has_passed_dasar(uuid) from public;
grant execute on function public.has_passed_dasar(uuid) to authenticated;

-- Gerbang server: focus_area hanya boleh diisi/diubah siswa yang
-- sudah lulus Dasar Sinematografi (termasuk lewat update profil langsung).
create or replace function public.guard_focus_area()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.focus_area is distinct from old.focus_area
     and new.focus_area is not null
     and not public.has_passed_dasar(new.id) then
    raise exception 'Fokus bisa dipilih setelah lulus Dasar Sinematografi.';
  end if;
  if new.focus_area is distinct from old.focus_area and new.focus_area is not null then
    new.focus_chosen_at := now();
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_focus_area on public.profiles;
create trigger trg_guard_focus_area
  before update of focus_area on public.profiles
  for each row execute function public.guard_focus_area();

create or replace function public.choose_focus_area(p_focus text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Masuk dulu untuk memilih fokus.'; end if;
  if p_focus not in ('kamera', 'editing', 'naskah') then
    raise exception 'Pilih fokus kamera, editing, atau naskah.';
  end if;
  if not public.has_passed_dasar(v_uid) then
    raise exception 'Fokus bisa dipilih setelah lulus Dasar Sinematografi.';
  end if;
  update public.profiles
    set focus_area = p_focus, focus_chosen_at = now()
    where id = v_uid;
  return jsonb_build_object('ok', true, 'focus_area', p_focus);
end $$;
revoke all on function public.choose_focus_area(text) from public;
grant execute on function public.choose_focus_area(text) to authenticated;
