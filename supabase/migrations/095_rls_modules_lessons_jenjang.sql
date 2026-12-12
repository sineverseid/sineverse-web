-- 095: Batasi baca modules/lessons mengikuti visibilitas kursus jenjang.
-- Sebelumnya modules_select_authenticated dan lessons_select_authenticated
-- bernilai true, sehingga siswa SMP dapat membaca baris pelajaran
-- SMA/SMK lewat API walau UI tidak menampilkannya. Kebijakan baru
-- mencerminkan courses_select_authenticated (migrasi 090/091):
-- admin, mentor, peserta terdaftar, atau siswa aktif yang jenjangnya
-- cocok dengan kursus.

drop policy if exists modules_select_authenticated on public.modules;
create policy modules_select_authenticated on public.modules
  for select to authenticated
  using (
    is_admin()
    or is_mentor()
    or exists (
      select 1 from public.courses c
      where c.id = modules.course_id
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

drop policy if exists lessons_select_authenticated on public.lessons;
create policy lessons_select_authenticated on public.lessons
  for select to authenticated
  using (
    is_admin()
    or is_mentor()
    or exists (
      select 1
      from public.modules m
      join public.courses c on c.id = m.course_id
      where m.id = lessons.module_id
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
