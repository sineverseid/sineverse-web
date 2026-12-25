-- 224: Pasang video bahan ajar Sineas Cilik (Arif 26 Des 2026,
-- "Video sineas cilik upload kesemua pertemuan"). 12 video model
-- shot-benar (1920x1080, suara perempuan Sineas Muda, logo +
-- Academic & Curriculum) menggantikan baris placeholder
-- 'Video pendamping Pertemuan N — sedang disiapkan'.
--
-- File di bucket privat lesson-resources/
-- cilik-video-bahan-ajar/pertemuan-XX/video.mp4 (diunggah terpisah,
-- ukuran terverifikasi sama dengan master lokal). Baris kind 'video'
-- judul 'Video Bahan Ajar ...' + file_path membuat langkah Kenali
-- menampilkan VideoAjarPlayer inline (tanpa unduhan) dan ceklis
-- 'video' setelah ditonton 80% (server migrasi 196 + klien).
-- body = durasi detik (petunjuk durasi pemutar).

begin;

delete from public.lesson_resources
 where kind = 'video'
   and lesson_id in (
     '31000000-0000-4000-8000-000000000b01','31000000-0000-4000-8000-000000000b02',
     '31000000-0000-4000-8000-000000000b03','31000000-0000-4000-8000-000000000b04',
     '31000000-0000-4000-8000-000000000b05','31000000-0000-4000-8000-000000000b06',
     '31000000-0000-4000-8000-000000000b07','31000000-0000-4000-8000-000000000b08',
     '31000000-0000-4000-8000-000000000b09','31000000-0000-4000-8000-000000000b10',
     '31000000-0000-4000-8000-000000000b11','31000000-0000-4000-8000-000000000b12'
   );

insert into public.lesson_resources (lesson_id, kind, title, url, body, file_path)
select l.id, 'video',
       'Video Bahan Ajar SINEVERSE — Pertemuan ' || x.num || ' ' || x.judul,
       null,
       x.durasi::text,
       'cilik-video-bahan-ajar/pertemuan-' || lpad(x.num::text, 2, '0') || '/video.mp4'
  from (values
    (1,'31000000-0000-4000-8000-000000000b01'::uuid,'Kenali Shot Size',238),
    (2,'31000000-0000-4000-8000-000000000b02'::uuid,'Berkarya dengan Aman',240),
    (3,'31000000-0000-4000-8000-000000000b03'::uuid,'Ide dari Sekitar Kita',228),
    (4,'31000000-0000-4000-8000-000000000b04'::uuid,'Tokoh, Masalah, Akhir',229),
    (5,'31000000-0000-4000-8000-000000000b05'::uuid,'Framing dengan Kamera HP',234),
    (6,'31000000-0000-4000-8000-000000000b06'::uuid,'Shot Size',222),
    (7,'31000000-0000-4000-8000-000000000b07'::uuid,'Suara Jelas, Gerakan Pelan',223),
    (8,'31000000-0000-4000-8000-000000000b08'::uuid,'Editing: Potong & Susun',212),
    (9,'31000000-0000-4000-8000-000000000b09'::uuid,'Judul & Musik Aman',170),
    (10,'31000000-0000-4000-8000-000000000b10'::uuid,'Rencana Film Soloku',171),
    (11,'31000000-0000-4000-8000-000000000b11'::uuid,'Hari Syuting di Rumah',165),
    (12,'31000000-0000-4000-8000-000000000b12'::uuid,'Tayang & Rayakan Karyamu',173)
  ) as x(num, lesson_id, judul, durasi)
  join public.lessons l on l.id = x.lesson_id;

commit;
