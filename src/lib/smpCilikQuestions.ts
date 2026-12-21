// Soal tambahan Cek Awal (Pretest) dan Cek Akhir (Posttest)
// Sineas Cilik (21 Des 2026). Melengkapi soal yang sudah ada:
// Pretest 3 soal di smpCilikPretest.ts + 2 soal di sini = 5 soal
// per pertemuan; Posttest 3 soal di smpCilikDetail.quiz + 7 soal
// di sini = 10 soal per pertemuan. Bahasa sederhana anak SMP,
// istilah film asli, solo di rumah cukup kamera HP. Pretest
// mengukur pemahaman awal, Posttest mengukur setelah belajar
// dengan contoh situasi. Tanpa peringkat dan tanpa persen.
import type { CilikQuizQ } from './smpCilikDetail'

const q = (question: string, options: string[], answer: number, why: string): CilikQuizQ => ({
  q: question,
  options,
  answer,
  why,
})

export const CILIK_PRETEST_EXTRA: Record<number, CilikQuizQ[]> = {
  1: [
    q('Tokoh terlihat setengah badan, gerak tangan dan wajahnya sama-sama terlihat. Itu…', ['Close Up', 'Medium Shot', 'Long Shot'], 1, 'Medium Shot menunjukkan gerak dan ekspresi sekaligus.'),
    q('Kamera dari bawah membuat tokoh terasa…', ['Kecil dan lemah', 'Hilang dari layar', 'Besar dan gagah'], 2, 'Angle dari bawah membuat tokoh terlihat gagah.'),
  ],
  2: [
    q('Orang yang mau kamu rekam ternyata menolak. Yang benar…', ['Tetap rekam diam-diam', 'Hormati penolakannya, ganti subjek dengan benda', 'Paksa sampai mau'], 1, 'Penolakan harus dihormati. Benda di rumah juga bisa jadi subjek.'),
    q('AI membantumu mencari ide cerita. Yang jujur adalah…', ['Tulis bantuan AI apa adanya di catatan proses', 'Akui semua karyamu sendiri', 'Sembunyikan dari mentor'], 0, 'Bantuan AI boleh, asal ditulis jujur apa adanya.'),
  ],
  3: [
    q('Pertanyaan yang membantu menemukan ide cerita adalah…', ['Berapa harga kameranya?', 'Siapa yang paling terkenal?', 'Apa yang terjadi kalau…?'], 2, 'Pertanyaan “Apa yang terjadi kalau…?” memancing ide dari hal kecil.'),
    q('Saat mencari ide, langkah yang baik adalah…', ['Buang ide yang sederhana', 'Tunggu ide besar datang', 'Tulis semua ide dulu, jangan langsung menilai'], 2, 'Tulis dulu semua ide, baru pilih yang paling bisa direkam.'),
  ],
  4: [
    q('Penonton peduli pada tokoh karena tokoh…', ['Punya keinginan yang jelas', 'Selalu diam', 'Tidak punya masalah'], 0, 'Keinginan tokoh membuat penonton ingin mengikutinya.'),
    q('Satu kotak storyboard berisi…', ['Seluruh film', 'Satu gambar penting', 'Daftar pemain'], 1, 'Satu kotak untuk satu gambar penting dalam cerita.'),
  ],
  5: [
    q('Framing artinya…', ['Mengatur isi gambar di layar', 'Menambah musik', 'Memotong klip'], 0, 'Framing adalah mengatur apa yang terlihat di layar.'),
    q('Supaya HP stabil saat merekam, pegang HP dengan…', ['Satu tangan sambil berjalan', 'Ujung jari saja', 'Dua tangan, siku menempel badan'], 2, 'Dua tangan dan siku menempel badan membuat gambar stabil.'),
  ],
  6: [
    q('Long Shot di awal kegiatan gunanya…', ['Menunjukkan tempatnya dulu', 'Menunjukkan detail kecil', 'Menutup cerita'], 0, 'Long Shot membuka tempat supaya penonton paham di mana kejadiannya.'),
    q('Medium Shot paling cocok menunjukkan…', ['Seluruh kota', 'Gerak tokoh saat beraktivitas', 'Langit yang luas'], 1, 'Medium Shot menunjukkan gerak dan ekspresi tokoh.'),
  ],
  7: [
    q('Ruangan yang baik untuk merekam suara adalah…', ['Ruangan tenang, kipas dan TV dimatikan', 'Dekat jalan raya', 'Sambil TV menyala keras'], 0, 'Ruangan tenang membuat suaramu terekam jelas.'),
    q('Gerakan Pan dan Tilt sebaiknya…', ['Cepat dan menyentak', 'Pelan, mulai dan berhenti dengan lembut', 'Berputar-putar'], 1, 'Gerakan pelan membuat penonton nyaman, tidak pusing.'),
  ],
  8: [
    q('Untuk mengedit film pendek, yang kamu butuhkan adalah…', ['Studio besar', 'Komputer mahal', 'Aplikasi edit gratis di HP'], 2, 'Aplikasi edit gratis di HP sudah cukup untuk mulai.'),
    q('Bagian tengah cerita biasanya berisi…', ['Judul film', 'Usaha tokoh menghadapi masalah', 'Credit akhir'], 1, 'Di tengah, tokoh berusaha mengatasi masalahnya.'),
  ],
  9: [
    q('Judul film mudah terbaca bila hurufnya…', ['Besar dan warnanya kontras', 'Kecil dan pucat', 'Berputar cepat'], 0, 'Huruf besar dan kontras terbaca jelas oleh penonton.'),
    q('Selain judul, di awal film sebaiknya tertulis…', ['Alamat rumahmu', 'Nomor HP-mu', 'Namamu sebagai pembuat film'], 2, 'Namamu sebagai pembuat film boleh dan sebaiknya ditulis.'),
  ],
  10: [
    q('Storyboard film solo 1–3 menit biasanya berisi…', ['6–10 kotak gambar', '100 kotak gambar', '1 kotak saja'], 0, 'Enam sampai sepuluh kotak cukup untuk film solo pendek.'),
    q('Sebelum hari syuting, benda dan tempat syuting sebaiknya…', ['Dibiarkan saja', 'Disiapkan di rumah', 'Dipinjam dari kota lain'], 1, 'Benda dan tempat yang siap membuat syuting lancar.'),
  ],
  11: [
    q('Setelah satu gambar selesai direkam, shot list sebaiknya…', ['Dicentang', 'Dibuang', 'Disembunyikan'], 0, 'Centang membantu memastikan tidak ada gambar yang terlewat.'),
    q('Satu gambar hasil rekamanmu gagal. Sebaiknya…', ['Biarkan saja', 'Tunggu bulan depan', 'Rekam ulang selagi masih di tempat'], 2, 'Merekam ulang di tempat yang sama lebih mudah dan cepat.'),
  ],
  12: [
    q('Refleksi di akhir film berisi…', ['Cerita tentang belajarmu membuat film', 'Alamat rumahmu', 'Kata sandi akunmu'], 0, 'Refleksi menceritakan apa yang kamu pelajari dan banggakan.'),
    q('Setelah film selesai, file akhir dan klip aslinya sebaiknya…', ['Dihapus semua', 'Disimpan baik-baik', 'Dibagikan ke semua orang'], 1, 'Simpan file akhir dan klip asli sebagai karyamu dan cadanganmu.'),
  ],
}

export const CILIK_POSTTEST_EXTRA: Record<number, CilikQuizQ[]> = {
  1: [
    q('Kamu mau penonton tahu dulu bahwa adegan terjadi di dapur. Shot Size yang tepat…', ['Close Up', 'Long Shot', 'Medium Shot'], 1, 'Long Shot menunjukkan tokoh utuh dan tempatnya.'),
    q('Tokoh mengangkat cangkir sambil tersenyum, gerak dan wajahnya terlihat. Itu…', ['Medium Shot', 'Long Shot', 'Close Up'], 0, 'Medium Shot memperlihatkan gerak tangan dan ekspresi bersama.'),
    q('Mata tokoh berkaca-kaca di momen paling sedih. Gambar yang paling terasa…', ['Long Shot dari pintu', 'Medium Shot setengah badan', 'Close Up wajah tokoh'], 2, 'Close Up membuat penonton dekat dengan perasaan tokoh.'),
    q('Shot Size berubah terutama karena…', ['Jarak kamera ke subjek', 'Warna baju tokoh', 'Suara di ruangan'], 0, 'Maju dan mundur dengan kaki mengubah ukuran gambar.'),
    q('Lampu kamar yang hangat dan terang membuat adegan terasa…', ['Tegang dan sepi', 'Ceria dan akrab', 'Gelap dan menakutkan'], 1, 'Cahaya terang dan hangat terasa ceria dan akrab.'),
    q('Kamera dari atas membuat tokoh terasa…', ['Gagah', 'Besar', 'Kecil atau lemah'], 2, 'Angle dari atas membuat tokoh terlihat kecil.'),
    q('Bonekamu kepotong di tepi layar tanpa sengaja. Yang kamu lakukan…', ['Geser HP sampai boneka utuh di layar', 'Biarkan saja', 'Zoom sampai makin kepotong'], 0, 'Atur posisi HP supaya subjek tidak kepotong tanpa sengaja.'),
  ],
  2: [
    q('Di latar rekaman terlihat alamat rumah pada paket. Yang benar…', ['Biarkan, tidak apa-apa', 'Geser kamera supaya alamat tidak terlihat', 'Perbesar gambarnya'], 1, 'Alamat rumah adalah data pribadi, jangan sampai terlihat.'),
    q('Saat minta izin merekam, kamu sebaiknya menjelaskan…', ['Filmnya untuk apa dan akan ditayangkan di mana', 'Harga HP-mu', 'Alamat rumahmu'], 0, 'Orang berhak tahu filmnya untuk apa dan tayang di mana.'),
    q('Kata sandi akunmu sebaiknya…', ['Dibagikan ke teman', 'Ditulis di film', 'Tidak pernah dibagikan ke siapa pun'], 2, 'Akun dan kata sandi tidak pernah dibagikan.'),
    q('Kakakmu menolak tampil di filmmu. Pilihan yang aman…', ['Rekam kakak diam-diam', 'Rekam benda di rumah sebagai subjek', 'Paksa kakak tampil'], 1, 'Hormati penolakan, benda di rumah tetap bisa bercerita.'),
    q('Nama sekolahmu terbaca jelas di seragam pada rekaman. Sebaiknya…', ['Hindari atau geser kamera supaya tidak terbaca', 'Tampilkan besar-besar', 'Tulis juga di judul'], 0, 'Nama sekolah adalah data pribadi yang harus dijaga.'),
    q('Karyamu sendiri selesai dibuat. Di credit akhir kamu menulis…', ['Alamat rumahmu', 'Namamu sebagai pembuatnya', 'Nomor HP-mu'], 1, 'Karyamu berharga, tulis namamu di credit.'),
    q('Ide awal filmmu dibantu AI, naskah dan rekaman kamu buat sendiri. Catatan yang jujur…', ['“Semua kubuat tanpa bantuan apa pun.”', '“Film ini rekaman AI.”', '“Ide awal dibantu AI, naskah dan rekaman kubuat sendiri.”'], 2, 'Tulis bantuan AI apa adanya, jangan mengaku karya AI sebagai rekamanmu.'),
  ],
  3: [
    q('Premis: “Rani mau membuat teh untuk ibu. Gula di dapur ternyata habis.” Masalahnya adalah…', ['Rani membuat teh', 'Ibu menunggu', 'Gula di dapur habis'], 2, 'Kalimat kedua premis berisi masalah yang menghalangi tokoh.'),
    q('Kalimat pertama premis berisi…', ['Akhir cerita', 'Siapa tokohnya dan apa maunya', 'Sumber musik'], 1, 'Premis dimulai dari tokoh dan keinginannya.'),
    q('Premismu hanya berisi tokoh, tanpa masalah. Perbaikannya…', ['Tambahkan rintangan yang menghalangi tokoh', 'Hapus tokohnya', 'Panjangkan judulnya'], 0, 'Tokoh plus masalah membuat premis jadi cerita.'),
    q('Ide mana yang paling bisa kamu rekam dan selesaikan di rumah?', ['Petualangan di luar negeri', 'Film dengan seratus pemain', 'Cangkir kesayangan hilang sebelum sarapan'], 2, 'Ide sederhana di rumah bisa direkam hari ini juga.'),
    q('Kamu keliling rumah dan mencatat 5 benda menarik. Itu langkah untuk…', ['Mencari ide cerita', 'Mengedit film', 'Memilih musik'], 0, 'Benda dan kegiatan di rumah adalah sumber ide.'),
    q('Benda pilihanmu adalah payung. Pertanyaan pemancing idenya…', ['Berapa harga payung ini?', 'Apa yang terjadi kalau payung ini hilang saat hujan?', 'Payung ini merek apa?'], 1, 'Pertanyaan “Apa yang terjadi kalau…?” mengubah benda jadi cerita.'),
    q('Ide besar yang berhenti di tengah jalan dibandingkan ide sederhana yang selesai…', ['Ide besar selalu lebih baik', 'Keduanya sama saja', 'Ide sederhana yang selesai lebih baik'], 2, 'Selesai lebih penting daripada besar.'),
  ],
  4: [
    q('“Rani mau membuat teh hangat untuk ibu yang lelah.” Bagian cerita itu adalah…', ['Masalah', 'Akhir', 'Keinginan tokoh'], 2, 'Keinginan tokoh membuat penonton peduli dan mengikuti cerita.'),
    q('“Gula habis, Rani mencari cara lain.” Bagian cerita itu adalah…', ['Judul', 'Masalah dan usaha tokoh', 'Credit'], 1, 'Masalah dan usaha tokoh adalah isi cerita yang seru.'),
    q('“Teh jadi dengan madu, ibu tersenyum.” Bagian cerita itu adalah…', ['Awal', 'Masalah', 'Akhir, hasil usaha tokoh'], 2, 'Akhir menunjukkan hasil usaha tokoh.'),
    q('Akhir cerita yang baik boleh juga berupa…', ['Tokoh belajar dari kegagalannya', 'Cerita berhenti tiba-tiba', 'Tokoh hilang tanpa kabar'], 0, 'Berhasil atau belajar dari kegagalan, akhir yang jelas membuat penonton puas.'),
    q('Semua kotak storyboard-mu Shot Size-nya sama. Perbaikannya…', ['Biarkan saja', 'Variasikan Long Shot, Medium Shot, dan Close Up', 'Hapus storyboard-nya'], 1, 'Ukuran gambar yang bervariasi membuat cerita terasa lengkap.'),
    q('Kamu menggambar storyboard terlalu detail sampai lama sekali. Sebaiknya…', ['Gambar sederhana saja, yang penting rencananya jelas', 'Teruskan sampai sempurna', 'Tidak usah membuat storyboard'], 0, 'Storyboard sederhana sudah cukup sebagai rencana gambar.'),
    q('Kotak storyboard berisi Close Up wajah kaget. Kotak itu menunjukkan…', ['Tempat kejadian', 'Perasaan tokoh', 'Daftar alat'], 1, 'Close Up menunjukkan rasa tokoh dari dekat.'),
  ],
  5: [
    q('Tokohmu melihat ke kanan layar. Ruang kosong sebaiknya diberi di…', ['Kiri layar', 'Kanan layar, searah pandangan tokoh', 'Tidak perlu ruang kosong'], 1, 'Ruang kosong searah pandangan tokoh membuat Framing enak dilihat.'),
    q('Kepala tokoh kepotong di atas layar tanpa sengaja. Perbaikannya…', ['Mundurkan HP atau atur ulang Framing', 'Zoom lebih dekat', 'Putar HP jadi tegak'], 0, 'Atur Framing supaya tokoh tidak kepotong tanpa sengaja.'),
    q('Gambar rekamanmu goyang karena HP dipegang satu tangan. Cara menstabilkannya…', ['Goyangkan lebih keras', 'Sandarkan HP di tumpukan buku', 'Rekam sambil berlari'], 1, 'Sandaran buku membuat HP stabil dan gambar tenang.'),
    q('Angle sejajar mata tokoh membuat adegan terasa…', ['Akrab dan jujur', 'Gagah seperti pahlawan', 'Kecil dan lemah'], 0, 'Sejajar mata terasa akrab, seperti berbicara langsung.'),
    q('Boneka difoto dari bawah terlihat seperti pahlawan karena Angle dari bawah membuat subjek terasa…', ['Kecil', 'Hilang', 'Besar dan gagah'], 2, 'Angle bawah membesarkan rasa gagah subjek.'),
    q('Kamu berdiri menghadap jendela saat merekam wajahmu. Hasilnya…', ['Wajah gelap', 'Wajah terang dan jelas', 'Wajah hilang'], 1, 'Cahaya dari depan menerangi wajah dengan jelas.'),
    q('Film ditonton mendatar, jadi saat merekam HP-mu sebaiknya…', ['Diputar mendatar', 'Tetap tegak', 'Dibalik'], 0, 'HP mendatar membuat gambar pas di layar film.'),
  ],
  6: [
    q('Membuat teh: dapur terlihat utuh di awal klip. Itu…', ['Close Up', 'Medium Shot', 'Long Shot pembuka tempat'], 2, 'Long Shot membuka tempat sebelum masuk ke gerak dan detail.'),
    q('Tangan menuang air ke cangkir terlihat setengah layar. Itu…', ['Long Shot', 'Close Up mata', 'Medium Shot yang menunjukkan gerak'], 2, 'Medium Shot menunjukkan gerak kegiatan dengan jelas.'),
    q('Uap teh terlihat besar memenuhi layar. Itu…', ['Long Shot', 'Close Up detail', 'Pan'], 1, 'Close Up menunjukkan detail penting dari dekat.'),
    q('Klipmu baru mulai langsung berhenti, terlalu pendek untuk diedit. Perbaikannya…', ['Rekam minimal 5 detik, diam sebentar di awal dan akhir', 'Rekam 1 detik saja', 'Hapus klipnya'], 0, 'Klip yang cukup panjang mudah dipotong dan disusun.'),
    q('Gambar jadi pecah saat kamu zoom dari jauh. Cara yang lebih jernih…', ['Zoom lebih maksimal', 'Maju mendekat dengan kakimu', 'Goyang-goyangkan HP'], 1, 'Berpindah dengan kaki menjaga gambar tetap jernih.'),
    q('Supaya tiga klip kegiatanmu menyambung enak, Angle-nya sebaiknya…', ['Berubah-ubah ekstrem', 'Dari lantai semua', 'Tetap sejajar'], 2, 'Angle yang sejajar membuat gambar menyambung dengan rapi.'),
    q('Urutan Long Shot, Medium Shot, Close Up membuat penonton…', ['Paham tempatnya, lalu merasa dekat', 'Bingung', 'Mengantuk'], 0, 'Dari tempat, ke gerak, ke rasa: penonton paham lalu dekat.'),
  ],
  7: [
    q('Suaramu terdengar kecil dan bergema karena HP jauh. Perbaikannya…', ['Jauhkan HP lagi', 'Tutup mikrofon HP', 'Dekatkan HP sekitar satu lengan dari mulut'], 2, 'HP dekat sumber suara membuat suara jelas.'),
    q('Suara kipas dan TV lebih keras dari suaramu di rekaman. Sebaiknya…', ['Berteriak lebih keras', 'Matikan kipas dan TV, rekam di ruangan tenang', 'Biarkan saja'], 1, 'Ruangan tenang membantu mikrofon menangkap suaramu.'),
    q('Kamera geser pelan dari jendela ke meja menunjukkan seluruh ruangan. Gerakan itu…', ['Tilt', 'Cut', 'Pan'], 2, 'Pan adalah gerakan menyamping pelan.'),
    q('Kamera geser pelan dari sepatu naik ke wajah tokoh. Gerakan itu…', ['Tilt naik', 'Pan', 'Zoom'], 0, 'Tilt naik terasa dramatis, dari kaki ke wajah.'),
    q('Kamu mau menunjukkan lantai dan kaki tokoh. Gerakan yang tepat…', ['Pan menyamping', 'Tilt turun pelan', 'Cut'], 1, 'Tilt turun menunjukkan bagian bawah, seperti lantai atau kaki.'),
    q('Hasil Pan-mu buram dan membuat pusing. Penyebabnya kemungkinan…', ['Gerakannya terlalu pelan', 'HP terlalu stabil', 'Gerakannya terlalu cepat dan menyentak'], 2, 'Pan dan Tilt harus pelan, mulai dan berhenti dengan lembut.'),
    q('Setelah merekam cerita 30 detik, ada kata yang kurang jelas. Langkah berikutnya…', ['Dengarkan ulang, lalu rekam lagi lebih dekat dan tenang', 'Hapus semua rekaman', 'Tambahkan musik keras'], 0, 'Mendengarkan ulang membantumu memperbaiki rekaman berikutnya.'),
  ],
  8: [
    q('Klip 10 detik, awalnya goyang dan kosong. Editing yang tepat…', ['Masukkan semuanya', 'Ulangi bagian goyang', 'Cut bagian goyang, sisakan 4 detik terbaik'], 2, 'Cut membuang bagian yang tidak bercerita.'),
    q('Urutan klip membuat teh yang bercerita adalah…', ['Teh jadi, dapur utuh, menuang', 'Dapur utuh, menuang, teh jadi', 'Menuang, teh jadi, dapur utuh'], 1, 'Awal memperkenalkan, tengah berusaha, akhir menyelesaikan.'),
    q('Semua klip kamu masukkan tanpa dipotong. Akibatnya video terasa…', ['Makin seru', 'Makin jelas', 'Banyak bagian kosong dan membosankan'], 2, 'Potong yang tidak perlu supaya cerita padat.'),
    q('Untuk memeriksa susunan klipmu, cara yang baik adalah…', ['Tonton ulang dan tanya: orang baru paham tidak?', 'Tidak usah ditonton', 'Acak urutannya'], 0, 'Tontonan ulang menunjukkan bagian yang membingungkan.'),
    q('Tiga hal pertama yang dipelajari di aplikasi edit adalah…', ['Potong, susun, simpan', 'Hapus, hapus, hapus', 'Zoom, goyang, putar'], 0, 'Film besar pun mulai dari potong, susun, dan simpan.'),
    q('Hasil editmu belum tersimpan, klip aslinya sudah kamu hapus. Itu berisiko karena…', ['Tidak ada risikonya', 'Kamu kehilangan cadangan untuk mengedit ulang', 'HP jadi lebih ringan'], 1, 'Simpan klip asli sampai hasil akhir aman tersimpan.'),
    q('Urutan klipmu acak sampai cerita tidak paham. Perbaikannya…', ['Tambahkan klip acak lagi', 'Hapus filmnya', 'Susun ulang: awal, tengah, akhir'], 2, 'Urutan yang rapi membuat cerita mudah diikuti.'),
  ],
  9: [
    q('Judul putih di latar gelap mudah terbaca karena…', ['Warnanya kontras', 'Hurufnya kecil', 'Tampil sebentar'], 0, 'Warna kontras membuat judul terbaca dari jauh.'),
    q('Judul filmmu kecil dan cepat hilang. Perbaikannya…', ['Kecilkan lagi', 'Perbesar hurufnya dan tampilkan cukup lama', 'Sembunyikan judulnya'], 1, 'Judul besar dan tampil cukup lama sempat dibaca penonton.'),
    q('Tokoh sedang berbicara di filmmu. Volume musik sebaiknya…', ['Dinaikkan', 'Paling keras', 'Diturunkan di bawah suara tokoh'], 2, 'Musik mendukung, suara utama tetap yang utama.'),
    q('Untuk memeriksa suara filmmu, dengarkan dengan cara…', ['Dengan earphone dan tanpa earphone', 'Tidak usah didengarkan', 'Sambil TV menyala keras'], 0, 'Dua cara mendengar membantu memastikan suara jelas di mana-mana.'),
    q('Contoh tulisan sumber musik yang benar di credit adalah…', ['“Musik: lagu terkenal, tanpa izin.”', '“Musik: pustaka bebas pakai, nama lagunya…”', 'Tidak ditulis sama sekali'], 1, 'Tulis sumber musik bebas pakai di credit akhir.'),
    q('Kamu ingin memakai lagu terkenal tanpa izin di filmmu. Pilihan yang aman…', ['Pakai saja diam-diam', 'Akui lagumu', 'Ganti dengan musik bebas dipakai'], 2, 'Musik terkenal tanpa izin tidak boleh dipakai.'),
    q('Di awal film, selain judul, penonton sebaiknya melihat…', ['Namamu sebagai pembuat film', 'Alamat rumahmu', 'Nama sekolahmu'], 0, 'Judul dan nama pembuat membuka film dengan jelas dan aman.'),
  ],
  10: [
    q('Premis final film solomu harus jelas berisi…', ['Daftar harga alat', 'Nama semua temanmu', 'Tokoh, keinginan, dan masalah'], 2, 'Premis adalah janji ceritamu ke penonton.'),
    q('Di tiap kotak storyboard rencana film solomu, kamu menulis…', ['Harga HP', 'Shot Size dan Angle', 'Alamat rumah'], 1, 'Shot Size dan Angle membantumu saat syuting nanti.'),
    q('Shot list film solomu diurutkan mengikuti…', ['Urutan acak', 'Daftar belanja', 'Storyboard'], 2, 'Shot list berurutan sesuai storyboard membuat syuting tenang.'),
    q('Sebelum mengumpulkan rencana, kamu memeriksa bahwa semua adegan…', ['Bisa direkam di rumah dengan HP', 'Butuh studio besar', 'Butuh banyak pemain'], 0, 'Film solo direncanakan untuk syuting di rumah.'),
    q('Rencanamu butuh lokasi jauh dan banyak pemain. Perbaikannya…', ['Tetap paksakan', 'Ubah jadi cerita yang bisa direkam sendiri di rumah', 'Batalkan filmnya'], 1, 'Solo di rumah, cukup kamera HP dan benda di sekitarmu.'),
    q('Benda penting untuk adeganmu belum disiapkan di rumah. Sebaiknya…', ['Siapkan sebelum hari syuting', 'Cari saat syuting saja', 'Hapus adegannya diam-diam'], 0, 'Benda yang siap membuat syuting cepat dan tenang.'),
    q('Storyboard-mu belum ada tulisan Shot Size-nya. Akibatnya saat syuting kamu bisa…', ['Makin cepat', 'Bingung memilih ukuran gambar', 'Tidak berpengaruh'], 1, 'Shot Size di storyboard adalah panduanmu merekam.'),
  ],
  11: [
    q('Kamu mencentang shot list setiap gambar selesai supaya…', ['Tidak ada gambar yang terlewat', 'Kertasnya penuh', 'Syuting makin lama'], 0, 'Centang demi centang, filmmu terbentuk lengkap.'),
    q('Take kedua adeganmu lebih tenang dari take pertama. Saat editing kamu…', ['Pilih take terbaik', 'Hapus keduanya', 'Pakai yang paling goyang'], 0, 'Dua take memberi pilihan, pilih yang terbaik saat editing.'),
    q('Jurnalmu berbunyi: “Take pertama goyang. Kusandarkan HP di buku, hasilnya stabil.” Jurnal itu mencatat…', ['Alamat rumah', 'Proses dan pelajaranmu', 'Kata sandi'], 1, 'Jurnal jujur menunjukkan proses dan belajarmu.'),
    q('Sebelum merekam, kamu memeriksa latar gambar untuk memastikan…', ['Data pribadi tidak terlihat', 'Alamat rumah terbaca', 'Nomor HP tampil'], 0, 'Periksa latar: data pribadi tidak boleh terlihat.'),
    q('Kamu hanya merekam satu take, ternyata hasilnya goyang. Pelajarannya…', ['Satu take selalu cukup', 'Rekam tiap adegan minimal 2 take', 'Tidak usah syuting lagi'], 1, 'Take cadangan menyelamatkanmu saat editing.'),
    q('Kamu lelah di tengah syuting. Yang sebaiknya dilakukan…', ['Paksa terus', 'Hapus semua rekaman', 'Istirahat, film bagus dibuat dengan tenang'], 2, 'Aman dan nyaman membuat karya lebih baik.'),
    q('Sebelum mulai syuting hari ini, kamu menyiapkan…', ['Benda dan tempat sesuai shot list', 'Undangan penonton', 'Poster besar'], 0, 'Persiapan sesuai shot list membuat syuting lancar.'),
  ],
  12: [
    q('Editing akhir film solomu menyusun semua klip mengikuti…', ['Urutan acak', 'Storyboard', 'Daftar lagu'], 1, 'Storyboard adalah panduan susunan akhir filmmu.'),
    q('Kamu menonton film dari awal sampai akhir tanpa berhenti untuk…', ['Menemukan bagian yang membingungkan', 'Menghapus klip asli', 'Mengganti judul diam-diam'], 0, 'Tontonan penuh menunjukkan bagian yang perlu diperbaiki.'),
    q('Suara filmmu kecil dan judulnya tidak terbaca. Yang diperbaiki dulu adalah…', ['Warna baju tokoh', 'Hal yang paling mengganggu penonton itu', 'Nama file saja'], 1, 'Perbaiki yang paling mengganggu dulu: suara, gambar goyang, judul.'),
    q('Film pertamamu masih punya kekurangan. Sikap yang benar…', ['Hapus filmnya', 'Edit terus tanpa pernah selesai', 'Selesai dan jujur lebih penting daripada sempurna'], 2, 'Kekurangan film pertama adalah tanda belajar semua sineas.'),
    q('Refleksi yang baik berisi…', ['Yang paling kamu banggakan dan yang mau kamu coba berikutnya', 'Alamat rumahmu', 'Kata sandi akunmu'], 0, 'Refleksi membuatmu sineas yang terus tumbuh.'),
    q('Sebelum film tayang di etalase, selain izin orang tua atau wali, kamu memeriksa lagi bahwa…', ['Tidak ada data pribadi di film', 'Alamat rumah tampil jelas', 'Nomor HP tertulis besar'], 0, 'Periksa lagi keamanan film sebelum tayang.'),
    q('Kamu mengedit terus dan film tidak pernah selesai. Langkah yang benar…', ['Tetap edit selamanya', 'Selesaikan perbaikan seperlunya, simpan file akhir, kumpulkan', 'Hapus filmnya'], 1, 'Film selesai dan terkumpul adalah keberanian sineas.'),
  ],
}
