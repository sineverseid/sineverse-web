-- Migrasi 159: hapus 2 presentasi lama Dasar Sinematografi yang digantikan
-- Presentasi SINEVERSE 15 slide (satu judul sampah + preview rusak,
-- satu tautan Drive PowerPoint lama).
delete from public.lesson_resources
where kind='pdf' and title not like 'Presentasi SINEVERSE%'
and lesson_id in (
  select l.id from public.lessons l
  join public.modules m on m.id=l.module_id
  join public.courses c on c.id=m.course_id
  where c.title='Dasar Sinematografi');
