-- Migrasi 202: perbaiki izin unggah lampiran forum diskusi (Arif, 21 Des 2026).
-- Akar bug: kebijakan INSERT/DELETE bucket discussion-attachments (migrasi 086)
-- mensyaratkan cardinality(storage.foldername(name)) >= 4, padahal
-- storage.foldername() TIDAK termasuk nama file. Jalur lampiran
-- discussion/<lesson_id>/<user_id>/<file> hanya punya 3 folder, jadi syarat
-- itu tidak pernah terpenuhi dan SEMUA unggahan lampiran forum (Cilik dan
-- Muda) ditolak RLS. Kelas bug yang sama pernah diperbaiki migrasi 064
-- untuk bucket lain; bucket ini terlewat.
-- Perbaikan: >= 3. Sekalian samakan peserta dengan is_course_participant
-- (siswa terdaftar + mentor utama/pendamping) dan DELETE boleh pemilik,
-- mentor course, admin, founder.
begin;

drop policy if exists "discussion_attachments_insert_participant" on storage.objects;
create policy "discussion_attachments_insert_participant"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'discussion-attachments'
    and cardinality(storage.foldername(name)) >= 3
    and (storage.foldername(name))[1] = 'discussion'
    and (storage.foldername(name))[2] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and (storage.foldername(name))[3] = auth.uid()::text
    and (
      public.is_admin()
      or public.is_founder()
      or exists (
        select 1 from public.lessons l
        join public.modules m on m.id = l.module_id
        where l.id = (storage.foldername(name))[2]::uuid
          and public.is_course_participant(m.course_id)
      )
    )
  );

drop policy if exists "discussion_attachments_delete_owner_teacher" on storage.objects;
create policy "discussion_attachments_delete_owner_teacher"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'discussion-attachments'
    and cardinality(storage.foldername(name)) >= 3
    and (storage.foldername(name))[1] = 'discussion'
    and (storage.foldername(name))[2] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and (
      (storage.foldername(name))[3] = auth.uid()::text
      or public.is_admin()
      or public.is_founder()
      or exists (
        select 1 from public.lessons l
        join public.modules m on m.id = l.module_id
        where l.id = (storage.foldername(name))[2]::uuid
          and public.is_course_teacher(m.course_id)
      )
    )
  );

commit;
