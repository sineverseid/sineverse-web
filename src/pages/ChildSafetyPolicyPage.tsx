// SINEVERSE — halaman kebijakan perlindungan anak jalur SMP: Perlindungan
// Anak, Aturan Komunitas SMP, Panduan Orang Tua/Wali, dan Panduan
// Moderator/Mentor. Satu komponen dengan prop section, mengikuti pola
// AboutPage. Jalur SMP adalah ruang belajar film online nasional yang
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
              SINEVERSE menyediakan jalur belajar film online khusus pelajar SMP yang terbuka
              untuk pelajar SMP di seluruh Indonesia. Jalur ini berada dalam satu platform yang
              sama, tetapi terpisah dari jalur SMA/SMK: pelajar SMP belajar dan berkenalan dengan
              teman-teman dari berbagai daerah di ruangnya sendiri, bukan bercampur dengan
              pelajar SMA/SMK.
            </p>
            <div className="notice-box">
              <p>
                Ringkasnya: akun pelajar SMP hanya aktif setelah orang tua/wali menyetujui,
                komunitasnya nasional dan termoderasi, tidak ada pesan pribadi (DM) 1-1, dan
                setiap postingan serta komentar ditinjau dulu sebelum tampil.
              </p>
            </div>
          </div>

          <div className="section">
            <h2>Persetujuan Orang Tua/Wali</h2>
            <p>
              Pelajar SMP mendaftar langsung, lalu akunnya menunggu persetujuan orang tua/wali.
              Persetujuan diberikan melalui tautan unik yang dikirim ke email orang tua/wali.
              Selama persetujuan belum diberikan, pelajar belum bisa belajar, masuk komunitas,
              menampilkan karya di etalase, atau berkomentar.
            </p>
            <p>
              Orang tua/wali dapat menolak persetujuan, atau menarik kembali persetujuan yang
              sudah diberikan, melalui tautan yang sama. Admin platform juga dapat menarik
              persetujuan bila diperlukan, misalnya bila ada laporan atau dugaan penyalahgunaan.
              Bila persetujuan ditolak atau ditarik, akun tidak dapat digunakan untuk kegiatan di
              atas.
            </p>
            <p>
              Guru pendamping atau dukungan sekolah bukan syarat untuk bergabung di jalur SMP,
              dan tidak menggantikan persetujuan orang tua/wali. Pengawasan di platform dilakukan
              oleh admin dan mentor moderator.
            </p>
          </div>

          <div className="section">
            <h2>Komunitas SMP Nasional Termoderasi</h2>
            <ul>
              <li>
                Komunitas pelajar SMP bersifat nasional: pelajar SMP dari berbagai daerah di
                Indonesia dapat belajar dan berkenalan dalam satu ruang khusus SMP, bersama admin
                dan mentor moderator, terpisah dari jalur SMA/SMK.
              </li>
              <li>Tidak ada pesan pribadi atau DM 1-1 untuk pelajar SMP.</li>
              <li>
                Postingan dan komentar pelajar SMP masuk antrean moderasi dan ditinjau admin atau
                mentor moderator sebelum tampil (pra-moderasi). Jadi, postingan dan komentar
                tidak langsung muncul begitu dikirim.
              </li>
              <li>
                Setiap komentar dan karya dilengkapi tombol lapor, dan tindakan moderasi atas
                laporan tersebut tercatat.
              </li>
            </ul>
          </div>

          <div className="section">
            <h2>Karya Pelajar SMP</h2>
            <p>
              Secara bawaan (default), karya pelajar SMP tidak tampil untuk publik. Karya hanya
              dapat ditampilkan ke publik bila semua syarat berikut terpenuhi:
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
            <p>
              Bila salah satu syarat tidak terpenuhi, karya tetap tidak tampil untuk publik.
            </p>
          </div>

          <div className="section">
            <h2>Melaporkan Konten</h2>
            <p>
              Setiap komentar dan karya dilengkapi tombol lapor. Bila ada komentar atau karya yang
              tidak pantas, mengganggu, atau membahayakan, gunakan tombol lapor tersebut. Admin
              atau mentor moderator dapat menyembunyikan atau menghapus konten yang dilaporkan,
              dan tindakan moderasi tersebut tercatat.
            </p>
          </div>

          <div className="section">
            <h2>Data Anak Diminimalkan</h2>
            <p>
              Kami hanya meminta data yang diperlukan untuk menjalankan akun dan pembelajaran
              jalur SMP. Kami tidak meminta NIK, KTP, atau alamat rumah anak. Orang tua/wali yang
              ingin bertanya atau menyampaikan permintaan terkait data anak dapat menghubungi
              pengelola melalui halaman Tentang.
            </p>
          </div>

          <div className="section">
            <h2>Baca Juga</h2>
            <p>
              Aturan yang berlaku bagi pelajar SMP ada di{' '}
              <Link to="/aturan-komunitas-smp">Aturan Komunitas SMP</Link>. Orang tua/wali dapat
              membaca <Link to="/panduan-orang-tua">Panduan Orang Tua/Wali</Link>, dan pengawas
              komunitas dapat membaca{' '}
              <Link to="/panduan-guru-pendamping">Panduan Moderator/Mentor</Link>.
            </p>
          </div>
        </>
      )}

      {section === 'aturan-komunitas-smp' && (
        <>
          <div className="section">
            <p>
              Halaman ini untuk pelajar SMP yang belajar di SINEVERSE. Jalur SMP terpisah dari
              jalur SMA/SMK, dan komunitasmu berisi teman-teman pelajar SMP dari berbagai daerah
              di Indonesia, bersama admin dan mentor moderator yang mengawasi ruang ini.
            </p>
            <div className="notice-box">
              <p>
                Akunmu aktif setelah orang tua/walimu menyetujui lewat tautan email. Postingan
                dan komentarmu ditinjau admin atau mentor moderator dulu sebelum tampil, jadi
                tidak langsung muncul.
              </p>
            </div>
          </div>

          <div className="section">
            <h2>Yang Perlu Kamu Tahu</h2>
            <ul>
              <li>Tidak ada pesan pribadi atau DM 1-1 di jalur SMP. Semua obrolan berlangsung terbuka di ruang komunitas yang termoderasi.</li>
              <li>
                Kamu berkenalan dengan teman dari berbagai daerah di ruang komunitas SMP — jaga
                data pribadimu dan jangan membagikannya ke siapa pun di platform ini.
              </li>
              <li>
                Karyamu secara bawaan tidak tampil untuk publik. Karya hanya bisa tampil publik
                bila dipilih khusus untuk karya itu, orang tua/walimu menyetujui penayangannya
                secara khusus, ada pernyataan bahwa semua anak yang muncul di karya itu sudah
                berizin, dan lolos kurasi admin.
              </li>
            </ul>
          </div>

          <div className="section">
            <h2>Aturan Berkomunikasi</h2>
            <ul>
              <li>Berkomentarlah dengan sopan. Kritik karya boleh, mengejek orangnya tidak boleh.</li>
              <li>
                Dilarang mengunggah atau menulis konten yang mengandung pornografi, kekerasan
                yang tidak pantas, ujaran kebencian, perundungan (bullying), atau kata-kata kasar
                yang menyerang orang lain.
              </li>
              <li>
                Jangan membagikan data pribadi di postingan atau komentar: nomor telepon/WA,
                alamat rumah, lokasi persismu, kata sandi, atau data pribadi temanmu.
              </li>
              <li>
                Jangan mengajak teman berpindah ke aplikasi chat lain, dan jangan menerima ajakan
                seperti itu dari siapa pun di platform ini. Ceritakan kepada orang tua/walimu dan
                laporkan lewat tombol lapor bila ada yang mengajak.
              </li>
              <li>Unggah hanya karya buatanmu sendiri atau karya timmu yang memang boleh kamu unggah.</li>
              <li>
                Bila karyamu menampilkan teman-temanmu, pastikan mereka — dan orang tua/wali
                mereka — mengizinkan karya itu ditampilkan.
              </li>
            </ul>
          </div>

          <div className="section">
            <h2>Bila Ada yang Mengganggu</h2>
            <p>
              Bila kamu melihat komentar atau karya yang tidak pantas atau membuatmu tidak nyaman,
              tekan tombol lapor pada komentar atau karya tersebut. Admin atau mentor moderator
              dapat menyembunyikan atau menghapus konten itu, dan tindakannya tercatat. Kamu juga
              selalu boleh bercerita kepada orang tua/walimu.
            </p>
            <p className="muted">
              Melanggar aturan ini dapat membuat postingan atau komentarmu tidak ditampilkan,
              disembunyikan, atau dihapus oleh admin/mentor moderator.
            </p>
          </div>

          <div className="section">
            <h2>Baca Juga</h2>
            <p>
              Cara kami menjaga keamanan jalur SMP dijelaskan di{' '}
              <Link to="/kebijakan-perlindungan-anak">Perlindungan Anak</Link>. Orang tua/walimu
              dapat membaca <Link to="/panduan-orang-tua">Panduan Orang Tua/Wali</Link>, dan
              pengawas komunitas dapat membaca{' '}
              <Link to="/panduan-guru-pendamping">Panduan Moderator/Mentor</Link>.
            </p>
          </div>
        </>
      )}

      {section === 'panduan-orang-tua' && (
        <>
          <div className="section">
            <p>
              SINEVERSE menyediakan jalur belajar film online khusus pelajar SMP yang terbuka
              untuk pelajar SMP di seluruh Indonesia, terpisah dari jalur SMA/SMK dalam satu
              platform yang sama. Anak Anda mendaftar langsung; halaman ini menjelaskan peran
              Anda sebagai orang tua/wali dan apa yang terjadi setelah anak Anda mendaftar.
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
              Guru pendamping atau dukungan sekolah bukan syarat bagi anak Anda untuk bergabung,
              dan tidak menggantikan persetujuan Anda. Keputusan tetap di tangan Anda, sedangkan
              pengawasan di platform dilakukan oleh admin dan mentor moderator.
            </p>
          </div>

          <div className="section">
            <h2>Dengan Siapa Anak Berinteraksi</h2>
            <ul>
              <li>
                Komunitas jalur SMP bersifat nasional: anak Anda belajar dan berkenalan dengan
                pelajar SMP dari berbagai daerah di Indonesia dalam satu ruang khusus SMP,
                bersama admin dan mentor moderator, terpisah dari jalur SMA/SMK.
              </li>
              <li>Tidak ada pesan pribadi atau DM 1-1 untuk pelajar SMP; semua obrolan berlangsung terbuka di ruang komunitas.</li>
              <li>
                Postingan dan komentar anak masuk antrean moderasi dan ditinjau admin atau mentor
                moderator sebelum tampil (pra-moderasi).
              </li>
            </ul>
          </div>

          <div className="section">
            <h2>Karya Anak dan Penayangan Publik</h2>
            <p>
              Secara bawaan (default), karya anak Anda tidak tampil untuk publik. Penayangan
              publik hanya terjadi bila dipilih khusus untuk karya tersebut (opt-in per karya),
              Anda memberikan persetujuan khusus untuk penayangan karya itu, disertai pernyataan
              bahwa semua anak yang muncul dalam karya tersebut sudah berizin, dan lolos kurasi
              admin. Persetujuan akun di awal tidak otomatis berarti menyetujui penayangan publik
              karya.
            </p>
          </div>

          <div className="section">
            <h2>Melaporkan dan Meminta Bantuan</h2>
            <p>
              Setiap komentar dan karya dilengkapi tombol lapor. Admin atau mentor moderator dapat
              menyembunyikan atau menghapus konten yang dilaporkan, dan tindakan moderasi tersebut
              tercatat. Bila Anda menemukan sesuatu yang mengkhawatirkan, laporkan lewat tombol
              tersebut atau hubungi pengelola platform melalui halaman Tentang.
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
                sandi di postingan dan komentar, dan untuk bercerita kepada Anda serta melaporkan
                lewat tombol lapor bila ada yang mengajak berpindah ke aplikasi chat lain.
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
              Penjelasan lengkap ada di{' '}
              <Link to="/kebijakan-perlindungan-anak">Perlindungan Anak</Link>, aturan bagi pelajar
              ada di <Link to="/aturan-komunitas-smp">Aturan Komunitas SMP</Link>, dan peran
              pengawas komunitas ada di{' '}
              <Link to="/panduan-guru-pendamping">Panduan Moderator/Mentor</Link>.
            </p>
          </div>
        </>
      )}

      {section === 'panduan-guru-pendamping' && (
        <>
          <div className="section">
            <p>
              Moderator/mentor adalah admin dan mentor moderator yang ditunjuk pengelola untuk
              mengawasi jalur SMP SINEVERSE: ruang belajar film online nasional yang terbuka untuk
              pelajar SMP di seluruh Indonesia. Jalur SMP terpisah dari jalur SMA/SMK, dan
              komunitasnya berisi pelajar SMP dari berbagai daerah dalam satu ruang termoderasi.
            </p>
            <div className="notice-box">
              <p>
                Guru pendamping atau dukungan sekolah bukan syarat bagi pelajar SMP untuk
                bergabung, dan pendampingan siapa pun tidak menggantikan persetujuan orang
                tua/wali — akun pelajar tetap menunggu persetujuan orang tua/wali lewat tautan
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
                Meninjau postingan dan komentar pelajar yang masuk antrean moderasi sebelum tampil
                (pra-moderasi), dan hanya menampilkan yang sesuai aturan komunitas SMP.
              </li>
              <li>
                Menindaklanjuti laporan dari tombol lapor pada komentar/karya, termasuk
                menyembunyikan atau menghapus konten yang tidak pantas. Tindakan moderasi tercatat.
              </li>
              <li>
                Mengingatkan pelajar untuk tidak membagikan data pribadi (nomor telepon/WA, alamat
                rumah, lokasi persis, kata sandi) dan tidak mengajak atau menerima ajakan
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
                sebagai syarat bagi pelajar untuk belajar atau berpartisipasi di jalur SMP.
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
                Orang tua/wali dapat menolak atau menarik persetujuan akun anaknya lewat tautan
                email yang sama; hormati keputusan tersebut dan jangan mengaktifkan kembali akun
                atas nama mereka.
              </li>
            </ul>
          </div>

          <div className="section">
            <h2>Data Pelajar</h2>
            <p>
              Data anak diminimalkan dan platform tidak meminta NIK, KTP, atau alamat rumah anak.
              Jangan meminta pelajar mengunggah data semacam itu ke postingan, komentar, atau
              karya. Pertanyaan terkait data pelajar dapat diteruskan kepada pengelola melalui
              halaman Tentang.
            </p>
          </div>

          <div className="section">
            <h2>Baca Juga</h2>
            <p>
              Penjelasan lengkap ada di{' '}
              <Link to="/kebijakan-perlindungan-anak">Perlindungan Anak</Link>, aturan bagi pelajar
              ada di <Link to="/aturan-komunitas-smp">Aturan Komunitas SMP</Link>, dan penjelasan
              untuk orang tua ada di <Link to="/panduan-orang-tua">Panduan Orang Tua/Wali</Link>.
            </p>
          </div>
        </>
      )}

      <ContactBox />

      <PolicyNav section={section} />
    </div>
  )
}
