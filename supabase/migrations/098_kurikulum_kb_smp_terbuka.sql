-- SINEVERSE migration 098 — Jalur SMP menjadi ruang belajar film online
-- NASIONAL yang terbuka untuk pelajar SMP Indonesia.
--
-- Perubahan model: dari ruang private sekolah mitra (kelas, guru
-- pendamping, teman satu sekolah, tayang di kelas) menjadi pendaftaran
-- langsung pelajar SMP dari seluruh Indonesia, komunitas SMP nasional
-- yang termoderasi, proyek lintas sekolah/daerah, tanpa pesan pribadi
-- satu lawan satu (DM), persetujuan orang tua/wali tetap berlaku, dan
-- izin tampil karya di etalase SMP tetap berlaku.
--
-- Isi migrasi ini HANYA teks:
--   1. Deskripsi kursus "Membuat Film Pertamaku"
--      (id 10000000-0000-4000-8000-00000000000b, dari migrasi 092).
--   2. Isi pertemuan (lessons.content) kursus SMP yang menyebut konteks
--      kelas/sekolah mitra/guru pendamping/tayang di kelas, diganti ke
--      konteks online nasional. Jumlah modul (5) dan pertemuan (12)
--      TIDAK berubah; judul pertemuan TIDAK berubah kecuali Pertemuan
--      12 yang judulnya menyebut "Tayang Kelas".
--   3. Deskripsi tugas (assignments.description) yang menyebut konteks
--      lama yang sama, supaya konsisten dengan isi pertemuan.
--   4. Artikel knowledge base SINEBOT jalur SMP (judul diawali "SMP:",
--      dari migrasi 096) ditulis ulang sesuai model terbuka.
--
-- Contoh cerita berlatar sekolah (halaman sekolah, kantin, tanaman
-- kelas, gerbang sekolah, dan sejenisnya) SENGAJA dipertahankan: itu
-- contoh adegan/ide cerita dari kehidupan pelajar, bukan konteks model
-- sekolah mitra. Kata "kelompok/kelompokmu" juga dipertahankan setelah
-- didefinisikan sebagai teman proyek lintas sekolah/daerah.
--
-- PRASYARAT: jalankan SETELAH 092 dan 096.
-- Idempotent-ish: semua perubahan memakai replace() atas frasa lama
-- yang persis; menjalankan file ini sekali lagi tidak merusak apa pun
-- karena frasa lama sudah tidak ada. Update KB menetapkan version = 2
-- (bukan version + 1) supaya pengulangan tidak menaikkan versi terus.
--
-- Cara menerapkan: Supabase Dashboard -> SQL Editor -> paste file ini
-- -> Run. TIDAK diterapkan otomatis.

-- ---------------------------------------------------------------------------
-- 1. Deskripsi kursus SMP
-- ---------------------------------------------------------------------------
update public.courses
set description = replace(
      replace(
        replace(description,
          'Kursus film pertama untuk siswa SMP:',
          'Kursus film pertama untuk pelajar SMP di seluruh Indonesia, belajar online di ruang belajar film SINEVERSE:'),
        'bersama kelompokmu.',
        'bersama teman proyekmu yang bisa berasal dari sekolah dan daerah yang berbeda.'),
      'Di akhir kursus ada tayang kelas dan sertifikat penyelesaian.',
      'Di akhir kursus, film kelompokmu dibagikan di komunitas SMP nasional dan bisa ditayangkan di etalase SMP bila ada izin orang tua atau wali, lalu ada sertifikat penyelesaian.')
where id = '10000000-0000-4000-8000-00000000000b';

-- ---------------------------------------------------------------------------
-- 2. Isi pertemuan kursus SMP (lessons.content)
--    ID pertemuan mengikuti seed migrasi 092.
-- ---------------------------------------------------------------------------

-- Pertemuan 1 — Film Itu Bercerita dengan Gambar
update public.lessons
set content = replace(
      replace(content,
        'Selama 12 minggu, kamu dan kelompokmu akan membuat film pendek sendiri, hanya dengan HP.',
        'Selama 12 minggu, kamu belajar online bersama pelajar SMP dari berbagai daerah di Indonesia, dan bersama teman proyekmu kamu akan membuat film pendek, hanya dengan HP.'),
      'dan di akhir ada film kelompokmu yang ditayangkan di kelas.',
      'dan di akhir ada film kelompokmu yang dibagikan di komunitas SMP nasional, serta bisa ditayangkan di etalase SMP bila ada izin orang tua atau wali.')
where id = '31000000-0000-4000-8000-000000000b01';

-- Pertemuan 2 — Aman dan Sopan Saat Berkarya
update public.lessons
set content = replace(
      replace(
        replace(
          replace(
            replace(content,
              'Contoh kalimatnya: "Boleh aku rekam kamu untuk tugas film kelompok kami? Videonya hanya ditayangkan di kelas."',
              'Contoh kalimatnya: "Boleh aku rekam kamu untuk proyek film kami di SINEVERSE? Videonya dibagikan di komunitas SMP nasional, dan hanya ditayangkan di etalase SMP bila ada izin orang tua atau wali."'),
            'Untuk menampilkan karya ke publik di luar kelas, izinnya lebih ketat lagi: semua anak yang muncul harus berizin, dan orang tua atau wali juga harus menyetujui. Guru pendamping dan mentor akan membantumu mengurus izin itu.',
            'Untuk menampilkan karya di etalase SMP atau ke publik, izinnya lebih ketat lagi: semua anak yang muncul harus berizin, dan orang tua atau wali juga harus menyetujui. Mentor moderator atau admin akan membantumu mengurus izin itu.'),
          'ceritakan ke guru pendamping atau orang tuamu.',
          'ceritakan ke mentor moderator atau admin di komunitas, atau ke orang tua atau walimu.'),
        'Di platform ini komentar siswa SMP dilihat guru pendamping dulu sebelum tampil, supaya ruang diskusi tetap aman.',
        'Di platform ini kamu berdiskusi di komunitas SMP nasional yang termoderasi: tulisanmu dibaca mentor moderator dulu sebelum tampil, dan tidak ada pesan pribadi satu lawan satu (DM), supaya ruang diskusi tetap aman. Jangan bertukar nomor HP atau akun media sosial dengan teman proyekmu; semua koordinasi dilakukan di ruang komunitas dan proyek yang termoderasi.'),
      'Bersama kelompokmu, buat daftar "Janji Berkarya Aman" berisi minimal lima aturan dengan bahasa kalian sendiri. Latih juga kalimat meminta izin memfilmkan ke satu teman, bergantian.',
      'Diskusikan dengan teman proyekmu di ruang komunitas atau proyek yang termoderasi, lalu buat daftar "Janji Berkarya Aman" berisi minimal lima aturan dengan bahasa kalian sendiri. Latih juga kalimat meminta izin memfilmkan ke satu orang di sekitarmu, misalnya anggota keluarga atau teman dekat rumah.')
where id = '31000000-0000-4000-8000-000000000b02';

-- Pertemuan 3 — Ide Cerita dari Sekitar Kita
-- (contoh ide berlatar sekolah dipertahankan; hanya izin aktivitas yang
--  diganti dari guru menjadi orang tua/wali)
update public.lessons
set content = replace(content,
      'Jalan-jalan sebentar di sekitar sekolah atau rumah (tetap izin guru/orang tua dan jaga keselamatan).',
      'Jalan-jalan sebentar di sekitar rumah atau lingkunganmu (tetap izin orang tua atau wali dan jaga keselamatan).')
where id = '31000000-0000-4000-8000-000000000b03';

-- Pertemuan 5 — Memegang HP dan Mengatur Gambar
update public.lessons
set content = replace(content,
      'Ambil tiga foto benda atau tempat di sekolah (minta izin bila ada orang di dalamnya)',
      'Ambil tiga foto benda atau tempat di rumah atau di sekitarmu (minta izin bila ada orang di dalamnya)')
where id = '31000000-0000-4000-8000-000000000b05';

-- Pertemuan 8 — Memotong dan Menyusun Video di HP
update public.lessons
set content = replace(
      replace(content,
        'aplikasi edit lain yang diizinkan guru dan orang tuamu',
        'aplikasi edit lain yang diizinkan orang tua atau walimu'),
      'Rekam tiga klip pendek tentang kegiatan pagimu atau kegiatan di sekolah, masing-masing 5-10 detik.',
      'Rekam tiga klip pendek tentang kegiatan pagimu atau kegiatan di sekitarmu, masing-masing 5-10 detik.')
where id = '31000000-0000-4000-8000-000000000b08';

-- Pertemuan 9 — Musik, Teks, dan Judul yang Aman Dipakai
update public.lessons
set content = replace(content,
      'ucapan terima kasih kepada guru, teman yang berizin tampil, serta pemilik tempat syuting bila ada.',
      'ucapan terima kasih kepada orang tua atau wali, teman yang berizin tampil, serta pemilik tempat syuting bila ada.')
where id = '31000000-0000-4000-8000-000000000b09';

-- Pertemuan 10 — Merencanakan Film Kelompok Kami
update public.lessons
set content = replace(
      replace(
        replace(content,
          'membuat film pendek 1-3 menit bersama kelompok berisi 4-6 siswa. Film ini akan ditayangkan di kelas dan dinilai',
          'membuat film pendek 1-3 menit bersama kelompok berisi 4-6 teman proyek yang bisa berasal dari sekolah dan daerah yang berbeda. Film ini akan dibagikan di komunitas SMP nasional, bisa ditayangkan di etalase SMP bila ada izin orang tua atau wali, dan dinilai'),
        'Ketiga, jadwal dan tempat syuting. Tentukan hari, jam, dan tempatnya. Minta izin guru atau pemilik tempat bila perlu, dan minta izin setiap orang yang akan muncul di film.',
        'Ketiga, jadwal dan tempat syuting. Karena teman proyekmu bisa tinggal di daerah yang berbeda, sepakati pembagian adegan: tiap anggota merekam bagiannya di daerahnya masing-masing, lalu klipnya digabungkan saat editing. Tentukan hari, jam, dan tempat syutingmu, dan koordinasikan semuanya di ruang proyek yang termoderasi — tanpa pesan pribadi satu lawan satu dan tanpa bertukar nomor HP. Minta izin orang tua atau wali dan pemilik tempat bila perlu, dan minta izin setiap orang yang akan muncul di film.'),
      'Berkumpul dengan kelompokmu. Sepakati ide,',
      'Bertemu online dengan teman proyekmu di ruang proyek atau komunitas SMP nasional yang termoderasi. Sepakati ide,')
where id = '31000000-0000-4000-8000-000000000b10';

-- Pertemuan 11 — Hari Syuting: Bekerja Sama di Lokasi
update public.lessons
set content = replace(
      replace(
        replace(
          replace(
            replace(content,
              'Sampaikan juga ke orang-orang di sekitar lokasi bahwa kalian sedang syuting untuk tugas sekolah, supaya tidak ada yang kaget atau terganggu.',
              'Sampaikan juga ke orang-orang di sekitar lokasi bahwa kamu sedang syuting untuk proyek film SINEVERSE, supaya tidak ada yang kaget atau terganggu.'),
            'dan berhenti bila guru atau petugas meminta berhenti.',
            'dan berhenti bila pemilik tempat atau petugas meminta berhenti.'),
          'tempat dipakai kelas lain,',
          'tempat sedang dipakai orang lain,'),
        'Sikap baik membuat sekolah dan warga sekitar senang mendukung kegiatan filmmu berikutnya.',
        'Sikap baik membuat pemilik tempat dan warga sekitar senang mendukung kegiatan filmmu berikutnya.'),
      'Laksanakan syuting film kelompokmu sesuai jadwal.',
      'Laksanakan syuting bagianmu sesuai jadwal yang disepakati teman proyekmu; tiap anggota merekam bagiannya di daerahnya masing-masing dan melaporkan hasilnya di ruang proyek yang termoderasi.')
where id = '31000000-0000-4000-8000-000000000b11';

-- Pertemuan 12 — judul menyebut "Tayang Kelas", diganti; isi disesuaikan
update public.lessons
set title = 'Berbagi Karya di Etalase SMP dan Merayakannya'
where id = '31000000-0000-4000-8000-000000000b12'
  and title = 'Tayang Kelas dan Merayakan Karya Kami';

update public.lessons
set content = replace(
      replace(
        replace(
          replace(
            replace(
              replace(
                replace(
                  replace(content,
                    'lalu ditayangkan dan dirayakan di kelas.',
                    'lalu dibagikan di komunitas SMP nasional dan dirayakan bersama teman proyekmu dari berbagai daerah.'),
                  'lalu menayangkannya di kelas. Rasanya seperti pesta kecil',
                  'lalu membagikannya di komunitas SMP nasional. Bila ada izin orang tua atau wali, film kelompokmu juga bisa ditayangkan di etalase SMP. Rasanya seperti pesta kecil'),
                'semua orang yang muncul dan terdengar di film harus sudah berizin untuk tayang kelas.',
                'semua orang yang muncul dan terdengar di film harus sudah berizin untuk dibagikan di komunitas SMP nasional, dan untuk tayang di etalase SMP perlu izin orang tua atau wali.'),
              'Tonton film hasil editanmu dari awal sampai akhir bersama kelompok, tanpa berhenti.',
              'Tonton film hasil editanmu dari awal sampai akhir, lalu bahas bersama teman proyekmu di ruang proyek yang termoderasi.'),
            'Film berdurasi 1-3 menit — jangan lebih panjang, supaya tayang kelas semua kelompok kebagian waktu.',
            'Film berdurasi 1-3 menit — jangan lebih panjang, supaya semua kelompok kebagian waktu berbagi dan menerima tanggapan.'),
          'Saat tayang kelas, duduklah sebagai penonton yang baik untuk kelompok lain. Beri tepuk tangan, sebutkan hal bagus yang kamu lihat, dan beri saran dengan sopan bila diminta.',
          'Saat karya kelompok lain dibagikan di komunitas SMP nasional, jadilah penonton yang baik. Beri tanggapan yang menyemangati, sebutkan hal bagus yang kamu lihat, dan beri saran dengan sopan bila diminta.'),
        'Bila semua sudah tercentang, film kelompokmu siap tayang.',
        'Bila semua sudah tercentang, film kelompokmu siap dibagikan di komunitas SMP nasional, dan siap ditayangkan di etalase SMP bila izin orang tua atau wali sudah ada.'),
      'lalu siapkan film untuk tayang kelas.',
      'lalu siapkan film untuk dibagikan di komunitas SMP nasional.')
where id = '31000000-0000-4000-8000-000000000b12';

-- ---------------------------------------------------------------------------
-- 3. Deskripsi tugas kursus SMP yang menyebut konteks lama
--    (ID tugas mengikuti seed migrasi 092; rubrik tidak berubah)
-- ---------------------------------------------------------------------------
update public.assignments
set description = replace(description,
      'Ambil tiga foto benda/tempat di sekolah:',
      'Ambil tiga foto benda/tempat di rumah atau di sekitarmu:')
where id = '43000000-0000-4000-8000-000000000b05';

update public.assignments
set description = replace(description,
      'Kumpulkan rencana film kelompokmu (4-6 siswa):',
      'Kumpulkan rencana film kelompokmu (4-6 teman proyek lintas sekolah/daerah):')
where id = '43000000-0000-4000-8000-000000000b10';

update public.assignments
set description = replace(description,
      'Semua orang yang muncul dan terdengar di film harus sudah berizin untuk tayang kelas.',
      'Semua orang yang muncul dan terdengar di film harus sudah berizin untuk dibagikan di komunitas SMP nasional, dan untuk tayang di etalase SMP perlu izin orang tua atau wali.')
where id = '44000000-0000-4000-8000-000000000b12';

-- ---------------------------------------------------------------------------
-- 4. Knowledge base SINEBOT jalur SMP (artikel dari migrasi 096)
--    Judul tetap sama; isi ditulis ulang sesuai model terbuka.
-- ---------------------------------------------------------------------------
update public.ai_knowledge_base
set content = 'SINEVERSE jalur SMP adalah ruang belajar film online untuk pelajar SMP di seluruh Indonesia. Kamu bisa mendaftar langsung dengan persetujuan orang tua atau wali, tanpa harus lewat sekolah. Belajarlah lewat menu Belajar: di sana ada kursus Membuat Film Pertamaku dengan 5 modul dan 12 pertemuan. Pertemuan dibuka berurutan: selesaikan satu pertemuan dulu, baru pertemuan berikutnya terbuka. Setiap pertemuan punya materi bacaan, kegiatan praktik dengan HP, dan tugas kecil. Menu Beranda menunjukkan pertemuan berikutnya dan badge yang sudah kamu dapat. Di menu Komunitas kamu bertemu pelajar SMP dari berbagai daerah dalam ruang yang termoderasi. Bila ada yang membingungkan, tanyakan ke mentor moderator atau admin di komunitas.',
    version = 2,
    updated_at = now()
where title = 'SMP: Mulai Belajar di Jalur SMP';

update public.ai_knowledge_base
set content = 'Tugas di jalur SMP dikumpulkan dari halaman pertemuan di menu Belajar. Baca dulu perintah tugasnya, kerjakan kegiatannya, lalu unggah hasil karyamu atau tulis jawabanmu sesuai perintah. Tugas proyek film dikumpulkan lewat menu Proyek oleh kelompokmu, yang anggotanya bisa berasal dari sekolah dan daerah yang berbeda. Setelah mengumpulkan, tunggu umpan balik dari mentor moderator atau admin. Tidak perlu terburu-buru; yang penting kamu mencoba dan jujur dengan karyamu sendiri.',
    version = 2,
    updated_at = now()
where title = 'SMP: Mengumpulkan Tugas';

update public.ai_knowledge_base
set content = 'Badge adalah tanda penghargaan yang kamu dapat saat menyelesaikan tahap belajar, misalnya selesai modul pertama atau membagikan film kelompokmu di komunitas SMP nasional. Badge terlihat di menu Profil dan Beranda. Di jalur SMP tidak ada nilai persentase dan tidak ada peringkat. Setelah menyelesaikan semua pertemuan dan film kelompok, kamu mendapat sertifikat penyelesaian. Film kelompokmu bisa ditayangkan di etalase SMP bila ada izin orang tua atau wali. Penilaian memakai rubrik dengan bahasa sederhana: cerita, gambar, suara, kerja sama, dan tanggung jawab.',
    version = 2,
    updated_at = now()
where title = 'SMP: Badge dan Sertifikat Penyelesaian';

update public.ai_knowledge_base
set content = 'Di akhir program, kamu membuat film pendek 1 sampai 3 menit bersama kelompok berisi 4 sampai 6 teman proyek. Teman proyekmu bisa berasal dari sekolah dan daerah yang berbeda di seluruh Indonesia; kelompok dibentuk dengan bantuan mentor moderator atau admin di komunitas SMP nasional. Di menu Proyek kamu bisa melihat kelompokmu, rencana film, dan jurnal proses. Setiap anggota punya peran, misalnya penulis cerita, kamerawan, pemain, atau editor, dan tiap anggota merekam bagiannya di daerahnya masing-masing. Semua koordinasi dilakukan di ruang proyek yang termoderasi: tidak ada pesan pribadi satu lawan satu dan jangan bertukar nomor HP. Film selesai dibagikan di komunitas SMP nasional, dan bisa ditayangkan di etalase SMP bila ada izin orang tua atau wali.',
    version = 2,
    updated_at = now()
where title = 'SMP: Proyek Film Kelompok';

update public.ai_knowledge_base
set content = 'Jaga data pribadimu: jangan membagikan nomor HP, alamat rumah, kata sandi, lokasi persis, atau foto pribadi di SINEVERSE maupun internet. Komunitas jalur SMP adalah komunitas nasional pelajar SMP dari berbagai daerah yang diawasi mentor moderator dan admin; tulisanmu dibaca moderator dulu sebelum tampil, dan tidak ada pesan pribadi satu lawan satu (DM). Jangan bertukar nomor HP atau akun media sosial dengan teman proyekmu. Minta izin sebelum memfilmkan orang lain. Bila ada yang membuatmu tidak nyaman, ceritakan segera ke mentor moderator atau admin di komunitas, atau ke orang tua/wali. Karya di menu Karya awalnya hanya terlihat olehmu; menampilkan karya ke etalase SMP perlu izin orang tua/wali dan pilihanmu sendiri.',
    version = 2,
    updated_at = now()
where title = 'SMP: Aman dan Sopan di SINEVERSE';

-- ---------------------------------------------------------------------------
-- Verifikasi setelah Run (jalankan terpisah, jangan ikut ter-apply):
--
--   select title, description from public.courses
--   where id = '10000000-0000-4000-8000-00000000000b';
--   -- harapan: menyebut pelajar SMP seluruh Indonesia, komunitas SMP
--   -- nasional, etalase SMP dengan izin orang tua/wali; tanpa tayang kelas
--
--   select count(*) from public.lessons l
--   join public.modules m on m.id = l.module_id
--   where m.course_id = '10000000-0000-4000-8000-00000000000b';
--   -- harapan: tetap 12 pertemuan
--
--   select l.title from public.lessons l
--   join public.modules m on m.id = l.module_id
--   where m.course_id = '10000000-0000-4000-8000-00000000000b'
--     and (l.content ilike '%guru pendamping%'
--       or l.content ilike '%tayang kelas%'
--       or l.content ilike '%ditayangkan di kelas%'
--       or l.content ilike '%teman satu sekolah%'
--       or l.content ilike '%sekolah mitra%');
--   -- harapan: 0 baris (contoh cerita berlatar sekolah tetap ada,
--   -- itu disengaja)
--
--   select title, version from public.ai_knowledge_base
--   where title like 'SMP:%' order by title;
--   -- harapan: 5 artikel, version 2
--
--   select title from public.ai_knowledge_base
--   where title like 'SMP:%'
--     and (content ilike '%guru pendamping%'
--       or content ilike '%satu sekolah%'
--       or content ilike '%tayang%di kelas%');
--   -- harapan: 0 baris
-- ---------------------------------------------------------------------------
