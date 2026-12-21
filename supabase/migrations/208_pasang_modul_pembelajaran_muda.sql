-- 208: Pasang modul pembelajaran Sineas Muda 110 pertemuan
-- (Arif 22 Des 2026 00:09-00:15 WIB: Referensi Bacaan harus berisi
-- modul pembelajaran setiap pertemuan, bukan tautan Bacaan Pustaka;
-- contoh Kursus 2 Pertemuan 1 disetujui "Oke cocok").
-- 110 modul PDF format ATM Modul Ajar di bucket privat
-- lesson-resources/muda-modul/kursus-XX/<orientasi|pertemuan-N>/modul.pdf
-- Baris kind 'reading' ber-file_path tampil preview inline + Download
-- Modul di langkah Referensi Bacaan; ceklis 'referensi' tidak berubah.
-- Tautan Bacaan Pustaka yang diulang dihapus; artikel/buku pendamping
-- khusus dan template Pendukung Lainnya tetap.

begin;

delete from public.lesson_resources r
 using public.lessons l
 join public.modules m on m.id = l.module_id
 join public.courses c on c.id = m.course_id
 where r.lesson_id = l.id
   and c.jenjang::text = '{sma,smk}'
   and r.title like 'Bacaan Pustaka SINEVERSE:%';

delete from public.lesson_resources r
 using public.lessons l
 join public.modules m on m.id = l.module_id
 join public.courses c on c.id = m.course_id
 where r.lesson_id = l.id
   and c.jenjang::text = '{sma,smk}'
   and r.title like 'Modul Pembelajaran SINEVERSE%';

insert into public.lesson_resources (lesson_id, kind, title, url, file_path, body)
select x.lesson_id, 'reading', x.title, null, x.file_path,
       'Modul pembelajaran lengkap pertemuan ini. Preview langsung, bisa diunduh.'
  from (values
    ('30000000-0000-4000-8000-000000000001'::uuid, 'Modul Pembelajaran SINEVERSE — Orientasi: Selamat Datang di SINEVERSE', 'muda-modul/kursus-01/orientasi/modul.pdf'),
    ('31000000-0000-4000-8000-000000000101'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 1: Pengenalan Sinematografi dan Bahasa Visual', 'muda-modul/kursus-01/pertemuan-01/modul.pdf'),
    ('31000000-0000-4000-8000-000000000102'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 2: Jenis Kamera, Lensa, Sensor, Resolusi', 'muda-modul/kursus-01/pertemuan-02/modul.pdf'),
    ('31000000-0000-4000-8000-000000000103'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 3: Exposure: ISO, Aperture, Shutter Speed', 'muda-modul/kursus-01/pertemuan-03/modul.pdf'),
    ('31000000-0000-4000-8000-000000000104'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 4: White Balance, Fokus, Depth of Field', 'muda-modul/kursus-01/pertemuan-04/modul.pdf'),
    ('31000000-0000-4000-8000-000000000105'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 5: Camera Shot: Wide, Medium, Close-Up', 'muda-modul/kursus-01/pertemuan-05/modul.pdf'),
    ('32000000-0000-4000-8000-000000000101'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 6: Camera Angle dan Camera Movement', 'muda-modul/kursus-01/pertemuan-06/modul.pdf'),
    ('32000000-0000-4000-8000-000000000102'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 7: Komposisi: Rule of Thirds, Leading Lines, Framing', 'muda-modul/kursus-01/pertemuan-07/modul.pdf'),
    ('32000000-0000-4000-8000-000000000103'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 8: Lighting Dasar dan Natural Light', 'muda-modul/kursus-01/pertemuan-08/modul.pdf'),
    ('32000000-0000-4000-8000-000000000104'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 9: Praktik Berbagai Jenis Shot', 'muda-modul/kursus-01/pertemuan-09/modul.pdf'),
    ('32000000-0000-4000-8000-000000000105'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 10: Evaluasi Visual dan Analisis Gambar', 'muda-modul/kursus-01/pertemuan-10/modul.pdf'),
    ('30000000-0000-4000-8000-000000000002'::uuid, 'Modul Pembelajaran SINEVERSE — Orientasi: Selamat Datang di SINEVERSE', 'muda-modul/kursus-02/orientasi/modul.pdf'),
    ('31000000-0000-4000-8000-000000000201'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 1: Ide, Tema, Premis', 'muda-modul/kursus-02/pertemuan-01/modul.pdf'),
    ('31000000-0000-4000-8000-000000000202'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 2: Logline dan Sinopsis', 'muda-modul/kursus-02/pertemuan-02/modul.pdf'),
    ('31000000-0000-4000-8000-000000000203'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 3: Struktur Awal, Tengah, Akhir', 'muda-modul/kursus-02/pertemuan-03/modul.pdf'),
    ('31000000-0000-4000-8000-000000000204'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 4: Three-Act Structure', 'muda-modul/kursus-02/pertemuan-04/modul.pdf'),
    ('31000000-0000-4000-8000-000000000205'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 5: Karakter dan Karakterisasi', 'muda-modul/kursus-02/pertemuan-05/modul.pdf'),
    ('32000000-0000-4000-8000-000000000201'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 6: Konflik, Tujuan, Motivasi Karakter', 'muda-modul/kursus-02/pertemuan-06/modul.pdf'),
    ('32000000-0000-4000-8000-000000000202'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 7: Dialog dan Subteks', 'muda-modul/kursus-02/pertemuan-07/modul.pdf'),
    ('32000000-0000-4000-8000-000000000203'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 8: Format Penulisan Skenario', 'muda-modul/kursus-02/pertemuan-08/modul.pdf'),
    ('32000000-0000-4000-8000-000000000204'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 9: Menulis Skenario Film Pendek', 'muda-modul/kursus-02/pertemuan-09/modul.pdf'),
    ('32000000-0000-4000-8000-000000000205'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 10: Revisi dan Pengembangan Skenario', 'muda-modul/kursus-02/pertemuan-10/modul.pdf'),
    ('30000000-0000-4000-8000-000000000003'::uuid, 'Modul Pembelajaran SINEVERSE — Orientasi: Selamat Datang di SINEVERSE', 'muda-modul/kursus-03/orientasi/modul.pdf'),
    ('31000000-0000-4000-8000-000000000301'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 1: Pengertian dan fungsi storyboard', 'muda-modul/kursus-03/pertemuan-01/modul.pdf'),
    ('31000000-0000-4000-8000-000000000302'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 2: Membaca skenario menjadi adegan', 'muda-modul/kursus-03/pertemuan-02/modul.pdf'),
    ('31000000-0000-4000-8000-000000000303'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 3: Menentukan shot dan angle', 'muda-modul/kursus-03/pertemuan-03/modul.pdf'),
    ('31000000-0000-4000-8000-000000000304'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 4: Menggambar panel storyboard', 'muda-modul/kursus-03/pertemuan-04/modul.pdf'),
    ('31000000-0000-4000-8000-000000000305'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 5: Komposisi dan pergerakan', 'muda-modul/kursus-03/pertemuan-05/modul.pdf'),
    ('32000000-0000-4000-8000-000000000301'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 6: Camera direction dan continuity', 'muda-modul/kursus-03/pertemuan-06/modul.pdf'),
    ('32000000-0000-4000-8000-000000000302'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 7: Shot list dan shooting breakdown', 'muda-modul/kursus-03/pertemuan-07/modul.pdf'),
    ('32000000-0000-4000-8000-000000000303'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 8: Storyboard digital', 'muda-modul/kursus-03/pertemuan-08/modul.pdf'),
    ('32000000-0000-4000-8000-000000000304'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 9: Praktik storyboard berdasarkan skenario', 'muda-modul/kursus-03/pertemuan-09/modul.pdf'),
    ('32000000-0000-4000-8000-000000000305'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 10: Presentasi dan evaluasi', 'muda-modul/kursus-03/pertemuan-10/modul.pdf'),
    ('30000000-0000-4000-8000-000000000004'::uuid, 'Modul Pembelajaran SINEVERSE — Orientasi: Selamat Datang di SINEVERSE', 'muda-modul/kursus-04/orientasi/modul.pdf'),
    ('31000000-0000-4000-8000-000000000401'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 1: Peran dan tanggung jawab sutradara', 'muda-modul/kursus-04/pertemuan-01/modul.pdf'),
    ('31000000-0000-4000-8000-000000000402'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 2: Interpretasi skenario', 'muda-modul/kursus-04/pertemuan-02/modul.pdf'),
    ('31000000-0000-4000-8000-000000000403'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 3: Director''s vision dan konsep visual', 'muda-modul/kursus-04/pertemuan-03/modul.pdf'),
    ('31000000-0000-4000-8000-000000000404'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 4: Mengarahkan aktor', 'muda-modul/kursus-04/pertemuan-04/modul.pdf'),
    ('31000000-0000-4000-8000-000000000405'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 5: Blocking dan staging', 'muda-modul/kursus-04/pertemuan-05/modul.pdf'),
    ('32000000-0000-4000-8000-000000000401'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 6: Mengarahkan kamera dan kru', 'muda-modul/kursus-04/pertemuan-06/modul.pdf'),
    ('32000000-0000-4000-8000-000000000402'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 7: Shot planning dan coverage', 'muda-modul/kursus-04/pertemuan-07/modul.pdf'),
    ('32000000-0000-4000-8000-000000000403'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 8: Continuity dan penyampaian emosi', 'muda-modul/kursus-04/pertemuan-08/modul.pdf'),
    ('32000000-0000-4000-8000-000000000404'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 9: Simulasi penyutradaraan adegan', 'muda-modul/kursus-04/pertemuan-09/modul.pdf'),
    ('32000000-0000-4000-8000-000000000405'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 10: Evaluasi hasil penyutradaraan', 'muda-modul/kursus-04/pertemuan-10/modul.pdf'),
    ('30000000-0000-4000-8000-000000000005'::uuid, 'Modul Pembelajaran SINEVERSE — Orientasi: Selamat Datang di SINEVERSE', 'muda-modul/kursus-05/orientasi/modul.pdf'),
    ('31000000-0000-4000-8000-000000000501'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 1: Pengenalan pasca-produksi', 'muda-modul/kursus-05/pertemuan-01/modul.pdf'),
    ('31000000-0000-4000-8000-000000000502'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 2: Mengenal software editing', 'muda-modul/kursus-05/pertemuan-02/modul.pdf'),
    ('31000000-0000-4000-8000-000000000503'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 3: Import dan pengelolaan footage', 'muda-modul/kursus-05/pertemuan-03/modul.pdf'),
    ('31000000-0000-4000-8000-000000000504'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 4: Timeline dan basic cutting', 'muda-modul/kursus-05/pertemuan-04/modul.pdf'),
    ('31000000-0000-4000-8000-000000000505'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 5: Continuity editing', 'muda-modul/kursus-05/pertemuan-05/modul.pdf'),
    ('32000000-0000-4000-8000-000000000501'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 6: Transisi dan pacing', 'muda-modul/kursus-05/pertemuan-06/modul.pdf'),
    ('32000000-0000-4000-8000-000000000502'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 7: Audio editing dasar', 'muda-modul/kursus-05/pertemuan-07/modul.pdf'),
    ('32000000-0000-4000-8000-000000000503'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 8: Color correction dan color grading', 'muda-modul/kursus-05/pertemuan-08/modul.pdf'),
    ('32000000-0000-4000-8000-000000000504'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 9: Export dan format video', 'muda-modul/kursus-05/pertemuan-09/modul.pdf'),
    ('32000000-0000-4000-8000-000000000505'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 10: Praktik editing film pendek', 'muda-modul/kursus-05/pertemuan-10/modul.pdf'),
    ('30000000-0000-4000-8000-000000000006'::uuid, 'Modul Pembelajaran SINEVERSE — Orientasi: Selamat Datang di SINEVERSE', 'muda-modul/kursus-06/orientasi/modul.pdf'),
    ('31000000-0000-4000-8000-000000000601'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 1: Pengenalan audio dalam film', 'muda-modul/kursus-06/pertemuan-01/modul.pdf'),
    ('31000000-0000-4000-8000-000000000602'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 2: Jenis mikrofon dan fungsinya', 'muda-modul/kursus-06/pertemuan-02/modul.pdf'),
    ('31000000-0000-4000-8000-000000000603'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 3: Teknik recording dialog', 'muda-modul/kursus-06/pertemuan-03/modul.pdf'),
    ('31000000-0000-4000-8000-000000000604'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 4: Ambient sound dan room tone', 'muda-modul/kursus-06/pertemuan-04/modul.pdf'),
    ('31000000-0000-4000-8000-000000000605'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 5: Foley dan sound effects', 'muda-modul/kursus-06/pertemuan-05/modul.pdf'),
    ('32000000-0000-4000-8000-000000000601'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 6: Dialog editing dan noise reduction', 'muda-modul/kursus-06/pertemuan-06/modul.pdf'),
    ('32000000-0000-4000-8000-000000000602'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 7: Musik latar dan emotional scoring', 'muda-modul/kursus-06/pertemuan-07/modul.pdf'),
    ('32000000-0000-4000-8000-000000000603'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 8: Audio mixing dan balancing', 'muda-modul/kursus-06/pertemuan-08/modul.pdf'),
    ('32000000-0000-4000-8000-000000000604'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 9: Sinkronisasi audio-video', 'muda-modul/kursus-06/pertemuan-09/modul.pdf'),
    ('32000000-0000-4000-8000-000000000605'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 10: Praktik sound design', 'muda-modul/kursus-06/pertemuan-10/modul.pdf'),
    ('30000000-0000-4000-8000-000000000007'::uuid, 'Modul Pembelajaran SINEVERSE — Orientasi: Selamat Datang di SINEVERSE', 'muda-modul/kursus-07/orientasi/modul.pdf'),
    ('31000000-0000-4000-8000-000000000701'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 1: Pengenalan film dokumenter', 'muda-modul/kursus-07/pertemuan-01/modul.pdf'),
    ('31000000-0000-4000-8000-000000000702'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 2: Jenis dan gaya dokumenter', 'muda-modul/kursus-07/pertemuan-02/modul.pdf'),
    ('31000000-0000-4000-8000-000000000703'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 3: Menentukan topik dan isu', 'muda-modul/kursus-07/pertemuan-03/modul.pdf'),
    ('31000000-0000-4000-8000-000000000704'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 4: Riset dan verifikasi informasi', 'muda-modul/kursus-07/pertemuan-04/modul.pdf'),
    ('31000000-0000-4000-8000-000000000705'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 5: Konsep dan treatment', 'muda-modul/kursus-07/pertemuan-05/modul.pdf'),
    ('32000000-0000-4000-8000-000000000701'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 6: Teknik wawancara', 'muda-modul/kursus-07/pertemuan-06/modul.pdf'),
    ('32000000-0000-4000-8000-000000000702'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 7: Observasi dan pengambilan gambar', 'muda-modul/kursus-07/pertemuan-07/modul.pdf'),
    ('32000000-0000-4000-8000-000000000703'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 8: Etika, izin, dan hak subjek', 'muda-modul/kursus-07/pertemuan-08/modul.pdf'),
    ('32000000-0000-4000-8000-000000000704'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 9: Produksi dan editing dokumenter', 'muda-modul/kursus-07/pertemuan-09/modul.pdf'),
    ('32000000-0000-4000-8000-000000000705'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 10: Presentasi film dokumenter', 'muda-modul/kursus-07/pertemuan-10/modul.pdf'),
    ('30000000-0000-4000-8000-000000000008'::uuid, 'Modul Pembelajaran SINEVERSE — Orientasi: Selamat Datang di SINEVERSE', 'muda-modul/kursus-08/orientasi/modul.pdf'),
    ('31000000-0000-4000-8000-000000000801'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 1: Struktur organisasi produksi film', 'muda-modul/kursus-08/pertemuan-01/modul.pdf'),
    ('31000000-0000-4000-8000-000000000802'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 2: Sutradara dan assistant director', 'muda-modul/kursus-08/pertemuan-02/modul.pdf'),
    ('31000000-0000-4000-8000-000000000803'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 3: Penulis skenario dan script supervisor', 'muda-modul/kursus-08/pertemuan-03/modul.pdf'),
    ('31000000-0000-4000-8000-000000000804'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 4: DP dan camera department', 'muda-modul/kursus-08/pertemuan-04/modul.pdf'),
    ('31000000-0000-4000-8000-000000000805'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 5: Lighting department', 'muda-modul/kursus-08/pertemuan-05/modul.pdf'),
    ('32000000-0000-4000-8000-000000000801'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 6: Sound department', 'muda-modul/kursus-08/pertemuan-06/modul.pdf'),
    ('32000000-0000-4000-8000-000000000802'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 7: Art department dan wardrobe', 'muda-modul/kursus-08/pertemuan-07/modul.pdf'),
    ('32000000-0000-4000-8000-000000000803'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 8: Production design dan makeup', 'muda-modul/kursus-08/pertemuan-08/modul.pdf'),
    ('32000000-0000-4000-8000-000000000804'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 9: Producer dan production management', 'muda-modul/kursus-08/pertemuan-09/modul.pdf'),
    ('32000000-0000-4000-8000-000000000805'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 10: Simulasi pembagian jobdesk', 'muda-modul/kursus-08/pertemuan-10/modul.pdf'),
    ('30000000-0000-4000-8000-000000000009'::uuid, 'Modul Pembelajaran SINEVERSE — Orientasi: Selamat Datang di SINEVERSE', 'muda-modul/kursus-09/orientasi/modul.pdf'),
    ('31000000-0000-4000-8000-000000000901'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 1: Tahapan produksi film', 'muda-modul/kursus-09/pertemuan-01/modul.pdf'),
    ('31000000-0000-4000-8000-000000000902'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 2: Pengembangan dan pra-produksi', 'muda-modul/kursus-09/pertemuan-02/modul.pdf'),
    ('31000000-0000-4000-8000-000000000903'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 3: Breakdown skenario', 'muda-modul/kursus-09/pertemuan-03/modul.pdf'),
    ('31000000-0000-4000-8000-000000000904'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 4: Budgeting dan pengelolaan biaya', 'muda-modul/kursus-09/pertemuan-04/modul.pdf'),
    ('31000000-0000-4000-8000-000000000905'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 5: Scheduling dan shooting schedule', 'muda-modul/kursus-09/pertemuan-05/modul.pdf'),
    ('32000000-0000-4000-8000-000000000901'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 6: Lokasi, perizinan, logistik', 'muda-modul/kursus-09/pertemuan-06/modul.pdf'),
    ('32000000-0000-4000-8000-000000000902'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 7: Manajemen kru dan komunikasi', 'muda-modul/kursus-09/pertemuan-07/modul.pdf'),
    ('32000000-0000-4000-8000-000000000903'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 8: Produksi dan problem solving', 'muda-modul/kursus-09/pertemuan-08/modul.pdf'),
    ('32000000-0000-4000-8000-000000000904'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 9: Pasca-produksi dan distribusi', 'muda-modul/kursus-09/pertemuan-09/modul.pdf'),
    ('32000000-0000-4000-8000-000000000905'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 10: Evaluasi dan laporan produksi', 'muda-modul/kursus-09/pertemuan-10/modul.pdf'),
    ('30000000-0000-4000-8000-00000000000a'::uuid, 'Modul Pembelajaran SINEVERSE — Orientasi: Selamat Datang di SINEVERSE', 'muda-modul/kursus-10/orientasi/modul.pdf'),
    ('31000000-0000-4000-8000-000000000a01'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 1: Akting panggung vs kamera', 'muda-modul/kursus-10/pertemuan-01/modul.pdf'),
    ('31000000-0000-4000-8000-000000000a02'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 2: Memahami karakter', 'muda-modul/kursus-10/pertemuan-02/modul.pdf'),
    ('31000000-0000-4000-8000-000000000a03'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 3: Ekspresi dan emosi', 'muda-modul/kursus-10/pertemuan-03/modul.pdf'),
    ('31000000-0000-4000-8000-000000000a04'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 4: Gesture dan body language', 'muda-modul/kursus-10/pertemuan-04/modul.pdf'),
    ('31000000-0000-4000-8000-000000000a05'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 5: Dialog dan artikulasi', 'muda-modul/kursus-10/pertemuan-05/modul.pdf'),
    ('32000000-0000-4000-8000-000000000a01'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 6: Blocking aktor', 'muda-modul/kursus-10/pertemuan-06/modul.pdf'),
    ('32000000-0000-4000-8000-000000000a02'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 7: Continuity dalam akting', 'muda-modul/kursus-10/pertemuan-07/modul.pdf'),
    ('32000000-0000-4000-8000-000000000a03'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 8: Casting dan audition', 'muda-modul/kursus-10/pertemuan-08/modul.pdf'),
    ('32000000-0000-4000-8000-000000000a04'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 9: Praktik adegan film', 'muda-modul/kursus-10/pertemuan-09/modul.pdf'),
    ('32000000-0000-4000-8000-000000000a05'::uuid, 'Modul Pembelajaran SINEVERSE — Pertemuan 10: Evaluasi penampilan aktor', 'muda-modul/kursus-10/pertemuan-10/modul.pdf')
  ) as x(lesson_id, title, file_path);

commit;
