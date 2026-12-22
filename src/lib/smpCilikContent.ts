// SINEVERSE — isi padat ruang belajar Sineas Cilik (21 Des 2026).
//
// Mockup yang disetujui Arif: teks jauh lebih sedikit, satu langkah
// satu layar, istilah pengambilan gambar memakai bahasa film
// (Long Shot, Medium Shot, Close Up, Shot Size, Framing, Angle).
// Kalimat inti + misi ringkas per pertemuan di sini; materi panjang
// asli tetap tampil sebagai "Baca selengkapnya" opsional, tidak
// dihilangkan. Nomor pertemuan 1-12 kursus Membuat Film Pertamaku.

import type { IconName } from '../components/icons'
import type { CilikVisual } from '../components/CilikTermVisual'

export interface CilikTerm {
  term: string
  desc: string
  visual: CilikVisual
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
      { term: 'Long Shot', desc: 'Lihat tempat & tokoh utuh', visual: 'longShot' },
      { term: 'Medium Shot', desc: 'Lihat gerak & ekspresi', visual: 'mediumShot' },
      { term: 'Close Up', desc: 'Lihat rasa tokohnya', visual: 'closeUp' },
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
      { term: 'Izin', desc: 'Minta izin sebelum memfilmkan orang', visual: 'izin' },
      { term: 'Data Pribadi', desc: 'Jaga nama, alamat, dan sekolahmu', visual: 'dataPribadi' },
      { term: 'Hak Cipta', desc: 'Hargai karya orang lain', visual: 'hakCipta' },
      { term: 'AI Jujur', desc: 'Tulis bantuan AI apa adanya', visual: 'aiJujur' },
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
      { term: 'Ide', desc: 'Apa yang terjadi kalau…?', visual: 'ide' },
      { term: 'Premis', desc: 'Tokoh + masalah dalam 2 kalimat', visual: 'premis' },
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
      { term: 'Tokoh', desc: 'Siapa dan apa maunya', visual: 'tokoh' },
      { term: 'Masalah', desc: 'Rintangan yang ia hadapi', visual: 'masalah' },
      { term: 'Storyboard', desc: 'Cerita digambar 6 kotak', visual: 'storyboard' },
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
      { term: 'Framing', desc: 'Atur isi gambar di layar', visual: 'framing' },
      { term: 'Angle', desc: 'Sudut kamera mengubah rasa', visual: 'angle' },
      { term: 'Cahaya Depan', desc: 'Wajah dan benda terlihat jelas', visual: 'cahayaDepan' },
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
      { term: 'Long Shot', desc: 'Lihat tempat & tokoh utuh', visual: 'longShot' },
      { term: 'Medium Shot', desc: 'Lihat gerak & ekspresi', visual: 'mediumShot' },
      { term: 'Close Up', desc: 'Lihat rasa tokohnya', visual: 'closeUp' },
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
      { term: 'Suara Dekat', desc: 'HP dekat sumber suara', visual: 'suaraDekat' },
      { term: 'Pan', desc: 'Kamera geser menyamping pelan', visual: 'pan' },
      { term: 'Tilt', desc: 'Kamera geser naik-turun pelan', visual: 'tilt' },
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
      { term: 'Cut', desc: 'Potong bagian yang tidak perlu', visual: 'cut' },
      { term: 'Urutan', desc: 'Klip tersusun bercerita', visual: 'urutan' },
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
      { term: 'Judul', desc: 'Terbaca jelas di awal film', visual: 'judul' },
      { term: 'Musik Aman', desc: 'Bebas dipakai, sumber ditulis', visual: 'musikAman' },
      { term: 'Volume', desc: 'Musik di bawah suara utama', visual: 'volume' },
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
      { term: 'Premis', desc: 'Ceritamu dalam 2 kalimat', visual: 'premis' },
      { term: 'Storyboard', desc: 'Gambar rencana tiap adegan', visual: 'storyboard' },
      { term: 'Shot List', desc: 'Daftar gambar yang direkam', visual: 'shotList' },
    ],
    mission: 'Kumpulkan rencana film solomu lengkap, sendok sudah masuk cerita.',
    note: 'Benda Wajib: sendok dari rumah. Tidak perlu membeli.',
    icon: 'clipboard',
    tone: 'sky',
  },
  11: {
    headline: 'Hari Syuting di Rumah',
    core: 'Rekam sesuai shot list, centang yang selesai.',
    terms: [
      { term: 'Shot List', desc: 'Centang gambar yang terekam', visual: 'shotList' },
      { term: 'Take', desc: 'Rekam tiap adegan minimal 2 kali', visual: 'take' },
      { term: 'Jurnal', desc: 'Catat prosesmu hari ini', visual: 'jurnal' },
    ],
    mission: 'Syuting film solomu, kumpulkan laporan syutingnya.',
    note: 'Cukup kamera HP + sendok dari rumah. Keluarga tampil hanya bila berizin.',
    icon: 'film',
    tone: 'peach',
  },
  12: {
    headline: 'Tayang & Rayakan Karyamu',
    core: 'Film solo pertamamu selesai. Hebat!',
    terms: [
      { term: 'Editing Akhir', desc: 'Tonton ulang, perbaiki seperlunya', visual: 'editingAkhir' },
      { term: 'Jurnal', desc: 'Proses lengkap dari awal', visual: 'jurnal' },
      { term: 'Refleksi', desc: 'Ceritakan belajarmu', visual: 'refleksi' },
    ],
    mission: 'Kumpulkan film solo 1–3 menit + jurnal + refleksi.',
    note: 'Cek sendok muncul wajar. Tayang hanya dengan izin orang tua/wali.',
    icon: 'trophy',
    tone: 'sun',
  },
}

export function cilikMeeting(meetingNumber: number | null): CilikMeetingContent | null {
  if (meetingNumber === null) return null
  return CILIK_MEETINGS[meetingNumber] ?? null
}
