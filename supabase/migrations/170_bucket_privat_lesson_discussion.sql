-- Migrasi 170: bucket lesson-resources + discussion-attachments jadi PRIVAT
-- (keputusan Arif 19 Des 2026). Presentasi 110 + video ajar 11 sebelumnya
-- bisa diunduh tanpa login karena nama file berpola mudah ditebak.
-- Sekarang: hanya pengguna login yang berhak (siswa terdaftar / mentor
-- course / admin / founder) lewat tautan sementara bertanda tangan.
-- Poster (film-posters, event-posters, webinar-posters) tetap publik.
begin;

update storage.buckets set public = false
where id in ('lesson-resources', 'discussion-attachments');

-- lesson-resources: SELECT hanya peserta course pemilik file.
-- Jalur file: presentasi-<course>/..., video-ajar-.../... (terdaftar di
-- lesson_resources.file_path) atau lesson/<lesson_id>/<user_id>/...
drop policy if exists "lesson_resources_select_public" on storage.objects;
drop policy if exists "lesson_resources_select_participant" on storage.objects;
create policy "lesson_resources_select_participant"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'lesson-resources'
    and (
      public.is_admin()
      or public.is_founder()
      or exists (
        select 1 from public.lesson_resources lr
        join public.lessons l on l.id = lr.lesson_id
        join public.modules m on m.id = l.module_id
        where lr.file_path = name
          and public.is_course_participant(m.course_id)
      )
      or (
        (storage.foldername(name))[1] = 'lesson'
        and (storage.foldername(name))[2] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        and exists (
          select 1 from public.lessons l
          join public.modules m on m.id = l.module_id
          where l.id = ((storage.foldername(name))[2])::uuid
            and public.is_course_participant(m.course_id)
        )
      )
    )
  );

-- discussion-attachments: SELECT hanya peserta course pemilik lesson.
-- Jalur: discussion/<lesson_id>/<user_id>/...
drop policy if exists "discussion_attachments_select_public" on storage.objects;
drop policy if exists "discussion_attachments_select_participant" on storage.objects;
create policy "discussion_attachments_select_participant"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'discussion-attachments'
    and (
      public.is_admin()
      or public.is_founder()
      or (
        (storage.foldername(name))[1] = 'discussion'
        and (storage.foldername(name))[2] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        and exists (
          select 1 from public.lessons l
          join public.modules m on m.id = l.module_id
          where l.id = ((storage.foldername(name))[2])::uuid
            and public.is_course_participant(m.course_id)
        )
      )
    )
  );

commit;
