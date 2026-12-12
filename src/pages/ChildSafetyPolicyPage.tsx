// SINEVERSE — halaman kebijakan perlindungan anak jalur SMP: Perlindungan
// Anak, Aturan Komunitas SMP, Panduan Orang Tua/Wali, dan Panduan Guru
// Pendamping. Satu komponen dengan prop section, mengikuti pola AboutPage.
// Isi hanya menyatakan desain Fase 2 yang memang diterapkan — tanpa janji
// di luar itu.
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
  { id: 'panduan-guru-pendamping', label: 'Panduan Guru Pendamping', to: '/panduan-guru-pendamping' },
]

const TITLES: Record<ChildSafetySection, string> = {
  'perlindungan-anak': 'Perlindungan Anak',
  'aturan-komunitas-smp': 'Aturan Komunitas SMP',
  'panduan-orang-tua': 'Panduan Orang Tua/Wali',
  'panduan-guru-pendamping': 'Panduan Guru Pendamping',
}

function PolicyNav({ section }: { section: ChildSafetySection }) {
  return (
    <nav aria-label="Halaman perlindungan anak jalur SMP">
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
        Ada pertanyaan, laporan, atau permintaan terkait akun dan data anak? Sampaikan kepada
        pengelola platform melalui halaman Tentang.
      </p>
      <p>
        <Link to="/tentang" className="btn btn-primary">
          Ke Halaman Tentang
        </Link>
      </p>
    </div>
  )
}

export default function ChildSafetyPolicyPage({ section }: { section: ChildSafetySection }) {
  return (
    <div className="page">
      <p className="muted">SINEVERSE — Jalur SMP</p>
      <h1>{TITLES[section]}</h1>

      <PolicyNav section={section} />

      {section === 'perlindungan-anak' && (
        <>
          <div className="section">
            <p>
              SINEVERSE menyediakan jalur belajar film khusus siswa SMP. Jalur ini berada dalam
              satu platform yang sama, tetapi terpisah dari jalur SMA/SMK: siswa SMP belajar dan
              berinteraksi di ruangnya sendiri, bukan bercampur dengan siswa SMA/SMK.
            </p>
            <div className="notice-box">
              <p>
                Ringkasnya: akun siswa SMP hanya aktif setelah orang tua/wali menyetujui, komunitasnya
                tertutup untuk satu sekolah, tidak ada pesan pribadi, dan setiap postingan serta
                komentar ditinjau dulu sebelum tampil.
              </p>
            </div>
          </div>

          <div className="section">
            <h2>Persetujuan Orang Tua/Wali</h2>
            <p>
              Setelah siswa SMP mendaftar, akunnya menunggu persetujuan orang tua/wali. Persetujuan
              diberikan melalui tautan unik yang dikirim ke email orang tua/wali. Selama persetujuan
              belum diberikan, siswa belum bisa belajar, masuk komunitas, menampilkan karya di
              etalase, atau berkomentar.
            </p>
            <p>
              Orang tua/wali dapat menolak persetujuan, atau menarik kembali persetujuan yang sudah
              diberikan, melalui tautan yang sama. Admin platform juga dapat menarik persetujuan
              bila diperlukan, misalnya bila ada laporan atau dugaan penyalahgunaan. Bila persetujuan
              ditolak atau ditarik, akun tidak dapat digunakan untuk kegiatan di atas.
            </p>
            <p>
              Guru pendamping mendampingi siswa di sekolahnya, tetapi pendampingan guru tidak
              menggantikan persetujuan orang tua/wali. Keduanya tetap diperlukan sesuai perannya
              masing-masing.
            </p>
          </div>

          <div className="section">
            <h2>Komunitas Tertutup Satu Sekolah</h2>
            <ul>
              <li>
                Komunitas siswa SMP bersifat tertutup: hanya siswa dari sekolah yang sama, guru
                pendamping sekolah tersebut, dan admin yang dapat masuk.
              </li>
              <li>Tidak ada pesan pribadi atau DM untuk siswa SMP.</li>
              <li>Tidak ada kontak antar-sekolah untuk siswa SMP.</li>
              <li>
                Postingan dan komentar siswa SMP masuk antrean moderasi dan ditinjau guru
                pendamping atau admin sebelum tampil. Jadi, postingan dan komentar tidak langsung
                muncul begitu dikirim.
              </li>
            </ul>
          </div>

          <div className="section">
            <h2>Karya Siswa SMP</h2>
            <p>
              Secara bawaan (default), karya siswa SMP tidak tampil untuk publik. Karya hanya dapat
              ditampilkan ke publik bila semua syarat berikut terpenuhi:
            </p>
            <ul>
              <li>dipilih secara khusus untuk karya tersebut (opt-in per karya), bukan berlaku untuk semua karya sekaligus;</li>
              <li>orang tua/wali memberikan persetujuan khusus untuk penayangan karya tersebut; dan</li>
              <li>
                disertai pernyataan bahwa semua anak yang muncul dalam karya itu sudah mendapat
                izin untuk ditampilkan.
              </li>
            </ul>
            <p>
              Bila salah satu syarat tidak terpenuhi, karya tetap tidak tampil untuk publik.
            </p>
          </div>

          <div className="section">
            <h2>Melaporkan Konten</h2>
            <p>
              Setiap komentar dan karya dilengkapi tombol lapor. Bila ada komentar atau karya yang
              tidak pantas, mengganggu, atau membahayakan, gunakan tombol lapor tersebut. Admin
              atau guru pendamping dapat menyembunyikan atau menghapus konten yang dilaporkan, dan
              tindakan moderasi tersebut tercatat.
            </p>
          </div>

          <div className="section">
            <h2>Data Anak Diminimalkan</h2>
            <p>
              Kami hanya meminta data yang diperlukan untuk menjalankan akun dan pembelajaran jalur
              SMP. Kami tidak meminta NIK, KTP, atau alamat rumah anak. Orang tua/wali yang ingin
              bertanya atau menyampaikan permintaan terkait data anak dapat menghubungi pengelola
              melalui halaman Tentang.
            </p>
          </div>

          <div className="section">
            <h2>Baca Juga</h2>
            <p>
              Aturan yang berlaku bagi siswa SMP ada di{' '}
              <Link to="/aturan-komunitas-smp">Aturan Komunitas SMP</Link>. Orang tua/wali dapat
              membaca <Link to="/panduan-orang-tua">Panduan Orang Tua/Wali</Link>, dan guru dapat
              membaca <Link to="/panduan-guru-pendamping">Panduan Guru Pendamping</Link>.
            </p>
          </div>
        </>
      )}

      {section === 'aturan-komunitas-smp' && (
        <>
          <div className="section">
            <p>
              Halaman ini untuk siswa SMP yang belajar di SINEVERSE. Jalur SMP terpisah dari jalur
              SMA/SMK, dan komunitasmu hanya berisi teman-teman dari sekolahmu sendiri, guru
              pendamping sekolahmu, dan admin.
            </p>
            <div className="notice-box">
              <p>
                Akunmu aktif setelah orang tua/walimu menyetujui lewat tautan email. Postingan dan
                komentarmu ditinjau guru pendamping atau admin dulu sebelum tampil, jadi tidak
                langsung muncul.
              </p>
            </div>
          </div>

          <div className="section">
            <h2>Yang Perlu Kamu Tahu</h2>
            <ul>
              <li>Tidak ada pesan pribadi atau DM di jalur SMP.</li>
              <li>Kamu tidak bisa menghubungi atau dihubungi siswa dari sekolah lain di platform ini.</li>
              <li>
                Karyamu secara bawaan tidak tampil untuk publik. Karya hanya bisa tampil publik
                bila dipilih khusus untuk karya itu, orang tua/walimu menyetujui penayangannya
                secara khusus, dan ada pernyataan bahwa semua anak yang muncul di karya itu sudah
                berizin.
              </li>
            </ul>
          </div>

          <div className="section">
            <h2>Aturan Berkomunikasi</h2>
            <ul>
              <li>Berkomentarlah dengan sopan. Kritik karya boleh, mengejek orangnya tidak boleh.</li>
              <li>
                Dilarang mengunggah atau menulis konten yang mengandung pornografi, kekerasan yang
                tidak pantas, ujaran kebencian, perundungan (bullying), atau kata-kata kasar yang
                menyerang orang lain.
              </li>
              <li>
                Jangan membagikan data pribadi di postingan atau komentar: nomor telepon/WA, alamat
                rumah, nama sekolah lain di luar konteks tugas, kata sandi, atau data pribadi
                temanmu.
              </li>
              <li>
                Jangan mengajak teman berpindah ke aplikasi chat lain, dan jangan menerima ajakan
                seperti itu dari siapa pun di platform ini. Ceritakan kepada guru pendamping atau
                orang tua/walimu bila ada yang mengajak.
              </li>
              <li>Unggah hanya karya buatanmu sendiri atau karya timmu yang memang boleh kamu unggah.</li>
              <li>
                Bila karyamu menampilkan teman-temanmu, pastikan mereka — dan orang tua/wali mereka —
                mengizinkan karya itu ditampilkan.
              </li>
            </ul>
          </div>

          <div className="section">
            <h2>Bila Ada yang Mengganggu</h2>
            <p>
              Bila kamu melihat komentar atau karya yang tidak pantas atau membuatmu tidak nyaman,
              tekan tombol lapor pada komentar atau karya tersebut. Admin atau guru pendamping
              dapat menyembunyikan atau menghapus konten itu, dan tindakannya tercatat. Kamu juga
              selalu boleh bercerita kepada guru pendamping atau orang tua/walimu.
            </p>
            <p className="muted">
              Melanggar aturan ini dapat membuat postingan atau komentarmu tidak ditampilkan,
              disembunyikan, atau dihapus oleh guru pendamping/admin.
            </p>
          </div>

          <div className="section">
            <h2>Baca Juga</h2>
            <p>
              Cara kami menjaga keamanan jalur SMP dijelaskan di{' '}
              <Link to="/kebijakan-perlindungan-anak">Perlindungan Anak</Link>. Orang tua/walimu dapat membaca{' '}
              <Link to="/panduan-orang-tua">Panduan Orang Tua/Wali</Link>, dan gurumu dapat membaca{' '}
              <Link to="/panduan-guru-pendamping">Panduan Guru Pendamping</Link>.
            </p>
          </div>
        </>
      )}

      {section === 'panduan-orang-tua' && (
        <>
          <div className="section">
            <p>
              SINEVERSE menyediakan jalur belajar film khusus siswa SMP, terpisah dari jalur
              SMA/SMK dalam satu platform yang sama. Halaman ini menjelaskan peran Anda sebagai
              orang tua/wali dan apa yang terjadi setelah anak Anda mendaftar.
            </p>
            <div className="notice-box">
              <p>
                Akun anak Anda tidak aktif sebelum Anda menyetujui. Persetujuan diberikan lewat
                tautan unik yang dikirim ke email Anda, dan Anda dapat menolak atau menariknya
                kembali lewat tautan yang sama.
              </p>
            </div>
          </div>

          <div className="section">
            <h2>Persetujuan Melalui Tautan Email</h2>
            <ul>
              <li>
                Setelah anak mendaftar, tautan persetujuan unik dikirim ke email orang tua/wali
                yang didaftarkan. Periksa isi tautan itu sebelum memutuskan.
              </li>
              <li>
                Selama Anda belum menyetujui, anak belum bisa belajar, masuk komunitas,
                menampilkan karya di etalase, atau berkomentar.
              </li>
              <li>
                Anda dapat menolak persetujuan, atau menarik kembali persetujuan yang sudah
                diberikan, melalui tautan yang sama. Bila persetujuan ditolak atau ditarik, akun
                tidak dapat digunakan untuk kegiatan di atas.
              </li>
              <li>
                Admin platform juga dapat menarik persetujuan bila diperlukan, misalnya bila ada
                laporan atau dugaan penyalahgunaan.
              </li>
              <li>
                Jangan meneruskan tautan persetujuan Anda kepada orang lain, karena tautan itu
                mewakili keputusan Anda sebagai orang tua/wali.
              </li>
            </ul>
            <p>
              Guru pendamping di sekolah anak Anda mendampingi kegiatan belajar, tetapi
              pendampingan guru tidak menggantikan persetujuan Anda. Keputusan tetap di tangan
              Anda.
            </p>
          </div>

          <div className="section">
            <h2>Dengan Siapa Anak Berinteraksi</h2>
            <ul>
              <li>
                Komunitas jalur SMP tertutup: hanya siswa dari sekolah yang sama dengan anak Anda,
                guru pendamping sekolah tersebut, dan admin.
              </li>
              <li>Tidak ada pesan pribadi atau DM untuk siswa SMP.</li>
              <li>Tidak ada kontak antar-sekolah untuk siswa SMP.</li>
              <li>
                Postingan dan komentar anak masuk antrean moderasi dan ditinjau guru pendamping
                atau admin sebelum tampil.
              </li>
            </ul>
          </div>

          <div className="section">
            <h2>Karya Anak dan Penayangan Publik</h2>
            <p>
              Secara bawaan (default), karya anak Anda tidak tampil untuk publik. Penayangan publik
              hanya terjadi bila dipilih khusus untuk karya tersebut (opt-in per karya), Anda
              memberikan persetujuan khusus untuk penayangan karya itu, dan disertai pernyataan
              bahwa semua anak yang muncul dalam karya tersebut sudah berizin. Persetujuan akun di
              awal tidak otomatis berarti menyetujui penayangan publik karya.
            </p>
          </div>

          <div className="section">
            <h2>Melaporkan dan Meminta Bantuan</h2>
            <p>
              Setiap komentar dan karya dilengkapi tombol lapor. Admin atau guru pendamping dapat
              menyembunyikan atau menghapus konten yang dilaporkan, dan tindakan moderasi tersebut
              tercatat. Bila Anda menemukan sesuatu yang mengkhawatirkan, laporkan lewat tombol
              tersebut, sampaikan kepada guru pendamping di sekolah, atau hubungi pengelola
              platform melalui halaman Tentang.
            </p>
          </div>

          <div className="section">
            <h2>Data Anak</h2>
            <p>
              Data anak diminimalkan: hanya data yang diperlukan untuk akun dan pembelajaran yang
              diminta. Kami tidak meminta NIK, KTP, atau alamat rumah anak. Pertanyaan atau
              permintaan terkait data anak dapat disampaikan kepada pengelola melalui halaman
              Tentang.
            </p>
          </div>

          <div className="section">
            <h2>Mendampingi Anak di Rumah</h2>
            <ul>
              <li>Tanyakan sesekali apa yang sedang anak pelajari dan karya apa yang sedang dibuatnya.</li>
              <li>
                Ingatkan anak untuk tidak membagikan nomor telepon/WA, alamat rumah, atau kata
                sandi di postingan dan komentar, dan untuk bercerita kepada Anda atau guru
                pendamping bila ada yang mengajak berpindah ke aplikasi chat lain.
              </li>
              <li>
                Sepakati waktu penggunaan gawai yang wajar, termasuk jeda istirahat dan tidak
                menggunakan gawai menjelang tidur.
              </li>
            </ul>
          </div>

          <div className="section">
            <h2>Baca Juga</h2>
            <p>
              Penjelasan lengkap ada di <Link to="/kebijakan-perlindungan-anak">Perlindungan Anak</Link>,
              aturan bagi siswa ada di{' '}
              <Link to="/aturan-komunitas-smp">Aturan Komunitas SMP</Link>, dan peran guru ada di{' '}
              <Link to="/panduan-guru-pendamping">Panduan Guru Pendamping</Link>.
            </p>
          </div>
        </>
      )}

      {section === 'panduan-guru-pendamping' && (
        <>
          <div className="section">
            <p>
              Guru pendamping adalah guru dari sekolah siswa SMP yang mendampingi kegiatan belajar
              film siswanya di jalur SMP SINEVERSE. Jalur SMP terpisah dari jalur SMA/SMK, dan
              komunitasnya tertutup untuk satu sekolah.
            </p>
            <div className="notice-box">
              <p>
                Akun guru pendamping diverifikasi oleh admin sebelum aktif mendampingi. Pendampingan
                guru tidak menggantikan persetujuan orang tua/wali — akun siswa tetap menunggu
                persetujuan orang tua/wali lewat tautan email unik sebelum bisa belajar, masuk
                komunitas, menampilkan karya di etalase, atau berkomentar.
              </p>
            </div>
          </div>

          <div className="section">
            <h2>Peran Guru Pendamping</h2>
            <ul>
              <li>Mendampingi siswa dari sekolahnya sendiri di komunitas tertutup sekolah tersebut, bersama admin.</li>
              <li>
                Meninjau postingan dan komentar siswa yang masuk antrean moderasi sebelum tampil,
                dan hanya menampilkan yang sesuai aturan komunitas SMP.
              </li>
              <li>
                Menindaklanjuti laporan dari tombol lapor pada komentar/karya, termasuk
                menyembunyikan atau menghapus konten yang tidak pantas. Tindakan moderasi tercatat.
              </li>
              <li>
                Mengingatkan siswa untuk tidak membagikan data pribadi (nomor telepon/WA, alamat
                rumah, kata sandi) dan tidak mengajak atau menerima ajakan berpindah ke aplikasi
                chat lain.
              </li>
              <li>
                Menjadi penghubung pertama di sekolah bila ada kekhawatiran dari siswa atau orang
                tua/wali, dan meneruskannya kepada admin bila perlu.
              </li>
            </ul>
          </div>

          <div className="section">
            <h2>Batasan yang Berlaku</h2>
            <ul>
              <li>Tidak ada pesan pribadi atau DM untuk siswa SMP, termasuk antara guru pendamping dan siswa di platform ini.</li>
              <li>Tidak ada kontak antar-sekolah untuk siswa SMP; guru pendamping hanya mendampingi sekolahnya sendiri.</li>
              <li>
                Guru pendamping tidak dapat menyetujui akun siswa atas nama orang tua/wali, dan
                tidak dapat menggantikan persetujuan khusus orang tua/wali untuk penayangan publik
                karya.
              </li>
              <li>
                Karya siswa secara bawaan tidak tampil publik. Penayangan publik hanya bila opt-in
                per karya, ada persetujuan khusus orang tua/wali untuk penayangan itu, dan ada
                pernyataan bahwa semua anak yang muncul dalam karya tersebut berizin. Periksa
                kelengkapan ketiganya sebelum karya ditampilkan.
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
                Bila konten atau perilaku siswa menimbulkan kekhawatiran keselamatan, sampaikan
                kepada admin dan ikuti prosedur sekolah yang berlaku. Admin juga dapat menarik
                persetujuan akun siswa bila diperlukan.
              </li>
              <li>
                Orang tua/wali dapat menolak atau menarik persetujuan akun anaknya lewat tautan
                email yang sama; hormati keputusan tersebut dan jangan mengaktifkan kembali akun
                atas nama mereka.
              </li>
            </ul>
          </div>

          <div className="section">
            <h2>Data Siswa</h2>
            <p>
              Data anak diminimalkan dan platform tidak meminta NIK, KTP, atau alamat rumah anak.
              Jangan meminta siswa mengunggah data semacam itu ke postingan, komentar, atau karya.
              Pertanyaan terkait data siswa dapat diteruskan kepada pengelola melalui halaman
              Tentang.
            </p>
          </div>

          <div className="section">
            <h2>Baca Juga</h2>
            <p>
              Penjelasan lengkap ada di <Link to="/kebijakan-perlindungan-anak">Perlindungan Anak</Link>,
              aturan bagi siswa ada di{' '}
              <Link to="/aturan-komunitas-smp">Aturan Komunitas SMP</Link>, dan penjelasan untuk
              orang tua ada di <Link to="/panduan-orang-tua">Panduan Orang Tua/Wali</Link>.
            </p>
          </div>
        </>
      )}

      <ContactBox />

      <PolicyNav section={section} />
    </div>
  )
}
