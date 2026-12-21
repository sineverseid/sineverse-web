// Materi detail terstruktur Sineas Cilik (21 Des 2026).
// Pengganti dinding paragraf "Baca selengkapnya": poin pendek per
// konsep + Contoh + Cara mencoba di rumah + Kesalahan yang sering
// terjadi. Istilah film tetap, bahasa sederhana, solo di rumah
// cukup kamera HP. Kuis ringan tidak dinilai angka: bintang saja.
import type { CilikVisual } from '../components/CilikTermVisual'

export interface CilikConcept {
  title: string
  visual?: CilikVisual
  points: string[]
  example: string
}
export interface CilikQuizQ {
  q: string
  options: string[]
  answer: number
  why: string
}
export interface CilikDetail {
  goal: string
  concepts: CilikConcept[]
  trySteps: string[]
  mistakes: string[]
  quiz: CilikQuizQ[]
  forum: string
}

const c = (title: string, visual: CilikVisual | undefined, points: string[], example: string): CilikConcept => ({ title, visual, points, example })
const q = (question: string, options: string[], answer: number, why: string): CilikQuizQ => ({ q: question, options, answer, why })

export const CILIK_DETAIL: Record<number, CilikDetail> = {
  1: {
    goal: 'Kamu bisa membedakan Long Shot, Medium Shot, dan Close Up, lalu memilihnya sesuai rasa yang mau kamu tunjukkan.',
    concepts: [
      c('1. Shot Size', 'longShot', ['Shot Size artinya ukuran gambar: seberapa besar tokoh atau benda terlihat di layar.', 'Ukuran berubah karena jarak kamera, bukan karena zoom.', 'Tiga ukuran dasar: Long Shot, Medium Shot, Close Up.'], 'Benda yang sama difoto dari pintu kamar terlihat kecil. Difoto dari dekat, bendanya memenuhi layar.'),
      c('2. Long Shot', 'longShot', ['Tokoh atau benda terlihat utuh, tempatnya juga terlihat.', 'Penonton paham: ini di mana, suasananya bagaimana.', 'Rasanya bisa bebas, sepi, atau megah.'], 'Tokoh kecil di tengah ruangan kosong terasa sendirian, tanpa perlu kata-kata.'),
      c('3. Medium Shot', 'mediumShot', ['Tokoh terlihat sekitar setengah badan.', 'Gerak tangan dan ekspresi wajah sama-sama terlihat.', 'Cocok untuk adegan bercakap-cakap atau beraktivitas.'], 'Kamu melihat tokoh mengangkat cangkir sambil tersenyum.'),
      c('4. Close Up', 'closeUp', ['Wajah atau benda terlihat besar memenuhi layar.', 'Penonton dekat dengan perasaan tokoh.', 'Pakai saat momen paling penting atau paling terasa.'], 'Mata tokoh berkaca-kaca terlihat jelas. Penonton ikut terharu.'),
      c('5. Angle dan cahaya', 'angle', ['Angle adalah sudut kamera: dari bawah tokoh terasa gagah, dari atas terasa kecil.', 'Cahaya terang dan hangat terasa ceria. Cahaya redup terasa sepi atau tegang.', 'Pilih Angle dan cahaya yang cocok dengan rasa adeganmu.'], 'Lampu kamar yang hangat membuat adegan terasa akrab.'),
    ],
    trySteps: ['Pilih 1 benda di rumah, misalnya cangkir atau boneka.', 'Foto Long Shot: mundur sampai benda dan tempatnya terlihat.', 'Foto Medium Shot: maju sampai benda terlihat setengah layar.', 'Foto Close Up: dekatkan HP sampai detail benda memenuhi layar.', 'Bandingkan tiga foto. Rasa apa yang berubah?'],
    mistakes: ['Memakai zoom sampai gambar pecah. Berpindah dengan kakimu lebih baik.', 'Semua foto ukurannya sama. Cek lagi: utuh, setengah, besar.', 'Benda kepotong tidak sengaja di tepi layar.'],
    quiz: [
      q('Tokoh terlihat utuh dan tempatnya terlihat. Itu…', ['Long Shot', 'Close Up', 'Medium Shot'], 0, 'Long Shot menunjukkan tokoh utuh dan tempatnya.'),
      q('Wajah tokoh memenuhi layar. Itu…', ['Long Shot', 'Close Up', 'Angle'], 1, 'Close Up membuat penonton dekat dengan rasa tokoh.'),
      q('Supaya gambar tidak pecah, lebih baik…', ['Zoom maksimal', 'Berpindah dengan kaki', 'Goyang-goyangkan HP'], 1, 'Mendekat dengan kaki menjaga gambar tetap jernih.'),
    ],
    forum: 'Foto mana yang paling kuat menurutmu: Long Shot, Medium Shot, atau Close Up? Ceritakan rasanya dalam 2 kalimat.',
  },
  2: {
    goal: 'Kamu bisa berkarya dengan aman: minta izin, menjaga data pribadi, menghargai karya orang, dan jujur soal bantuan AI.',
    concepts: [
      c('1. Izin dulu', 'izin', ['Sebelum memfilmkan orang, minta izin dulu.', 'Jelaskan filmnya untuk apa dan akan ditayangkan di mana.', 'Kalau orangnya menolak, hormati. Ganti subjek dengan benda.'], '“Boleh aku rekam untuk tugas filmku? Nanti hanya ditonton di SINEVERSE.”'),
      c('2. Data pribadi', 'dataPribadi', ['Jangan tampilkan alamat rumah, nomor HP, atau nama sekolah di film.', 'Periksa latar gambar: papan nama dan seragam bisa terbaca.', 'Akun dan kata sandi tidak pernah dibagikan.'], 'Sebelum merekam, geser kamera supaya alamat di paket tidak terlihat.'),
      c('3. Hak cipta', 'hakCipta', ['Musik, gambar, dan video orang lain punya pemilik.', 'Pakai karya yang bebas dipakai dan tulis sumbernya.', 'Karyamu sendiri juga berharga. Tulis namamu di credit.'], 'Musik dari pustaka bebas pakai, sumbernya ditulis di akhir film.'),
      c('4. AI jujur', 'aiJujur', ['AI boleh membantu ide, tapi ceritamu tetap milikmu.', 'Tulis bantuan AI apa adanya di catatan proses.', 'Jangan mengaku karya AI sebagai rekaman aslimu.'], '“Ide awal dibantu AI, naskah dan rekaman kubuat sendiri.”'),
    ],
    trySteps: ['Latih kalimat izin ke keluarga di rumah.', 'Periksa kamarmu: data pribadi apa yang bisa terlihat kamera?', 'Tulis Janji Berkarya Aman, minimal 5 aturan bahasamu sendiri.', 'Simpan janji itu. Baca lagi sebelum syuting.'],
    mistakes: ['Merekam orang diam-diam karena malu minta izin.', 'Menulis alamat atau nama sekolah di judul film.', 'Memakai lagu terkenal tanpa izin dan tanpa sumber.'],
    quiz: [
      q('Sebelum memfilmkan adikmu, kamu harus…', ['Langsung rekam', 'Minta izin dulu', 'Sembunyi-sembunyi'], 1, 'Izin dulu, baru merekam.'),
      q('Yang tidak boleh tampil di film adalah…', ['Cangkir di meja', 'Alamat rumahmu', 'Boneka kesayangan'], 1, 'Alamat rumah adalah data pribadi.'),
      q('Musik orang lain yang kamu pakai harus…', ['Disembunyikan', 'Bebas dipakai dan sumbernya ditulis', 'Diakui karyamu'], 1, 'Hargai karya orang lain dan tulis sumbernya.'),
    ],
    forum: 'Aturan aman apa yang paling penting menurutmu? Tulis satu aturan dan alasannya.',
  },
  3: {
    goal: 'Kamu bisa menemukan ide cerita dari rumahmu dan menulisnya jadi premis 2 kalimat.',
    concepts: [
      c('1. Ide dari sekitar', 'ide', ['Ide tidak harus jauh. Benda dan kegiatan di rumah bisa jadi cerita.', 'Tanya: “Apa yang terjadi kalau…?”', 'Tulis semua ide dulu, jangan langsung menilai.'], 'Apa yang terjadi kalau cangkir kesayangan hilang sebelum sarapan?'),
      c('2. Premis', 'premis', ['Premis adalah cerita dalam 2 kalimat.', 'Kalimat 1: siapa tokohnya dan apa maunya.', 'Kalimat 2: masalah apa yang menghalanginya.'], 'Rani mau membuat teh untuk ibu. Gula di dapur ternyata habis.'),
      c('3. Memilih ide', undefined, ['Pilih ide yang bisa direkam di rumah dengan HP.', 'Pilih yang masalahnya jelas dan akhirnya bisa kamu buat.', 'Ide sederhana yang selesai lebih baik daripada ide besar yang berhenti.'], 'Ide cangkir hilang bisa direkam di dapur hari ini juga.'),
    ],
    trySteps: ['Keliling rumah 5 menit. Catat 5 benda atau kegiatan menarik.', 'Ubah tiap catatan jadi pertanyaan “Apa yang terjadi kalau…?”', 'Pilih 1 ide yang paling bisa kamu rekam.', 'Tulis premisnya dalam 2 kalimat.'],
    mistakes: ['Menunggu ide besar sampai tidak mulai-mulai.', 'Premis hanya berisi tokoh, tanpa masalah.', 'Memilih ide yang butuh lokasi jauh atau banyak pemain.'],
    quiz: [
      q('Premis yang baik berisi…', ['Tokoh dan masalah', 'Daftar alat', 'Judul saja'], 0, 'Premis = tokoh + masalah dalam 2 kalimat.'),
      q('Ide cerita bisa datang dari…', ['Benda di rumah', 'Harus luar negeri', 'Harus film terkenal'], 0, 'Hal kecil di rumah bisa jadi cerita besar.'),
      q('Ide terbaik untukmu adalah yang…', ['Paling mahal', 'Bisa kamu rekam dan selesaikan', 'Paling panjang'], 1, 'Selesai lebih penting daripada besar.'),
    ],
    forum: 'Tulis premismu dalam 2 kalimat. Baca premis temanmu dan beri satu semangat.',
  },
  4: {
    goal: 'Kamu bisa menyusun cerita: tokoh, masalah, akhir, lalu menggambarnya jadi storyboard 6 kotak.',
    concepts: [
      c('1. Tokoh', 'tokoh', ['Tokoh adalah siapa yang kita ikuti ceritanya.', 'Tentukan: apa yang ia mau?', 'Keinginan tokoh membuat penonton peduli.'], 'Rani mau membuat teh hangat untuk ibu yang lelah.'),
      c('2. Masalah', 'masalah', ['Masalah adalah rintangan di jalan tokoh.', 'Tanpa masalah, cerita terasa datar.', 'Tokoh berusaha mengatasi masalahnya. Usahanya itulah ceritanya.'], 'Gula habis. Rani mencari cara lain membuat teh tetap manis.'),
      c('3. Akhir', undefined, ['Akhir menunjukkan hasil usaha tokoh.', 'Boleh berhasil, boleh belajar dari kegagalan.', 'Akhir yang jelas membuat penonton puas.'], 'Teh jadi dengan madu. Ibu tersenyum.'),
      c('4. Storyboard', 'storyboard', ['Storyboard adalah cerita yang digambar kotak demi kotak.', 'Satu kotak untuk satu gambar penting.', 'Di bawah kotak tulis Shot Size-nya: Long Shot, Medium Shot, atau Close Up.'], 'Kotak 1 Long Shot dapur. Kotak 2 Close Up wajah kaget.'),
    ],
    trySteps: ['Tulis tokohmu: siapa dan apa maunya.', 'Tulis masalah dan akhir ceritanya.', 'Bagi cerita jadi 6 gambar penting.', 'Gambar 6 kotak sederhana. Tulis Shot Size di tiap kotak.'],
    mistakes: ['Storyboard digambar terlalu detail sampai lama. Sederhana saja.', 'Semua kotak Shot Size-nya sama.', 'Cerita berubah total dari premis tanpa alasan.'],
    quiz: [
      q('Cerita seru punya…', ['Tokoh, masalah, akhir', 'Hanya tokoh', 'Hanya judul'], 0, 'Tiga bagian itu membuat cerita utuh.'),
      q('Storyboard gunanya…', ['Menghias kertas', 'Merencanakan gambar sebelum syuting', 'Mengganti film'], 1, 'Storyboard adalah rencana gambar film.'),
      q('Di bawah kotak storyboard ditulis…', ['Shot Size', 'Harga HP', 'Nama sekolah'], 0, 'Shot Size membantu saat merekam.'),
    ],
    forum: 'Masalah apa yang dihadapi tokohmu? Tulis satu kalimat.',
  },
  5: {
    goal: 'Kamu bisa mengatur Framing dengan kamera HP: mendatar, stabil, dan terang.',
    concepts: [
      c('1. Framing', 'framing', ['Framing artinya mengatur isi gambar di layar.', 'Tokoh jangan kepotong kepala atau kakinya tanpa sengaja.', 'Beri ruang kosong searah pandangan tokoh.'], 'Tokoh melihat ke kanan, beri ruang kosong di kanan layar.'),
      c('2. HP mendatar', undefined, ['Film ditonton mendatar. Putar HP jadi mendatar.', 'Pegang HP dengan dua tangan, siku menempel badan.', 'Sandarkan HP di tumpukan buku supaya stabil.'], 'Gambar stabil membuat penonton nyaman menonton.'),
      c('3. Angle', 'angle', ['Angle dari bawah: tokoh terasa gagah.', 'Angle sejajar mata: terasa akrab dan jujur.', 'Angle dari atas: tokoh terasa kecil atau lemah.'], 'Boneka difoto dari bawah terlihat seperti pahlawan.'),
      c('4. Cahaya depan', 'cahayaDepan', ['Cahaya dari depan membuat wajah dan benda jelas.', 'Membelakangi cahaya membuat wajah gelap.', 'Cahaya jendela dan lampu rumah sudah cukup.'], 'Berdiri menghadap jendela, wajahmu terang.'),
    ],
    trySteps: ['Pilih 1 benda di rumah.', 'Foto dengan cahaya depan. HP mendatar, dua tangan.', 'Foto membelakangi cahaya. Bandingkan.', 'Foto dari Angle bawah dan Angle atas. Rasa apa yang berubah?'],
    mistakes: ['HP tegak untuk film. Putar jadi mendatar.', 'Memegang HP satu tangan sampai gambar goyang.', 'Tokoh membelakangi jendela sampai wajahnya gelap.'],
    quiz: [
      q('Film direkam dengan HP…', ['Tegak', 'Mendatar', 'Terbalik'], 1, 'Film ditonton mendatar.'),
      q('Angle dari bawah membuat tokoh terasa…', ['Gagah', 'Kecil', 'Hilang'], 0, 'Dari bawah, tokoh terlihat besar dan gagah.'),
      q('Wajah terlihat jelas bila cahaya…', ['Dari belakang', 'Dari depan', 'Tidak ada cahaya'], 1, 'Cahaya depan menerangi wajah.'),
    ],
    forum: 'Angle mana yang paling kamu suka untuk benda pilihanmu? Kenapa?',
  },
  6: {
    goal: 'Kamu bisa merekam satu kegiatan dengan Long Shot, Medium Shot, dan Close Up yang bercerita.',
    concepts: [
      c('1. Tiga ukuran, satu kegiatan', 'mediumShot', ['Kegiatan yang sama bisa diceritakan tiga ukuran gambar.', 'Long Shot membuka tempat. Medium Shot menunjukkan gerak. Close Up menunjukkan rasa atau detail.', 'Urutan ini membuat penonton paham lalu merasa dekat.'], 'Membuat teh: dapur utuh, tangan menuang, uap teh dari dekat.'),
      c('2. Berpindah dengan kaki', undefined, ['Jangan zoom. Maju dan mundur dengan kakimu.', 'Gambar tetap jernih dan ukurannya jelas berbeda.', 'Jaga Angle tetap sejajar supaya gambar menyambung.'], 'Tiga langkah maju mengubah Long Shot jadi Medium Shot.'),
      c('3. Rekam lebih lama', undefined, ['Rekam tiap gambar minimal 5 detik.', 'Diam sebentar di awal dan akhir klip.', 'Klip yang cukup panjang mudah diedit nanti.'], 'Hitung dalam hati: satu, dua, tiga, empat, lima.'),
    ],
    trySteps: ['Pilih 1 kegiatan sederhana di rumah.', 'Rekam Long Shot 5 detik.', 'Maju, rekam Medium Shot 5 detik.', 'Maju lagi, rekam Close Up 5 detik.', 'Tonton berurutan. Ceritanya terasa?'],
    mistakes: ['Zoom sampai gambar pecah.', 'Klip terlalu pendek, baru mulai sudah berhenti.', 'HP goyang karena dipegang satu tangan.'],
    quiz: [
      q('Urutan yang enak ditonton…', ['Close Up terus', 'Long Shot, Medium Shot, Close Up', 'Acak saja'], 1, 'Dari tempat, ke gerak, ke rasa.'),
      q('Tiap klip direkam minimal…', ['1 detik', '5 detik', '1 jam'], 1, '5 detik memberi ruang untuk edit.'),
      q('Mengubah Shot Size sebaiknya…', ['Zoom', 'Berpindah dengan kaki', 'Menggoyang HP'], 1, 'Kaki menjaga gambar jernih.'),
    ],
    forum: 'Kegiatan apa yang kamu rekam? Bagian Close Up-nya menunjukkan apa?',
  },
  7: {
    goal: 'Kamu bisa merekam suara yang jelas dan menggerakkan kamera pelan dengan Pan dan Tilt.',
    concepts: [
      c('1. Suara dekat', 'suaraDekat', ['Mikrofon HP menangkap suara terdekat paling jelas.', 'Dekatkan HP ke sumber suara, sekitar satu lengan.', 'Ruangan tenang membantu. Matikan kipas dan TV dulu.'], 'Bercerita dekat HP terdengar jelas, jauh terdengar bergema.'),
      c('2. Pan', 'pan', ['Pan adalah kamera geser menyamping pelan.', 'Badan diam, HP berputar perlahan seperti menoleh.', 'Mulai dan berhenti dengan lembut, jangan menyentak.'], 'Pan dari jendela ke meja menunjukkan seluruh ruangan.'),
      c('3. Tilt', 'tilt', ['Tilt adalah kamera geser naik atau turun pelan.', 'Tilt naik menunjukkan benda tinggi. Tilt turun menunjukkan lantai atau kaki.', 'Gerakan pelan membuat penonton tidak pusing.'], 'Tilt naik dari sepatu ke wajah tokoh terasa dramatis.'),
    ],
    trySteps: ['Cari ruangan paling tenang di rumah.', 'Sandarkan HP di tumpukan buku, setinggi mulutmu.', 'Rekam dirimu bercerita 30 detik.', 'Dengarkan hasilnya. Kata apa yang kurang jelas?', 'Coba Pan dan Tilt masing-masing satu kali, pelan-pelan.'],
    mistakes: ['HP terlalu jauh sampai suara kecil dan bergema.', 'Pan terlalu cepat sampai gambar buram.', 'Suara TV atau kipas lebih keras dari suaramu.'],
    quiz: [
      q('Suara paling jelas bila HP…', ['Jauh dari mulut', 'Dekat sumber suara', 'Di dalam tas'], 1, 'Suara dekat terdengar jelas.'),
      q('Pan adalah gerakan…', ['Menyamping pelan', 'Naik-turun', 'Melompat'], 0, 'Pan geser menyamping.'),
      q('Tilt adalah gerakan…', ['Menyamping', 'Naik-turun pelan', 'Berputar cepat'], 1, 'Tilt geser naik atau turun.'),
    ],
    forum: 'Suara apa di rumahmu yang paling jelas terekam? Ceritakan.',
  },
  8: {
    goal: 'Kamu bisa mengedit klip jadi video pendek: potong yang tidak perlu, susun jadi cerita.',
    concepts: [
      c('1. Cut', 'cut', ['Cut artinya memotong klip.', 'Buang awal dan akhir yang goyang atau kosong.', 'Sisakan bagian yang bercerita.'], 'Klip 10 detik dipotong jadi 4 detik yang paling bagus.'),
      c('2. Urutan', 'urutan', ['Urutan klip menentukan cerita.', 'Awal memperkenalkan, tengah berusaha, akhir menyelesaikan.', 'Tonton hasil susunanmu. Pahamkah orang yang baru menonton?'], 'Long Shot dapur, Medium Shot menuang, Close Up teh jadi.'),
      c('3. Aplikasi gratis', undefined, ['Aplikasi edit gratis di HP sudah cukup.', 'Pelajari tiga hal dulu: potong, susun, simpan.', 'Simpan hasil akhir, jangan hapus klip asli.'], 'Film besar pun mulai dari potong dan susun.'),
    ],
    trySteps: ['Rekam 3 klip pendek satu kegiatan.', 'Buka aplikasi edit gratis di HP.', 'Potong bagian goyang di awal dan akhir tiap klip.', 'Susun jadi video sekitar 30 detik.', 'Tonton ulang. Bagian mana yang membingungkan?'],
    mistakes: ['Semua klip dimasukkan tanpa dipotong.', 'Urutan acak sampai cerita tidak paham.', 'Menghapus klip asli sebelum hasil akhir tersimpan.'],
    quiz: [
      q('Cut artinya…', ['Menambah klip', 'Memotong klip', 'Menghapus film'], 1, 'Cut memotong bagian yang tidak perlu.'),
      q('Urutan klip yang baik…', ['Acak', 'Awal, tengah, akhir jelas', 'Paling panjang dulu'], 1, 'Urutan membuat cerita paham.'),
      q('Klip asli sebaiknya…', ['Langsung dihapus', 'Disimpan', 'Dibagikan semua'], 1, 'Klip asli adalah cadanganmu.'),
    ],
    forum: 'Bagian apa yang kamu potong dari klipmu? Kenapa?',
  },
  9: {
    goal: 'Kamu bisa memberi judul yang terbaca dan musik aman yang tidak menutupi suara.',
    concepts: [
      c('1. Judul', 'judul', ['Judul tampil di awal film, terbaca jelas.', 'Huruf besar, warna kontras, tampil cukup lama.', 'Tulis juga namamu sebagai pembuat film.'], 'Judul putih di latar gelap terbaca dari jauh.'),
      c('2. Musik aman', 'musikAman', ['Pakai musik yang bebas dipakai.', 'Tulis sumber musiknya di credit akhir.', 'Musik terkenal tanpa izin tidak boleh dipakai.'], '“Musik: pustaka bebas pakai, nama lagunya…”'),
      c('3. Volume', 'volume', ['Musik mendukung, bukan menutupi suara utama.', 'Turunkan volume musik saat ada yang berbicara.', 'Dengarkan dengan earphone dan tanpa earphone.'], 'Suara tokoh jelas, musik terdengar lembut di belakang.'),
    ],
    trySteps: ['Tambahkan judul dan namamu di awal video.', 'Pilih musik bebas pakai. Catat sumbernya.', 'Atur volume musik di bawah suara utama.', 'Tonton ulang. Judul terbaca? Suara jelas?'],
    mistakes: ['Judul kecil dan cepat hilang.', 'Musik lebih keras dari suara tokoh.', 'Lupa menulis sumber musik.'],
    quiz: [
      q('Judul film harus…', ['Kecil', 'Terbaca jelas', 'Sembunyi'], 1, 'Judul terbaca membuat penonton siap.'),
      q('Musik yang dipakai harus…', ['Lagu terkenal apa saja', 'Bebas dipakai dan sumbernya ditulis', 'Tanpa sumber'], 1, 'Musik aman menghargai pemiliknya.'),
      q('Volume musik sebaiknya…', ['Di atas suara', 'Di bawah suara utama', 'Paling keras'], 1, 'Suara utama tetap yang utama.'),
    ],
    forum: 'Judul film pendekmu apa? Kenapa kamu memilih judul itu?',
  },
  10: {
    goal: 'Kamu bisa membuat rencana film solomu: premis, storyboard, dan shot list yang siap syuting di rumah.',
    concepts: [
      c('1. Premis final', 'premis', ['Tulis lagi premismu dalam 2 kalimat.', 'Tokoh, keinginan, masalah harus jelas.', 'Semua adegan nanti mengikuti premis ini.'], 'Premis adalah janji ceritamu ke penonton.'),
      c('2. Storyboard', 'storyboard', ['Gambar tiap adegan dalam kotak.', 'Tulis Shot Size dan Angle di tiap kotak.', 'Storyboard membantumu tidak bingung saat syuting.'], 'Enam sampai sepuluh kotak cukup untuk film 1–3 menit.'),
      c('3. Shot list', 'shotList', ['Shot list adalah daftar gambar yang akan direkam.', 'Urutkan sesuai storyboard.', 'Siapkan benda dan tempatnya di rumah sebelum syuting.'], 'Daftar rapi membuat syuting cepat dan tenang.'),
    ],
    trySteps: ['Tulis premis final film solomu.', 'Gambar storyboard lengkap dengan Shot Size.', 'Buat shot list berurutan.', 'Cek: semua bisa direkam di rumah dengan HP?', 'Kumpulkan rencanamu.'],
    mistakes: ['Rencana butuh lokasi jauh atau banyak pemain.', 'Storyboard tanpa Shot Size.', 'Benda penting belum disiapkan di rumah.'],
    quiz: [
      q('Shot list adalah…', ['Daftar gambar yang direkam', 'Daftar belanja', 'Daftar lagu'], 0, 'Shot list memandu syutingmu.'),
      q('Film solomu direkam…', ['Di rumah dengan HP', 'Harus studio', 'Harus luar kota'], 0, 'Solo di rumah, cukup kamera HP.'),
      q('Storyboard membantumu…', ['Bingung', 'Tidak bingung saat syuting', 'Menghapus cerita'], 1, 'Rencana gambar membuat syuting tenang.'),
    ],
    forum: 'Judul film solomu apa? Ceritakan premisnya dalam 2 kalimat.',
  },
  11: {
    goal: 'Kamu bisa syuting film solomu di rumah mengikuti shot list, dengan jurnal proses.',
    concepts: [
      c('1. Ikuti shot list', 'shotList', ['Rekam gambar satu per satu sesuai daftar.', 'Centang yang selesai supaya tidak ada yang terlewat.', 'Kalau ada gambar gagal, rekam ulang selagi masih di tempat.'], 'Centang demi centang, filmmu terbentuk.'),
      c('2. Take', 'take', ['Take adalah satu kali rekaman adegan.', 'Rekam tiap adegan minimal 2 take.', 'Pilih take terbaik saat editing.'], 'Take kedua sering lebih tenang dan bagus.'),
      c('3. Jurnal', 'jurnal', ['Jurnal mencatat proses syutingmu.', 'Tulis: apa yang berhasil, apa yang sulit, apa yang berubah.', 'Jurnal jujur menunjukkan belajarmu.'], '“Take pertama goyang. Kusandarkan HP di buku, hasilnya stabil.”'),
      c('4. Aman saat syuting', 'izin', ['Keluarga tampil hanya bila berizin.', 'Periksa latar: data pribadi tidak terlihat.', 'Istirahat bila lelah. Film bagus dibuat dengan tenang.'], 'Aman dan nyaman membuat karya lebih baik.'),
    ],
    trySteps: ['Siapkan benda dan tempat sesuai shot list.', 'Rekam tiap adegan minimal 2 take.', 'Centang shot list yang selesai.', 'Tulis jurnal syutingmu hari ini.', 'Kumpulkan laporan syutingnya.'],
    mistakes: ['Hanya satu take lalu menyesal saat editing.', 'Lupa mencentang sampai ada gambar terlewat.', 'Memfilmkan keluarga tanpa izin.'],
    quiz: [
      q('Tiap adegan direkam minimal…', ['1 take', '2 take', '10 take'], 1, 'Dua take memberi pilihan terbaik.'),
      q('Jurnal berisi…', ['Proses dan belajarmu', 'Alamat rumah', 'Kata sandi'], 0, 'Jurnal mencatat prosesmu.'),
      q('Keluarga boleh tampil bila…', ['Dipaksa', 'Berizin', 'Diam-diam'], 1, 'Izin dulu, baru merekam.'),
    ],
    forum: 'Bagian syuting apa yang paling seru atau paling sulit? Ceritakan.',
  },
  12: {
    goal: 'Kamu menyelesaikan film solo 1–3 menit, menonton ulang, memperbaiki seperlunya, dan merayakan karyamu.',
    concepts: [
      c('1. Editing akhir', 'editingAkhir', ['Susun semua klip mengikuti storyboard.', 'Tambahkan judul, namamu, dan musik aman.', 'Tonton dari awal sampai akhir tanpa berhenti.'], 'Tontonan penuh menunjukkan bagian yang membingungkan.'),
      c('2. Perbaiki seperlunya', undefined, ['Perbaiki yang paling mengganggu dulu: suara kecil, gambar goyang, judul tidak terbaca.', 'Tidak harus sempurna. Selesai dan jujur lebih penting.', 'Simpan file akhir dan klip aslinya.'], 'Film pertama semua sineas punya kekurangan. Itu tanda belajar.'),
      c('3. Refleksi', 'refleksi', ['Refleksi adalah ceritamu tentang belajarmu.', 'Apa yang paling kamu banggakan?', 'Apa yang mau kamu coba di film berikutnya?'], 'Refleksi membuatmu sineas yang terus tumbuh.'),
      c('4. Tayang dengan izin', 'izin', ['Film bisa tayang di etalase hanya dengan izin orang tua atau wali.', 'Periksa lagi: tidak ada data pribadi di film.', 'Rayakan karyamu. Kamu membuat film pertamamu!'], 'Dari ide kecil di rumah, jadi film yang bisa ditonton.'),
    ],
    trySteps: ['Edit film solomu sampai utuh 1–3 menit.', 'Tonton ulang penuh. Catat 1–2 perbaikan.', 'Perbaiki, lalu simpan file akhir.', 'Lengkapi jurnal dan tulis refleksi.', 'Kumpulkan film, jurnal, dan refleksimu.'],
    mistakes: ['Mengedit terus tanpa pernah selesai.', 'Musik menutupi suara tokoh.', 'Menayangkan tanpa izin orang tua atau wali.'],
    quiz: [
      q('Film solomu berdurasi…', ['1–3 menit', '1 jam', '10 detik'], 0, 'Film solo pertamamu 1–3 menit.'),
      q('Sebelum mengumpulkan, kamu harus…', ['Menonton ulang penuh', 'Menghapus klip asli', 'Mengganti judul diam-diam'], 0, 'Tonton ulang menangkap kesalahan.'),
      q('Tayang di etalase perlu…', ['Izin orang tua/wali', 'Tidak perlu izin', 'Izin teman'], 0, 'Izin orang tua atau wali menjaga keamananmu.'),
    ],
    forum: 'Apa yang paling kamu banggakan dari film pertamamu? Ceritakan ke teman-temanmu.',
  },
}
