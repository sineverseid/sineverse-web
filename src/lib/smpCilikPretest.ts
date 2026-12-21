// Cek Awal Sineas Cilik — pretest tiap pertemuan (21 Des 2026).
// Mengukur pemahaman SEBELUM materi, 3 soal visual berbahasa
// sederhana dengan istilah film. Masuk penilaian bintang terbaik
// sama seperti Cek Akhir (soal di smpCilikDetail.quiz), tanpa
// peringkat dan tanpa persen. Salah di Cek Awal itu wajar: justru
// untuk tahu titik mulai belajar.
import type { CilikQuizQ } from './smpCilikDetail'

const q = (question: string, options: string[], answer: number, why: string): CilikQuizQ => ({
  q: question,
  options,
  answer,
  why,
})

export const CILIK_PRETEST: Record<number, CilikQuizQ[]> = {
  1: [
    q('Menurutmu, film bercerita paling kuat lewat…', ['Gambar', 'Tulisan panjang', 'Suara keras'], 0, 'Film bercerita lewat gambar. Itu yang kita pelajari hari ini.'),
    q('Kalau kamera sangat dekat ke wajah tokoh, penonton merasa…', ['Jauh', 'Dekat dengan perasaan tokoh', 'Bingung'], 1, 'Gambar dekat membuat kita dekat dengan rasa tokoh. Namanya Close Up.'),
    q('Tokoh kecil di tengah lapangan kosong terasa…', ['Rame', 'Sendirian', 'Lucu'], 1, 'Tokoh kecil di tempat luas terasa sendirian. Itu Long Shot.'),
  ],
  2: [
    q('Kamu mau merekam kakakmu untuk film. Langkah pertama yang aman…', ['Rekam diam-diam', 'Minta izin dulu', 'Rekam dari jauh'], 1, 'Minta izin dulu sebelum merekam orang.'),
    q('Mana yang aman ditampilkan di film?', ['Alamat rumah', 'Nomor HP', 'Cangkir di meja'], 2, 'Alamat dan nomor HP adalah data pribadi, jangan ditampilkan.'),
    q('Kamu memakai lagu orang lain di film. Yang benar…', ['Akui karyamu', 'Pakai yang bebas dipakai dan tulis sumbernya', 'Sembunyikan'], 1, 'Hargai karya orang lain dan tulis sumbernya.'),
  ],
  3: [
    q('Ide cerita film bisa datang dari…', ['Benda di rumah', 'Harus tempat jauh', 'Harus orang terkenal'], 0, 'Benda dan kegiatan di rumah bisa jadi cerita.'),
    q('Cerita yang seru biasanya punya…', ['Tokoh yang mau sesuatu', 'Daftar harga', 'Banyak angka'], 0, 'Tokoh yang punya keinginan membuat cerita bergerak.'),
    q('Premis itu…', ['Judul film', 'Cerita dalam 2 kalimat', 'Nama kamera'], 1, 'Premis merangkum cerita dalam 2 kalimat.'),
  ],
  4: [
    q('Dalam cerita, masalah tokoh gunanya…', ['Membuat cerita seru', 'Menghias cerita', 'Tidak penting'], 0, 'Masalah membuat penonton penasaran dengan usaha tokoh.'),
    q('Storyboard itu…', ['Gambar rencana film kotak demi kotak', 'Poster film', 'Lagu film'], 0, 'Storyboard adalah rencana gambar sebelum syuting.'),
    q('Akhir cerita yang baik itu…', ['Berhenti tiba-tiba', 'Menunjukkan hasil usaha tokoh', 'Selalu sedih'], 1, 'Akhir menunjukkan hasil usaha tokoh.'),
  ],
  5: [
    q('Untuk merekam film, HP dipegang…', ['Tegak', 'Mendatar', 'Digoyang'], 1, 'Film ditonton mendatar, jadi HP juga mendatar.'),
    q('Gambar goyang membuat penonton…', ['Nyaman', 'Pusing', 'Senang'], 1, 'Gambar stabil membuat penonton nyaman.'),
    q('Wajah terlihat gelap kalau cahaya datang dari…', ['Depan', 'Belakang tokoh', 'Samping'], 1, 'Membelakangi cahaya membuat wajah gelap.'),
  ],
  6: [
    q('Satu kegiatan direkam dari tiga ukuran gambar. Gunanya…', ['Supaya lama', 'Supaya cerita terasa lengkap', 'Supaya boros'], 1, 'Long Shot, Medium Shot, Close Up membuat cerita lengkap.'),
    q('Close Up paling cocok untuk menunjukkan…', ['Detail penting', 'Seluruh ruangan', 'Langit'], 0, 'Close Up menunjukkan detail dan rasa.'),
    q('Sebelum merekam kegiatan, yang disiapkan dulu…', ['Urutan gambarnya', 'Penonton', 'Tiket'], 0, 'Rencana urutan gambar membuat rekaman rapi.'),
  ],
  7: [
    q('Suara jelas terekam kalau HP…', ['Dekat sumber suara', 'Jauh sekali', 'Di dalam tas'], 0, 'HP dekat sumber suara membuat suara jelas.'),
    q('Kamera bergerak pelan ke samping namanya…', ['Pan', 'Cut', 'Zoom'], 0, 'Gerakan menyamping namanya Pan.'),
    q('Kamera bergerak pelan ke atas dan bawah namanya…', ['Tilt', 'Pan', 'Close Up'], 0, 'Gerakan naik-turun namanya Tilt.'),
  ],
  8: [
    q('Editing film itu…', ['Memotong dan menyusun klip', 'Merekam ulang', 'Mengganti HP'], 0, 'Editing menyusun klip jadi cerita.'),
    q('Bagian klip yang goyang dan kosong sebaiknya…', ['Dibiarkan', 'Dipotong', 'Diulang'], 1, 'Potong bagian yang tidak perlu.'),
    q('Urutan klip yang benar membuat cerita…', ['Mudah diikuti', 'Membingungkan', 'Panjang'], 0, 'Urutan yang rapi membuat cerita jelas.'),
  ],
  9: [
    q('Judul film yang baik itu…', ['Terbaca jelas', 'Sangat kecil', 'Berputar'], 0, 'Judul harus terbaca dengan jelas.'),
    q('Musik di film sebaiknya…', ['Menutupi suara tokoh', 'Mendukung rasa tanpa menutupi suara', 'Paling keras'], 1, 'Musik mendukung cerita, suara tokoh tetap jelas.'),
    q('Musik yang aman dipakai adalah…', ['Lagu terkenal tanpa izin', 'Musik bebas dipakai', 'Musik teman tanpa izin'], 1, 'Pakai musik bebas dipakai dan tulis sumbernya.'),
  ],
  10: [
    q('Sebelum syuting film solo, yang dibuat dulu…', ['Rencana: premis, storyboard, shot list', 'Poster besar', 'Undangan'], 0, 'Rencana membuat syuting lancar.'),
    q('Shot list itu…', ['Daftar gambar yang akan direkam', 'Daftar belanja', 'Daftar lagu'], 0, 'Shot list adalah daftar gambar untuk direkam.'),
    q('Film solo artinya…', ['Dibuat sendiri di rumah', 'Dibuat di studio besar', 'Tanpa cerita'], 0, 'Film solo dibuat sendiri, cukup kamera HP.'),
  ],
  11: [
    q('Saat syuting, shot list gunanya…', ['Pengingat gambar yang belum direkam', 'Hiasan dinding', 'Pengganti kamera'], 0, 'Shot list membantu tidak ada gambar yang lupa.'),
    q('Satu gambar direkam ulang beberapa kali namanya…', ['Take', 'Cut', 'Pan'], 0, 'Pengulangan rekaman namanya Take.'),
    q('Jurnal proses gunanya…', ['Mencatat perjalanan membuat film', 'Menghitung uang', 'Mengganti film'], 0, 'Jurnal mencatat proses dan pelajaranmu.'),
  ],
  12: [
    q('Sebelum film dikumpulkan, sebaiknya…', ['Ditonton ulang dulu', 'Langsung lupa', 'Dihapus'], 0, 'Tonton ulang untuk memeriksa hasil akhir.'),
    q('Film solo pertamamu selesai. Yang paling penting…', ['Berani menyelesaikannya', 'Harus sempurna', 'Harus mahal'], 0, 'Menyelesaikan film adalah keberanian sineas.'),
    q('Credit di akhir film berisi…', ['Nama pembuat dan sumber musik', 'Alamat rumah', 'Nomor HP'], 0, 'Credit menghargai pembuat dan sumber karya.'),
  ],
}
