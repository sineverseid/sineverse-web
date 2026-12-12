// SINEVERSE — halaman publik jalur SMP.
//
// Ruang belajar film online nasional yang terbuka untuk pelajar SMP di
// seluruh Indonesia: daftar langsung dan gratis dengan persetujuan orang
// tua/wali, kurikulum terpisah 12 pertemuan dalam 5 modul. Tiga penjagaan
// tetap berlaku: persetujuan orang tua/wali wajib, tanpa pesan pribadi
// (DM) 1-1, serta moderasi dan izin karya dari orang tua/wali. Tanpa nama
// mentor, tanpa persentase penilaian, tanpa maskot, tanpa
// statistik/testimoni/karya karangan, tanpa janji lomba tertentu.
import { Link } from 'react-router-dom'

const MODULES: { title: string; weeks: string; desc: string }[] = [
  {
    title: 'Modul 1 — Mengenal Film',
    weeks: 'Minggu 1–2',
    desc: 'Film bercerita lewat gambar, sekaligus aman dan sopan saat berkarya: keselamatan digital, etika, hak cipta dasar, izin memfilmkan orang, dan memakai AI secara jujur.',
  },
  {
    title: 'Modul 2 — Menulis Cerita',
    weeks: 'Minggu 3–4',
    desc: 'Menemukan ide cerita dari sekitar sekolah dan rumah, lalu menyusun tokoh, masalah, dan akhir cerita yang sederhana.',
  },
  {
    title: 'Modul 3 — Kamera HP',
    weeks: 'Minggu 5–7',
    desc: 'Memegang HP dengan stabil, mengatur ukuran gambar, merekam suara yang jelas, dan gerakan kamera sederhana.',
  },
  {
    title: 'Modul 4 — Editing Dasar',
    weeks: 'Minggu 8–9',
    desc: 'Memotong dan menyusun video di HP, serta memakai musik, teks, dan judul dengan cara yang aman dan berizin.',
  },
  {
    title: 'Modul 5 — Produksi Film Pendek',
    weeks: 'Minggu 10–12',
    desc: 'Merencanakan, menyuting, dan menayangkan film kelompok di ruang belajar SMP, lengkap dengan jurnal proses dan refleksi.',
  },
]

const SAFETY_POINTS: { title: string; desc: string }[] = [
  {
    title: 'Persetujuan orang tua/wali wajib',
    desc: 'Akun pelajar SMP hanya aktif setelah orang tua/wali menyetujui melalui tautan unik ke email mereka. Persetujuan dapat ditarik kapan saja.',
  },
  {
    title: 'Komunitas nasional termoderasi',
    desc: 'Pelajar SMP dari berbagai daerah di Indonesia belajar dan berkenalan di satu ruang komunitas khusus SMP, terpisah dari jalur SMA/SMK dan diawasi admin/mentor moderator.',
  },
  {
    title: 'Pra-moderasi',
    desc: 'Postingan, balasan, dan diskusi pelajar SMP ditinjau admin/mentor moderator sebelum tampil, jadi tidak langsung muncul begitu dikirim.',
  },
  {
    title: 'Tanpa pesan pribadi',
    desc: 'Tidak ada DM atau chat 1-1 di jalur SMP. Semua obrolan berlangsung terbuka di ruang komunitas yang termoderasi.',
  },
  {
    title: 'Izin tampil karya dari orang tua/wali',
    desc: 'Karya pelajar SMP bersifat privat secara bawaan. Tampil publik memerlukan izin pelajar, izin orang tua/wali per karya, pernyataan semua anak yang muncul sudah berizin, dan kurasi admin.',
  },
  {
    title: 'Tidak perlu lewat sekolah',
    desc: 'Pelajar SMP dapat mendaftar langsung dari mana pun di Indonesia. Dukungan sekolah atau guru pendamping boleh ada, tetapi bukan syarat untuk bergabung.',
  },
]

export default function SmpPublicPage() {
  return (
    <div className="page">
      <p className="muted">SINEVERSE — Jalur SMP</p>
      <h1>Membuat Film Pertamaku</h1>
      <p className="smp-public-lead">
        Ruang belajar film online untuk pelajar SMP di seluruh Indonesia: 12 pertemuan dalam
        12 minggu, dari mengenal cerita sampai menayangkan film pendek kelompok berdurasi
        1–3 menit. Kamu berkarya dengan HP, belajar bersama, dan berkenalan dengan teman-teman
        dari berbagai daerah — di ruang khusus SMP yang terpisah dari jalur SMA/SMK.
      </p>
      <div className="notice-box">
        <p>
          Jalur SMP <strong>terbuka untuk pelajar SMP Indonesia</strong> dan{' '}
          <strong>gratis</strong>. Kamu dapat <strong>mendaftar langsung</strong> tanpa menunggu
          sekolahmu menjadi mitra; akunmu aktif setelah orang tua/walimu memberikan persetujuan.
        </p>
      </div>
      <p>
        <Link to="/register" className="btn btn-primary">
          Daftar sebagai Pelajar SMP
          <span aria-hidden="true"> →</span>
        </Link>
      </p>

      <section className="section" aria-label="Tujuan program">
        <h2>Untuk Apa Program Ini?</h2>
        <p>
          Kamu belajar menyampaikan cerita lewat gambar dan suara, bekerja sama dalam kelompok
          kecil, dan memahami etika berkarya di ruang digital: meminta izin sebelum memfilmkan
          orang, menghargai karya orang lain, menjaga data pribadi, dan jujur tentang bantuan
          teknologi yang dipakai. Hasil akhirnya bukan sekadar film, tetapi juga jurnal proses
          yang menunjukkan bagaimana film itu dibuat.
        </p>
        <p>
          Karena pesertanya datang dari berbagai daerah, kamu juga berkenalan dengan pelajar SMP
          lain di Indonesia, melihat cerita dari tempat yang berbeda, dan saling memberi
          tanggapan yang sopan atas karya masing-masing — semuanya di ruang komunitas yang
          termoderasi.
        </p>
        <p>
          Program ini selaras dengan pembelajaran Informatika (literasi digital dan produksi
          konten), Projek Penguatan Profil Pelajar Pancasila (P5), dan kegiatan
          ekstrakurikuler multimedia atau jurnalistik sekolah.
        </p>
      </section>

      <section className="section" aria-label="Alur modul">
        <h2>Alur 12 Pertemuan</h2>
        <div className="smp-module-grid">
          {MODULES.map((m) => (
            <article key={m.title} className="smp-module-card">
              <p className="smp-module-weeks">{m.weeks}</p>
              <h3>{m.title}</h3>
              <p>{m.desc}</p>
            </article>
          ))}
        </div>
        <p className="muted">
          Setiap pertemuan berisi tujuan belajar, materi berbahasa sederhana, aktivitas praktik
          dengan HP, dan satu tugas yang dikumpulkan. Pertemuan berikutnya terbuka setelah tugas
          sebelumnya dikumpulkan, sehingga kamu berjalan berurutan tanpa tertinggal.
        </p>
      </section>

      <section className="section" aria-label="Penilaian dan penghargaan">
        <h2>Dinilai dari Proses dan Karya</h2>
        <p>
          Tidak ada nilai persentase dan tidak ada peringkat antar-pelajar. Umpan balik diberikan
          dengan rubrik kualitatif berbahasa sederhana — cerita, gambar, suara, kerja sama, serta
          proses dan jurnal — dari tingkat “Perlu Latihan Lagi” sampai “Luar Biasa”. Kamu
          mengumpulkan lencana (badge) setiap menyelesaikan modul, dan menerima sertifikat
          penyelesaian setelah seluruh tugas dan film kelompokmu selesai.
        </p>
      </section>

      <section className="section" aria-label="Keamanan anak">
        <h2>Keamanan Anak Jadi Syarat, Bukan Tambahan</h2>
        <div className="smp-safety-grid">
          {SAFETY_POINTS.map((s) => (
            <article key={s.title} className="smp-safety-card">
              <h3>{s.title}</h3>
              <p>{s.desc}</p>
            </article>
          ))}
        </div>
        <p>
          Baca selengkapnya:{' '}
          <Link to="/kebijakan-perlindungan-anak">Kebijakan Perlindungan Anak</Link>,{' '}
          <Link to="/panduan-orang-tua">Panduan Orang Tua/Wali</Link>,{' '}
          <Link to="/panduan-guru-pendamping">Panduan Moderator/Mentor</Link>, dan{' '}
          <Link to="/aturan-komunitas-smp">Aturan Komunitas SMP</Link>.
        </p>
      </section>

      <section className="section" aria-label="Daftar jalur SMP">
        <h2>Siap Membuat Film Pertamamu?</h2>
        <p>
          Daftar langsung dan gratis sebagai pelajar SMP. Setelah mendaftar, orang tua/walimu
          menerima tautan persetujuan lewat email; begitu disetujui, akunmu aktif dan kamu bisa
          mulai belajar serta berkenalan dengan teman-teman SMP dari seluruh Indonesia.
        </p>
        <p>
          <Link to="/register" className="btn btn-primary">
            Daftar sebagai Pelajar SMP
            <span aria-hidden="true"> →</span>
          </Link>
        </p>
      </section>
    </div>
  )
}
