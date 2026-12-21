-- 207: Pasang modul lengkap Sineas Cilik (Arif 22 Des 2026 00:04 WIB,
-- "Oke terapkan"). 12 modul PDF profesional sampul polos, keterangan
-- Disusun oleh Tim Academic & Curriculum SINEVERSE, penjelasan +
-- gambar contoh tiap konsep, materi gabungan lengkap yang sudah dan
-- belum dijelaskan berdasarkan riset sumber + daftar pustaka,
-- menggantikan Modul Bahan Ajar lama di tiap pertemuan.
--
-- File di bucket privat lesson-resources/
-- cilik-modul-lengkap/pertemuan-XX/modul.pdf (diunggah terpisah).
-- Baris 'Modul Bahan Ajar SINEVERSE — Pertemuan N' yang sudah ada
-- diarahkan ke file baru: preview inline langkah Kenali (pdf.js),
-- tombol Download tetap, ceklis 'modul' tidak berubah. Kebijakan
-- storage migrasi 170 mengizinkan peserta course membaca objek yang
-- terdaftar di lesson_resources.

begin;

update public.lesson_resources r
   set file_path = 'cilik-modul-lengkap/pertemuan-'
                   || lpad(x.num::text, 2, '0') || '/modul.pdf',
       url = null,
       body = 'Modul materi lengkap pertemuan ini. Preview langsung, bisa diunduh.'
  from (values
    (1,'31000000-0000-4000-8000-000000000b01'::uuid),(2,'31000000-0000-4000-8000-000000000b02'::uuid),
    (3,'31000000-0000-4000-8000-000000000b03'::uuid),(4,'31000000-0000-4000-8000-000000000b04'::uuid),
    (5,'31000000-0000-4000-8000-000000000b05'::uuid),(6,'31000000-0000-4000-8000-000000000b06'::uuid),
    (7,'31000000-0000-4000-8000-000000000b07'::uuid),(8,'31000000-0000-4000-8000-000000000b08'::uuid),
    (9,'31000000-0000-4000-8000-000000000b09'::uuid),(10,'31000000-0000-4000-8000-000000000b10'::uuid),
    (11,'31000000-0000-4000-8000-000000000b11'::uuid),(12,'31000000-0000-4000-8000-000000000b12'::uuid)
  ) as x(num, lesson_id)
 where r.lesson_id = x.lesson_id
   and r.title like 'Modul Bahan Ajar%';

commit;
