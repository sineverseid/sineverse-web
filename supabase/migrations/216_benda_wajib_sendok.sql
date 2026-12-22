-- 216: Benda Wajib Sineas Cilik diumumkan — SENDOK (22 Des 2026).
--
-- Keputusan audit disetujui Arif 22 Des 2026: Benda Wajib diumumkan
-- sekarang, bendanya sendok karena ada di semua rumah sehingga siswa
-- tidak perlu membeli apa pun. Tabel smp_benda_wajib (migrasi 163)
-- sebelumnya kosong (= belum diumumkan) padahal tugas Pertemuan
-- 10, 11, dan 12 (Modul 5) menuntut Benda Wajib masuk cerita/film.
--
-- Isi migrasi:
-- 1. Satu baris aktif smp_benda_wajib per kursus Sineas Cilik aktif
--    (jenjang smp murni + terbit): benda SENDOK + catatan bahasa anak.
--    Pengumuman tampil di Beranda/Proyek hanya saat Modul 5 terbuka
--    (keputusan sebelumnya, tidak diubah di sini).
-- 2. Teks tugas Modul 5 (assignments.description + rubric) menyebut
--    sendok secara konkret, bukan lagi "Benda Wajib" generik.
-- 3. Materi Modul 5 (lessons.content Pertemuan 10-12) menyebut sendok
--    secara konkret dengan bahasa anak sederhana.
--
-- Idempotent: insert dijaga not-exists, replace() tidak menemukan
-- lagi string sumbernya pada jalan kedua. Progres/nilai siswa tidak
-- disentuh.

begin;

-- ---------------------------------------------------------------------
-- 1. Umumkan Benda Wajib = SENDOK untuk kursus Sineas Cilik aktif.
--    Beranda menampilkan "Benda Wajib angkatanmu: SENDOK" lalu
--    catatan ini, jadi gabungannya terbaca sebagai satu pengumuman.
-- ---------------------------------------------------------------------
update public.smp_benda_wajib bw
set is_active = false,
    updated_at = now()
from public.courses c
where c.id = bw.course_id
  and bw.is_active
  and bw.benda <> 'SENDOK'
  and coalesce(c.jenjang, '{}'::text[]) @> array['smp']::text[]
  and not (coalesce(c.jenjang, '{}'::text[]) && array['sma', 'smk']::text[]);

update public.smp_benda_wajib bw
set catatan = 'Sendok ada di semua rumah, jadi kamu tidak perlu membeli apa pun. Siapkan satu sendok dari rumah sejak awal Modul 5, lalu masukkan ke ceritamu secara wajar — misalnya sendok dipakai tokohmu saat makan, atau jadi benda penting dalam ceritanya. Bukan sekadar ditempel di akhir ya.',
    updated_at = now()
from public.courses c
where c.id = bw.course_id
  and bw.is_active
  and bw.benda = 'SENDOK'
  and coalesce(c.jenjang, '{}'::text[]) @> array['smp']::text[]
  and not (coalesce(c.jenjang, '{}'::text[]) && array['sma', 'smk']::text[]);

insert into public.smp_benda_wajib (course_id, benda, catatan, announced_by, is_active)
select
  c.id,
  'SENDOK',
  'Sendok ada di semua rumah, jadi kamu tidak perlu membeli apa pun. Siapkan satu sendok dari rumah sejak awal Modul 5, lalu masukkan ke ceritamu secara wajar — misalnya sendok dipakai tokohmu saat makan, atau jadi benda penting dalam ceritanya. Bukan sekadar ditempel di akhir ya.',
  (select p.id from public.profiles p where p.role = 'founder' order by p.created_at limit 1),
  true
from public.courses c
where coalesce(c.jenjang, '{}'::text[]) @> array['smp']::text[]
  and not (coalesce(c.jenjang, '{}'::text[]) && array['sma', 'smk']::text[])
  and coalesce(c.is_published, false)
  and not exists (
    select 1 from public.smp_benda_wajib bw
    where bw.course_id = c.id and bw.is_active
  );

-- ---------------------------------------------------------------------
-- 2. Tugas Pertemuan 10, 11, 12: sebut sendok secara konkret.
-- ---------------------------------------------------------------------
update public.assignments a
set description = replace(replace(replace(replace(
      coalesce(a.description, ''),
      'Benda Wajib angkatan dan cara memasukkannya ke cerita',
      'Benda Wajib angkatan, yaitu sendok dari rumah (tidak perlu membeli), dan cara memasukkannya ke cerita secara wajar'),
      'bagaimana Benda Wajib muncul di film',
      'bagaimana sendok (Benda Wajib) muncul secara wajar di film'),
      'Benda Wajib dan cara memasukkannya,',
      'sendok (Benda Wajib) dan cara memasukkannya secara wajar,'),
      'rencana gambar, Benda Wajib, kendala',
      'rencana gambar, sendok sebagai Benda Wajib, kendala'),
    rubric = replace(replace(replace(replace(
      coalesce(a.rubric, ''),
      'Benda Wajib masuk cerita secara wajar',
      'sendok (Benda Wajib) masuk cerita secara wajar'),
      'Benda Wajib terekam',
      'sendok (Benda Wajib) terekam muncul secara wajar'),
      'Benda Wajib muncul secara wajar.',
      'sendok (Benda Wajib) muncul secara wajar.'),
      'rencana gambar, Benda Wajib, kendala',
      'rencana gambar, sendok sebagai Benda Wajib, kendala')
from public.lessons l
join public.modules m on m.id = l.module_id
join public.courses c on c.id = m.course_id
where a.lesson_id = l.id
  and m.order_index = 5
  and coalesce(c.jenjang, '{}'::text[]) @> array['smp']::text[]
  and not (coalesce(c.jenjang, '{}'::text[]) && array['sma', 'smk']::text[]);

-- ---------------------------------------------------------------------
-- 3. Materi Pertemuan 10-12 (lessons.content): sebut sendok konkret.
--    Paragraf pengumuman di Pertemuan 10 ditulis ulang; penyebutan
--    lain diganti seperlunya agar konsisten dan tetap pendek.
-- ---------------------------------------------------------------------
update public.lessons l
set content = replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(
      coalesce(l.content, ''),
      'Di awal Modul 5 ini, mentor mengumumkan Benda Wajib angkatanmu: satu benda yang harus muncul secara wajar di film setiap siswa.',
      'Benda Wajib angkatanmu adalah SENDOK: satu sendok dari rumah yang harus muncul secara wajar di film setiap siswa. Sendok ada di semua rumah, jadi kamu tidak perlu membeli apa pun. Siapkan satu sendok sejak awal Modul 5.'),
      'Pikirkan cara memasukkan benda itu ke ceritamu secara alami, bukan sekadar ditempel di akhir, dan tulis rencananya di jurnal proses.',
      'Pikirkan cara memasukkan sendok itu ke ceritamu secara alami — misalnya sendok dipakai tokohmu saat makan, atau jadi benda penting dalam ceritanya — bukan sekadar ditempel di akhir, dan tulis rencananya di jurnal proses.'),
      'Benda Wajib yang sudah masuk ke ceritamu',
      'sendok (Benda Wajib) yang sudah masuk ke ceritamu'),
      'Benda Wajib, dan properti sederhana',
      'sendok (Benda Wajib), dan properti sederhana'),
      'masukkan Benda Wajib ke dalam cerita',
      'masukkan sendok ke dalam cerita secara wajar'),
      'Benda Wajib dan cara memasukkannya ke cerita',
      'sendok (Benda Wajib) dan cara memasukkannya ke cerita secara wajar'),
      'Benda Wajib dan cara memasukkannya',
      'sendok (Benda Wajib) dan cara memasukkannya secara wajar'),
      'Benda Wajib sudah siap masuk ke adegan',
      'sendok (Benda Wajib) sudah siap masuk ke adegan'),
      'dengan Benda Wajib yang muncul,',
      'dengan sendok yang muncul secara wajar,'),
      'bagaimana Benda Wajib muncul di film',
      'bagaimana sendok muncul secara wajar di film'),
      'Benda Wajibnya muncul secara wajar?',
      'Sendoknya muncul secara wajar?'),
      'Benda Wajib muncul secara wajar,',
      'sendok muncul secara wajar,')
from public.modules m
join public.courses c on c.id = m.course_id
where l.module_id = m.id
  and m.order_index = 5
  and coalesce(c.jenjang, '{}'::text[]) @> array['smp']::text[]
  and not (coalesce(c.jenjang, '{}'::text[]) && array['sma', 'smk']::text[]);

commit;
