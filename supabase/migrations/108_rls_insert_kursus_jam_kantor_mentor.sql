-- 108: Insert/update/delete courses + office_hours hanya mentor/admin.
--
-- Temuan audit per peran 13 Des 2026 (simulasi RLS, transaksi rollback):
-- courses_insert_mentor hanya memeriksa mentor_id = auth.uid() tanpa
-- is_mentor(), sehingga Siswa Uji (SMK) dan Siswa SMP Dev berhasil
-- INSERT kursus baru dengan mentor_id dirinya. Pola sama di
-- office_hours_insert_mentor. Bandingkan events/competitions yang
-- sudah benar: created_by = auth.uid() and (is_mentor() or is_admin()).
-- Update/delete mentor juga hanya mentor_id = auth.uid(), jadi kursus
-- hasil celah di atas tetap bisa diubah/dihapus siswa pemiliknya.
--
-- Perbaikan: tambahkan (is_mentor() or is_admin()) ke keenam kebijakan.
-- Mentor pemilik kursus (mis. Mentor Dev pada kursus SMP) tidak berubah.

drop policy if exists courses_insert_mentor on public.courses;
create policy courses_insert_mentor on public.courses
  for insert to authenticated
  with check (mentor_id = auth.uid() and (is_mentor() or is_admin()));

drop policy if exists courses_update_mentor on public.courses;
create policy courses_update_mentor on public.courses
  for update to authenticated
  using (mentor_id = auth.uid() and (is_mentor() or is_admin()))
  with check (mentor_id = auth.uid() and (is_mentor() or is_admin()));

drop policy if exists courses_delete_mentor on public.courses;
create policy courses_delete_mentor on public.courses
  for delete to authenticated
  using (mentor_id = auth.uid() and (is_mentor() or is_admin()));

drop policy if exists office_hours_insert_mentor on public.office_hours;
create policy office_hours_insert_mentor on public.office_hours
  for insert to authenticated
  with check (mentor_id = auth.uid() and (is_mentor() or is_admin()));

drop policy if exists office_hours_update_mentor on public.office_hours;
create policy office_hours_update_mentor on public.office_hours
  for update to authenticated
  using (mentor_id = auth.uid() and (is_mentor() or is_admin()))
  with check (mentor_id = auth.uid() and (is_mentor() or is_admin()));

drop policy if exists office_hours_delete_mentor on public.office_hours;
create policy office_hours_delete_mentor on public.office_hours
  for delete to authenticated
  using (mentor_id = auth.uid() and (is_mentor() or is_admin()));
