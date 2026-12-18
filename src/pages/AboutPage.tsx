// SINEVERSE — halaman informasi: Tentang, Kebijakan Privasi, Syarat dan
// Ketentuan. Satu komponen dengan prop section; dipakai footer dan tombol
// "Selengkapnya" di Beranda. Isi ditulis dari Master Prompt dan fakta
// platform — tanpa klaim palsu.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getFounderContent } from '../lib/founder'

export type AboutSection = 'tentang' | 'privasi' | 'syarat' | 'legalitas'

const TABS: { id: AboutSection; label: string; to: string }[] = [
  { id: 'tentang', label: 'Tentang SINEVERSE', to: '/tentang' },
  { id: 'privasi', label: 'Kebijakan Privasi', to: '/privasi' },
  { id: 'syarat', label: 'Syarat dan Ketentuan', to: '/syarat' },
  { id: 'legalitas', label: 'Legalitas', to: '/legalitas' },
]

export default function AboutPage({ section }: { section: AboutSection }) {
  // Versi terbit Founder (migrasi 128): bila Founder sudah menerbitkan
  // Syarat/Privasi, teks itu yang berlaku; belum ada = teks bawaan di
  // bawah. Draf Founder tidak pernah tampil di sini.
  const [published, setPublished] = useState<{ text: string; published_at?: string } | null>(null)
  const [dpo, setDpo] = useState<{ nama?: string; kontak?: string } | null>(null)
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
    if (section === 'privasi') {
      getFounderContent('dpo')
        .then((v: any) => { if (alive && v && (v.nama || v.kontak)) setDpo(v) })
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
            berlatih bareng mentor, dan berkarya dalam tim. SINEVERSE mengisi ruang itu.
          </p>
          <h2>Visi</h2>
          <p>Generasi muda Indonesia yang melek film dan percaya diri bercerita lewat karya.</p>
          <h2>Misi</h2>
          <ul>
            <li>Belajar film gratis dan terstruktur, dasar sampai lanjutan.</li>
            <li>Komunitas pembuat film muda lintas sekolah dan daerah.</li>
            <li>Ruang kolaborasi nyata menghasilkan karya.</li>
          </ul>
          <h2>Tujuan</h2>
          <p>Belajar terarah, praktik lewat tugas dan proyek nyata, apresiasi karya anggota.</p>
          <h2>Siapa yang Dapat Bergabung</h2>
          <ul>
            <li>Pelajar se-Indonesia, pemula atau yang sudah berkarya.</li>
            <li>Sineas Muda: daftar langsung.</li>
            <li>Sineas Cilik: daftar langsung, akun aktif setelah persetujuan orang tua/wali.</li>
            <li>Mentor/praktisi: bergabung setelah diverifikasi admin.</li>
          </ul>
          <h2>Manfaat</h2>
          <ul>
            <li>Materi + bimbingan mentor.</li>
            <li>Proyek kolaborasi lintas sekolah.</li>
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
              Daftar Gratis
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
            Penyesuaian dengan PP TUNAS sedang dalam proses. Surat permohonan
            arahan telah dikirim ke Kementerian Komunikasi dan Digital dan
            menunggu balasan.
          </p>
          <h2>Kontak Resmi</h2>
          <p>
            Email pengelola:{' '}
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
          {section === 'privasi' && dpo && (
            <>
              <h2>Penanggung Jawab Data (DPO)</h2>
              <p>
                {dpo.nama ? `${dpo.nama}. ` : ''}
                {dpo.kontak ? <>Kontak: <a href={`mailto:${dpo.kontak}`}>{dpo.kontak}</a>.</> : null}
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
          {dpo && (
            <>
              <h2>Penanggung Jawab Data (DPO)</h2>
              <p>
                {dpo.nama ? `${dpo.nama}. ` : ''}
                {dpo.kontak ? <>Kontak: <a href={`mailto:${dpo.kontak}`}>{dpo.kontak}</a>.</> : null}
              </p>
            </>
          )}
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
