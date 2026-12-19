-- Migrasi 153: Materi Inti SINEVERSE buatan sendiri per pertemuan Sineas Muda
-- (poin kunci, contoh nyata, latihan cepat) + topik diskusi tiap pertemuan.
-- Label Buku ISBN dihapus di frontend; tautan luar jadi Video Pendukung /
-- Referensi Luar. Idempotent: baris inti lama dihapus dulu.
begin;
delete from public.lesson_resources where kind='reading' and title like 'Materi Inti SINEVERSE%';
insert into public.lesson_resources (lesson_id,kind,title,body) values ('30000000-0000-4000-8000-000000000001','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- SINEVERSE adalah ruang belajar film untuk pelajar, bukan lomba alat mahal
- HP yang kamu punya sudah cukup untuk mulai belajar gambar dan cerita
- Belajar berjalan bertahap: pahami dulu, praktik, lalu nilai hasilmu sendiri
- Karya orang lain dihormati, kritik disampaikan ke karyanya bukan ke orangnya

Contoh Nyata:
Di kelas, seorang siswa merekam kegiatan piket hanya dengan HP dan cahaya jendela. Hasilnya sederhana, tetapi penonton langsung paham siapa yang bekerja dan suasana kelasnya. Dari rekaman pendek itu ia tahu bagian mana yang perlu diperbaiki di pertemuan berikutnya.

Latihan Cepat:
10 menit: rekam video perkenalan 30 detik pakai kamera depan HP. Langkahnya: 1) bersihkan lensa, 2) hadapkan wajah ke jendela agar terang, 3) sebutkan nama, sekolah, dan satu jenis film yang kamu sukai, 4) tonton ulang dan catat satu hal yang sudah bagus dan satu hal yang mau diperbaiki.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '30000000-0000-4000-8000-000000000001','reading','Topik diskusi',$materi$Kalau hanya boleh merekam satu kegiatan di sekolahmu minggu ini, kegiatan apa yang kamu pilih dan kenapa kegiatan itu menarik untuk diceritakan?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='30000000-0000-4000-8000-000000000001' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000101','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Sinematografi adalah cara bercerita lewat gambar bergerak, bukan sekadar merekam
- Setiap pilihan gambar membawa makna: dekat terasa akrab, jauh terasa sepi atau luas
- Penonton membaca gambar dari urutan shot, bukan dari satu gambar saja
- Gambar yang baik menjawab tiga hal: siapa, di mana, dan sedang apa

Contoh Nyata:
Di kantin sekolah, shot lebar menunjukkan keramaian jam istirahat, lalu shot dekat ke tangan siswa yang menghitung uang receh menunjukkan ia sedang berhemat. Tanpa dialog pun penonton paham ceritanya. Urutan dua gambar itu sudah menjadi bahasa visual.

Latihan Cepat:
15 menit: buat cerita tanpa suara dalam 3 shot pakai HP, masing-masing 3 detik. Langkahnya: 1) shot lebar tempatnya, misalnya halaman rumah, 2) shot sedang orangnya melakukan kegiatan, 3) shot dekat benda penting, misalnya kunci atau buku, 4) putar berurutan dan tanya ke teman apakah ia paham ceritanya tanpa kamu jelaskan.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000101','reading','Topik diskusi',$materi$Menurutmu, gambar apa di lingkungan sekolah yang bisa bercerita banyak tanpa perlu kata-kata, dan makna apa yang dibaca penonton dari gambar itu?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000101' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000102','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Kamera HP, mirrorless, dan DSLR beda ukuran sensor dan kemudahan ganti lensa
- Sensor lebih besar menangkap cahaya lebih baik, gambar malam lebih bersih
- Lensa wide melihat area luas, lensa tele mendekatkan benda jauh tapi sempit
- Resolusi 1080p sudah cukup tajam untuk belajar, 4K lebih berat di memori dan edit

Contoh Nyata:
Di lapangan sekolah, kamera utama HP dengan lensa wide bisa menangkap seluruh barisan upacara dari dekat. Saat pindah ke lensa ultra-wide, tiang bendera di tepi gambar terlihat melengkung. Itu bukan rusak, memang ciri lensa sangat lebar.

Latihan Cepat:
15 menit: berdiri di satu titik di rumah atau sekolah, jangan berpindah. Langkahnya: 1) foto atau rekam 3 detik dengan lensa ultra-wide bila ada, 2) ulangi dengan lensa utama 1x, 3) ulangi dengan zoom 2x atau 3x, 4) bandingkan mana yang paling luas, mana yang benda jauhnya paling besar, dan mana yang paling tajam.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000102','reading','Topik diskusi',$materi$Untuk merekam kegiatan di kelas yang sempit, kamu pilih lensa wide atau zoom, dan apa alasanmu berdasarkan hasil latihanmu?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000102' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000103','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Exposure adalah terang-gelap gambar, diatur ISO, aperture, dan shutter speed
- ISO tinggi membuat gambar terang tapi muncul noise atau bintik kasar
- Aperture besar, angka f kecil, cahaya masuk banyak dan latar lebih blur
- Shutter speed lambat membuat gerakan blur, cepat membekukan gerakan

Contoh Nyata:
Di ruang kelas sore hari, HP menaikkan ISO sendiri sehingga wajah teman terlihat terang tetapi gambarnya berbintik. Saat siswa pindah dekat jendela, cahaya cukup, ISO turun, dan gambar jadi lebih bersih. Terang saja tidak cukup, kualitas cahayanya juga penting.

Latihan Cepat:
15 menit: buka mode Pro atau manual di kamera HP bila ada. Langkahnya: 1) rekam kipas angin atau tangan yang bergerak cepat dengan shutter 1/30, 2) ulangi dengan shutter 1/500, 3) rekam sudut ruangan gelap dengan ISO 100 lalu ISO 1600, 4) catat mana yang blur, mana yang beku, dan mana yang paling berbintik.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000103','reading','Topik diskusi',$materi$Saat merekam teman berlari di lapangan sore hari gambarnya blur, pengaturan mana yang kamu ubah duluan dan kenapa?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000103' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000104','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- White balance menjaga warna putih tetap putih di bawah lampu kuning atau matahari
- Fokus menentukan bagian mana yang tajam, ketuk layar untuk mengunci fokus di HP
- Depth of field adalah luas area tajam dari depan sampai belakang subjek
- Subjek dekat kamera dan latar jauh membuat latar lebih blur dan subjek menonjol

Contoh Nyata:
Di dapur rumah berlampu kuning, kertas putih terlihat kekuningan di rekaman HP. Setelah white balance diatur ke mode lampu pijar, kertas kembali putih dan warna kulit lebih wajar. Di shot yang sama, fokus dikunci ke wajah agar tidak berpindah ke panci di belakang.

Latihan Cepat:
15 menit: letakkan buku di meja dekat jendela. Langkahnya: 1) rekam kertas putih di bawah lampu ruangan dengan white balance otomatis, lalu mode lampu pijar dan mode matahari, bandingkan warnanya, 2) ketuk buku untuk fokus lalu dekatkan HP sampai latar blur, 3) jauhkan HP dan zoom, amati latar yang jadi lebih tajam.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000104','reading','Topik diskusi',$materi$Kenapa wajah bisa terlihat terlalu kuning atau terlalu biru di video, dan bagaimana cara memperbaikinya sebelum merekam?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000104' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000105','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Wide shot menunjukkan tempat dan posisi subjek, cocok untuk pembuka adegan
- Medium shot memotong sekitar pinggang ke atas, enak untuk dialog dan kegiatan
- Close-up memotong wajah atau benda kecil, menonjolkan emosi dan detail
- Ganti ukuran shot agar penonton tidak bosan dan cerita makin jelas

Contoh Nyata:
Di perpustakaan sekolah, wide shot memperlihatkan rak buku dan meja baca, medium shot menunjukkan siswa membuka buku, lalu close-up ke matanya yang kaget membaca halaman tertentu. Tiga shot itu membuat penonton paham tempat, kegiatan, dan perasaan tokoh.

Latihan Cepat:
15 menit: rekam satu kegiatan sederhana, misalnya membuat teh di rumah, dalam 3 shot. Langkahnya: 1) wide shot dapur 4 detik, 2) medium shot badanmu menuang air 4 detik, 3) close-up gelas dan uapnya 4 detik, 4) susun berurutan dan periksa apakah ceritanya mengalir tanpa lompatan aneh.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000105','reading','Topik diskusi',$materi$Untuk adegan teman yang sedih menerima kabar buruk, shot apa yang paling kuat menurutmu dan kapan close-up sebaiknya dipakai?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000105' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000101','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Angle sejajar mata terasa netral, dari bawah membuat subjek terlihat berkuasa
- Angle dari atas membuat subjek terlihat kecil, lemah, atau sedang diawasi
- Pan dan tilt menggerakkan kamera memutar, tracking mengikuti subjek berjalan
- Gerakan kamera harus punya alasan, bukan bergerak terus tanpa tujuan

Contoh Nyata:
Di tangga sekolah, ketua OSIS direkam dari bawah sehingga terlihat tegas saat memberi pengumuman. Sebaliknya, siswa yang terlambat direkam dari atas tangga sehingga terlihat kecil dan cemas. Tempatnya sama, sudut kameranya mengubah rasa adegan.

Latihan Cepat:
20 menit: rekam teman berjalan di koridor atau halaman rumah. Langkahnya: 1) shot diam sejajar mata, 2) shot dari bawah dekat lantai, 3) shot dari atas, misalnya dari tangga, 4) shot tracking mengikuti dari samping sambil berjalan pelan dengan lutut sedikit ditekuk agar tidak goyang, lalu bandingkan rasa tiap shot.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000101','reading','Topik diskusi',$materi$Gerakan kamera seperti apa yang membuatmu merasa ikut tegang atau ikut sedih dalam sebuah adegan, dan kenapa gerakan itu bekerja?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000101' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000102','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Rule of thirds: letakkan subjek di garis atau titik sepertiga, bukan selalu di tengah
- Leading lines adalah garis nyata seperti jalan atau pagar yang menuntun mata ke subjek
- Framing memakai pintu, jendela, atau daun sebagai bingkai di dalam gambar
- Sisakan ruang di arah pandang atau arah gerak subjek agar gambar terasa lega

Contoh Nyata:
Di koridor sekolah, garis lantai dan deretan loker membentuk leading lines menuju siswa di ujung koridor. Siswa itu diletakkan di sepertiga kanan gambar, bukan di tengah. Mata penonton otomatis berjalan mengikuti garis menuju tokohnya.

Latihan Cepat:
15 menit: aktifkan garis kisi atau grid di kamera HP. Langkahnya: 1) foto teman di titik sepertiga dengan ruang kosong di arah pandangnya, 2) foto lorong atau jalan dengan garis menuju subjek, 3) foto subjek lewat bingkai pintu atau jendela, 4) pilih satu yang paling enak dilihat dan jelaskan alasannya dalam dua kalimat.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000102','reading','Topik diskusi',$materi$Kapan subjek justru lebih baik diletakkan tepat di tengah gambar, dan apa efeknya ke penonton?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000102' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000103','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Cahaya menentukan suasana: lembut terasa tenang, keras terasa tegang atau terik
- Cahaya dari samping memberi bentuk dan bayangan di wajah, dari depan terasa datar
- Jendela adalah sumber cahaya gratis terbaik, tirai tipis membuatnya lebih lembut
- Hindari subjek membelakangi matahari kecuali memang ingin siluet

Contoh Nyata:
Di ruang kelas pagi hari, siswa yang duduk menyamping ke jendela wajahnya terang sebelah dan berbayang sebelah, terlihat berdimensi. Temannya yang membelakangi jendela wajahnya gelap karena kamera menyesuaikan terang latar. Pindah posisi duduk saja sudah memperbaiki gambar.

Latihan Cepat:
15 menit: rekam wajah teman atau dirimu di dekat jendela rumah. Langkahnya: 1) hadap jendela, 2) menyamping ke jendela, 3) membelakangi jendela, 4) ulangi posisi menyamping dengan tirai tipis ditutup, lalu bandingkan mana yang paling lembut dan mana yang jadi siluet.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000103','reading','Topik diskusi',$materi$Kalau harus merekam di kelas siang hari yang cahayanya keras, apa yang kamu lakukan agar wajah tokoh tetap enak dilihat?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000103' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000104','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Satu adegan sederhana bisa diceritakan lengkap hanya dengan gabungan shot dasar
- Ambil shot lebih lama dari kebutuhan, beri jeda satu detik di awal dan akhir
- Jaga arah gerak dan posisi subjek konsisten antarshot agar tidak membingungkan
- Rekam ulang shot yang goyang atau fokusnya lari, jangan berharap diperbaiki di edit

Contoh Nyata:
Di halaman sekolah, adegan siswa mengambil sepeda diceritakan lewat wide shot parkiran, medium shot membuka kunci, close-up tangan memutar kunci, lalu shot mengikuti sepeda keluar gerbang. Tidak ada dialog, tetapi awal sampai akhir adegan terbaca jelas.

Latihan Cepat:
20 menit: pilih kegiatan 1 menit di rumah, misalnya menyiram tanaman. Langkahnya: 1) tulis daftar 5 shot sebelum merekam, 2) rekam wide, medium, close-up, angle dari atas atau bawah, dan satu shot bergerak, 3) tiap shot minimal 5 detik, 4) tonton berurutan dan tandai shot yang paling lemah untuk direkam ulang.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000104','reading','Topik diskusi',$materi$Dari praktikmu, shot mana yang paling sulit dibuat rapi pakai HP dan cara apa yang akhirnya berhasil untukmu?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000104' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000105','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Evaluasi mulai dari pertanyaan: apakah penonton paham siapa, di mana, dan sedang apa
- Periksa teknisnya: fokus tajam, exposure pas, warna wajar, gambar tidak goyang
- Periksa ceritanya: urutan shot masuk akal dan emosi adegan sampai ke penonton
- Kritik yang berguna menyebut bagian spesifik dan memberi saran perbaikan nyata

Contoh Nyata:
Sebuah video kegiatan ekskul di sekolah gambarnya tajam, tetapi semua shot diambil dari jauh sehingga ekspresi siswa tidak terlihat. Setelah dianalisis, kesimpulannya bukan alatnya kurang bagus, melainkan kurang close-up. Perbaikan berikutnya jadi jelas dan bisa langsung dipraktikkan.

Latihan Cepat:
15 menit: putar hasil praktik pertemuan sebelumnya tanpa suara. Langkahnya: 1) nilai tiap shot dengan tiga pertanyaan, paham ceritanya, fokus dan terang pas, komposisi enak, 2) tulis satu kekuatan dan satu kelemahan paling jelas, 3) rekam ulang satu shot terlemah dengan perbaikanmu, 4) bandingkan sebelum dan sesudahnya.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000105','reading','Topik diskusi',$materi$Menurutmu, mana yang lebih mengganggu penonton: gambar agak gelap tetapi ceritanya jelas, atau gambar sangat tajam tetapi ceritanya membingungkan? Jelaskan alasanmu.$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000105' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('30000000-0000-4000-8000-000000000002','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Skenario adalah panduan tertulis film: siapa, di mana, melakukan apa, dan berkata apa
- Penulis skenario menulis gambar yang bisa difilmkan, bukan isi pikiran tokoh
- Di course ini kamu belajar dari ide sampai revisi skenario film pendek
- Satu halaman skenario kira-kira sama dengan satu menit film

Contoh Nyata:
Tulisan novel berbunyi, 'Rina merasa sedih karena ditinggal sahabatnya.' Di skenario, rasa itu diubah jadi tindakan yang terlihat: Rina menatap kursi kosong di sebelahnya, lalu memasukkan dua bekal ke tasnya dan berjalan pulang sendiri. Penonton memahami kesedihan tanpa perlu dijelaskan.

Latihan Cepat:
Latihan 10 menit: 1) Tulis satu kalimat tentang perasaan tokoh, misalnya 'Dimas gugup sebelum tampil'. 2) Ubah jadi tiga tindakan yang bisa dilihat kamera, tanpa menyebut kata gugup. 3) Baca ulang dan pastikan orang lain bisa menebak perasaannya hanya dari tindakan itu.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '30000000-0000-4000-8000-000000000002','reading','Topik diskusi',$materi$Film pendek apa yang pernah kamu tonton dan adegan apa yang paling kamu ingat? Menurutmu, apa yang membuat adegan itu mudah diingat?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='30000000-0000-4000-8000-000000000002' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000201','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Ide adalah benih cerita, bisa dari pengalaman, pengamatan, atau pertanyaan 'bagaimana jika'
- Tema adalah gagasan besar di balik cerita, misalnya kejujuran, keberanian, atau persahabatan
- Premis adalah ide yang sudah dirumuskan jadi satu kalimat sebab-akibat yang jelas
- Premis yang kuat punya tokoh, tujuan, dan hambatan

Contoh Nyata:
Ide: seorang siswa menemukan dompet di kantin. Temanya: kejujuran saat tidak ada yang melihat. Premisnya: seorang siswa yang sedang butuh uang untuk ongkos pulang menemukan dompet berisi uang, lalu harus memilih mengembalikannya atau memakainya. Pilihan sulit itulah yang membuat cerita bergerak.

Latihan Cepat:
Latihan 15 menit: 1) Tulis tiga ide dari kejadian di sekolah atau rumahmu. 2) Untuk tiap ide, tulis temanya dalam satu kata atau frasa pendek. 3) Pilih satu ide, lalu tulis premisnya dalam satu kalimat yang memuat tokoh, tujuan, dan hambatan.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000201','reading','Topik diskusi',$materi$Dari premis yang kamu buat, hambatan apa yang menurutmu paling membuat tokohmu sulit mencapai tujuannya? Jelaskan alasannya.$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000201' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000202','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Logline adalah ringkasan cerita dalam satu sampai dua kalimat
- Logline yang baik menyebut tokoh, tujuan, hambatan, dan taruhan jika gagal
- Sinopsis adalah ringkasan alur dari awal sampai akhir, termasuk akhir cerita
- Sinopsis tidak menyembunyikan akhir, berbeda dengan teks promosi film

Contoh Nyata:
Logline: 'Seorang siswi pemalu harus memenangkan lomba pidato antarsekolah untuk mempertahankan beasiswanya, padahal ia selalu panik bicara di depan orang banyak.' Sinopsisnya lalu menceritakan urutannya: ia gagal di latihan pertama, berlatih bersama guru, hampir menyerah, lalu tampil dan berhasil meski suaranya sempat bergetar.

Latihan Cepat:
Latihan 15 menit: 1) Ambil premis dari pertemuan sebelumnya. 2) Tulis logline maksimal dua kalimat, cek apakah tokoh, tujuan, dan hambatan sudah ada. 3) Tulis sinopsis lima sampai tujuh kalimat yang menceritakan awal, masalah, usaha tokoh, dan akhir cerita.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000202','reading','Topik diskusi',$materi$Bagikan logline buatanmu. Bagian mana yang paling membuat temanmu penasaran, dan bagian mana yang masih terasa kurang jelas?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000202' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000203','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Awal memperkenalkan tokoh, dunia cerita, dan masalah yang akan dihadapi
- Tengah berisi usaha tokoh menyelesaikan masalah yang makin sulit
- Akhir berisi penyelesaian: tokoh berhasil, gagal, atau berubah
- Setiap bagian harus terhubung sebab-akibat, bukan kejadian acak

Contoh Nyata:
Awal: Bima ingin masuk tim futsal sekolah tetapi selalu ditolak karena dianggap kecil. Tengah: ia berlatih diam-diam setiap pagi, sempat cedera, dan hampir berhenti. Akhir: ia membuktikan diri di seleksi terakhir dan diterima, bukan karena badannya berubah, tetapi karena ketekunannya terlihat.

Latihan Cepat:
Latihan 15 menit: 1) Gambar tiga kotak berlabel Awal, Tengah, Akhir. 2) Isi tiap kotak dengan dua kejadian utama ceritamu. 3) Periksa hubungan sebab-akibatnya: apakah kejadian di tengah muncul karena keputusan di awal, dan akhir muncul karena usaha di tengah?$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000203','reading','Topik diskusi',$materi$Menurutmu, mengapa bagian tengah cerita sering terasa paling sulit ditulis? Hambatan apa yang bisa kamu tambahkan agar tengah ceritamu tidak datar?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000203' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000204','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Babak 1 (setup): tokoh dikenalkan, lalu kejadian pemicu mengubah hidupnya
- Babak 2 (konfrontasi): tokoh mengejar tujuan dan menghadapi hambatan yang naik
- Titik tengah adalah momen besar yang mengubah arah usaha tokoh
- Babak 3 (resolusi): klimaks dan penyelesaian, tokoh menghadapi ujian terakhir

Contoh Nyata:
Babak 1: Sari menemukan surat lama milik ibunya yang belum pernah terkirim. Babak 2: ia mencari alamat tujuan surat itu, ditolak di beberapa tempat, dan di titik tengah mengetahui penerima surat sudah pindah kota. Babak 3: ia memutuskan mengantar surat itu sendiri dan akhirnya bertemu penerima yang ternyata sahabat lama ibunya.

Latihan Cepat:
Latihan 20 menit: 1) Bagi sinopsismu jadi tiga babak. 2) Tulis kejadian pemicu di akhir babak 1 dan klimaks di babak 3. 3) Tambahkan satu titik tengah yang membuat masalah tokoh berubah jadi lebih besar atau berbeda dari sebelumnya.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000204','reading','Topik diskusi',$materi$Di ceritamu, kejadian apa yang kamu pilih sebagai kejadian pemicu? Mengapa kejadian itu membuat tokohmu tidak bisa kembali ke kehidupan semula?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000204' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000205','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Karakter adalah tokohnya, karakterisasi adalah cara sifat tokoh ditunjukkan
- Sifat tokoh ditunjukkan lewat tindakan, pilihan, dan cara bicara, bukan label
- Tokoh yang menarik punya kelebihan sekaligus kekurangan
- Berikan tokoh kebiasaan kecil yang khas agar mudah diingat penonton

Contoh Nyata:
Menulis 'Raka orangnya pelit' kurang kuat. Lebih hidup jika ditunjukkan: Raka selalu menghitung uang kembalian dua kali, membawa botol minum sendiri agar tidak membeli air, dan menawarkan permen hanya jika tinggal satu. Penonton menyimpulkan sendiri sifatnya dari tindakannya.

Latihan Cepat:
Latihan 15 menit: 1) Tulis nama tokoh utamamu, usia, dan satu kelebihan serta satu kekurangan. 2) Tulis tiga tindakan kecil yang menunjukkan kekurangan itu. 3) Tambahkan satu kebiasaan khas, misalnya selalu merapikan meja sebelum bicara serius.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000205','reading','Topik diskusi',$materi$Kekurangan apa yang kamu berikan pada tokoh utamamu, dan bagaimana kekurangan itu bisa menimbulkan masalah dalam cerita?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000205' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000201','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Tujuan adalah hal yang ingin dicapai tokoh, harus jelas dan bisa dilihat hasilnya
- Motivasi adalah alasan dalam hati mengapa tujuan itu penting bagi tokoh
- Konflik muncul saat tujuan tokoh terhalang orang lain, keadaan, atau dirinya sendiri
- Konflik yang kuat membuat tokoh harus memilih antara dua hal yang sama-sama penting

Contoh Nyata:
Tujuan Nadia: lolos audisi tari tingkat kota. Motivasinya: ia ingin membuktikan pada ayahnya bahwa menari bukan buang waktu. Konfliknya: jadwal audisi bersamaan dengan ujian susulan yang menentukan kenaikan kelasnya, sehingga ia harus memilih salah satu dan menanggung akibatnya.

Latihan Cepat:
Latihan 15 menit: 1) Tulis tujuan tokohmu dalam satu kalimat yang hasilnya bisa dilihat. 2) Tulis motivasinya: apa yang hilang jika ia gagal? 3) Tulis tiga hambatan, masing-masing dari orang lain, keadaan, dan sifat tokoh itu sendiri.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000201','reading','Topik diskusi',$materi$Menurutmu, konflik dari diri sendiri atau dari orang lain yang lebih menarik untuk film pendek? Berikan alasan dari ceritamu sendiri.$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000201' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000202','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Dialog yang baik terdengar alami dan sesuai usia serta sifat tokoh
- Subteks adalah maksud tersembunyi di balik kata-kata yang diucapkan
- Hindari dialog yang menjelaskan semua hal yang sudah terlihat di gambar
- Setiap dialog sebaiknya menggerakkan cerita atau menunjukkan sifat tokoh

Contoh Nyata:
Seorang ibu berkata, 'Makanannya sudah dingin,' sambil menatap piring anaknya yang baru pulang tengah malam. Kata-katanya tentang makanan, tetapi subteksnya adalah kekhawatiran dan teguran. Penonton merasakan maksud itu tanpa ibu harus berkata, 'Ibu khawatir padamu.'

Latihan Cepat:
Latihan 15 menit: 1) Tulis dialog langsung, misalnya tokoh berkata 'Aku marah padamu karena kamu terlambat.' 2) Tulis ulang tanpa kata marah dan tanpa menyebut keterlambatan secara langsung. 3) Baca keras-keras, cek apakah maksudnya tetap terasa.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000202','reading','Topik diskusi',$materi$Tulis satu contoh dialog bersubteks buatanmu, lalu jelaskan maksud tersembunyi di balik kata-kata tokoh tersebut.$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000202' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000203','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Judul adegan ditulis: INT. atau EXT., lokasi, lalu waktu, contoh INT. KELAS - SIANG
- Deskripsi adegan ditulis singkat, hanya hal yang terlihat dan terdengar
- Nama tokoh ditulis dengan huruf kapital di tengah sebelum dialognya
- Gunakan huruf Courier ukuran 12 agar satu halaman mendekati satu menit film

Contoh Nyata:
Contoh format: 'INT. PERPUSTAKAAN SEKOLAH - SORE' lalu deskripsi 'Laras menyusuri rak buku. Ia berhenti saat melihat buku bersampul biru.' Kemudian nama tokoh 'LARAS' dan dialognya di bawahnya, 'Akhirnya ketemu juga.' Urutan ini membuat tim produksi mudah membayangkan adegannya.

Latihan Cepat:
Latihan 15 menit: 1) Pilih satu adegan pendek dari ceritamu. 2) Tulis judul adegannya dengan format INT./EXT., lokasi, dan waktu. 3) Tulis deskripsi maksimal tiga kalimat dan dialog dua tokoh, masing-masing maksimal dua baris.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000203','reading','Topik diskusi',$materi$Bagian format skenario apa yang menurutmu paling mudah salah tulis? Bagaimana caramu mengingat aturan yang benar?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000203' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000204','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Film pendek fokus pada satu tokoh, satu tujuan, dan satu konflik utama
- Batasi lokasi dan jumlah tokoh agar film realistis dibuat dengan alat sederhana
- Masuklah ke adegan secepat mungkin dan keluar sebelum adegan terasa bertele-tele
- Akhir film pendek sebaiknya memberi kesan kuat, bukan menjelaskan segalanya

Contoh Nyata:
Skenario lima halaman tentang siswa yang ingin meminta maaf pada temannya cukup memakai dua lokasi: koridor sekolah dan kantin. Adegan dibuka langsung saat ia melihat temannya dari jauh, bukan dari ia bangun pagi dan berangkat sekolah. Cerita ditutup saat ia berani duduk di meja yang sama, tanpa perlu dialog panjang.

Latihan Cepat:
Latihan 20 menit: 1) Tulis daftar adegan film pendekmu, maksimal enam adegan. 2) Untuk tiap adegan, tulis lokasi dan tujuan adegan dalam satu kalimat. 3) Hapus adegan yang tujuannya sama dengan adegan lain, lalu mulai tulis adegan pertama.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000204','reading','Topik diskusi',$materi$Berapa lokasi dan tokoh yang ada di skenario film pendekmu? Apakah jumlah itu realistis untuk dibuat bersama teman-temanmu?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000204' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000205','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Revisi dimulai dari masalah terbesar: alur dan konflik, baru dialog dan ejaan
- Baca skenario keras-keras untuk menemukan dialog yang kaku
- Minta teman membaca dan tanyakan bagian mana yang membingungkan
- Simpan tiap versi revisi agar perubahan bisa dibandingkan

Contoh Nyata:
Draf pertama bercerita tentang siswa yang kehilangan kunci motor, tetapi masalah selesai hanya dalam dua adegan. Saat revisi, penulis menambahkan batas waktu: ujian dimulai 30 menit lagi dan kunci ternyata tertinggal di rumah teman. Tambahan itu membuat usaha tokoh terasa mendesak dan akhir cerita lebih menegangkan.

Latihan Cepat:
Latihan 20 menit: 1) Baca ulang skenariomu dan tandai tiga bagian yang paling lemah. 2) Perbaiki satu masalah alur terlebih dahulu, misalnya hambatan yang terlalu mudah dilewati. 3) Baca dialog keras-keras dan potong kalimat yang tidak mengubah apa pun dalam cerita.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000205','reading','Topik diskusi',$materi$Bagian apa dari skenariomu yang paling banyak berubah setelah revisi? Apa yang membuatmu memutuskan mengubah bagian itu?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000205' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('30000000-0000-4000-8000-000000000003','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Storyboard adalah rencana gambar sebelum syuting, bukan hasil akhir film
- Di course ini kamu belajar dari membaca skenario sampai presentasi panel
- Alat cukup kertas, pensil, penggaris, dan HP untuk foto atau aplikasi gambar
- Gambar tidak harus bagus, yang penting posisi kamera dan aksi terbaca jelas

Contoh Nyata:
Siswa yang langsung syuting adegan kejar-kejaran di koridor sering mengulang karena pemain masuk dari arah berbeda tiap take. Dengan 6 panel sederhana di kertas, arah lari, posisi kamera, dan titik berhenti sudah disepakati sebelum HP dinyalakan.

Latihan Cepat:
10 menit: siapkan kertas dan pensil. Gambar 3 kotak berurutan ukuran sama. Isi kotak 1 siswa membuka pintu kelas, kotak 2 siswa melihat meja kosong, kotak 3 siswa duduk dan membuka buku. Di bawah tiap kotak tulis satu kalimat aksi.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '30000000-0000-4000-8000-000000000003','reading','Topik diskusi',$materi$Menurutmu, masalah apa yang paling sering terjadi saat syuting tanpa rencana gambar terlebih dahulu?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='30000000-0000-4000-8000-000000000003' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000301','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Storyboard adalah urutan panel gambar yang mewakili tiap shot dalam film
- Fungsinya menyamakan bayangan sutradara, pemain, dan kameramen sebelum syuting
- Storyboard membantu menghitung kebutuhan lokasi, properti, dan waktu syuting
- Panel yang baik menunjukkan siapa di mana, kamera dari mana, dan aksi apa

Contoh Nyata:
Untuk adegan siswa terlambat masuk kelas, panel 1 menunjukkan gerbang sekolah dari jauh, panel 2 kaki berlari di tangga, panel 3 wajah mengetuk pintu. Kru langsung tahu butuh tiga lokasi dan tidak perlu menebak urutan gambar saat syuting.

Latihan Cepat:
15 menit: pilih satu kegiatan pagi, misalnya sarapan sebelum sekolah. Buat 4 panel di kertas. Tulis nomor panel, gambar aksi utamanya, lalu di bawahnya tulis lokasi dan properti yang dibutuhkan pada panel itu.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000301','reading','Topik diskusi',$materi$Jika storyboard sudah dibuat, apakah sutradara masih boleh mengubah shot saat syuting? Kapan perubahan itu masuk akal?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000301' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000302','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Satu adegan biasanya satu lokasi dan satu waktu yang berkesinambungan
- Tandai kalimat aksi yang bisa dilihat kamera, pisahkan dari dialog panjang
- Catat tokoh yang masuk, keluar, dan benda penting yang harus muncul
- Urutkan kejadian menjadi awal, masalah, dan akhir adegan sebelum menggambar

Contoh Nyata:
Skenario berbunyi: Rina masuk perpustakaan, mencari buku di rak, lalu terkejut karena bukunya sudah dipinjam Dimas. Kalimat itu dipecah jadi tiga kejadian visual: masuk, mencari, dan reaksi terkejut, bukan satu panel penuh tulisan.

Latihan Cepat:
15 menit: baca skenario pendek 5-8 baris dari mentor atau buat sendiri. Garis bawahi kata kerja yang terlihat, misalnya masuk, mengambil, menoleh. Kelompokkan garis bawah itu menjadi maksimal 5 kejadian berurutan dan beri nomor.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000302','reading','Topik diskusi',$materi$Bagian skenario seperti apa yang sulit diubah menjadi gambar, dan bagaimana cara menunjukkannya lewat aksi tokoh?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000302' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000303','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Long shot menunjukkan lokasi dan posisi tokoh, medium shot menunjukkan aksi tubuh
- Close-up menekankan wajah atau benda penting agar penonton fokus
- Angle sejajar mata terasa netral, angle rendah membuat tokoh terlihat berkuasa
- Angle tinggi membuat tokoh terlihat kecil, lemah, atau tertekan

Contoh Nyata:
Adegan ketua OSIS berpidato bisa dibuka long shot aula, dilanjut medium shot saat ia berbicara, lalu close-up wajah siswa yang terharu. Jika kamera ditaruh rendah menghadap ketua OSIS, ia terlihat lebih tegas dan berwibawa.

Latihan Cepat:
20 menit: ambil satu adegan dua orang berbicara di kantin. Tentukan 4 shot di kertas: satu long shot, satu medium shot, satu close-up, dan satu angle tinggi atau rendah. Tulis alasan memilih tiap shot dalam satu kalimat pendek.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000303','reading','Topik diskusi',$materi$Mengapa close-up yang dipakai terus-menerus bisa membuat penonton bingung tentang lokasi dan posisi tokoh?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000303' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000304','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Pakai rasio kotak yang sama dengan video, misalnya 16:9 untuk film mendatar
- Gambar tokoh sebagai bentuk sederhana, beri tanda arah hadap dan arah gerak
- Tulis di bawah panel: nomor, jenis shot, aksi, dialog singkat, dan suara
- Beri panah untuk gerakan tokoh dan panah berbeda untuk gerakan kamera

Contoh Nyata:
Panel adegan siswa naik sepeda cukup digambar lingkaran roda dan garis tubuh miring ke depan. Panah lurus ke kanan menunjukkan sepeda bergerak ke kanan, sedangkan tulisan di bawahnya berbunyi: medium shot, bel sepeda bunyi dua kali.

Latihan Cepat:
20 menit: gambar 4 panel ukuran sama di satu kertas. Pakai tokoh stik sederhana untuk adegan mengambil bola lalu melemparnya. Tambahkan panah gerak, nomor panel, dan keterangan shot serta suara di bawah tiap panel.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000304','reading','Topik diskusi',$materi$Detail gambar apa yang wajib ada di panel agar orang lain bisa syuting tanpa bertanya lagi kepadamu?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000304' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000305','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Bagi panel menjadi tiga bagian, letakkan tokoh penting di garis sepertiga
- Beri ruang kosong di depan arah pandang atau arah gerak tokoh
- Hindari kepala terpotong dan benda mengganggu tepat di belakang kepala
- Pergerakan tokoh yang jelas membuat mata penonton mengikuti cerita

Contoh Nyata:
Tokoh yang berjalan ke kanan lebih enak dilihat jika ia berada di sisi kiri panel dan ada ruang kosong di depannya. Jika ia menempel di tepi kanan, penonton merasa ia akan segera keluar frame dan gerakannya terasa sempit.

Latihan Cepat:
15 menit: gambar panel yang sama dua kali, tokoh berdiri menatap jendela. Versi pertama tokoh tepat di tengah, versi kedua tokoh di garis sepertiga dengan ruang kosong ke arah pandangnya. Bandingkan dan tulis versi mana yang lebih enak dilihat beserta alasannya.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000305','reading','Topik diskusi',$materi$Kapan komposisi tokoh tepat di tengah justru bisa terasa kuat dan disengaja, bukan kesalahan?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000305' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000301','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Camera direction adalah petunjuk gerak kamera: diam, pan, tilt, dolly, atau handheld
- Pan bergerak ke kiri-kanan, tilt ke atas-bawah, dolly kamera maju atau mundur
- Continuity menjaga arah gerak, posisi benda, dan pakaian tetap nyambung antarshot
- Jaga garis 180 derajat agar tokoh tidak tiba-tiba bertukar sisi di layar

Contoh Nyata:
Dua siswa berhadapan: Rina selalu di kiri layar dan Dimas di kanan pada shot bergantian. Jika kamera menyeberang garis khayal di antara mereka, posisi keduanya terbalik dan penonton mengira mereka bertukar tempat.

Latihan Cepat:
20 menit: buat 3 panel percakapan dua orang. Tulis arah kamera di tiap panel, misalnya diam, pan kanan, atau tilt atas. Periksa tokoh yang sama tetap di sisi layar yang sama dan benda di meja tidak berpindah tempat.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000301','reading','Topik diskusi',$materi$Kesalahan continuity apa yang paling mudah ketahuan penonton, misalnya gelas berpindah atau arah jalan terbalik?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000301' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000302','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Shot list adalah daftar semua shot: nomor, jenis shot, aksi, dan lokasi
- Shooting breakdown mengelompokkan shot menurut lokasi, tokoh, dan properti
- Shot di lokasi yang sama sebaiknya diambil berurutan agar hemat waktu
- Tandai shot wajib dan shot cadangan jika waktu syuting terbatas

Contoh Nyata:
Storyboard 12 panel ternyata memakai dua lokasi: kelas dan lapangan. Breakdown menunjukkan 8 shot di kelas diambil pagi hari sekaligus, lalu 4 shot lapangan setelahnya, sehingga pemain tidak bolak-balik pindah tempat dan ganti properti.

Latihan Cepat:
15 menit: ambil storyboard 4-6 panel yang sudah kamu buat. Buat tabel shot list berisi nomor, jenis shot, aksi, lokasi, dan properti. Lingkari shot yang bisa diambil berurutan di lokasi yang sama.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000302','reading','Topik diskusi',$materi$Jika waktu syuting tinggal separuh, shot mana yang kamu pertahankan dan shot mana yang kamu gabung atau hapus?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000302' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000303','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Storyboard digital bisa dibuat dengan aplikasi gambar atau foto panel kertas di HP
- Foto panel kertas dari atas dengan cahaya rata agar tulisan terbaca
- Simpan file dengan nama urut, misalnya panel-01, panel-02, panel-03
- Bagikan satu file urut ke kru sebelum syuting, bukan foto acak di chat

Contoh Nyata:
Panel kertas difoto satu per satu memakai HP, lalu disusun berurutan dalam satu dokumen. Saat di lokasi, kameramen cukup membuka dokumen itu dan mencocokkan nomor panel dengan shot list tanpa mencari kertas yang tertinggal di kelas.

Latihan Cepat:
15 menit: foto 4 panel kertasmu dari atas memakai HP. Periksa tiap foto tidak miring dan tulisannya terbaca. Ganti nama atau urutkan foto menjadi panel-01 sampai panel-04, lalu susun dalam satu folder atau dokumen.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000303','reading','Topik diskusi',$materi$Apa kelebihan dan kekurangan storyboard kertas dibanding storyboard digital saat syuting di luar ruangan?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000303' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000304','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Mulai dari memecah skenario menjadi kejadian, baru menentukan shot tiap kejadian
- Satu panel mewakili satu shot, jangan memasukkan dua lokasi dalam satu panel
- Periksa urutan panel tanpa membaca skenario: cerita harus tetap terbaca
- Minta teman membaca panelmu dan menebak ceritanya sebagai uji kejelasan

Contoh Nyata:
Skenario satu halaman tentang siswa kehilangan kunci motor di parkiran dipecah menjadi 8 panel: tiba di parkiran, meraba saku kosong, mencari di bawah motor, bertanya ke satpam, lalu menemukan kunci di dekat pos. Tanpa dialog pun urutan masalah dan penyelesaiannya jelas.

Latihan Cepat:
20 menit: pakai skenario pendek 8-10 baris. Pecah menjadi 6-8 kejadian, gambar satu panel untuk tiap kejadian lengkap dengan jenis shot dan keterangan aksi. Tukar dengan teman dan minta ia menceritakan ulang isi panelmu.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000304','reading','Topik diskusi',$materi$Bagian mana dari skenariomu yang paling sulit digambar, dan shot apa yang akhirnya kamu pilih untuk bagian itu?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000304' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000305','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Presentasikan panel berurutan sambil menjelaskan alasan pilihan shot
- Sebutkan lokasi, properti, dan urutan pengambilan dari shot list-mu
- Terima masukan pada kejelasan cerita, continuity, dan kelayakan syuting
- Revisi panel yang membingungkan sebelum dipakai untuk syuting sungguhan

Contoh Nyata:
Saat presentasi, teman bertanya mengapa tokoh tiba-tiba berada di sisi kanan layar padahal panel sebelumnya di kiri. Pembuat storyboard menyadari garis 180 derajat terlewat, lalu menggambar ulang satu panel agar arah hadap tokoh kembali nyambung.

Latihan Cepat:
15 menit: presentasikan storyboardmu dalam 3 menit tanpa membaca skenario. Minta pendengar mencatat satu bagian yang jelas dan satu bagian yang membingungkan. Perbaiki satu panel yang membingungkan itu dan tulis perubahanmu di bawah panel.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000305','reading','Topik diskusi',$materi$Masukan seperti apa yang paling membantu memperbaiki storyboard: soal gambar, urutan cerita, atau kemungkinan syutingnya?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000305' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('30000000-0000-4000-8000-000000000004','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Penyutradaraan adalah memimpin cerita dari naskah sampai jadi adegan
- Sutradara bekerja bersama aktor, kamera, dan kru, bukan sendiri
- Produksi kecil di sekolah tetap butuh rencana yang jelas
- Di course ini kamu belajar lewat latihan adegan pendek

Contoh Nyata:
Tim kelas membuat film 3 menit tentang siswa yang kehilangan kunci loker. Sutradara membagi tugas, menentukan urutan adegan, dan memastikan semua orang tahu apa yang harus dikerjakan sebelum kamera menyala.

Latihan Cepat:
Latihan 10 menit: 1) Tulis satu ide adegan di sekolah dalam satu kalimat. 2) Sebutkan siapa aktornya dan di mana lokasinya. 3) Tulis tiga tugas sutradara untuk adegan itu. 4) Bacakan ke teman dan minta satu masukan.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '30000000-0000-4000-8000-000000000004','reading','Topik diskusi',$materi$Menurutmu, apa beda sutradara dengan orang yang hanya memegang kamera?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='30000000-0000-4000-8000-000000000004' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000401','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Sutradara menjaga cerita tetap jelas dan sesuai tujuan
- Sutradara memberi arahan yang singkat dan mudah dipahami
- Sutradara mengambil keputusan saat ada masalah di lokasi
- Sutradara menjaga waktu, keselamatan, dan semangat tim

Contoh Nyata:
Saat syuting di koridor, suara bel membuat dialog tidak terdengar. Sutradara memutuskan pindah ke tangga yang lebih sepi, memberi tahu semua kru, lalu melanjutkan syuting tanpa membuang waktu.

Latihan Cepat:
Latihan 15 menit: 1) Buat daftar tugas sutradara sebelum, saat, dan sesudah syuting. 2) Tandai tiga tugas paling penting. 3) Simulasikan satu masalah, misalnya aktor terlambat. 4) Tulis keputusan cepat yang akan kamu ambil.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000401','reading','Topik diskusi',$materi$Kalau aktor dan kameramen berbeda pendapat, bagaimana sutradara sebaiknya memutuskan?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000401' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000402','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Baca skenario untuk memahami maksud, bukan hanya dialog
- Tentukan tujuan tokoh di setiap adegan
- Cari konflik dan perubahan emosi tokoh
- Catat hal penting yang harus terlihat oleh penonton

Contoh Nyata:
Di naskah, Rani berkata 'Aku tidak apa-apa' sambil menunduk dan meremas tasnya. Sutradara memahami Rani sebenarnya sedih, jadi aktor diarahkan bicara pelan dan menghindari tatapan teman.

Latihan Cepat:
Latihan 15 menit: 1) Baca satu adegan pendek dua kali. 2) Garis bawahi kalimat paling penting. 3) Tulis tujuan tiap tokoh dalam satu kalimat. 4) Tulis emosi di awal dan akhir adegan.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000402','reading','Topik diskusi',$materi$Mengapa dialog yang sama bisa terasa berbeda jika maksud tokohnya berbeda?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000402' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000403','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Director's vision adalah gambaran rasa dan pesan film
- Konsep visual terlihat dari warna, cahaya, dan ruang
- Pilih gaya yang cocok dengan cerita dan alat yang ada
- Semua pilihan visual harus membantu cerita

Contoh Nyata:
Film tentang persahabatan dibuat dengan warna cerah, cahaya siang, dan banyak adegan di halaman sekolah. Pilihan itu membuat suasana terasa hangat tanpa perlu alat mahal.

Latihan Cepat:
Latihan 15 menit: 1) Tulis pesan film dalam satu kalimat. 2) Pilih tiga kata suasana, misalnya hangat, tegang, atau sepi. 3) Tentukan warna dan cahaya yang cocok. 4) Gambar satu contoh tampilan adegan secara sederhana.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000403','reading','Topik diskusi',$materi$Bagaimana konsep visual bisa membantu penonton merasakan cerita sebelum dialog dimulai?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000403' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000404','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Beri arahan berupa tindakan, bukan hanya nama emosi
- Jelaskan tujuan tokoh agar akting terasa wajar
- Dengarkan aktor dan beri ruang untuk mencoba
- Beri masukan spesifik, sopan, dan satu per satu

Contoh Nyata:
Daripada berkata 'lebih sedih', sutradara berkata 'coba tahan air mata dan jangan langsung menatap dia'. Arahan itu lebih jelas dan aktor lebih mudah memainkannya.

Latihan Cepat:
Latihan 15 menit berpasangan: 1) Satu orang jadi aktor, satu jadi sutradara. 2) Aktor mengucapkan satu kalimat dengan tiga tujuan berbeda. 3) Sutradara memberi satu arahan tindakan tiap percobaan. 4) Bergantian peran dan bandingkan hasilnya.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000404','reading','Topik diskusi',$materi$Arahan seperti apa yang paling membantu aktor tanpa membuatnya tertekan?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000404' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000405','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Blocking adalah pengaturan posisi dan gerak aktor
- Staging membuat hubungan antar tokoh terlihat jelas
- Gerak aktor harus punya alasan dalam cerita
- Perhatikan arah pandang dan ruang untuk kamera

Contoh Nyata:
Dua tokoh yang sedang bertengkar berdiri berjauhan dengan meja di tengah. Saat mulai berdamai, satu tokoh berjalan mendekat, sehingga perubahan hubungan mereka terlihat tanpa banyak dialog.

Latihan Cepat:
Latihan 20 menit: 1) Gambar denah ruangan sederhana. 2) Tandai posisi awal dua aktor dan kamera. 3) Tentukan satu gerakan penting untuk tiap aktor. 4) Peragakan tanpa dialog dan cek apakah maksudnya terbaca.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000405','reading','Topik diskusi',$materi$Mengapa posisi aktor bisa mengubah makna sebuah adegan?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000405' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000401','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Sampaikan kebutuhan shot dengan bahasa yang jelas
- Sepakati tanda mulai, berhenti, dan pengulangan take
- Dengarkan masukan kru sebelum mengambil keputusan
- Jaga komunikasi tetap tenang saat waktu terbatas

Contoh Nyata:
Sutradara berkata, 'Kita ambil close-up wajah Dita saat dia mendengar kabar itu, kamera diam.' Kameramen langsung paham, dan kru suara tahu harus mendekat tanpa masuk gambar.

Latihan Cepat:
Latihan 15 menit: 1) Pilih satu adegan pendek. 2) Tulis arahan untuk kamera, suara, dan properti. 3) Latih memberi aba-aba dengan suara jelas. 4) Minta teman menilai apakah arahanmu mudah dipahami.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000401','reading','Topik diskusi',$materi$Apa yang terjadi jika sutradara memberi arahan yang berubah-ubah ke kru?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000401' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000402','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Shot planning adalah merencanakan gambar sebelum syuting
- Coverage adalah pilihan shot cadangan untuk editing
- Ambil shot lebar, sedang, dan dekat seperlunya
- Prioritaskan shot terpenting jika waktu sedikit

Contoh Nyata:
Adegan di kantin direncanakan dengan shot lebar untuk menunjukkan tempat, shot sedang untuk percakapan, dan close-up untuk reaksi kaget. Saat diedit, pilihan gambarnya cukup dan cerita tetap lancar.

Latihan Cepat:
Latihan 20 menit: 1) Pilih adegan dua tokoh. 2) Buat daftar lima shot yang dibutuhkan. 3) Tulis alasan tiap shot. 4) Urutkan dari yang paling wajib diambil lebih dulu.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000402','reading','Topik diskusi',$materi$Mengapa mengambil terlalu banyak shot bisa merugikan produksi kecil?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000402' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000403','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Continuity menjaga detail tetap sama antar take
- Perhatikan posisi, properti, pakaian, dan arah gerak
- Emosi harus berkembang secara masuk akal
- Catatan kecil membantu menghindari kesalahan

Contoh Nyata:
Di take pertama, gelas ada di tangan kanan aktor, lalu di take berikutnya tiba-tiba pindah ke tangan kiri. Sutradara atau pencatat continuity mengingatkan agar penonton tidak bingung.

Latihan Cepat:
Latihan 15 menit: 1) Rekam adegan 30 detik dengan ponsel. 2) Rekam lagi dari sudut berbeda. 3) Bandingkan posisi tubuh, properti, dan emosi aktor. 4) Tulis tiga hal yang harus dijaga tetap sama.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000403','reading','Topik diskusi',$materi$Kesalahan continuity apa yang paling mengganggu penonton menurutmu?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000403' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000404','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Siapkan naskah, blocking, dan daftar shot sebelum mulai
- Pimpin latihan singkat sebelum take pertama
- Amati akting, kamera, dan suara secara bersamaan
- Putuskan take cukup atau perlu diulang dengan alasan jelas

Contoh Nyata:
Tim mensimulasikan adegan siswa meminta maaf di depan kelas. Sutradara memimpin latihan, mengatur posisi, lalu memilih take kedua karena emosi aktor lebih jujur dan suara lebih jelas.

Latihan Cepat:
Latihan 20 menit berkelompok: 1) Pilih adegan satu menit. 2) Sutradara membagi tugas dan menjelaskan blocking. 3) Lakukan dua take dengan ponsel. 4) Pilih take terbaik dan sebutkan alasannya.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000404','reading','Topik diskusi',$materi$Bagian apa yang paling sulit saat kamu memimpin simulasi adegan?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000404' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000405','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Nilai hasil dari kejelasan cerita dan emosi
- Pisahkan yang berhasil dan yang perlu diperbaiki
- Dengarkan masukan aktor dan kru dengan terbuka
- Buat rencana perbaikan yang konkret untuk karya berikutnya

Contoh Nyata:
Setelah menonton hasil, tim menyadari cerita sudah jelas tetapi suara dialog terlalu kecil. Untuk syuting berikutnya, mereka sepakat mendekatkan perekam suara dan memeriksa hasil tiap take.

Latihan Cepat:
Latihan 15 menit: 1) Tonton hasil adegan tanpa berhenti. 2) Tulis dua hal yang berhasil. 3) Tulis dua hal yang perlu diperbaiki. 4) Buat satu rencana perbaikan untuk latihan berikutnya.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000405','reading','Topik diskusi',$materi$Bagaimana cara memberi evaluasi yang jujur tetapi tetap menyemangati tim?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000405' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('30000000-0000-4000-8000-000000000005','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Di course Editing Film ini kamu belajar menyusun potongan video jadi cerita yang enak ditonton, semuanya bisa dikerjakan di HP.
- Editing bukan sekadar memotong dan menggabungkan video, tapi memilih momen terbaik dan mengatur urutan serta ritmenya.
- Kamu tidak wajib memakai aplikasi berbayar; aplikasi editing gratis di HP sudah cukup untuk semua latihan di course ini.
- Simpan file asli dan hasil edit di folder terpisah supaya footage penting tidak tertimpa atau terhapus.

Contoh Nyata:
Seorang siswa merekam kegiatan piket kelas dalam 10 klip pendek yang berantakan. Setelah dipotong dan diurutkan dari menyapu, mengepel, sampai kelas bersih, klip yang sama terasa seperti cerita singkat yang jelas.

Latihan Cepat:
10 menit di HP: 1) Buat folder baru bernama Editing Film. 2) Pilih 5 klip video dari galeri dan salin ke folder itu. 3) Buka aplikasi editing gratis yang ada di HP-mu dan buat proyek baru bernama Latihan Pertama. 4) Masukkan kelima klip ke timeline tanpa diedit, lalu simpan proyeknya.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '30000000-0000-4000-8000-000000000005','reading','Topik diskusi',$materi$Menurutmu, apa bedanya video hasil rekaman mentah dengan film pendek yang sudah diedit?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='30000000-0000-4000-8000-000000000005' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000501','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Post-production adalah tahap setelah syuting selesai: memilih footage, memotong, menyusun, memberi suara dan warna, lalu export.
- Urutan kerja yang aman: sortir footage, susun potongan kasar (rough cut), rapikan potongan (fine cut), atur audio, atur warna, baru export.
- Rough cut fokus pada urutan cerita dulu; jangan habiskan waktu untuk efek dan warna sebelum ceritanya nyambung.
- Selalu tonton hasil edit dari awal sampai akhir untuk mengecek cerita, bukan hanya potongan yang baru kamu ubah.

Contoh Nyata:
Untuk film pendek tentang berangkat sekolah, editor menyusun dulu semua adegan dari bangun tidur sampai tiba di gerbang. Setelah urutannya masuk akal, barulah ia memotong bagian yang kepanjangan dan menambahkan musik.

Latihan Cepat:
15 menit di HP: 1) Ambil 6 klip dari satu kegiatan yang sama. 2) Tonton semuanya dan catat di aplikasi catatan mana yang bagus dan mana yang goyang atau gelap. 3) Susun klip bagus saja di timeline sebagai rough cut. 4) Putar hasilnya dan tulis satu bagian yang terasa belum nyambung.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000501','reading','Topik diskusi',$materi$Mengapa mengatur warna dan efek sebaiknya dilakukan setelah urutan cerita selesai, bukan di awal?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000501' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000502','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Semua aplikasi editing punya bagian yang sama: tempat footage, layar pratinjau (preview), timeline, dan tombol export.
- Timeline adalah garis waktu tempat klip video, suara, teks, dan musik disusun dari kiri ke kanan.
- Kenali alat dasar: potong (split/cut), hapus, geser klip, atur volume, dan undo untuk membatalkan kesalahan.
- Pilih aplikasi gratis yang ringan dan tidak memberi watermark mengganggu; yang penting kamu paham alat dasarnya, bukan merek aplikasinya.

Contoh Nyata:
Siswa yang terbiasa di satu aplikasi tetap bisa pindah ke aplikasi lain dengan cepat. Ia tinggal mencari timeline, tombol split, dan tombol export karena cara kerja dasarnya sama di mana-mana.

Latihan Cepat:
10 menit di HP: 1) Buka aplikasi editing gratis di HP-mu. 2) Buat proyek baru dan masukkan satu klip. 3) Temukan dan coba tombol split, undo, dan pengaturan volume. 4) Screenshot tampilan timeline-nya dan lingkari di galeri bagian preview, timeline, dan tombol export.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000502','reading','Topik diskusi',$materi$Fitur apa yang paling kamu butuhkan dari aplikasi editing di HP untuk membuat film pendek?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000502' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000503','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Import artinya memasukkan footage ke proyek; beri nama klip yang jelas, misalnya 01_gerbang, 02_kelas, supaya mudah dicari.
- Sortir footage sebelum edit: pisahkan klip bagus, klip cadangan, dan klip rusak yang goyang, gelap, atau suaranya tidak jelas.
- Jangan hapus file asli sebelum film selesai dan hasil export sudah dicek; file asli adalah cadangan kalau editan bermasalah.
- Perhatikan ruang penyimpanan HP; footage dan hasil export memakan tempat besar, jadi kosongkan ruang sebelum mulai proyek panjang.

Contoh Nyata:
Editor film ekstrakurikuler memberi nama klip sesuai urutan adegan, bukan membiarkan nama bawaan kamera seperti VID_2026. Saat mencari adegan latihan menari, ia langsung menemukan klipnya tanpa membuka satu per satu.

Latihan Cepat:
15 menit di HP: 1) Pilih 8 klip dari galeri. 2) Buat tiga folder: Bagus, Cadangan, dan Rusak. 3) Pindahkan atau salin tiap klip ke folder yang sesuai. 4) Ganti nama klip bagus dengan nomor urut dan isi adegannya, lalu import hanya folder Bagus ke proyek editing.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000503','reading','Topik diskusi',$materi$Apa risiko yang bisa terjadi kalau kamu mengedit langsung dari file asli tanpa membuat salinan cadangan?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000503' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000504','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Basic cutting adalah memotong awal dan akhir klip yang tidak perlu, lalu menyambung klip berikutnya di timeline.
- Potong di titik aksi yang jelas, misalnya tepat saat pintu terbuka, supaya sambungan terasa halus dan tidak melompat.
- Buang bagian kosong, diam terlalu lama, dan gerakan kamera yang tidak sengaja agar penonton tidak bosan.
- Gunakan zoom timeline di HP untuk memotong lebih tepat, dan selalu putar ulang hasil potongan sebelum lanjut.

Contoh Nyata:
Klip siswa berjalan ke kantin berdurasi 20 detik, padahal yang penting hanya 5 detik saat ia sampai dan memesan makanan. Setelah bagian awal yang kosong dipotong, adegannya terasa jauh lebih cepat dan jelas.

Latihan Cepat:
15 menit di HP: 1) Masukkan 3 klip ke timeline. 2) Potong 2 detik pertama dan terakhir tiap klip yang tidak penting. 3) Sambungkan ketiganya tanpa jeda kosong. 4) Putar hasilnya dan potong lagi satu bagian yang terasa kepanjangan.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000504','reading','Topik diskusi',$materi$Bagaimana cara kamu memutuskan bagian mana dari sebuah klip yang harus dibuang dan mana yang dipertahankan?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000504' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000505','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Continuity editing membuat sambungan antar klip terasa nyambung: posisi, gerakan, arah pandang, dan benda tidak berubah tiba-tiba.
- Jaga arah gerak yang sama; kalau tokoh berjalan ke kanan di klip pertama, di klip berikutnya ia sebaiknya tetap bergerak ke kanan.
- Perhatikan detail kecil seperti tangan yang memegang gelas, baju, dan latar; perubahan mendadak membuat penonton bingung.
- Potong saat gerakan sedang berlangsung (cut on action), misalnya saat tangan meraih pintu, agar sambungan terasa alami.

Contoh Nyata:
Di klip pertama tokoh mengambil tas dari meja dengan tangan kanan, lalu klip berikutnya tas sudah di bahu kiri tanpa terlihat diambil. Penonton merasa ada yang hilang, jadi editor memilih klip lain yang gerakannya nyambung.

Latihan Cepat:
15 menit di HP: 1) Rekam 3 klip pendek: membuka pintu, masuk ruangan, lalu duduk. 2) Susun ketiganya di timeline. 3) Potong tiap klip tepat saat gerakan berlangsung. 4) Putar hasilnya dan periksa apakah arah gerak dan posisi tokoh tetap nyambung.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000505','reading','Topik diskusi',$materi$Kesalahan continuity apa yang paling sering kamu lihat di video pendek, dan bagaimana cara memperbaikinya saat editing?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000505' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000501','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Transisi adalah cara berpindah dari satu klip ke klip lain; potongan langsung (cut) adalah yang paling sederhana dan paling sering dipakai.
- Gunakan transisi halus seperti dissolve hanya untuk menunjukkan waktu berlalu atau perubahan suasana, bukan di setiap sambungan.
- Pacing adalah kecepatan ritme film; adegan tegang biasanya potongannya cepat, adegan sedih atau tenang potongannya lebih lambat.
- Terlalu banyak efek transisi membuat film terasa ramai dan mengganggu cerita; pilih yang sederhana dan punya alasan.

Contoh Nyata:
Film tentang menunggu hasil ujian memakai potongan lambat dan satu dissolve untuk menunjukkan sore berubah malam. Ritme lambat itu membuat rasa cemas dan bosannya terasa, tanpa perlu efek yang berlebihan.

Latihan Cepat:
15 menit di HP: 1) Susun 4 klip kegiatan harian di timeline. 2) Buat versi pertama hanya dengan cut langsung. 3) Buat versi kedua dengan dissolve di satu sambungan yang menunjukkan waktu berlalu. 4) Bandingkan keduanya dan pilih yang ceritanya lebih jelas.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000501','reading','Topik diskusi',$materi$Kapan transisi dissolve terasa tepat dipakai, dan kapan cut langsung justru lebih baik?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000501' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000502','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Suara yang jelas lebih penting daripada gambar yang sempurna; dialog harus terdengar tanpa tertutup musik atau noise.
- Atur volume tiap klip agar tidak ada yang tiba-tiba terlalu keras atau terlalu pelan dibanding klip lain.
- Turunkan volume musik latar saat ada orang berbicara, lalu naikkan lagi sedikit saat tidak ada dialog.
- Hapus atau kecilkan suara mengganggu seperti angin dan dengung sebisa mungkin, dan gunakan fade in/fade out agar suara tidak putus kasar.

Contoh Nyata:
Dalam video wawancara teman, musik latar awalnya sama kerasnya dengan suara narasumber sehingga kata-katanya sulit didengar. Setelah volume musik diturunkan, wawancara yang sama langsung terasa jauh lebih profesional.

Latihan Cepat:
15 menit di HP: 1) Masukkan satu klip orang berbicara dan satu musik bebas pakai dari aplikasi editing. 2) Turunkan volume musik sampai dialog terdengar jelas. 3) Tambahkan fade out di akhir musik. 4) Dengarkan dengan earphone dan perbaiki bagian yang masih terlalu keras atau pelan.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000502','reading','Topik diskusi',$materi$Mengapa penonton lebih cepat meninggalkan video yang suaranya buruk dibanding video yang gambarnya kurang tajam?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000502' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000503','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Color correction adalah memperbaiki warna agar terlihat wajar: terang-gelap seimbang dan warna putih tidak kekuningan atau kebiruan.
- Color grading adalah memberi gaya warna untuk suasana, misalnya hangat untuk adegan bahagia dan dingin untuk adegan sedih.
- Kerjakan correction dulu di semua klip sampai seragam, baru tambahkan grading; jangan langsung memakai filter kuat.
- Naikkan kecerahan, kontras, dan saturasi sedikit demi sedikit; warna kulit manusia adalah patokan agar hasil tidak terlihat aneh.

Contoh Nyata:
Dua klip di ruangan yang sama terlihat berbeda karena satu kekuningan dan satu kebiruan. Setelah white balance dan kecerahan disamakan, kedua klip terasa direkam di tempat dan waktu yang sama.

Latihan Cepat:
15 menit di HP: 1) Pilih 2 klip dari tempat yang sama tapi warnanya berbeda. 2) Atur kecerahan dan suhu warna (temperature) sampai keduanya mirip. 3) Tambahkan sedikit kontras dan saturasi. 4) Bandingkan sebelum dan sesudah, lalu kurangi kalau warna kulit terlihat tidak wajar.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000503','reading','Topik diskusi',$materi$Suasana seperti apa yang ingin kamu buat lewat warna di film pendekmu, dan warna apa yang cocok untuk suasana itu?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000503' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000504','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Export adalah mengubah proyek editing menjadi satu file video yang bisa ditonton dan dibagikan di luar aplikasi.
- Format MP4 dengan resolusi 1080p adalah pilihan aman untuk HP dan media sosial; file tidak terlalu besar dan gambar tetap tajam.
- Sesuaikan rasio gambar dengan tujuan: 16:9 untuk YouTube dan layar lebar, 9:16 untuk video vertikal seperti Reels dan TikTok.
- Setelah export, tonton file hasilnya dari awal sampai akhir untuk mengecek suara, teks, dan potongan sebelum dibagikan.

Contoh Nyata:
Siswa mengexport film pendeknya dalam 1080p MP4 untuk ditayangkan di kelas, lalu membuat versi vertikal 9:16 untuk dibagikan sebagai video pendek. Isi filmnya sama, tapi formatnya disesuaikan dengan tempat menontonnya.

Latihan Cepat:
10 menit di HP: 1) Buka proyek latihanmu dan pilih export. 2) Atur resolusi 1080p dan format MP4 bila tersedia. 3) Export dan beri nama file yang jelas, misalnya FilmPendek_v1. 4) Putar file hasil export di galeri dan catat satu hal yang perlu diperbaiki.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000504','reading','Topik diskusi',$materi$Apa yang perlu kamu periksa pada file hasil export sebelum film pendekmu dibagikan ke penonton?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000504' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000505','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Gabungkan semua tahap: sortir footage, rough cut, fine cut, continuity, transisi, audio, warna, lalu export.
- Tentukan cerita dalam satu kalimat dulu, misalnya siswa yang berani tampil pertama kali, agar pilihan potonganmu punya arah.
- Minta teman menonton hasil edit tanpa kamu jelaskan; kalau ia paham ceritanya, editanmu sudah bekerja.
- Simpan proyek dan file asli sampai film benar-benar selesai, dan beri nomor versi pada tiap hasil export, misalnya v1, v2, final.

Contoh Nyata:
Film pendek satu menit tentang siswa yang lupa membawa tugas disusun dari klip bangun kesiangan, berlari ke sekolah, sampai lega karena tugas ternyata dikumpulkan besok. Urutan sederhana itu sudah punya awal, masalah, dan akhir yang jelas.

Latihan Cepat:
20 menit di HP: 1) Pilih 6 sampai 8 klip dan tulis cerita satu kalimat di catatan. 2) Susun rough cut, lalu rapikan potongan dan continuity-nya. 3) Atur volume dialog dan musik, samakan warna antar klip. 4) Export 1080p MP4 dan tonton hasilnya sekali penuh tanpa berhenti.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000505','reading','Topik diskusi',$materi$Bagian mana dari proses editing film pendekmu yang paling sulit, dan apa yang akan kamu perbaiki di proyek berikutnya?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000505' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('30000000-0000-4000-8000-000000000006','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- SINEVERSE adalah tempat belajar film secara online untuk pelajar, dengan materi yang berurutan dan bisa diikuti dari HP.
- Di course ini kamu belajar tata suara dan musik film: merekam dialog, membuat efek suara, memilih musik, sampai mixing.
- Kamu tidak wajib punya alat mahal; HP, earphone, dan ruang yang cukup tenang sudah bisa dipakai untuk mulai.
- Setiap pertemuan ada latihan praktik, jadi siapkan folder khusus untuk menyimpan rekaman dan hasil editanmu.

Contoh Nyata:
Seorang siswa merekam film pendek pertamanya hanya dengan HP. Gambarnya sederhana, tetapi dialognya jelas dan suara langkah kakinya terdengar nyata, sehingga penonton tetap fokus mengikuti cerita sampai selesai.

Latihan Cepat:
Dalam 15 menit: 1) Buat folder bernama Tata Suara di HP. 2) Rekam suara perkenalanmu selama 20 detik di tempat yang tenang. 3) Dengarkan dengan earphone dan catat tiga hal: apakah suaramu jelas, apakah ada suara gangguan, dan apakah volumenya cukup. 4) Simpan rekaman itu sebagai rekaman-awal.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '30000000-0000-4000-8000-000000000006','reading','Topik diskusi',$materi$Menurutmu, apa bedanya menonton film dengan suara yang bagus dan film yang suaranya asal-asalan, padahal gambarnya sama?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='30000000-0000-4000-8000-000000000006' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000601','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Audio film terdiri dari tiga bagian utama: dialog, efek suara, dan musik.
- Dialog menyampaikan cerita dan perasaan tokoh, jadi harus paling jelas terdengar.
- Efek suara membuat dunia film terasa hidup, misalnya langkah kaki, pintu, hujan, dan kendaraan.
- Musik membantu membangun suasana, tetapi tidak boleh menutupi dialog.

Contoh Nyata:
Dalam adegan siswa menunggu hasil ujian, dialognya pelan, terdengar detak jam dan napasnya, lalu musik piano masuk perlahan. Tanpa penjelasan panjang, penonton langsung merasakan tegang dan cemas.

Latihan Cepat:
Dalam 15 menit: 1) Tonton satu adegan film pendek berdurasi 1-2 menit. 2) Catat semua suara yang kamu dengar selain dialog. 3) Pisahkan catatan menjadi efek suara dan musik. 4) Tulis satu kalimat tentang suasana yang dibangun oleh suara-suara itu.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000601','reading','Topik diskusi',$materi$Kalau dialog dalam sebuah adegan dihilangkan, suara apa saja yang masih bisa membuat penonton paham perasaan tokohnya?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000601' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000602','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Mikrofon HP bisa dipakai untuk mulai, tetapi hasilnya paling baik jika HP dekat dengan sumber suara.
- Mikrofon clip-on atau lavalier ditempel di baju dekat mulut, cocok untuk dialog dan wawancara.
- Mikrofon shotgun diarahkan ke sumber suara dari jarak tertentu, cocok untuk merekam dialog saat syuting.
- Mikrofon kondensor biasanya peka dan jernih untuk rekaman di ruangan, tetapi juga mudah menangkap suara gangguan.

Contoh Nyata:
Untuk adegan dua siswa berbicara di kelas, clip-on membuat suara masing-masing jelas walau kamera agak jauh. Jika hanya memakai mikrofon HP dari jarak jauh, suara kipas dan gema ruangan akan lebih dominan daripada dialog.

Latihan Cepat:
Dalam 15 menit: 1) Rekam kalimat yang sama dengan HP dari jarak sekitar 20 cm. 2) Rekam lagi dari jarak 1 meter, lalu 2 meter. 3) Dengarkan ketiganya dengan earphone. 4) Catat jarak mana yang suaranya paling jelas dan paling sedikit gema.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000602','reading','Topik diskusi',$materi$Untuk syuting dialog di luar ruangan yang ramai, mikrofon jenis apa yang akan kamu pilih dan kenapa?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000602' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000603','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Dekatkan mikrofon atau HP ke mulut aktor, tetapi jangan sampai masuk ke dalam gambar.
- Rekam di tempat yang tenang; matikan kipas, AC, TV, dan sumber bunyi lain bila memungkinkan.
- Uji volume sebelum merekam: suara tidak boleh terlalu kecil dan tidak boleh pecah atau distorsi.
- Minta aktor bicara dengan volume normal dan konsisten, lalu dengarkan hasil rekaman sebelum pindah adegan.

Contoh Nyata:
Saat merekam dialog di kamar, HP diletakkan sekitar 30 cm dari aktor dan kipas dimatikan. Hasilnya suara jelas dan bersih, berbeda dengan rekaman sebelumnya yang dipenuhi suara kipas dan terdengar jauh.

Latihan Cepat:
Dalam 20 menit: 1) Pilih ruangan paling tenang. 2) Rekam dialog pendek 4 kalimat dari jarak sekitar 30 cm. 3) Rekam ulang dengan kipas atau jendela terbuka. 4) Bandingkan hasilnya dan tulis perbedaan kejelasan dialognya.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000603','reading','Topik diskusi',$materi$Apa yang akan kamu lakukan jika dialog harus direkam di tempat yang tidak bisa dibuat tenang, misalnya di pinggir jalan?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000603' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000604','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Ambient sound adalah suara latar khas sebuah tempat, misalnya suara pasar, sawah, atau stasiun.
- Room tone adalah suara dasar sebuah ruangan saat tidak ada dialog, misalnya dengung halus dan udara ruangan.
- Rekam ambient dan room tone selama 30-60 detik di setiap lokasi syuting.
- Suara ini dipakai untuk mengisi celah editan agar perpindahan adegan tidak terasa putus atau kosong mendadak.

Contoh Nyata:
Dialog direkam di dapur, lalu editor memotong beberapa bagian. Saat celah potongan diisi room tone dapur yang sama, suara latar tetap menyambung dan penonton tidak merasakan lompatan bunyi.

Latihan Cepat:
Dalam 15 menit: 1) Pergi ke satu ruangan dan diam selama 1 menit sambil merekam dengan HP. 2) Pindah ke luar ruangan dan rekam lagi 1 menit. 3) Dengarkan keduanya dan catat suara latar yang khas di tiap tempat. 4) Beri nama file sesuai lokasinya.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000604','reading','Topik diskusi',$materi$Kenapa adegan yang latar suaranya tiba-tiba hilang total terasa aneh bagi penonton?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000604' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000605','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Foley adalah efek suara yang dibuat manual mengikuti gerakan di gambar, misalnya langkah kaki dan gesekan baju.
- Sound effects adalah suara tambahan seperti pintu berderit, petir, klakson, atau ledakan.
- Benda sehari-hari bisa jadi alat foley: sepatu untuk langkah, plastik untuk api, atau buku untuk suara jatuh.
- Rekam foley dekat dengan mikrofon dan sesuaikan waktunya dengan gerakan aktor.

Contoh Nyata:
Untuk adegan berjalan di tanah berkerikil, siswa merekam sepatunya menginjak kerikil di halaman sambil melihat videonya. Suara langkah yang dibuat sendiri itu membuat adegan terasa lebih nyata daripada suara aslinya yang tipis.

Latihan Cepat:
Dalam 20 menit: 1) Rekam video pendek 10 detik berisi tiga gerakan, misalnya berjalan, membuka pintu, dan meletakkan gelas. 2) Rekam suara tiap gerakan secara terpisah dengan HP dekat benda tersebut. 3) Dengarkan dan catat suara mana yang paling mirip dengan gerakan di video.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000605','reading','Topik diskusi',$materi$Benda apa saja di rumahmu yang bisa dipakai untuk membuat suara hujan, api, dan langkah kaki?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000605' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000601','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Dialog editing adalah merapikan potongan dialog: membuang jeda terlalu panjang, suara batuk, dan bagian yang salah ucap.
- Noise reduction mengurangi suara gangguan yang stabil, misalnya dengung kipas atau desis.
- Gunakan noise reduction secukupnya; terlalu kuat membuat suara manusia terdengar robotik dan aneh.
- Rekaman yang bersih sejak awal selalu lebih baik daripada mengandalkan perbaikan di editing.

Contoh Nyata:
Rekaman dialog di kamar memiliki dengung kipas yang halus. Editor menguranginya sedikit saja sehingga dialog tetap natural, bukan memaksanya hilang total sampai suara aktor berubah jadi seperti di dalam kaleng.

Latihan Cepat:
Dalam 20 menit: 1) Ambil rekaman dialog yang ada suara latarnya. 2) Potong bagian awal dan akhir yang tidak perlu. 3) Coba fitur pengurang noise di aplikasi editmu dengan tingkat rendah, lalu tingkat tinggi. 4) Bandingkan mana yang suaranya tetap paling natural.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000601','reading','Topik diskusi',$materi$Kapan sebaiknya dialog direkam ulang daripada diperbaiki dengan noise reduction?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000601' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000602','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Musik latar atau scoring adalah musik yang mengiringi adegan untuk memperkuat emosi.
- Pilih tempo dan nada yang sesuai suasana: lambat dan lembut untuk sedih, cepat untuk tegang atau semangat.
- Musik masuk dan keluar secara halus dengan fade in dan fade out, jangan muncul mendadak tanpa alasan.
- Hak cipta musik harus dihormati: jangan memakai lagu populer tanpa izin, gunakan musik bebas lisensi atau buat sendiri, dan cantumkan kredit bila syarat lisensinya meminta.

Contoh Nyata:
Adegan perpisahan di stasiun diiringi piano pelan yang masuk setelah dialog selesai. Musiknya tidak menutupi kata-kata tokoh, tetapi membuat penonton ikut merasakan sedihnya perpisahan itu.

Latihan Cepat:
Dalam 20 menit: 1) Ambil video pendek tanpa musik berdurasi sekitar 30 detik. 2) Pasang dua musik bebas lisensi yang berbeda suasana. 3) Atur volume musik jauh di bawah dialog. 4) Catat bagaimana perasaan adegan berubah karena musik yang berbeda.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000602','reading','Topik diskusi',$materi$Kenapa memakai lagu terkenal tanpa izin untuk film yang dipublikasikan bisa menjadi masalah, walau filmnya tidak dijual?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000602' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000603','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Mixing adalah mengatur keseimbangan volume dialog, efek suara, dan musik agar semuanya terdengar pas.
- Dialog adalah prioritas utama; musik dan efek diturunkan volumenya saat ada orang berbicara.
- Periksa hasil mixing dengan earphone dan juga speaker HP, karena penonton memakai alat yang berbeda-beda.
- Hindari volume yang terlalu keras sampai pecah; beri ruang aman dan dengarkan dari awal sampai akhir.

Contoh Nyata:
Dalam adegan kantin, suara keramaian dan musik awalnya menutupi dialog. Setelah volumenya diturunkan dan dialog dinaikkan sedikit, percakapan tokoh jadi jelas sementara suasana kantin tetap terasa hidup.

Latihan Cepat:
Dalam 20 menit: 1) Gabungkan satu rekaman dialog, satu efek suara, dan satu musik latar di aplikasi edit. 2) Atur dialog paling jelas, musik paling pelan. 3) Dengarkan dengan earphone lalu speaker HP. 4) Perbaiki volume yang masih menutupi dialog.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000603','reading','Topik diskusi',$materi$Jika dialog, musik, dan efek suara semuanya keras bersamaan, apa yang dirasakan penonton dan bagaimana cara memperbaikinya?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000603' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000604','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Sinkronisasi artinya suara dan gambar berjalan bersamaan, misalnya bibir aktor cocok dengan dialognya.
- Tepukan tangan di awal rekaman membantu menyelaraskan audio dan video yang direkam terpisah.
- Geser audio sedikit demi sedikit di timeline sampai suara langkah, pintu, atau tepukan tepat bersama gambarnya.
- Periksa sinkronisasi di bagian awal, tengah, dan akhir video karena selisih kecil bisa membesar di rekaman panjang.

Contoh Nyata:
Video direkam dengan satu HP dan audio direkam dengan HP lain yang lebih dekat ke aktor. Tepukan tangan di awal membuat kedua file mudah diselaraskan, sehingga gerakan bibir dan suara dialog cocok.

Latihan Cepat:
Dalam 15 menit: 1) Rekam video dirimu bertepuk tangan tiga kali sambil berbicara. 2) Rekam audio yang sama dengan perangkat lain bila ada, atau pisahkan audionya di aplikasi edit. 3) Geser audio sampai suara tepukan tepat bersama gambar tepukan. 4) Putar ulang dan periksa kecocokannya.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000604','reading','Topik diskusi',$materi$Kenapa penonton cepat merasa terganggu jika suara dialog terlambat sepersekian detik dari gerakan bibir?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000604' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000605','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Sound design adalah merancang seluruh suara film agar mendukung cerita, bukan sekadar menempel suara.
- Mulai dari daftar suara yang dibutuhkan: dialog, ambient, foley, efek khusus, dan musik.
- Rekam dan kumpulkan suara satu per satu, beri nama file yang jelas agar mudah dicari.
- Selesaikan dengan mixing, periksa sinkronisasi, lalu tonton hasil akhir tanpa melihat timeline untuk menilai rasanya.

Contoh Nyata:
Untuk film pendek tentang siswa yang kesiangan, sound design-nya berisi alarm, langkah berlari, napas terengah, suara gerbang sekolah, dan musik cepat yang berhenti saat ia sampai di kelas. Semua suara itu membuat kepanikan tokoh terasa tanpa banyak dialog.

Latihan Cepat:
Dalam 20 menit: 1) Pilih adegan pendek 30-60 detik. 2) Tulis daftar suara yang dibutuhkan. 3) Rekam minimal tiga suara dengan HP: satu ambient, satu foley, dan satu dialog. 4) Susun ketiganya di aplikasi edit dan atur volumenya sampai dialog tetap paling jelas.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000605','reading','Topik diskusi',$materi$Untuk film pendek pertamamu, adegan apa yang paling ingin kamu buat kuat lewat suara, dan suara apa saja yang akan kamu rancang untuk adegan itu?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000605' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('30000000-0000-4000-8000-000000000007','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- SINEVERSE adalah ruang belajar film untuk pelajar, kamu belajar sambil membuat karya nyata.
- Di course Film Dokumenter, kamu akan membuat film pendek tentang kehidupan nyata di sekitar sekolah.
- Dokumenter bukan sekadar merekam, tapi memilih cerita, memeriksa fakta, dan menghormati orang yang difilmkan.
- Simpan semua catatan, izin, dan file rekamanmu rapi sejak pertemuan pertama.

Contoh Nyata:
Seorang siswa merekam kegiatan petugas kebersihan sekolah sejak pukul lima pagi. Ia tidak langsung merekam diam-diam, tetapi menyapa, menjelaskan tujuannya, dan meminta izin terlebih dahulu. Hasilnya, petugas itu bersedia bercerita dengan jujur dan filmnya terasa dekat.

Latihan Cepat:
Dalam 15 menit, tulis di buku catatanmu: 1) tiga hal nyata di sekolah yang membuatmu penasaran, 2) siapa orang yang terlibat, 3) mengapa penonton perlu mengetahuinya. Lingkari satu yang paling dekat dan paling mungkin kamu filmkan.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '30000000-0000-4000-8000-000000000007','reading','Topik diskusi',$materi$Menurutmu, apa beda terbesar antara merekam kejadian biasa dengan HP dan membuat film dokumenter yang punya cerita?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='30000000-0000-4000-8000-000000000007' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000701','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Film dokumenter menceritakan kejadian dan orang sungguhan, bukan karangan.
- Kekuatan dokumenter ada pada sudut pandang: kamu memilih bagian mana yang ditunjukkan dan mengapa.
- Fakta dalam dokumenter harus bisa diperiksa, tidak boleh dibuat-buat demi terlihat seru.
- Dokumenter yang baik membuat penonton paham dan peduli, bukan hanya tahu.

Contoh Nyata:
Dua kelompok memfilmkan kantin yang sama. Kelompok pertama hanya menunjukkan antrean panjang, sedangkan kelompok kedua mengikuti ibu kantin yang bangun pukul tiga pagi untuk memasak. Kejadiannya sama, tetapi cerita kedua terasa lebih manusiawi karena sudut pandangnya jelas.

Latihan Cepat:
Dalam 10 menit, amati satu tempat di sekolah, misalnya gerbang atau perpustakaan. Tulis lima hal yang kamu lihat, lalu pilih satu hal yang menurutmu paling bercerita dan jelaskan alasannya dalam dua kalimat.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000701','reading','Topik diskusi',$materi$Jika dua film dokumenter tentang sekolah yang sama terasa sangat berbeda, apakah salah satunya pasti bohong? Jelaskan pendapatmu.$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000701' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000702','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Dokumenter observasi mengikuti kegiatan apa adanya, kamera seperti pengamat yang tidak mengganggu.
- Dokumenter wawancara bertumpu pada cerita narasumber, cocok untuk pengalaman dan pendapat pribadi.
- Dokumenter partisipatif menunjukkan pembuat film ikut terlibat dan bertanya langsung di depan kamera.
- Gaya boleh dicampur, asal sesuai dengan topik dan tidak mengarang kejadian.

Contoh Nyata:
Untuk topik latihan tim futsal, gaya observasi cocok karena penonton melihat sendiri kerasnya latihan. Untuk topik pengalaman siswa pindahan, gaya wawancara lebih cocok karena ceritanya ada di ingatan dan perasaan siswa itu.

Latihan Cepat:
Dalam 15 menit, buat tabel tiga kolom: observasi, wawancara, partisipatif. Isi tiap kolom dengan satu contoh topik sekolah dan satu alasan gaya itu cocok untuk topik tersebut.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000702','reading','Topik diskusi',$materi$Gaya dokumenter apa yang paling aman dan paling jujur untuk memfilmkan teman sekelasmu? Mengapa?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000702' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000703','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Topik yang baik dekat dengan hidupmu, jelas masalahnya, dan bisa difilmkan dengan izin.
- Ubah topik umum menjadi isu yang sempit, misalnya dari sampah menjadi kebiasaan membuang sisa makanan di kantin.
- Tanyakan: siapa yang terdampak, apa yang berubah, dan mengapa ini penting sekarang.
- Hindari topik yang membahayakan, mempermalukan, atau membuka rahasia pribadi seseorang.

Contoh Nyata:
Topik perpustakaan sekolah terdengar terlalu luas. Setelah dipersempit menjadi mengapa rak buku cerita selalu kosong padahal banyak siswa ingin membaca, ceritanya jadi jelas dan bisa ditelusuri lewat petugas perpustakaan dan siswa pembaca.

Latihan Cepat:
Dalam 15 menit, tulis tiga calon topik dari lingkungan sekolahmu. Untuk tiap topik, tulis satu kalimat isu, satu orang yang bisa diwawancarai, dan satu kendala izin yang mungkin muncul. Pilih satu topik terkuat.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000703','reading','Topik diskusi',$materi$Topik apa di sekolahmu yang penting tetapi belum banyak orang peduli, dan bagaimana kamu membuktikannya tanpa melebih-lebihkan?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000703' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000704','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Riset berarti mengumpulkan informasi dari orang, dokumen, dan pengamatan langsung sebelum syuting.
- Verifikasi berarti memeriksa ulang fakta dari minimal dua sumber yang berbeda.
- Bedakan fakta, pendapat, dan dugaan, lalu catat mana yang belum pasti.
- Jangan menyebarkan angka, nama, atau tuduhan yang belum kamu periksa kebenarannya.

Contoh Nyata:
Seorang siswa mendengar kabar bahwa air minum sekolah tidak layak. Ia tidak langsung memfilmkan tuduhan itu, tetapi bertanya ke petugas UKS, melihat jadwal pemeriksaan air, dan menanyakan pengalaman siswa lain. Ternyata masalahnya hanya galon yang sering terlambat diganti.

Latihan Cepat:
Dalam 20 menit, pilih satu kabar yang beredar di sekolah. Tulis sumber pertamanya, lalu cari dua cara memeriksanya, misalnya bertanya ke pihak terkait dan melihat bukti tertulis. Tandai bagian yang fakta dan bagian yang masih dugaan.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000704','reading','Topik diskusi',$materi$Mengapa memeriksa fakta dari dua sumber lebih aman daripada percaya pada satu cerita yang terdengar meyakinkan?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000704' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000705','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Konsep adalah gagasan utama film dalam satu atau dua kalimat yang jelas.
- Treatment adalah uraian alur film dari pembuka, tengah, sampai penutup sebelum syuting dimulai.
- Treatment membantu tim sepakat soal cerita, gambar yang dibutuhkan, dan urutan kerja.
- Treatment boleh berubah jika fakta di lapangan berbeda, tetapi perubahan harus dicatat alasannya.

Contoh Nyata:
Konsep film tentang penjaga sekolah berbunyi: di balik gerbang yang selalu terbuka tepat waktu, ada bapak penjaga yang datang paling awal. Treatmentnya dibuka dengan gerbang masih gelap, lalu kegiatan pagi bapak penjaga, dan ditutup dengan siswa masuk sambil menyapanya.

Latihan Cepat:
Dalam 20 menit, tulis konsep topik pilihanmu dalam maksimal dua kalimat. Lalu buat treatment sederhana berisi lima adegan berurutan, dan di samping tiap adegan tulis gambar atau wawancara yang kamu butuhkan.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000705','reading','Topik diskusi',$materi$Bagian treatment mana yang paling sulit kamu bayangkan, dan informasi apa yang kamu butuhkan untuk memperjelasnya?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000705' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000701','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Wawancara yang baik dimulai dari izin, penjelasan tujuan, dan pertanyaan yang sopan.
- Pakai pertanyaan terbuka seperti bagaimana dan mengapa, bukan pertanyaan yang jawabannya hanya ya atau tidak.
- Dengarkan sampai selesai, jangan memotong, dan berani bertanya lanjut dengan tenang.
- Jangan memaksa narasumber menjawab hal pribadi, dan berhenti jika ia tidak nyaman.

Contoh Nyata:
Daripada bertanya apakah ibu kantin capek, siswa bertanya bagaimana hari ibu kantin dimulai. Ibu itu lalu bercerita tentang bangun dini hari, belanja ke pasar, dan memasak untuk ratusan siswa. Jawabannya jauh lebih hidup dan jujur.

Latihan Cepat:
Dalam 15 menit, buat lima pertanyaan terbuka untuk satu narasumber pilihanmu. Urutkan dari yang ringan ke yang dalam, lalu latih mengucapkannya dengan suara jelas dan sopan bersama temanmu.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000701','reading','Topik diskusi',$materi$Pertanyaan seperti apa yang terasa sopan tetapi tetap bisa menggali cerita yang dalam dari narasumber?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000701' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000702','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Observasi berarti menonton dan mencatat dulu sebelum mengangkat kamera.
- Ambil gambar pembuka tempat, kegiatan utama, detail tangan atau wajah, dan gambar penutup.
- Jaga kamera stabil, suara jelas, dan cahaya cukup agar penonton nyaman mengikuti cerita.
- Jangan menyuruh subjek berakting atau mengulang kejadian seolah-olah nyata jika itu mengarang fakta.

Contoh Nyata:
Saat memfilmkan bengkel praktik, siswa merekam papan nama ruangan, tangan siswa yang mengencangkan baut, wajah guru yang memeriksa hasil, dan alat yang dikembalikan ke rak. Empat gambar sederhana itu sudah menceritakan satu kegiatan utuh.

Latihan Cepat:
Dalam 20 menit, pilih satu kegiatan sekolah dan buat daftar delapan gambar yang akan kamu ambil. Tandai mana gambar pembuka, kegiatan, detail, dan penutup, lalu praktikkan memegang HP dengan stabil selama satu menit.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000702','reading','Topik diskusi',$materi$Mengapa gambar detail seperti tangan yang bekerja kadang lebih bercerita daripada gambar ruangan yang luas?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000702' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000703','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Etika dokumenter berarti jujur pada fakta dan menghormati martabat orang yang difilmkan.
- Selalu minta izin sebelum merekam, jelaskan tujuan dan tempat film akan ditayangkan.
- Untuk siswa di bawah umur atau hal sensitif, minta izin guru dan orang tua atau wali.
- Subjek berhak menolak, berhenti, dan meminta bagian pribadi tidak ditayangkan.

Contoh Nyata:
Seorang siswa ingin memfilmkan teman yang sering diejek. Ia tidak merekam ejekan itu diam-diam, tetapi berbicara dulu dengan temannya dan guru BK. Mereka sepakat film fokus pada cara sekolah menciptakan lingkungan aman, tanpa mempermalukan siapa pun.

Latihan Cepat:
Dalam 15 menit, tulis naskah izin singkat berisi: siapa kamu, film tentang apa, direkam untuk apa, ditayangkan di mana, dan hak subjek untuk menolak. Latih membacakannya kepada temanmu dalam waktu kurang dari satu menit.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000703','reading','Topik diskusi',$materi$Jika sebuah adegan sangat bagus tetapi subjeknya tidak mengizinkan ditayangkan, apa yang harus kamu lakukan dan mengapa?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000703' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000704','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Produksi berjalan sesuai jadwal, daftar gambar, dan izin yang sudah disiapkan.
- Saat editing, susun cerita dari pembuka yang jelas, isi yang runtut, dan penutup yang berkesan.
- Potong bagian yang bertele-tele, tetapi jangan memotong jawaban sampai maknanya berubah.
- Periksa ulang nama, jabatan, angka, dan ejaan teks di layar sebelum film selesai.

Contoh Nyata:
Dalam editing, seorang siswa hampir memotong kalimat narasumber sampai terdengar menyalahkan sekolah. Setelah mendengar ulang rekaman utuh, ia mengembalikan konteks kalimat itu. Filmnya tetap menarik tanpa memelintir maksud orang.

Latihan Cepat:
Dalam 20 menit, susun urutan kasar filmmu di kertas: tulis pembuka, tiga bagian isi, dan penutup. Di bawah tiap bagian, tulis file gambar atau wawancara yang akan dipakai dan satu fakta yang harus kamu periksa ulang.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000704','reading','Topik diskusi',$materi$Di mana batas antara memotong film agar ringkas dan memotong sampai makna cerita berubah?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000704' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000705','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Presentasi menjelaskan topik, alasan memilihnya, proses riset, dan izin yang kamu urus.
- Tayangkan film dengan suara dan gambar yang sudah diperiksa sebelum acara dimulai.
- Siapkan jawaban jujur tentang fakta yang kuat dan bagian yang masih terbatas.
- Terima masukan dengan terbuka, catat saran, dan ucapkan terima kasih kepada subjek film.

Contoh Nyata:
Saat presentasi, siswa membuka dengan alasan memilih topik petugas kebersihan, lalu menayangkan film lima menit. Ketika ditanya soal data sampah sekolah, ia menjawab jujur bahwa angka pastinya belum ia dapatkan dan hanya menunjukkan hasil pengamatannya sendiri.

Latihan Cepat:
Dalam 15 menit, buat kerangka presentasi lima bagian: judul dan topik, alasan memilih, cara riset dan izin, isi film, dan pelajaran yang kamu dapat. Latih menyampaikannya dalam tiga menit di depan temanmu.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000705','reading','Topik diskusi',$materi$Masukan seperti apa yang paling membantumu memperbaiki film dokumenter berikutnya?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000705' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('30000000-0000-4000-8000-000000000008','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- SINEVERSE adalah ruang belajar film untuk pelajar, belajar bertahap dari materi ke praktik.
- Course ini mengenalkan siapa mengerjakan apa di kru film, supaya tidak semua orang mengerjakan semua hal.
- Kru kecil sekolah tetap butuh pembagian tugas yang jelas, walau satu orang bisa merangkap dua peran.
- Hasil akhir course: kamu bisa membagi jobdesk untuk film pendek kelasmu sendiri.

Contoh Nyata:
Sebuah kelas membuat film pendek 3 menit dengan 8 orang. Awalnya semua ikut mengatur kamera dan tidak ada yang menjaga jadwal, sehingga syuting molor dua jam. Setelah jobdesk dibagi, syuting berikutnya selesai tepat waktu.

Latihan Cepat:
10 menit: tulis nama 6-8 teman sekelasmu di kertas. Di samping tiap nama, tulis satu hal yang paling ia kuasai, misalnya rapi, berani bicara, atau suka menggambar. Lingkari satu nama untuk tiap tugas besar: memimpin, mencatat, kamera, suara, properti, dan jadwal.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '30000000-0000-4000-8000-000000000008','reading','Topik diskusi',$materi$Menurutmu, masalah apa yang paling sering muncul kalau kru film tidak punya pembagian tugas yang jelas?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='30000000-0000-4000-8000-000000000008' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000801','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Produksi film dibagi tiga kelompok besar: kreatif, teknis, dan manajemen.
- Sutradara memimpin sisi kreatif, produser memimpin sisi manajemen dan biaya.
- Setiap departemen punya kepala dan anggota, dan laporan berjalan lewat kepala departemen.
- Di kru kecil, struktur disederhanakan tetapi jalur laporan tetap harus jelas.

Contoh Nyata:
Kru sekolah berjumlah 9 orang membuat bagan sederhana di papan tulis. Sutradara di tengah, di bawahnya ada penanggung jawab kamera, suara, dan art, lalu produser mengurus izin lokasi dan konsumsi. Saat ada masalah properti, anggota langsung lapor ke kepala art, bukan ke semua orang.

Latihan Cepat:
15 menit: buat bagan organisasi untuk kru 8 orang di kertas A4. Tulis nama dan jabatan, lalu tarik garis laporan dari anggota ke kepala departemen. Periksa apakah ada orang yang menerima perintah dari lebih dari dua atasan, lalu perbaiki.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000801','reading','Topik diskusi',$materi$Kalau kru hanya 5 orang, jabatan apa saja yang menurutmu boleh dirangkap dan mana yang sebaiknya tetap terpisah?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000801' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000802','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Sutradara menentukan visi cerita, mengarahkan akting, dan memutuskan hasil akhir tiap adegan.
- Assistant director (AD) mengatur jadwal syuting, memanggil pemain, dan menjaga waktu di lokasi.
- Sutradara fokus pada kualitas adegan, AD fokus pada kelancaran dan ketepatan waktu.
- Keduanya berkomunikasi terus, tetapi hanya AD yang memberi aba-aba teknis di set.

Contoh Nyata:
Saat syuting di koridor sekolah, sutradara meminta pemain mengulang adegan karena ekspresinya kurang sedih. AD memberi tahu bahwa waktu tinggal 15 menit sebelum koridor dipakai kelas lain, lalu menawarkan dua kali take terakhir. Adegan selesai tanpa mengganggu jadwal sekolah.

Latihan Cepat:
15 menit berpasangan: satu jadi sutradara, satu jadi AD. Sutradara menjelaskan adegan 30 detik, AD membuat urutan kerja 5 langkah beserta perkiraan menitnya. Tukar peran dan bandingkan mana yang lebih sulit.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000802','reading','Topik diskusi',$materi$Apa yang terjadi di lokasi syuting kalau sutradara juga harus mengurus jadwal dan memanggil pemain sendirian?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000802' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000803','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Penulis skenario menulis cerita dalam format adegan, dialog, dan keterangan tempat-waktu.
- Script supervisor mencatat kesinambungan: posisi pemain, properti, kostum, dan dialog tiap take.
- Catatan script supervisor membantu editor memilih take dan menghindari kesalahan sambung gambar.
- Di kru kecil, penulis sering merangkap script supervisor karena paling hafal naskah.

Contoh Nyata:
Dalam adegan kantin, gelas di tangan pemain berpindah dari kanan ke kiri antar take. Script supervisor mencatatnya dan memberi tahu sutradara sebelum pindah adegan. Satu take ulang menyelamatkan editor dari gambar yang janggal.

Latihan Cepat:
15 menit: tonton atau peragakan adegan sederhana 1 menit, misalnya siswa masuk kelas dan duduk. Catat 5 detail kesinambungan: pakaian, benda di tangan, posisi duduk, arah pandang, dan kalimat terakhir. Ulangi adegan dengan satu detail sengaja diubah, lalu temukan perubahannya dari catatanmu.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000803','reading','Topik diskusi',$materi$Kesalahan kesinambungan apa yang paling sering kamu lihat di film atau sinetron, dan bagaimana script supervisor bisa mencegahnya?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000803' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000804','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Director of Photography (DP) menentukan tampilan gambar: sudut kamera, lensa, dan gerak kamera.
- Camera operator menjalankan kamera sesuai arahan DP dan sutradara.
- Asisten kamera menjaga fokus, baterai, kartu memori, dan kebersihan lensa.
- Di kru kecil, DP sering merangkap operator, tetapi urusan baterai dan file tetap harus ada penanggung jawabnya.

Contoh Nyata:
Kru sekolah syuting memakai satu kamera dan satu HP cadangan. DP memutuskan adegan diambil dari sudut rendah agar tokoh terlihat berani, asisten kamera memastikan baterai penuh dan file dibackup tiap jeda. Tidak ada adegan hilang karena kartu memori penuh.

Latihan Cepat:
20 menit: dengan HP, ambil gambar orang yang sama dari tiga sudut: sejajar mata, dari bawah, dan dari atas. Tulis kesan yang muncul dari tiap sudut dalam satu kalimat. Diskusikan sudut mana yang cocok untuk tokoh berani dan tokoh takut.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000804','reading','Topik diskusi',$materi$Menurutmu, lebih penting kamera mahal atau DP yang paham sudut dan cahaya? Jelaskan alasanmu.$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000804' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000805','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Lighting mengatur cahaya agar wajah terlihat jelas dan suasana adegan terasa.
- Tiga cahaya dasar: key light sebagai cahaya utama, fill light melembutkan bayangan, back light memisahkan subjek dari latar.
- Gaffer memimpin tim lighting dan bekerja sama erat dengan DP.
- Di sekolah, cahaya jendela, lampu ruangan, dan reflektor sederhana bisa jadi peralatan utama.

Contoh Nyata:
Adegan wawancara di kelas terlihat gelap karena pemain membelakangi jendela. Tim lighting memutar posisi duduk menghadap jendela dan memakai kertas putih besar sebagai reflektor. Wajah pemain langsung terang tanpa lampu tambahan.

Latihan Cepat:
15 menit: dudukkan teman di dekat jendela. Foto wajahnya dari tiga arah cahaya: menghadap jendela, membelakangi jendela, dan cahaya dari samping. Bandingkan bayangan dan suasana tiap foto, lalu tulis mana yang paling cocok untuk adegan sedih.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000805','reading','Topik diskusi',$materi$Bagaimana cahaya bisa mengubah perasaan penonton terhadap adegan yang dialognya sama persis?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000805' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000801','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Sound recordist merekam dialog sebersih mungkin dan memantau level suara dengan headphone.
- Boom operator memegang mikrofon sedekat mungkin ke pemain tanpa masuk gambar.
- Suara ruangan (room tone) dan suara tambahan direkam terpisah untuk membantu editing.
- Dialog yang rusak sulit diperbaiki, jadi tim suara berhak meminta take ulang.

Contoh Nyata:
Saat syuting di perpustakaan, suara kipas angin menutupi dialog pemain. Sound recordist mendengarnya lewat headphone dan meminta kipas dimatikan selama take. Hasil rekaman bersih dan tidak perlu dubbing ulang.

Latihan Cepat:
15 menit: rekam teman membaca satu kalimat dari jarak 30 cm, 1 meter, dan 3 meter memakai HP. Putar ketiganya dengan volume sama dan catat perbedaan kejelasan serta gema ruangan. Tentukan jarak aman untuk merekam dialog film kelasmu.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000801','reading','Topik diskusi',$materi$Kenapa penonton lebih cepat terganggu oleh suara yang buruk daripada gambar yang kurang tajam?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000801' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000802','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Art department menyiapkan properti, dekorasi, dan tampilan ruang sesuai cerita.
- Wardrobe memilih, menyiapkan, dan menjaga kesinambungan kostum tiap pemain.
- Semua properti dan kostum dicatat dalam daftar agar tidak tertinggal atau tertukar.
- Di kru kecil, barang pinjaman dari rumah dan sekolah adalah sumber utama properti.

Contoh Nyata:
Film tentang siswa tahun 90-an membutuhkan tas jadul dan radio lama. Tim art meminjam dari guru dan orang tua, wardrobe memastikan seragam pemain sama di semua adegan. Daftar pinjaman ditempel di kotak properti agar semua barang kembali ke pemiliknya.

Latihan Cepat:
15 menit: pilih satu adegan, misalnya warung kopi. Buat daftar 8 properti dan 3 kostum yang dibutuhkan, lalu tandai mana yang bisa dipinjam, dibuat sendiri, atau harus dibeli. Tulis nama penanggung jawab tiap barang.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000802','reading','Topik diskusi',$materi$Properti atau kostum apa yang menurutmu paling kuat menunjukkan zaman dan karakter tokoh tanpa perlu dialog?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000802' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000803','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Production designer menentukan tampilan keseluruhan film: warna, ruang, dan gaya visual.
- Makeup artist menyiapkan riasan sesuai karakter, dari natural sampai efek luka sederhana.
- Palet warna yang konsisten membuat film terlihat rapi walau peralatan sederhana.
- Makeup harus diuji di depan kamera karena cahaya mengubah hasil riasan.

Contoh Nyata:
Kru sekolah memilih palet biru dan putih untuk film tentang persahabatan agar terasa segar. Makeup dibuat tipis dan natural karena pemain adalah siswa biasa. Hasil gambar terlihat seragam dari adegan kelas sampai adegan lapangan.

Latihan Cepat:
15 menit: pilih satu tema film, lalu tentukan 3 warna utama dan tempel contoh warnanya dari kertas atau majalah. Tulis alasan tiap warna dan contoh benda di lokasi yang sesuai. Periksa apakah kostum pemainmu bertabrakan dengan palet itu.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000803','reading','Topik diskusi',$materi$Kalau film bercerita tentang kesedihan, warna dan makeup seperti apa yang akan kamu pilih, dan kenapa?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000803' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000804','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Produser bertanggung jawab atas anggaran, izin, jadwal besar, dan kelancaran produksi.
- Production manager mengatur kebutuhan harian: lokasi, transportasi, konsumsi, dan peralatan.
- Anggaran sederhana dan daftar kebutuhan mencegah biaya membengkak di tengah jalan.
- Di kru sekolah, produser juga jadi penghubung dengan guru dan pihak sekolah.

Contoh Nyata:
Sebelum syuting, produser kru sekolah mengajukan izin memakai aula dan membuat anggaran Rp150.000 untuk konsumsi dan baterai. Karena semua tercatat, tidak ada anggota yang menalangi biaya sendiri. Syuting berjalan tanpa teguran dari pihak sekolah.

Latihan Cepat:
20 menit: buat anggaran syuting satu hari untuk kru 8 orang. Rinci biaya konsumsi, transportasi, baterai, dan cadangan 10 persen. Jumlahkan, lalu cari dua pos yang bisa dihemat tanpa mengganggu syuting.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000804','reading','Topik diskusi',$materi$Menurutmu, kenapa film dengan cerita bagus bisa gagal selesai hanya karena manajemen produksinya berantakan?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000804' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000805','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Pembagian jobdesk mempertimbangkan kemampuan, minat, dan beban kerja tiap orang.
- Setiap jabatan ditulis tugasnya secara singkat agar tidak ada pekerjaan yang terlewat.
- Rangkap jabatan boleh, asal tidak bentrok waktu, misalnya AD tidak merangkap pemain utama.
- Simulasi sebelum syuting sungguhan mengungkap jabatan yang kosong atau terlalu berat.

Contoh Nyata:
Kru 8 orang mensimulasikan syuting adegan 1 menit di kelas. Ternyata penanggung jawab suara juga ditugasi memegang properti sehingga boom sering terlambat. Jobdesk digeser, dan simulasi kedua berjalan lancar tanpa ada yang menganggur.

Latihan Cepat:
20 menit berkelompok 6-8 orang: bagi jobdesk sutradara, AD, kamera, suara, art, dan produser. Syuting adegan sederhana 30 detik dua kali. Setelahnya, tiap orang menyebut satu tugas yang terasa berat dan satu usulan perbaikan pembagian.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000805','reading','Topik diskusi',$materi$Dari semua jobdesk yang sudah dipelajari, jabatan mana yang paling ingin kamu coba, dan kemampuan apa yang perlu kamu latih untuk itu?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000805' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('30000000-0000-4000-8000-000000000009','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Produksi film adalah kerja mengatur orang, waktu, dan biaya agar ide jadi karya selesai
- Film pendek sekolah bisa bagus dengan biaya kecil asal direncanakan rapi
- Satu orang boleh merangkap peran, tetapi tugas tiap peran tetap harus jelas
- Target akhir course: satu paket produksi yang siap syuting dan bisa dievaluasi

Contoh Nyata:
Tim kelas membuat film pendek 5 menit tentang kantin sekolah dengan dana Rp150.000 untuk konsumsi dan properti. Karena jadwal, lokasi, dan tugas dibagi sejak awal, syuting selesai dalam satu sore tanpa mengulang banyak adegan.

Latihan Cepat:
Dalam 15 menit, tulis ide film pendekmu dalam 3 kalimat: tokoh utama, masalahnya, dan akhir cerita. Lalu buat daftar 5 orang atau peran yang kamu butuhkan dan satu tugas utama untuk masing-masing peran.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '30000000-0000-4000-8000-000000000009','reading','Topik diskusi',$materi$Menurutmu, apa yang lebih sering membuat film sekolah gagal selesai: kurang alat, kurang dana, atau kurang perencanaan? Mengapa?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='30000000-0000-4000-8000-000000000009' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000901','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Lima tahap utama: development, pre-production, production, post-production, distribusi
- Development mematangkan ide dan skenario sebelum uang dikeluarkan
- Pre-production menyiapkan semua kebutuhan agar hari syuting tidak kacau
- Melewatkan satu tahap biasanya membuat tahap berikutnya lebih mahal dan lama

Contoh Nyata:
Sebuah tim langsung syuting tanpa membaca ulang skenario, lalu baru sadar adegan hujan butuh payung dan baju ganti. Mereka berhenti 1 jam untuk mencari properti dan membayar ojek online Rp40.000, padahal itu bisa disiapkan sehari sebelumnya.

Latihan Cepat:
Dalam 10 menit, buat garis waktu 5 tahap produksi untuk film pendekmu. Tulis satu kegiatan nyata di tiap tahap dan perkiraan harinya, misalnya development hari Senin dan syuting hari Sabtu.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000901','reading','Topik diskusi',$materi$Tahap mana yang menurutmu paling sering diremehkan siswa, dan apa akibatnya saat syuting?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000901' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000902','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Development: logline, sinopsis, skenario, dan alasan cerita ini layak dibuat
- Pre-production: breakdown, budget, jadwal, casting, lokasi, dan perizinan
- Skenario pendek lebih aman: 3-7 halaman untuk film 3-7 menit
- Semua keputusan penting ditulis, bukan hanya dibicarakan di grup chat

Contoh Nyata:
Tim mengubah ide 'siswa terlambat' menjadi skenario 5 halaman dengan 3 lokasi di sekolah. Dengan lokasi yang sedikit, mereka tidak perlu sewa tempat dan cukup menyiapkan Rp75.000 untuk properti kecil dan air minum kru.

Latihan Cepat:
Dalam 20 menit, tulis logline satu kalimat dan sinopsis 5 kalimat untuk filmmu. Setelah itu buat checklist pre-production berisi 8 hal yang harus siap sebelum syuting dan tandai siapa penanggung jawabnya.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000902','reading','Topik diskusi',$materi$Kapan sebuah ide sebaiknya diubah atau dibatalkan sebelum masuk pre-production?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000902' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000903','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Breakdown memecah skenario per adegan: lokasi, waktu, tokoh, properti, kostum, suara
- Tandai kebutuhan khusus seperti hujan, kendaraan, makanan, atau efek sederhana
- Breakdown menjadi dasar budget dan jadwal, bukan dokumen terpisah
- Satu tabel sederhana lebih berguna daripada catatan panjang yang sulit dibaca

Contoh Nyata:
Dari skenario 6 adegan, tim menemukan kebutuhan 2 seragam berbeda, 1 sepeda, dan 1 piring nasi untuk adegan makan. Karena terdeteksi sejak breakdown, mereka meminjam sepeda dari teman dan hanya membeli nasi Rp20.000 pada hari syuting.

Latihan Cepat:
Dalam 20 menit, ambil 1 halaman skenario atau buat adegan pendek sendiri. Buat tabel breakdown dengan kolom adegan, lokasi, tokoh, properti, kostum, dan kebutuhan khusus, lalu isi minimal 3 adegan.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000903','reading','Topik diskusi',$materi$Kebutuhan apa yang paling mudah terlupa dalam breakdown, dan bagaimana cara mengeceknya?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000903' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000904','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Budget dibagi per pos: konsumsi, transportasi, properti, kostum, dan cadangan
- Sisihkan dana cadangan sekitar 10 persen untuk kebutuhan mendadak
- Catat setiap pengeluaran sekecil apa pun beserta siapa yang membayar
- Pinjam dan pakai ulang dulu sebelum membeli atau menyewa

Contoh Nyata:
Tim menyusun budget Rp300.000: konsumsi Rp120.000, transportasi Rp60.000, properti Rp70.000, dan cadangan Rp50.000. Saat baterai kamera habis, cadangan dipakai membeli baterai Rp35.000 sehingga syuting tidak berhenti.

Latihan Cepat:
Dalam 15 menit, buat budget film pendek dengan total maksimal Rp250.000. Bagi ke minimal 5 pos, tambahkan dana cadangan, dan tulis satu cara menghemat di tiap pos tanpa menurunkan kualitas cerita.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000904','reading','Topik diskusi',$materi$Jika dana hanya cukup untuk dua dari tiga hal ini, mana yang kamu prioritaskan: konsumsi kru, properti bagus, atau transportasi yang nyaman? Mengapa?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000904' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000905','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Jadwal syuting disusun per lokasi dan ketersediaan pemain, bukan urutan cerita
- Adegan di lokasi yang sama dikumpulkan dalam satu blok waktu
- Sediakan waktu cadangan untuk keterlambatan, hujan, atau adegan ulang
- Call sheet berisi jam kumpul, lokasi, adegan, dan kontak penanggung jawab

Contoh Nyata:
Tim menjadwalkan semua adegan kelas pukul 08.00-11.00 dan adegan lapangan pukul 15.00-17.00 agar cahaya sore bagus. Dengan pengelompokan ini, mereka tidak bolak-balik memindah alat dan selesai 30 menit lebih cepat dari rencana.

Latihan Cepat:
Dalam 20 menit, buat shooting schedule satu hari untuk 6 adegan di 2 lokasi. Tulis jam mulai, jam selesai, lokasi, pemain yang dibutuhkan, dan sisipkan satu blok cadangan 30 menit.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000905','reading','Topik diskusi',$materi$Apa yang kamu lakukan jika pemain utama hanya bisa datang 2 jam, padahal jadwal syutingmu 6 jam?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000905' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000901','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Survei lokasi sebelum syuting: cahaya, suara, listrik, toilet, dan tempat istirahat
- Minta izin tertulis dari sekolah atau pemilik tempat, jangan hanya izin lisan
- Logistik mencakup alat, konsumsi, transportasi, keamanan, dan kebersihan lokasi
- Tinggalkan lokasi lebih bersih daripada saat kamu datang

Contoh Nyata:
Tim meminta izin memakai aula sekolah hari Sabtu dan mendapat syarat selesai sebelum pukul 16.00. Mereka membawa kabel rol sendiri, menyiapkan air minum Rp30.000, dan menunjuk satu orang khusus untuk memastikan aula kembali rapi.

Latihan Cepat:
Dalam 15 menit, pilih satu lokasi syuting di sekolahmu dan buat daftar cek survei 8 poin. Lalu tulis draf pesan izin singkat kepada guru atau pemilik lokasi yang menyebutkan hari, jam, jumlah orang, dan kegiatanmu.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000901','reading','Topik diskusi',$materi$Mengapa izin tertulis tetap penting walaupun pemilik lokasi adalah teman atau guru yang sudah akrab?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000901' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000902','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Peran inti: sutradara, produser, kameramen, penata suara, dan penata artistik
- Satu orang memberi keputusan akhir di set agar instruksi tidak bertabrakan
- Briefing singkat sebelum syuting mencegah salah paham di tengah adegan
- Hargai waktu kru: mulai tepat waktu dan umumkan perubahan jadwal secepatnya

Contoh Nyata:
Dalam tim berisi 7 orang, produser membuat grup khusus produksi dan mengirim call sheet malam sebelumnya. Saat satu pemain terlambat 20 menit, semua kru langsung tahu adegan mana yang dimajukan, sehingga tidak ada yang menunggu tanpa pekerjaan.

Latihan Cepat:
Dalam 10 menit, buat bagan kru untuk tim 6 orang dan tulis tugas utama tiap peran dalam satu kalimat. Tambahkan aturan komunikasi timmu, misalnya siapa yang boleh mengubah jadwal dan bagaimana pengumumannya.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000902','reading','Topik diskusi',$materi$Bagaimana cara menegur anggota tim yang sering terlambat tanpa membuat suasana tim rusak?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000902' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000903','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Di hari syuting, produser menjaga jadwal dan sutradara menjaga kualitas adegan
- Masalah di set diselesaikan dengan urutan: amankan orang, nilai dampak, pilih solusi tercepat
- Selalu punya rencana B untuk hujan, pemain absen, dan alat rusak
- Catat take terbaik dan masalah tiap adegan untuk memudahkan editing

Contoh Nyata:
Hujan turun saat adegan lapangan belum selesai, jadi tim memindah syuting ke koridor dan mengubah dialog seperlunya. Adegan tetap masuk akal, jadwal tidak molor, dan mereka hanya keluar Rp25.000 untuk plastik pelindung alat.

Latihan Cepat:
Dalam 15 menit, tulis 3 masalah yang mungkin terjadi saat syuting filmmu. Untuk tiap masalah, tulis rencana B yang bisa dijalankan dalam 10 menit tanpa menambah biaya besar.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000903','reading','Topik diskusi',$materi$Kapan sebuah adegan sebaiknya diulang, dan kapan sebaiknya diterima apa adanya demi jadwal?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000903' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000904','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Post-production: memilih take, editing gambar, suara, musik, warna, dan subtitle
- Cadangkan file mentah di dua tempat sebelum mulai mengedit
- Pastikan musik dan gambar yang dipakai bebas hak cipta atau sudah berizin
- Distribusi dipilih sesuai penonton: pemutaran sekolah, festival, atau media sosial

Contoh Nyata:
Tim menyimpan file syuting di laptop dan flashdisk seharga Rp65.000 yang dibeli dari dana cadangan. Film selesai diedit dalam 4 hari, lalu diputar di aula sekolah dan diunggah ke kanal kelas dengan subtitle Bahasa Indonesia.

Latihan Cepat:
Dalam 15 menit, buat rencana post-production filmmu: urutan pekerjaan editing, siapa yang mengerjakan, dan target hari selesai. Lalu pilih satu jalur distribusi utama dan tulis alasanmu dalam 2 kalimat.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000904','reading','Topik diskusi',$materi$Apa risiko terbesar jika film diunggah ke media sosial tanpa mengecek hak musik dan izin wajah pemain?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000904' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000905','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Laporan produksi merangkum jadwal nyata, biaya nyata, dan masalah yang terjadi
- Bandingkan rencana awal dengan hasil akhir untuk melihat selisihnya
- Evaluasi membahas proses dan karya, bukan menyalahkan orang
- Tulis 3 pelajaran utama yang akan dipakai di produksi berikutnya

Contoh Nyata:
Budget awal tim Rp300.000 dan biaya nyata Rp272.000 karena properti berhasil dipinjam. Dalam laporan, mereka mencatat penghematan itu dan juga keterlambatan 1 jam akibat izin lokasi yang baru diurus di hari syuting.

Latihan Cepat:
Dalam 20 menit, buat laporan produksi satu halaman untuk film atau proyek kelompok yang pernah kamu buat. Isi dengan rencana awal, hasil nyata, total biaya, satu masalah terbesar, dan 3 pelajaran untuk proyek berikutnya.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000905','reading','Topik diskusi',$materi$Pelajaran apa dari evaluasi produksi yang paling berharga untuk filmmu berikutnya, dan mengapa?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000905' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('30000000-0000-4000-8000-00000000000a','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Akting kamera itu jujur, bukan dibuat-buat
- HP cukup untuk mulai berlatih
- Berani tampil, tetap sopan dan aman
- Latihan sedikit tapi rutin lebih bagus

Contoh Nyata:
Seorang siswa merekam perkenalan 30 detik dengan HP yang disandarkan di buku. Ia menatap kamera, tersenyum, lalu menyebut nama dan hobinya dengan suara jelas. Hasilnya sederhana, tetapi penonton langsung merasa dekat dengannya.

Latihan Cepat:
10 menit: sandarkan HP setinggi mata, rekam perkenalan 30 detik. Tonton sekali, catat satu hal bagus dan satu hal yang mau diperbaiki. Rekam ulang satu kali dengan perbaikan itu.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '30000000-0000-4000-8000-00000000000a','reading','Topik diskusi',$materi$Menurutmu, apa bedanya tampil natural dan tampil berlebihan di depan kamera?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='30000000-0000-4000-8000-00000000000a' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000a01','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Panggung: gerakan dan suara lebih besar
- Kamera: detail kecil terlihat jelas
- Close-up menangkap kedipan dan napas
- Sesuaikan energi dengan jarak kamera

Contoh Nyata:
Di panggung, aktor mengangkat tangan lebar agar penonton belakang melihat. Di depan HP jarak satu meter, gerakan yang sama terasa berlebihan dan keluar frame. Cukup angkat tangan setinggi dada, ekspresinya sudah terbaca.

Latihan Cepat:
15 menit: ucapkan kalimat 'Aku sudah sampai' tiga cara, yaitu gaya panggung, gaya kamera jauh, dan gaya close-up. Rekam ketiganya, lalu bandingkan mana yang paling pas untuk tiap jarak.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000a01','reading','Topik diskusi',$materi$Kenapa akting yang bagus di panggung bisa terasa aneh saat direkam dari dekat?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000a01' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000a02','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Kenali keinginan karakter
- Kenali rasa takut atau hambatannya
- Tentukan kebiasaan kecilnya
- Pikirkan sebelum berbicara

Contoh Nyata:
Karakter Rani ingin ikut lomba menyanyi, tetapi takut ditertawakan teman. Kebiasaan kecilnya memegang ujung lengan baju saat gugup. Dari situ, cara Rani berjalan dan berbicara jadi punya alasan yang jelas.

Latihan Cepat:
15 menit: buat kartu karakter berisi nama, keinginan, ketakutan, dan satu kebiasaan. Lalu rekam karakter itu memperkenalkan diri 45 detik tanpa menyebut isi kartunya secara langsung.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000a02','reading','Topik diskusi',$materi$Bagian mana dari karakter yang paling membantumu menentukan cara dia berbicara?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000a02' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000a03','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Emosi mulai dari pikiran, bukan wajah
- Mata dan alis sangat terbaca kamera
- Jangan memaksa menangis atau marah
- Beri jeda agar emosi terasa

Contoh Nyata:
Aktor membaca pesan bahwa lombanya dibatalkan. Ia diam dua detik, menunduk, lalu tersenyum tipis sambil berkata tidak apa-apa. Jeda singkat itu membuat kecewanya terasa lebih nyata daripada langsung menangis keras.

Latihan Cepat:
15 menit: rekam wajahmu menerima tiga kabar berbeda, yaitu kabar baik, kabar mengecewakan, dan kabar mengejutkan, masing-masing tanpa dialog. Tonton tanpa suara dan cek apakah emosinya terbaca.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000a03','reading','Topik diskusi',$materi$Emosi apa yang paling sulit kamu tunjukkan tanpa kata-kata, dan kenapa?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000a03' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000a04','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Tubuh ikut bercerita
- Gerakan kecil bisa bermakna besar
- Hindari gerakan berulang tanpa alasan
- Postur menunjukkan rasa percaya diri

Contoh Nyata:
Karakter yang sedang menunggu hasil ujian duduk tegak, tetapi kakinya bergerak terus dan tangannya meremas kertas. Tanpa dialog pun penonton paham ia cemas. Saat hasilnya bagus, bahunya turun dan napasnya lega.

Latihan Cepat:
10 menit: rekam adegan menunggu seseorang selama 40 detik tanpa bicara. Tunjukkan bosan, lalu cemas, lalu lega hanya lewat postur, tangan, dan arah pandangan.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000a04','reading','Topik diskusi',$materi$Gerakan tubuh apa yang menurutmu paling jujur menunjukkan rasa gugup?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000a04' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('31000000-0000-4000-8000-000000000a05','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Ucapkan kata dengan jelas dan tuntas
- Atur napas sebelum kalimat panjang
- Tekankan kata yang paling penting
- Dengarkan lawan main sebelum menjawab

Contoh Nyata:
Kalimat 'Besok aku berangkat pagi-pagi sekali' terdengar datar jika diucapkan cepat. Jika kata 'pagi-pagi sekali' diberi tekanan dan jeda sebelumnya, penonton langsung paham bagian pentingnya. Artikulasi yang jelas membuat dialog mudah diikuti.

Latihan Cepat:
15 menit: pilih satu kalimat, rekam dengan tiga tekanan kata yang berbeda. Lalu baca satu paragraf pendek perlahan, pastikan akhir tiap kata terdengar jelas di rekaman HP.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '31000000-0000-4000-8000-000000000a05','reading','Topik diskusi',$materi$Apa yang membuat dialog terdengar seperti hafalan, bukan seperti orang sungguhan berbicara?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='31000000-0000-4000-8000-000000000a05' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000a01','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Blocking adalah posisi dan gerak aktor
- Tandai titik berdiri sebelum rekam
- Jangan membelakangi kamera tanpa alasan
- Gerak harus membantu cerita

Contoh Nyata:
Dalam adegan dua teman berdamai, aktor A berdiri dekat pintu dan aktor B duduk di kursi. A berjalan mendekat perlahan, lalu duduk di samping B. Perpindahan posisi itu menunjukkan hubungan mereka membaik tanpa perlu banyak dialog.

Latihan Cepat:
20 menit: buat blocking sederhana masuk ruangan, mengambil buku, lalu duduk. Tandai tiga titik dengan kertas di lantai, rekam, dan cek apakah wajahmu tetap terlihat di tiap titik.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000a01','reading','Topik diskusi',$materi$Bagaimana posisi aktor bisa menunjukkan siapa yang sedang berkuasa dalam adegan?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000a01' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000a02','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Continuity menjaga adegan tetap nyambung
- Ingat posisi tangan dan arah pandang
- Perhatikan benda yang kamu pegang
- Catat detail sebelum take berikutnya

Contoh Nyata:
Pada take pertama, aktor memegang gelas dengan tangan kanan. Jika take berikutnya gelas tiba-tiba di tangan kiri, penonton akan merasa ada yang janggal. Detail kecil seperti itu penting saat adegan disambung saat editing.

Latihan Cepat:
15 menit: rekam adegan menuang air dan minum dalam dua take dari sudut berbeda. Sebelum take kedua, catat posisi gelas, tangan yang memegang, dan arah pandanganmu, lalu samakan.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000a02','reading','Topik diskusi',$materi$Detail continuity apa yang paling sering kamu lupakan saat merekam ulang adegan?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000a02' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000a03','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Audition menilai kecocokan, bukan kesempurnaan
- Siapkan perkenalan singkat dan jelas
- Pahami karakter sebelum tampil
- Terima hasil dengan sikap profesional

Contoh Nyata:
Seorang siswa mengikuti audition peran ketua kelas. Ia memperkenalkan diri 20 detik, lalu memainkan adegan menenangkan teman yang panik. Sikapnya tenang dan dialognya jelas, sehingga sutradara mudah membayangkannya dalam peran itu.

Latihan Cepat:
20 menit: rekam video audition berisi perkenalan 20 detik dan satu adegan 40 detik. Tonton kembali dan nilai kejelasan suara, ekspresi, dan kesesuaian dengan karakter yang kamu pilih.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000a03','reading','Topik diskusi',$materi$Selain kemampuan akting, sikap apa yang membuat seseorang layak dipilih dalam casting?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000a03' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000a04','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Pahami tujuan adegan sebelum rekam
- Latih dialog sampai tidak kaku
- Rekam beberapa take, pilih yang terbaik
- Jaga keamanan dan kenyamanan semua orang

Contoh Nyata:
Adegan sederhana tentang siswa yang menemukan dompet di koridor bisa terasa hidup jika aktor menunjukkan ragu, melihat sekeliling, lalu memutuskan menyerahkannya ke guru. Urutan reaksi itu membuat penonton mengikuti pilihan karakternya.

Latihan Cepat:
20 menit: tulis adegan 6 sampai 8 baris dialog, latih dua kali tanpa kamera, lalu rekam tiga take dengan HP. Pilih take terbaik dan tulis alasan pilihanmu dalam dua kalimat.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000a04','reading','Topik diskusi',$materi$Bagian mana dari adeganmu yang paling terasa hidup, dan apa penyebabnya?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000a04' and kind='reading' and title='Topik diskusi');
insert into public.lesson_resources (lesson_id,kind,title,body) values ('32000000-0000-4000-8000-000000000a05','reading','Materi Inti SINEVERSE — Poin Kunci, Contoh, Latihan',$materi$Poin Kunci:
- Nilai penampilan dari bukti di rekaman
- Pisahkan hal bagus dan yang perlu diperbaiki
- Fokus pada satu perbaikan tiap latihan
- Beri masukan sopan dan spesifik

Contoh Nyata:
Setelah menonton rekamannya, seorang siswa sadar suaranya jelas tetapi pandangannya sering turun. Ia tidak mengubah semuanya sekaligus, melainkan berlatih menatap lawan main pada take berikutnya. Perbaikannya kecil, tetapi hasilnya langsung terlihat.

Latihan Cepat:
15 menit: tonton satu rekaman penampilanmu, tulis dua kekuatan dan dua hal yang perlu diperbaiki. Rekam ulang bagian yang sama dengan fokus pada satu perbaikan saja, lalu bandingkan.$materi$);
insert into public.lesson_resources (lesson_id,kind,title,body) select '32000000-0000-4000-8000-000000000a05','reading','Topik diskusi',$materi$Masukan seperti apa yang paling membantumu berkembang tanpa membuatmu patah semangat?$materi$ where not exists (select 1 from public.lesson_resources where lesson_id='32000000-0000-4000-8000-000000000a05' and kind='reading' and title='Topik diskusi');
commit;
