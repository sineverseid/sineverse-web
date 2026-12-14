-- 126 (14 Des 2026) — Perbaikan alur sertifikat (sisi DB).
-- Sumber: AUDIT-ALUR-SERTIFIKAT-2026-12-14.md. Satu urutan yang rapi:
--   1. Nilai kursus hanya ada bila SEMUA komponen yang ada di kursus
--      lengkap dinilai (komponen kosong = belum lengkap, bukan dikeluarkan
--      dari penyebut). Rumus diskusi sama dengan tampilan GradebookPage
--      (lib/grading.ts): hanya posting berstatus tampil (moderation_status
--      = 'disetujui'), cap poin per pelajaran.
--   2. Sertifikat kursus Sineas Muda terbit OTOMATIS begitu syarat
--      terpenuhi (ensure_course_certificate_queue, nama dipertahankan;
--      trigger 124 tetap memanggilnya). Tidak ada lagi antrean SLA 1 hari
--      menunggu mentor. Mentor/admin tetap bisa mencabut.
--   3. Ujian kompetensi hanya setelah sertifikat kursus valid terbit,
--      untuk siswa terdaftar dengan jenjang cocok; penjelasan soal tidak
--      dikirim sebelum submit.
--   4. Sertifikat karya wajib pemenang kompetisi sungguhan; admin tidak
--      bisa menulis langsung ke tabel certificates.
--   5. Cabut sertifikat kursus => sertifikat kelulusan ikut dicabut;
--      penolakan Founder tidak buntu; kelulusan punya deadline 3 hari +
--      pengingat Founder; Founder tidak mereview pengajuan sendiri.
--   6. Kehadiran acara bisa ditandai lewat RPC mark_event_attendance.
--   7. Satu sertifikat valid per pemilik per objek (unique partial index);
--      yang dicabut bisa terbit ulang serial baru untuk semua tipe;
--      pemilik dinotifikasi saat terbit/dicabut (satu trigger).
--   8. KB SINEBOT semua tipe diperbarui; verifikasi via serial tidak lagi
--      menampilkan skor/catatan/alasan/token, nama anak ter-mask.
-- SMP: sertifikat penyelesaian menolak draft; film akhir + jurnal proses
-- wajib ada pada pengumpulan proyek akhir.
--
-- Idempotent sebisa mungkin; seluruh file satu transaksi. TIDAK mengubah
-- signature RPC yang sudah ada kecuali RPC baru mark_event_attendance.
-- get_exam_questions mempertahankan kolom explanation (bernilai null
-- sebelum submit) agar kontrak klien tidak putus.

begin;

-- ===========================================================================
-- 0. Rapikan duplikat valid yang mungkin sudah ada, lalu kunci unik.
--    Duplikat valid tertua dipertahankan; sisanya dicabut dengan catatan
--    audit (sebelum trigger notifikasi dibuat, supaya tidak ada notifikasi
--    massal dari pembersihan ini).
-- ===========================================================================
with ranked as (
  select c.id,
         row_number() over (
           partition by c.type, c.user_id,
             case c.type
               when 'course' then c.course_id
               when 'mentor' then c.course_id
               when 'exam' then c.exam_id
               when 'event' then c.event_id
               when 'work' then c.competition_id
               else null
             end
           order by c.issued_at, c.id
         ) as rn
  from public.certificates c
  where c.status = 'valid'
    and (c.type = 'academy'
         or (c.type in ('course','mentor') and c.course_id is not null)
         or (c.type = 'exam' and c.exam_id is not null)
         or (c.type = 'event' and c.event_id is not null)
         or (c.type = 'work' and c.competition_id is not null))
),
dupes as (select id from ranked where rn > 1)
update public.certificates c
set status = 'revoked',
    revoked_at = now(),
    revocation_reason = 'Duplikat sertifikat valid untuk objek yang sama; ditutup otomatis oleh migrasi 126, serial valid tertua dipertahankan.'
from dupes d
where c.id = d.id;

insert into public.certificate_audit_logs
  (certificate_id, action, performed_by, previous_status, new_status, notes)
select c.id, 'revoke', null, 'valid', 'revoked',
       'Duplikat valid ditutup otomatis oleh migrasi 126 sebelum unique index dipasang.'
from public.certificates c
where c.status = 'revoked'
  and c.revocation_reason like 'Duplikat sertifikat valid untuk objek yang sama%'
  and not exists (
    select 1 from public.certificate_audit_logs a
    where a.certificate_id = c.id
      and a.notes like 'Duplikat valid ditutup otomatis oleh migrasi 126%'
  );

-- Satu valid per pemilik per objek. Sertifikat SMP adalah type='course'
-- dengan kursus jenjang SMP, jadi tercakup indeks course.
create unique index if not exists certificates_one_valid_course
  on public.certificates (user_id, course_id)
  where type = 'course' and status = 'valid' and course_id is not null;
create unique index if not exists certificates_one_valid_exam
  on public.certificates (user_id, exam_id)
  where type = 'exam' and status = 'valid' and exam_id is not null;
create unique index if not exists certificates_one_valid_mentor
  on public.certificates (user_id, course_id)
  where type = 'mentor' and status = 'valid' and course_id is not null;
create unique index if not exists certificates_one_valid_event
  on public.certificates (user_id, event_id)
  where type = 'event' and status = 'valid' and event_id is not null;
create unique index if not exists certificates_one_valid_work
  on public.certificates (user_id, competition_id)
  where type = 'work' and status = 'valid' and competition_id is not null;
create unique index if not exists certificates_one_valid_academy
  on public.certificates (user_id)
  where type = 'academy' and status = 'valid';

-- ===========================================================================
-- Helper internal penerbitan: serial monoton + token + anti-balapan.
-- Mengembalikan sertifikat valid yang sudah ada (already_issued=true) atau
-- menerbitkan serial BARU. Baris revoked tidak pernah dikembalikan sebagai
-- "sudah terbit" — terbit ulang selalu serial baru. Hanya dipanggil RPC
-- security definer lain; tidak di-grant ke klien.
-- ===========================================================================
create or replace function public.issue_certificate_row(
  p_user_id uuid,
  p_course_id uuid,
  p_type text,
  p_prefix text,
  p_score int,
  p_issued_by uuid,
  p_recipient text,
  p_program text,
  p_achievement text,
  p_note text,
  p_event_id uuid,
  p_project_id uuid,
  p_exam_id uuid,
  p_competition_id uuid
)
returns table (cert_id uuid, serial text, already_issued boolean)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_existing record;
  v_object uuid := coalesce(p_exam_id, p_event_id, p_competition_id, p_course_id);
  v_seq int;
  v_serial text;
  v_year text := extract(year from now())::text;
  v_year_int int := extract(year from now())::int;
  v_token_hash text;
  v_cert_id uuid;
begin
  -- Serialkan penerbitan untuk objek yang sama (anti dua valid karena balapan).
  perform pg_advisory_xact_lock(
    hashtextextended(p_type || ':' || p_user_id::text || ':' || coalesce(v_object::text, '-'), 126));

  select c.id, c.serial into v_existing
  from public.certificates c
  where c.user_id = p_user_id and c.type = p_type and c.status = 'valid'
    and case p_type
          when 'course' then c.course_id is not distinct from p_course_id
          when 'mentor' then c.course_id is not distinct from p_course_id
          when 'exam' then c.exam_id is not distinct from p_exam_id
          when 'event' then c.event_id is not distinct from p_event_id
          when 'work' then c.competition_id is not distinct from p_competition_id
          else true
        end
  order by c.issued_at desc
  limit 1;
  if found then
    return query select v_existing.id, v_existing.serial, true;
    return;
  end if;

  v_token_hash := encode(digest(gen_random_bytes(32), 'sha256'), 'hex');
  v_serial := null;
  for i in 1..10 loop
    insert into public.certificate_serial_counters (prefix, year, last_n)
    values (p_prefix, v_year_int, 1)
    on conflict (prefix, year) do update
      set last_n = public.certificate_serial_counters.last_n + 1
    returning last_n into v_seq;
    v_serial := p_prefix || '-' || v_year || '-' || lpad(v_seq::text, 4, '0');
    begin
      insert into public.certificates
        (user_id, course_id, type, serial, score, note, verification_token_hash,
         issued_by, recipient_name_snapshot, program_name, achievement_description,
         event_id, project_id, exam_id, competition_id)
      values
        (p_user_id, p_course_id, p_type, v_serial, p_score, p_note, v_token_hash,
         p_issued_by, p_recipient, p_program, p_achievement,
         p_event_id, p_project_id, p_exam_id, p_competition_id)
      on conflict on constraint certificates_serial_key do nothing
      returning id into v_cert_id;
    exception when unique_violation then
      -- Balapan dengan penerbit lain yang menang unique index satu-valid:
      -- kembalikan sertifikat valid milik pemenang, bukan error.
      select c.id, c.serial into v_existing
      from public.certificates c
      where c.user_id = p_user_id and c.type = p_type and c.status = 'valid'
        and case p_type
              when 'course' then c.course_id is not distinct from p_course_id
              when 'mentor' then c.course_id is not distinct from p_course_id
              when 'exam' then c.exam_id is not distinct from p_exam_id
              when 'event' then c.event_id is not distinct from p_event_id
              when 'work' then c.competition_id is not distinct from p_competition_id
              else true
            end
      order by c.issued_at desc
      limit 1;
      if found then
        return query select v_existing.id, v_existing.serial, true;
        return;
      end if;
      raise;
    end;
    exit when v_cert_id is not null;
    v_serial := null;
  end loop;
  if v_serial is null or v_cert_id is null then
    raise exception 'gagal membuat nomor serial sertifikat (bentrok berulang)';
  end if;
  return query select v_cert_id, v_serial, false;
end;
$$;
revoke all on function public.issue_certificate_row(uuid, uuid, text, text, int, uuid, text, text, text, text, uuid, uuid, uuid, uuid)
  from public, anon, authenticated;

-- ===========================================================================
-- 1. course_final_grade: semua komponen yang ADA di kursus wajib lengkap.
--    - Pretest/posttest: SEMUA kuis kind itu harus punya attempt bernilai;
--      komponen = rata-rata skor terbaik per kuis.
--    - Tugas mingguan/akhir: SEMUA assignment kind itu harus punya
--      submission non-draft yang sudah dinilai (score not null); komponen
--      = rata-rata per kewajiban (submission ternilai terakhir per tugas).
--    - Diskusi (bila kursus punya pelajaran): wajib ada posting tampil
--      (moderation_status='disetujui'); skor = rumus GradebookPage
--      min(100, pelajaran_berbeda*10 + sum(min(10, posting_per_pelajaran*2))).
--    - Komponen yang tidak ada di kursus tidak wajib; bobot dinormalisasi
--      hanya atas komponen yang ada. Ada kewajiban belum dinilai => null.
-- ===========================================================================
create or replace function public.course_final_grade(p_course_id uuid, p_user_id uuid)
returns numeric
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_weights jsonb;
  v_w_pretest numeric := 5;
  v_w_posttest numeric := 15;
  v_w_weekly numeric := 30;
  v_w_final numeric := 40;
  v_w_discussion numeric := 10;
  v_total int;
  v_done int;
  v_pretest numeric;
  v_posttest numeric;
  v_weekly numeric;
  v_final_practice numeric;
  v_discussion numeric;
  v_has_lessons boolean;
  v_final numeric := 0;
  v_weight_sum numeric := 0;
begin
  select r.weights into v_weights from public.rps r where r.code = 'SVS-SEM1' limit 1;
  if v_weights is not null then
    v_w_pretest := coalesce((v_weights ->> 'pretest')::numeric, 5);
    v_w_posttest := coalesce((v_weights ->> 'posttest')::numeric, 15);
    v_w_weekly := coalesce((v_weights ->> 'tugas_mingguan')::numeric, 30);
    v_w_final := coalesce((v_weights ->> 'tugas_akhir')::numeric, 40);
    v_w_discussion := coalesce((v_weights ->> 'diskusi')::numeric, 10);
  end if;

  -- Pretest
  select count(*) into v_total
  from public.quizzes q
  join public.lessons l on l.id = q.lesson_id
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course_id and q.kind = 'pretest';
  if v_total > 0 then
    select count(*), avg(b.best_score) into v_done, v_pretest
    from (
      select a.quiz_id, max(a.score) as best_score
      from public.quiz_attempts a
      join public.quizzes q on q.id = a.quiz_id
      join public.lessons l on l.id = q.lesson_id
      join public.modules m on m.id = l.module_id
      where m.course_id = p_course_id and q.kind = 'pretest'
        and a.user_id = p_user_id and a.score is not null
      group by a.quiz_id
    ) b;
    if v_done < v_total then return null; end if;
    v_final := v_final + v_pretest * v_w_pretest;
    v_weight_sum := v_weight_sum + v_w_pretest;
  end if;

  -- Posttest
  select count(*) into v_total
  from public.quizzes q
  join public.lessons l on l.id = q.lesson_id
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course_id and q.kind = 'posttest';
  if v_total > 0 then
    select count(*), avg(b.best_score) into v_done, v_posttest
    from (
      select a.quiz_id, max(a.score) as best_score
      from public.quiz_attempts a
      join public.quizzes q on q.id = a.quiz_id
      join public.lessons l on l.id = q.lesson_id
      join public.modules m on m.id = l.module_id
      where m.course_id = p_course_id and q.kind = 'posttest'
        and a.user_id = p_user_id and a.score is not null
      group by a.quiz_id
    ) b;
    if v_done < v_total then return null; end if;
    v_final := v_final + v_posttest * v_w_posttest;
    v_weight_sum := v_weight_sum + v_w_posttest;
  end if;

  -- Tugas mingguan
  select count(*) into v_total
  from public.assignments a
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course_id and coalesce(a.kind, 'weekly') = 'weekly';
  if v_total > 0 then
    select count(*), avg(b.score) into v_done, v_weekly
    from (
      select distinct on (s.assignment_id) s.assignment_id, s.score
      from public.submissions s
      join public.assignments a on a.id = s.assignment_id
      join public.lessons l on l.id = a.lesson_id
      join public.modules m on m.id = l.module_id
      where m.course_id = p_course_id and coalesce(a.kind, 'weekly') = 'weekly'
        and s.user_id = p_user_id and s.score is not null
        and coalesce(s.is_draft, false) = false
      order by s.assignment_id, s.submitted_at desc, s.id desc
    ) b;
    if v_done < v_total then return null; end if;
    v_final := v_final + v_weekly * v_w_weekly;
    v_weight_sum := v_weight_sum + v_w_weekly;
  end if;

  -- Tugas praktik akhir
  select count(*) into v_total
  from public.assignments a
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course_id and a.kind = 'final_practice';
  if v_total > 0 then
    select count(*), avg(b.score) into v_done, v_final_practice
    from (
      select distinct on (s.assignment_id) s.assignment_id, s.score
      from public.submissions s
      join public.assignments a on a.id = s.assignment_id
      join public.lessons l on l.id = a.lesson_id
      join public.modules m on m.id = l.module_id
      where m.course_id = p_course_id and a.kind = 'final_practice'
        and s.user_id = p_user_id and s.score is not null
        and coalesce(s.is_draft, false) = false
      order by s.assignment_id, s.submitted_at desc, s.id desc
    ) b;
    if v_done < v_total then return null; end if;
    v_final := v_final + v_final_practice * v_w_final;
    v_weight_sum := v_weight_sum + v_w_final;
  end if;

  -- Diskusi: komponen ada bila kursus punya pelajaran.
  select exists (
    select 1 from public.lessons l
    join public.modules m on m.id = l.module_id
    where m.course_id = p_course_id
  ) into v_has_lessons;
  if v_has_lessons then
    select case when count(*) = 0 then null
                else least(100, count(*) * 10 + sum(least(10, per_lesson.cnt * 2)))
           end
    into v_discussion
    from (
      select d.lesson_id, count(*) as cnt
      from public.discussions d
      join public.lessons l on l.id = d.lesson_id
      join public.modules m on m.id = l.module_id
      where m.course_id = p_course_id and d.user_id = p_user_id
        and coalesce(d.moderation_status, 'disetujui') = 'disetujui'
      group by d.lesson_id
    ) per_lesson;
    if v_discussion is null then return null; end if;
    v_final := v_final + v_discussion * v_w_discussion;
    v_weight_sum := v_weight_sum + v_w_discussion;
  end if;

  if v_weight_sum = 0 then return null; end if;
  return round(v_final / v_weight_sum, 1);
end;
$$;
revoke all on function public.course_final_grade(uuid, uuid) from public, anon, authenticated;

-- Gerbang bersama sertifikat kursus Sineas Muda: kursus SMA/SMK (SMP
-- ditolak — jalur penyelesaian Sineas Cilik), penerima siswa terdaftar
-- dengan jenjang cocok (jenjang null = siswa lama SMA/SMK), nilai akhir
-- lengkap dan mencapai ambang RPS. Mengembalikan nilai akhir atau null.
create or replace function public.course_certificate_eligible_grade(
  p_course_id uuid, p_user_id uuid
)
returns numeric
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_course record;
  v_profile record;
  v_passing numeric := 70;
  v_grade numeric;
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

  select coalesce(r.passing_grade, 70) into v_passing
  from public.rps r where r.code = 'SVS-SEM1' limit 1;
  v_passing := coalesce(v_passing, 70);

  v_grade := public.course_final_grade(p_course_id, p_user_id);
  if v_grade is null or v_grade < v_passing then return null; end if;
  return v_grade;
end;
$$;
revoke all on function public.course_certificate_eligible_grade(uuid, uuid)
  from public, anon, authenticated;

-- Penerbitan manual mentor/admin tetap ada sebagai jalur resmi (mis.
-- terbit ulang setelah pencabutan), dengan gerbang yang sama persis.
-- SMP ditolak di sini; Sineas Cilik lewat issue_smp_completion_certificate.
create or replace function public.issue_course_certificate(p_course_id uuid, p_user_id uuid)
returns table (serial text, score int, already_issued boolean)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_caller uuid := auth.uid();
  v_course record;
  v_grade numeric;
  v_recipient text;
  v_issued record;
begin
  if v_caller is null then
    raise exception 'harus login untuk menerbitkan sertifikat';
  end if;
  if not public.is_admin() and not public.is_course_teacher(p_course_id) then
    raise exception 'hanya admin atau mentor course ini yang bisa menerbitkan sertifikat';
  end if;
  if v_caller = p_user_id then
    raise exception 'tidak dapat menerbitkan sertifikat untuk diri sendiri';
  end if;

  select c.title, c.jenjang into v_course
  from public.courses c where c.id = p_course_id;
  if not found then raise exception 'kursus tidak ditemukan'; end if;
  if not (v_course.jenjang && array['sma','smk']::text[]) then
    raise exception 'sertifikat kursus nilai persen hanya untuk kursus SMA/SMK; kursus SMP memakai sertifikat penyelesaian Sineas Cilik';
  end if;
  if not exists (
    select 1 from public.enrollments
    where course_id = p_course_id and user_id = p_user_id
  ) then
    raise exception 'siswa belum terdaftar di course ini';
  end if;

  select c.serial, c.score into v_issued
  from public.certificates c
  where c.course_id = p_course_id and c.user_id = p_user_id
    and c.type = 'course' and c.status = 'valid'
  limit 1;
  if found then
    return query select v_issued.serial, v_issued.score, true;
    return;
  end if;

  v_grade := public.course_certificate_eligible_grade(p_course_id, p_user_id);
  if v_grade is null then
    raise exception 'siswa belum memenuhi syarat: semua komponen kursus wajib lengkap dinilai dan nilai akhir mencapai ambang lulus';
  end if;

  select p.name into v_recipient from public.profiles p where p.id = p_user_id;
  select * into v_issued from public.issue_certificate_row(
    p_user_id, p_course_id, 'course', 'SVS-CRS', round(v_grade)::int,
    v_caller, v_recipient, v_course.title, null, null, null, null, null, null);
  if not v_issued.already_issued then
    perform log_certificate_audit(v_issued.cert_id, 'issue', null, 'valid',
      'Sertifikat course diterbitkan manual oleh mentor/admin; nilai akhir ' || round(v_grade)::int || '.');
  end if;
  return query select v_issued.serial, round(v_grade)::int, v_issued.already_issued;
end;
$$;
revoke all on function public.issue_course_certificate(uuid, uuid) from public, anon;
grant execute on function public.issue_course_certificate(uuid, uuid) to authenticated;

-- ===========================================================================
-- 2. Sertifikat kursus OTOMATIS. Nama fungsi dipertahankan supaya trigger
--    124 (submission/attempt/diskusi/enrollment/sertifikat) dan cron scan
--    tetap memanggilnya; isinya sekarang menerbitkan langsung, bukan
--    membuat antrean menunggu mentor. Baris antrean lama pending ditutup
--    sebagai issued/cancelled. Mengembalikan id baris antrean (kontrak
--    lama) atau null bila belum/tidak lagi memenuhi syarat.
--    Pengaman pencabutan: bila sertifikat kursus pernah dicabut dan belum
--    ada aktivitas penilaian baru setelah pencabutan, otomatis TIDAK
--    menerbitkan ulang (pencabutan mentor/admin tidak dibatalkan sistem);
--    terbit ulang saat itu lewat jalur manual mentor/admin.
-- ===========================================================================
create or replace function public.ensure_course_certificate_queue(p_user_id uuid, p_course_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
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
$$;
revoke all on function public.ensure_course_certificate_queue(uuid, uuid)
  from public, anon, authenticated;

-- Trigger sertifikat (124): tutup antrean saat valid; notifikasi pemilik
-- kini satu sumber di trigger notifikasi (bagian 7), jadi insert
-- notifikasi lama di sini dihapus supaya tidak dobel. Saat dicabut,
-- deteksi ulang (pengaman pencabutan di ensure mencegah terbit ulang
-- seketika tanpa aktivitas baru).
create or replace function public.trg_course_cert_queue_on_certificate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    if new.type = 'course' and new.course_id is not null then
      if new.status = 'valid' then
        update public.course_certificate_queue
        set status = 'issued', certificate_id = new.id,
            issued_by = new.issued_by, issued_at = coalesce(new.issued_at, now()),
            deadline_at = coalesce(new.issued_at, now()),
            updated_at = now()
        where user_id = new.user_id and course_id = new.course_id and status = 'pending';
      else
        perform public.ensure_course_certificate_queue(new.user_id, new.course_id);
      end if;
    end if;
  exception when others then null;
  end;
  return new;
end;
$$;
revoke all on function public.trg_course_cert_queue_on_certificate()
  from public, anon, authenticated;

-- Eskalasi SLA lama tidak ada lagi: antrean pending sisa diproses dengan
-- menerbitkan otomatis bila syarat terpenuhi, selain itu dibatalkan.
create or replace function public.escalate_course_certificate_queue()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_count int := 0;
begin
  for r in
    select q.user_id, q.course_id
    from public.course_certificate_queue q
    where q.status = 'pending'
  loop
    begin
      perform public.ensure_course_certificate_queue(r.user_id, r.course_id);
      v_count := v_count + 1;
    exception when others then null;
    end;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.escalate_course_certificate_queue()
  from public, anon, authenticated;

-- Posting diskusi yang baru disetujui moderasi juga harus memicu deteksi
-- (trigger 124 hanya insert).
drop trigger if exists trg_course_cert_queue_discussions on public.discussions;
create trigger trg_course_cert_queue_discussions
  after insert or update of moderation_status on public.discussions
  for each row execute function public.trg_course_cert_queue_from_discussion();

-- Status sertifikat kursus siswa yang login: tidak ada lagi pending SLA.
-- Mengembalikan baris issued (terbaru per kursus) dengan kolom lama +
-- status/certificate_serial/issued_at; kosong bila belum ada yang terbit.
create or replace function public.get_my_course_certificate_queue()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  r record;
  v_rows jsonb;
begin
  if v_uid is null then raise exception 'harus login'; end if;
  for r in
    select e.course_id from public.enrollments e
    join public.courses c on c.id = e.course_id
    where e.user_id = v_uid and c.jenjang && array['sma','smk']::text[]
  loop
    begin
      perform public.ensure_course_certificate_queue(v_uid, r.course_id);
    exception when others then null;
    end;
  end loop;
  select coalesce(jsonb_agg(row_data order by ready_at), '[]'::jsonb)
  into v_rows
  from (
    select distinct on (q.course_id)
      jsonb_build_object(
        'id', q.id,
        'course_id', q.course_id,
        'course_title', c.title,
        'final_grade', q.final_grade,
        'ready_at', q.ready_at,
        'deadline_at', q.deadline_at,
        'overdue', false,
        'status', q.status,
        'certificate_id', q.certificate_id,
        'certificate_serial', cert.serial,
        'issued_at', q.issued_at
      ) as row_data,
      q.ready_at
    from public.course_certificate_queue q
    join public.courses c on c.id = q.course_id
    left join public.certificates cert on cert.id = q.certificate_id
    where q.user_id = v_uid and q.status = 'issued'
    order by q.course_id, q.issued_at desc nulls last, q.created_at desc
  ) latest;
  return v_rows;
end;
$$;
revoke all on function public.get_my_course_certificate_queue() from public, anon;
grant execute on function public.get_my_course_certificate_queue() to authenticated;

-- Daftar admin/mentor: sertifikat kursus yang sudah terbit otomatis
-- (admin semua, mentor hanya kursusnya). Tidak ada antrean pending.
create or replace function public.get_course_certificate_queue()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_rows jsonb;
begin
  if v_uid is null then raise exception 'harus login'; end if;
  if not (public.is_admin() or exists (
    select 1 from public.profiles p where p.id = v_uid and p.role = 'mentor'
  )) then
    raise exception 'hanya admin atau mentor';
  end if;
  perform public.escalate_course_certificate_queue();
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', q.id,
      'user_id', q.user_id,
      'student_name', coalesce(sp.name, 'Siswa'),
      'course_id', q.course_id,
      'course_title', c.title,
      'mentor_name', coalesce(mp.name, 'Mentor Sineas'),
      'final_grade', q.final_grade,
      'ready_at', q.ready_at,
      'deadline_at', q.deadline_at,
      'overdue', false,
      'escalated_at', q.escalated_at,
      'status', q.status,
      'certificate_id', q.certificate_id,
      'certificate_serial', cert.serial,
      'issued_at', q.issued_at
    ) order by q.issued_at desc nulls last), '[]'::jsonb)
  into v_rows
  from (
    select * from public.course_certificate_queue
    where status = 'issued'
      and (public.is_admin() or public.is_course_teacher(course_id))
    order by issued_at desc nulls last
    limit 200
  ) q
  join public.courses c on c.id = q.course_id
  left join public.profiles sp on sp.id = q.user_id
  left join public.profiles mp on mp.id = c.mentor_id
  left join public.certificates cert on cert.id = q.certificate_id;
  return v_rows;
end;
$$;
revoke all on function public.get_course_certificate_queue() from public, anon;
grant execute on function public.get_course_certificate_queue() to authenticated;

-- Sapuan berkala (cron 15 menit yang sudah ada): backfill penerbitan
-- otomatis yang terlewat trigger + pengajuan kelulusan + pengingat
-- deadline kelulusan Founder (bagian 5).
create or replace function public.scan_course_certificate_queue()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare r record;
begin
  for r in
    select e.user_id, e.course_id
    from public.enrollments e
    join public.courses c on c.id = e.course_id
    where c.jenjang && array['sma','smk']::text[]
      and not exists (
        select 1 from public.certificates cert
        where cert.user_id = e.user_id and cert.course_id = e.course_id
          and cert.type = 'course' and cert.status = 'valid'
      )
  loop
    begin
      perform public.ensure_course_certificate_queue(r.user_id, r.course_id);
    exception when others then null;
    end;
  end loop;
  begin
    perform public.escalate_course_certificate_queue();
  exception when others then null;
  end;
  for r in
    select distinct c.user_id
    from public.certificates c
    where c.type = 'course' and c.status = 'valid'
  loop
    begin
      perform public.ensure_graduation_request(r.user_id);
    exception when others then null;
    end;
  end loop;
  begin
    perform public.scan_graduation_deadlines();
  exception when others then null;
  end;
end;
$$;
revoke all on function public.scan_course_certificate_queue()
  from public, anon, authenticated;

-- ===========================================================================
-- 3. Ujian kompetensi: gerbang server penuh.
--    Hanya siswa, jenjang cocok kursus ujian (SMA/SMK), terdaftar, dan
--    sudah memegang sertifikat kursus valid untuk kursus ujian itu.
-- ===========================================================================
create or replace function public.assert_exam_eligible(p_exam_id uuid, p_user_id uuid)
returns public.competency_exams
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_exam record;
  v_course record;
  v_profile record;
begin
  select * into v_exam from public.competency_exams where id = p_exam_id;
  if not found then raise exception 'ujian tidak ditemukan'; end if;
  if v_exam.course_id is null then
    raise exception 'ujian ini belum terhubung ke course, jadi belum bisa dikerjakan';
  end if;
  select c.title, c.jenjang into v_course
  from public.courses c where c.id = v_exam.course_id;
  if not found or not (v_course.jenjang && array['sma','smk']::text[]) then
    raise exception 'ujian kompetensi hanya untuk kursus SMA/SMK';
  end if;
  select p.role, p.jenjang into v_profile
  from public.profiles p where p.id = p_user_id;
  if not found or v_profile.role <> 'siswa' then
    raise exception 'hanya siswa yang dapat mengerjakan ujian kompetensi';
  end if;
  if v_profile.jenjang is not null
     and not (v_profile.jenjang = any (v_course.jenjang)) then
    raise exception 'jenjangmu tidak cocok dengan kursus ujian ini';
  end if;
  if not exists (
    select 1 from public.enrollments
    where course_id = v_exam.course_id and user_id = p_user_id
  ) then
    raise exception 'kamu belum terdaftar di kursus ujian ini';
  end if;
  if not exists (
    select 1 from public.certificates
    where user_id = p_user_id and course_id = v_exam.course_id
      and type = 'course' and status = 'valid'
  ) then
    raise exception 'selesaikan kursus ini dulu: sertifikat kursus valid wajib terbit sebelum ujian kompetensi';
  end if;
  return v_exam;
end;
$$;
revoke all on function public.assert_exam_eligible(uuid, uuid)
  from public, anon, authenticated;

-- Soal ujian: tanpa correct_answer (seperti semula) dan explanation hanya
-- setelah siswa pernah submit ujian ini — sebelum submit selalu null.
create or replace function public.get_exam_questions(p_exam_id uuid)
returns table (
  id uuid,
  exam_id uuid,
  kind text,
  question text,
  options jsonb,
  explanation text,
  order_index int,
  created_at timestamptz
)
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_submitted boolean;
begin
  if v_uid is null then raise exception 'harus login'; end if;
  perform public.assert_exam_eligible(p_exam_id, v_uid);
  select exists (
    select 1 from public.exam_attempts
    where exam_id = p_exam_id and user_id = v_uid
  ) into v_submitted;
  return query
    select q.id, q.exam_id, q.kind, q.question, q.options,
           case when v_submitted then q.explanation else null end,
           q.order_index, q.created_at
    from public.exam_questions q
    where q.exam_id = p_exam_id
    order by q.order_index, q.created_at;
end;
$$;
revoke all on function public.get_exam_questions(uuid) from public, anon;
grant execute on function public.get_exam_questions(uuid) to authenticated;

-- Submit ujian: gerbang sama; lulus menerbitkan sertifikat ujian otomatis
-- dengan nama ujian + skor tersimpan (program_name = nama ujian, score,
-- note, achievement_description). Yang pernah dicabut terbit ulang serial
-- baru; yang masih valid dikembalikan apa adanya.
create or replace function public.submit_exam_attempt(p_exam_id uuid, p_answers jsonb)
returns table (score int, passed boolean, certificate_serial text, already_issued boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_exam record;
  v_count int;
  v_total int;
  v_correct int;
  v_score int;
  v_passed boolean;
  v_serial text;
  v_already_issued boolean := false;
  v_recipient text;
  v_issued record;
begin
  if v_uid is null then raise exception 'authentication required'; end if;
  v_exam := public.assert_exam_eligible(p_exam_id, v_uid);

  if v_exam.max_attempts is not null then
    select count(*) into v_count
    from public.exam_attempts where exam_id = p_exam_id and user_id = v_uid;
    if v_count >= v_exam.max_attempts then
      raise exception 'batas percobaan ujian sudah tercapai';
    end if;
  end if;

  select count(*) into v_total from public.exam_questions where exam_id = p_exam_id;
  if v_total = 0 then
    insert into public.exam_attempts (exam_id, user_id, score, answers, passed)
    values (p_exam_id, v_uid, null, p_answers, null);
    return query select null::int, null::boolean, null::text, false;
    return;
  end if;

  select count(*) into v_correct
  from public.exam_questions q
  where q.exam_id = p_exam_id
    and (
      (q.kind in ('mc', 'true_false') and q.correct_answer = (p_answers ->> q.id::text))
      or (q.kind = 'short' and lower(btrim(q.correct_answer)) = lower(btrim(p_answers ->> q.id::text)))
    );
  v_score := round(v_correct::numeric * 100 / v_total);
  v_passed := v_score >= coalesce(v_exam.passing_score, 70);
  insert into public.exam_attempts (exam_id, user_id, score, answers, passed)
  values (p_exam_id, v_uid, v_score, p_answers, v_passed);

  if v_passed then
    select p.name into v_recipient from public.profiles p where p.id = v_uid;
    select * into v_issued from public.issue_certificate_row(
      v_uid, v_exam.course_id, 'exam', 'SVS-EXM', v_score,
      v_uid, v_recipient, v_exam.title,
      'Lulus ujian kompetensi "' || v_exam.title || '" dengan skor ' || v_score || '.',
      'Ujian kompetensi: ' || v_exam.title || ' — skor ' || v_score,
      null, null, p_exam_id, null);
    v_serial := v_issued.serial;
    v_already_issued := v_issued.already_issued;
    if not v_already_issued then
      perform log_certificate_audit(v_issued.cert_id, 'issue', null, 'valid',
        'Sertifikat ujian "' || v_exam.title || '" diterbitkan otomatis; skor ' || v_score || '.');
    end if;
  end if;
  return query select v_score, v_passed, v_serial, v_already_issued;
end;
$$;
revoke all on function public.submit_exam_attempt(uuid, jsonb) from public, anon;
grant execute on function public.submit_exam_attempt(uuid, jsonb) to authenticated;

-- ===========================================================================
-- 4. Sertifikat karya: penerima WAJIB pemenang kompetisi itu
--    (competition_winners -> competition_submissions milik penerima).
--    Bila project diberikan, project wajib milik/beranggotakan pemenang
--    dan filmnya cocok dengan kiriman pemenang bila keduanya tercatat.
-- ===========================================================================
create or replace function public.issue_work_certificate(p_competition_id uuid, p_winner_id uuid, p_project_id uuid)
returns table (serial text, already_issued boolean)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_caller uuid := auth.uid();
  v_program text;
  v_recipient text;
  v_winner record;
  v_achievement text;
  v_course_id uuid;
  v_issued record;
begin
  if v_caller is null then
    raise exception 'harus login untuk menerbitkan sertifikat karya';
  end if;
  if not public.is_admin() then
    raise exception 'hanya admin yang dapat menerbitkan sertifikat karya';
  end if;

  select c.title into v_program from public.competitions c where c.id = p_competition_id;
  if not found then raise exception 'kompetisi tidak ditemukan'; end if;
  select p.name into v_recipient from public.profiles p where p.id = p_winner_id;
  if not found then raise exception 'pemenang tidak ditemukan'; end if;

  select w.rank, w.category, s.film_id into v_winner
  from public.competition_winners w
  join public.competition_submissions s on s.id = w.submission_id
  where w.competition_id = p_competition_id and s.user_id = p_winner_id
  order by w.rank nulls last
  limit 1;
  if not found then
    raise exception 'penerima bukan pemenang kompetisi ini; sertifikat karya hanya untuk pemenang yang tercatat';
  end if;

  if p_project_id is not null and not exists (
    select 1 from public.final_projects fp
    where fp.id = p_project_id
      and (fp.owner_id = p_winner_id or exists (
        select 1 from public.final_project_members fm
        where fm.project_id = fp.id and fm.user_id = p_winner_id))
      and (fp.film_id is null or v_winner.film_id is null
           or fp.film_id = v_winner.film_id)
  ) then
    raise exception 'project tidak cocok dengan pemenang kompetisi ini';
  end if;

  v_achievement := 'Pemenang kompetisi "' || v_program || '"';
  if v_winner.rank is not null then
    v_achievement := v_achievement || ' (peringkat ' || v_winner.rank || ')';
  end if;
  if v_winner.category is not null then
    v_achievement := v_achievement || ' — kategori ' || v_winner.category;
  end if;

  select e.course_id into v_course_id
  from public.enrollments e
  where e.user_id = p_winner_id
  order by e.enrolled_at desc
  limit 1;

  select * into v_issued from public.issue_certificate_row(
    p_winner_id, v_course_id, 'work', 'SVS-KRY', null,
    v_caller, v_recipient, v_program, v_achievement, null,
    null, p_project_id, null, p_competition_id);
  if not v_issued.already_issued then
    perform log_certificate_audit(v_issued.cert_id, 'issue', null, 'valid',
      'Sertifikat karya diterbitkan untuk pemenang kompetisi "' || v_program || '".');
  end if;
  return query select v_issued.serial, v_issued.already_issued;
end;
$$;
revoke all on function public.issue_work_certificate(uuid, uuid, uuid) from public, anon;
grant execute on function public.issue_work_certificate(uuid, uuid, uuid) to authenticated;

-- Sertifikat mentor: mentor utama DAN pendamping (course_teachers) berhak;
-- yang dicabut bisa terbit ulang serial baru.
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
  v_issued record;
begin
  if v_caller is null then
    raise exception 'harus login untuk menerbitkan sertifikat mentor';
  end if;
  if not public.is_admin() then
    raise exception 'hanya admin yang dapat menerbitkan sertifikat mentor';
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

  select * into v_issued from public.issue_certificate_row(
    p_mentor_id, p_course_id, 'mentor', 'SVS-MNT', null,
    v_caller, v_recipient, v_program, null, p_note,
    null, null, null, null);
  if not v_issued.already_issued then
    perform log_certificate_audit(v_issued.cert_id, 'issue', null, 'valid',
      'Sertifikat apresiasi mentor diterbitkan.');
  end if;
  return query select v_issued.serial, v_issued.already_issued;
end;
$$;
revoke all on function public.issue_mentor_certificate(uuid, uuid, text) from public, anon;
grant execute on function public.issue_mentor_certificate(uuid, uuid, text) to authenticated;

-- ===========================================================================
-- 6. Kehadiran acara + sertifikat acara hanya untuk yang hadir.
-- ===========================================================================
create or replace function public.mark_event_attendance(
  p_event_id uuid, p_user_id uuid, p_attended boolean
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_creator uuid;
begin
  if v_caller is null then raise exception 'harus login'; end if;
  select e.created_by into v_creator from public.events e where e.id = p_event_id;
  if not found then raise exception 'acara tidak ditemukan'; end if;
  if not public.is_admin() and v_creator is distinct from v_caller then
    raise exception 'hanya admin atau pembuat acara yang dapat menandai kehadiran';
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'pengguna tidak ditemukan';
  end if;
  insert into public.event_registrations (event_id, user_id, attended)
  values (p_event_id, p_user_id, coalesce(p_attended, false))
  on conflict (event_id, user_id) do update set attended = excluded.attended;
  return coalesce(p_attended, false);
end;
$$;
revoke all on function public.mark_event_attendance(uuid, uuid, boolean)
  from public, anon;
grant execute on function public.mark_event_attendance(uuid, uuid, boolean)
  to authenticated;

create or replace function public.issue_event_certificate(p_user_id uuid, p_event_id uuid, p_note text)
returns table (serial text, already_issued boolean)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_caller uuid := auth.uid();
  v_recipient text;
  v_program text;
  v_issued record;
begin
  if v_caller is null then
    raise exception 'harus login untuk menerbitkan sertifikat event';
  end if;
  if not public.is_admin() then
    raise exception 'hanya admin yang dapat menerbitkan sertifikat event';
  end if;
  select e.title into v_program from public.events e where e.id = p_event_id;
  if not found then raise exception 'event tidak ditemukan'; end if;
  select p.name into v_recipient from public.profiles p where p.id = p_user_id;
  if not found then raise exception 'penerima tidak ditemukan'; end if;
  if not exists (
    select 1 from public.event_registrations
    where event_id = p_event_id and user_id = p_user_id and attended = true
  ) then
    raise exception 'penerima belum tercatat hadir di event ini; tandai kehadiran dulu lewat mark_event_attendance';
  end if;

  select * into v_issued from public.issue_certificate_row(
    p_user_id, null, 'event', 'SVS-EVT', null,
    v_caller, v_recipient, v_program, null, p_note,
    p_event_id, null, null, null);
  if not v_issued.already_issued then
    perform log_certificate_audit(v_issued.cert_id, 'issue', null, 'valid',
      'Sertifikat event diterbitkan untuk peserta yang hadir.');
  end if;
  return query select v_issued.serial, v_issued.already_issued;
end;
$$;
revoke all on function public.issue_event_certificate(uuid, uuid, text) from public, anon;
grant execute on function public.issue_event_certificate(uuid, uuid, text) to authenticated;

-- ===========================================================================
-- SMP Sineas Cilik diperketat: semua tugas terkumpul BUKAN draft, proyek
-- akhir (film akhir + jurnal proses) wajib ada isinya. Badge modul dan
-- pertemuan terverifikasi dari data tugas per modul/pelajaran yang sama
-- (badge resmi smp_badge_awards hanya tercatat saat siswa membuka halaman
-- badge, jadi kelayakan dihitung dari pengumpulan, bukan baris award).
-- ===========================================================================
create or replace function public.issue_smp_completion_certificate(
  p_course_id uuid,
  p_user_id uuid
)
returns table (serial text, already_issued boolean)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_caller uuid := auth.uid();
  v_jenjang text[];
  v_program text;
  v_total int := 0;
  v_submitted int := 0;
  v_final_total int := 0;
  v_final_ok int := 0;
  v_modules_total int := 0;
  v_modules_done int := 0;
  v_recipient text;
  v_issued record;
begin
  if v_caller is null then
    raise exception 'harus login untuk menerbitkan sertifikat';
  end if;
  if not public.is_admin() and not public.is_course_teacher(p_course_id) then
    raise exception 'hanya admin atau mentor kursus ini yang bisa menerbitkan sertifikat penyelesaian';
  end if;
  if v_caller = p_user_id then
    raise exception 'tidak dapat menerbitkan sertifikat untuk diri sendiri';
  end if;

  select c.jenjang, c.title into v_jenjang, v_program
  from public.courses c where c.id = p_course_id;
  if not found then raise exception 'kursus tidak ditemukan'; end if;
  if v_jenjang is null
     or not (v_jenjang @> array['smp']::text[])
     or (v_jenjang && array['sma', 'smk']::text[]) then
    raise exception 'sertifikat penyelesaian ini hanya untuk kursus jenjang SMP';
  end if;
  if not exists (
    select 1 from public.enrollments
    where course_id = p_course_id and user_id = p_user_id
  ) then
    raise exception 'siswa belum terdaftar di kursus ini';
  end if;

  select c.serial into v_issued
  from public.certificates c
  where c.course_id = p_course_id and c.user_id = p_user_id
    and c.type = 'course' and c.status = 'valid'
  limit 1;
  if found then
    return query select v_issued.serial, true;
    return;
  end if;

  -- Semua tugas: submission non-draft.
  select count(*) into v_total
  from public.assignments a
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course_id;

  select count(distinct a.id) into v_submitted
  from public.assignments a
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  join public.submissions s on s.assignment_id = a.id and s.user_id = p_user_id
    and coalesce(s.is_draft, false) = false
  where m.course_id = p_course_id;

  -- Proyek akhir: film akhir (file/tautan) + jurnal proses (teks isi).
  select count(*) into v_final_total
  from public.assignments a
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course_id and a.kind = 'final_practice';

  select count(distinct a.id) into v_final_ok
  from public.assignments a
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  join public.submissions s on s.assignment_id = a.id and s.user_id = p_user_id
    and coalesce(s.is_draft, false) = false
    and coalesce(btrim(s.content), '') <> ''
    and (coalesce(btrim(s.file_url), '') <> ''
         or s.content ~* 'https?://')
  where m.course_id = p_course_id and a.kind = 'final_practice';

  -- Badge/pertemuan: setiap modul yang punya tugas harus tuntas non-draft.
  select count(*), count(*) filter (where done >= total and total > 0)
  into v_modules_total, v_modules_done
  from (
    select m.id,
           count(distinct a.id) as total,
           count(distinct a.id) filter (where s.id is not null) as done
    from public.modules m
    join public.lessons l on l.module_id = m.id
    left join public.assignments a on a.lesson_id = l.id
    left join public.submissions s on s.assignment_id = a.id
      and s.user_id = p_user_id and coalesce(s.is_draft, false) = false
    where m.course_id = p_course_id
    group by m.id
  ) per_module
  where total > 0;

  if v_total = 0 or v_submitted < v_total then
    raise exception 'siswa belum menyelesaikan semua tugas bukan draft (% dari % tugas terkumpul)',
      v_submitted, v_total;
  end if;
  if v_final_total = 0 or v_final_ok < v_final_total then
    raise exception 'proyek akhir belum lengkap: film akhir (file/tautan) dan jurnal proses wajib terkumpul bukan draft';
  end if;
  if v_modules_total > 0 and v_modules_done < v_modules_total then
    raise exception 'badge modul belum lengkap (% dari % modul tuntas)',
      v_modules_done, v_modules_total;
  end if;

  select p.name into v_recipient from public.profiles p where p.id = p_user_id;
  select * into v_issued from public.issue_certificate_row(
    p_user_id, p_course_id, 'course', 'SVS-CRS', null,
    v_caller, v_recipient, v_program,
    'Menyelesaikan kursus Sineas Cilik: semua tugas bukan draft, film akhir, dan jurnal proses terkumpul.',
    null, null, null, null, null);
  if not v_issued.already_issued then
    perform log_certificate_audit(v_issued.cert_id, 'issue', null, 'valid',
      'Sertifikat penyelesaian SMP diterbitkan; semua tugas bukan draft, film akhir, dan jurnal proses terkumpul.');
  end if;
  return query select v_issued.serial, v_issued.already_issued;
end;
$$;
revoke all on function public.issue_smp_completion_certificate(uuid, uuid)
  from public, anon;
grant execute on function public.issue_smp_completion_certificate(uuid, uuid)
  to authenticated;

-- ===========================================================================
-- 4b. Admin tidak bisa menulis langsung ke certificates. Semua policy
--     insert/update/delete/all untuk anon/authenticated/public dihapus
--     (termasuk certificates_admin_all dari 001); select tetap untuk
--     pemilik, admin, Founder, dan mentor pengampu kursusnya. Semua
--     penerbitan hanya lewat RPC security definer di atas.
-- ===========================================================================
do $$
declare r record;
begin
  for r in
    select policyname
    from pg_policies
    where schemaname = 'public' and tablename = 'certificates'
      and cmd <> 'SELECT'
      and roles && array['anon','authenticated','public']::name[]
  loop
    execute format('drop policy if exists %I on public.certificates', r.policyname);
  end loop;
end;
$$;
drop policy if exists "certificates_select_own" on public.certificates;
drop policy if exists "certificates_select_own_admin_founder_teacher" on public.certificates;
create policy "certificates_select_own_admin_founder_teacher"
  on public.certificates for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_admin()
    or public.is_founder()
    or (course_id is not null and public.is_course_teacher(course_id))
  );
revoke insert, update, delete on public.certificates from anon, authenticated;

-- Audit log juga tidak bisa ditulis langsung admin (hanya helper definer).
drop policy if exists "certificate_audit_logs_admin_all" on public.certificate_audit_logs;
drop policy if exists "certificate_audit_logs_select_admin_founder" on public.certificate_audit_logs;
create policy "certificate_audit_logs_select_admin_founder"
  on public.certificate_audit_logs for select to authenticated
  using (public.is_admin() or public.is_founder());
revoke insert, update, delete on public.certificate_audit_logs from anon, authenticated;

-- ===========================================================================
-- 5. Kelulusan: deadline 3 hari + pengingat Founder + anti-buntu.
-- ===========================================================================
alter table public.graduation_certificate_requests
  add column if not exists deadline_at timestamptz,
  add column if not exists founder_reminder_h1_at timestamptz,
  add column if not exists founder_reminder_overdue_at timestamptz;

update public.graduation_certificate_requests
set deadline_at = requested_at + interval '3 days'
where deadline_at is null;

alter table public.graduation_certificate_requests
  alter column deadline_at set default (now() + interval '3 days');

-- Pengajuan otomatis. Penolakan Founder tidak buntu: pengajuan pending
-- baru dibuat bila syarat terpenuhi DAN ada perubahan sejak penolakan
-- (sertifikat kursus valid terbit setelah penolakan, atau isi transkrip
-- berubah). Tanpa perubahan, tidak ada pengajuan ulang otomatis (anti-loop
-- notifikasi ke Founder). Jumlah kursus selalu dinamis dari data.
create or replace function public.ensure_graduation_request(p_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_snapshot jsonb;
  v_request_id uuid;
  v_name text;
  v_latest record;
  v_required int;
begin
  if p_user_id is null then return null; end if;
  perform pg_advisory_xact_lock(
    hashtextextended('graduation:' || p_user_id::text, 126));

  if exists (
    select 1 from public.certificates
    where user_id = p_user_id and type = 'academy' and status = 'valid'
  ) then return null; end if;

  select id into v_request_id
  from public.graduation_certificate_requests
  where user_id = p_user_id and status = 'pending'
  limit 1;
  if found then return v_request_id; end if;

  v_snapshot := public.graduation_transcript_snapshot(p_user_id);
  v_required := coalesce((v_snapshot ->> 'required')::int, 0);
  if v_required = 0
     or coalesce((v_snapshot ->> 'completed')::int, 0) < v_required then
    return null;
  end if;

  select r.status, r.reviewed_at, r.requested_at, r.transcript_snapshot
  into v_latest
  from public.graduation_certificate_requests r
  where r.user_id = p_user_id
  order by r.requested_at desc, r.created_at desc
  limit 1;
  if found and v_latest.status = 'rejected'
     and not exists (
       select 1 from public.certificates c
       where c.user_id = p_user_id and c.type = 'course' and c.status = 'valid'
         and c.issued_at > coalesce(v_latest.reviewed_at, v_latest.requested_at)
     )
     and not exists (
       select 1 from public.submissions s
       where s.user_id = p_user_id and s.score is not null
         and coalesce(s.graded_at, s.submitted_at)
             > coalesce(v_latest.reviewed_at, v_latest.requested_at)
     )
     and coalesce(v_latest.transcript_snapshot -> 'rows', '[]'::jsonb)
         = coalesce(v_snapshot -> 'rows', '[]'::jsonb) then
    return null;
  end if;

  insert into public.graduation_certificate_requests
    (user_id, status, transcript_snapshot, final_average, deadline_at)
  values
    (p_user_id, 'pending', v_snapshot,
     nullif(v_snapshot ->> 'final_average', '')::numeric,
     now() + interval '3 days')
  on conflict do nothing
  returning id into v_request_id;
  if v_request_id is null then
    select id into v_request_id
    from public.graduation_certificate_requests
    where user_id = p_user_id and status = 'pending'
    limit 1;
    return v_request_id;
  end if;

  select name into v_name from public.profiles where id = p_user_id;
  begin
    insert into public.notifications (user_id, kind, title, body, data)
    select p.id, 'founder_antrean',
      'Antrean Founder: pengajuan sertifikat kelulusan',
      coalesce(v_name, 'Seorang siswa') || ' memenuhi syarat seluruh ' ||
        v_required || ' kursus SMA/SMK. Review nilai dan tanda tangani ' ||
        'sertifikat kelulusannya paling lama 3 hari.',
      jsonb_build_object('queue', 'graduation_certificate',
        'item_id', v_request_id, 'link', '/founder/menu/persetujuan')
    from public.profiles p
    where p.role = 'founder';
  exception when others then
    null;
  end;
  return v_request_id;
end;
$$;
revoke all on function public.ensure_graduation_request(uuid)
  from public, anon, authenticated;

-- Pengingat deadline Founder: H-1 sekali, lewat deadline sekali.
-- Dipanggil scan berkala (cron yang sama dengan backfill sertifikat kursus).
create or replace function public.scan_graduation_deadlines()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_count int := 0;
begin
  for r in
    select g.id, g.deadline_at,
           coalesce(sp.name, 'Seorang siswa') as student_name,
           (g.deadline_at < now()) as overdue
    from public.graduation_certificate_requests g
    left join public.profiles sp on sp.id = g.user_id
    where g.status = 'pending'
      and g.deadline_at is not null
      and ((g.deadline_at < now() and g.founder_reminder_overdue_at is null)
           or (g.deadline_at >= now()
               and g.deadline_at <= now() + interval '24 hours'
               and g.founder_reminder_h1_at is null))
  loop
    if r.overdue then
      update public.graduation_certificate_requests
      set founder_reminder_overdue_at = now(), updated_at = now()
      where id = r.id and founder_reminder_overdue_at is null;
    else
      update public.graduation_certificate_requests
      set founder_reminder_h1_at = now(), updated_at = now()
      where id = r.id and founder_reminder_h1_at is null;
    end if;
    begin
      insert into public.notifications (user_id, kind, title, body, data)
      select p.id, 'founder_antrean',
        case when r.overdue
          then 'Lewat deadline: sertifikat kelulusan belum direview'
          else 'H-1 deadline: sertifikat kelulusan menunggu review' end,
        'Pengajuan sertifikat kelulusan ' || r.student_name ||
          case when r.overdue
            then ' sudah lewat deadline 3 hari. Review dan tanda tangani sekarang.'
            else ' jatuh tempo dalam 1 hari. Review dan tanda tangani sebelum deadline.' end,
        jsonb_build_object('queue', 'graduation_certificate',
          'item_id', r.id, 'link', '/founder/menu/persetujuan')
      from public.profiles p
      where p.role = 'founder';
    exception when others then null;
    end;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.scan_graduation_deadlines()
  from public, anon, authenticated;

-- Status kelulusan siswa: kolom lama + deadline_at; estimasi kini 3 hari.
create or replace function public.get_my_graduation_status()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_snapshot jsonb;
  v_request record;
  v_serial text;
begin
  if v_uid is null then raise exception 'harus login'; end if;
  perform public.ensure_graduation_request(v_uid);
  v_snapshot := public.graduation_transcript_snapshot(v_uid);
  select r.status, r.requested_at, r.reviewed_at, r.rejection_reason,
         r.final_average, r.deadline_at
    into v_request
  from public.graduation_certificate_requests r
  where r.user_id = v_uid
  order by r.requested_at desc
  limit 1;
  select serial into v_serial
  from public.certificates
  where user_id = v_uid and type = 'academy' and status = 'valid'
  order by issued_at desc
  limit 1;
  return jsonb_build_object(
    'completed', coalesce((v_snapshot ->> 'completed')::int, 0),
    'required', coalesce((v_snapshot ->> 'required')::int, 0),
    'final_average', nullif(v_snapshot ->> 'final_average', '')::numeric,
    'request_status', v_request.status,
    'requested_at', v_request.requested_at,
    'reviewed_at', v_request.reviewed_at,
    'rejection_reason', v_request.rejection_reason,
    'deadline_at', v_request.deadline_at,
    'academy_serial', v_serial,
    'estimate_days', '3'
  );
end;
$$;
revoke all on function public.get_my_graduation_status() from public, anon;
grant execute on function public.get_my_graduation_status() to authenticated;

-- Founder review (basis 125: coretan wajib) + tidak boleh review sendiri +
-- notifikasi terbit satu sumber dari trigger sertifikat (insert notifikasi
-- duplikat di sini dihapus; notifikasi penolakan tetap, itu bukan sertifikat).
create or replace function public.founder_review_graduation(
  p_request_id uuid,
  p_action text,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_caller uuid := auth.uid();
  v_request record;
  v_snapshot jsonb;
  v_recipient text;
  v_founder_name text;
  v_existing_serial text;
  v_seq int;
  v_serial text;
  v_year text := extract(year from now())::text;
  v_year_int int := extract(year from now())::int;
  v_token_hash text;
  v_cert_id uuid;
  v_signature text;
begin
  if v_caller is null or not public.is_founder() then
    raise exception 'hanya Founder yang dapat mereview dan menandatangani sertifikat kelulusan';
  end if;
  if p_action not in ('approve','reject') then
    raise exception 'aksi tidak dikenal';
  end if;
  select * into v_request
  from public.graduation_certificate_requests
  where id = p_request_id
  for update;
  if not found then raise exception 'pengajuan tidak ditemukan'; end if;
  if v_request.user_id = v_caller then
    raise exception 'Founder tidak dapat mereview pengajuan kelulusannya sendiri';
  end if;
  if v_request.status <> 'pending' then
    raise exception 'pengajuan ini sudah diputuskan';
  end if;

  if p_action = 'reject' then
    if coalesce(btrim(p_reason), '') = '' then
      raise exception 'alasan penolakan wajib diisi';
    end if;
    update public.graduation_certificate_requests
    set status = 'rejected', reviewed_by = v_caller, reviewed_at = now(),
        rejection_reason = btrim(p_reason), updated_at = now()
    where id = p_request_id;
    begin
      insert into public.notifications (user_id, kind, title, body, data)
      values (v_request.user_id, 'certificate',
        'Pengajuan sertifikat kelulusan ditolak',
        'Founder belum menyetujui sertifikat kelulusanmu. Alasan: ' || btrim(p_reason) ||
          ' Pengajuan baru dibuat otomatis bila ada perubahan nilai/sertifikat kursus dan syarat kembali terpenuhi.',
        jsonb_build_object('link', '/sertifikat', 'request_id', p_request_id));
    exception when others then null; end;
    return jsonb_build_object('ok', true, 'status', 'rejected');
  end if;

  select image_data into v_signature
  from public.founder_signatures where founder_id = v_caller;
  if coalesce(btrim(v_signature), '') = '' then
    raise exception 'Isi kolom tanda tangan coretan Founder dulu di panel Sertifikat Kelulusan, lalu simpan, sebelum menyetujui.';
  end if;

  v_snapshot := public.graduation_transcript_snapshot(v_request.user_id);
  if coalesce((v_snapshot ->> 'completed')::int, 0) < coalesce((v_snapshot ->> 'required')::int, 0) then
    raise exception 'siswa belum memenuhi syarat seluruh kursus SMA/SMK';
  end if;
  select serial into v_existing_serial
  from public.certificates
  where user_id = v_request.user_id and type = 'academy' and status = 'valid'
  limit 1;
  if found then
    update public.graduation_certificate_requests
    set status = 'approved', reviewed_by = v_caller, reviewed_at = now(), updated_at = now()
    where id = p_request_id;
    return jsonb_build_object('ok', true, 'status', 'approved', 'serial', v_existing_serial, 'already_issued', true);
  end if;

  select name into v_recipient from public.profiles where id = v_request.user_id;
  select name into v_founder_name from public.profiles where id = v_caller;
  v_token_hash := encode(digest(gen_random_bytes(32), 'sha256'), 'hex');
  v_serial := null;
  for i in 1..10 loop
    insert into public.certificate_serial_counters (prefix, year, last_n)
    values ('SVS-ACD', v_year_int, 1)
    on conflict (prefix, year) do update set last_n = public.certificate_serial_counters.last_n + 1
    returning last_n into v_seq;
    v_serial := 'SVS-ACD-' || v_year || '-' || lpad(v_seq::text, 4, '0');
    begin
      insert into public.certificates
        (user_id, course_id, type, serial, score, verification_token_hash, issued_by,
         recipient_name_snapshot, program_name, graduation_transcript, final_average,
         founder_signed_by, founder_signed_at)
      values
        (v_request.user_id, null, 'academy', v_serial,
         nullif(v_snapshot ->> 'final_average', '')::numeric::int,
         v_token_hash, v_caller, v_recipient, 'SINEVERSE Academy', v_snapshot,
         nullif(v_snapshot ->> 'final_average', '')::numeric, v_caller, now())
      on conflict on constraint certificates_serial_key do nothing
      returning id into v_cert_id;
    exception when unique_violation then
      select serial into v_existing_serial
      from public.certificates
      where user_id = v_request.user_id and type = 'academy' and status = 'valid'
      limit 1;
      if found then
        update public.graduation_certificate_requests
        set status = 'approved', reviewed_by = v_caller, reviewed_at = now(), updated_at = now()
        where id = p_request_id;
        return jsonb_build_object('ok', true, 'status', 'approved', 'serial', v_existing_serial, 'already_issued', true);
      end if;
      raise;
    end;
    exit when v_cert_id is not null;
    v_serial := null;
  end loop;
  if v_serial is null or v_cert_id is null then
    raise exception 'gagal membuat nomor serial sertifikat (bentrok berulang)';
  end if;

  insert into public.certificate_founder_signatures
    (certificate_id, founder_id, image_data)
  values (v_cert_id, v_caller, v_signature)
  on conflict (certificate_id) do nothing;

  perform log_certificate_audit(v_cert_id, 'issue', null, 'valid',
    'Sertifikat kelulusan Sineas Muda diterbitkan setelah review nilai dan tanda tangan digital Founder (' || coalesce(v_founder_name, 'Founder') || ').');

  update public.graduation_certificate_requests
  set status = 'approved', reviewed_by = v_caller, reviewed_at = now(),
      transcript_snapshot = v_snapshot,
      final_average = nullif(v_snapshot ->> 'final_average', '')::numeric,
      certificate_id = v_cert_id, updated_at = now()
  where id = p_request_id;

  return jsonb_build_object('ok', true, 'status', 'approved', 'serial', v_serial, 'already_issued', false);
end;
$$;
revoke all on function public.founder_review_graduation(uuid, text, text) from public, anon;
grant execute on function public.founder_review_graduation(uuid, text, text) to authenticated;

-- ===========================================================================
-- 7. Cabut/aktifkan + notifikasi pemilik satu sumber + kaskade kelulusan.
--    Cabut: admin semua tipe; mentor pengampu kursus untuk sertifikat
--    kursus kursusnya. Cabut sertifikat kursus SMA/SMK => sertifikat
--    kelulusan valid pemilik ikut dicabut (trigger, berlaku jalur apa pun).
-- ===========================================================================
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
  if not public.is_admin()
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
  if not public.is_admin() then
    raise exception 'hanya admin yang dapat mengaktifkan kembali sertifikat';
  end if;
  select c.id, c.status, c.type, c.user_id, c.course_id, c.exam_id,
         c.event_id, c.competition_id
  into v_cert
  from public.certificates c where c.id = p_cert_id;
  if not found then raise exception 'sertifikat tidak ditemukan'; end if;
  if v_cert.status = 'valid' then
    raise exception 'sertifikat sudah aktif';
  end if;
  if exists (
    select 1 from public.certificates c
    where c.id <> p_cert_id and c.user_id = v_cert.user_id
      and c.type = v_cert.type and c.status = 'valid'
      and case v_cert.type
            when 'course' then c.course_id is not distinct from v_cert.course_id
            when 'mentor' then c.course_id is not distinct from v_cert.course_id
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

-- Satu trigger: notifikasi pemilik saat terbit/diaktifkan/dicabut semua
-- tipe + kaskade cabut kelulusan. RPC penerbitan tidak lagi mengirim
-- notifikasi sertifikat sendiri (anti-dobel).
create or replace function public.trg_certificates_notify_cascade()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_label text;
  v_academy record;
begin
  begin
    v_label := case new.type
      when 'course' then 'Sertifikat kursus'
      when 'exam' then 'Sertifikat ujian kompetensi'
      when 'academy' then 'Sertifikat kelulusan Sineas Muda'
      when 'mentor' then 'Sertifikat mentor'
      when 'event' then 'Sertifikat acara'
      when 'work' then 'Sertifikat karya'
      else 'Sertifikat'
    end;

    if (tg_op = 'INSERT' and new.status = 'valid')
       or (tg_op = 'UPDATE' and old.status is distinct from 'valid'
           and new.status = 'valid') then
      insert into public.notifications (user_id, kind, title, body, data)
      values (new.user_id, 'certificate',
        v_label || ' terbit' ||
          case when new.program_name is not null
               then ': "' || new.program_name || '"' else '' end,
        'Sertifikat ' || new.serial || ' sudah terbit' ||
          case when new.score is not null
               then ' dengan nilai/skor ' || new.score else '' end ||
          '. Lihat dan unduh di halaman Sertifikat Saya.',
        jsonb_build_object('link', '/sertifikat',
          'certificate_serial', new.serial,
          'certificate_type', new.type,
          'course_id', new.course_id));
    elsif tg_op = 'UPDATE' and old.status is distinct from 'revoked'
          and new.status = 'revoked' then
      insert into public.notifications (user_id, kind, title, body, data)
      values (new.user_id, 'certificate',
        v_label || ' dicabut',
        'Sertifikat ' || new.serial || ' telah dicabut' ||
          case when coalesce(btrim(new.revocation_reason), '') <> ''
               then '. Alasan: ' || btrim(new.revocation_reason) else '' end ||
          '. Hubungi mentor/admin bila ini keliru.',
        jsonb_build_object('link', '/sertifikat',
          'certificate_serial', new.serial,
          'certificate_type', new.type,
          'course_id', new.course_id));

      -- Kaskade: sertifikat kursus SMA/SMK dicabut => kelulusan ikut gugur.
      if new.type = 'course' and new.course_id is not null and exists (
        select 1 from public.courses c
        where c.id = new.course_id
          and c.jenjang && array['sma','smk']::text[]
      ) then
        for v_academy in
          update public.certificates
          set status = 'revoked', revoked_at = now(),
              revocation_reason = 'Ikut dicabut karena sertifikat kursus ' ||
                new.serial || ' dicabut; syarat kelulusan tidak lagi terpenuhi.'
          where user_id = new.user_id and type = 'academy' and status = 'valid'
          returning id
        loop
          insert into public.certificate_audit_logs
            (certificate_id, action, performed_by, previous_status, new_status, notes)
          values (v_academy.id, 'revoke', auth.uid(), 'valid', 'revoked',
            'Kaskade migrasi 126: sertifikat kursus ' || new.serial || ' dicabut.');
        end loop;
      end if;
    end if;
  exception when others then
    null;
  end;
  return new;
end;
$$;
revoke all on function public.trg_certificates_notify_cascade()
  from public, anon, authenticated;

drop trigger if exists trg_certificates_notify_cascade on public.certificates;
create trigger trg_certificates_notify_cascade
  after insert or update of status on public.certificates
  for each row execute function public.trg_certificates_notify_cascade();

-- ===========================================================================
-- 8. Verifikasi serial: kolom sama (kontrak types.ts utuh), nilai sensitif
--    dimask/null. Serial hanya membuktikan status, tipe, judul, tanggal,
--    dan nama ter-mask (anak SMP hanya inisial). Skor, catatan, alasan
--    pencabutan, pencapaian, dan token hanya lewat verifikasi token QR.
-- ===========================================================================
create or replace function public.mask_certificate_name(p_name text, p_child boolean)
returns text
language sql
immutable
as $$
  select case
    when p_name is null or btrim(p_name) = '' then null
    when p_child then (
      select string_agg(upper(left(part, 1)) || '***', ' ')
      from unnest(string_to_array(btrim(p_name), ' ')) as part
      where part <> ''
    )
    else split_part(btrim(p_name), ' ', 1) ||
      case when position(' ' in btrim(p_name)) > 0
           then ' ' || upper(left(split_part(btrim(p_name), ' ', 2), 1)) || '.'
           else '' end
  end;
$$;
revoke all on function public.mask_certificate_name(text, boolean)
  from public, anon, authenticated;

create or replace function public.verify_certificate_by_serial(p_serial text)
returns table (
  serial text, type text, status text, issued_at timestamptz,
  revoked_at timestamptz, revocation_reason text, recipient_name text,
  course_id uuid, course_title text, program_name text, score int,
  note text, achievement_description text, event_name text,
  verification_token_hash text
)
language sql
security definer
stable
set search_path = public
as $$
  select
    c.serial, c.type, c.status, c.issued_at,
    c.revoked_at, null::text as revocation_reason,
    public.mask_certificate_name(
      coalesce(c.recipient_name_snapshot, p.name),
      coalesce(p.jenjang = 'smp', false)
        or coalesce(co.jenjang @> array['smp']::text[]
                    and not (co.jenjang && array['sma','smk']::text[]), false)
    ) as recipient_name,
    c.course_id, co.title as course_title, c.program_name,
    null::int as score, null::text as note,
    null::text as achievement_description, e.title as event_name,
    null::text as verification_token_hash
  from public.certificates c
  left join public.profiles p on p.id = c.user_id
  left join public.courses co on co.id = c.course_id
  left join public.events e on e.id = c.event_id
  where c.serial = upper(btrim(p_serial));
$$;
revoke all on function public.verify_certificate_by_serial(text) from public;
grant execute on function public.verify_certificate_by_serial(text) to anon, authenticated;

-- ===========================================================================
-- 8b. KB SINEBOT: alur baru semua tipe. Jumlah kursus tidak dikunci angka;
--     ambang lulus mengikuti RPS (bukan selalu 70); format unduhan dan QR
--     mengikuti yang tampil di Sertifikat Saya per tipe.
-- ===========================================================================
insert into public.ai_knowledge_base
  (title, category, content, status, audience_roles, version, published_at, updated_at)
values
  (
    'Sertifikat Per Kursus Sineas Muda',
    'Sertifikat',
    'Sertifikat per kursus Sineas Muda (SMA/SMK) terbit OTOMATIS begitu syarat terpenuhi, tanpa menunggu mentor dan tanpa mengajukan manual. Syaratnya: kamu terdaftar di kursus itu, SEMUA komponen yang ada di kursus lengkap dinilai (semua pretest, semua posttest, semua tugas mingguan, tugas praktik akhir, dan partisipasi diskusi dari posting yang tampil), dan nilai akhir gradebook mencapai ambang lulus RPS yang berlaku. Komponen yang belum lengkap membuat nilai akhir belum ada, jadi satu komponen saja tidak bisa meluluskan. Mentor tetap yang menilai tugasmu; yang otomatis hanya penerbitannya. Kamu menerima notifikasi saat terbit dan bisa mengunduhnya di Sertifikat Saya. Mentor pengampu atau admin dapat mencabut sertifikat bila ada kesalahan; kamu dinotifikasi bila dicabut, dan sertifikat dapat diterbitkan ulang dengan serial baru setelah syarat kembali terpenuhi dan ada aktivitas penilaian baru atau diterbitkan manual mentor/admin.',
    'published', array['siswa','mentor','admin','founder']::text[], 2, now(), now()
  ),
  (
    'Sertifikat Kelulusan Sineas Muda',
    'Sertifikat',
    'Sertifikat kelulusan Sineas Muda tidak perlu diajukan manual. Begitu kamu memegang sertifikat kursus valid untuk SELURUH kursus SMA/SMK yang berlaku (jumlahnya mengikuti katalog kursus dan terlihat sebagai progres di Sertifikat Saya), pengajuan otomatis masuk ke Founder untuk review nilai dan tanda tangan coretan digital, dengan deadline terbit paling lama 3 hari sejak pengajuan; sistem mengingatkan Founder menjelang dan melewati deadline. Founder tidak dapat mereview pengajuannya sendiri dan admin tidak menerbitkan kelulusan melewati Founder. Bila pengajuan ditolak, kamu menerima alasannya; pengajuan baru dibuat otomatis bila ada perubahan (sertifikat kursus baru terbit atau transkrip berubah) dan syarat kembali terpenuhi. Bila satu sertifikat kursus dicabut setelah kelulusan terbit, sertifikat kelulusan ikut dicabut dan pengajuan dapat dibuat lagi setelah syarat lengkap kembali. Setelah disetujui kamu menerima notifikasi dan bisa mengunduh PDF dua halaman: sertifikat kelulusan dan transkrip nilai seluruh kursus beserta mentor dan rata-rata akhir.',
    'published', array['siswa','mentor','admin','founder']::text[], 2, now(), now()
  ),
  (
    'Sertifikat Ujian Kompetensi',
    'Sertifikat',
    'Ujian kompetensi hanya bisa dikerjakan siswa yang terdaftar di kursus ujian itu, jenjangnya cocok (SMA/SMK), dan sudah memegang sertifikat kursus valid untuk kursus tersebut — jadi selesaikan kursus dan terima sertifikat kursusnya dulu. Penjelasan soal tidak ditampilkan sebelum kamu mengirim jawaban. Bila skor mencapai batas lulus ujian, sertifikat ujian terbit otomatis dan mencetak nama ujian beserta skormu; kamu menerima notifikasi. Sertifikat ujian yang dicabut dapat diterbitkan ulang dengan serial baru bila kamu lulus lagi. Batas percobaan mengikuti ketentuan ujian yang bersangkutan.',
    'published', array['siswa','mentor','admin','founder']::text[], 1, now(), now()
  ),
  (
    'Sertifikat Mentor',
    'Sertifikat',
    'Sertifikat mentor adalah apresiasi untuk mentor utama maupun mentor pendamping yang mengampu kursus tersebut, diterbitkan admin. Satu mentor memegang satu sertifikat valid per kursus; bila dicabut, admin dapat menerbitkannya ulang dengan serial baru. Mentor menerima notifikasi saat sertifikat terbit atau dicabut. Format unduhan dan kode verifikasi mengikuti yang tampil pada kartu sertifikat di Sertifikat Saya.',
    'published', array['siswa','mentor','admin','founder']::text[], 1, now(), now()
  ),
  (
    'Sertifikat Acara',
    'Sertifikat',
    'Sertifikat acara hanya untuk peserta yang tercatat HADIR. Admin atau pembuat acara menandai kehadiran peserta, lalu admin menerbitkan sertifikatnya; peserta yang hanya terdaftar tetapi tidak hadir tidak dapat menerima sertifikat acara. Satu peserta memegang satu sertifikat valid per acara; yang dicabut dapat diterbitkan ulang dengan serial baru. Pemilik menerima notifikasi saat terbit atau dicabut.',
    'published', array['siswa','mentor','admin','founder']::text[], 1, now(), now()
  ),
  (
    'Sertifikat Karya Kompetisi',
    'Sertifikat',
    'Sertifikat karya hanya diterbitkan admin untuk pemenang yang benar-benar tercatat di daftar pemenang kompetisi itu, sesuai peringkat dan kategorinya. Bukan pemenang tidak dapat menerima sertifikat karya walaupun pernah terdaftar kursus. Satu pemenang memegang satu sertifikat valid per kompetisi; yang dicabut dapat diterbitkan ulang dengan serial baru. Pemilik menerima notifikasi saat terbit atau dicabut.',
    'published', array['siswa','mentor','admin','founder']::text[], 1, now(), now()
  ),
  (
    'SMP: Badge dan Sertifikat Penyelesaian',
    'Sertifikat',
    'Di jalur Sineas Cilik (SMP) tidak ada nilai persentase dan tidak ada peringkat; penilaian memakai rubrik bahasa sederhana dan badge per modul. Sertifikat penyelesaian diterbitkan mentor pengampu atau admin setelah SEMUA tugas kursus terkumpul bukan draft, termasuk proyek akhir berupa film akhir (file atau tautan) beserta jurnal proses dan refleksi. Tugas yang masih draft tidak dihitung. Badge modul diraih saat semua tugas modul itu terkumpul bukan draft. Siswa dan orang tua dapat melihat progres badge; pemilik menerima notifikasi saat sertifikat penyelesaian terbit atau dicabut, dan sertifikat dapat diterbitkan ulang dengan serial baru setelah syarat kembali terpenuhi.',
    'published', array['siswa','mentor','admin','founder']::text[], 2, now(), now()
  ),
  (
    'Sertifikat Course dan Cara Memverifikasinya',
    'Sertifikat',
    'Setiap sertifikat SINEVERSE punya nomor serial dan halaman verifikasi publik tanpa login. Memasukkan nomor serial hanya menampilkan status (valid/dicabut), jenis sertifikat, judul program, tanggal terbit, dan nama penerima ter-mask — skor, catatan, dan alasan pencabutan tidak ditampilkan lewat serial, dan nama anak Sineas Cilik hanya tampil sebagai inisial. Detail lengkap hanya terbuka lewat tautan/kode QR verifikasi resmi pada sertifikat. Sertifikat yang dicabut tidak dapat diunduh sebagai sertifikat valid; pemilik selalu dinotifikasi saat sertifikatnya terbit atau dicabut. Jenis sertifikat: per kursus Sineas Muda (otomatis saat semua komponen lengkap dan lulus), kelulusan Sineas Muda (review dan tanda tangan Founder, deadline 3 hari), ujian kompetensi (setelah sertifikat kursus), penyelesaian Sineas Cilik SMP (semua tugas bukan draft + film akhir + jurnal), mentor, acara (hanya yang hadir), dan karya (hanya pemenang kompetisi).',
    'published', array['guest','siswa','mentor','admin','founder']::text[], 2, now(), now()
  ),
  (
    'Mentor: Menerbitkan Sertifikat Kursus',
    'Sertifikat',
    'Sertifikat per kursus Sineas Muda sekarang terbit OTOMATIS begitu semua komponen siswa lengkap dinilai dan nilai akhirnya mencapai ambang lulus, jadi mentor tidak perlu menerbitkan manual dan tidak ada antrean SLA 1 hari. Tugas mentor adalah menilai semua tugas siswa; posting diskusi yang tampil ikut menghitung partisipasi. Mentor pengampu (utama maupun pendamping) tetap dapat menerbitkan manual sebagai jalur resmi bila diperlukan, misalnya terbit ulang setelah pencabutan, dan dapat mencabut sertifikat kursus kursusnya bila ada kesalahan — siswa dinotifikasi. Untuk kursus SMP, sertifikat penyelesaian Sineas Cilik diterbitkan mentor/admin setelah semua tugas bukan draft, film akhir, dan jurnal proses terkumpul. Kamu tidak dapat menerbitkan sertifikat untuk dirimu sendiri.',
    'published', array['mentor','admin','founder']::text[], 2, now(), now()
  )
on conflict (title) do update
set category = excluded.category,
    content = excluded.content,
    status = 'published',
    audience_roles = excluded.audience_roles,
    version = excluded.version,
    published_at = coalesce(public.ai_knowledge_base.published_at, now()),
    updated_at = now();

-- Bersihkan sisa teks lama yang mengunci angka kursus di artikel lain.
update public.ai_knowledge_base
set content = replace(replace(replace(content,
      'seluruh 10 kursus SMA/SMK', 'seluruh kursus SMA/SMK yang berlaku'),
      'seluruh 10 kursus', 'seluruh kursus SMA/SMK yang berlaku'),
      'transkrip nilai 10 kursus', 'transkrip nilai seluruh kursus'),
    updated_at = now()
where content like '%10 kursus%';

update public.ai_faq
set answer = 'Buka halaman Verifikasi Sertifikat dan masukkan nomor serial yang tertera di sertifikatmu, atau pindai kode QR di sertifikat. Lewat nomor serial hanya status, jenis, judul program, tanggal terbit, dan nama ter-mask yang tampil; detail lengkap hanya lewat tautan/kode QR verifikasi resmi. Hasil VALID berarti sertifikat asli dan masih berlaku, REVOKED berarti sudah dicabut, dan NOT FOUND berarti serial tidak ditemukan. Halaman ini bisa dibuka siapa saja, tanpa login.',
    updated_at = now()
where question = 'Apakah sertifikat saya asli? Bagaimana cara memeriksanya?';

-- ===========================================================================
-- Cron sapuan yang sama (15 menit): pastikan terjadwal; isinya kini
-- backfill otomatis + kelulusan + pengingat deadline.
-- ===========================================================================
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job
    where jobname = 'course-certificate-queue-15min';
    perform cron.schedule(
      'course-certificate-queue-15min',
      '*/15 * * * *',
      'select public.scan_course_certificate_queue()');
  end if;
exception when others then
  null;
end;
$$;

-- Backfill sekali saat migrasi: terbitkan otomatis yang sudah memenuhi
-- syarat lengkap, tutup antrean pending lama, buat pengajuan kelulusan
-- yang syaratnya lengkap, kirim pengingat deadline yang sudah jatuh tempo.
select public.scan_course_certificate_queue();

commit;
