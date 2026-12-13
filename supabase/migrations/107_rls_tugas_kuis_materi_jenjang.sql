-- 107: Batasi baca assignments/quizzes/lesson_resources/questionnaires
-- mengikuti visibilitas kursus jenjang (lanjutan 095 modules/lessons).
--
-- Temuan audit per peran 13 Des 2026 (simulasi RLS SET ROLE authenticated
-- + JWT claims): kebijakan SELECT kelima tabel ini bernilai true, sehingga
-- siswa SMP membaca 24/24 assignments (12 milik kursus SMA/SMK),
-- 22/22 quizzes (semua SMA/SMK), 46/46 lesson_resources (34 SMA/SMK),
-- dan 11/11 questionnaires + 110/110 questionnaire_questions (semua
-- SMA/SMK) lewat API walau UI tidak menampilkannya. Siswa SMA/SMK juga
-- membaca 12 assignments + 12 lesson_resources milik kursus SMP.
-- quiz_questions sudah aman (hanya guru kursus/admin, siswa 0 baris).
--
-- Kebijakan baru mencerminkan 095: admin, mentor, peserta terdaftar,
-- atau siswa aktif yang jenjangnya cocok dengan kursus pemilik lesson.
-- Frontend selalu mengambil baris ini per lesson_id kursus yang terlihat
-- (fetchAssignmentsForLessons/fetchQuizzesForLessons/reminders), jadi
-- tidak ada alur UI yang berubah.

drop policy if exists assignments_select_authenticated on public.assignments;
create policy assignments_select_authenticated on public.assignments
  for select to authenticated
  using (
    is_admin()
    or is_mentor()
    or exists (
      select 1
      from public.lessons l
      join public.modules m on m.id = l.module_id
      join public.courses c on c.id = m.course_id
      where l.id = assignments.lesson_id
        and (
          exists (
            select 1 from public.enrollments e
            where e.course_id = c.id and e.user_id = auth.uid()
          )
          or (
            smp_account_active()
            and case
              when current_profile_jenjang() is null
                then c.jenjang && array['sma'::text, 'smk'::text]
              else c.jenjang @> array[current_profile_jenjang()]
            end
          )
        )
    )
  );

drop policy if exists quizzes_select_authenticated on public.quizzes;
create policy quizzes_select_authenticated on public.quizzes
  for select to authenticated
  using (
    is_admin()
    or is_mentor()
    or exists (
      select 1
      from public.lessons l
      join public.modules m on m.id = l.module_id
      join public.courses c on c.id = m.course_id
      where l.id = quizzes.lesson_id
        and (
          exists (
            select 1 from public.enrollments e
            where e.course_id = c.id and e.user_id = auth.uid()
          )
          or (
            smp_account_active()
            and case
              when current_profile_jenjang() is null
                then c.jenjang && array['sma'::text, 'smk'::text]
              else c.jenjang @> array[current_profile_jenjang()]
            end
          )
        )
    )
  );

drop policy if exists lesson_resources_select_authenticated on public.lesson_resources;
create policy lesson_resources_select_authenticated on public.lesson_resources
  for select to authenticated
  using (
    is_admin()
    or is_mentor()
    or exists (
      select 1
      from public.lessons l
      join public.modules m on m.id = l.module_id
      join public.courses c on c.id = m.course_id
      where l.id = lesson_resources.lesson_id
        and (
          exists (
            select 1 from public.enrollments e
            where e.course_id = c.id and e.user_id = auth.uid()
          )
          or (
            smp_account_active()
            and case
              when current_profile_jenjang() is null
                then c.jenjang && array['sma'::text, 'smk'::text]
              else c.jenjang @> array[current_profile_jenjang()]
            end
          )
        )
    )
  );

drop policy if exists questionnaires_select_authenticated on public.questionnaires;
create policy questionnaires_select_authenticated on public.questionnaires
  for select to authenticated
  using (
    is_admin()
    or is_mentor()
    or exists (
      select 1
      from public.lessons l
      join public.modules m on m.id = l.module_id
      join public.courses c on c.id = m.course_id
      where l.id = questionnaires.lesson_id
        and (
          exists (
            select 1 from public.enrollments e
            where e.course_id = c.id and e.user_id = auth.uid()
          )
          or (
            smp_account_active()
            and case
              when current_profile_jenjang() is null
                then c.jenjang && array['sma'::text, 'smk'::text]
              else c.jenjang @> array[current_profile_jenjang()]
            end
          )
        )
    )
  );

drop policy if exists questionnaire_questions_select_authenticated on public.questionnaire_questions;
create policy questionnaire_questions_select_authenticated on public.questionnaire_questions
  for select to authenticated
  using (
    is_admin()
    or is_mentor()
    or exists (
      select 1
      from public.questionnaires q
      join public.lessons l on l.id = q.lesson_id
      join public.modules m on m.id = l.module_id
      join public.courses c on c.id = m.course_id
      where q.id = questionnaire_questions.questionnaire_id
        and (
          exists (
            select 1 from public.enrollments e
            where e.course_id = c.id and e.user_id = auth.uid()
          )
          or (
            smp_account_active()
            and case
              when current_profile_jenjang() is null
                then c.jenjang && array['sma'::text, 'smk'::text]
              else c.jenjang @> array[current_profile_jenjang()]
            end
          )
        )
    )
  );
