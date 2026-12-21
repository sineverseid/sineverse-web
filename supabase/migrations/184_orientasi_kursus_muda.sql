-- 184_orientasi_kursus_muda.sql
-- Melengkapi konten pertemuan Orientasi "Selamat Datang di SINEVERSE"
-- di 10 kursus Sineas Muda (audit kelengkapan 21 Des 2026).
-- Sebelumnya 9 kursus hanya berisi 148 karakter generik identik dan
-- Dasar Sinematografi 637 karakter; kini setiap kursus punya sambutan
-- sendiri, garis besar 10 pertemuannya, cara belajar berurutan
-- (pretest, materi, video ajar 80%, presentasi, tugas proyek, forum,
-- posttest + praktik akhir), dan atribusi tim Academic & Curriculum
-- SINEVERSE (tanpa nama mentor pribadi).
-- Idempotent: UPDATE hanya bila isi berbeda dari isi baru.
-- Catatan Cilik: resource "Topik diskusi" TIDAK ditambahkan karena
-- SmpLessonView menyaring keluar resource berjudul persis
-- 'Topik diskusi' (diskusi Cilik lewat satu komunitas termoderasi),
-- jadi resource itu tidak akan tampil untuk siswa SMP.


UPDATE lessons l
SET content = $sineverse_orientasi$Selamat datang di kursus Akting untuk Kamera!

Di kursus ini kamu belajar bermain di depan lensa, bukan di depan penonton baris belakang. Kamera menangkap hal kecil: tatapan, napas, keraguan, dan emosi yang tidak kamu ucapkan. Karena itu akting kamera menuntut permainan yang lebih kecil, lebih jujur, dan lebih terkendali, tanpa kehilangan kekuatan cerita. Kamu tidak harus sudah pernah berakting; yang dibutuhkan hanya keberanian mencoba, merekam dirimu, lalu menontonnya kembali dengan jujur.

Yang akan kamu pelajari
Sepuluh pertemuan berikutnya membawamu bertahap dari dasar sampai praktik: 1) Akting panggung vs kamera; 2) Memahami karakter; 3) Ekspresi dan emosi; 4) Gesture dan body language; 5) Dialog dan artikulasi; 6) Blocking aktor; 7) Continuity dalam akting; 8) Casting dan audition; 9) Praktik adegan film; dan 10) Evaluasi penampilan aktor. Setiap pertemuan membangun kemampuan sebelumnya.

Cara belajar di kursus ini
Cara belajarnya berurutan dan tidak bisa dilompati. Di awal kursus kamu mengerjakan pretest untuk memetakan kemampuan awalmu. Pada setiap pertemuan, pelajari materi inti, tonton video ajar sampai minimal 80 persen agar langkahnya tercentang, buka presentasinya untuk melihat contoh visual, lalu kerjakan tugas proyek kecilnya dengan mengunggah berkas atau tautan karyamu beserta catatan proses. Setelah itu, ikut berdiskusi di forum pertemuan dan tanggapi karya temanmu. Di penutup kursus ada posttest dan praktik akhir sebagai pembuktian belajarmu.

Kursus ini disusun dan dijaga mutunya oleh tim Academic & Curriculum SINEVERSE. Selamat belajar, dan selamat berkarya!$sineverse_orientasi$
FROM modules m
JOIN courses c ON c.id = m.course_id
WHERE l.module_id = m.id
  AND l.title = 'Selamat Datang di SINEVERSE'
  AND c.title = 'Akting untuk Kamera'
  AND l.content IS DISTINCT FROM $sineverse_orientasi$Selamat datang di kursus Akting untuk Kamera!

Di kursus ini kamu belajar bermain di depan lensa, bukan di depan penonton baris belakang. Kamera menangkap hal kecil: tatapan, napas, keraguan, dan emosi yang tidak kamu ucapkan. Karena itu akting kamera menuntut permainan yang lebih kecil, lebih jujur, dan lebih terkendali, tanpa kehilangan kekuatan cerita. Kamu tidak harus sudah pernah berakting; yang dibutuhkan hanya keberanian mencoba, merekam dirimu, lalu menontonnya kembali dengan jujur.

Yang akan kamu pelajari
Sepuluh pertemuan berikutnya membawamu bertahap dari dasar sampai praktik: 1) Akting panggung vs kamera; 2) Memahami karakter; 3) Ekspresi dan emosi; 4) Gesture dan body language; 5) Dialog dan artikulasi; 6) Blocking aktor; 7) Continuity dalam akting; 8) Casting dan audition; 9) Praktik adegan film; dan 10) Evaluasi penampilan aktor. Setiap pertemuan membangun kemampuan sebelumnya.

Cara belajar di kursus ini
Cara belajarnya berurutan dan tidak bisa dilompati. Di awal kursus kamu mengerjakan pretest untuk memetakan kemampuan awalmu. Pada setiap pertemuan, pelajari materi inti, tonton video ajar sampai minimal 80 persen agar langkahnya tercentang, buka presentasinya untuk melihat contoh visual, lalu kerjakan tugas proyek kecilnya dengan mengunggah berkas atau tautan karyamu beserta catatan proses. Setelah itu, ikut berdiskusi di forum pertemuan dan tanggapi karya temanmu. Di penutup kursus ada posttest dan praktik akhir sebagai pembuktian belajarmu.

Kursus ini disusun dan dijaga mutunya oleh tim Academic & Curriculum SINEVERSE. Selamat belajar, dan selamat berkarya!$sineverse_orientasi$;


UPDATE lessons l
SET content = $sineverse_orientasi$Selamat datang di kursus Dasar Sinematografi!

Ini kursus pertama kamu di SINEVERSE, tempat semuanya dimulai. Di sini kamu belajar bahasa paling dasar dalam film: cara kamera bercerita. Bukan soal kamera mahal, tapi soal ke mana mata penonton kamu arahkan: framing, komposisi, gerakan kamera, sampai cahaya. Nggak perlu pengalaman, nggak perlu alat mahal. Semua materi bisa kamu pelajari dari HP, pelan-pelan. Di akhir kursus kamu bakal bisa bikin shot yang terasa seperti film, bukan sekadar video.

Yang akan kamu pelajari
Sepuluh pertemuan berikutnya membawamu bertahap dari dasar sampai praktik: 1) Pengenalan sinematografi dan bahasa visual; 2) Jenis kamera, lensa, sensor, resolusi; 3) Exposure: ISO, aperture, shutter speed; 4) White balance, fokus, depth of field; 5) Camera shot: wide, medium, close-up; 6) Camera angle dan camera movement; 7) Komposisi: rule of thirds, leading lines, framing; 8) Lighting dasar dan natural light; 9) Praktik berbagai jenis shot; dan 10) Evaluasi visual dan analisis gambar. Setiap pertemuan membangun kemampuan sebelumnya.

Cara belajar di kursus ini
Cara belajarnya berurutan dan tidak bisa dilompati. Di awal kursus kamu mengerjakan pretest untuk memetakan kemampuan awalmu. Pada setiap pertemuan, pelajari materi inti, tonton video ajar sampai minimal 80 persen agar langkahnya tercentang, buka presentasinya untuk melihat contoh visual, lalu kerjakan tugas proyek kecilnya dengan mengunggah berkas atau tautan karyamu beserta catatan proses. Setelah itu, ikut berdiskusi di forum pertemuan dan tanggapi karya temanmu. Di penutup kursus ada posttest dan praktik akhir sebagai pembuktian belajarmu.

Kursus ini disusun dan dijaga mutunya oleh tim Academic & Curriculum SINEVERSE. Selamat belajar, dan selamat berkarya!$sineverse_orientasi$
FROM modules m
JOIN courses c ON c.id = m.course_id
WHERE l.module_id = m.id
  AND l.title = 'Selamat Datang di SINEVERSE'
  AND c.title = 'Dasar Sinematografi'
  AND l.content IS DISTINCT FROM $sineverse_orientasi$Selamat datang di kursus Dasar Sinematografi!

Ini kursus pertama kamu di SINEVERSE, tempat semuanya dimulai. Di sini kamu belajar bahasa paling dasar dalam film: cara kamera bercerita. Bukan soal kamera mahal, tapi soal ke mana mata penonton kamu arahkan: framing, komposisi, gerakan kamera, sampai cahaya. Nggak perlu pengalaman, nggak perlu alat mahal. Semua materi bisa kamu pelajari dari HP, pelan-pelan. Di akhir kursus kamu bakal bisa bikin shot yang terasa seperti film, bukan sekadar video.

Yang akan kamu pelajari
Sepuluh pertemuan berikutnya membawamu bertahap dari dasar sampai praktik: 1) Pengenalan sinematografi dan bahasa visual; 2) Jenis kamera, lensa, sensor, resolusi; 3) Exposure: ISO, aperture, shutter speed; 4) White balance, fokus, depth of field; 5) Camera shot: wide, medium, close-up; 6) Camera angle dan camera movement; 7) Komposisi: rule of thirds, leading lines, framing; 8) Lighting dasar dan natural light; 9) Praktik berbagai jenis shot; dan 10) Evaluasi visual dan analisis gambar. Setiap pertemuan membangun kemampuan sebelumnya.

Cara belajar di kursus ini
Cara belajarnya berurutan dan tidak bisa dilompati. Di awal kursus kamu mengerjakan pretest untuk memetakan kemampuan awalmu. Pada setiap pertemuan, pelajari materi inti, tonton video ajar sampai minimal 80 persen agar langkahnya tercentang, buka presentasinya untuk melihat contoh visual, lalu kerjakan tugas proyek kecilnya dengan mengunggah berkas atau tautan karyamu beserta catatan proses. Setelah itu, ikut berdiskusi di forum pertemuan dan tanggapi karya temanmu. Di penutup kursus ada posttest dan praktik akhir sebagai pembuktian belajarmu.

Kursus ini disusun dan dijaga mutunya oleh tim Academic & Curriculum SINEVERSE. Selamat belajar, dan selamat berkarya!$sineverse_orientasi$;


UPDATE lessons l
SET content = $sineverse_orientasi$Selamat datang di kursus Editing Film!

Editing adalah tempat film benar-benar ditulis ulang. Potongan gambar yang sama bisa terasa tegang, lucu, atau mengharukan hanya karena urutan dan ritmenya diubah. Di kursus ini kamu belajar menyusun footage menjadi cerita yang mengalir: memotong dengan tepat, menjaga kesinambungan, mengatur suara dan warna, sampai mengekspor hasil akhir yang siap ditonton. Cukup mulai dengan HP atau laptop yang kamu punya dan footage latihan sederhana.

Yang akan kamu pelajari
Sepuluh pertemuan berikutnya membawamu bertahap dari dasar sampai praktik: 1) Pengenalan pasca-produksi; 2) Mengenal software editing; 3) Import dan pengelolaan footage; 4) Timeline dan basic cutting; 5) Continuity editing; 6) Transisi dan pacing; 7) Audio editing dasar; 8) Color correction dan color grading; 9) Export dan format video; dan 10) Praktik editing film pendek. Setiap pertemuan membangun kemampuan sebelumnya.

Cara belajar di kursus ini
Cara belajarnya berurutan dan tidak bisa dilompati. Di awal kursus kamu mengerjakan pretest untuk memetakan kemampuan awalmu. Pada setiap pertemuan, pelajari materi inti, tonton video ajar sampai minimal 80 persen agar langkahnya tercentang, buka presentasinya untuk melihat contoh visual, lalu kerjakan tugas proyek kecilnya dengan mengunggah berkas atau tautan karyamu beserta catatan proses. Setelah itu, ikut berdiskusi di forum pertemuan dan tanggapi karya temanmu. Di penutup kursus ada posttest dan praktik akhir sebagai pembuktian belajarmu.

Kursus ini disusun dan dijaga mutunya oleh tim Academic & Curriculum SINEVERSE. Selamat belajar, dan selamat berkarya!$sineverse_orientasi$
FROM modules m
JOIN courses c ON c.id = m.course_id
WHERE l.module_id = m.id
  AND l.title = 'Selamat Datang di SINEVERSE'
  AND c.title = 'Editing Film'
  AND l.content IS DISTINCT FROM $sineverse_orientasi$Selamat datang di kursus Editing Film!

Editing adalah tempat film benar-benar ditulis ulang. Potongan gambar yang sama bisa terasa tegang, lucu, atau mengharukan hanya karena urutan dan ritmenya diubah. Di kursus ini kamu belajar menyusun footage menjadi cerita yang mengalir: memotong dengan tepat, menjaga kesinambungan, mengatur suara dan warna, sampai mengekspor hasil akhir yang siap ditonton. Cukup mulai dengan HP atau laptop yang kamu punya dan footage latihan sederhana.

Yang akan kamu pelajari
Sepuluh pertemuan berikutnya membawamu bertahap dari dasar sampai praktik: 1) Pengenalan pasca-produksi; 2) Mengenal software editing; 3) Import dan pengelolaan footage; 4) Timeline dan basic cutting; 5) Continuity editing; 6) Transisi dan pacing; 7) Audio editing dasar; 8) Color correction dan color grading; 9) Export dan format video; dan 10) Praktik editing film pendek. Setiap pertemuan membangun kemampuan sebelumnya.

Cara belajar di kursus ini
Cara belajarnya berurutan dan tidak bisa dilompati. Di awal kursus kamu mengerjakan pretest untuk memetakan kemampuan awalmu. Pada setiap pertemuan, pelajari materi inti, tonton video ajar sampai minimal 80 persen agar langkahnya tercentang, buka presentasinya untuk melihat contoh visual, lalu kerjakan tugas proyek kecilnya dengan mengunggah berkas atau tautan karyamu beserta catatan proses. Setelah itu, ikut berdiskusi di forum pertemuan dan tanggapi karya temanmu. Di penutup kursus ada posttest dan praktik akhir sebagai pembuktian belajarmu.

Kursus ini disusun dan dijaga mutunya oleh tim Academic & Curriculum SINEVERSE. Selamat belajar, dan selamat berkarya!$sineverse_orientasi$;


UPDATE lessons l
SET content = $sineverse_orientasi$Selamat datang di kursus Film Dokumenter!

Film dokumenter bercerita dari kenyataan. Bahan bakunya bukan naskah rekaan, melainkan orang, tempat, dan peristiwa sungguhan yang kamu riset dan rekam dengan tanggung jawab. Di kursus ini kamu belajar menemukan topik yang layak diangkat, memverifikasi informasi, mewawancarai narasumber, mengambil gambar observasi, dan menjaga etika terhadap subjekmu, sampai karya dokumentermu siap dipresentasikan.

Yang akan kamu pelajari
Sepuluh pertemuan berikutnya membawamu bertahap dari dasar sampai praktik: 1) Pengenalan film dokumenter; 2) Jenis dan gaya dokumenter; 3) Menentukan topik dan isu; 4) Riset dan verifikasi informasi; 5) Konsep dan treatment; 6) Teknik wawancara; 7) Observasi dan pengambilan gambar; 8) Etika, izin, dan hak subjek; 9) Produksi dan editing dokumenter; dan 10) Presentasi film dokumenter. Setiap pertemuan membangun kemampuan sebelumnya.

Cara belajar di kursus ini
Cara belajarnya berurutan dan tidak bisa dilompati. Di awal kursus kamu mengerjakan pretest untuk memetakan kemampuan awalmu. Pada setiap pertemuan, pelajari materi inti, tonton video ajar sampai minimal 80 persen agar langkahnya tercentang, buka presentasinya untuk melihat contoh visual, lalu kerjakan tugas proyek kecilnya dengan mengunggah berkas atau tautan karyamu beserta catatan proses. Setelah itu, ikut berdiskusi di forum pertemuan dan tanggapi karya temanmu. Di penutup kursus ada posttest dan praktik akhir sebagai pembuktian belajarmu.

Kursus ini disusun dan dijaga mutunya oleh tim Academic & Curriculum SINEVERSE. Selamat belajar, dan selamat berkarya!$sineverse_orientasi$
FROM modules m
JOIN courses c ON c.id = m.course_id
WHERE l.module_id = m.id
  AND l.title = 'Selamat Datang di SINEVERSE'
  AND c.title = 'Film Dokumenter'
  AND l.content IS DISTINCT FROM $sineverse_orientasi$Selamat datang di kursus Film Dokumenter!

Film dokumenter bercerita dari kenyataan. Bahan bakunya bukan naskah rekaan, melainkan orang, tempat, dan peristiwa sungguhan yang kamu riset dan rekam dengan tanggung jawab. Di kursus ini kamu belajar menemukan topik yang layak diangkat, memverifikasi informasi, mewawancarai narasumber, mengambil gambar observasi, dan menjaga etika terhadap subjekmu, sampai karya dokumentermu siap dipresentasikan.

Yang akan kamu pelajari
Sepuluh pertemuan berikutnya membawamu bertahap dari dasar sampai praktik: 1) Pengenalan film dokumenter; 2) Jenis dan gaya dokumenter; 3) Menentukan topik dan isu; 4) Riset dan verifikasi informasi; 5) Konsep dan treatment; 6) Teknik wawancara; 7) Observasi dan pengambilan gambar; 8) Etika, izin, dan hak subjek; 9) Produksi dan editing dokumenter; dan 10) Presentasi film dokumenter. Setiap pertemuan membangun kemampuan sebelumnya.

Cara belajar di kursus ini
Cara belajarnya berurutan dan tidak bisa dilompati. Di awal kursus kamu mengerjakan pretest untuk memetakan kemampuan awalmu. Pada setiap pertemuan, pelajari materi inti, tonton video ajar sampai minimal 80 persen agar langkahnya tercentang, buka presentasinya untuk melihat contoh visual, lalu kerjakan tugas proyek kecilnya dengan mengunggah berkas atau tautan karyamu beserta catatan proses. Setelah itu, ikut berdiskusi di forum pertemuan dan tanggapi karya temanmu. Di penutup kursus ada posttest dan praktik akhir sebagai pembuktian belajarmu.

Kursus ini disusun dan dijaga mutunya oleh tim Academic & Curriculum SINEVERSE. Selamat belajar, dan selamat berkarya!$sineverse_orientasi$;


UPDATE lessons l
SET content = $sineverse_orientasi$Selamat datang di kursus Mengenal Jobdesk Crew Film!

Film tidak pernah dibuat sendirian. Di balik satu adegan yang tampak sederhana ada sutradara, kameramen, penata cahaya, perekam suara, penata artistik, dan banyak peran lain yang bekerja seperti satu mesin. Kursus ini memperkenalkanmu pada seluruh peta kru film, supaya kamu tahu siapa mengerjakan apa, bagaimana mereka berkomunikasi, dan di posisi mana kamu ingin berkembang. Pengetahuan ini penting sebelum kamu masuk set sungguhan.

Yang akan kamu pelajari
Sepuluh pertemuan berikutnya membawamu bertahap dari dasar sampai praktik: 1) Struktur organisasi produksi film; 2) Sutradara dan assistant director; 3) Penulis skenario dan script supervisor; 4) DP dan camera department; 5) Lighting department; 6) Sound department; 7) Art department dan wardrobe; 8) Production design dan makeup; 9) Producer dan production management; dan 10) Simulasi pembagian jobdesk. Setiap pertemuan membangun kemampuan sebelumnya.

Cara belajar di kursus ini
Cara belajarnya berurutan dan tidak bisa dilompati. Di awal kursus kamu mengerjakan pretest untuk memetakan kemampuan awalmu. Pada setiap pertemuan, pelajari materi inti, tonton video ajar sampai minimal 80 persen agar langkahnya tercentang, buka presentasinya untuk melihat contoh visual, lalu kerjakan tugas proyek kecilnya dengan mengunggah berkas atau tautan karyamu beserta catatan proses. Setelah itu, ikut berdiskusi di forum pertemuan dan tanggapi karya temanmu. Di penutup kursus ada posttest dan praktik akhir sebagai pembuktian belajarmu.

Kursus ini disusun dan dijaga mutunya oleh tim Academic & Curriculum SINEVERSE. Selamat belajar, dan selamat berkarya!$sineverse_orientasi$
FROM modules m
JOIN courses c ON c.id = m.course_id
WHERE l.module_id = m.id
  AND l.title = 'Selamat Datang di SINEVERSE'
  AND c.title = 'Mengenal Jobdesk Crew Film'
  AND l.content IS DISTINCT FROM $sineverse_orientasi$Selamat datang di kursus Mengenal Jobdesk Crew Film!

Film tidak pernah dibuat sendirian. Di balik satu adegan yang tampak sederhana ada sutradara, kameramen, penata cahaya, perekam suara, penata artistik, dan banyak peran lain yang bekerja seperti satu mesin. Kursus ini memperkenalkanmu pada seluruh peta kru film, supaya kamu tahu siapa mengerjakan apa, bagaimana mereka berkomunikasi, dan di posisi mana kamu ingin berkembang. Pengetahuan ini penting sebelum kamu masuk set sungguhan.

Yang akan kamu pelajari
Sepuluh pertemuan berikutnya membawamu bertahap dari dasar sampai praktik: 1) Struktur organisasi produksi film; 2) Sutradara dan assistant director; 3) Penulis skenario dan script supervisor; 4) DP dan camera department; 5) Lighting department; 6) Sound department; 7) Art department dan wardrobe; 8) Production design dan makeup; 9) Producer dan production management; dan 10) Simulasi pembagian jobdesk. Setiap pertemuan membangun kemampuan sebelumnya.

Cara belajar di kursus ini
Cara belajarnya berurutan dan tidak bisa dilompati. Di awal kursus kamu mengerjakan pretest untuk memetakan kemampuan awalmu. Pada setiap pertemuan, pelajari materi inti, tonton video ajar sampai minimal 80 persen agar langkahnya tercentang, buka presentasinya untuk melihat contoh visual, lalu kerjakan tugas proyek kecilnya dengan mengunggah berkas atau tautan karyamu beserta catatan proses. Setelah itu, ikut berdiskusi di forum pertemuan dan tanggapi karya temanmu. Di penutup kursus ada posttest dan praktik akhir sebagai pembuktian belajarmu.

Kursus ini disusun dan dijaga mutunya oleh tim Academic & Curriculum SINEVERSE. Selamat belajar, dan selamat berkarya!$sineverse_orientasi$;


UPDATE lessons l
SET content = $sineverse_orientasi$Selamat datang di kursus Pembuatan Storyboard!

Storyboard adalah film yang digambar sebelum film itu dibuat. Lewat panel-panel sederhana, kamu menentukan shot, angle, dan gerakan kamera jauh sebelum hari syuting, sehingga seluruh kru melihat film yang sama di kepala mereka. Di kursus ini kamu belajar membaca skenario menjadi adegan visual, menggambar panel yang jelas, menyusun shot list, dan mempresentasikan rencanamu. Tidak perlu jago menggambar; yang penting gambarnya terbaca.

Yang akan kamu pelajari
Sepuluh pertemuan berikutnya membawamu bertahap dari dasar sampai praktik: 1) Pengertian dan fungsi storyboard; 2) Membaca skenario menjadi adegan; 3) Menentukan shot dan angle; 4) Menggambar panel storyboard; 5) Komposisi dan pergerakan; 6) Camera direction dan continuity; 7) Shot list dan shooting breakdown; 8) Storyboard digital; 9) Praktik storyboard berdasarkan skenario; dan 10) Presentasi dan evaluasi. Setiap pertemuan membangun kemampuan sebelumnya.

Cara belajar di kursus ini
Cara belajarnya berurutan dan tidak bisa dilompati. Di awal kursus kamu mengerjakan pretest untuk memetakan kemampuan awalmu. Pada setiap pertemuan, pelajari materi inti, tonton video ajar sampai minimal 80 persen agar langkahnya tercentang, buka presentasinya untuk melihat contoh visual, lalu kerjakan tugas proyek kecilnya dengan mengunggah berkas atau tautan karyamu beserta catatan proses. Setelah itu, ikut berdiskusi di forum pertemuan dan tanggapi karya temanmu. Di penutup kursus ada posttest dan praktik akhir sebagai pembuktian belajarmu.

Kursus ini disusun dan dijaga mutunya oleh tim Academic & Curriculum SINEVERSE. Selamat belajar, dan selamat berkarya!$sineverse_orientasi$
FROM modules m
JOIN courses c ON c.id = m.course_id
WHERE l.module_id = m.id
  AND l.title = 'Selamat Datang di SINEVERSE'
  AND c.title = 'Pembuatan Storyboard'
  AND l.content IS DISTINCT FROM $sineverse_orientasi$Selamat datang di kursus Pembuatan Storyboard!

Storyboard adalah film yang digambar sebelum film itu dibuat. Lewat panel-panel sederhana, kamu menentukan shot, angle, dan gerakan kamera jauh sebelum hari syuting, sehingga seluruh kru melihat film yang sama di kepala mereka. Di kursus ini kamu belajar membaca skenario menjadi adegan visual, menggambar panel yang jelas, menyusun shot list, dan mempresentasikan rencanamu. Tidak perlu jago menggambar; yang penting gambarnya terbaca.

Yang akan kamu pelajari
Sepuluh pertemuan berikutnya membawamu bertahap dari dasar sampai praktik: 1) Pengertian dan fungsi storyboard; 2) Membaca skenario menjadi adegan; 3) Menentukan shot dan angle; 4) Menggambar panel storyboard; 5) Komposisi dan pergerakan; 6) Camera direction dan continuity; 7) Shot list dan shooting breakdown; 8) Storyboard digital; 9) Praktik storyboard berdasarkan skenario; dan 10) Presentasi dan evaluasi. Setiap pertemuan membangun kemampuan sebelumnya.

Cara belajar di kursus ini
Cara belajarnya berurutan dan tidak bisa dilompati. Di awal kursus kamu mengerjakan pretest untuk memetakan kemampuan awalmu. Pada setiap pertemuan, pelajari materi inti, tonton video ajar sampai minimal 80 persen agar langkahnya tercentang, buka presentasinya untuk melihat contoh visual, lalu kerjakan tugas proyek kecilnya dengan mengunggah berkas atau tautan karyamu beserta catatan proses. Setelah itu, ikut berdiskusi di forum pertemuan dan tanggapi karya temanmu. Di penutup kursus ada posttest dan praktik akhir sebagai pembuktian belajarmu.

Kursus ini disusun dan dijaga mutunya oleh tim Academic & Curriculum SINEVERSE. Selamat belajar, dan selamat berkarya!$sineverse_orientasi$;


UPDATE lessons l
SET content = $sineverse_orientasi$Selamat datang di kursus Penulisan Skenario!

Semua film besar dimulai dari halaman kosong. Di kursus ini kamu belajar mengubah ide yang masih kabur menjadi skenario film pendek yang siap diproduksi: menemukan premis, menyusun struktur cerita, menghidupkan karakter, menulis dialog yang punya subteks, dan memformat naskah sesuai kaidah industri. Kamu akan menulis, menerima masukan, lalu merevisi, karena skenario yang baik memang lahir dari revisi.

Yang akan kamu pelajari
Sepuluh pertemuan berikutnya membawamu bertahap dari dasar sampai praktik: 1) Ide, tema, premis; 2) Logline dan sinopsis; 3) Struktur awal, tengah, akhir; 4) Three-act structure; 5) Karakter dan karakterisasi; 6) Konflik, tujuan, motivasi karakter; 7) Dialog dan subteks; 8) Format penulisan skenario; 9) Menulis skenario film pendek; dan 10) Revisi dan pengembangan skenario. Setiap pertemuan membangun kemampuan sebelumnya.

Cara belajar di kursus ini
Cara belajarnya berurutan dan tidak bisa dilompati. Di awal kursus kamu mengerjakan pretest untuk memetakan kemampuan awalmu. Pada setiap pertemuan, pelajari materi inti, tonton video ajar sampai minimal 80 persen agar langkahnya tercentang, buka presentasinya untuk melihat contoh visual, lalu kerjakan tugas proyek kecilnya dengan mengunggah berkas atau tautan karyamu beserta catatan proses. Setelah itu, ikut berdiskusi di forum pertemuan dan tanggapi karya temanmu. Di penutup kursus ada posttest dan praktik akhir sebagai pembuktian belajarmu.

Kursus ini disusun dan dijaga mutunya oleh tim Academic & Curriculum SINEVERSE. Selamat belajar, dan selamat berkarya!$sineverse_orientasi$
FROM modules m
JOIN courses c ON c.id = m.course_id
WHERE l.module_id = m.id
  AND l.title = 'Selamat Datang di SINEVERSE'
  AND c.title = 'Penulisan Skenario'
  AND l.content IS DISTINCT FROM $sineverse_orientasi$Selamat datang di kursus Penulisan Skenario!

Semua film besar dimulai dari halaman kosong. Di kursus ini kamu belajar mengubah ide yang masih kabur menjadi skenario film pendek yang siap diproduksi: menemukan premis, menyusun struktur cerita, menghidupkan karakter, menulis dialog yang punya subteks, dan memformat naskah sesuai kaidah industri. Kamu akan menulis, menerima masukan, lalu merevisi, karena skenario yang baik memang lahir dari revisi.

Yang akan kamu pelajari
Sepuluh pertemuan berikutnya membawamu bertahap dari dasar sampai praktik: 1) Ide, tema, premis; 2) Logline dan sinopsis; 3) Struktur awal, tengah, akhir; 4) Three-act structure; 5) Karakter dan karakterisasi; 6) Konflik, tujuan, motivasi karakter; 7) Dialog dan subteks; 8) Format penulisan skenario; 9) Menulis skenario film pendek; dan 10) Revisi dan pengembangan skenario. Setiap pertemuan membangun kemampuan sebelumnya.

Cara belajar di kursus ini
Cara belajarnya berurutan dan tidak bisa dilompati. Di awal kursus kamu mengerjakan pretest untuk memetakan kemampuan awalmu. Pada setiap pertemuan, pelajari materi inti, tonton video ajar sampai minimal 80 persen agar langkahnya tercentang, buka presentasinya untuk melihat contoh visual, lalu kerjakan tugas proyek kecilnya dengan mengunggah berkas atau tautan karyamu beserta catatan proses. Setelah itu, ikut berdiskusi di forum pertemuan dan tanggapi karya temanmu. Di penutup kursus ada posttest dan praktik akhir sebagai pembuktian belajarmu.

Kursus ini disusun dan dijaga mutunya oleh tim Academic & Curriculum SINEVERSE. Selamat belajar, dan selamat berkarya!$sineverse_orientasi$;


UPDATE lessons l
SET content = $sineverse_orientasi$Selamat datang di kursus Penyutradaraan!

Sutradara adalah orang yang menjaga satu visi dari halaman pertama skenario sampai gambar terakhir di layar. Di kursus ini kamu belajar menafsirkan skenario, merumuskan konsep visual, mengarahkan aktor dan kamera, merencanakan shot dan coverage, serta memimpin simulasi adegan sungguhan. Kamu akan berlatih mengambil keputusan kreatif dan mempertanggungjawabkannya, karena itulah inti pekerjaan sutradara.

Yang akan kamu pelajari
Sepuluh pertemuan berikutnya membawamu bertahap dari dasar sampai praktik: 1) Peran dan tanggung jawab sutradara; 2) Interpretasi skenario; 3) Director's vision dan konsep visual; 4) Mengarahkan aktor; 5) Blocking dan staging; 6) Mengarahkan kamera dan kru; 7) Shot planning dan coverage; 8) Continuity dan penyampaian emosi; 9) Simulasi penyutradaraan adegan; dan 10) Evaluasi hasil penyutradaraan. Setiap pertemuan membangun kemampuan sebelumnya.

Cara belajar di kursus ini
Cara belajarnya berurutan dan tidak bisa dilompati. Di awal kursus kamu mengerjakan pretest untuk memetakan kemampuan awalmu. Pada setiap pertemuan, pelajari materi inti, tonton video ajar sampai minimal 80 persen agar langkahnya tercentang, buka presentasinya untuk melihat contoh visual, lalu kerjakan tugas proyek kecilnya dengan mengunggah berkas atau tautan karyamu beserta catatan proses. Setelah itu, ikut berdiskusi di forum pertemuan dan tanggapi karya temanmu. Di penutup kursus ada posttest dan praktik akhir sebagai pembuktian belajarmu.

Kursus ini disusun dan dijaga mutunya oleh tim Academic & Curriculum SINEVERSE. Selamat belajar, dan selamat berkarya!$sineverse_orientasi$
FROM modules m
JOIN courses c ON c.id = m.course_id
WHERE l.module_id = m.id
  AND l.title = 'Selamat Datang di SINEVERSE'
  AND c.title = 'Penyutradaraan'
  AND l.content IS DISTINCT FROM $sineverse_orientasi$Selamat datang di kursus Penyutradaraan!

Sutradara adalah orang yang menjaga satu visi dari halaman pertama skenario sampai gambar terakhir di layar. Di kursus ini kamu belajar menafsirkan skenario, merumuskan konsep visual, mengarahkan aktor dan kamera, merencanakan shot dan coverage, serta memimpin simulasi adegan sungguhan. Kamu akan berlatih mengambil keputusan kreatif dan mempertanggungjawabkannya, karena itulah inti pekerjaan sutradara.

Yang akan kamu pelajari
Sepuluh pertemuan berikutnya membawamu bertahap dari dasar sampai praktik: 1) Peran dan tanggung jawab sutradara; 2) Interpretasi skenario; 3) Director's vision dan konsep visual; 4) Mengarahkan aktor; 5) Blocking dan staging; 6) Mengarahkan kamera dan kru; 7) Shot planning dan coverage; 8) Continuity dan penyampaian emosi; 9) Simulasi penyutradaraan adegan; dan 10) Evaluasi hasil penyutradaraan. Setiap pertemuan membangun kemampuan sebelumnya.

Cara belajar di kursus ini
Cara belajarnya berurutan dan tidak bisa dilompati. Di awal kursus kamu mengerjakan pretest untuk memetakan kemampuan awalmu. Pada setiap pertemuan, pelajari materi inti, tonton video ajar sampai minimal 80 persen agar langkahnya tercentang, buka presentasinya untuk melihat contoh visual, lalu kerjakan tugas proyek kecilnya dengan mengunggah berkas atau tautan karyamu beserta catatan proses. Setelah itu, ikut berdiskusi di forum pertemuan dan tanggapi karya temanmu. Di penutup kursus ada posttest dan praktik akhir sebagai pembuktian belajarmu.

Kursus ini disusun dan dijaga mutunya oleh tim Academic & Curriculum SINEVERSE. Selamat belajar, dan selamat berkarya!$sineverse_orientasi$;


UPDATE lessons l
SET content = $sineverse_orientasi$Selamat datang di kursus Produksi & Manajemen Film!

Film yang bagus juga harus selesai tepat waktu dan tidak kehabisan biaya di tengah jalan. Kursus ini membahas sisi manajerial produksi: membedah skenario menjadi kebutuhan nyata, menyusun anggaran dan jadwal syuting, mengurus lokasi dan perizinan, memimpin kru, menyelesaikan masalah di lapangan, sampai mengantar film ke pasca-produksi dan distribusi. Inilah bekal agar idemu benar-benar jadi karya, bukan berhenti di rencana.

Yang akan kamu pelajari
Sepuluh pertemuan berikutnya membawamu bertahap dari dasar sampai praktik: 1) Tahapan produksi film; 2) Pengembangan dan pra-produksi; 3) Breakdown skenario; 4) Budgeting dan pengelolaan biaya; 5) Scheduling dan shooting schedule; 6) Lokasi, perizinan, logistik; 7) Manajemen kru dan komunikasi; 8) Produksi dan problem solving; 9) Pasca-produksi dan distribusi; dan 10) Evaluasi dan laporan produksi. Setiap pertemuan membangun kemampuan sebelumnya.

Cara belajar di kursus ini
Cara belajarnya berurutan dan tidak bisa dilompati. Di awal kursus kamu mengerjakan pretest untuk memetakan kemampuan awalmu. Pada setiap pertemuan, pelajari materi inti, tonton video ajar sampai minimal 80 persen agar langkahnya tercentang, buka presentasinya untuk melihat contoh visual, lalu kerjakan tugas proyek kecilnya dengan mengunggah berkas atau tautan karyamu beserta catatan proses. Setelah itu, ikut berdiskusi di forum pertemuan dan tanggapi karya temanmu. Di penutup kursus ada posttest dan praktik akhir sebagai pembuktian belajarmu.

Kursus ini disusun dan dijaga mutunya oleh tim Academic & Curriculum SINEVERSE. Selamat belajar, dan selamat berkarya!$sineverse_orientasi$
FROM modules m
JOIN courses c ON c.id = m.course_id
WHERE l.module_id = m.id
  AND l.title = 'Selamat Datang di SINEVERSE'
  AND c.title = 'Produksi & Manajemen Film'
  AND l.content IS DISTINCT FROM $sineverse_orientasi$Selamat datang di kursus Produksi & Manajemen Film!

Film yang bagus juga harus selesai tepat waktu dan tidak kehabisan biaya di tengah jalan. Kursus ini membahas sisi manajerial produksi: membedah skenario menjadi kebutuhan nyata, menyusun anggaran dan jadwal syuting, mengurus lokasi dan perizinan, memimpin kru, menyelesaikan masalah di lapangan, sampai mengantar film ke pasca-produksi dan distribusi. Inilah bekal agar idemu benar-benar jadi karya, bukan berhenti di rencana.

Yang akan kamu pelajari
Sepuluh pertemuan berikutnya membawamu bertahap dari dasar sampai praktik: 1) Tahapan produksi film; 2) Pengembangan dan pra-produksi; 3) Breakdown skenario; 4) Budgeting dan pengelolaan biaya; 5) Scheduling dan shooting schedule; 6) Lokasi, perizinan, logistik; 7) Manajemen kru dan komunikasi; 8) Produksi dan problem solving; 9) Pasca-produksi dan distribusi; dan 10) Evaluasi dan laporan produksi. Setiap pertemuan membangun kemampuan sebelumnya.

Cara belajar di kursus ini
Cara belajarnya berurutan dan tidak bisa dilompati. Di awal kursus kamu mengerjakan pretest untuk memetakan kemampuan awalmu. Pada setiap pertemuan, pelajari materi inti, tonton video ajar sampai minimal 80 persen agar langkahnya tercentang, buka presentasinya untuk melihat contoh visual, lalu kerjakan tugas proyek kecilnya dengan mengunggah berkas atau tautan karyamu beserta catatan proses. Setelah itu, ikut berdiskusi di forum pertemuan dan tanggapi karya temanmu. Di penutup kursus ada posttest dan praktik akhir sebagai pembuktian belajarmu.

Kursus ini disusun dan dijaga mutunya oleh tim Academic & Curriculum SINEVERSE. Selamat belajar, dan selamat berkarya!$sineverse_orientasi$;


UPDATE lessons l
SET content = $sineverse_orientasi$Selamat datang di kursus Tata Suara & Musik Film!

Penonton sering memaafkan gambar yang sederhana, tetapi jarang memaafkan suara yang buruk. Dialog yang jelas, ambience yang hidup, efek suara yang tepat, dan musik yang menggerakkan emosi adalah separuh pengalaman menonton film. Di kursus ini kamu belajar merekam, membersihkan, dan mencampur suara, memilih musik latar, serta menyinkronkan audio dengan gambar sampai hasil akhirnya terdengar profesional.

Yang akan kamu pelajari
Sepuluh pertemuan berikutnya membawamu bertahap dari dasar sampai praktik: 1) Pengenalan audio dalam film; 2) Jenis mikrofon dan fungsinya; 3) Teknik recording dialog; 4) Ambient sound dan room tone; 5) Foley dan sound effects; 6) Dialog editing dan noise reduction; 7) Musik latar dan emotional scoring; 8) Audio mixing dan balancing; 9) Sinkronisasi audio-video; dan 10) Praktik sound design. Setiap pertemuan membangun kemampuan sebelumnya.

Cara belajar di kursus ini
Cara belajarnya berurutan dan tidak bisa dilompati. Di awal kursus kamu mengerjakan pretest untuk memetakan kemampuan awalmu. Pada setiap pertemuan, pelajari materi inti, tonton video ajar sampai minimal 80 persen agar langkahnya tercentang, buka presentasinya untuk melihat contoh visual, lalu kerjakan tugas proyek kecilnya dengan mengunggah berkas atau tautan karyamu beserta catatan proses. Setelah itu, ikut berdiskusi di forum pertemuan dan tanggapi karya temanmu. Di penutup kursus ada posttest dan praktik akhir sebagai pembuktian belajarmu.

Kursus ini disusun dan dijaga mutunya oleh tim Academic & Curriculum SINEVERSE. Selamat belajar, dan selamat berkarya!$sineverse_orientasi$
FROM modules m
JOIN courses c ON c.id = m.course_id
WHERE l.module_id = m.id
  AND l.title = 'Selamat Datang di SINEVERSE'
  AND c.title = 'Tata Suara & Musik Film'
  AND l.content IS DISTINCT FROM $sineverse_orientasi$Selamat datang di kursus Tata Suara & Musik Film!

Penonton sering memaafkan gambar yang sederhana, tetapi jarang memaafkan suara yang buruk. Dialog yang jelas, ambience yang hidup, efek suara yang tepat, dan musik yang menggerakkan emosi adalah separuh pengalaman menonton film. Di kursus ini kamu belajar merekam, membersihkan, dan mencampur suara, memilih musik latar, serta menyinkronkan audio dengan gambar sampai hasil akhirnya terdengar profesional.

Yang akan kamu pelajari
Sepuluh pertemuan berikutnya membawamu bertahap dari dasar sampai praktik: 1) Pengenalan audio dalam film; 2) Jenis mikrofon dan fungsinya; 3) Teknik recording dialog; 4) Ambient sound dan room tone; 5) Foley dan sound effects; 6) Dialog editing dan noise reduction; 7) Musik latar dan emotional scoring; 8) Audio mixing dan balancing; 9) Sinkronisasi audio-video; dan 10) Praktik sound design. Setiap pertemuan membangun kemampuan sebelumnya.

Cara belajar di kursus ini
Cara belajarnya berurutan dan tidak bisa dilompati. Di awal kursus kamu mengerjakan pretest untuk memetakan kemampuan awalmu. Pada setiap pertemuan, pelajari materi inti, tonton video ajar sampai minimal 80 persen agar langkahnya tercentang, buka presentasinya untuk melihat contoh visual, lalu kerjakan tugas proyek kecilnya dengan mengunggah berkas atau tautan karyamu beserta catatan proses. Setelah itu, ikut berdiskusi di forum pertemuan dan tanggapi karya temanmu. Di penutup kursus ada posttest dan praktik akhir sebagai pembuktian belajarmu.

Kursus ini disusun dan dijaga mutunya oleh tim Academic & Curriculum SINEVERSE. Selamat belajar, dan selamat berkarya!$sineverse_orientasi$;
