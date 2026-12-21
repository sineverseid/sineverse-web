// SINEVERSE — isi padat ruang belajar Sineas Cilik (21 Des 2026).
//
// Mockup yang disetujui Arif: teks jauh lebih sedikit, satu langkah
// satu layar, istilah pengambilan gambar memakai bahasa film
// (Long Shot, Medium Shot, Close Up, Shot Size, Framing, Angle).
// Kalimat inti + misi ringkas per pertemuan di sini; materi panjang
// asli tetap tampil sebagai "Baca selengkapnya" opsional, tidak
// dihilangkan. Nomor pertemuan 1-12 kursus Membuat Film Pertamaku.

import type { IconName } from '../components/icons'

export interface CilikTerm {
  term: string
  desc: string
}

export interface CilikMeetingContent {
  headline: string
  core: string
  terms: CilikTerm[]
  mission: string
  note: string
  icon: IconName
  tone: 'mint' | 'sky' | 'sun' | 'lilac' | 'peach'
}

export const CILIK_MEETINGS: Record<number, CilikMeetingContent> = {
  1: {
    headline: 'Kenali Shot Size',
    core: 'Tiga framing, tiga rasa.',
    terms: [
      { term: 'Long Shot', desc: 'Lihat tempat & tokoh utuh' },
      { term: 'Medium Shot', desc: 'Lihat gerak & ekspresi' },
      { term: 'Close Up', desc: 'Lihat rasa tokohnya' },
    ],
    mission: 'Foto 1 benda di rumah: Long Shot, Medium Shot, Close Up.',
    note: 'Cukup kamera HP. Angle bebas. Subjek bebas.',
    icon: 'play',
    tone: 'mint',
  },
  2: {
    headline: 'Berkarya dengan Aman',
    core: 'Izin dulu, baru merekam.',
    terms: [
      { term: 'Izin', desc: 'Minta izin sebelum memfilmkan orang' },
      { term: 'Data Pribadi', desc: 'Jaga nama, alamat, dan sekolahmu' },
      { term: 'Hak Cipta', desc: 'Hargai karya orang lain' },
      { term: 'AI Jujur', desc: 'Tulis bantuan AI apa adanya' },
    ],
    mission: 'Tulis Janji Berkarya Aman: minimal 5 aturan bahasamu sendiri.',
    note: 'Latih kalimat izin ke keluarga di rumah.',
    icon: 'shield',
    tone: 'mint',
  },
  3: {
    headline: 'Ide dari Sekitar Kita',
    core: 'Cerita besar mulai dari hal kecil di rumah.',
    terms: [
      { term: 'Ide', desc: 'Apa yang terjadi kalau…?' },
      { term: 'Premis', desc: 'Tokoh + masalah dalam 2 kalimat' },
    ],
    mission: 'Tulis 5 ide cerita, pilih 1, tulis premisnya.',
    note: 'Lihat benda dan kegiatan di rumahmu. Subjek bebas.',
    icon: 'star',
    tone: 'sun',
  },
  4: {
    headline: 'Tokoh, Masalah, Akhir',
    core: 'Cerita seru punya tokoh, masalah, dan akhir.',
    terms: [
      { term: 'Tokoh', desc: 'Siapa dan apa maunya' },
      { term: 'Masalah', desc: 'Rintangan yang ia hadapi' },
      { term: 'Storyboard', desc: 'Cerita digambar 6 kotak' },
    ],
    mission: 'Gambar storyboard 6 kotak dari ide pilihanmu.',
    note: 'Gambar sederhana saja. Kertas dan pensil cukup.',
    icon: 'fileText',
    tone: 'lilac',
  },
  5: {
    headline: 'Framing dengan Kamera HP',
    core: 'Gambar rapi: mendatar, stabil, terang.',
    terms: [
      { term: 'Framing', desc: 'Atur isi gambar di layar' },
      { term: 'Angle', desc: 'Sudut kamera mengubah rasa' },
      { term: 'Cahaya Depan', desc: 'Wajah dan benda terlihat jelas' },
    ],
    mission: 'Foto 1 benda: cahaya depan, membelakangi cahaya, sudut redup.',
    note: 'HP mendatar, pegang dua tangan. Cukup kamera HP.',
    icon: 'film',
    tone: 'peach',
  },
  6: {
    headline: 'Shot Size',
    core: 'Pilih ukuran gambar untuk tiap bagian cerita.',
    terms: [
      { term: 'Long Shot', desc: 'Lihat tempat & tokoh utuh' },
      { term: 'Medium Shot', desc: 'Lihat gerak & ekspresi' },
      { term: 'Close Up', desc: 'Lihat rasa tokohnya' },
    ],
    mission: 'Rekam 1 kegiatan di rumah: Long Shot, Medium Shot, Close Up.',
    note: 'Berpindah dengan kakimu, jangan zoom. Cukup kamera HP.',
    icon: 'search',
    tone: 'sky',
  },
  7: {
    headline: 'Suara Jelas, Gerakan Pelan',
    core: 'Suara dekat terdengar jelas. Kamera bergerak pelan.',
    terms: [
      { term: 'Suara Dekat', desc: 'HP dekat sumber suara' },
      { term: 'Pan', desc: 'Kamera geser menyamping pelan' },
      { term: 'Tilt', desc: 'Kamera geser naik-turun pelan' },
    ],
    mission: 'Rekam dirimu bercerita 30 detik, suara sejelas mungkin.',
    note: 'Ruangan tenang. Sandarkan HP di tumpukan buku.',
    icon: 'message',
    tone: 'mint',
  },
  8: {
    headline: 'Editing: Potong & Susun',
    core: 'Potong yang tidak perlu, susun jadi cerita.',
    terms: [
      { term: 'Cut', desc: 'Potong bagian yang tidak perlu' },
      { term: 'Urutan', desc: 'Klip tersusun bercerita' },
    ],
    mission: 'Rekam 3 klip pendek, edit jadi video 30 detik.',
    note: 'Aplikasi edit gratis di HP cukup.',
    icon: 'clipboard',
    tone: 'lilac',
  },
  9: {
    headline: 'Judul & Musik Aman',
    core: 'Judul terbaca. Musik aman dan tidak menutupi suara.',
    terms: [
      { term: 'Judul', desc: 'Terbaca jelas di awal film' },
      { term: 'Musik Aman', desc: 'Bebas dipakai, sumber ditulis' },
      { term: 'Volume', desc: 'Musik di bawah suara utama' },
    ],
    mission: 'Tambahkan judul, namamu, dan musik aman ke videomu.',
    note: 'Tulis sumber musiknya dengan jujur.',
    icon: 'play',
    tone: 'sun',
  },
  10: {
    headline: 'Rencana Film Soloku',
    core: 'Rencana rapi membuat syuting mudah.',
    terms: [
      { term: 'Premis', desc: 'Ceritamu dalam 2 kalimat' },
      { term: 'Storyboard', desc: 'Gambar rencana tiap adegan' },
      { term: 'Shot List', desc: 'Daftar gambar yang direkam' },
    ],
    mission: 'Kumpulkan rencana film solomu lengkap.',
    note: 'Semua direncanakan untuk syuting di rumah.',
    icon: 'clipboard',
    tone: 'sky',
  },
  11: {
    headline: 'Hari Syuting di Rumah',
    core: 'Rekam sesuai shot list, centang yang selesai.',
    terms: [
      { term: 'Shot List', desc: 'Centang gambar yang terekam' },
      { term: 'Take', desc: 'Rekam tiap adegan minimal 2 kali' },
      { term: 'Jurnal', desc: 'Catat prosesmu hari ini' },
    ],
    mission: 'Syuting film solomu, kumpulkan laporan syutingnya.',
    note: 'Cukup kamera HP. Keluarga tampil hanya bila berizin.',
    icon: 'film',
    tone: 'peach',
  },
  12: {
    headline: 'Tayang & Rayakan Karyamu',
    core: 'Film solo pertamamu selesai. Hebat!',
    terms: [
      { term: 'Editing Akhir', desc: 'Tonton ulang, perbaiki seperlunya' },
      { term: 'Jurnal', desc: 'Proses lengkap dari awal' },
      { term: 'Refleksi', desc: 'Ceritakan belajarmu' },
    ],
    mission: 'Kumpulkan film solo 1–3 menit + jurnal + refleksi.',
    note: 'Tayang di etalase hanya dengan izin orang tua/wali.',
    icon: 'trophy',
    tone: 'sun',
  },
}

export function cilikMeeting(meetingNumber: number | null): CilikMeetingContent | null {
  if (meetingNumber === null) return null
  return CILIK_MEETINGS[meetingNumber] ?? null
}
