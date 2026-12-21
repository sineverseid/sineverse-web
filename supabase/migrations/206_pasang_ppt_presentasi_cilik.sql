-- 206: Pasang PPT materi Sineas Cilik (Arif 21 Des 2026 23:28 WIB,
-- "Sekarang pasang"). 12 PPT gaya Komik Pop Stiker identitas
-- SINEVERSE, tanpa maskot, logo + copyright Tim Academic &
-- Curriculum, menggantikan File Presentasi lama di tiap pertemuan.
--
-- File di bucket privat lesson-resources/
-- cilik-presentasi-komik-pop/pertemuan-XX/ (diunggah terpisah):
-- - presentasi.pdf  = preview inline langkah Kenali (pdf.js),
--   baris 'Presentasi SINEVERSE — Pertemuan N' yang sudah ada
--   diarahkan ke file baru, ceklis 'presentasi' tidak berubah.
-- - presentasi.pptx = file yang diunduh siswa lewat tombol
--   Download Presentasi (PPT), baris 'Presentasi PPT SINEVERSE'
--   kind 'file'. Kebijakan storage migrasi 170 mengizinkan peserta
--   course membaca objek yang terdaftar di lesson_resources.

begin;

-- 1. Baris presentasi (preview PDF) diarahkan ke PPT baru -----------
update public.lesson_resources r
   set file_path = 'cilik-presentasi-komik-pop/pertemuan-'
                   || lpad(x.num::text, 2, '0') || '/presentasi.pdf',
       url = null,
       body = 'Presentasi materi pertemuan ini. Preview langsung, tombol unduh mengambil file PPT.'
  from (values
    (1,'31000000-0000-4000-8000-000000000b01'::uuid),(2,'31000000-0000-4000-8000-000000000b02'::uuid),
    (3,'31000000-0000-4000-8000-000000000b03'::uuid),(4,'31000000-0000-4000-8000-000000000b04'::uuid),
    (5,'31000000-0000-4000-8000-000000000b05'::uuid),(6,'31000000-0000-4000-8000-000000000b06'::uuid),
    (7,'31000000-0000-4000-8000-000000000b07'::uuid),(8,'31000000-0000-4000-8000-000000000b08'::uuid),
    (9,'31000000-0000-4000-8000-000000000b09'::uuid),(10,'31000000-0000-4000-8000-000000000b10'::uuid),
    (11,'31000000-0000-4000-8000-000000000b11'::uuid),(12,'31000000-0000-4000-8000-000000000b12'::uuid)
  ) as x(num, lesson_id)
 where r.lesson_id = x.lesson_id
   and r.title like 'Presentasi SINEVERSE%';

-- 2. Baris file PPT untuk unduhan siswa -------------------------------
delete from public.lesson_resources
 where title like 'Presentasi PPT SINEVERSE%'
   and lesson_id in (
     '31000000-0000-4000-8000-000000000b01','31000000-0000-4000-8000-000000000b02',
     '31000000-0000-4000-8000-000000000b03','31000000-0000-4000-8000-000000000b04',
     '31000000-0000-4000-8000-000000000b05','31000000-0000-4000-8000-000000000b06',
     '31000000-0000-4000-8000-000000000b07','31000000-0000-4000-8000-000000000b08',
     '31000000-0000-4000-8000-000000000b09','31000000-0000-4000-8000-000000000b10',
     '31000000-0000-4000-8000-000000000b11','31000000-0000-4000-8000-000000000b12'
   );

insert into public.lesson_resources (lesson_id, kind, title, url, body, file_path)
select l.id, 'file',
       'Presentasi PPT SINEVERSE — Pertemuan ' || x.num || ' ' || x.judul,
       null,
       'File PPT presentasi pertemuan ini, diunduh siswa dari langkah Kenali.',
       'cilik-presentasi-komik-pop/pertemuan-' || lpad(x.num::text, 2, '0') || '/presentasi.pptx'
  from (values
    (1,'31000000-0000-4000-8000-000000000b01'::uuid,'Kenali Shot Size'),
    (2,'31000000-0000-4000-8000-000000000b02'::uuid,'Berkarya dengan Aman'),
    (3,'31000000-0000-4000-8000-000000000b03'::uuid,'Ide dari Sekitar Kita'),
    (4,'31000000-0000-4000-8000-000000000b04'::uuid,'Tokoh, Masalah, Akhir'),
    (5,'31000000-0000-4000-8000-000000000b05'::uuid,'Framing dengan Kamera HP'),
    (6,'31000000-0000-4000-8000-000000000b06'::uuid,'Shot Size'),
    (7,'31000000-0000-4000-8000-000000000b07'::uuid,'Suara Jelas, Gerakan Pelan'),
    (8,'31000000-0000-4000-8000-000000000b08'::uuid,'Editing Potong dan Susun'),
    (9,'31000000-0000-4000-8000-000000000b09'::uuid,'Judul dan Musik Aman'),
    (10,'31000000-0000-4000-8000-000000000b10'::uuid,'Rencana Film Soloku'),
    (11,'31000000-0000-4000-8000-000000000b11'::uuid,'Hari Syuting di Rumah'),
    (12,'31000000-0000-4000-8000-000000000b12'::uuid,'Tayang dan Rayakan Karyamu')
  ) as x(num, lesson_id, judul)
  join public.lessons l on l.id = x.lesson_id;

commit;
