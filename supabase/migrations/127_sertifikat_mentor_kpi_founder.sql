-- 127 (14 Des 2026) — Sertifikat mentor berbasis KPI, diterbitkan Founder.
-- Keputusan Arif: urusan Founder ditangani Founder; admin hanya memantau
-- sertifikat mentor, tidak bisa menerbitkan/mencabut lagi.
--
-- Gerbang KPI per mentor per kursus per periode, dihitung SERVER dari
-- data nyata (mentor_kpi_snapshot):
--   1. Mengampu >= 3 bulan ATAU satu angkatan selesai (ada siswa dengan
--      sertifikat kursus valid di kursus ini).
--   2. >= 5 siswa aktif dibimbing (terdaftar + punya aktivitas belajar
--      di kursus: progres pelajaran / tugas terkumpul / diskusi).
--   3. >= 90% tugas (bukan draft) dinilai, tiap penilaian maks 3 hari
--      sejak terkumpul, dan tidak ada tugas belum dinilai yang sudah
--      lewat 3 hari. Tugas dinilai tanpa timestamp penilaian dihitung
--      "belum ada data waktu penilaian" dan menggagalkan syarat ini
--      (trigger baru mencatat graded_at/graded_by di server).
--   4. Rating siswa >= 4/5 BILA ada rating. Bila belum ada rating,
--      syarat ini TIDAK menggagalkan tetapi ditandai jelas
--      "belum ada data" di panel Founder dan di sertifikat (angka tidak
--      dikarang); Founder melihat tandanya sebelum menerbitkan.
--   5. Tanpa pelanggaran terbukti: laporan moderasi berstatus resolved
--      atas akun/konten mentor ini, laporan diskusi resolved atas
--      diskusi mentor ini, atau tindakan moderasi peringatan/blokir
--      terhadap akun mentor ini. Laporan yang masih terbuka ditampilkan
--      di panel tetapi tidak menggagalkan (belum terbukti).
-- Tanggal mulai mengampu dari data assignment yang ada:
-- course_teachers.created_at (pendamping maupun utama yang tercatat di
-- sana) dan courses.mentor_started_at (dicatat trigger mulai sekarang
-- setiap mentor utama diganti; data lama yang tidak diketahui = NULL =
-- "belum ada data", tidak diisi karangan).
-- Periode sertifikat = tanggal mulai mengampu nyata s.d. tanggal terbit.
-- Angka KPI saat terbit disimpan sebagai snapshot di
-- certificates.mentor_kpi dan dicetak di sertifikat.
-- Satu sertifikat mentor valid per mentor per kursus (indeks unik 126);
-- sesudah dicabut Founder (alasan wajib) bisa terbit ulang serial baru
-- bila KPI masih lolos. Aktivasi kembali sertifikat mentor ditolak:
-- jalur resminya terbit ulang lewat panel KPI. Notifikasi terbit/cabut
-- ke mentor lewat trigger trg_certificates_notify_cascade (126).

begin;

-- ---------------------------------------------------------------------------
-- Kolom snapshot KPI + periode nyata di sertifikat.
-- ---------------------------------------------------------------------------
alter table public.certificates add column if not exists mentor_kpi jsonb;
alter table public.certificates add column if not exists period_start date;
alter table public.certificates add column if not exists period_end date;

-- Tanggal mulai mengampu mentor utama: dicatat mulai sekarang.
alter table public.courses add column if not exists mentor_started_at timestamptz;

create or replace function public.trg_courses_mentor_started()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.mentor_id is not null and new.mentor_started_at is null then
      new.mentor_started_at := now();
    end if;
  elsif new.mentor_id is distinct from old.mentor_id then
    new.mentor_started_at := case when new.mentor_id is null then null else now() end;
  end if;
  return new;
end;
$$;
revoke all on function public.trg_courses_mentor_started() from public, anon, authenticated;
drop trigger if exists trg_courses_mentor_started on public.courses;
create trigger trg_courses_mentor_started
  before insert or update of mentor_id on public.courses
  for each row execute function public.trg_courses_mentor_started();

-- Pencatat penilaian di server: siapa menilai + kapan, tidak bisa dikarang
-- klien. Data lama tanpa graded_at tetap NULL (belum ada data).
alter table public.submissions add column if not exists graded_by uuid
  references public.profiles(id) on delete set null;

create or replace function public.trg_submissions_stamp_grading()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.score is not null and (tg_op = 'INSERT' or old.score is distinct from new.score) then
    new.graded_at := now();
    new.graded_by := coalesce(auth.uid(), new.graded_by);
  elsif new.score is null and tg_op = 'UPDATE' and old.score is not null then
    new.graded_at := null;
    new.graded_by := null;
  end if;
  return new;
end;
$$;
revoke all on function public.trg_submissions_stamp_grading() from public, anon, authenticated;
drop trigger if exists trg_submissions_stamp_grading on public.submissions;
create trigger trg_submissions_stamp_grading
  before insert or update of score on public.submissions
  for each row execute function public.trg_submissions_stamp_grading();

-- ---------------------------------------------------------------------------
-- Rating siswa untuk mentor per kursus (sumber KPI nomor 4).
-- Satu siswa satu rating per mentor per kursus; hanya siswa terdaftar di
-- kursus itu dan hanya untuk mentor pengampu (utama/pendamping) kursus itu.
-- ---------------------------------------------------------------------------
create table if not exists public.mentor_ratings (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  mentor_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, mentor_id, course_id)
);
alter table public.mentor_ratings enable row level security;

drop policy if exists mentor_ratings_select on public.mentor_ratings;
create policy mentor_ratings_select on public.mentor_ratings
  for select to authenticated
  using (student_id = auth.uid() or public.is_admin() or public.is_founder());

drop policy if exists mentor_ratings_insert on public.mentor_ratings;
create policy mentor_ratings_insert on public.mentor_ratings
  for insert to authenticated
  with check (
    student_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'siswa')
    and exists (select 1 from public.enrollments e
                where e.user_id = auth.uid() and e.course_id = mentor_ratings.course_id)
    and exists (select 1 from public.profiles p where p.id = mentor_ratings.mentor_id and p.role = 'mentor')
    and (exists (select 1 from public.courses c
                 where c.id = mentor_ratings.course_id and c.mentor_id = mentor_ratings.mentor_id)
         or exists (select 1 from public.course_teachers ct
                    where ct.course_id = mentor_ratings.course_id and ct.user_id = mentor_ratings.mentor_id))
  );

drop policy if exists mentor_ratings_update on public.mentor_ratings;
create policy mentor_ratings_update on public.mentor_ratings
  for update to authenticated
  using (student_id = auth.uid())
  with check (student_id = auth.uid());

drop policy if exists mentor_ratings_delete on public.mentor_ratings;
create policy mentor_ratings_delete on public.mentor_ratings
  for delete to authenticated
  using (student_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Snapshot KPI satu pasangan (mentor, kursus). Internal: hanya dipanggil
-- RPC panel/penerbitan security definer, tidak di-grant ke klien.
-- ---------------------------------------------------------------------------
create or replace function public.mentor_kpi_snapshot(p_mentor_id uuid, p_course_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_is_main boolean;
  v_is_co boolean;
  v_started timestamptz;
  v_months numeric;
  v_lulusan int;
  v_enrolled int;
  v_active int;
  v_total_sub int;
  v_graded int;
  v_late int;
  v_unknown_timing int;
  v_overdue int;
  v_rating_count int;
  v_rating_avg numeric;
  v_violations int;
  v_open_reports int;
  v_s1 boolean; v_s2 boolean; v_s3 boolean; v_s4 boolean; v_s5 boolean;
begin
  select exists (select 1 from public.courses c
                 where c.id = p_course_id and c.mentor_id = p_mentor_id),
         exists (select 1 from public.course_teachers ct
                 where ct.course_id = p_course_id and ct.user_id = p_mentor_id)
    into v_is_main, v_is_co;

  -- Mulai mengampu: data assignment nyata paling awal yang tersedia.
  select min(t) into v_started from (
    select ct.created_at as t from public.course_teachers ct
    where ct.course_id = p_course_id and ct.user_id = p_mentor_id
    union all
    select c.mentor_started_at from public.courses c
    where c.id = p_course_id and c.mentor_id = p_mentor_id
      and c.mentor_started_at is not null
  ) s;
  v_months := case when v_started is null then null
                   else round((extract(epoch from (now() - v_started)) / 2629746)::numeric, 1) end;

  select count(distinct c.user_id) into v_lulusan
  from public.certificates c
  where c.course_id = p_course_id and c.type = 'course' and c.status = 'valid';

  select count(distinct e.user_id) into v_enrolled
  from public.enrollments e
  join public.profiles p on p.id = e.user_id and p.role = 'siswa'
  where e.course_id = p_course_id;

  select count(distinct e.user_id) into v_active
  from public.enrollments e
  join public.profiles p on p.id = e.user_id and p.role = 'siswa'
  where e.course_id = p_course_id
    and (exists (select 1 from public.lesson_progress lp
                 join public.lessons l on l.id = lp.lesson_id
                 join public.modules m on m.id = l.module_id
                 where lp.user_id = e.user_id and m.course_id = p_course_id)
         or exists (select 1 from public.submissions s
                    join public.assignments a on a.id = s.assignment_id
                    join public.lessons l on l.id = a.lesson_id
                    join public.modules m on m.id = l.module_id
                    where s.user_id = e.user_id and m.course_id = p_course_id
                      and coalesce(s.is_draft, false) = false)
         or exists (select 1 from public.discussions d
                    join public.lessons l on l.id = d.lesson_id
                    join public.modules m on m.id = l.module_id
                    where d.user_id = e.user_id and m.course_id = p_course_id));

  select count(*),
         count(*) filter (where s.score is not null),
         count(*) filter (where s.score is not null and s.graded_at is not null
                            and s.graded_at - s.submitted_at > interval '3 days'),
         count(*) filter (where s.score is not null and s.graded_at is null),
         count(*) filter (where s.score is null
                            and now() - s.submitted_at > interval '3 days')
    into v_total_sub, v_graded, v_late, v_unknown_timing, v_overdue
  from public.submissions s
  join public.assignments a on a.id = s.assignment_id
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course_id and coalesce(s.is_draft, false) = false;

  select count(*), round(avg(r.rating)::numeric, 2)
    into v_rating_count, v_rating_avg
  from public.mentor_ratings r
  where r.mentor_id = p_mentor_id and r.course_id = p_course_id;

  -- Pelanggaran terbukti terhadap mentor ini (semua kursus: integritas
  -- mentor melekat pada orangnya, bukan per kursus).
  select
    (select count(*) from public.moderation_reports mr
     where mr.status = 'resolved'
       and ((mr.target_type = 'user' and mr.target_id = p_mentor_id)
            or (mr.target_type = 'discussion' and exists (
                  select 1 from public.discussions d
                  where d.id = mr.target_id and d.user_id = p_mentor_id))
            or (mr.target_type = 'mentor_group_message' and exists (
                  select 1 from public.mentor_group_messages g
                  where g.id = mr.target_id and g.sender_id = p_mentor_id))
            or (mr.target_type = 'community_post' and exists (
                  select 1 from public.community_posts cp
                  where cp.id = mr.target_id and cp.user_id = p_mentor_id))))
    + (select count(*) from public.discussion_reports dr
       join public.discussions d on d.id = dr.discussion_id
       where dr.status = 'resolved' and d.user_id = p_mentor_id)
    + (select count(*) from public.moderation_actions ma
       where ma.target_type = 'user' and ma.target_id = p_mentor_id
         and ma.action in ('peringatan', 'blokir'))
  into v_violations;

  select count(*) into v_open_reports
  from public.moderation_reports mr
  where mr.status = 'open'
    and ((mr.target_type = 'user' and mr.target_id = p_mentor_id)
         or (mr.target_type = 'discussion' and exists (
               select 1 from public.discussions d
               where d.id = mr.target_id and d.user_id = p_mentor_id))
         or (mr.target_type = 'mentor_group_message' and exists (
               select 1 from public.mentor_group_messages g
               where g.id = mr.target_id and g.sender_id = p_mentor_id)));

  v_s1 := (v_started is not null and v_started <= now() - interval '3 months')
          or v_lulusan >= 1;
  v_s2 := v_active >= 5;
  v_s3 := v_total_sub > 0
          and v_graded::numeric / v_total_sub >= 0.9
          and v_late = 0 and v_unknown_timing = 0 and v_overdue = 0;
  v_s4 := v_rating_count = 0 or v_rating_avg >= 4;
  v_s5 := v_violations = 0;

  return jsonb_build_object(
    'is_main', v_is_main,
    'is_co_mentor', v_is_co,
    'started_at', v_started,
    'months', v_months,
    'period_start', v_started::date,
    'period_end', current_date,
    'graduates', v_lulusan,
    'enrolled_students', v_enrolled,
    'active_students', v_active,
    'submissions_total', v_total_sub,
    'submissions_graded', v_graded,
    'graded_pct', case when v_total_sub > 0
                       then round((v_graded::numeric / v_total_sub * 100), 1) else null end,
    'graded_late', v_late,
    'graded_unknown_timing', v_unknown_timing,
    'overdue_ungraded', v_overdue,
    'rating_count', v_rating_count,
    'rating_avg', v_rating_avg,
    'rating_no_data', v_rating_count = 0,
    'violations', v_violations,
    'open_reports', v_open_reports,
    'syarat', jsonb_build_object(
      'masa_mengampu', v_s1,
      'siswa_aktif', v_s2,
      'tugas_dinilai', v_s3,
      'rating', v_s4,
      'tanpa_pelanggaran', v_s5),
    'eligible', v_s1 and v_s2 and v_s3 and v_s4 and v_s5
  );
end;
$$;
revoke all on function public.mentor_kpi_snapshot(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Panel KPI: Founder (penuh) + admin (pantau baca-saja). Per mentor
-- (utama & pendamping) per kursus: angka nyata, lolos/belum tiap syarat,
-- dan sertifikat mentor yang sedang valid / terakhir dicabut.
-- ---------------------------------------------------------------------------
create or replace function public.get_mentor_kpi_panel()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_rows jsonb;
begin
  if auth.uid() is null then
    raise exception 'harus login untuk membuka panel KPI mentor';
  end if;
  if not (public.is_founder() or public.is_admin()) then
    raise exception 'panel KPI mentor hanya untuk Founder dan admin (pantau)';
  end if;

  select coalesce(jsonb_agg(row_data order by row_data ->> 'mentor_name', row_data ->> 'course_title'), '[]'::jsonb)
    into v_rows
  from (
    select jsonb_build_object(
      'mentor_id', pair.mentor_id,
      'mentor_name', p.name,
      'course_id', pair.course_id,
      'course_title', c.title,
      'jenjang', c.jenjang,
      'kpi', public.mentor_kpi_snapshot(pair.mentor_id, pair.course_id),
      'certificate', (
        select jsonb_build_object(
          'id', cert.id, 'serial', cert.serial, 'status', cert.status,
          'issued_at', cert.issued_at, 'period_start', cert.period_start,
          'period_end', cert.period_end, 'mentor_kpi', cert.mentor_kpi,
          'revoked_at', cert.revoked_at,
          'revocation_reason', cert.revocation_reason)
        from public.certificates cert
        where cert.type = 'mentor' and cert.user_id = pair.mentor_id
          and cert.course_id = pair.course_id
        order by (cert.status = 'valid') desc, cert.issued_at desc
        limit 1)
    ) as row_data
    from (
      select c2.mentor_id as mentor_id, c2.id as course_id
      from public.courses c2 where c2.mentor_id is not null
      union
      select ct.user_id, ct.course_id from public.course_teachers ct
    ) pair
    join public.profiles p on p.id = pair.mentor_id and p.role = 'mentor'
    join public.courses c on c.id = pair.course_id
  ) rows;

  return jsonb_build_object(
    'can_issue', public.is_founder(),
    'rows', v_rows);
end;
$$;
revoke all on function public.get_mentor_kpi_panel() from public, anon;
grant execute on function public.get_mentor_kpi_panel() to authenticated;

-- ---------------------------------------------------------------------------
-- Penerbitan: HANYA Founder + KPI lolos (server). Admin ditolak.
-- ---------------------------------------------------------------------------
create or replace function public.issue_mentor_certificate(p_mentor_id uuid, p_course_id uuid, p_note text)
returns table (serial text, already_issued boolean)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_caller uuid := auth.uid();
  v_role text;
  v_recipient text;
  v_program text;
  v_kpi jsonb;
  v_issued record;
  v_gagal text;
begin
  if v_caller is null then
    raise exception 'harus login untuk menerbitkan sertifikat mentor';
  end if;
  if not public.is_founder() then
    raise exception 'sertifikat mentor hanya diterbitkan Founder dari panel KPI (admin hanya memantau)';
  end if;
  select p.role, p.name into v_role, v_recipient
  from public.profiles p where p.id = p_mentor_id;
  if not found then raise exception 'mentor tidak ditemukan'; end if;
  if v_role <> 'mentor' then
    raise exception 'penerima harus berprofil mentor';
  end if;
  select c.title into v_program from public.courses c where c.id = p_course_id;
  if not found then raise exception 'kursus tidak ditemukan'; end if;
  if not exists (
    select 1 from public.courses c
    where c.id = p_course_id and c.mentor_id = p_mentor_id
    union all
    select 1 from public.course_teachers ct
    where ct.course_id = p_course_id and ct.user_id = p_mentor_id
  ) then
    raise exception 'mentor bukan pengampu (utama/pendamping) course ini';
  end if;

  v_kpi := public.mentor_kpi_snapshot(p_mentor_id, p_course_id);
  if not coalesce((v_kpi ->> 'eligible')::boolean, false) then
    select string_agg(label, '; ') into v_gagal from (
      select 'masa mengampu belum 3 bulan dan belum ada angkatan selesai' as label
        where not (v_kpi -> 'syarat' ->> 'masa_mengampu')::boolean
      union all
      select 'siswa aktif dibimbing ' || (v_kpi ->> 'active_students') || ' dari minimal 5'
        where not (v_kpi -> 'syarat' ->> 'siswa_aktif')::boolean
      union all
      select 'tugas dinilai belum memenuhi >=90% maks 3 hari'
        where not (v_kpi -> 'syarat' ->> 'tugas_dinilai')::boolean
      union all
      select 'rating siswa ' || coalesce(v_kpi ->> 'rating_avg', '-') || '/5 di bawah 4'
        where not (v_kpi -> 'syarat' ->> 'rating')::boolean
      union all
      select 'ada ' || (v_kpi ->> 'violations') || ' pelanggaran terbukti'
        where not (v_kpi -> 'syarat' ->> 'tanpa_pelanggaran')::boolean
    ) g;
    raise exception 'KPI mentor belum lolos: %', coalesce(v_gagal, 'syarat belum terpenuhi');
  end if;

  select * into v_issued from public.issue_certificate_row(
    p_mentor_id, p_course_id, 'mentor', 'SVS-MNT', null,
    v_caller, v_recipient, v_program, null, p_note,
    null, null, null, null);
  if not v_issued.already_issued then
    update public.certificates
    set mentor_kpi = v_kpi,
        period_start = (v_kpi ->> 'period_start')::date,
        period_end = (v_kpi ->> 'period_end')::date,
        founder_signed_by = v_caller,
        founder_signed_at = now()
    where id = v_issued.cert_id;
    perform log_certificate_audit(v_issued.cert_id, 'issue', null, 'valid',
      'Sertifikat mentor berbasis KPI diterbitkan Founder. KPI: siswa aktif '
      || (v_kpi ->> 'active_students')
      || ', tugas dinilai ' || coalesce(v_kpi ->> 'graded_pct', '-') || '%'
      || ', rating ' || case when (v_kpi ->> 'rating_no_data')::boolean
                             then 'belum ada data'
                             else (v_kpi ->> 'rating_avg') || '/5' end
      || ', periode ' || coalesce(v_kpi ->> 'period_start', '-')
      || ' s.d. ' || (v_kpi ->> 'period_end') || '.');
  end if;
  return query select v_issued.serial, v_issued.already_issued;
end;
$$;
revoke all on function public.issue_mentor_certificate(uuid, uuid, text) from public, anon;
grant execute on function public.issue_mentor_certificate(uuid, uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Cabut: sertifikat mentor hanya Founder (alasan wajib). Tipe lain tetap
-- seperti 126 (admin semua; mentor pengampu untuk sertifikat kursusnya).
-- ---------------------------------------------------------------------------
create or replace function public.revoke_certificate(p_cert_id uuid, p_reason text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_cert record;
begin
  if v_caller is null then
    raise exception 'harus login untuk mencabut sertifikat';
  end if;
  select c.id, c.status, c.type, c.course_id into v_cert
  from public.certificates c where c.id = p_cert_id;
  if not found then raise exception 'sertifikat tidak ditemukan'; end if;
  if v_cert.type = 'mentor' then
    if not public.is_founder() then
      raise exception 'sertifikat mentor hanya dicabut Founder (admin hanya memantau)';
    end if;
    if coalesce(btrim(p_reason), '') = '' then
      raise exception 'alasan pencabutan sertifikat mentor wajib diisi';
    end if;
  elsif not public.is_admin()
     and not (v_cert.type = 'course' and v_cert.course_id is not null
              and public.is_course_teacher(v_cert.course_id)) then
    raise exception 'hanya admin atau mentor pengampu kursus ini yang dapat mencabut sertifikat';
  end if;
  if v_cert.status = 'revoked' then
    raise exception 'sertifikat sudah dicabut';
  end if;
  update public.certificates
  set status = 'revoked', revoked_at = now(),
      revocation_reason = nullif(btrim(p_reason), '')
  where id = p_cert_id;
  perform log_certificate_audit(p_cert_id, 'revoke', v_cert.status, 'revoked', p_reason);
  return 'revoked';
end;
$$;
revoke all on function public.revoke_certificate(uuid, text) from public, anon;
grant execute on function public.revoke_certificate(uuid, text) to authenticated;

-- Aktivasi kembali: sertifikat mentor tidak boleh dihidupkan lagi
-- melewati gerbang KPI/Founder — terbitkan ulang dari panel KPI.
create or replace function public.reactivate_certificate(p_cert_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_cert record;
  v_snapshot jsonb;
begin
  if v_caller is null then
    raise exception 'harus login untuk mengaktifkan kembali sertifikat';
  end if;
  select c.id, c.status, c.type, c.user_id, c.course_id, c.exam_id,
         c.event_id, c.competition_id
  into v_cert
  from public.certificates c where c.id = p_cert_id;
  if not found then raise exception 'sertifikat tidak ditemukan'; end if;
  if v_cert.type = 'mentor' then
    raise exception 'sertifikat mentor tidak diaktifkan kembali; Founder menerbitkan ulang dari panel KPI bila KPI masih lolos';
  end if;
  if not public.is_admin() then
    raise exception 'hanya admin yang dapat mengaktifkan kembali sertifikat';
  end if;
  if v_cert.status = 'valid' then
    raise exception 'sertifikat sudah aktif';
  end if;
  if exists (
    select 1 from public.certificates c
    where c.id <> p_cert_id and c.user_id = v_cert.user_id
      and c.type = v_cert.type and c.status = 'valid'
      and case v_cert.type
            when 'course' then c.course_id is not distinct from v_cert.course_id
            when 'exam' then c.exam_id is not distinct from v_cert.exam_id
            when 'event' then c.event_id is not distinct from v_cert.event_id
            when 'work' then c.competition_id is not distinct from v_cert.competition_id
            else true
          end
  ) then
    raise exception 'sudah ada sertifikat valid lain untuk objek yang sama; yang lama tidak dapat diaktifkan kembali';
  end if;
  if v_cert.type = 'academy' then
    v_snapshot := public.graduation_transcript_snapshot(v_cert.user_id);
    if coalesce((v_snapshot ->> 'completed')::int, 0)
       < coalesce((v_snapshot ->> 'required')::int, 0) then
      raise exception 'sertifikat kelulusan tidak dapat diaktifkan kembali sebelum seluruh sertifikat kursus valid lagi';
    end if;
  end if;
  update public.certificates
  set status = 'valid', revoked_at = null, revocation_reason = null
  where id = p_cert_id;
  perform log_certificate_audit(p_cert_id, 'reactivate', v_cert.status, 'valid',
    'Sertifikat diaktifkan kembali oleh admin.');
  return 'valid';
end;
$$;
revoke all on function public.reactivate_certificate(uuid) from public, anon;
grant execute on function public.reactivate_certificate(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- KB SINEBOT + FAQ: alur sertifikat mentor baru.
-- ---------------------------------------------------------------------------
insert into public.ai_knowledge_base
  (title, category, content, status, audience_roles, version, published_at, updated_at)
values
  (
    'Sertifikat Mentor',
    'Sertifikat',
    'Sertifikat mentor adalah apresiasi berbasis KPI untuk mentor utama maupun mentor pendamping, diterbitkan Founder (bukan admin) dari panel KPI di menu Founder, bagian Mentor & Kualitas. Admin hanya memantau dan tidak dapat menerbitkan atau mencabut sertifikat mentor. Syarat KPI per mentor per kursus per periode, dihitung otomatis dari data nyata: (1) mengampu minimal 3 bulan atau satu angkatan selesai; (2) minimal 5 siswa aktif dibimbing; (3) minimal 90% tugas dinilai dengan waktu penilaian maksimal 3 hari per tugas; (4) rating siswa minimal 4 dari 5 bila sudah ada rating — bila belum ada data rating, sertifikat menandai rating belum ada data dan Founder melihat tandanya sebelum menerbitkan; (5) tanpa pelanggaran terbukti. Periode dan angka KPI nyata tercantum di sertifikat. Satu mentor memegang satu sertifikat mentor valid per kursus per periode; bila dicabut Founder dengan alasan, sertifikat dapat diterbitkan ulang dengan serial baru bila KPI masih lolos. Mentor menerima notifikasi saat sertifikat terbit atau dicabut, dan dapat mengunduhnya di Sertifikat Saya.',
    'published', array['siswa','mentor','admin','founder']::text[], 2, now(), now()
  ),
  (
    'Rating Mentor oleh Siswa',
    'Mentor',
    'Siswa yang terdaftar di sebuah kursus dapat memberi rating 1 sampai 5 bintang untuk mentor utama maupun mentor pendamping kursus itu, dari halaman kursus. Satu siswa satu rating per mentor per kursus dan rating dapat diubah. Rata-rata rating menjadi salah satu syarat KPI sertifikat mentor (minimal 4 dari 5 bila sudah ada rating); bila belum ada siswa yang memberi rating, panel KPI Founder menampilkan rating belum ada data.',
    'published', array['siswa','mentor','admin','founder']::text[], 1, now(), now()
  )
on conflict (title) do update
set category = excluded.category,
    content = excluded.content,
    status = 'published',
    audience_roles = excluded.audience_roles,
    version = excluded.version,
    published_at = coalesce(public.ai_knowledge_base.published_at, now()),
    updated_at = now();

insert into public.ai_faq (question, answer, category, audience_roles, status, updated_at)
values
  (
    'Siapa yang menerbitkan sertifikat mentor?',
    'Sertifikat mentor diterbitkan Founder berdasarkan KPI nyata per mentor per kursus per periode: mengampu minimal 3 bulan atau satu angkatan selesai, minimal 5 siswa aktif dibimbing, minimal 90% tugas dinilai maksimal 3 hari per tugas, rating siswa minimal 4 dari 5 bila sudah ada rating, dan tanpa pelanggaran terbukti. Admin hanya memantau, tidak menerbitkan atau mencabut sertifikat mentor.',
    'Sertifikat', array['siswa','mentor','admin','founder']::text[], 'published', now()
  )
on conflict (question) do update
set answer = excluded.answer,
    category = excluded.category,
    audience_roles = excluded.audience_roles,
    status = 'published',
    updated_at = now();

commit;
