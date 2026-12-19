// SINEVERSE — halaman informasi: Tentang, Kebijakan Privasi, Syarat dan
// Ketentuan. Satu komponen dengan prop section; dipakai footer dan tombol
// "Selengkapnya" di Beranda. Isi ditulis dari Master Prompt dan fakta
// platform — tanpa klaim palsu.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getFounderContent } from '../lib/founder'
import { useRegistrationOpen } from '../lib/registrationGate'

export type AboutSection = 'tentang' | 'privasi' | 'syarat' | 'legalitas' | 'perlindungan-anak'

const TABS: { id: AboutSection; label: string; to: string }[] = [
  { id: 'tentang', label: 'Tentang SINEVERSE', to: '/tentang' },
  { id: 'privasi', label: 'Kebijakan Privasi', to: '/privasi' },
  { id: 'syarat', label: 'Syarat dan Ketentuan', to: '/syarat' },
  { id: 'legalitas', label: 'Legalitas', to: '/legalitas' },
  { id: 'perlindungan-anak', label: 'Perlindungan Anak', to: '/kebijakan-perlindungan-anak' },
]

export default function AboutPage({ section }: { section: AboutSection }) {
  // Label CTA mengikuti sakelar pendaftaran (fail-closed = daftar tunggu).
  const registrationOpen = useRegistrationOpen()
  // Versi terbit Founder (migrasi 128): bila Founder sudah menerbitkan
  // Syarat/Privasi, teks itu yang berlaku; belum ada = teks bawaan di
  // bawah. Draf Founder tidak pernah tampil di sini.
  const [published, setPublished] = useState<{ text: string; published_at?: string } | null>(null)
  useEffect(() => {
    let alive = true
    const key = section === 'privasi' ? 'privasi_terbit' : section === 'syarat' ? 'syarat_terbit' : null
    if (key) {
      getFounderContent(key)
        .then((v: any) => {
          if (alive && v && typeof v.text === 'string' && v.text.trim()) setPublished(v)
        })
        .catch(() => undefined)
    }
    return () => { alive = false }
  }, [section])
  return (
    <div className="page">
      <p className="hero-eyebrow" style={{ color: 'var(--film-green)' }}>
        SINEVERSE
      </p>
      <h1>
        {section === 'tentang'
          ? 'Tentang SINEVERSE'
          : section === 'privasi'
            ? 'Kebijakan Privasi'
            : section === 'legalitas'
              ? 'Legalitas SINEVERSE'
              : section === 'perlindungan-anak'
                ? 'Kebijakan Perlindungan Anak'
                : 'Syarat dan Ketentuan'}
      </h1>

      <div className="about-tabs" role="navigation" aria-label="Halaman informasi">
        {TABS.map((t) => (
          <Link
            key={t.id}
            to={t.to}
            className={`about-tab${section === t.id ? ' active' : ''}`}
            aria-current={section === t.id ? 'page' : undefined}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {section === 'tentang' && (
        <div className="about-body">
          <p>
            Platform belajar film dan komunitas untuk pelajar se-Indonesia. Setiap anak muda
            punya cerita yang layak diceritakan.
          </p>
          <h2>Latar Belakang</h2>
          <p>
            Banyak pelajar suka film, tapi belum punya ruang terarah untuk belajar dari dasar,
            berlatih dengan bimbingan mentor, dan berkarya lewat film solo karyanya sendiri. SINEVERSE mengisi ruang itu.
          </p>
          <h2>Visi</h2>
          <p>Generasi muda Indonesia yang melek film dan percaya diri bercerita lewat karya.</p>
          <h2>Misi</h2>
          <ul>
            <li>Belajar film gratis dan terstruktur, dasar sampai lanjutan.</li>
            <li>Komunitas pembuat film muda lintas sekolah dan daerah.</li>
            <li>Ruang berkarya nyata: film solo dengan umpan balik komunitas termoderasi.</li>
          </ul>
          <h2>Tujuan</h2>
          <p>Belajar terarah, praktik lewat tugas dan proyek nyata, apresiasi karya anggota.</p>
          <h2>Siapa yang Dapat Bergabung</h2>
          <ul>
            <li>Pelajar se-Indonesia, pemula atau yang sudah berkarya.</li>
            <li>Pendaftaran dibuka saat launching 1 Januari 2027 — sekarang ikut daftar tunggu dulu.</li>
            <li>Sineas Muda (SMA/SMK): proyek akhir film individu.</li>
            <li>Sineas Cilik (SMP): film solo di rumah, akun aktif setelah persetujuan orang tua/wali.</li>
            <li>Mentor/praktisi: bergabung setelah diverifikasi admin.</li>
          </ul>
          <h2>Manfaat</h2>
          <ul>
            <li>Materi + bimbingan mentor.</li>
            <li>Proyek akhir film solo + umpan balik komunitas termoderasi.</li>
            <li>Portofolio + sertifikat.</li>
            <li>Jaringan pembuat film muda se-Indonesia.</li>
          </ul>
          <h2>Kontak</h2>
          <p>
            Email pengelola:{' '}
            <a href="mailto:admin@sineverse.online">admin@sineverse.online</a>
          </p>
          <p>
            <Link to="/register" className="btn btn-primary">
              {registrationOpen ? 'Daftar Gratis' : 'Ikut Daftar Tunggu'}
            </Link>
          </p>
        </div>
      )}


      {section === 'legalitas' && (
        <div className="about-body">
          <p>
            SINEVERSE adalah platform belajar film untuk pelajar Indonesia yang
            dikelola secara resmi. Berikut ringkasan legalitasnya.
          </p>
          <h2>Nomor Induk Berusaha (NIB)</h2>
          <ul>
            <li>Nomor: <strong>1812260080343</strong></li>
            <li>Skala usaha: Usaha Mikro</li>
            <li>Terbit: 18 Desember 2026 melalui OSS</li>
            <li>Bidang usaha: KBLI 85520 Pendidikan Kebudayaan, pengajaran seni drama dan musik</li>
          </ul>
          <h2>Hak Cipta Logo</h2>
          <ul>
            <li>Logo SINEVERSE tercatat di DJKI, Kementerian Hukum</li>
            <li>Nomor permohonan: EC002026278341</li>
            <li>Nomor pencatatan: 001717551</li>
          </ul>
          <h2>Lingkungan</h2>
          <p>Surat Pernyataan Kesanggupan Pengelolaan dan Pemantauan Lingkungan Hidup (SPPL) telah terbit.</p>
          <h2>Perlindungan Anak di Ruang Digital</h2>
          <p>
            PP TUNAS: Penilaian mandiri risiko perlindungan anak telah
            disampaikan kepada Sekretariat TUNAS Kementerian Komunikasi dan
            Digital pada 19 Desember 2026. SINEVERSE menerapkan izin orang
            tua, pra-moderasi komunitas SMP, tanpa pesan langsung satu-satu,
            dan moderasi terlatih. Penetapan profil risiko menunggu
            verifikasi Komdigi.
          </p>
          <h2>Kontak Resmi</h2>
          <p>
            Email pengelola:{' '}
            <a href="mailto:admin@sineverse.online">admin@sineverse.online</a>
          </p>
        </div>
      )}

      {section === 'perlindungan-anak' && (
        <div className="about-body">
          <p>
            Sineas Cilik adalah ruang belajar film khusus pelajar SMP. Halaman ini
            menjelaskan cara SINEVERSE menjaga anak, dengan bahasa yang mudah
            dipahami orang tua.
          </p>
          <h2>Usia dan Persetujuan Orang Tua</h2>
          <ul>
            <li>Usia minimum 12 tahun.</li>
            <li>Akun anak baru aktif setelah orang tua menyetujui lewat tautan email.</li>
            <li>Sebelum disetujui, anak belum bisa belajar, berkomentar, atau menampilkan karya.</li>
            <li>Orang tua dapat menolak atau menarik persetujuan lewat tautan yang sama.</li>
          </ul>
          <h2>Komunikasi yang Aman</h2>
          <ul>
            <li>Tidak ada pesan langsung (DM) satu-satu untuk siswa SMP.</li>
            <li>Anak hanya berinteraksi di satu ruang komunitas khusus SMP yang termoderasi.</li>
            <li>Postingan dan komentar ditinjau moderator sebelum tampil.</li>
            <li>Setiap komentar dan karya memiliki tombol lapor.</li>
          </ul>
          <h2>Karya Anak</h2>
          <ul>
            <li>Proyek akhir Sineas Cilik adalah film solo yang dibuat di rumah, tanpa koordinasi dengan siswa lain.</li>
            <li>Karya bersifat privat secara bawaan, tidak tampil publik otomatis.</li>
            <li>Izin mengikuti platform, izin tampil, dan izin publikasi dipisah.</li>
            <li>Karya hanya tampil setelah izin tercatat dan lolos kurasi admin. Kredit hanya nama depan.</li>
          </ul>
          <h2>Data Anak</h2>
          <p>
            Data yang dikumpulkan hanya yang diperlukan untuk akun dan belajar.
            SINEVERSE tidak meminta NIK, KTP, atau alamat rumah anak.
          </p>
          <h2>Retensi Data Anak</h2>
          <p>
            Data anak yang disimpan hanya nama depan, email orang tua,
            karya, dan catatan belajar. Karya dan akun dihapus paling lama
            30 hari setelah orang tua meminta penghapusan lewat
            admin@sineverse.online. Data yang tidak aktif 24 bulan dihapus
            setelah pemberitahuan ke orang tua. Tidak ada data anak yang
            dijual atau dipakai iklan.
          </p>
          <h2>Penanggung Jawab Perlindungan Data (DPO)</h2>
          <p>
            Arif Hidayat, Founder SINEVERSE, adalah penanggung jawab
            perlindungan data (Data Protection Officer/DPO). Pertanyaan atau
            permintaan terkait data pribadi dan data anak dapat disampaikan
            ke <a href="mailto:admin@sineverse.online">admin@sineverse.online</a>.
          </p>
          <h2>Status PP TUNAS</h2>
          <p>
            PP TUNAS: Penilaian mandiri risiko perlindungan anak telah
            disampaikan kepada Sekretariat TUNAS Kementerian Komunikasi dan
            Digital pada 19 Desember 2026. SINEVERSE menerapkan izin orang
            tua, pra-moderasi komunitas SMP, tanpa pesan langsung satu-satu,
            dan moderasi terlatih. Penetapan profil risiko menunggu
            verifikasi Komdigi.
          </p>
          <h2>Panduan Terkait</h2>
          <ul>
            <li><Link to="/panduan-orang-tua">Panduan Orang Tua/Wali</Link></li>
            <li><Link to="/aturan-komunitas-smp">Aturan Komunitas SMP</Link></li>
            <li><Link to="/panduan-guru-pendamping">Panduan Moderator/Mentor</Link></li>
          </ul>
          <h2>Melapor dan Menghubungi Pengelola</h2>
          <p>
            Ada konten yang mengkhawatirkan? Tekan tombol lapor pada komentar
            atau karya tersebut, atau hubungi pengelola:{' '}
            <a href="mailto:admin@sineverse.online">admin@sineverse.online</a>
          </p>
        </div>
      )}

      {published && (section === 'privasi' || section === 'syarat') && (
        <div className="about-body">
          {published.published_at && (
            <p className="muted">
              Versi diterbitkan Founder pada{' '}
              {new Date(published.published_at).toLocaleDateString('id-ID', {
                day: 'numeric', month: 'long', year: 'numeric',
              })}.
            </p>
          )}
          {published.text.split(/\n{2,}/).map((para, i) => (
            <p key={i} style={{ whiteSpace: 'pre-wrap' }}>{para}</p>
          ))}
          {section === 'privasi' && (
            <>
          <h2>Penanggung Jawab Perlindungan Data (DPO)</h2>
          <p>
            Arif Hidayat, Founder SINEVERSE, adalah penanggung jawab
            perlindungan data (Data Protection Officer/DPO). Pertanyaan atau
            permintaan terkait data pribadi dan data anak dapat disampaikan
            ke <a href="mailto:admin@sineverse.online">admin@sineverse.online</a>.
          </p>
          <h2>Retensi Data Anak</h2>
          <p>
            Data anak yang disimpan hanya nama depan, email orang tua,
            karya, dan catatan belajar. Karya dan akun dihapus paling lama
            30 hari setelah orang tua meminta penghapusan lewat
            admin@sineverse.online. Data yang tidak aktif 24 bulan dihapus
            setelah pemberitahuan ke orang tua. Tidak ada data anak yang
            dijual atau dipakai iklan.
          </p>
            </>
          )}
        </div>
      )}

      {section === 'privasi' && !published && (
        <div className="about-body">
          <p>
            Kebijakan ini menjelaskan data apa yang dikumpulkan SINEVERSE, untuk apa data itu
            dipakai, dan hak anggota atas datanya.
          </p>
          <h2>Data yang Dikumpulkan</h2>
          <ul>
            <li>Data akun: nama, username, email, password (hash, bukan teks biasa), nomor telepon/WA, tanggal lahir, jenis kelamin, kota, provinsi, kabupaten/kota.</li>
            <li>Data pelajar: sekolah, kelas, dan minat.</li>
            <li>Data mentor: profesi, keahlian, pengalaman, link portofolio (opsional), alasan menjadi mentor.</li>
            <li>Foto profil yang diunggah anggota.</li>
            <li>Aktivitas belajar: kursus, progres, nilai Quiz/tugas/ujian, karya, dan proyek.</li>
          </ul>
          <h2>Pengguna di Bawah 18 Tahun</h2>
          <p>
            Sebagian besar anggota di bawah 18 tahun. Perlindungan tambahan:
          </p>
          <ul>
            <li>Tidak pernah meminta NIK, KTP, alamat rumah, atau dokumen sensitif — dari siapa pun.</li>
            <li>Data anggota di bawah 18 tahun sama seperti anggota lain, hanya untuk keperluan platform.</li>
            <li>Orang tua/wali dianjurkan tahu pendaftaran anaknya. Permintaan melihat, memperbaiki, atau menghapus data anak: email admin@sineverse.online.</li>
            <li>Konten dimoderasi; yang tidak pantas bisa dilaporkan ke admin.</li>
          </ul>
          <h2>Penggunaan Data</h2>
          <p>
            Untuk menjalankan platform: akun, pembelajaran, penilaian, sertifikat, komunitas,
            proyek, dan komunikasi kegiatan.
          </p>
          <h2>Pembagian Data</h2>
          <p>
            Data tidak dijual/dibagikan untuk iklan. Di dalam platform, data hanya terlihat
            pihak yang memerlukannya (mis. mentor di kursus ampuannya, admin) sesuai aturan akses.
          </p>
          <h2>Hak Anggota</h2>
          <p>
            Profil bisa diperbarui sendiri. Minta ubah/hapus akun dan data: email
            admin@sineverse.online.
          </p>
          <h2>Penanggung Jawab Perlindungan Data (DPO)</h2>
          <p>
            Arif Hidayat, Founder SINEVERSE, adalah penanggung jawab
            perlindungan data (Data Protection Officer/DPO). Pertanyaan atau
            permintaan terkait data pribadi dan data anak dapat disampaikan
            ke <a href="mailto:admin@sineverse.online">admin@sineverse.online</a>.
          </p>
          <h2>Retensi Data Anak</h2>
          <p>
            Data anak yang disimpan hanya nama depan, email orang tua,
            karya, dan catatan belajar. Karya dan akun dihapus paling lama
            30 hari setelah orang tua meminta penghapusan lewat
            admin@sineverse.online. Data yang tidak aktif 24 bulan dihapus
            setelah pemberitahuan ke orang tua. Tidak ada data anak yang
            dijual atau dipakai iklan.
          </p>
          <h2>Keamanan</h2>
          <p>
            Password disimpan sebagai hash, tidak pernah tampil sebagai teks biasa. Akses data
            dibatasi per peran (pelajar, mentor, admin).
          </p>
        </div>
      )}

      {section === 'syarat' && !published && (
        <div className="about-body">
          <p>
            Dengan membuat akun dan menggunakan SINEVERSE, anggota menyetujui ketentuan berikut.
          </p>
          <h2>Akun</h2>
          <ul>
            <li>Satu akun untuk satu orang; data yang diisi saat pendaftaran harus benar.</li>
            <li>Anggota menjaga kerahasiaan password-nya dan bertanggung jawab atas aktivitas akunnya.</li>
            <li>Akun mentor aktif mengajar setelah diverifikasi oleh admin.</li>
            <li>Anggota di bawah 18 tahun diharapkan mendaftar dengan sepengetahuan orang tua/wali.</li>
          </ul>
          <h2>Karya dan Konten</h2>
          <ul>
            <li>Karya yang diunggah harus karya sendiri atau yang berhak digunakan.</li>
            <li>Dilarang mengunggah konten SARA, kekerasan, pornografi, ujaran kebencian, atau plagiarisme.</li>
            <li>Hak karya tetap milik anggota; mengunggah ke Etalase/proyek = izin SINEVERSE menampilkannya di platform.</li>
          </ul>
          <h2>Pembelajaran dan Sertifikat</h2>
          <ul>
            <li>Ikuti aturan kursus, Quiz, tugas, dan ujian yang berlaku.</li>
            <li>Sertifikat diterbitkan bila anggota memenuhi syarat kelulusan yang ditetapkan (nilai lulus dan penyelesaian materi).</li>
          </ul>
          <h2>Perilaku di Komunitas</h2>
          <ul>
            <li>Anggota saling menghormati dalam diskusi, komunitas, dan proyek kolaborasi.</li>
            <li>Pelanggaran dapat ditindak admin melalui moderasi, pembatasan, atau penonaktifan akun.</li>
          </ul>
          <h2>Perubahan Ketentuan</h2>
          <p>
            Ketentuan ini dapat diperbarui seiring perkembangan platform. Versi terbaru berlaku
            setelah diumumkan kepada anggota.
          </p>
        </div>
      )}
    </div>
  )
}
