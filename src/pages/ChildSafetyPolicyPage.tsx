// SINEVERSE — halaman kebijakan perlindungan anak Sineas Cilik: Perlindungan
// Anak, Aturan Komunitas SMP, Panduan Orang Tua/Wali, dan Panduan
// Moderator/Mentor. Satu komponen dengan prop section, mengikuti pola
// AboutPage. Sineas Cilik adalah ruang belajar film online nasional yang
// terbuka untuk pelajar SMP Indonesia; pengawasnya admin/mentor moderator,
// guru pendamping bukan syarat. Route /panduan-guru-pendamping dipertahankan
// apa adanya agar tautan lama tetap hidup, walau judul halamannya kini
// Panduan Moderator/Mentor.
import { Link } from 'react-router-dom'

export type ChildSafetySection =
  | 'perlindungan-anak'
  | 'aturan-komunitas-smp'
  | 'panduan-orang-tua'
  | 'panduan-guru-pendamping'

const LINKS: { id: ChildSafetySection; label: string; to: string }[] = [
  { id: 'perlindungan-anak', label: 'Perlindungan Anak', to: '/kebijakan-perlindungan-anak' },
  { id: 'aturan-komunitas-smp', label: 'Aturan Komunitas SMP', to: '/aturan-komunitas-smp' },
  { id: 'panduan-orang-tua', label: 'Panduan Orang Tua/Wali', to: '/panduan-orang-tua' },
  { id: 'panduan-guru-pendamping', label: 'Panduan Moderator/Mentor', to: '/panduan-guru-pendamping' },
]

const TITLES: Record<ChildSafetySection, string> = {
  'perlindungan-anak': 'Perlindungan Anak',
  'aturan-komunitas-smp': 'Aturan Komunitas SMP',
  'panduan-orang-tua': 'Panduan Orang Tua/Wali',
  'panduan-guru-pendamping': 'Panduan Moderator/Mentor',
}

function PolicyNav({ section }: { section: ChildSafetySection }) {
  return (
    <nav aria-label="Halaman perlindungan anak Sineas Cilik">
      <ul>
        {LINKS.map((l) => (
          <li key={l.id}>
            <Link to={l.to} aria-current={section === l.id ? 'page' : undefined}>
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function ContactBox() {
  return (
    <div className="section">
      <h2>Hubungi Pengelola</h2>
      <p>
        Pertanyaan, laporan, atau permintaan terkait akun dan data anak:
      </p>
      <p>
        <a href="mailto:admin@sineverse.online" className="btn btn-primary">
          admin@sineverse.online
        </a>
      </p>
    </div>
  )
}

export default function ChildSafetyPolicyPage({ section }: { section: ChildSafetySection }) {
  return (
    <div className="page">
      <p className="muted">SINEVERSE — Sineas Cilik</p>
      <h1>{TITLES[section]}</h1>

      <PolicyNav section={section} />

      {section === 'perlindungan-anak' && (
        <>
          <div className="section">
            <p>
              Jalur belajar film online khusus pelajar SMP se-Indonesia usia 12 tahun ke atas,
              terpisah dari Sineas Muda.
            </p>
            <div className="notice-box">
              <p>
                Ringkasnya: akun aktif setelah orang tua/wali menyetujui, komunitas nasional
                termoderasi, tanpa DM 1-1. Forum diskusi tiap pertemuan: tanggapan langsung tampil dalam pantauan mentor (moderasi setelah tampil). Komunitas pelajar SMP: postingan/komentar ditinjau dulu sebelum tampil (pra-moderasi).
              </p>
            </div>
          </div>

          <div className="section">
            <h2>Persetujuan Orang Tua/Wali</h2>
            <p>
              Daftar langsung, lalu akun menunggu persetujuan orang tua/wali lewat link unik
              ke email mereka. Sebelum disetujui: belum bisa belajar, masuk komunitas,
              menampilkan karya, atau berkomentar.
            </p>
            <p>
              Persetujuan bisa ditolak/ditarik lewat link yang sama. Admin juga bisa menariknya
              bila ada laporan/penyalahgunaan. Ditolak/ditarik = akun tidak bisa dipakai untuk
              kegiatan di atas.
            </p>
            <p>
              Guru pendamping/sekolah bukan syarat dan tidak menggantikan persetujuan orang
              tua/wali. Pengawasan: admin + mentor moderator.
            </p>
          </div>

          <div className="section">
            <h2>Komunitas SMP Nasional Termoderasi</h2>
            <ul>
              <li>
                Satu ruang nasional khusus SMP, bersama admin dan mentor moderator, terpisah
                dari SMA/SMK.
              </li>
              <li>Tidak ada DM 1-1 untuk pelajar SMP.</li>
              <li>
                Komunitas pelajar SMP: postingan/komentar ditinjau moderator sebelum tampil
                (pra-moderasi) — tidak langsung muncul.
              </li>
              <li>
                Forum diskusi tiap pertemuan berbeda: tanggapan langsung tampil supaya siswa
                bisa berdiskusi sesuai materi, dalam pantauan mentor (moderasi setelah
                tampil). Mentor dapat menyembunyikan/menghapus tanggapan yang melanggar, ada
                tombol Laporkan, nama yang tampil hanya nama depan, dan siswa dilarang
                menulis data pribadi (alamat, nomor HP, nama sekolah).
              </li>
              <li>
                Setiap komentar/karya ada tombol lapor; tindakan moderasi tercatat.
              </li>
            </ul>
          </div>

          <div className="section">
            <h2>Karya Pelajar SMP</h2>
            <p>
              Karya pelajar SMP tidak tampil publik secara default. Tampil publik hanya bila
              semua syarat terpenuhi:
            </p>
            <ul>
              <li>dipilih secara khusus untuk karya tersebut (opt-in per karya), bukan berlaku untuk semua karya sekaligus;</li>
              <li>orang tua/wali memberikan persetujuan khusus untuk penayangan karya tersebut;</li>
              <li>
                disertai pernyataan bahwa semua anak yang muncul dalam karya itu sudah mendapat
                izin untuk ditampilkan; dan
              </li>
              <li>lolos kurasi admin.</li>
            </ul>
          </div>

          <div className="section">
            <h2>Melaporkan Konten</h2>
            <p>
              Ada yang tidak pantas/membahayakan? Tekan tombol lapor di komentar/karya itu.
              Moderator bisa menyembunyikan/menghapusnya; tindakannya tercatat.
            </p>
          </div>

          <div className="section">
            <h2>Data Anak Diminimalkan</h2>
            <p>
              Hanya data yang perlu untuk akun dan belajar. Tidak meminta NIK, KTP, alamat
              rumah, nomor telepon, atau jenis kelamin anak.
            </p>
          </div>

        </>
      )}

      {section === 'aturan-komunitas-smp' && (
        <>
          <div className="section">
            <p>
              Untuk pelajar SMP di SINEVERSE. Komunitasmu: teman SMP se-Indonesia + moderator,
              terpisah dari SMA/SMK.
            </p>
            <div className="notice-box">
              <p>
                Akun aktif setelah orang tua/walimu menyetujui. Di komunitas pelajar SMP,
                postingan/komentarmu ditinjau moderator dulu sebelum tampil. Di forum diskusi
                pertemuan, tanggapanmu langsung tampil dalam pantauan mentor.
              </p>
            </div>
          </div>

          <div className="section">
            <h2>Yang Perlu Kamu Tahu</h2>
            <ul>
              <li>Tidak ada DM 1-1. Semua obrolan terbuka di ruang termoderasi.</li>
              <li>
                Temanmu dari berbagai daerah — jaga data pribadimu, jangan bagikan ke siapa pun.
              </li>
              <li>
                Karyamu tidak tampil publik secara default. Tampil publik hanya dengan izin
                khusus orang tua/wali per karya, pernyataan izin semua anak di karya itu, dan
                lolos kurasi admin.
              </li>
            </ul>
          </div>

          <div className="section">
            <h2>Aturan Berkomunikasi</h2>
            <ul>
              <li>Berkomentarlah dengan sopan. Kritik karya boleh, mengejek orangnya tidak boleh.</li>
              <li>
                Dilarang upload/menulis pornografi, kekerasan tidak pantas, ujaran kebencian,
                perundungan, atau kata kasar menyerang orang.
              </li>
              <li>
                Jangan bagikan data pribadi: nomor telepon/WA, alamat rumah, lokasi persis,
                password, atau data temanmu.
              </li>
              <li>
                Jangan ajak/terima ajakan pindah ke aplikasi chat lain. Ada yang mengajak?
                Cerita ke orang tua/wali + tekan tombol lapor.
              </li>
              <li>Unggah hanya karya sendiri/tim yang memang boleh kamu unggah.</li>
              <li>
                Bila karyamu menampilkan teman-temanmu, pastikan mereka — dan orang tua/wali
                mereka — mengizinkan karya itu ditampilkan.
              </li>
            </ul>
          </div>

          <div className="section">
            <h2>Bila Ada yang Mengganggu</h2>
            <p>
              Ada yang tidak pantas/membuat tidak nyaman? Tekan tombol lapor. Moderator bisa
              menyembunyikan/menghapusnya. Cerita ke orang tua/walimu juga boleh.
            </p>
            <p className="muted">
              Melanggar aturan ini dapat membuat postingan atau komentarmu tidak ditampilkan,
              disembunyikan, atau dihapus oleh admin/mentor moderator.
            </p>
          </div>

        </>
      )}

      {section === 'panduan-orang-tua' && (
        <>
          <div className="section">
            <p>
              Jalur belajar film online khusus pelajar SMP se-Indonesia, terpisah dari SMA/SMK.
              Anak Anda daftar langsung; ini peran Anda setelahnya.
            </p>
            <div className="notice-box">
              <p>
                Akun anak tidak aktif sebelum Anda menyetujui lewat link unik di email Anda.
                Bisa ditolak/ditarik lewat link yang sama.
              </p>
            </div>
          </div>

          <div className="section">
            <h2>Persetujuan Lewat Link Email</h2>
            <ul>
              <li>
                Link persetujuan unik dikirim ke email Anda. Periksa isinya sebelum memutuskan.
              </li>
              <li>
                Belum Anda setujui = anak belum bisa belajar, masuk komunitas, menampilkan
                karya, atau berkomentar.
              </li>
              <li>
                Tolak/tarik persetujuan lewat link yang sama; akun lalu tidak bisa dipakai
                untuk kegiatan di atas.
              </li>
              <li>
                Admin juga bisa menarik persetujuan bila ada laporan/penyalahgunaan.
              </li>
              <li>
                Jangan teruskan link itu — link mewakili keputusan Anda.
              </li>
            </ul>
            <p>
              Guru/sekolah bukan syarat dan tidak menggantikan persetujuan Anda. Pengawasan:
              admin + mentor moderator.
            </p>
          </div>

          <div className="section">
            <h2>Apa yang Anak Lakukan di SINEVERSE</h2>
            <ul>
              <li>
                Belajar film lewat 12 pertemuan Sineas Cilik: menonton video materi,
                mengerjakan tugas praktik sederhana, dan membuat film pendek solo di rumah
                dengan HP.
              </li>
              <li>
                Beban belajar sekitar 2 jam per minggu. Tidak ada peringkat, papan skor,
                atau perbandingan antar-siswa.
              </li>
              <li>
                Berdiskusi di satu ruang komunitas khusus SMP yang dimoderasi. Tidak ada
                pesan langsung (DM) satu-satu, termasuk dengan moderator.
              </li>
              <li>
                Karya anak bersifat privat secara bawaan dan hanya tampil setelah izin
                berlapis tercatat serta lolos kurasi.
              </li>
            </ul>
          </div>

          <div className="section">
            <h2>Batas Waktu Layar yang Dianjurkan</h2>
            <ul>
              <li>
                SINEVERSE dirancang sekitar 2 jam per minggu. Bagi menjadi sesi pendek
                30–45 menit, lalu jeda 10–15 menit untuk bergerak dan mengistirahatkan mata.
              </li>
              <li>
                Sepakati batas hiburan layar di rumah, misalnya maksimal 2 jam per hari di
                luar kebutuhan sekolah, dan sesuaikan dengan kondisi anak.
              </li>
              <li>Berhenti memakai gawai 1 jam sebelum tidur; jangan memakai gawai saat makan bersama.</li>
              <li>
                SINEVERSE tidak memakai umpan tak berujung, autoplay, atau notifikasi
                pendorong keterlibatan untuk siswa SMP.
              </li>
              <li>
                Bila anak sulit berhenti, sering begadang, atau prestasi dan tidurnya
                terganggu, kurangi sesi dan bicarakan bersama anak.
              </li>
            </ul>
          </div>

          <div className="section">
            <h2>Dengan Siapa Anak Berinteraksi</h2>
            <ul>
              <li>
                Satu ruang nasional khusus SMP + moderator, terpisah dari SMA/SMK.
              </li>
              <li>Tidak ada DM 1-1; semua obrolan terbuka di ruang komunitas.</li>
              <li>
                Forum diskusi tiap pertemuan: tanggapan anak langsung tampil dalam pantauan
                mentor (moderasi setelah tampil); mentor dapat menyembunyikan/menghapus yang
                melanggar, ada tombol Laporkan, nama tampil hanya nama depan, dan anak
                dilarang menulis data pribadi.
              </li>
              <li>
                Komunitas pelajar SMP: postingan/komentar anak ditinjau moderator sebelum
                tampil (pra-moderasi).
              </li>
            </ul>
          </div>

          <div className="section">
            <h2>Karya Anak dan Penayangan Publik</h2>
            <p>
              Karya anak tidak tampil publik secara default. Tampil publik hanya bila: dipilih
              per karya, Anda setujui khusus, semua anak di karya itu berizin, lolos kurasi
              admin. Setuju akun ≠ setuju tayang publik.
            </p>
          </div>

          <div className="section">
            <h2>Menarik Izin Karya</h2>
            <p>
              Anda atau anak dapat menarik izin penayangan karya kapan saja. Kirim permintaan
              ke <a href="mailto:admin@sineverse.online">admin@sineverse.online</a> dari email
              persetujuan orang tua, sebutkan nama depan anak dan judul karyanya. Karya
              diturunkan dari penayangan maksimal 2×24 jam setelah permintaan diterima.
              Menarik izin karya tidak menghapus akun; untuk menarik persetujuan akun,
              gunakan link email persetujuan yang sama.
            </p>
          </div>

          <div className="section">
            <h2>Tanda Anak Mengalami Tekanan Psikologis</h2>
            <p>Perhatikan perubahan yang menetap, misalnya:</p>
            <ul>
              <li>sedih, cemas, mudah marah, atau menangis lebih sering dari biasanya;</li>
              <li>menarik diri dari keluarga dan teman, kehilangan minat pada hal yang disukai;</li>
              <li>tidur atau makan berubah banyak, sering mengeluh sakit tanpa sebab jelas;</li>
              <li>prestasi belajar menurun atau anak takut membuka platform/sekolah;</li>
              <li>bicara ingin menyakiti diri sendiri atau merasa tidak berharga.</li>
            </ul>
            <p>
              Tanda-tanda ini bukan diagnosis. Bila menetap, memburuk, atau mengganggu
              kegiatan harian, cari bantuan profesional.
            </p>
          </div>

          <div className="section">
            <h2>Langkah Orang Tua/Wali</h2>
            <ol>
              <li>Dengarkan anak dengan tenang. Jangan langsung menyalahkan atau menghakimi.</li>
              <li>Tanyakan apa yang terjadi dan apa yang anak butuhkan saat itu.</li>
              <li>
                Bila terkait SINEVERSE, simpan bukti seperlunya (tangkapan layar), tekan
                tombol lapor, dan hubungi admin@sineverse.online. Moderator mengeskalasi
                tanda tekanan psikologis ke penanggung jawab pada hari yang sama agar orang
                tua dapat dihubungi.
              </li>
              <li>Hubungi guru/wali kelas atau guru BK di sekolah anak bila terkait sekolah.</li>
              <li>
                Bila anak ingin menyakiti diri atau dalam bahaya segera, jangan tinggalkan
                anak sendirian; hubungi 112 atau bawa ke IGD terdekat.
              </li>
            </ol>
          </div>

          <div className="section">
            <h2>Jalur Rujukan Bantuan</h2>
            <ul>
              <li>
                <strong>Healing119.id (Kementerian Kesehatan)</strong> — pertolongan pertama
                psikologis, gratis 24 jam: telepon <strong>119 ekstensi 8</strong> atau
                chat WhatsApp lewat healing119.id. Petugas dapat merujuk ke fasilitas
                kesehatan/profesional bila perlu.
              </li>
              <li>
                <strong>SAPA 129 (Kementerian PPPA)</strong> — pengaduan kekerasan terhadap
                perempuan dan anak: telepon <strong>129</strong> atau WhatsApp{' '}
                <strong>08111-129-129</strong>.
              </li>
              <li>
                <strong>Puskesmas atau psikolog</strong> terdekat untuk pendampingan lanjutan.
              </li>
              <li>
                <strong>SINEVERSE</strong> — laporan terkait akun, komunitas, atau karya anak:{' '}
                <a href="mailto:admin@sineverse.online">admin@sineverse.online</a>.
              </li>
            </ul>
          </div>

          <div className="section">
            <h2>Melaporkan dan Meminta Bantuan</h2>
            <p>
              Ada yang mengkhawatirkan? Tekan tombol lapor di komentar/karya itu, atau hubungi
              pengelola di bawah. Laporan keselamatan anak ditindaklanjuti maksimal 4 jam
              pada jam layanan 06.30–21.30 WIB; konten berisiko disembunyikan lebih dulu.
            </p>
          </div>

          <div className="section">
            <h2>Data Anak</h2>
            <p>
              Hanya data yang perlu untuk akun dan belajar. Tidak meminta NIK, KTP, alamat
              rumah, nomor telepon, atau jenis kelamin anak.
            </p>
          </div>

          <div className="section">
            <h2>Mendampingi Anak di Rumah</h2>
            <ul>
              <li>Tanyakan sesekali apa yang sedang anak pelajari dan karya apa yang sedang dibuatnya.</li>
              <li>
                Ingatkan: jangan bagikan nomor telepon/WA, alamat rumah, password. Ada ajakan
                pindah aplikasi chat? Cerita ke Anda + tombol lapor.
              </li>
              <li>
                Sepakati waktu penggunaan gawai yang wajar, termasuk jeda istirahat dan tidak
                menggunakan gawai menjelang tidur.
              </li>
            </ul>
          </div>

        </>
      )}

      {section === 'panduan-guru-pendamping' && (
        <>
          <div className="section">
            <p>
              Moderator/mentor adalah admin dan mentor moderator yang ditunjuk pengelola untuk
              mengawasi Sineas Cilik SINEVERSE: ruang belajar film online nasional yang terbuka untuk
              pelajar SMP di seluruh Indonesia. Sineas Cilik terpisah dari Sineas Muda, dan
              komunitasnya berisi pelajar SMP dari berbagai daerah dalam satu ruang termoderasi.
            </p>
            <div className="notice-box">
              <p>
                Guru pendamping atau dukungan sekolah bukan syarat bagi pelajar SMP untuk
                bergabung, dan pendampingan siapa pun tidak menggantikan persetujuan orang
                tua/wali — akun pelajar tetap menunggu persetujuan orang tua/wali lewat link
                email unik sebelum bisa belajar, masuk komunitas, menampilkan karya di etalase,
                atau berkomentar.
              </p>
            </div>
          </div>

          <div className="section">
            <h2>Peran Moderator/Mentor</h2>
            <ul>
              <li>
                Mengawasi komunitas SMP nasional — pelajar dari berbagai daerah dalam satu ruang
                khusus SMP — dan menjaga ruang itu tetap aman, sopan, dan terpisah dari jalur
                SMA/SMK.
              </li>
              <li>
                Meninjau postingan dan komentar komunitas pelajar SMP yang masuk antrean
                moderasi sebelum tampil (pra-moderasi), dan hanya menampilkan yang sesuai
                aturan komunitas SMP.
              </li>
              <li>
                Memantau forum diskusi tiap pertemuan Sineas Cilik: tanggapan langsung tampil,
                mentor menerima notifikasi tanggapan baru dan menyembunyikan/menghapus
                tanggapan yang melanggar (moderasi setelah tampil).
              </li>
              <li>
                Menindaklanjuti laporan dari tombol lapor pada komentar/karya, termasuk
                menyembunyikan atau menghapus konten yang tidak pantas. Tindakan moderasi tercatat.
              </li>
              <li>
                Mengingatkan pelajar untuk tidak membagikan data pribadi (nomor telepon/WA, alamat
                rumah, lokasi persis, password) dan tidak mengajak atau menerima ajakan
                berpindah ke aplikasi chat lain.
              </li>
              <li>
                Menjadi penghubung pertama di platform bila ada kekhawatiran dari pelajar atau
                orang tua/wali, dan meneruskannya kepada admin/pengelola bila perlu.
              </li>
            </ul>
          </div>

          <div className="section">
            <h2>Batasan yang Berlaku</h2>
            <ul>
              <li>
                Tidak ada pesan pribadi atau DM 1-1 untuk pelajar SMP, termasuk antara
                moderator/mentor dan pelajar di platform ini. Semua komunikasi berlangsung terbuka
                di ruang komunitas yang termoderasi.
              </li>
              <li>
                Moderator/mentor tidak dapat menyetujui akun pelajar atas nama orang tua/wali, dan
                tidak dapat menggantikan persetujuan khusus orang tua/wali untuk penayangan publik
                karya.
              </li>
              <li>
                Jangan menjadikan guru pendamping, dukungan sekolah, atau asal sekolah tertentu
                sebagai syarat bagi pelajar untuk belajar atau berpartisipasi di Sineas Cilik.
              </li>
              <li>
                Karya pelajar secara bawaan tidak tampil publik. Penayangan publik hanya bila
                opt-in per karya, ada persetujuan khusus orang tua/wali untuk penayangan itu, ada
                pernyataan bahwa semua anak yang muncul dalam karya tersebut berizin, dan lolos
                kurasi admin. Periksa kelengkapan syaratnya sebelum karya ditampilkan.
              </li>
            </ul>
          </div>

          <div className="section">
            <h2>Menangani Laporan dan Konten Bermasalah</h2>
            <ul>
              <li>
                Bila menemukan atau menerima laporan konten yang tidak pantas, sembunyikan atau
                hapus konten tersebut melalui fitur moderasi yang tersedia; tindakan Anda tercatat.
              </li>
              <li>
                Bila konten atau perilaku pelajar menimbulkan kekhawatiran keselamatan, sampaikan
                kepada admin/pengelola. Admin juga dapat menarik persetujuan akun pelajar bila
                diperlukan.
              </li>
              <li>
                Orang tua/wali dapat menolak atau menarik persetujuan akun anaknya lewat link
                email yang sama; hormati keputusan tersebut dan jangan mengaktifkan kembali akun
                atas nama mereka.
              </li>
            </ul>
          </div>

          <div className="section">
            <h2>Data Pelajar</h2>
            <p>
              Data anak diminimalkan dan platform tidak meminta NIK, KTP, alamat rumah, nomor telepon, atau jenis kelamin anak.
              Jangan meminta pelajar upload data semacam itu ke postingan, komentar, atau
              karya. Pertanyaan terkait data pelajar dapat diteruskan kepada pengelola melalui
              halaman Tentang.
            </p>
          </div>

        </>
      )}

      <ContactBox />

      <PolicyNav section={section} />
    </div>
  )
}
