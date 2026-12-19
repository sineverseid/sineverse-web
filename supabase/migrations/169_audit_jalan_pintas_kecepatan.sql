-- 169: Audit jalan pintas server + kecepatan (19 Des 2026) — LOKAL,
-- belum diterapkan. Koordinator yang menerapkan + deploy frontend
-- pasangan (QuizPage/ExamsPage fallback insert dihapus, precache
-- dipangkas, font latin saja).
-- Temuan yang diperbaiki di server:
--  1) certificate_serial_counters + verification_rate_limits TIDAK
--     punya RLS dan tidak pernah di-revoke: dengan default privileges
--     Supabase, anon/authenticated bisa membaca/mengubah/menghapus
--     isinya langsung lewat REST (serial sertifikat bisa dimundurkan/
--     dilonjakkan, rate-limit verifikasi bisa dikosongkan). RLS
--     dinyalakan (tanpa policy = tolak semua klien; fungsi SECURITY
--     DEFINER pemilik + service role tetap jalan) + revoke semua.
--  2) Kursus draf bisa dimasuki: enrollments_insert_own tidak
--     mensyaratkan is_published, lalu cabang enrolled di
--     can_read_course membuka seluruh isi draf. is_enrolled_in_course
--     kini mensyaratkan kursus terbit (satu titik: menutup kuis,
--     submission, kuesioner, KB), policy enroll mandiri + cabang
--     enrolled can_read_course(_catalog) ikut mensyaratkan terbit.
--  3) Insert attempt langsung (skor null, di luar RPC) dihitung
--     sineverse_step_done sebagai langkah Pretest/Posttest selesai
--     dan menghabiskan max_attempts. Policy insert langsung
--     quiz_attempts/exam_attempts dicabut: attempt hanya lewat RPC
--     penilaian. Fallback insert di frontend dihapus bersamaan.
--  4) get_quiz_questions mengembalikan explanation sebelum attempt
--     pertama (ujian sudah digerbang di 165, kuis belum). Penjelasan
--     hanya untuk pratinjau staf/pengampu atau sesudah attempt.
--  5) exam_attempts_select_teacher: cabang course_id is null membuat
--     SEMUA pengguna login bisa membaca attempt ujian tanpa kursus.
--  6) questionnaire_responses insert hanya cek pemilik: kini wajib
--     enrollment kursus terbit (kuesioner = gerbang sertifikat 165).
--  7) log_certificate_audit bisa dipanggil siapa pun (termasuk anon)
--     untuk memalsukan jejak audit sertifikat: revoke semua klien,
--     pemanggil internal SECURITY DEFINER tetap jalan.
--  8) log_audit: siswa bisa mencatat aksi khusus staf
--     (user.role_changed, certificate.issued, school.verified, ...).
--     Aksi di luar daftar siswa kini wajib admin/founder/mentor.
--  9) create_notification: spam notifikasi ke pengguna non-SMP tanpa
--     batas dan tanpa jejak pengirim. Kolom sender_id ditambah,
--     non-staf dibatasi 30 notifikasi/jam ke orang lain + batas
--     panjang judul/isi. Notifikasi dari trigger (insert langsung,
--     sender null) tidak terpengaruh.
-- 10) Mentor bisa mengubah jenjang kursus yang SUDAH terbit (melewati
--     peninjauan publish admin). Perubahan jenjang kursus terbit
--     kini hanya admin/founder; draf tetap bebas disusun mentor.
-- 11) submit_quiz_attempt: founder ikut diblokir seperti admin
--     (Founder hanya memantau); batas max_attempts kuis+ujian
--     dikunci advisory per pengguna supaya request paralel tidak
--     melewati batas.
-- 12) Helper internal yang masih bisa dieksekusi anon (default PUBLIC
--     execute) dicabut dari anon/public, authenticated tetap:
--     sineverse_step_done/guard_order/lock_applies, smp_lesson_unlocked,
--     course_is_smp_pure, lesson/community/project_is_smp,
--     is_smp_course_teacher, has_parent_consent, smp_account_active,
--     profile_school_id, is_guardian_teacher, can_moderate_smp_school,
--     same_student_jenjang_group, is_user_blocked,
--     prefs_allow_notification, course_id_for_assignment/submission,
--     can_read_lesson, is_smp_student. Policy/RPC anon yang sah
--     (KB, film publik, founder_content) tidak memakai helper ini;
--     view/fungsi SECURITY DEFINER berjalan sebagai pemilik.
-- 13) Indeks komposit jalur panas gradebook/attempt/notifikasi.
-- 14) certificates_admin_all (FOR ALL sejak 001): admin bisa insert/
--     update/delete sertifikat langsung lewat REST, melewati gerbang
--     kelayakan RPC dan pemisahan Founder untuk kelulusan. Frontend
--     tidak pernah menulis tabel ini langsung (terbit/cabut/reactivate
--     semua lewat RPC SECURITY DEFINER; select admin sudah tercakup
--     certificates_select_own_admin_founder_teacher 126).
-- Video ajar / video referensi TIDAK disentuh. Data uji TIDAK
-- dibersihkan. Idempotent: aman dijalankan ulang.

begin;

-- ===========================================================================
-- 1) Tabel internal tanpa RLS: kunci total dari klien.
-- ===========================================================================
alter table public.certificate_serial_counters enable row level security;
alter table public.verification_rate_limits enable row level security;
revoke all on public.certificate_serial_counters from public, anon, authenticated;
revoke all on public.verification_rate_limits from public, anon, authenticated;
-- sinebot_rate_limits sudah RLS tanpa policy (048); samakan grant-nya.
revoke all on public.sinebot_rate_limits from public, anon, authenticated;

-- ===========================================================================
-- 2) Kursus draf: enrollment tidak membuka isi sebelum terbit.
--    is_enrolled_in_course awalnya dari sinebot-tahap-6/056 (live,
--    di luar folder migrations); definisi sama + syarat terbit.
-- ===========================================================================
create or replace function public.is_enrolled_in_course(
  p_user_id uuid,
  p_course_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.enrollments e
    join public.courses c on c.id = e.course_id
    where e.user_id = p_user_id
      and e.course_id = p_course_id
      and c.is_published
  );
$$;
revoke execute on function public.is_enrolled_in_course(uuid, uuid) from public, anon;
grant execute on function public.is_enrolled_in_course(uuid, uuid) to authenticated;

-- Enroll mandiri hanya ke kursus terbit (salinan policy 121 + is_published).
drop policy if exists enrollments_insert_own on public.enrollments;
create policy enrollments_insert_own on public.enrollments
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and not public.is_admin()
    and public.smp_account_active()
    and exists (
      select 1 from public.courses c
      where c.id = enrollments.course_id
        and c.is_published
        and case
          when public.is_mentor() then
            not (coalesce(c.jenjang, array['sma', 'smk']::text[]) @> array['smp']::text[])
            and c.mentor_id is distinct from auth.uid()
            and not exists (
              select 1 from public.course_teachers ct
              where ct.course_id = c.id and ct.user_id = auth.uid()
            )
          else
            case
              when public.current_profile_jenjang() is null
                then coalesce(c.jenjang, array['sma', 'smk']::text[]) && array['sma', 'smk']::text[]
              else coalesce(c.jenjang, array['sma', 'smk']::text[]) @> array[public.current_profile_jenjang()]
            end
        end
    )
  );

-- Cabang enrolled can_read_course(_catalog) wajib kursus terbit
-- (salinan 165, hanya cabang enrolled yang ditambah syarat terbit;
-- admin/founder/pengampu/mentor pemilik tetap melihat drafnya).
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
        select 1
        from public.enrollments e
        join public.courses c on c.id = e.course_id
        where e.course_id = p_course_id and e.user_id = auth.uid()
          and c.is_published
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
        select 1
        from public.enrollments e
        join public.courses c on c.id = e.course_id
        where e.course_id = p_course_id and e.user_id = auth.uid()
          and c.is_published
      )
    );
$$;

-- ===========================================================================
-- 3) Attempt hanya lewat RPC penilaian (insert langsung skor null
--    tidak lagi bisa membuka kunci langkah / menghabiskan attempt).
-- ===========================================================================
drop policy if exists quiz_attempts_insert_own on public.quiz_attempts;
drop policy if exists exam_attempts_insert_own on public.exam_attempts;

-- ===========================================================================
-- 4) Penjelasan kuis hanya sesudah attempt / pratinjau staf-pengampu
--    (pola get_exam_questions 165). Salinan 162 + gerbang explanation.
-- ===========================================================================
create or replace function public.get_quiz_questions(p_quiz_id uuid)
returns table(id uuid, quiz_id uuid, kind text, question text, options jsonb, explanation text, order_index integer, created_at timestamp with time zone)
language sql
stable security definer
set search_path to 'public'
as $$
  select q.id, q.quiz_id, q.kind, q.question, q.options,
         case
           when public.is_admin() or public.is_founder()
             or public.is_course_teacher(m.course_id)
             or exists (
               select 1 from public.quiz_attempts a
               where a.quiz_id = p_quiz_id and a.user_id = auth.uid()
             )
           then q.explanation
           else null
         end,
         q.order_index, q.created_at
  from public.quiz_questions q
  join public.quizzes z on z.id = q.quiz_id
  join public.lessons l on l.id = z.lesson_id
  join public.modules m on m.id = l.module_id
  where q.quiz_id = p_quiz_id
    and (
      public.is_admin()
      or public.is_founder()
      or public.is_course_teacher(m.course_id)
      or (
        not coalesce(z.is_archived, false)
        and public.is_enrolled_in_course(auth.uid(), m.course_id)
      )
    )
  order by q.order_index, q.created_at;
$$;

-- ===========================================================================
-- 5) Attempt ujian tanpa kursus hanya dibaca admin/founder.
-- ===========================================================================
drop policy if exists exam_attempts_select_teacher on public.exam_attempts;
create policy exam_attempts_select_teacher on public.exam_attempts
  for select to authenticated
  using (
    public.is_admin()
    or public.is_founder()
    or exists (
      select 1 from public.competency_exams e
      where e.id = exam_attempts.exam_id
        and e.course_id is not null
        and public.is_course_teacher(e.course_id)
    )
  );

-- ===========================================================================
-- 6) Kuesioner wajib enrollment kursus terbit.
-- ===========================================================================
drop policy if exists questionnaire_responses_insert_own on public.questionnaire_responses;
create policy questionnaire_responses_insert_own on public.questionnaire_responses
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and not public.is_admin()
    and public.is_enrolled_in_course(auth.uid(), (
      select m.course_id
      from public.questionnaires q
      join public.lessons l on l.id = q.lesson_id
      join public.modules m on m.id = l.module_id
      where q.id = questionnaire_responses.questionnaire_id
    ))
  );

-- ===========================================================================
-- 7) Jejak audit sertifikat tidak bisa dipalsukan klien.
-- ===========================================================================
revoke all on function public.log_certificate_audit(uuid, text, text, text, text)
  from public, anon, authenticated;

-- ===========================================================================
-- 8) log_audit: aksi khusus staf wajib staf. Salinan 128 + gerbang
--    peran. Daftar siswa = aksi yang benar-benar dipanggil alur
--    siswa/mentor-pemilik di src/ (komunitas, film sendiri, proyek
--    sendiri, klaim kursus mentor). Mentor termasuk staf di sini
--    karena alur mentor sah mencatat film.approved/course_claim.*
--    dan seterusnya; siswa yang diblokir dari aksi staf.
-- ===========================================================================
create or replace function public.log_audit(
  p_action text,
  p_target_type text default null,
  p_target_id uuid default null,
  p_detail jsonb default null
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
  if p_action is null or p_action not in (
    'announcement.created', 'announcement.published', 'announcement.updated',
    'announcement.deleted', 'announcement.unpublished_by_admin',
    'certificate.issued',
    'community.avatar_updated', 'community.deleted', 'community.joined',
    'community.left', 'community.mentor_joined', 'community.seeking_mentor',
    'community_proposal.approved',
    'course.mentor_assigned', 'course.published', 'course.unpublished',
    'course.created_draft',
    'course_claim.created', 'course_claim.approved', 'course_claim.rejected',
    'film.approved', 'film.rejected', 'film.resubmitted',
    'final_project.created', 'final_project.deleted',
    'final_project.published', 'final_project.status',
    'project.deleted', 'project.left', 'project.updated',
    'rps.updated', 'rps.proposal_created', 'rps.proposal_approved',
    'rps.proposal_rejected',
    'school.verified', 'school.unverified',
    'school_submission.approved', 'school_submission.rejected',
    'school_interest.pilot_approved',
    'mentor_application.approved', 'mentor_application.rejected',
    'mentor_application.revision_required',
    'user.deleted', 'user.jenjang_changed', 'user.jenjang_diampu_changed',
    'user.role_changed',
    'competition.winner_set', 'competition.winner_removed',
    'competition.winners_set',
    'parent_data_request.deletion_approved', 'parent_data_request.deletion_rejected',
    'sinebot_setting.proposal_created', 'sinebot_setting.proposal_approved',
    'sinebot_setting.proposal_rejected',
    'content_blocked',
    'sinebot_settings_changed', 'sinebot_kb_status_changed',
    'sinebot_ticket_assigned', 'sinebot_ticket_priority_changed',
    'sinebot_ticket_status_changed', 'sinebot_ticket_viewed',
    'sinebot_conversation_viewed', 'admin_view_private_room'
  ) and p_action not like 'discussion_report.%'
    and p_action not like 'moderation_report.%' then
    raise exception 'aksi audit tidak dikenal: %', p_action;
  end if;
  -- 169: di luar aksi milik sendiri, hanya staf yang mencatat audit.
  if p_action not in (
       'community.joined', 'community.left', 'community.seeking_mentor',
       'community.avatar_updated', 'community.deleted', 'film.resubmitted',
       'final_project.created', 'final_project.status',
       'final_project.published', 'final_project.deleted',
       'project.left', 'project.updated', 'project.deleted',
       'course_claim.created', 'course.created_draft'
     )
     and not (public.is_admin() or public.is_founder() or public.is_mentor()) then
    raise exception 'aksi audit ini hanya bisa dicatat mentor, admin, atau founder';
  end if;
  insert into public.audit_log (actor_id, action, target_type, target_id, detail)
  values (auth.uid(), p_action, p_target_type, p_target_id, p_detail)
  returning id into v_id;
  return v_id;
end;
$$;

-- ===========================================================================
-- 9) Notifikasi: jejak pengirim + batas spam non-staf.
-- ===========================================================================
alter table public.notifications
  add column if not exists sender_id uuid references public.profiles (id) on delete set null;
create index if not exists notifications_sender_created_idx
  on public.notifications (sender_id, created_at desc)
  where sender_id is not null;

-- Salinan 165 + sender_id + batas non-staf.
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
  v_staff boolean;
  v_recent int;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'penerima notifikasi tidak ditemukan';
  end if;
  if public.is_smp_student(p_user_id)
     and p_user_id <> auth.uid()
     and not (public.is_admin() or public.is_founder() or public.is_mentor()) then
    raise exception 'notifikasi ke siswa Sineas Cilik hanya bisa dikirim mentor, admin, founder, atau diri sendiri.';
  end if;
  v_staff := public.is_admin() or public.is_founder() or public.is_mentor();
  if not v_staff and p_user_id <> auth.uid() then
    if length(coalesce(p_title, '')) > 200 or length(coalesce(p_body, '')) > 1000 then
      raise exception 'notifikasi terlalu panjang';
    end if;
    select count(*) into v_recent
    from public.notifications
    where sender_id = auth.uid()
      and user_id <> auth.uid()
      and created_at > now() - interval '1 hour';
    if v_recent >= 30 then
      raise exception 'terlalu banyak notifikasi terkirim dalam satu jam; coba lagi nanti';
    end if;
  end if;
  insert into public.notifications (user_id, kind, title, body, data, sender_id)
  values (p_user_id, p_kind, p_title, p_body, p_data, auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.create_notification(uuid, text, text, text, jsonb)
  from public, anon;
grant execute on function public.create_notification(uuid, text, text, text, jsonb)
  to authenticated;

-- ===========================================================================
-- 10) Jenjang kursus terbit hanya diubah admin/founder.
--     Salinan guard_course_publish 128 + gerbang jenjang.
-- ===========================================================================
create or replace function public.guard_course_publish()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jenjang_baru boolean;
begin
  if auth.uid() is null then
    return new;
  end if;
  v_jenjang_baru := exists (
    select 1 from unnest(coalesce(new.jenjang, array['sma','smk']::text[])) as j
    where j not in ('smp', 'sma', 'smk')
  );
  if tg_op = 'INSERT' then
    if not public.is_admin() and not public.is_founder() then
      new.is_published := false; -- draf mentor tidak pernah langsung tayang
    elsif new.is_published and v_jenjang_baru and not public.is_founder() then
      raise exception 'Kursus jalur/jenjang baru hanya diterbitkan Founder.';
    end if;
    return new;
  end if;
  -- 169: jenjang kursus yang sudah terbit bukan wewenang mentor pemilik.
  if old.is_published
     and coalesce(old.jenjang, array['sma','smk']::text[])
         is distinct from coalesce(new.jenjang, array['sma','smk']::text[])
     and not public.is_admin() and not public.is_founder() then
    raise exception 'Jenjang kursus terbit hanya bisa diubah admin (turunkan dulu kursusnya bila perlu).';
  end if;
  if old.is_published is distinct from new.is_published then
    if not public.is_admin() and not public.is_founder() then
      raise exception 'Menerbitkan/menurunkan kursus hanya admin (mentor menyusun draf).';
    end if;
    if new.is_published and v_jenjang_baru and not public.is_founder() then
      raise exception 'Kursus jalur/jenjang baru hanya diterbitkan Founder.';
    end if;
    insert into public.audit_log (actor_id, action, target_type, target_id, detail)
    values (auth.uid(),
            case when new.is_published then 'course.published' else 'course.unpublished' end,
            'courses', new.id, jsonb_build_object('title', new.title));
  end if;
  return new;
end;
$$;

-- ===========================================================================
-- 11) Kuis: founder tidak mengerjakan + kunci batas attempt.
--     Salinan submit_quiz_attempt 162 + blok founder + advisory lock.
-- ===========================================================================
create or replace function public.submit_quiz_attempt(
  p_quiz_id uuid, p_answers jsonb, p_duration_seconds integer default null::integer
)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_max int;
  v_count int;
  v_total int;
  v_correct int;
  v_score int;
  v_course_id uuid;
  v_archived boolean;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;
  if public.is_admin() or public.is_founder() then
    raise exception 'admin/founder tidak dapat mengerjakan kuis sebagai peserta';
  end if;
  if p_duration_seconds is not null and p_duration_seconds < 0 then
    raise exception 'durasi tidak valid';
  end if;

  select q.max_attempts, q.is_archived, m.course_id
    into v_max, v_archived, v_course_id
  from public.quizzes q
  join public.lessons l on l.id = q.lesson_id
  join public.modules m on m.id = l.module_id
  where q.id = p_quiz_id;
  if not found then
    raise exception 'kuis tidak ditemukan';
  end if;
  if coalesce(v_archived, false) then
    raise exception 'kuis ini sudah diarsipkan dan tidak bisa dikerjakan';
  end if;
  if not public.is_enrolled_in_course(auth.uid(), v_course_id) then
    raise exception 'kamu belum terdaftar di kursus ini. Daftar dulu di halaman kursus, lalu kerjakan kuisnya.';
  end if;

  -- 169: hitung + insert attempt tidak boleh balapan melewati batas.
  perform pg_advisory_xact_lock(
    hashtextextended('quiz-attempt:' || auth.uid()::text || ':' || p_quiz_id::text, 169));
  if v_max is not null then
    select count(*) into v_count
    from public.quiz_attempts where quiz_id = p_quiz_id and user_id = auth.uid();
    if v_count >= v_max then
      raise exception 'batas percobaan kuis sudah tercapai';
    end if;
  end if;
  select count(*) into v_total from public.quiz_questions where quiz_id = p_quiz_id;
  if v_total = 0 then
    insert into public.quiz_attempts (quiz_id, user_id, score, answers, duration_seconds)
    values (p_quiz_id, auth.uid(), null, p_answers, p_duration_seconds);
    return null;
  end if;
  select count(*) into v_correct
  from public.quiz_questions q
  where q.quiz_id = p_quiz_id
    and (
      (q.kind in ('mc', 'true_false') and q.correct_answer = (p_answers ->> q.id::text))
      or (q.kind = 'short' and lower(btrim(q.correct_answer)) = lower(btrim(p_answers ->> q.id::text)))
    );
  v_score := round(v_correct::numeric * 100 / v_total);
  insert into public.quiz_attempts (quiz_id, user_id, score, answers, duration_seconds)
  values (p_quiz_id, auth.uid(), v_score, p_answers, p_duration_seconds);
  return v_score;
end;
$$;

-- Ujian: kunci batas attempt yang sama. Salinan 126 + advisory lock.
create or replace function public.submit_exam_attempt(p_exam_id uuid, p_answers jsonb)
returns table(score integer, passed boolean, certificate_serial text, already_issued boolean)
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

  perform pg_advisory_xact_lock(
    hashtextextended('exam-attempt:' || v_uid::text || ':' || p_exam_id::text, 169));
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

-- ===========================================================================
-- 12) Helper internal: cabut execute anon/public, authenticated tetap.
-- ===========================================================================
do $$
declare
  v_sig text;
begin
  foreach v_sig in array array[
    'public.sineverse_step_done(uuid, uuid, text)',
    'public.sineverse_guard_order(uuid, uuid, text)',
    'public.sineverse_lock_applies(uuid, uuid)',
    'public.smp_lesson_unlocked(uuid, uuid)',
    'public.course_is_smp_pure(uuid)',
    'public.lesson_is_smp(uuid)',
    'public.community_is_smp(uuid)',
    'public.project_is_smp(uuid)',
    'public.is_smp_course_teacher(uuid)',
    'public.has_parent_consent(uuid, text, uuid)',
    'public.smp_account_active(uuid)',
    'public.profile_school_id(uuid)',
    'public.is_guardian_teacher(uuid, uuid)',
    'public.can_moderate_smp_school(uuid)',
    'public.same_student_jenjang_group(uuid, uuid)',
    'public.is_user_blocked(uuid)',
    'public.prefs_allow_notification(uuid, text)',
    'public.course_id_for_assignment(uuid)',
    'public.course_id_for_submission(uuid)',
    'public.can_read_lesson(uuid)',
    'public.is_smp_student(uuid)'
  ]
  loop
    execute format('revoke all on function %s from public, anon', v_sig);
    execute format('grant execute on function %s to authenticated', v_sig);
  end loop;
end $$;

-- ===========================================================================
-- 13) Indeks komposit jalur panas (gradebook, attempt, lonceng).
-- ===========================================================================
create index if not exists submissions_assignment_user_submitted_idx
  on public.submissions (assignment_id, user_id, submitted_at desc);
create index if not exists quiz_attempts_quiz_user_idx
  on public.quiz_attempts (quiz_id, user_id);
create index if not exists exam_attempts_exam_user_idx
  on public.exam_attempts (exam_id, user_id);
create index if not exists discussions_lesson_user_idx
  on public.discussions (lesson_id, user_id);
create index if not exists notifications_user_unread_created_idx
  on public.notifications (user_id, is_read, created_at desc);
create index if not exists questionnaire_responses_user_questionnaire_idx
  on public.questionnaire_responses (user_id, questionnaire_id);

-- ===========================================================================
-- 14) Sertifikat hanya lewat RPC, bukan tulis tabel langsung.
-- ===========================================================================
drop policy if exists certificates_admin_all on public.certificates;

-- ===========================================================================
-- Verifikasi dalam transaksi: gagal = seluruh migrasi batal.
-- ===========================================================================
do $$
begin
  if exists (
    select 1 from pg_class
    where relnamespace = 'public'::regnamespace
      and relname in ('certificate_serial_counters', 'verification_rate_limits')
      and not relrowsecurity
  ) then
    raise exception '169: RLS tabel internal belum menyala';
  end if;
  if has_table_privilege('anon', 'public.certificate_serial_counters', 'select')
     or has_table_privilege('authenticated', 'public.certificate_serial_counters', 'update')
     or has_table_privilege('anon', 'public.verification_rate_limits', 'delete') then
    raise exception '169: grant tabel internal masih terbuka untuk klien';
  end if;
  if exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and policyname in ('quiz_attempts_insert_own', 'exam_attempts_insert_own',
                         'certificates_admin_all')
  ) then
    raise exception '169: policy insert attempt langsung masih ada';
  end if;
  if has_function_privilege('anon', 'public.log_certificate_audit(uuid, text, text, text, text)', 'execute')
     or has_function_privilege('authenticated', 'public.log_certificate_audit(uuid, text, text, text, text)', 'execute') then
    raise exception '169: log_certificate_audit masih bisa dipanggil klien';
  end if;
  if has_function_privilege('anon', 'public.sineverse_step_done(uuid, uuid, text)', 'execute') then
    raise exception '169: helper internal masih bisa dieksekusi anon';
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'notifications'
      and column_name = 'sender_id'
  ) then
    raise exception '169: notifications.sender_id belum ada';
  end if;
end $$;

commit;
