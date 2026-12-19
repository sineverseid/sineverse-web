-- 165: Audit menyeluruh server (19 Des 2026) — LOKAL, belum diterapkan.
-- Perbaikan temuan audit di server (RLS/trigger/RPC/grant/bucket), bukan UI:
--  1) Usia: siswa <12 ditolak jenjang apa pun; SMP wajib 12 <= usia < 18;
--     ubah birth_date/jenjang siswa (nilai lama terisi) hanya admin.
--  2) final_projects: pemilik/anggota hanya siswa SMA/SMK; approved/
--     published/rejected/revision/under_review hanya mentor pendamping/
--     admin/founder; anggota non-pemilik tidak mengubah mentor_id/status.
--  3) public_profiles: pemanggil siswa SMP melihat mentor sebagai
--     'Mentor Sineas' dan admin sebagai 'Admin' (foto/username/bio disembunyikan).
--  4) submissions insert: siswa + enrollment + jenjang cocok (+consent SMP);
--     praktik akhir (kind='final_practice', nilai live) non-draf wajib
--     setelah SEMUA tugas mingguan resmi kursus terkumpul non-draf.
--  5) enrollments oleh admin: target siswa, jenjang cocok, consent SMP
--     aktif, bukan pengampu kursus, bukan admin/founder/mentor.
--  6) sineverse_step_done langkah tugas mengabaikan draf.
--  7) Sertifikat kursus wajib kuesioner semua lesson terisi; trigger
--     antrean sertifikat saat questionnaire_responses masuk.
--  8) Skor submission 0..max_score; penilai hanya kolom penilaian.
--  9) Co-teacher: submissions select/update + gradebook via is_course_teacher.
-- 10) get_exam_questions: pratinjau admin/mentor pengampu/founder.
-- 11) Gradebook: Founder boleh membaca (scope all, hanya memantau).
-- 12) Office hour booking: siswa non-SMP, sesi mendatang, kapasitas
--     (dikunci baris office_hours agar tidak balapan).
-- 13) can_read_course = ISI kursus (enrolled/pengampu/admin/founder);
--     katalog terpisah di can_read_course_catalog + courses policy +
--     get_public_course + get_course_lesson_counts.
-- A) Revoke tulis public_profiles & approved_mentor_ids dari anon/authenticated.
-- B) create_notification: penerima SMP hanya dari staf/diri sendiri,
--    penerima non-SMP boleh dari siswa (balasan diskusi Muda jalan);
--    revoke execute public/anon.
-- C) Revoke execute fungsi internal welcome/registration; publish_due
--    announcements dari public/anon (authenticated tetap: dipanggil frontend).
-- D) Revoke TRUNCATE/REFERENCES/TRIGGER semua tabel public dari
--    anon/authenticated + default privileges tabel. Default privileges
--    FUNCTIONS sengaja TIDAK diubah (RPC baru akan kehilangan execute).
-- E) Batas bucket: gambar 10MB + MIME gambar; lesson-resources/
--    library-files hanya batas ukuran 100MB, MIME TIDAK dibatasi
--    (template Excel/Word/video sah; allowed_mime_types tetap null).
--    lesson-resources/discussion-attachments TIDAK diprivatkan di sini
--    (frontend signed URL belum siap — sisa pekerjaan tercatat).
--    Sertifikat uji TIDAK dicabut (keputusan cleanup Founder).
-- Video ajar / video referensi TIDAK disentuh.
-- Idempotent: aman dijalankan ulang. Tanda tangan fungsi dipertahankan.

begin;

-- ===========================================================================
-- 1) Usia + kunci perubahan birth_date/jenjang siswa
--    Pola lama: 102 enforce_smp_min_age (trigger before insert or update of
--    jenjang,birth_date), 109/121 enforce_smp_jenjang_change_admin_only
--    (tetap dipasang; fungsi baru di bawah lebih luas untuk semua jenjang).
-- ===========================================================================
create or replace function public.enforce_smp_min_age()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Hanya siswa; mentor/admin/founder tidak dibatasi usia siswa.
  if new.role is distinct from 'siswa' then
    return new;
  end if;
  -- Update yang tidak mengubah role/birth_date/jenjang tidak dihukum:
  -- profil lama dengan birth_date kosong (5 akun live) tetap bisa
  -- mengedit kolom lain; begitu salah satu kolom itu disentuh, aturan
  -- usia berlaku penuh.
  if tg_op = 'UPDATE'
     and new.role is not distinct from old.role
     and new.birth_date is not distinct from old.birth_date
     and new.jenjang is not distinct from old.jenjang then
    return new;
  end if;
  if new.birth_date is null then
    raise exception 'Tanggal lahir wajib diisi untuk akun siswa.';
  end if;
  if new.birth_date > (current_date - interval '12 years')::date then
    raise exception 'SINEVERSE untuk usia 12 tahun ke atas.';
  end if;
  if new.jenjang = 'smp'
     and new.birth_date <= (current_date - interval '18 years')::date then
    raise exception 'Jalur Sineas Cilik (SMP) untuk usia di bawah 18 tahun. Hubungi admin bila jenjangmu keliru.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_smp_min_age on public.profiles;
create trigger trg_enforce_smp_min_age
  before insert or update of role, jenjang, birth_date on public.profiles
  for each row execute function public.enforce_smp_min_age();

-- Perubahan birth_date/jenjang siswa hanya admin. Pengisian PERTAMA
-- (NULL -> nilai, penyelesaian pendaftaran/Edit Profil) tetap boleh oleh
-- pemiliknya; mengubah/mengosongkan nilai yang sudah terisi hanya admin.
-- Founder sengaja tidak termasuk (pola 109/121: admin operasional).
create or replace function public.guard_profile_birth_jenjang_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;
  if old.role = 'siswa' or new.role = 'siswa' then
    if old.birth_date is not null
       and new.birth_date is distinct from old.birth_date then
      raise exception 'Tanggal lahir siswa hanya bisa diubah oleh admin.';
    end if;
    if old.jenjang is not null
       and new.jenjang is distinct from old.jenjang then
      raise exception 'Jenjang siswa hanya bisa diubah oleh admin.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_birth_jenjang_change on public.profiles;
create trigger trg_guard_profile_birth_jenjang_change
  before update of birth_date, jenjang on public.profiles
  for each row execute function public.guard_profile_birth_jenjang_change();

-- Helper: siswa Sineas Muda (jenjang sma/smk; NULL = akun lama pra-jenjang
-- yang di seluruh sistem diperlakukan sebagai SMA/SMK, mis. can_read_course).
create or replace function public.is_muda_student(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = p_user_id and role = 'siswa'
      and coalesce(jenjang, 'sma') in ('sma', 'smk')
  );
$$;
revoke all on function public.is_muda_student(uuid) from public, anon;
grant execute on function public.is_muda_student(uuid) to authenticated;

-- ===========================================================================
-- 2) final_projects + final_project_members
-- ===========================================================================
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
  with check (owner_id = auth.uid() and public.is_muda_student(auth.uid()));

create or replace function public.guard_final_project_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_owner boolean := old.owner_id = auth.uid();
  v_is_member boolean := public.is_final_project_member(old.id);
  v_is_mentor boolean := old.mentor_id is not null and old.mentor_id = auth.uid();
  v_is_staff boolean := public.is_admin() or public.is_founder();
begin
  if auth.uid() is null then
    return new; -- seed/service role
  end if;
  if new.owner_id is distinct from old.owner_id and not v_is_staff then
    raise exception 'Pemilik Proyek Akhir hanya bisa diubah admin/founder.';
  end if;
  if new.mentor_id is distinct from old.mentor_id then
    -- Pemilik boleh memilih/mengganti mentor sebelum proyek dikirim
    -- dinilai; sesudah itu hanya mentor lama/admin/founder.
    if not (v_is_staff or v_is_mentor
            or (v_is_owner and old.status in ('draft', 'in_progress', 'revision', 'rejected'))) then
      raise exception 'Mentor pendamping tidak bisa diubah pada tahap ini.';
    end if;
    if new.mentor_id is not null and not exists (
      select 1 from public.profiles
      where id = new.mentor_id and role = 'mentor'
    ) then
      raise exception 'Mentor pendamping harus berperan mentor.';
    end if;
  end if;
  if new.film_id is distinct from old.film_id
     and not (v_is_staff or v_is_mentor) then
    raise exception 'Film Showcase hanya bisa ditautkan mentor pendamping/admin/founder.';
  end if;
  if new.status is distinct from old.status then
    if new.status in ('approved', 'published', 'rejected', 'revision', 'under_review') then
      if not (v_is_staff or v_is_mentor) then
        raise exception 'Status penilaian/publikasi hanya bisa diubah mentor pendamping, admin, atau founder.';
      end if;
    elsif new.status in ('draft', 'in_progress', 'submitted') then
      if not (v_is_staff or v_is_mentor or v_is_owner) then
        raise exception 'Status proyek hanya bisa diubah pemilik, mentor pendamping, admin, atau founder.';
      end if;
      -- Anggota/pemilik tidak menarik kembali proyek yang sudah
      -- disetujui/dipublikasikan ke status kerja.
      if old.status in ('approved', 'published')
         and not (v_is_staff or v_is_mentor) then
        raise exception 'Proyek yang sudah disetujui/dipublikasikan tidak bisa ditarik kembali oleh tim.';
      end if;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_final_project_update on public.final_projects;
create trigger trg_guard_final_project_update
  before update on public.final_projects
  for each row execute function public.guard_final_project_update();

-- Founder ikut membaca/menilai (memantau); anggota tetap bisa update
-- isi (judul/deskripsi) — kolom sensitif dijaga trigger di atas.
drop policy if exists final_projects_select_published_or_member on public.final_projects;
create policy final_projects_select_published_or_member on public.final_projects
  for select to authenticated
  using (
    status = 'published' or owner_id = auth.uid() or mentor_id = auth.uid()
    or public.is_final_project_member(id)
    or public.is_admin() or public.is_founder()
  );
drop policy if exists final_projects_update_member_mentor on public.final_projects;
create policy final_projects_update_member_mentor on public.final_projects
  for update to authenticated
  using (
    public.is_final_project_member(id) or public.is_final_project_mentor(id)
    or public.is_admin() or public.is_founder()
  )
  with check (
    public.is_final_project_member(id) or public.is_final_project_mentor(id)
    or public.is_admin() or public.is_founder()
  );

-- Anggota: hanya siswa SMA/SMK; upsert frontend (insert on conflict
-- update role) tetap jalan untuk pemilik/mentor/admin.
create or replace function public.guard_final_project_member_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if not public.is_muda_student(new.user_id) then
      raise exception 'Anggota Proyek Akhir hanya siswa SMA/SMK (Sineas Muda).';
    end if;
    return new;
  end if;
  -- UPDATE: project_id/user_id tidak bisa dipindah kecuali admin/founder;
  -- ganti role hanya pemilik proyek/mentor pendamping/admin/founder.
  if (new.project_id is distinct from old.project_id
      or new.user_id is distinct from old.user_id)
     and not (public.is_admin() or public.is_founder()) then
    raise exception 'Anggota tidak bisa dipindahkan ke proyek/orang lain.';
  end if;
  if new.role is distinct from old.role
     and not (
       public.is_admin() or public.is_founder()
       or public.is_final_project_mentor(old.project_id)
       or exists (select 1 from public.final_projects p
                  where p.id = old.project_id and p.owner_id = auth.uid())
     ) then
    raise exception 'Peran anggota hanya bisa diubah pemilik proyek, mentor pendamping, admin, atau founder.';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_final_project_member_write on public.final_project_members;
create trigger trg_guard_final_project_member_write
  before insert or update on public.final_project_members
  for each row execute function public.guard_final_project_member_write();

drop policy if exists final_project_members_insert_member on public.final_project_members;
create policy final_project_members_insert_member on public.final_project_members
  for insert to authenticated
  with check (
    public.is_muda_student(user_id)
    and (
      public.is_final_project_member(project_id)
      or public.is_final_project_mentor(project_id)
      or public.is_admin() or public.is_founder()
    )
  );
drop policy if exists final_project_members_update_member on public.final_project_members;
create policy final_project_members_update_member on public.final_project_members
  for update to authenticated
  using (
    public.is_final_project_member(project_id)
    or public.is_final_project_mentor(project_id)
    or public.is_admin() or public.is_founder()
  )
  with check (
    public.is_final_project_member(project_id)
    or public.is_final_project_mentor(project_id)
    or public.is_admin() or public.is_founder()
  );

-- Publikasi Showcase: status 'published' hanya mentor pendamping/
-- admin/founder (sebelumnya anggota tim mana pun bisa mempublikasikan
-- proyek approved). Tanda tangan sama seperti live.
create or replace function public.publish_final_project(
  p_project_id uuid, p_film_url text, p_poster_url text, p_description text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_project record;
  v_film_id uuid;
begin
  if v_caller is null then
    raise exception 'harus login untuk mempublikasikan Final Project';
  end if;
  select * into v_project from public.final_projects where id = p_project_id;
  if not found then
    raise exception 'Final Project tidak ditemukan';
  end if;
  if not (
    public.is_final_project_mentor(p_project_id)
    or public.is_admin() or public.is_founder()
  ) then
    raise exception 'hanya mentor pendamping, admin, atau founder yang bisa mempublikasikan proyek yang sudah disetujui';
  end if;
  if v_project.status <> 'approved' then
    raise exception 'proyek harus disetujui mentor dulu (status saat ini: %)', v_project.status;
  end if;
  if v_project.film_id is not null then
    raise exception 'proyek ini sudah punya film Showcase';
  end if;
  insert into public.films (title, description, owner_id, film_url, poster_url, visibility, show_school, status)
  values (
    v_project.title,
    coalesce(nullif(btrim(p_description), ''), v_project.description),
    v_project.owner_id,
    nullif(btrim(p_film_url), ''),
    p_poster_url,
    'public',
    false,
    'draft'
  )
  returning id into v_film_id;
  update public.final_projects
  set film_id = v_film_id, status = 'published', updated_at = now()
  where id = p_project_id;
  return v_film_id;
end;
$$;
revoke all on function public.publish_final_project(uuid, text, text, text) from public, anon;
grant execute on function public.publish_final_project(uuid, text, text, text) to authenticated;

-- ===========================================================================
-- 3) + A) public_profiles: samarkan mentor/admin untuk siswa SMP;
--    revoke tulis view dari anon/authenticated (SELECT tetap).
--    WHERE sama persis dengan view live (121/128); hanya kolom nama/
--    foto/username/bio yang disamarkan untuk pemanggil siswa SMP.
-- ===========================================================================
create or replace view public.public_profiles
with (security_invoker = false) as
select
  id,
  case
    when public.is_smp_student(auth.uid()) and role = 'mentor' then 'Mentor Sineas'
    when public.is_smp_student(auth.uid()) and role = 'admin' then 'Admin'
    when public.is_smp_student(auth.uid()) and role = 'founder' then 'Admin'
    else name
  end as name,
  role,
  case when public.is_smp_student(auth.uid()) and role in ('mentor', 'admin', 'founder')
       then null else photo_url end as photo_url,
  city,
  province,
  regency,
  school,
  school_id,
  case when public.is_smp_student(auth.uid()) and role in ('mentor', 'admin', 'founder')
       then null else bio end as bio,
  skills,
  interests,
  availability,
  is_open_to_crew,
  kelas,
  case when public.is_smp_student(auth.uid()) and role in ('mentor', 'admin', 'founder')
       then null else username end as username,
  created_at,
  jenjang
from public.profiles
where id = auth.uid()
   or public.is_admin()
   or public.is_founder()
   or role in ('mentor', 'admin')
   or (role = 'siswa' and public.mentor_can_see_student(id))
   or (
     role = 'siswa'
     and exists (
       select 1 from public.profiles caller
       where caller.id = auth.uid() and caller.role = 'siswa'
     )
     and public.same_student_jenjang_group(auth.uid(), id)
   );

revoke all on public.public_profiles from public;
revoke insert, update, delete, truncate, references, trigger
  on public.public_profiles from anon, authenticated;
grant select on public.public_profiles to anon, authenticated;
grant select on public.public_profiles to service_role;

revoke insert, update, delete, truncate, references, trigger
  on public.approved_mentor_ids from anon, authenticated;
grant select on public.approved_mentor_ids to anon, authenticated;

-- ===========================================================================
-- 4) submissions insert: siswa + enrollment aktif + jenjang cocok;
--    praktik akhir setelah semua tugas mingguan resmi terkumpul.
--    Kind live terverifikasi: 'weekly' (102) + 'final_practice' (11).
-- ===========================================================================
drop policy if exists submissions_insert_own on public.submissions;
create policy submissions_insert_own on public.submissions
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1
      from public.profiles p
      join public.assignments a on a.id = submissions.assignment_id
      join public.lessons l on l.id = a.lesson_id
      join public.modules m on m.id = l.module_id
      join public.courses c on c.id = m.course_id
      where p.id = auth.uid()
        and p.role = 'siswa'
        and public.smp_account_active(auth.uid())
        and public.is_enrolled_in_course(auth.uid(), c.id)
        and case
          when p.jenjang is null
            then coalesce(c.jenjang, array['sma', 'smk']::text[]) && array['sma', 'smk']::text[]
          else coalesce(c.jenjang, array['sma', 'smk']::text[]) @> array[p.jenjang]
        end
    )
  );

create or replace function public.guard_submission_insert_165()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kind text;
  v_course uuid;
  v_weekly_total int;
  v_weekly_done int;
begin
  if auth.uid() is null then
    return new; -- seed/service role, pola 152/157/162
  end if;
  select coalesce(a.kind, 'weekly'), m.course_id into v_kind, v_course
  from public.assignments a
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  where a.id = new.assignment_id;
  if not found then
    raise exception 'Tugas tidak ditemukan.';
  end if;
  -- Draf praktik akhir boleh disimpan kapan pun; pengumpulan resmi
  -- (non-draf) wajib setelah semua tugas mingguan resmi terkumpul
  -- non-draf (dinilai atau belum — gerbang nilai ada di sertifikat).
  if v_kind = 'final_practice' and not coalesce(new.is_draft, false) then
    select count(*) into v_weekly_total
    from public.assignments a
    join public.lessons l on l.id = a.lesson_id
    join public.modules m on m.id = l.module_id
    where m.course_id = v_course
      and coalesce(a.kind, 'weekly') = 'weekly'
      and a.counts_toward_grade;
    select count(distinct s.assignment_id) into v_weekly_done
    from public.submissions s
    join public.assignments a on a.id = s.assignment_id
    join public.lessons l on l.id = a.lesson_id
    join public.modules m on m.id = l.module_id
    where m.course_id = v_course
      and coalesce(a.kind, 'weekly') = 'weekly'
      and a.counts_toward_grade
      and s.user_id = new.user_id
      and coalesce(s.is_draft, false) = false;
    if v_weekly_done < v_weekly_total then
      raise exception 'Selesaikan dulu semua tugas mingguan kursus ini (% dari % terkumpul), baru kumpulkan praktik akhir.',
        v_weekly_done, v_weekly_total;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_submission_insert_165 on public.submissions;
create trigger trg_guard_submission_insert_165
  before insert on public.submissions
  for each row execute function public.guard_submission_insert_165();

-- ===========================================================================
-- 5) enrollments oleh admin: target wajib siswa jenjang cocok, consent
--    SMP aktif, bukan pengampu kursus, bukan mentor/admin/founder.
--    Pendaftaran mandiri siswa/mentor (policy lama) tidak diubah.
-- ===========================================================================
create or replace function public.guard_enrollment_admin_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target record;
  v_course record;
begin
  if auth.uid() is null or not public.is_admin() then
    return new;
  end if;
  if tg_op = 'UPDATE'
     and new.user_id is not distinct from old.user_id
     and new.course_id is not distinct from old.course_id then
    return new;
  end if;
  select role, jenjang into v_target from public.profiles where id = new.user_id;
  if not found or v_target.role <> 'siswa' then
    raise exception 'Admin hanya bisa mendaftarkan siswa ke kursus.';
  end if;
  select jenjang, mentor_id into v_course from public.courses where id = new.course_id;
  if not found then
    raise exception 'Kursus tidak ditemukan.';
  end if;
  if v_target.jenjang is null then
    if not (coalesce(v_course.jenjang, array['sma', 'smk']::text[]) && array['sma', 'smk']::text[]) then
      raise exception 'Jenjang siswa tidak cocok dengan kursus ini.';
    end if;
  elsif not (coalesce(v_course.jenjang, array['sma', 'smk']::text[]) @> array[v_target.jenjang]) then
    raise exception 'Jenjang siswa tidak cocok dengan kursus ini.';
  end if;
  if v_target.jenjang = 'smp' and not public.has_parent_consent(new.user_id, 'akun') then
    raise exception 'Siswa SMP hanya bisa didaftarkan setelah izin orang tua/wali disetujui.';
  end if;
  if v_course.mentor_id = new.user_id or exists (
    select 1 from public.course_teachers ct
    where ct.course_id = new.course_id and ct.user_id = new.user_id
  ) then
    raise exception 'Pengampu kursus tidak bisa didaftarkan sebagai peserta kursusnya sendiri.';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_enrollment_admin_write on public.enrollments;
create trigger trg_guard_enrollment_admin_write
  before insert or update on public.enrollments
  for each row execute function public.guard_enrollment_admin_write();

-- ===========================================================================
-- 6) sineverse_step_done: langkah tugas mengabaikan draf.
--    Salinan fungsi live (termasuk langkah 'vcon' migrasi 164),
--    hanya menambah syarat is_draft=false pada langkah 'tugas'.
-- ===========================================================================
CREATE OR REPLACE FUNCTION public.sineverse_step_done(p_user uuid, p_lesson uuid, p_step text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if p_step = 'pretest' then
    return not exists (
      select 1 from public.quizzes q
      where q.lesson_id = p_lesson and coalesce(q.kind, 'quiz') = 'pretest'
        and not coalesce(q.is_archived, false)
    ) or exists (
      select 1 from public.quiz_attempts a
      join public.quizzes q on q.id = a.quiz_id
      where q.lesson_id = p_lesson and coalesce(q.kind, 'quiz') = 'pretest'
        and not coalesce(q.is_archived, false)
        and a.user_id = p_user
    );
  elsif p_step = 'materi' then
    return exists (
      select 1 from public.lesson_progress lp
      where lp.user_id = p_user and lp.lesson_id = p_lesson
        and lp.status in ('in_progress', 'completed')
    );
  elsif p_step = 'tugas' then
    return not exists (
      select 1 from public.assignments a
      where a.lesson_id = p_lesson and a.counts_toward_grade
    ) or exists (
      select 1 from public.submissions s
      join public.assignments a on a.id = s.assignment_id
      where a.lesson_id = p_lesson and a.counts_toward_grade
        and s.user_id = p_user
        and coalesce(s.is_draft, false) = false
    );
  elsif p_step = 'vcon' then
    -- Selesai bila tidak ada kelas mendatang terjadwal untuk course
    -- lesson ini, atau pengakuannya tersimpan untuk lesson ini.
    return not exists (
      select 1
      from public.lessons l
      join public.modules m on m.id = l.module_id
      join public.live_classes lc on lc.course_id = m.course_id
      where l.id = p_lesson
        and lc.scheduled_at is not null
        and lc.scheduled_at >= now()
    ) or exists (
      select 1
      from public.live_class_acknowledgements ack
      join public.lessons l on l.id = ack.lesson_id
      join public.modules m on m.id = l.module_id
      join public.live_classes lc
        on lc.id = ack.live_class_id and lc.course_id = m.course_id
      where ack.user_id = p_user and ack.lesson_id = p_lesson
    );
  elsif p_step = 'diskusi' then
    return (select count(*) from public.discussions d
            where d.lesson_id = p_lesson and d.user_id = p_user) >= 2;
  elsif p_step = 'posttest' then
    return not exists (
      select 1 from public.quizzes q
      where q.lesson_id = p_lesson and coalesce(q.kind, 'quiz') = 'posttest'
        and not coalesce(q.is_archived, false)
    ) or exists (
      select 1 from public.quiz_attempts a
      join public.quizzes q on q.id = a.quiz_id
      where q.lesson_id = p_lesson and coalesce(q.kind, 'quiz') = 'posttest'
        and not coalesce(q.is_archived, false)
        and a.user_id = p_user
    );
  end if;
  return true;
end $function$;

-- ===========================================================================
-- 7) Sertifikat kursus wajib kuesioner semua lesson + trigger antrean
--    saat kuesioner masuk. course_certificate_eligible_grade = salinan
--    162 + gerbang kuesioner; ensure_course_certificate_queue = salinan
--    live + respons kuesioner dihitung perubahan baru pasca-pencabutan.
-- ===========================================================================
create or replace function public.course_certificate_eligible_grade(p_course_id uuid, p_user_id uuid)
returns numeric
language plpgsql
stable security definer
set search_path = public
as $$
declare
  v_course record;
  v_profile record;
  v_passing numeric := 70;
  v_grade numeric;
  v_final_total int;
  v_final_done int;
  v_final_min numeric;
  v_lessons int;
  v_questionnaires int;
  v_answered int;
begin
  select c.title, c.jenjang into v_course
  from public.courses c where c.id = p_course_id;
  if not found then return null; end if;
  if not (v_course.jenjang && array['sma','smk']::text[]) then return null; end if;

  select p.role, p.jenjang into v_profile
  from public.profiles p where p.id = p_user_id;
  if not found or v_profile.role <> 'siswa' then return null; end if;
  if v_profile.jenjang is not null
     and not (v_profile.jenjang = any (v_course.jenjang)) then
    return null;
  end if;

  if not exists (
    select 1 from public.enrollments
    where course_id = p_course_id and user_id = p_user_id
  ) then return null; end if;

  -- Kuesioner semua lesson wajib terisi (kuesioner = langkah terakhir
  -- kunci berurutan). Kursus tanpa kuesioner per lesson belum lengkap.
  select count(*) into v_lessons
  from public.lessons l
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course_id;
  select count(*), count(distinct r.questionnaire_id)
    into v_questionnaires, v_answered
  from public.questionnaires q
  join public.lessons l on l.id = q.lesson_id
  join public.modules m on m.id = l.module_id
  left join public.questionnaire_responses r
    on r.questionnaire_id = q.id and r.user_id = p_user_id
  where m.course_id = p_course_id;
  if v_lessons = 0 or v_questionnaires < v_lessons or v_answered < v_questionnaires then
    return null;
  end if;

  select coalesce(r.passing_grade, 70) into v_passing
  from public.rps r where r.code = 'SVS-SEM1' limit 1;
  v_passing := coalesce(v_passing, 70);

  v_grade := public.course_final_grade(p_course_id, p_user_id);
  if v_grade is null or v_grade < v_passing then return null; end if;

  select count(*) into v_final_total
  from public.assignments a
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course_id and a.kind = 'final_practice'
    and a.counts_toward_grade;
  if v_final_total > 0 then
    select count(*), min(b.score) into v_final_done, v_final_min
    from (
      select distinct on (s.assignment_id) s.assignment_id, s.score
      from public.submissions s
      join public.assignments a on a.id = s.assignment_id
      join public.lessons l on l.id = a.lesson_id
      join public.modules m on m.id = l.module_id
      where m.course_id = p_course_id and a.kind = 'final_practice'
        and a.counts_toward_grade
        and s.user_id = p_user_id and s.score is not null
        and coalesce(s.is_draft, false) = false
      order by s.assignment_id, s.submitted_at desc, s.id desc
    ) b;
    if v_final_done < v_final_total or coalesce(v_final_min, 0) < 70 then
      return null;
    end if;
  end if;

  return v_grade;
end;
$$;
revoke all on function public.course_certificate_eligible_grade(uuid, uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.ensure_course_certificate_queue(p_user_id uuid, p_course_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_course record;
  v_grade numeric;
  v_recipient text;
  v_issued record;
  v_queue_id uuid;
  v_revoked_at timestamptz;
begin
  if p_user_id is null or p_course_id is null then return null; end if;
  perform pg_advisory_xact_lock(
    hashtextextended('course-cert:' || p_user_id::text || ':' || p_course_id::text, 126));

  select c.title, c.jenjang into v_course
  from public.courses c where c.id = p_course_id;
  if not found then return null; end if;
  if not (v_course.jenjang && array['sma','smk']::text[]) then return null; end if;

  -- Sudah valid: tutup antrean lama, selesai.
  select c.id, c.serial, c.issued_by, c.issued_at into v_issued
  from public.certificates c
  where c.user_id = p_user_id and c.course_id = p_course_id
    and c.type = 'course' and c.status = 'valid'
  limit 1;
  if found then
    update public.course_certificate_queue
    set status = 'issued', certificate_id = v_issued.id,
        issued_by = v_issued.issued_by,
        issued_at = coalesce(v_issued.issued_at, now()),
        deadline_at = coalesce(v_issued.issued_at, now()),
        updated_at = now()
    where user_id = p_user_id and course_id = p_course_id and status = 'pending';
    return null;
  end if;

  v_grade := public.course_certificate_eligible_grade(p_course_id, p_user_id);
  if v_grade is null then
    update public.course_certificate_queue
    set status = 'cancelled', updated_at = now()
    where user_id = p_user_id and course_id = p_course_id and status = 'pending';
    return null;
  end if;

  -- Pernah dicabut: jangan terbitkan ulang otomatis tanpa perubahan baru.
  select max(c.revoked_at) into v_revoked_at
  from public.certificates c
  where c.user_id = p_user_id and c.course_id = p_course_id
    and c.type = 'course' and c.status = 'revoked';
  if v_revoked_at is not null and not exists (
    select 1 from public.submissions s
    join public.assignments a on a.id = s.assignment_id
    join public.lessons l on l.id = a.lesson_id
    join public.modules m on m.id = l.module_id
    where m.course_id = p_course_id and s.user_id = p_user_id
      and coalesce(s.graded_at, s.submitted_at) > v_revoked_at
    union all
    select 1 from public.quiz_attempts qa
    join public.quizzes q on q.id = qa.quiz_id
    join public.lessons l on l.id = q.lesson_id
    join public.modules m on m.id = l.module_id
    where m.course_id = p_course_id and qa.user_id = p_user_id
      and qa.attempted_at > v_revoked_at
    union all
    select 1 from public.questionnaire_responses qr
    join public.questionnaires qq on qq.id = qr.questionnaire_id
    join public.lessons l on l.id = qq.lesson_id
    join public.modules m on m.id = l.module_id
    where m.course_id = p_course_id and qr.user_id = p_user_id
      and qr.submitted_at > v_revoked_at
    union all
    select 1 from public.discussions d
    join public.lessons l on l.id = d.lesson_id
    join public.modules m on m.id = l.module_id
    where m.course_id = p_course_id and d.user_id = p_user_id
      and coalesce(d.moderation_status, 'disetujui') = 'disetujui'
      and d.created_at > v_revoked_at
  ) then
    update public.course_certificate_queue
    set status = 'cancelled', updated_at = now()
    where user_id = p_user_id and course_id = p_course_id and status = 'pending';
    return null;
  end if;

  select p.name into v_recipient from public.profiles p where p.id = p_user_id;
  select * into v_issued from public.issue_certificate_row(
    p_user_id, p_course_id, 'course', 'SVS-CRS', round(v_grade)::int,
    null, v_recipient, v_course.title, null, null, null, null, null, null);
  if not v_issued.already_issued then
    perform log_certificate_audit(v_issued.cert_id, 'issue', null, 'valid',
      'Sertifikat course diterbitkan otomatis oleh sistem; semua komponen lengkap, nilai akhir ' || round(v_grade)::int || '.');
  end if;

  -- Tutup antrean pending lama sebagai issued; bila tidak ada, catat baris
  -- issued supaya status terbaca lewat RPC antrean (tanpa SLA pending).
  update public.course_certificate_queue
  set status = 'issued', final_grade = v_grade,
      certificate_id = v_issued.cert_id, issued_by = null,
      issued_at = now(), deadline_at = now(), escalated_at = null,
      updated_at = now()
  where user_id = p_user_id and course_id = p_course_id and status = 'pending'
  returning id into v_queue_id;
  if v_queue_id is null then
    insert into public.course_certificate_queue
      (user_id, course_id, status, final_grade, ready_at, deadline_at,
       certificate_id, issued_by, issued_at)
    values
      (p_user_id, p_course_id, 'issued', v_grade, now(), now(),
       v_issued.cert_id, null, now())
    returning id into v_queue_id;
  end if;
  return v_queue_id;
end;
$function$;

create or replace function public.trg_course_cert_queue_from_questionnaire()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare v_course uuid;
begin
  begin
    select m.course_id into v_course
    from public.questionnaires q
    join public.lessons l on l.id = q.lesson_id
    join public.modules m on m.id = l.module_id
    where q.id = new.questionnaire_id;
    if v_course is not null then
      perform public.ensure_course_certificate_queue(new.user_id, v_course);
    end if;
  exception when others then null;
  end;
  return new;
end;
$$;
drop trigger if exists trg_course_cert_queue_questionnaire on public.questionnaire_responses;
create trigger trg_course_cert_queue_questionnaire
  after insert or update on public.questionnaire_responses
  for each row execute function public.trg_course_cert_queue_from_questionnaire();

-- ===========================================================================
-- 8) + 9) submissions: skor 0..max_score, penilai hanya kolom penilaian,
--    co-teacher bisa membaca/menilai (is_course_teacher).
-- ===========================================================================
create or replace function public.guard_submission_grading_165()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_max int;
  v_course uuid;
  v_is_grader boolean;
begin
  select a.max_score, m.course_id into v_max, v_course
  from public.assignments a
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  where a.id = new.assignment_id;
  if new.score is not null and v_max is not null
     and (new.score < 0 or new.score > v_max) then
    raise exception 'Skor harus antara 0 dan %.', v_max;
  end if;
  if tg_op = 'UPDATE' and auth.uid() is not null and auth.uid() <> old.user_id then
    v_is_grader := public.is_admin()
      or (v_course is not null and public.is_course_teacher(v_course));
    if v_is_grader then
      -- Penilai hanya boleh mengubah kolom penilaian.
      if new.assignment_id is distinct from old.assignment_id
         or new.user_id is distinct from old.user_id
         or new.content is distinct from old.content
         or new.file_url is distinct from old.file_url
         or new.submitted_at is distinct from old.submitted_at
         or new.is_draft is distinct from old.is_draft
         or new.version is distinct from old.version
         or new.is_late is distinct from old.is_late then
        raise exception 'Penilai hanya bisa mengubah skor, umpan balik, dan waktu penilaian.';
      end if;
      if new.graded_by is distinct from old.graded_by
         and new.graded_by is not null
         and new.graded_by <> auth.uid() then
        raise exception 'Penilai tidak bisa dicatat atas nama orang lain.';
      end if;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_zz_guard_submission_grading_165 on public.submissions;
create trigger trg_zz_guard_submission_grading_165
  before insert or update on public.submissions
  for each row execute function public.guard_submission_grading_165();

drop policy if exists submissions_select_mentor on public.submissions;
create policy submissions_select_mentor on public.submissions
  for select to authenticated
  using (
    exists (
      select 1
      from public.assignments a
      join public.lessons l on l.id = a.lesson_id
      join public.modules m on m.id = l.module_id
      where a.id = submissions.assignment_id
        and public.is_course_teacher(m.course_id)
    )
  );
drop policy if exists submissions_update_mentor on public.submissions;
create policy submissions_update_mentor on public.submissions
  for update to authenticated
  using (
    exists (
      select 1
      from public.assignments a
      join public.lessons l on l.id = a.lesson_id
      join public.modules m on m.id = l.module_id
      where a.id = submissions.assignment_id
        and public.is_course_teacher(m.course_id)
    )
  )
  with check (
    exists (
      select 1
      from public.assignments a
      join public.lessons l on l.id = a.lesson_id
      join public.modules m on m.id = l.module_id
      where a.id = submissions.assignment_id
        and public.is_course_teacher(m.course_id)
    )
  );

-- ===========================================================================
-- 9) + 11) Gradebook: co-teacher + Founder membaca.
--    Salinan fungsi live; hanya v_is_mentor memakai is_course_teacher
--    dan v_is_founder ditambahkan ke akses/scope/viewers.
-- ===========================================================================
CREATE OR REPLACE FUNCTION public.get_course_gradebook(p_course_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_course_title text;
  v_mentor_id uuid;
  v_is_admin boolean;
  v_is_founder boolean;
  v_is_mentor boolean;
  v_is_student boolean;
  v_lessons_total int;
  v_vcon_scheduled int;
  v_passing numeric := 70;
  v_result jsonb;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;

  select c.title, c.mentor_id into v_course_title, v_mentor_id
  from public.courses c
  where c.id = p_course_id;
  if not found then
    raise exception 'course tidak ditemukan';
  end if;

  v_is_admin := public.is_admin();
  v_is_founder := public.is_founder();
  -- 165: co-teacher (course_teachers) sama seperti mentor utama.
  v_is_mentor := public.is_course_teacher(p_course_id);
  select exists (
    select 1 from public.enrollments e
    where e.course_id = p_course_id and e.user_id = auth.uid()
  ) into v_is_student;

  if not (v_is_admin or v_is_founder or v_is_mentor or v_is_student) then
    raise exception 'tidak memiliki akses ke Grade Book course ini';
  end if;

  select coalesce(r.passing_grade, 70) into v_passing
  from public.rps r where r.code = 'SVS-SEM1' limit 1;
  v_passing := coalesce(v_passing, 70);

  select count(*) into v_lessons_total
  from public.lessons l
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course_id;

  select count(*) into v_vcon_scheduled
  from public.live_classes lc
  where lc.course_id = p_course_id;

  with
  course_lessons as (
    select l.id as lesson_id
    from public.lessons l
    join public.modules m on m.id = l.module_id
    where m.course_id = p_course_id
  ),
  pretest_lessons as (
    select distinct q.lesson_id
    from public.quizzes q
    where q.lesson_id in (select lesson_id from course_lessons)
      and coalesce(q.kind, 'quiz') = 'pretest'
      and not coalesce(q.is_archived, false)
  ),
  posttest_lessons as (
    select distinct q.lesson_id
    from public.quizzes q
    where q.lesson_id in (select lesson_id from course_lessons)
      and coalesce(q.kind, 'quiz') = 'posttest'
      and not coalesce(q.is_archived, false)
  ),
  tugas_lessons as (
    select distinct a.lesson_id
    from public.assignments a
    where a.lesson_id in (select lesson_id from course_lessons)
      and a.counts_toward_grade
  ),
  forum_lessons as (
    select distinct d.lesson_id
    from public.discussions d
    where d.lesson_id in (select lesson_id from course_lessons)
  ),
  kuesioner_lessons as (
    select distinct q.lesson_id
    from public.questionnaires q
    where q.lesson_id in (select lesson_id from course_lessons)
  ),
  viewers as (
    select e.user_id
    from public.enrollments e
    where e.course_id = p_course_id
      and (v_is_admin or v_is_founder or v_is_mentor or e.user_id = auth.uid())
  ),
  pre_best as (
    select a.user_id, q.lesson_id, max(a.score) as best
    from public.quiz_attempts a
    join public.quizzes q on q.id = a.quiz_id
    where a.user_id in (select user_id from viewers)
      and q.lesson_id in (select lesson_id from pretest_lessons)
      and coalesce(q.kind, 'quiz') = 'pretest'
      and not coalesce(q.is_archived, false)
      and a.score is not null
    group by a.user_id, q.lesson_id
  ),
  pre_done as (
    select distinct a.user_id, q.lesson_id
    from public.quiz_attempts a
    join public.quizzes q on q.id = a.quiz_id
    where a.user_id in (select user_id from viewers)
      and q.lesson_id in (select lesson_id from pretest_lessons)
      and coalesce(q.kind, 'quiz') = 'pretest'
      and not coalesce(q.is_archived, false)
  ),
  post_best as (
    select a.user_id, q.lesson_id, max(a.score) as best
    from public.quiz_attempts a
    join public.quizzes q on q.id = a.quiz_id
    where a.user_id in (select user_id from viewers)
      and q.lesson_id in (select lesson_id from posttest_lessons)
      and coalesce(q.kind, 'quiz') = 'posttest'
      and not coalesce(q.is_archived, false)
      and a.score is not null
    group by a.user_id, q.lesson_id
  ),
  post_done as (
    select distinct a.user_id, q.lesson_id
    from public.quiz_attempts a
    join public.quizzes q on q.id = a.quiz_id
    where a.user_id in (select user_id from viewers)
      and q.lesson_id in (select lesson_id from posttest_lessons)
      and coalesce(q.kind, 'quiz') = 'posttest'
      and not coalesce(q.is_archived, false)
  ),
  tugas_done as (
    select distinct s.user_id, a.lesson_id
    from public.submissions s
    join public.assignments a on a.id = s.assignment_id
    where s.user_id in (select user_id from viewers)
      and a.lesson_id in (select lesson_id from tugas_lessons)
      and a.counts_toward_grade
      and s.is_draft = false
  ),
  -- Skor tugas = submission dinilai TERBARU per tugas (selaras
  -- course_final_grade), bukan rata-rata semua versi.
  tugas_scores as (
    select distinct on (s.user_id, s.assignment_id)
      s.user_id, coalesce(a.kind, 'weekly') as kind, s.score
    from public.submissions s
    join public.assignments a on a.id = s.assignment_id
    where s.user_id in (select user_id from viewers)
      and a.lesson_id in (select lesson_id from tugas_lessons)
      and a.counts_toward_grade
      and s.is_draft = false
      and s.score is not null
    order by s.user_id, s.assignment_id, s.submitted_at desc, s.id desc
  ),
  forum_posts as (
    select d.user_id, d.lesson_id, count(*) as cnt
    from public.discussions d
    where d.user_id in (select user_id from viewers)
      and d.lesson_id in (select lesson_id from forum_lessons)
    group by d.user_id, d.lesson_id
  ),
  -- Skor partisipasi hanya dari postingan disetujui moderasi,
  -- selaras course_final_grade.
  forum_posts_approved as (
    select d.user_id, d.lesson_id, count(*) as cnt
    from public.discussions d
    where d.user_id in (select user_id from viewers)
      and d.lesson_id in (select lesson_id from forum_lessons)
      and coalesce(d.moderation_status, 'disetujui') = 'disetujui'
    group by d.user_id, d.lesson_id
  ),
  kues_done as (
    select distinct r.user_id, q.lesson_id
    from public.questionnaire_responses r
    join public.questionnaires q on q.id = r.questionnaire_id
    where r.user_id in (select user_id from viewers)
      and q.lesson_id in (select lesson_id from kuesioner_lessons)
  ),
  materi_done as (
    select distinct lp.user_id, lp.lesson_id
    from public.lesson_progress lp
    where lp.user_id in (select user_id from viewers)
      and lp.lesson_id in (select lesson_id from course_lessons)
      and lp.status in ('in_progress', 'completed')
  ),
  per_user as (
    select
      v.user_id,
      (select count(*) from pre_done pd where pd.user_id = v.user_id) as pre_done,
      (select count(*) from pretest_lessons) as pre_total,
      (select round(avg(pb.best), 1) from pre_best pb where pb.user_id = v.user_id) as pre_avg,
      (select count(*) from post_done pd where pd.user_id = v.user_id) as post_done,
      (select count(*) from posttest_lessons) as post_total,
      (select round(avg(pb.best), 1) from post_best pb where pb.user_id = v.user_id) as post_avg,
      (select count(*) from tugas_done td where td.user_id = v.user_id) as tugas_done,
      (select count(*) from tugas_lessons) as tugas_total,
      (select round(avg(ts.score), 1) from tugas_scores ts where ts.user_id = v.user_id and ts.kind = 'weekly') as tugas_avg_weekly,
      (select round(avg(ts.score), 1) from tugas_scores ts where ts.user_id = v.user_id and ts.kind = 'final_practice') as tugas_avg_final,
      (select min(ts.score) from tugas_scores ts where ts.user_id = v.user_id and ts.kind = 'final_practice') as final_practice_min,
      (select count(*) from forum_posts fp where fp.user_id = v.user_id and fp.cnt >= 2) as forum_done,
      (select count(*) from forum_lessons) as forum_total,
      (select coalesce(sum(fp.cnt), 0) from forum_posts fp where fp.user_id = v.user_id) as forum_posts,
      (select case when count(*) = 0 then null
              else least(100, count(*) * 10 + sum(least(10, fp.cnt * 2)))
              end
       from forum_posts_approved fp where fp.user_id = v.user_id) as discussion_score,
      (select count(*) from kues_done kd where kd.user_id = v.user_id) as kues_done,
      (select count(*) from kuesioner_lessons) as kues_total,
      (select count(*) from materi_done md where md.user_id = v.user_id) as materi_done,
      v_lessons_total as materi_total,
      -- Status resmi dari server (162): frontend tidak menghitung lulus.
      public.course_final_grade(p_course_id, v.user_id) as final_grade,
      public.course_certificate_eligible_grade(p_course_id, v.user_id) as eligible_grade,
      (select c.serial from public.certificates c
       where c.user_id = v.user_id and c.course_id = p_course_id
         and c.type = 'course' and c.status = 'valid'
       order by c.issued_at desc limit 1) as certificate_serial
    from viewers v
  )
  select jsonb_build_object(
    'course_id', p_course_id,
    'course_title', v_course_title,
    'lessons_total', v_lessons_total,
    'viewer_scope', case when (v_is_admin or v_is_founder or v_is_mentor) then 'all' else 'self' end,
    'vcon_scheduled', v_vcon_scheduled,
    'passing_grade', v_passing,
    'participants', coalesce(
      (select jsonb_agg(
        jsonb_build_object(
          'user_id', u.user_id,
          'name', p.name,
          'province', coalesce(rp.name, s.province),
          'regency', coalesce(rr.name, s.regency),
          'school', coalesce(s.name, p.school),
          'pretest', jsonb_build_object('done', u.pre_done, 'total', u.pre_total, 'avg', u.pre_avg),
          'posttest', jsonb_build_object('done', u.post_done, 'total', u.post_total, 'avg', u.post_avg),
          'tugas', jsonb_build_object('done', u.tugas_done, 'total', u.tugas_total, 'avg_weekly', u.tugas_avg_weekly, 'avg_final', u.tugas_avg_final),
          'forum', jsonb_build_object('done', u.forum_done, 'total', u.forum_total, 'posts', u.forum_posts, 'discussion_score', u.discussion_score),
          'kuesioner', jsonb_build_object('done', u.kues_done, 'total', u.kues_total),
          'materi', jsonb_build_object('done', u.materi_done, 'total', u.materi_total),
          'final_grade', u.final_grade,
          'eligible_grade', u.eligible_grade,
          'certificate_serial', u.certificate_serial,
          'final_practice_min', u.final_practice_min
        ) order by p.name
      )
      from per_user u
      join public.profiles p on p.id = u.user_id
      left join public.schools s on s.id = p.school_id
      left join public.ref_provinces rp on rp.code = p.province
      left join public.ref_regencies rr on rr.code = p.regency),
      '[]'::jsonb
    )
  ) into v_result;

  return v_result;
end;
$function$;

-- ===========================================================================
-- 10) get_exam_questions: pratinjau admin/mentor pengampu/founder
--     (termasuk penjelasan); siswa tetap lewat assert_exam_eligible.
-- ===========================================================================
create or replace function public.get_exam_questions(p_exam_id uuid)
returns table(id uuid, exam_id uuid, kind text, question text, options jsonb, explanation text, order_index integer, created_at timestamp with time zone)
language plpgsql
stable security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_course uuid;
  v_preview boolean;
  v_submitted boolean;
begin
  if v_uid is null then raise exception 'harus login'; end if;
  select course_id into v_course
  from public.competency_exams where id = p_exam_id;
  if not found then raise exception 'ujian tidak ditemukan'; end if;
  v_preview := public.is_admin() or public.is_founder()
    or (v_course is not null and public.is_course_teacher(v_course));
  if not v_preview then
    perform public.assert_exam_eligible(p_exam_id, v_uid);
  end if;
  select exists (
    select 1 from public.exam_attempts
    where exam_id = p_exam_id and user_id = v_uid
  ) into v_submitted;
  return query
    select q.id, q.exam_id, q.kind, q.question, q.options,
           case when v_preview or v_submitted then q.explanation else null end,
           q.order_index, q.created_at
    from public.exam_questions q
    where q.exam_id = p_exam_id
    order by q.order_index, q.created_at;
end;
$$;
revoke all on function public.get_exam_questions(uuid) from public, anon;
grant execute on function public.get_exam_questions(uuid) to authenticated;

-- ===========================================================================
-- 12) Office hour booking server: siswa non-SMP, sesi mendatang, kapasitas.
-- ===========================================================================
drop policy if exists office_hour_bookings_insert_own on public.office_hour_bookings;
create policy office_hour_bookings_insert_own on public.office_hour_bookings
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.is_muda_student(auth.uid())
  );

create or replace function public.guard_office_hour_booking()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session record;
  v_booked int;
begin
  if auth.uid() is null then
    return new; -- seed/service role
  end if;
  if tg_op = 'UPDATE' then
    -- Pindah sesi/pemilik hanya admin; batalkan (booked->cancelled)
    -- selalu boleh untuk pihak terkait (policy update_party).
    if (new.office_hour_id is distinct from old.office_hour_id
        or new.user_id is distinct from old.user_id)
       and not public.is_admin() then
      raise exception 'Pemesanan tidak bisa dipindahkan ke sesi/orang lain.';
    end if;
    if new.status is not distinct from old.status
       and new.office_hour_id is not distinct from old.office_hour_id
       and new.user_id is not distinct from old.user_id then
      return new;
    end if;
    if new.status = 'cancelled' then
      return new;
    end if;
  end if;
  -- Insert booked / rebook cancelled->booked / admin memindahkan:
  if new.status = 'booked' then
    if not public.is_muda_student(new.user_id) then
      raise exception 'Jam konsultasi hanya untuk siswa SMA/SMK (Sineas Muda).';
    end if;
    -- Kunci baris sesi: dua pemesanan bersamaan tidak bisa sama-sama
    -- lolos melewati kapasitas.
    select starts_at, capacity into v_session
    from public.office_hours
    where id = new.office_hour_id
    for update;
    if not found then
      raise exception 'Sesi jam konsultasi tidak ditemukan.';
    end if;
    if v_session.starts_at is null or v_session.starts_at <= now() then
      raise exception 'Sesi jam konsultasi ini sudah lewat.';
    end if;
    if v_session.capacity is not null then
      select count(*) into v_booked
      from public.office_hour_bookings
      where office_hour_id = new.office_hour_id
        and status = 'booked'
        and id is distinct from new.id;
      if v_booked >= v_session.capacity then
        raise exception 'Kapasitas jam konsultasi ini sudah penuh.';
      end if;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_office_hour_booking on public.office_hour_bookings;
create trigger trg_guard_office_hour_booking
  before insert or update on public.office_hour_bookings
  for each row execute function public.guard_office_hour_booking();

-- ===========================================================================
-- 13) Pisahkan katalog vs isi kursus.
--     can_read_course_catalog = logika lama can_read_course (163):
--       katalog kursus terbit sesuai jenjang boleh dilihat siswa.
--     can_read_course (baru) = ISI: admin/founder/pengampu/enrolled
--       (+consent SMP). Semua policy lama yang memakai can_read_course/
--       can_read_lesson (modules, lessons, assignments, quizzes,
--       questionnaires, discussions, lesson_resources, competency_exams)
--       otomatis menjadi isi-enrolled saja; baris katalog courses tetap
--       memakai policy courses_select_authenticated sendiri.
-- ===========================================================================
create or replace function public.can_read_course_catalog(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() or public.is_founder()
    or public.is_course_teacher(p_course_id)
    or exists (
      select 1 from public.courses c
      where c.id = p_course_id and c.mentor_id = auth.uid()
    )
    or (
      public.smp_account_active()
      and exists (
        select 1 from public.enrollments e
        where e.course_id = p_course_id and e.user_id = auth.uid()
      )
    )
    or exists (
      select 1
      from public.courses c
      join public.profiles p on p.id = auth.uid() and p.role = 'siswa'
      where c.id = p_course_id
        and c.is_published
        and public.smp_account_active()
        and case
          when p.jenjang is null
            then coalesce(c.jenjang, array['sma', 'smk']::text[]) && array['sma', 'smk']::text[]
          else coalesce(c.jenjang, array['sma', 'smk']::text[]) @> array[p.jenjang]
        end
    );
$$;
revoke all on function public.can_read_course_catalog(uuid) from public, anon;
grant execute on function public.can_read_course_catalog(uuid) to authenticated;

create or replace function public.can_read_course(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() or public.is_founder()
    or public.is_course_teacher(p_course_id)
    or exists (
      select 1 from public.courses c
      where c.id = p_course_id and c.mentor_id = auth.uid()
    )
    or (
      public.smp_account_active()
      and exists (
        select 1 from public.enrollments e
        where e.course_id = p_course_id and e.user_id = auth.uid()
      )
    );
$$;

-- Jumlah pertemuan katalog tanpa membuka isi lesson (pengganti hitung
-- modules/lessons di kartu katalog Akademi untuk siswa belum enrolled).
create or replace function public.get_course_lesson_counts()
returns table(course_id uuid, lesson_count bigint)
language sql
stable
security definer
set search_path = public
as $$
  select m.course_id, count(l.id)
  from public.modules m
  join public.lessons l on l.module_id = m.id
  where public.can_read_course_catalog(m.course_id)
  group by m.course_id;
$$;
revoke all on function public.get_course_lesson_counts() from public, anon;
grant execute on function public.get_course_lesson_counts() to authenticated;

-- Ringkasan publik katalog (162) + nama mentor disamarkan untuk siswa SMP.
create or replace function public.get_public_course(p_course_id uuid)
returns jsonb
language sql
stable security definer
set search_path = public
as $$
  select jsonb_build_object(
    'course', (
      select row_to_json(c)
      from (
        select id, title, description, category, level, mentor_id, cover_url, created_at
        from public.courses
        where id = p_course_id and is_published
      ) c
    ),
    'mentor_name', (
      select case when public.is_smp_student(auth.uid())
                  then 'Mentor Sineas' else p.name end
      from public.profiles p
      where p.id = (select mentor_id from public.courses where id = p_course_id and is_published)
    ),
    'modules', coalesce((
      select jsonb_agg(row_to_json(m))
      from (
        select id, course_id, title, order_index, release_label
        from public.modules
        where course_id = p_course_id
          and exists (
            select 1 from public.courses c
            where c.id = p_course_id and c.is_published
          )
      ) m
    ), '[]'::jsonb),
    'lessons', coalesce((
      select jsonb_agg(row_to_json(l))
      from (
        select l.id, l.module_id, l.title, l.lesson_code, l.order_index
        from public.lessons l
        join public.modules m on m.id = l.module_id
        join public.courses c on c.id = m.course_id
        where m.course_id = p_course_id and c.is_published
      ) l
    ), '[]'::jsonb)
  )
$$;

-- ===========================================================================
-- B) create_notification: penerima siswa SMP (Sineas Cilik) hanya dari
--    staf (admin/founder/mentor) atau diri sendiri — siswa lain tidak
--    bisa mengirimi anak notifikasi (kontak lintas jenjang). Penerima
--    non-SMP (siswa SMA/SMK, mentor, admin, founder) boleh dikirimi
--    siswa, supaya notifikasi balasan diskusi Sineas Muda
--    (LessonDetailPage: balasan -> penulis induk) tetap jalan, begitu
--    pula siswa->mentor/admin (diskusi, proyek dikirim) dan
--    mentor/admin->siswa (nilai, sertifikat).
-- ===========================================================================
create or replace function public.create_notification(
  p_user_id uuid, p_kind text, p_title text,
  p_body text default null, p_data jsonb default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'penerima notifikasi tidak ditemukan';
  end if;
  -- Satu-satunya larangan: penerima siswa SMP dari pengirim non-staf
  -- selain dirinya sendiri. Penerima non-SMP bebas dikirimi siswa
  -- (balasan diskusi Muda), staf bebas mengirimi siapa pun.
  if public.is_smp_student(p_user_id)
     and p_user_id <> auth.uid()
     and not (public.is_admin() or public.is_founder() or public.is_mentor()) then
    raise exception 'notifikasi ke siswa Sineas Cilik hanya bisa dikirim mentor, admin, founder, atau diri sendiri.';
  end if;
  insert into public.notifications (user_id, kind, title, body, data)
  values (p_user_id, p_kind, p_title, p_body, p_data)
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.create_notification(uuid, text, text, text, jsonb)
  from public, anon;
grant execute on function public.create_notification(uuid, text, text, text, jsonb)
  to authenticated;

-- ===========================================================================
-- C) Fungsi internal tidak bisa dipanggil lewat RPC publik.
--    queue_welcome_email/enqueue_registration_notification hanya
--    dipanggil trigger/fungsi server (owner tetap bisa); publish_due_
--    announcements dipanggil frontend saat daftar pengumuman dimuat,
--    jadi authenticated tetap, anon/public dicabut.
-- ===========================================================================
revoke all on function public.queue_welcome_email(uuid, text, text, text)
  from public, anon, authenticated;
revoke all on function public.enqueue_registration_notification(uuid, text)
  from public, anon, authenticated;
revoke all on function public.publish_due_announcements()
  from public, anon;
grant execute on function public.publish_due_announcements() to authenticated;

-- ===========================================================================
-- D) TRUNCATE/REFERENCES/TRIGGER tidak pernah dibutuhkan API:
--    cabut dari anon/authenticated di semua tabel+view public,
--    dan dari default privileges tabel schema public.
--    Default privileges FUNCTIONS sengaja tidak diubah.
-- ===========================================================================
revoke truncate, references, trigger
  on all tables in schema public from anon, authenticated;
alter default privileges in schema public
  revoke truncate, references, trigger on tables from anon, authenticated;
do $$
begin
  -- Tabel yang nanti dibuat role supabase_admin (dashboard) juga bersih;
  -- bila role pelaksana tidak berhak, catat sebagai notice, jangan gagalkan
  -- seluruh migrasi (jalur utama postgres di atas sudah berlaku).
  begin
    execute 'alter default privileges for role supabase_admin in schema public '
         || 'revoke truncate, references, trigger on tables from anon, authenticated';
  exception when insufficient_privilege then
    raise notice '165: default privileges supabase_admin tidak bisa diubah oleh role ini; ulangi sebagai supabase_admin bila perlu.';
  end;
end $$;

-- ===========================================================================
-- E) Batas bucket. Gambar: jpeg/png/webp/gif/avif/heic/heif (tanpa SVG:
--    vektor skrip di bucket publik = XSS), 10MB. lesson-resources &
--    library-files: HANYA batas ukuran 100MB, MIME sengaja TIDAK
--    dibatasi (allowed_mime_types tetap null) karena isinya sah
--    beragam — template Excel/Word, PDF, gambar, video ajar.
--    Bucket TIDAK diprivatkan di sini.
-- ===========================================================================
update storage.buckets
set file_size_limit = 10 * 1024 * 1024,
    allowed_mime_types = array[
      'image/jpeg', 'image/png', 'image/webp', 'image/gif',
      'image/avif', 'image/heic', 'image/heif'
    ]
where id in ('profile-photos', 'community-avatars', 'film-posters',
             'event-posters', 'library-images');

update storage.buckets
set file_size_limit = 104857600, -- 100MB
    allowed_mime_types = null
where id in ('lesson-resources', 'library-files');

-- ===========================================================================
-- Verifikasi dalam transaksi: gagal = seluruh migrasi batal.
-- ===========================================================================
do $$
declare
  v_bad int;
begin
  -- Trigger kunci terpasang.
  select count(*) into v_bad
  from (values
    ('profiles', 'trg_enforce_smp_min_age'),
    ('profiles', 'trg_guard_profile_birth_jenjang_change'),
    ('final_projects', 'trg_guard_final_project_insert'),
    ('final_projects', 'trg_guard_final_project_update'),
    ('final_project_members', 'trg_guard_final_project_member_write'),
    ('submissions', 'trg_guard_submission_insert_165'),
    ('submissions', 'trg_zz_guard_submission_grading_165'),
    ('enrollments', 'trg_guard_enrollment_admin_write'),
    ('questionnaire_responses', 'trg_course_cert_queue_questionnaire'),
    ('office_hour_bookings', 'trg_guard_office_hour_booking')
  ) as expected(tbl, trg)
  where not exists (
    select 1 from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = expected.tbl
      and t.tgname = expected.trg and not t.tgisinternal
  );
  if v_bad > 0 then
    raise exception 'Verifikasi 165 gagal: % trigger kunci tidak terpasang.', v_bad;
  end if;

  -- A/D: tidak ada grant tulis view + truncate/references/trigger tersisa.
  select count(*) into v_bad
  from information_schema.role_table_grants
  where table_schema = 'public'
    and grantee in ('anon', 'authenticated')
    and (
      privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER')
      or (table_name in ('public_profiles', 'approved_mentor_ids')
          and privilege_type in ('INSERT', 'UPDATE', 'DELETE'))
    );
  if v_bad > 0 then
    raise exception 'Verifikasi 165 gagal: % grant berbahaya masih tersisa.', v_bad;
  end if;

  -- B/C: fungsi internal tidak executable anon/public.
  select count(*) into v_bad
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in ('create_notification', 'queue_welcome_email',
                      'enqueue_registration_notification',
                      'publish_due_announcements')
    and (
      has_function_privilege('anon', p.oid, 'execute')
      or (p.proname in ('queue_welcome_email', 'enqueue_registration_notification')
          and has_function_privilege('authenticated', p.oid, 'execute'))
    );
  if v_bad > 0 then
    raise exception 'Verifikasi 165 gagal: % fungsi internal masih executable publik.', v_bad;
  end if;

  -- E: bucket terbatas sesuai daftar (bucket yang tidak ada = gagal,
  -- supaya salah nama tidak lolos diam-diam). Bucket gambar wajib
  -- daftar MIME; lesson-resources/library-files wajib MIME null
  -- (hanya batas ukuran 100MB, format template/video sah).
  select count(*) into v_bad
  from (values
    ('profile-photos', 10485760, true), ('community-avatars', 10485760, true),
    ('film-posters', 10485760, true), ('event-posters', 10485760, true),
    ('library-images', 10485760, true),
    ('lesson-resources', 104857600, false), ('library-files', 104857600, false)
  ) as expected(id, lim, mime_wajib)
  where not exists (
    select 1 from storage.buckets b
    where b.id = expected.id
      and b.file_size_limit = expected.lim
      and case
        when expected.mime_wajib
          then b.allowed_mime_types is not null
           and cardinality(b.allowed_mime_types) > 0
        else b.allowed_mime_types is null
      end
  );
  if v_bad > 0 then
    raise exception 'Verifikasi 165 gagal: % bucket belum terbatas.', v_bad;
  end if;

  -- Data lama yang akan melanggar aturan usia baru: hanya notice
  -- (grandfathered; trigger hanya berlaku saat kolom disentuh).
  select count(*) into v_bad
  from public.profiles
  where role = 'siswa' and birth_date is null;
  if v_bad > 0 then
    raise notice '165: % siswa lama birth_date kosong (grandfathered, lengkapi lewat admin).', v_bad;
  end if;
end $$;

commit;

-- Ringkasan hasil (dibaca coordinator setelah apply):
select
  (select count(*) from pg_trigger t
   join pg_class c on c.oid = t.tgrelid
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and (t.tgname like '%165%'
      or t.tgname in ('trg_guard_final_project_insert',
                      'trg_guard_final_project_update',
                      'trg_guard_final_project_member_write',
                      'trg_guard_enrollment_admin_write',
                      'trg_guard_office_hour_booking',
                      'trg_guard_profile_birth_jenjang_change',
                      'trg_course_cert_queue_questionnaire'))) as trigger_165,
  (select count(*) from storage.buckets
   where file_size_limit is not null) as bucket_terbatas,
  (select count(*) from information_schema.role_table_grants
   where table_schema = 'public' and grantee in ('anon', 'authenticated')
     and privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER')) as grant_berbahaya_tersisa;
