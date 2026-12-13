-- 107: tutup kebocoran lintas jenjang yang terbukti simulasi 13 Des 2026
-- (SET ROLE authenticated + JWT dev, dan SET ROLE anon):
-- 1. Siswa SMP membaca 24 assignments / 46 lesson_resources / 22 quizzes
--    (termasuk 12/34/22 milik kursus SMA/SMK); siswa SMK membaca materi
--    SMP juga. Penyebab: policy SELECT `true` pada tabel turunan lesson,
--    padahal courses/modules/lessons sudah terkunci jenjang (095).
-- 2. Anon membaca 7/7 public_profiles (termasuk siswa SMP) karena view
--    memuat klausa `auth.uid() is null or ...` (sisa sebelum 101).
-- 3. Anon membaca 20/20 ai_knowledge_base termasuk artikel audience
--    {admin}; policy hanya memeriksa status='published', audience_roles
--    hanya difilter di client (HelpCenterPage).
-- 4. Jam konsultasi (office_hours) terbaca + bisa dibooking siswa SMP
--    (kontak 1-1 mentor), padahal UI SMP menutupnya.
-- Kompetisi berjenjang juga digerbang sesuai kolom jenjang-nya.
-- Idempotent: drop policy if exists + create; view create or replace.

-- Helper: bolehkah pemanggil membaca materi satu lesson / satu kursus?
-- Cermin persis policy lessons/courses (095): admin/mentor semua; siswa
-- terdaftar di kursus itu, atau jenjang kursus memuat jenjang siswa dan
-- akun SMP aktif (persetujuan orang tua). Jenjang kosong = SMA/SMK lama.
create or replace function public.can_read_course(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() or public.is_mentor() or exists (
    select 1 from public.courses c
    where c.id = p_course_id
      and (
        exists (
          select 1 from public.enrollments e
          where e.course_id = c.id and e.user_id = auth.uid()
        )
        or (
          public.smp_account_active()
          and case
            when public.current_profile_jenjang() is null
              then c.jenjang && array['sma', 'smk']
            else c.jenjang @> array[public.current_profile_jenjang()]
          end
        )
      )
  );
$$;

create or replace function public.can_read_lesson(p_lesson_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.lessons l
    join public.modules m on m.id = l.module_id
    where l.id = p_lesson_id
      and public.can_read_course(m.course_id)
  );
$$;

-- Tabel turunan lesson: ganti SELECT true -> gerbang lesson.
drop policy if exists "assignments_select_authenticated" on public.assignments;
create policy "assignments_select_authenticated"
  on public.assignments for select to authenticated
  using (public.can_read_lesson(lesson_id));

drop policy if exists "lesson_resources_select_authenticated" on public.lesson_resources;
create policy "lesson_resources_select_authenticated"
  on public.lesson_resources for select to authenticated
  using (public.can_read_lesson(lesson_id));

drop policy if exists "quizzes_select_authenticated" on public.quizzes;
create policy "quizzes_select_authenticated"
  on public.quizzes for select to authenticated
  using (public.can_read_lesson(lesson_id));

drop policy if exists "questionnaires_select_authenticated" on public.questionnaires;
create policy "questionnaires_select_authenticated"
  on public.questionnaires for select to authenticated
  using (public.can_read_lesson(lesson_id));

drop policy if exists "questionnaire_questions_select_authenticated" on public.questionnaire_questions;
create policy "questionnaire_questions_select_authenticated"
  on public.questionnaire_questions for select to authenticated
  using (exists (
    select 1 from public.questionnaires q
    where q.id = questionnaire_questions.questionnaire_id
      and public.can_read_lesson(q.lesson_id)
  ));

drop policy if exists "competency_exams_select_authenticated" on public.competency_exams;
create policy "competency_exams_select_authenticated"
  on public.competency_exams for select to authenticated
  using (public.can_read_course(course_id));

-- Diskusi lesson: yang disetujui hanya untuk yang boleh membaca lesson-nya
-- (sebelumnya semua authenticated; data saat ini 0 baris, celah struktural).
drop policy if exists "discussions_select_authenticated" on public.discussions;
create policy "discussions_select_authenticated"
  on public.discussions for select to authenticated
  using (
    user_id = auth.uid()
    or public.can_moderate_smp()
    or (moderation_status = 'disetujui' and public.can_read_lesson(lesson_id))
  );

drop policy if exists "discussion_attachments_select_authenticated" on public.discussion_attachments;
create policy "discussion_attachments_select_authenticated"
  on public.discussion_attachments for select to authenticated
  using (exists (
    select 1 from public.discussions d
    where d.id = discussion_attachments.discussion_id
  ));

drop policy if exists "discussion_reactions_select_authenticated" on public.discussion_reactions;
create policy "discussion_reactions_select_authenticated"
  on public.discussion_reactions for select to authenticated
  using (exists (
    select 1 from public.discussions d
    where d.id = discussion_reactions.discussion_id
  ));

-- Jam konsultasi: bukan untuk siswa SMP (tanpa kontak 1-1; UI SMP tertutup).
drop policy if exists "office_hours_select_authenticated" on public.office_hours;
create policy "office_hours_select_authenticated"
  on public.office_hours for select to authenticated
  using (not public.is_smp_student());

drop policy if exists "office_hour_bookings_insert_own" on public.office_hour_bookings;
create policy "office_hour_bookings_insert_own"
  on public.office_hour_bookings for insert to authenticated
  with check (user_id = auth.uid() and not public.is_smp_student());

-- Kompetisi: bila jenjang diisi, siswa hanya melihat jenjangnya;
-- jenjang kosong = terbuka semua jenjang (data lama), mentor/admin semua.
drop policy if exists "competitions_select_authenticated" on public.competitions;
create policy "competitions_select_authenticated"
  on public.competitions for select to authenticated
  using (
    public.is_admin() or public.is_mentor()
    or jenjang is null or cardinality(jenjang) = 0
    or case
      when public.current_profile_jenjang() is null
        then jenjang && array['sma', 'smk']
      else jenjang @> array[public.current_profile_jenjang()]
    end
  );

-- public_profiles: anon hanya mentor/admin (direktori mentor + nama
-- pemilik karya publik dewasa); siswa tidak pernah tampil ke anon.
-- Logika authenticated sama seperti 101.
create or replace view public.public_profiles
with (security_invoker = false) as
select
  id, name, role, photo_url, city, province, regency, school, school_id,
  bio, skills, interests, availability, is_open_to_crew, kelas, username,
  created_at, jenjang
from public.profiles
where
  role in ('mentor', 'admin')
  or id = auth.uid()
  or public.can_moderate_smp()
  or (
    role = 'siswa'
    and exists (
      select 1 from public.profiles caller
      where caller.id = auth.uid() and caller.role = 'siswa'
    )
    and public.same_student_jenjang_group(auth.uid(), id)
  );

-- KB/FAQ SINEBOT: audience_roles ditegakkan RLS, bukan hanya client.
-- Anon = 'guest'; login = role profilnya; admin membaca semua (panel KB).
create or replace function public.current_audience_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select role from public.profiles where id = auth.uid()),
    'guest'
  );
$$;

drop policy if exists "ai_knowledge_base_select_published" on public.ai_knowledge_base;
create policy "ai_knowledge_base_select_published"
  on public.ai_knowledge_base for select to anon, authenticated
  using (
    status = 'published'
    and (
      public.is_admin()
      or audience_roles @> array[public.current_audience_role()]
    )
  );

drop policy if exists "ai_faq_select_published" on public.ai_faq;
create policy "ai_faq_select_published"
  on public.ai_faq for select to anon, authenticated
  using (
    status = 'published'
    and (
      public.is_admin()
      or audience_roles @> array[public.current_audience_role()]
    )
  );
