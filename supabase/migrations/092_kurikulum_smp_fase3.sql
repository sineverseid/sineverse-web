-- SINEVERSE migration 092 — Fase 3 jalur SMP: kurikulum SMP masuk platform.
--
-- Konteks: satu platform dua jenjang (target launching 1 Jan 2027), tanpa
-- maskot. Fase 1 (090) penanda jenjang, Fase 2 (091) keamanan anak +
-- persetujuan orang tua. Fase ini: seed kursus SMP pertama
-- "Membuat Film Pertamaku" — 12 pertemuan / 12 minggu, 5 modul berurutan:
--   Modul 1 Mengenal Film (2x)      Modul 4 Editing Dasar (2x)
--   Modul 2 Menulis Cerita (2x)     Modul 5 Produksi Film Pendek (3x)
--   Modul 3 Kamera HP (3x)
-- Proyek akhir: film 1-3 menit berkelompok 4-6 siswa + jurnal proses.
-- Penilaian rubrik kualitatif 4 tingkat + badge (dihitung di client dari
-- pengumpulan tugas, tanpa tabel baru), BUKAN gradebook persentase.
-- Sertifikat penyelesaian memakai sistem sertifikat kursus yang ada
-- (tabel certificates, serial, audit, verifikasi) lewat RPC baru
-- issue_smp_completion_certificate() — RPC lama issue_course_certificate()
-- menghitung nilai akhir persentase dan tidak cocok untuk jalur SMP.
-- Jangkar kurikulum: Informatika (literasi digital), P5, ekskul.
-- BUKAN persiapan FLS3N (cabang film tidak ada untuk SMP reguler).
--
-- PRASYARAT: jalankan SETELAH 089, 090, 091. Migrasi ini menolak jalan
-- bila kolom courses.jenjang belum ada (090 belum diterapkan).
--
-- Idempotent: ID tetap mengikuti pola seed lama (kursus ke-11 = akhiran
-- hex b), semua insert ON CONFLICT DO NOTHING, policy drop-lalu-buat,
-- RPC create-or-replace. Menjalankan dua kali tidak merusak apa pun dan
-- tidak menimpa suntingan mentor pada baris yang sudah ada.
--
-- mentor_id SENGAJA null: nama mentor tidak dikarang. Selama mentor
-- belum ditetapkan (Pembagian Mentor Kurikulum / klaim mengampu),
-- pelajaran terkunci oleh gerbang mentor yang sudah ada — tetapkan
-- mentor kursus SMP sebelum siswa mulai. cover_url juga null (ilustrasi
-- sampul kursus SMP belum ada; halaman memakai fallback gradasi).
--
-- Video materi BELUM ada: video_url null dan tiap pertemuan punya slot
-- lesson_resources kind='video' berjudul jelas "sedang disiapkan".
-- Jangan mengarang tautan video; mentor mengisi video_url/resource
-- setelah videonya dibuat.
--
-- Cara menerapkan: Supabase Dashboard -> SQL Editor -> paste file ini
-- -> Run. TIDAK diterapkan otomatis (akses DB platform belum tersedia).

-- ---------------------------------------------------------------------------
-- 0. Prasyarat Fase 1
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'courses'
      and column_name = 'jenjang'
  ) then
    raise exception 'Kolom courses.jenjang belum ada — jalankan migrasi 090 (Fase 1) sebelum 092.';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 1. Kursus SMP
-- ---------------------------------------------------------------------------
insert into public.courses (id, title, description, category, level, mentor_id, cover_url, jenjang, access_mode)
values (
  '10000000-0000-4000-8000-00000000000b',
  'Membuat Film Pertamaku',
  'Kursus film pertama untuk siswa SMP: 12 pertemuan dalam 12 minggu. Kamu belajar membaca gambar film, menulis cerita sederhana, merekam dengan HP, menyunting video, lalu membuat film pendek 1-3 menit bersama kelompokmu. Penilaian memakai rubrik dan badge, bukan nilai persen. Di akhir kursus ada tayang kelas dan sertifikat penyelesaian.',
  'Perfilman',
  'Pemula',
  null,
  null,
  '{smp}',
  'sequential'
)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Lima modul berurutan
-- ---------------------------------------------------------------------------
insert into public.modules (id, course_id, title, order_index, release_label)
values
  ('21000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-00000000000b', 'Modul 1 — Mengenal Film', 1, 'Minggu 1–2'),
  ('22000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-00000000000b', 'Modul 2 — Menulis Cerita', 2, 'Minggu 3–4'),
  ('23000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-00000000000b', 'Modul 3 — Kamera HP', 3, 'Minggu 5–7'),
  ('24000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-00000000000b', 'Modul 4 — Editing Dasar', 4, 'Minggu 8–9'),
  ('25000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-00000000000b', 'Modul 5 — Produksi Film Pendek', 5, 'Minggu 10–12')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 3. Dua belas pertemuan
--    Isi tiap pertemuan: Tujuan, Materi, Aktivitas Praktik, Tugas yang
--    Dikumpulkan, Video (slot). Bahasa sederhana untuk usia 12-15 tahun.
-- ---------------------------------------------------------------------------

-- Pertemuan 1 — Modul 1
insert into public.lessons (id, module_id, title, order_index, video_url, content) values
('31000000-0000-4000-8000-000000000b01', '21000000-0000-4000-8000-00000000000b', 'Film Itu Bercerita dengan Gambar', 1, null, $$Tujuan:
Setelah pertemuan ini, kamu bisa menjelaskan bagaimana gambar dalam film bercerita tanpa kata-kata, dan menyebutkan tiga hal yang membuat sebuah gambar terasa kuat: jarak kamera, sudut kamera, dan cahaya.

Materi:
Selamat datang di kursus Membuat Film Pertamaku! Selama 12 minggu, kamu dan kelompokmu akan membuat film pendek sendiri, hanya dengan HP. Tidak perlu kamera mahal. Yang paling penting adalah mata yang jeli dan cerita yang jujur.

Coba ingat adegan film yang membuatmu sedih atau tegang. Sering kali, bukan kata-katanya yang membuatmu merasa begitu, melainkan gambarnya. Wajah tokoh yang memenuhi layar membuat kita dekat dengan perasaannya. Tokoh kecil di tengah lapangan kosong membuat kita merasa ia sendirian. Itulah kekuatan film: ia bercerita dengan gambar.

Ada tiga hal sederhana yang bisa kamu perhatikan di setiap gambar film. Pertama, jarak kamera. Kamera yang jauh menunjukkan tempat dan suasana, misalnya halaman sekolah yang luas. Kamera yang dekat menunjukkan perasaan, misalnya wajah teman yang gugup sebelum tampil. Kedua, sudut kamera. Kamera dari bawah membuat tokoh terlihat gagah dan berkuasa, seperti pahlawan. Kamera dari atas membuat tokoh terlihat kecil dan lemah. Ketiga, cahaya. Cahaya terang dan hangat terasa ceria, seperti pagi di kantin. Cahaya redup dan dingin terasa sepi atau menegangkan, seperti lorong sekolah saat hujan.

Kabar baiknya, kamu sudah punya alatnya: HP. Di kursus ini kita tidak mengejar alat mahal. Kita belajar melihat. Pembuat film yang baik selalu bertanya sebelum merekam: gambar ini mau membuat penonton merasa apa?

Satu hal lagi sebelum kita mulai. Di kursus ini, pertemuan berikutnya baru terbuka setelah tugas pertemuan sebelumnya kamu kumpulkan. Jadi kerjakan satu per satu, jangan melompat. Setiap modul yang selesai memberimu badge, dan di akhir ada film kelompokmu yang ditayangkan di kelas.

Coba perhatikan juga bagaimana film memakai gambar untuk menunjukkan waktu dan tempat tanpa penjelasan panjang. Gambar gerbang sekolah yang sepi dengan cahaya sore langsung memberi tahu penonton bahwa hari sudah hampir selesai. Gambar kelas yang ramai dengan tawa teman memberi tahu bahwa suasana sedang gembira. Pembuat film memilih gambar seperti penulis memilih kata: setiap gambar punya maksud. Di kursus ini kamu akan berlatih memilih gambar dengan maksud yang jelas, bukan asal merekam. Semakin sering kamu memperhatikan gambar di sekitarmu, semakin tajam matamu sebagai pembuat film.

Aktivitas Praktik:
Dengan HP, ambil tiga foto temanmu (minta izin dulu, ya) di tempat yang sama: satu dari jauh sampai seluruh badan terlihat, satu dari jarak sedang, dan satu dekat hanya wajahnya. Perhatikan bagaimana perasaan yang muncul berubah, padahal orang dan tempatnya sama.

Tugas yang Dikumpulkan:
Kumpulkan tiga foto hasil aktivitasmu, lalu tulis 3-5 kalimat: foto mana yang paling kuat menurutmu, dan kenapa? Tulis juga satu adegan film atau video yang pernah kamu tonton dan gambarnya masih kamu ingat sampai sekarang.

Video:
[Slot video — belum ada. Video pendamping pertemuan ini sedang disiapkan mentor.]$$)
on conflict (id) do nothing;

-- Pertemuan 2 — Modul 1 (keselamatan digital, etika, hak cipta, izin, AI)
insert into public.lessons (id, module_id, title, order_index, video_url, content) values
('31000000-0000-4000-8000-000000000b02', '21000000-0000-4000-8000-00000000000b', 'Aman dan Sopan Saat Berkarya', 2, null, $$Tujuan:
Setelah pertemuan ini, kamu bisa menjaga dirimu dan orang lain saat membuat film: meminta izin sebelum memfilmkan orang, menghargai karya orang lain, menjaga data pribadi, dan memakai AI secara jujur.

Materi:
Membuat film itu seru, tetapi kita berkarya bersama orang lain. Ada aturan main yang membuat semua orang aman dan nyaman. Aturan ini berlaku di kursus ini dan juga di luar kursus.

Pertama, izin memfilmkan orang. Wajah dan suara seseorang adalah miliknya. Sebelum merekam teman, guru, atau siapa pun, mintalah izin dengan sopan dan jelaskan untuk apa rekamannya. Contoh kalimatnya: "Boleh aku rekam kamu untuk tugas film kelompok kami? Videonya hanya ditayangkan di kelas." Kalau orangnya bilang tidak, hormati. Jangan merekam diam-diam, dan jangan memfilmkan orang yang sedang malu, menangis, atau dalam keadaan tidak nyaman hanya demi adegan yang lucu. Untuk menampilkan karya ke publik di luar kelas, izinnya lebih ketat lagi: semua anak yang muncul harus berizin, dan orang tua atau wali juga harus menyetujui. Guru pendamping dan mentor akan membantumu mengurus izin itu.

Kedua, jaga data pribadi. Jangan membagikan alamat rumah, nomor HP, kata sandi, atau lokasi persis tempatmu berada di video, komentar, maupun jurnal. Kalau ada orang asing yang menghubungimu dan meminta data atau foto, jangan dibalas — ceritakan ke guru pendamping atau orang tuamu. Di platform ini komentar siswa SMP dilihat guru pendamping dulu sebelum tampil, supaya ruang diskusi tetap aman.

Ketiga, hargai karya orang lain. Musik, gambar, dan video buatan orang lain punya pemilik, namanya hak cipta. Mengambil lagu terkenal untuk film kita tanpa izin itu tidak boleh, sama seperti menyalin jawaban teman lalu mengaku itu jawaban kita. Nanti di Modul 4 kamu belajar memakai musik yang bebas dipakai dan menulis sumbernya. Karya buatanmu sendiri juga berharga — kamu berhak bangga dan namamu ditulis sebagai pembuatnya.

Keempat, pakai AI secara jujur. AI boleh membantumu mencari ide atau memperbaiki kalimat, seperti bertanya ke kamus pintar. Tetapi cerita, gambar, dan film yang kamu kumpulkan harus hasil kerja kelompokmu. Kalau AI membantumu, tuliskan dengan jujur di jurnal proses: bagian apa yang dibantu AI. Jangan membuat gambar atau suara orang lain dengan AI lalu mengaku itu asli, dan jangan meniru wajah atau suara temanmu tanpa izinnya.

Terakhir, bersikap baik di ruang diskusi. Tanggapi karya teman dengan kata yang membangun: sebutkan yang bagus, lalu beri saran yang jelas. Kita semua sedang belajar.

Aktivitas Praktik:
Bersama kelompokmu, buat daftar "Janji Berkarya Aman" berisi minimal lima aturan dengan bahasa kalian sendiri. Latih juga kalimat meminta izin memfilmkan ke satu teman, bergantian.

Tugas yang Dikumpulkan:
Kumpulkan foto atau tulisan Janji Berkarya Aman kelompokmu, plus satu contoh kalimat izin yang akan kalian pakai saat syuting nanti. Setiap anggota mengumpulkan sendiri, isi boleh sama.

Video:
[Slot video — belum ada. Video pendamping pertemuan ini sedang disiapkan mentor.]$$)
on conflict (id) do nothing;

-- Pertemuan 3 — Modul 2
insert into public.lessons (id, module_id, title, order_index, video_url, content) values
('31000000-0000-4000-8000-000000000b03', '22000000-0000-4000-8000-00000000000b', 'Ide Cerita dari Sekitar Kita', 1, null, $$Tujuan:
Setelah pertemuan ini, kamu bisa menemukan ide cerita dari kehidupan sehari-hari di sekolah dan rumah, lalu memilih satu ide yang paling bisa dibuat jadi film pendek.

Materi:
Banyak siswa bingung mulai dari mana saat disuruh membuat cerita. Padahal ide cerita ada di sekitar kita setiap hari. Kantin yang ramai, teman yang kehilangan pulpen kesayangan, hujan yang membuat pulang sekolah jadi petualangan, kucing penjaga gerbang sekolah — semua bisa jadi cerita.

Cara paling mudah menemukan ide adalah bertanya: "Apa yang terjadi kalau...?" Apa yang terjadi kalau bekal makan siangmu tertukar dengan bekal teman? Apa yang terjadi kalau kamu harus menjaga tanaman kelas selama liburan? Apa yang terjadi kalau suara bel sekolah tiba-tiba hilang? Pertanyaan sederhana seperti itu membuka pintu cerita.

Ide yang baik untuk film pendek punya tiga sifat. Pertama, dekat dengan hidupmu, supaya kamu paham rasanya dan mudah memerankannya. Kedua, bisa difilmkan dengan alat dan tempat yang ada: halaman sekolah, kelas, rumah, jalan dekat rumah. Cerita tentang luar angkasa memang keren, tetapi sulit dibuat dengan HP di sekolah. Ketiga, ada masalahnya. Cerita tanpa masalah akan terasa datar, seperti hari tanpa kejadian apa-apa. Masalah tidak harus besar. Kunci sepeda hilang, teman yang marah karena salah paham, atau lomba kelas yang hampir kalah — itu semua masalah yang seru.

Di pertemuan ini kamu membuat "bank ide": kumpulan ide yang kamu tulis tanpa menilai dulu bagus atau tidak. Tulis sebanyak-banyaknya, minimal lima. Setelah itu baru pilih satu yang paling membuatmu penasaran dan paling mungkin dibuat kelompokmu. Ide terpilih itu ditulis jadi premis, yaitu ringkasan cerita dalam dua kalimat: siapa tokohnya, apa masalahnya, dan apa yang ia lakukan.

Ingat, ide pertamamu tidak harus sempurna. Pembuat film profesional pun menulis banyak ide lalu memilih satu. Yang penting kamu berani mulai.

Supaya bank idemu kaya, biasakan mencatat kejadian kecil yang membuatmu tersenyum, kesal, atau penasaran. Kejadian kecil sering lebih jujur dan lebih mudah difilmkan daripada kejadian besar yang jauh dari hidupmu. Kamu juga bisa bertanya kepada teman: pengalaman apa yang paling berkesan minggu ini? Jawaban mereka bisa menjadi benih cerita, tentu dengan izin bila ceritanya pribadi. Ingat, ide tidak harus baru sama sekali. Cerita tentang kehilangan barang sudah sering dibuat, tetapi caramu menceritakannya, tokohmu, dan tempatmu akan membuatnya terasa milikmu sendiri.

Aktivitas Praktik:
Jalan-jalan sebentar di sekitar sekolah atau rumah (tetap izin guru/orang tua dan jaga keselamatan). Catat lima hal menarik yang kamu lihat, lalu ubah tiap hal menjadi pertanyaan "Apa yang terjadi kalau...?".

Tugas yang Dikumpulkan:
Kumpulkan bank idemu berisi minimal lima ide, tandai satu ide pilihanmu, dan tulis premisnya dalam dua kalimat. Contoh premis: "Rani kehilangan kunci sepedanya sepulang sekolah. Bersama sahabatnya, ia menelusuri kembali tempat-tempat yang ia datangi hari itu."

Video:
[Slot video — belum ada. Video pendamping pertemuan ini sedang disiapkan mentor.]$$)
on conflict (id) do nothing;

-- Pertemuan 4 — Modul 2
insert into public.lessons (id, module_id, title, order_index, video_url, content) values
('31000000-0000-4000-8000-000000000b04', '22000000-0000-4000-8000-00000000000b', 'Tokoh, Masalah, dan Akhir Cerita', 2, null, $$Tujuan:
Setelah pertemuan ini, kamu bisa menyusun cerita sederhana dengan tokoh yang jelas, masalah yang seru, dan akhir yang memuaskan, lalu menggambarnya menjadi cerita enam kotak.

Materi:
Cerita yang enak diikuti biasanya punya tiga bagian: awal, tengah, dan akhir. Di awal, kita berkenalan dengan tokoh dan dunianya. Misalnya, Dimas yang selalu datang paling pagi untuk menyiram tanaman kelas. Di tengah, masalah datang dan membuat tokoh harus berusaha. Misalnya, tanaman kesayangan kelas layu menjelang lomba kebersihan. Di akhir, masalah selesai — berhasil atau gagal — dan tokoh belajar sesuatu. Misalnya, Dimas belajar meminta bantuan teman, bukan menanggung semuanya sendiri.

Tokoh yang baik punya keinginan yang jelas. Ia mau sesuatu: menang lomba, berbaikan dengan teman, menemukan barang hilang, berani tampil. Keinginan itu membuat penonton peduli. Kalau tokoh tidak menginginkan apa-apa, penonton tidak punya alasan untuk terus menonton.

Untuk film pendek 1-3 menit, ceritanya harus ringkas. Satu tokoh utama, satu masalah, satu tempat utama sudah cukup. Jangan memasukkan terlalu banyak tokoh dan kejadian, nanti penonton bingung dan kelompokmu kelelahan syuting.

Cara merencanakan cerita sebelum syuting adalah menggambarnya dalam kotak-kotak, seperti komik. Namanya storyboard, tetapi kamu cukup menyebutnya cerita enam kotak. Kotak 1: awal cerita. Kotak 2: masalah muncul. Kotak 3 dan 4: tokoh berusaha, mungkin gagal dulu. Kotak 5: usaha terakhir atau kejutan. Kotak 6: akhir cerita. Di bawah tiap kotak, tulis satu kalimat kejadian dan dialog penting bila ada. Gambarnya tidak harus bagus — gambar tongkat pun boleh, asal kelompokmu paham maksudnya.

Cerita enam kotak ini sangat membantu saat syuting nanti. Kelompokmu tahu gambar apa saja yang harus direkam, jadi tidak bingung di lokasi dan tidak membuang waktu.

Naskah sederhana tidak perlu memakai format rumit seperti naskah film profesional. Cukup tulis urutan kejadian dan dialog penting dengan bahasa sehari-hari. Yang penting, semua anggota kelompok membaca dan memahami cerita yang sama sebelum syuting. Bila ada bagian yang membingungkan saat dibaca, bagian itu juga akan membingungkan penonton. Perbaiki sejak di kertas, karena mengubah tulisan jauh lebih mudah daripada mengulang syuting. Cerita enam kotakmu adalah peta perjalanan: simpan baik-baik, karena peta itu akan menemani kelompokmu sampai film selesai.

Aktivitas Praktik:
Ambil ide pilihanmu dari pertemuan lalu. Tentukan tokohnya, keinginannya, dan masalahnya. Lalu gambar cerita enam kotak di kertas atau buku catatanmu.

Tugas yang Dikumpulkan:
Kumpulkan foto cerita enam kotakmu, lengkap dengan tulisan kejadian di bawah tiap kotak. Tulis juga nama tokoh, keinginannya, dan masalahnya dalam tiga kalimat pendek.

Video:
[Slot video — belum ada. Video pendamping pertemuan ini sedang disiapkan mentor.]$$)
on conflict (id) do nothing;

-- Pertemuan 5 — Modul 3
insert into public.lessons (id, module_id, title, order_index, video_url, content) values
('31000000-0000-4000-8000-000000000b05', '23000000-0000-4000-8000-00000000000b', 'Memegang HP dan Mengatur Gambar', 1, null, $$Tujuan:
Setelah pertemuan ini, kamu bisa merekam video yang stabil, terang, dan rapi dengan HP: posisi mendatar, pegangan dua tangan, dan cahaya yang cukup.

Materi:
Sekarang kita masuk ke bagian yang paling ditunggu: merekam dengan HP. Kabar baiknya, HP yang biasa kamu pakai sudah cukup untuk membuat film pendek yang bagus. Kuncinya bukan alat mahal, melainkan cara memegang dan mengatur gambar.

Pertama, pegang HP mendatar atau landscape, seperti layar televisi. Film ditonton di layar lebar, jadi gambar mendatar terasa lebih luas dan enak dilihat. Pegang dengan dua tangan, siku menempel di badan supaya tidak goyang. Kalau ada meja, tumpukan buku, atau dinding, sandarkan HP atau tanganmu di sana. Gambar yang goyang membuat penonton pusing dan cerita jadi sulit diikuti.

Kedua, perhatikan cahaya. Rekam di tempat yang terang, misalnya dekat jendela atau di halaman saat pagi dan sore. Posisikan tokoh menghadap cahaya, bukan membelakangi cahaya. Kalau tokoh membelakangi jendela yang terang, wajahnya jadi gelap seperti bayangan. Di dalam ruangan, nyalakan lampu dan buka tirai.

Ketiga, atur gambar sebelum merekam. Ketuk wajah tokoh di layar HP supaya fokus dan terangnya pas, lalu tahan ketukan untuk mengunci, bila HP-mu bisa. Perhatikan juga latar belakangnya: apakah ada sampah, orang lewat yang tidak berizin, atau tulisan yang tidak pantas? Geser sedikit posisimu sampai latar terlihat bersih. Beri ruang kosong di atas kepala tokoh secukupnya — jangan sampai kepala terpotong, jangan pula terlalu jauh sampai tokoh terlihat kecil di bawah.

Terakhir, sebelum merekam sungguhan, rekam percobaan lima detik lalu tonton hasilnya. Apakah gambarnya terang? Suaranya jelas? Tokohnya terlihat baik? Kebiasaan memeriksa ini akan menyelamatkan kelompokmu berkali-kali saat syuting film akhir.

Satu pengaturan lain yang berguna adalah membersihkan lensa HP sebelum merekam. Lensa yang kotor oleh sidik jari membuat gambar berkabut dan cahaya menyebar, terutama saat merekam menghadap lampu atau matahari. Usap lensa perlahan dengan kain lembut atau ujung kaos yang bersih. Periksa juga ruang penyimpanan dan baterai sebelum mulai, supaya rekaman tidak berhenti di tengah adegan penting. Hal-hal kecil seperti ini terdengar sepele, tetapi pembuat film yang rapi selalu memeriksanya. Kebiasaan rapi akan membuat syuting film akhirmu jauh lebih tenang.

Aktivitas Praktik:
Ambil tiga foto benda atau tempat di sekolah (minta izin bila ada orang di dalamnya): satu dengan cahaya bagus dari depan, satu membelakangi cahaya, dan satu di tempat redup. Bandingkan hasilnya.

Tugas yang Dikumpulkan:
Kumpulkan tiga foto hasil aktivitasmu. Tulis di bawahnya, menurut pengamatanmu: mana yang paling enak dilihat dan apa sebabnya? Tulis juga satu tips memegang HP supaya gambar tidak goyang yang akan kamu pakai saat syuting.

Video:
[Slot video — belum ada. Video pendamping pertemuan ini sedang disiapkan mentor.]$$)
on conflict (id) do nothing;

-- Pertemuan 6 — Modul 3
insert into public.lessons (id, module_id, title, order_index, video_url, content) values
('31000000-0000-4000-8000-000000000b06', '23000000-0000-4000-8000-00000000000b', 'Ukuran Gambar: Lebar, Sedang, Dekat', 2, null, $$Tujuan:
Setelah pertemuan ini, kamu bisa memakai tiga ukuran gambar — lebar, sedang, dan dekat — dan memilih ukuran yang tepat untuk tiap bagian cerita.

Materi:
Di pertemuan pertama kamu sudah melihat bahwa jarak kamera mengubah perasaan. Sekarang kita beri nama dan cara pakainya. Ada tiga ukuran gambar dasar yang dipakai semua pembuat film.

Gambar lebar menunjukkan tempat dan suasana. Seluruh badan tokoh terlihat, bahkan tokoh terlihat kecil dibandingkan tempatnya. Gambar lebar cocok untuk membuka adegan: "Ini halaman sekolah kami pada pagi hari." Penonton langsung tahu di mana cerita terjadi.

Gambar sedang menunjukkan tokoh dari pinggang atau lutut ke atas. Ukuran ini cocok untuk percakapan dan kegiatan, misalnya dua teman berdiskusi di bangku taman atau tokoh menyiram tanaman. Kita bisa melihat gerakan tangan dan ekspresi wajah sekaligus.

Gambar dekat menunjukkan wajah atau benda penting dari dekat. Ukuran ini cocok untuk perasaan dan detail: wajah gugup sebelum lomba, tangan gemetar memegang surat, atau kunci sepeda yang akhirnya ditemukan di rumput. Gambar dekat membuat penonton ikut merasakan.

Film yang enak ditonton biasanya mencampur ketiga ukuran ini. Bayangkan adegan sederhana: tokoh tiba di gerbang sekolah (gambar lebar), ia menyapa penjaga sekolah (gambar sedang), lalu wajahnya berubah cemas karena ingat sesuatu tertinggal (gambar dekat). Dalam tiga gambar, cerita bergerak dan perasaan berubah.

Hati-hati memakai zoom digital di HP, karena gambar jadi pecah dan buram. Lebih baik kamu sendiri yang melangkah mendekat atau menjauh. Kaki adalah zoom terbaikmu, gratis dan hasilnya jernih.

Saat syuting nanti, sebelum merekam tanyakan: bagian cerita ini butuh tempat, kegiatan, atau perasaan? Jawabannya menentukan ukuran gambarmu.

Ukuran gambar juga bisa menunjukkan hubungan antar tokoh. Dua teman yang duduk berdekatan dalam satu gambar sedang terasa akrab. Tokoh yang sendirian dalam gambar lebar di tengah lapangan terasa kesepian, walaupun tidak ada kata yang mengatakannya. Saat merencanakan adegan, pikirkan perasaan apa yang ingin kamu sampaikan, lalu pilih jarak kamera yang mendukung perasaan itu. Jangan takut mencoba beberapa ukuran untuk adegan yang sama. Di tahap editing nanti, kamu akan bersyukur punya pilihan gambar yang beragam.

Aktivitas Praktik:
Pilih satu kegiatan sederhana, misalnya teman membaca buku atau menyiram tanaman (minta izin dulu). Rekam atau foto kegiatan yang sama dalam tiga ukuran: lebar, sedang, dan dekat. Berpindahlah dengan kakimu, jangan memakai zoom.

Tugas yang Dikumpulkan:
Kumpulkan tiga foto atau satu video pendek berisi tiga ukuran gambar kegiatan pilihanmu. Beri label tiap gambar: lebar, sedang, dekat. Tulis satu kalimat: ukuran mana yang paling bercerita menurutmu, dan kenapa?

Video:
[Slot video — belum ada. Video pendamping pertemuan ini sedang disiapkan mentor.]$$)
on conflict (id) do nothing;

-- Pertemuan 7 — Modul 3
insert into public.lessons (id, module_id, title, order_index, video_url, content) values
('31000000-0000-4000-8000-000000000b07', '23000000-0000-4000-8000-00000000000b', 'Suara yang Jelas dan Gerakan Kamera Sederhana', 3, null, $$Tujuan:
Setelah pertemuan ini, kamu bisa merekam suara yang jelas dengan HP dan memakai gerakan kamera sederhana yang pelan dan rapi.

Materi:
Penonton bisa memaafkan gambar yang sederhana, tetapi suara yang tidak jelas membuat mereka cepat bosan. Kalau dialog tokoh tidak terdengar, cerita ikut hilang. Karena itu suara sama pentingnya dengan gambar.

Mikrofon HP bekerja paling baik dari jarak dekat. Saat merekam tokoh berbicara, dekatkan HP sejauh kira-kira satu meter, jangan dari seberang ruangan. Pilih tempat yang tenang: jauh dari jalan raya, kipas angin yang berisik, atau keramaian kantin, kecuali suara ramai itu memang bagian dari cerita. Angin juga musuh suara — merekam di luar saat angin kencang membuat suara tokoh tertutup bunyi "wus wus". Berlindunglah di balik dinding atau rekam di dalam ruangan.

Sebelum syuting sungguhan, selalu rekam percobaan dan dengarkan dengan earphone bila ada. Kalau suara tokoh terdengar jelas di percobaan, lanjutkan. Kalau tidak, pindah tempat atau mendekatlah. Kebiasaan kecil ini membedakan film yang enak ditonton dan yang tidak.

Sekarang gerakan kamera. Kamera yang diam dan stabil sebenarnya sudah bagus untuk kebanyakan adegan. Gerakan hanya dipakai bila ada alasannya. Ada dua gerakan sederhana yang aman untuk pemula. Pertama, geser pelan ke kiri atau kanan mengikuti tokoh berjalan atau menunjukkan tempat yang luas. Kedua, maju perlahan mendekati tokoh saat perasaannya menguat, misalnya saat ia mendengar kabar penting.

Kunci gerakan yang bagus adalah pelan dan satu arah. Gerakan cepat ke sana kemari membuat penonton pusing. Latih gerakanmu dulu tanpa merekam, tahan napas, lalu rekam. Beri jeda dua detik diam di awal dan akhir tiap rekaman, supaya mudah dipotong saat editing nanti.

Selain dialog, suara-suara kecil juga bercerita: langkah kaki di koridor, bunyi bel, hujan di atap, atau tawa teman dari jauh. Suara seperti itu membuat tempat terasa nyata. Saat syuting, rekam juga suara suasana tempatmu selama setengah menit tanpa dialog. Rekaman suasana ini berguna saat editing untuk menambal sambungan antar klip supaya tidak terdengar meloncat. Kebiasaan merekam suara suasana adalah tanda juru kamera yang teliti, dan kelompokmu akan merasakan manfaatnya di film akhir nanti.

Aktivitas Praktik:
Rekam temanmu bercerita tentang hobinya selama 30 detik (minta izin dulu). Rekam dua kali: sekali dari jauh di tempat ramai, sekali dari dekat di tempat tenang. Dengarkan dan bandingkan. Lalu latih satu gerakan geser pelan mengikuti temanmu berjalan.

Tugas yang Dikumpulkan:
Kumpulkan video 30 detik dengan suara paling jelas hasil latihanmu. Tulis dua hal yang kamu lakukan supaya suaranya jelas, dan satu gerakan kamera yang sudah kamu latih.

Video:
[Slot video — belum ada. Video pendamping pertemuan ini sedang disiapkan mentor.]$$)
on conflict (id) do nothing;

-- Pertemuan 8 — Modul 4
insert into public.lessons (id, module_id, title, order_index, video_url, content) values
('31000000-0000-4000-8000-000000000b08', '24000000-0000-4000-8000-00000000000b', 'Memotong dan Menyusun Video di HP', 1, null, $$Tujuan:
Setelah pertemuan ini, kamu bisa memotong bagian video yang tidak perlu dan menyusun beberapa klip menjadi urutan cerita yang jelas dengan aplikasi edit di HP.

Materi:
Editing adalah tahap menyusun gambar menjadi cerita. Bahanmu adalah klip-klip hasil rekaman. Tugasmu memilih bagian terbaik dari tiap klip, membuang sisanya, lalu menyusunnya dalam urutan yang membuat penonton paham dan penasaran.

Kamu bisa memakai aplikasi edit video gratis yang ada di HP, misalnya aplikasi bawaan HP atau aplikasi edit lain yang diizinkan guru dan orang tuamu. Semua aplikasi dasar punya kemampuan yang sama: memotong klip, menyusun urutan, menambah teks, dan menyimpan hasil akhir. Pilih satu dan pelajari tombol-tombol dasarnya. Tidak perlu fitur yang rumit.

Ada tiga kebiasaan editor yang baik. Pertama, potong bagian yang membosankan. Di awal rekaman biasanya ada detik-detik saat kamera baru dinyalakan dan tokoh belum siap. Potong itu. Di akhir rekaman juga sering ada bagian tokoh menatap kamera menunggu. Potong juga. Film pendek yang baik terasa padat, tidak bertele-tele.

Kedua, susun gambar mengikuti cerita enam kotakmu. Gambar lebar untuk membuka tempat, gambar sedang untuk kegiatan dan percakapan, gambar dekat untuk perasaan. Kalau urutannya melompat-lompat tanpa alasan, penonton bingung.

Ketiga, perhatikan sambungan antar klip. Sambungan yang paling aman adalah potongan langsung, tanpa efek aneh-aneh. Efek transisi yang berlebihan justru mengganggu cerita. Pembuat film hebat pun kebanyakan memakai potongan sederhana.

Terakhir, simpan hasil editmu dan tonton dari awal sampai akhir tanpa berhenti. Apakah ceritanya jelas untuk orang yang tidak tahu rencanamu? Bagian mana yang terasa terlalu lama? Perbaiki, lalu simpan lagi. Menonton ulang dengan mata penonton adalah rahasia editing yang baik.

Saat mengedit, simpan salinan klip asli dan jangan menghapusnya. Kalau hasil editanmu ternyata kurang bagus, kamu selalu bisa kembali ke bahan awal. Beri nama file yang jelas, misalnya "adegan gerbang ambilan 2", supaya mudah dicari. Editor yang rapi menghemat banyak waktu. Satu lagi, jangan terlalu lama mengutak-atik efek. Cerita yang jelas dan gambar yang rapi selalu lebih penting daripada efek yang ramai. Selesaikan dulu susunan ceritanya, baru tambahkan hiasan seperlunya.

Aktivitas Praktik:
Rekam tiga klip pendek tentang kegiatan pagimu atau kegiatan di sekolah, masing-masing 5-10 detik. Potong bagian yang tidak perlu, lalu susun menjadi video sekitar 30 detik yang bercerita.

Tugas yang Dikumpulkan:
Kumpulkan video hasil editanmu (sekitar 30 detik). Tulis urutan klipnya dan alasanmu menyusunnya begitu. Tulis juga satu bagian yang kamu potong dan kenapa bagian itu dibuang.

Video:
[Slot video — belum ada. Video pendamping pertemuan ini sedang disiapkan mentor.]$$)
on conflict (id) do nothing;

-- Pertemuan 9 — Modul 4
insert into public.lessons (id, module_id, title, order_index, video_url, content) values
('31000000-0000-4000-8000-000000000b09', '24000000-0000-4000-8000-00000000000b', 'Musik, Teks, dan Judul yang Aman Dipakai', 2, null, $$Tujuan:
Setelah pertemuan ini, kamu bisa menambah judul dan teks yang terbaca jelas, memilih musik yang aman dan bebas dipakai, serta menulis sumber musik dengan jujur.

Materi:
Musik membuat film terasa hidup. Musik ceria membuat adegan pagi terasa ringan, musik pelan membuat adegan perpisahan terasa menyentuh. Tetapi ingat pelajaran Modul 1: musik buatan orang lain punya pemilik dan hak cipta. Lagu terkenal dari penyanyi favoritmu tidak boleh dipakai begitu saja untuk film yang ditayangkan, apalagi diunggah ke internet.

Lalu musik apa yang aman? Ada tiga pilihan. Pertama, musik bebas pakai dari perpustakaan musik yang memang disediakan untuk dipakai ulang, misalnya musik bawaan aplikasi edit yang berlabel bebas lisensi. Kedua, suara dan musik buatanmu sendiri: tepuk tangan, ketukan meja, petikan gitar teman yang berizin, atau nyanyian kelompokmu. Ketiga, suara asli tempat syuting: bunyi hujan, burung pagi, atau keramaian kantin. Suara asli sering terasa paling jujur.

Apa pun pilihanmu, tuliskan sumbernya di akhir film atau di jurnal proses. Contohnya: "Musik: perpustakaan musik aplikasi edit, bebas lisensi" atau "Musik: petikan gitar oleh Nadia, anggota kelompok". Menulis sumber adalah tanda kamu menghargai pembuatnya.

Sekarang teks dan judul. Judul film tampil di awal, nama pembuat tampil di akhir. Teks yang baik terbaca jelas: huruf cukup besar, warna kontras dengan latarnya, misalnya huruf putih dengan bayangan gelap di atas gambar yang tidak terlalu ramai. Jangan memakai terlalu banyak jenis huruf dan warna. Satu gaya teks yang rapi lebih baik daripada lima gaya yang bertabrakan.

Teks juga membantu penonton memahami cerita, misalnya menulis nama tempat: "Halaman sekolah, pagi hari." Tetapi jangan menulis semua dialog menjadi teks yang memenuhi layar. Biarkan gambar dan suara yang bercerita.

Terakhir, atur volume musik. Musik latar harus lebih pelan daripada suara tokoh. Kalau penonton harus berusaha mendengar dialog karena musik terlalu keras, kecilkan musiknya.

Judul film yang baik itu singkat dan membuat penasaran, misalnya "Kunci yang Hilang" atau "Bekal Tertukar". Judul tidak perlu menjelaskan seluruh cerita, cukup memberi petunjuk rasa. Di akhir film, tuliskan nama semua anggota kelompok beserta tugasnya, dan ucapan terima kasih kepada guru, teman yang berizin tampil, serta pemilik tempat syuting bila ada. Menulis nama dengan benar adalah bentuk penghargaan. Periksa ejaan nama temanmu sebelum film dikumpulkan, jangan sampai ada yang salah tulis.

Aktivitas Praktik:
Ambil video hasil editan pertemuan lalu. Tambahkan judul di awal, namamu di akhir, dan satu musik atau suara latar yang aman. Atur volume musik supaya tidak menutupi suara utama.

Tugas yang Dikumpulkan:
Kumpulkan video barumu. Tulis sumber musik atau suara yang kamu pakai dan kenapa musik itu aman dipakai. Tulis juga judul film latihanmu.

Video:
[Slot video — belum ada. Video pendamping pertemuan ini sedang disiapkan mentor.]$$)
on conflict (id) do nothing;

-- Pertemuan 10 — Modul 5
insert into public.lessons (id, module_id, title, order_index, video_url, content) values
('31000000-0000-4000-8000-000000000b10', '25000000-0000-4000-8000-00000000000b', 'Merencanakan Film Kelompok Kami', 1, null, $$Tujuan:
Setelah pertemuan ini, kelompokmu punya rencana film yang lengkap: ide dan naskah sederhana, pembagian tugas, jadwal syuting, dan jurnal proses yang mulai terisi.

Materi:
Tiga pertemuan terakhir adalah proyek akhirmu: membuat film pendek 1-3 menit bersama kelompok berisi 4-6 siswa. Film ini akan ditayangkan di kelas dan dinilai dengan rubrik yang sudah bisa kamu baca sejak sekarang di halaman tugas proyek akhir. Baca rubriknya bersama kelompokmu sebelum mulai, supaya kalian tahu apa yang dinilai: cerita, gambar, suara, kerja sama, dan proses.

Film yang baik dimulai dari rencana yang rapi, bukan dari syuting yang terburu-buru. Ada empat hal yang disiapkan minggu ini.

Pertama, cerita. Pilih satu ide dari bank ide anggota kelompok yang paling mungkin dibuat: satu tokoh utama, satu masalah, satu tempat utama. Tulis naskah sederhana: urutan kejadian dan dialog penting. Buat juga cerita enam kotak sebagai panduan gambar saat syuting.

Kedua, pembagian tugas. Dalam kelompok 4-6 orang, tugasnya antara lain: sutradara yang memimpin dan menjaga cerita, juru kamera yang merekam, penata suara yang menjaga kejelasan suara dan mencatat klip, pemain yang berakting, serta penyunting yang mengedit. Satu orang boleh merangkap, tetapi semua anggota harus punya peran yang jelas dan semua nama ditulis di akhir film. Sepakati pembagian ini dengan adil dan dengarkan pendapat semua anggota.

Ketiga, jadwal dan tempat syuting. Tentukan hari, jam, dan tempatnya. Minta izin guru atau pemilik tempat bila perlu, dan minta izin setiap orang yang akan muncul di film. Siapkan daftar barang: HP dengan baterai penuh, ruang penyimpanan cukup, dan properti sederhana.

Keempat, jurnal proses. Jurnal adalah catatan perjalanan kelompokmu: ide awal, pembagian tugas, kendala yang muncul, cara mengatasinya, dan refleksi di akhir. Jurnal dinilai sebagai bagian dari rubrik, jadi isi dengan jujur sejak hari pertama, bukan dikarang di akhir. Kalau AI membantumu di bagian mana pun, tuliskan di jurnal.

Dalam perencanaan, sepakati juga cara kelompokmu mengambil keputusan bila pendapat berbeda. Misalnya, sutradara memutuskan setelah mendengar semua pendapat, dan keputusan yang sudah diambil dijalankan bersama tanpa menggerutu. Cara sederhana ini mencegah pertengkaran kecil yang membuang waktu. Tulis kesepakatan itu di jurnal. Ingat, film kelompok bukan lomba siapa paling hebat, melainkan kerja bersama. Kelompok yang saling mendengar biasanya menghasilkan film yang lebih baik dan pengalaman yang lebih menyenangkan untuk semua anggotanya.

Aktivitas Praktik:
Berkumpul dengan kelompokmu. Sepakati ide, tulis naskah sederhana dan cerita enam kotak, bagi tugas, tentukan jadwal syuting, dan mulai isi jurnal proses bagian perencanaan.

Tugas yang Dikumpulkan:
Kumpulkan rencana film kelompokmu: judul sementara, premis dua kalimat, naskah sederhana atau cerita enam kotak, pembagian tugas tiap anggota, jadwal dan tempat syuting, serta jurnal proses bagian perencanaan. Tulis nama semua anggota kelompok. Setiap anggota mengumpulkan sendiri, isi boleh sama.

Video:
[Slot video — belum ada. Video pendamping pertemuan ini sedang disiapkan mentor.]$$)
on conflict (id) do nothing;

-- Pertemuan 11 — Modul 5
insert into public.lessons (id, module_id, title, order_index, video_url, content) values
('31000000-0000-4000-8000-000000000b11', '25000000-0000-4000-8000-00000000000b', 'Hari Syuting: Bekerja Sama di Lokasi', 2, null, $$Tujuan:
Setelah pertemuan ini, kelompokmu selesai syuting semua gambar yang dibutuhkan film akhir dengan rapi, aman, dan saling membantu.

Materi:
Hari syuting adalah hari paling seru sekaligus paling sibuk. Rencana yang rapi dari pertemuan lalu akan sangat membantumu. Bawa cerita enam kotak dan daftar gambar yang harus direkam, lalu centang satu per satu yang sudah selesai.

Sebelum merekam, periksa tiga hal: baterai HP cukup, ruang penyimpanan lega, dan semua orang yang muncul sudah memberi izin. Sampaikan juga ke orang-orang di sekitar lokasi bahwa kalian sedang syuting untuk tugas sekolah, supaya tidak ada yang kaget atau terganggu. Jaga keselamatan: jangan syuting di tempat berbahaya, jangan berlari sambil merekam, dan berhenti bila guru atau petugas meminta berhenti.

Saat merekam, ingat pelajaran Modul 3. HP mendatar, pegangan dua tangan, cahaya dari depan tokoh, latar bersih. Rekam tiap adegan lebih dari sekali — dua atau tiga kali pengambilan memberi pilihan terbaik saat editing. Beri jeda dua detik diam di awal dan akhir tiap rekaman. Sutradara memberi aba-aba yang jelas: "Siap... kamera... mulai!" Pemain menunggu aba-aba sebelum berakting, dan berhenti setelah sutradara bilang "Cukup".

Suara jangan dilupakan. Dekatkan HP ke tokoh yang berbicara, pilih momen yang tenang, dan dengarkan hasil percobaan sebelum lanjut. Penata suara mencatat klip mana yang bagus supaya penyunting tidak bingung mencari.

Kendala pasti muncul: hujan turun, tempat dipakai kelas lain, pemain lupa dialog, baterai menipis. Itu normal dan justru bagian dari belajar. Tetap tenang, cari jalan keluar bersama, dan tulis kendala serta solusinya di jurnal proses. Kerja sama kelompokmu dinilai juga — saling membantu dan menghargai pendapat teman adalah bagian dari nilai.

Setelah syuting selesai, salin semua klip ke tempat aman dan jangan menghapus apa pun sebelum film akhir selesai diedit.

Selama syuting, jaga juga kebersihan dan ketertiban lokasi. Kembalikan bangku dan barang ke tempatnya, buang sampah pada tempatnya, dan ucapkan terima kasih kepada orang yang membantu. Sikap baik membuat sekolah dan warga sekitar senang mendukung kegiatan filmmu berikutnya. Bila ada teman yang lelah atau gugup, beri ia waktu istirahat dan semangat. Sutradara yang baik memperhatikan keadaan kelompoknya, bukan hanya gambar di layar. Film yang bagus lahir dari kelompok yang merasa aman dan dihargai.

Aktivitas Praktik:
Laksanakan syuting film kelompokmu sesuai jadwal. Centang daftar gambar yang sudah direkam, rekam tiap adegan minimal dua kali, dan isi jurnal proses bagian syuting di hari yang sama.

Tugas yang Dikumpulkan:
Kumpulkan laporan syuting kelompokmu: daftar gambar yang sudah direkam, satu foto di balik layar (semua yang muncul berizin) atau satu klip mentah pilihan, serta jurnal proses bagian syuting berisi kendala dan cara kelompokmu mengatasinya. Tulis nama semua anggota. Setiap anggota mengumpulkan sendiri, isi boleh sama.

Video:
[Slot video — belum ada. Video pendamping pertemuan ini sedang disiapkan mentor.]$$)
on conflict (id) do nothing;

-- Pertemuan 12 — Modul 5 (proyek akhir + tayang kelas)
insert into public.lessons (id, module_id, title, order_index, video_url, content) values
('31000000-0000-4000-8000-000000000b12', '25000000-0000-4000-8000-00000000000b', 'Tayang Kelas dan Merayakan Karya Kami', 3, null, $$Tujuan:
Setelah pertemuan ini, film pendek kelompokmu selesai diedit, dikumpulkan bersama jurnal proses dan refleksi, lalu ditayangkan dan dirayakan di kelas.

Materi:
Ini pertemuan terakhir. Minggu ini kelompokmu menyunting klip hasil syuting menjadi film pendek 1-3 menit yang utuh, lalu menayangkannya di kelas. Rasanya seperti pesta kecil setelah kerja keras dua belas minggu.

Saat mengedit, ikuti cerita enam kotakmu. Potong bagian yang membosankan, susun gambar lebar, sedang, dan dekat secara bergantian, tambahkan judul di awal dan nama semua anggota kelompok di akhir. Pilih musik yang aman dan bebas dipakai, kecilkan volumenya supaya dialog tetap jelas, dan tulis sumber musiknya. Periksa juga izin: semua orang yang muncul dan terdengar di film harus sudah berizin untuk tayang kelas.

Tonton film hasil editanmu dari awal sampai akhir bersama kelompok, tanpa berhenti. Bertanyalah seperti penonton: apakah ceritanya jelas? Bagian mana yang terlalu lama? Suaranya terdengar? Kalau ada yang kurang, perbaiki selagi masih ada waktu. Film berdurasi 1-3 menit — jangan lebih panjang, supaya tayang kelas semua kelompok kebagian waktu.

Lengkapi jurnal proses dengan bagian refleksi. Setiap anggota menulis dua atau tiga kalimat: apa yang paling berkesan, apa yang sulit, dan apa yang ingin dilakukan lebih baik lain kali. Refleksi yang jujur lebih berharga daripada refleksi yang terdengar hebat. Tulis juga bantuan AI bila ada, dan sumber musik yang dipakai.

Saat tayang kelas, duduklah sebagai penonton yang baik untuk kelompok lain. Beri tepuk tangan, sebutkan hal bagus yang kamu lihat, dan beri saran dengan sopan bila diminta. Menonton karya teman adalah cara belajar yang menyenangkan — kamu akan melihat ide dan cara yang berbeda-beda.

Setelah semua tugas terkumpul, kamu meraih badge terakhir dan mentor atau admin menerbitkan sertifikat penyelesaian kursus ini untukmu. Selamat, kamu sudah membuat film pertamamu. Teruslah berkarya, dan ingat: cerita yang jujur dan kerja sama yang baik selalu lebih penting daripada alat yang mahal.

Sebelum mengumpulkan, periksa daftar ini bersama kelompokmu: durasi film 1-3 menit, judul tampil di awal, nama semua anggota tertulis benar di akhir, dialog terdengar jelas, musik aman dan sumbernya ditulis, semua orang yang muncul sudah berizin, jurnal lengkap, dan refleksi pribadi sudah kamu tulis sendiri. Bila semua sudah tercentang, film kelompokmu siap tayang. Berbanggalah pada prosesnya, bukan hanya hasilnya. Dua belas minggu lalu kamu mulai dari memperhatikan gambar, sekarang kamu punya film sendiri.

Aktivitas Praktik:
Sunting film akhir kelompokmu, tonton ulang bersama, perbaiki yang perlu, lengkapi jurnal dan refleksi, lalu siapkan film untuk tayang kelas.

Tugas yang Dikumpulkan:
Ini tugas proyek akhir. Kumpulkan film pendek kelompokmu berdurasi 1-3 menit (file atau tautan), jurnal proses lengkap, dan refleksi pribadimu. Tulis judul film dan nama semua anggota kelompok. Setiap anggota mengumpulkan sendiri — film dan jurnal boleh sama, refleksi pribadi harus tulisanmu sendiri.

Video:
[Slot video — belum ada. Video pendamping pertemuan ini sedang disiapkan mentor.]$$)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 4. Tugas tiap pertemuan (satu tugas per pertemuan; pertemuan berikutnya
--    terbuka setelah tugas ini dikumpulkan — kunci berurutan di client).
--    max_score 4 = tingkat rubrik tertinggi (1 Perlu Latihan Lagi,
--    2 Sudah Bisa, 3 Bagus, 4 Luar Biasa), bukan nilai persen.
-- ---------------------------------------------------------------------------
insert into public.assignments (id, lesson_id, title, description, max_score, kind, rubric)
values
  ('43000000-0000-4000-8000-000000000b01', '31000000-0000-4000-8000-000000000b01',
   'Tugas Pertemuan 1 — Tiga Jarak, Tiga Perasaan',
   'Ambil tiga foto temanmu (minta izin dulu) di tempat yang sama: dari jauh, jarak sedang, dan dekat wajahnya. Kumpulkan ketiga foto dan tulis 3-5 kalimat: foto mana yang paling kuat dan kenapa. Tulis juga satu adegan film/video yang gambarnya masih kamu ingat.',
   4, 'weekly',
   'Rubrik empat tingkat: Perlu Latihan Lagi / Sudah Bisa / Bagus / Luar Biasa. Dinilai dari: tiga foto lengkap dengan jarak berbeda, izin memotret dihormati, dan tulisan alasan yang jelas.'),
  ('43000000-0000-4000-8000-000000000b02', '31000000-0000-4000-8000-000000000b02',
   'Tugas Pertemuan 2 — Janji Berkarya Aman',
   'Bersama kelompokmu, buat daftar Janji Berkarya Aman berisi minimal lima aturan dengan bahasa kalian sendiri (izin memfilmkan orang, data pribadi, hak cipta, AI yang jujur, sikap di diskusi). Kumpulkan foto/tulisannya plus satu contoh kalimat izin syuting. Setiap anggota mengumpulkan sendiri, isi boleh sama.',
   4, 'weekly',
   'Rubrik empat tingkat: Perlu Latihan Lagi / Sudah Bisa / Bagus / Luar Biasa. Dinilai dari: aturan lengkap dan masuk akal, bahasa sendiri, dan contoh kalimat izin yang sopan.'),
  ('43000000-0000-4000-8000-000000000b03', '31000000-0000-4000-8000-000000000b03',
   'Tugas Pertemuan 3 — Bank Ide Ceritaku',
   'Tulis minimal lima ide cerita dari sekitar sekolah/rumah dalam bentuk pertanyaan "Apa yang terjadi kalau...?". Tandai satu ide pilihanmu dan tulis premisnya dalam dua kalimat: siapa tokohnya, apa masalahnya, apa yang ia lakukan.',
   4, 'weekly',
   'Rubrik empat tingkat: Perlu Latihan Lagi / Sudah Bisa / Bagus / Luar Biasa. Dinilai dari: ide dekat dengan kehidupanmu, bisa difilmkan dengan HP, dan premis yang jelas.'),
  ('43000000-0000-4000-8000-000000000b04', '31000000-0000-4000-8000-000000000b04',
   'Tugas Pertemuan 4 — Cerita Enam Kotak',
   'Gambar cerita enam kotak dari ide pilihanmu (awal, masalah, usaha, usaha, kejutan/usaha terakhir, akhir) lengkap dengan tulisan kejadian di bawah tiap kotak. Tulis nama tokoh, keinginannya, dan masalahnya dalam tiga kalimat pendek. Kumpulkan fotonya.',
   4, 'weekly',
   'Rubrik empat tingkat: Perlu Latihan Lagi / Sudah Bisa / Bagus / Luar Biasa. Dinilai dari: urutan cerita jelas, tokoh punya keinginan dan masalah, dan akhir yang memuaskan.'),
  ('43000000-0000-4000-8000-000000000b05', '31000000-0000-4000-8000-000000000b05',
   'Tugas Pertemuan 5 — Berburu Cahaya Bagus',
   'Ambil tiga foto benda/tempat di sekolah: cahaya dari depan, membelakangi cahaya, dan di tempat redup. Kumpulkan ketiganya dan tulis mana yang paling enak dilihat serta sebabnya, plus satu tips memegang HP supaya gambar tidak goyang.',
   4, 'weekly',
   'Rubrik empat tingkat: Perlu Latihan Lagi / Sudah Bisa / Bagus / Luar Biasa. Dinilai dari: tiga foto lengkap, gambar stabil dan terang pada foto terbaik, dan pengamatan yang tepat.'),
  ('43000000-0000-4000-8000-000000000b06', '31000000-0000-4000-8000-000000000b06',
   'Tugas Pertemuan 6 — Lebar, Sedang, Dekat',
   'Foto atau rekam satu kegiatan sederhana (minta izin bila ada orang) dalam tiga ukuran gambar: lebar, sedang, dekat. Berpindah dengan kakimu, jangan memakai zoom. Beri label tiap gambar dan tulis ukuran mana yang paling bercerita menurutmu.',
   4, 'weekly',
   'Rubrik empat tingkat: Perlu Latihan Lagi / Sudah Bisa / Bagus / Luar Biasa. Dinilai dari: tiga ukuran gambar benar dan berbeda jelas, label tepat, dan alasan pilihan yang masuk akal.'),
  ('43000000-0000-4000-8000-000000000b07', '31000000-0000-4000-8000-000000000b07',
   'Tugas Pertemuan 7 — Suara Jernih 30 Detik',
   'Rekam temanmu bercerita tentang hobinya selama 30 detik (minta izin dulu) dengan suara sejelas mungkin. Kumpulkan video terbaikmu dan tulis dua hal yang kamu lakukan supaya suaranya jelas, plus satu gerakan kamera pelan yang sudah kamu latih.',
   4, 'weekly',
   'Rubrik empat tingkat: Perlu Latihan Lagi / Sudah Bisa / Bagus / Luar Biasa. Dinilai dari: suara terdengar jelas, gambar stabil, dan catatan caramu yang jujur.'),
  ('43000000-0000-4000-8000-000000000b08', '31000000-0000-4000-8000-000000000b08',
   'Tugas Pertemuan 8 — Video 30 Detik Pertama',
   'Rekam tiga klip pendek (5-10 detik) lalu potong dan susun menjadi video sekitar 30 detik yang bercerita. Kumpulkan hasil editannya, tulis urutan klip dan alasan susunannya, serta satu bagian yang kamu potong dan kenapa.',
   4, 'weekly',
   'Rubrik empat tingkat: Perlu Latihan Lagi / Sudah Bisa / Bagus / Luar Biasa. Dinilai dari: potongan rapi tanpa bagian membosankan, urutan cerita jelas, dan alasan edit yang masuk akal.'),
  ('43000000-0000-4000-8000-000000000b09', '31000000-0000-4000-8000-000000000b09',
   'Tugas Pertemuan 9 — Judul dan Musik Aman',
   'Tambahkan judul di awal, namamu di akhir, dan musik/suara latar yang aman dipakai ke video pertemuan lalu. Atur volume musik supaya tidak menutupi suara utama. Kumpulkan videonya dan tulis sumber musiknya serta kenapa aman dipakai.',
   4, 'weekly',
   'Rubrik empat tingkat: Perlu Latihan Lagi / Sudah Bisa / Bagus / Luar Biasa. Dinilai dari: teks terbaca jelas, musik aman dan sumbernya ditulis jujur, dan volume seimbang.'),
  ('43000000-0000-4000-8000-000000000b10', '31000000-0000-4000-8000-000000000b10',
   'Tugas Pertemuan 10 — Rencana Film Kelompok Kami',
   'Kumpulkan rencana film kelompokmu (4-6 siswa): judul sementara, premis dua kalimat, naskah sederhana atau cerita enam kotak, pembagian tugas tiap anggota, jadwal dan tempat syuting, serta jurnal proses bagian perencanaan. Tulis nama semua anggota. Setiap anggota mengumpulkan sendiri, isi boleh sama.',
   4, 'weekly',
   'Rubrik empat tingkat: Perlu Latihan Lagi / Sudah Bisa / Bagus / Luar Biasa. Dinilai dari: rencana lengkap dan realistis, pembagian tugas adil dan jelas, dan jurnal mulai terisi jujur.'),
  ('43000000-0000-4000-8000-000000000b11', '31000000-0000-4000-8000-000000000b11',
   'Tugas Pertemuan 11 — Laporan Hari Syuting',
   'Kumpulkan laporan syuting kelompokmu: daftar gambar yang sudah direkam, satu foto di balik layar (semua yang muncul berizin) atau satu klip mentah pilihan, serta jurnal proses bagian syuting berisi kendala dan cara mengatasinya. Tulis nama semua anggota. Setiap anggota mengumpulkan sendiri, isi boleh sama.',
   4, 'weekly',
   'Rubrik empat tingkat: Perlu Latihan Lagi / Sudah Bisa / Bagus / Luar Biasa. Dinilai dari: gambar yang dibutuhkan lengkap, izin dan keselamatan dijaga, dan jurnal kendala yang jujur.'),
  ('44000000-0000-4000-8000-000000000b12', '31000000-0000-4000-8000-000000000b12',
   'Proyek Akhir — Film Pendek Kelompok Kami',
   'Kumpulkan film pendek kelompokmu berdurasi 1-3 menit (file atau tautan), jurnal proses lengkap (perencanaan, syuting, kendala dan solusi, bantuan AI bila ada, sumber musik), dan refleksi pribadimu 2-3 kalimat. Tulis judul film dan nama semua anggota kelompok (4-6 siswa). Setiap anggota mengumpulkan sendiri: film dan jurnal boleh sama, refleksi harus tulisanmu sendiri. Semua orang yang muncul dan terdengar di film harus sudah berizin untuk tayang kelas.',
   4, 'final_practice',
   $$Rubrik Proyek Akhir — empat tingkat untuk tiap aspek: 1 Perlu Latihan Lagi, 2 Sudah Bisa, 3 Bagus, 4 Luar Biasa.

Cerita: tokoh dan masalah jelas, urutan kejadian mudah diikuti, akhir memuaskan.
Gambar: stabil, terang, ukuran gambar lebar/sedang/dekat dipakai dengan tepat, latar bersih.
Suara: dialog terdengar jelas, musik aman dipakai dan sumbernya ditulis, volume seimbang.
Kerja Sama: semua anggota punya peran dan nama tertulis, pembagian tugas adil, saling membantu saat kendala.
Proses dan Jurnal: jurnal lengkap dan jujur (ide, pembagian tugas, kendala dan solusi, refleksi, bantuan AI dan sumber musik ditulis apa adanya).$$)
on conflict (id) do nothing;

-- Rubrik terstruktur proyek akhir (mekanisme rubrik yang sudah ada).
-- max_score 4 = tingkat tertinggi; deskripsi memuat penanda tiap tingkat
-- dalam bahasa anak. Siswa dan guru pendamping membaca rubrik yang sama.
insert into public.assignment_rubrics (id, assignment_id, title)
values (
  '45000000-0000-4000-8000-000000000b12',
  '44000000-0000-4000-8000-000000000b12',
  'Rubrik Film Pendek Kelompok — Empat Tingkat'
)
on conflict (id) do nothing;

insert into public.rubric_criteria (id, rubric_id, title, description, max_score, order_index)
values
  ('45100000-0000-4000-8000-000000000b01', '45000000-0000-4000-8000-000000000b12',
   'Cerita',
   'Perlu Latihan Lagi: cerita sulit diikuti. Sudah Bisa: tokoh dan masalah jelas. Bagus: urutan kejadian rapi dan akhir memuaskan. Luar Biasa: cerita menyentuh dan membuat penonton penasaran sampai akhir.',
   4, 1),
  ('45100000-0000-4000-8000-000000000b02', '45000000-0000-4000-8000-000000000b12',
   'Gambar',
   'Perlu Latihan Lagi: gambar goyang atau gelap. Sudah Bisa: gambar stabil dan terang. Bagus: ukuran lebar, sedang, dekat dipakai tepat dan latar bersih. Luar Biasa: gambar memperkuat perasaan cerita di tiap adegan.',
   4, 2),
  ('45100000-0000-4000-8000-000000000b03', '45000000-0000-4000-8000-000000000b12',
   'Suara',
   'Perlu Latihan Lagi: dialog sulit terdengar. Sudah Bisa: dialog jelas. Bagus: musik aman, sumber ditulis, volume seimbang. Luar Biasa: suara dan musik membuat adegan terasa hidup tanpa menutupi dialog.',
   4, 3),
  ('45100000-0000-4000-8000-000000000b04', '45000000-0000-4000-8000-000000000b12',
   'Kerja Sama',
   'Perlu Latihan Lagi: hanya satu-dua orang yang bekerja. Sudah Bisa: semua anggota punya peran. Bagus: pembagian tugas adil dan nama semua anggota tertulis. Luar Biasa: kelompok saling membantu dan menyelesaikan kendala bersama.',
   4, 4),
  ('45100000-0000-4000-8000-000000000b05', '45000000-0000-4000-8000-000000000b12',
   'Proses dan Jurnal',
   'Perlu Latihan Lagi: jurnal kosong atau dikarang di akhir. Sudah Bisa: jurnal terisi bagian perencanaan dan syuting. Bagus: kendala, solusi, dan refleksi ditulis jujur. Luar Biasa: jurnal menunjukkan belajar sungguhan, termasuk bantuan AI dan sumber musik apa adanya.',
   4, 5)
on conflict (id) do nothing;

-- Slot video pendamping tiap pertemuan (video belum dibuat — judulnya
-- menyatakan itu dengan jelas, url kosong, tidak ada tautan karangan).
insert into public.lesson_resources (id, lesson_id, kind, title, url, body)
select
  ('51000000-0000-4000-8000-000000000b' || lpad(n::text, 2, '0'))::uuid,
  ('31000000-0000-4000-8000-000000000b' || lpad(n::text, 2, '0'))::uuid,
  'video',
  'Video pendamping Pertemuan ' || n || ' — sedang disiapkan',
  null,
  'Video pendamping pertemuan ini belum ada dan sedang disiapkan mentor. Materi teks dan aktivitas praktik di halaman pertemuan sudah bisa kamu kerjakan sekarang.'
from generate_series(1, 12) as n
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 5. Guru pendamping terverifikasi boleh membaca rubrik kursus SMP
--    (rubrik yang sama dengan yang dilihat siswa). Kebijakan lama
--    (peserta kursus) tidak diubah; ini kebijakan tambahan khusus SMP.
--    Dilewati bila tabel guardian_teachers belum ada (091 belum jalan).
-- ---------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.guardian_teachers') is not null then
    execute $pol$
      drop policy if exists "assignment_rubrics_select_guardian_smp" on public.assignment_rubrics;
      create policy "assignment_rubrics_select_guardian_smp"
        on public.assignment_rubrics for select to authenticated
        using (
          exists (
            select 1
            from public.assignments a
            join public.lessons l on l.id = a.lesson_id
            join public.modules m on m.id = l.module_id
            join public.courses c on c.id = m.course_id
            where a.id = assignment_id
              and c.jenjang @> array['smp']::text[]
              and not (c.jenjang && array['sma', 'smk']::text[])
          )
          and exists (
            select 1 from public.guardian_teachers g
            where g.profile_id = auth.uid() and g.status = 'disetujui'
          )
        );
      drop policy if exists "rubric_criteria_select_guardian_smp" on public.rubric_criteria;
      create policy "rubric_criteria_select_guardian_smp"
        on public.rubric_criteria for select to authenticated
        using (
          exists (
            select 1
            from public.assignment_rubrics r
            join public.assignments a on a.id = r.assignment_id
            join public.lessons l on l.id = a.lesson_id
            join public.modules m on m.id = l.module_id
            join public.courses c on c.id = m.course_id
            where r.id = rubric_id
              and c.jenjang @> array['smp']::text[]
              and not (c.jenjang && array['sma', 'smk']::text[])
          )
          and exists (
            select 1 from public.guardian_teachers g
            where g.profile_id = auth.uid() and g.status = 'disetujui'
          )
        );
    $pol$;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 6. RPC sertifikat penyelesaian SMP.
--    Memakai sistem sertifikat kursus yang ada: tabel certificates
--    type='course', serial dari certificate_serial_counters, token
--    verifikasi, snapshot nama/program, dan audit log — pola yang sama
--    dengan issue_course_certificate() (036). Bedanya syaratnya:
--    kursus jenjang SMP murni + siswa terdaftar + SEMUA tugas kursus
--    terkumpul (termasuk proyek akhir). Tidak ada nilai persentase;
--    kolom score dibiarkan null. Pemanggil: admin atau mentor kursus.
-- ---------------------------------------------------------------------------
create or replace function public.issue_smp_completion_certificate(
  p_course_id uuid,
  p_user_id uuid
)
returns table (serial text, already_issued boolean)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_caller uuid := auth.uid();
  v_is_admin boolean := public.is_admin();
  v_is_teacher boolean := public.is_course_teacher(p_course_id);
  v_jenjang text[];
  v_enrolled boolean;
  v_existing record;
  v_total int := 0;
  v_submitted int := 0;
  v_final_total int := 0;
  v_final_submitted int := 0;
  v_seq int;
  v_serial text;
  v_year text := extract(year from now())::text;
  v_year_int int := extract(year from now())::int;
  v_token_hash text;
  v_recipient text;
  v_program text;
  v_cert_id uuid;
begin
  if v_caller is null then
    raise exception 'harus login untuk menerbitkan sertifikat';
  end if;
  if not v_is_admin and not v_is_teacher then
    raise exception 'hanya admin atau mentor kursus ini yang bisa menerbitkan sertifikat penyelesaian';
  end if;

  select c.jenjang, c.title into v_jenjang, v_program
  from public.courses c
  where c.id = p_course_id;
  if not found then
    raise exception 'kursus tidak ditemukan';
  end if;
  if v_jenjang is null
     or not (v_jenjang @> array['smp']::text[])
     or (v_jenjang && array['sma', 'smk']::text[]) then
    raise exception 'sertifikat penyelesaian ini hanya untuk kursus jenjang SMP';
  end if;

  select exists (
    select 1 from public.enrollments
    where course_id = p_course_id and user_id = p_user_id
  ) into v_enrolled;
  if not v_enrolled then
    raise exception 'siswa belum terdaftar di kursus ini';
  end if;

  select c.serial into v_existing
  from public.certificates c
  where c.course_id = p_course_id
    and c.user_id = p_user_id
    and c.type = 'course'
    and c.status = 'valid'
  limit 1;
  if found then
    return query select v_existing.serial, true;
    return;
  end if;

  select count(*) into v_total
  from public.assignments a
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course_id;

  select count(distinct a.id) into v_submitted
  from public.assignments a
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  join public.submissions s on s.assignment_id = a.id and s.user_id = p_user_id
  where m.course_id = p_course_id;

  select count(*) into v_final_total
  from public.assignments a
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course_id and a.kind = 'final_practice';

  select count(distinct a.id) into v_final_submitted
  from public.assignments a
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  join public.submissions s on s.assignment_id = a.id and s.user_id = p_user_id
  where m.course_id = p_course_id and a.kind = 'final_practice';

  if v_total = 0 or v_submitted < v_total
     or v_final_total = 0 or v_final_submitted < v_final_total then
    raise exception 'siswa belum menyelesaikan semua tugas (% dari % tugas terkumpul)',
      v_submitted, v_total;
  end if;

  v_token_hash := encode(digest(gen_random_bytes(32), 'sha256'), 'hex');
  select p.name into v_recipient from public.profiles p where p.id = p_user_id;

  v_serial := null;
  for i in 1..10 loop
    insert into public.certificate_serial_counters (prefix, year, last_n)
    values ('SVS-CRS', v_year_int, 1)
    on conflict (prefix, year) do update
      set last_n = public.certificate_serial_counters.last_n + 1
    returning last_n into v_seq;
    v_serial := 'SVS-CRS-' || v_year || '-' || lpad(v_seq::text, 4, '0');
    insert into public.certificates (
      user_id, course_id, type, serial, score,
      verification_token_hash, issued_by, recipient_name_snapshot, program_name
    )
    values (
      p_user_id, p_course_id, 'course', v_serial, null,
      v_token_hash, v_caller, v_recipient, v_program
    )
    on conflict on constraint certificates_serial_key do nothing
    returning id into v_cert_id;
    exit when found;
    v_serial := null;
  end loop;
  if v_serial is null then
    raise exception 'gagal membuat nomor serial sertifikat (bentrok berulang)';
  end if;

  perform log_certificate_audit(
    v_cert_id, 'issue', null, 'valid',
    'Sertifikat penyelesaian SMP diterbitkan; semua tugas terkumpul.'
  );
  return query select v_serial, false;
end;
$$;

grant execute on function public.issue_smp_completion_certificate(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Verifikasi setelah Run (jalankan terpisah, jangan ikut ter-apply):
--
--   select title, jenjang, access_mode, mentor_id from public.courses
--   where id = '10000000-0000-4000-8000-00000000000b';
--   -- harapan: Membuat Film Pertamaku, {smp}, sequential, mentor null
--   -- (tetapkan mentor sebelum siswa mulai)
--
--   select m.order_index, m.title, count(l.id) as pertemuan
--   from public.modules m
--   left join public.lessons l on l.module_id = m.id
--   where m.course_id = '10000000-0000-4000-8000-00000000000b'
--   group by m.order_index, m.title order by m.order_index;
--   -- harapan: 5 modul, pertemuan 2/2/3/2/3 = 12
--
--   select count(*) from public.assignments a
--   join public.lessons l on l.id = a.lesson_id
--   join public.modules m on m.id = l.module_id
--   where m.course_id = '10000000-0000-4000-8000-00000000000b';
--   -- harapan: 12 tugas (11 weekly + 1 final_practice)
--
--   select count(*) from public.rubric_criteria
--   where rubric_id = '45000000-0000-4000-8000-000000000b12';
--   -- harapan: 5 aspek rubrik proyek akhir
--
--   select count(*) from public.lesson_resources
--   where kind = 'video' and url is null
--     and lesson_id in (
--       select l.id from public.lessons l
--       join public.modules m on m.id = l.module_id
--       where m.course_id = '10000000-0000-4000-8000-00000000000b'
--     );
--   -- harapan: 12 slot video kosong menunggu video mentor
-- ---------------------------------------------------------------------------
