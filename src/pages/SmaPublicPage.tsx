// SINEVERSE — halaman publik Sineas Muda (SEO, tanpa login).
// Kursus film gratis untuk pelajar SMA/SMK: 10 course, Mentor Sineas,
// sertifikat terverifikasi. Pendaftaran masih daftar tunggu menjelang
// peluncuran 1 Januari 2027 — CTA mengikuti keadaan itu.
// Tanpa nama mentor dan tanpa persentase penilaian di halaman publik.
import { Link } from 'react-router-dom'

const COURSES: { title: string; desc: string }[] = [
  { title: 'Dasar Sinematografi', desc: 'Kamera, cahaya, dan komposisi gambar.' },
  { title: 'Penulisan Skenario', desc: 'Ide jadi cerita dan naskah film.' },
  { title: 'Pembuatan Storyboard', desc: 'Cerita digambar jadi rencana adegan.' },
  { title: 'Penyutradaraan', desc: 'Memimpin adegan dan pemain di lokasi.' },
  { title: 'Editing Film', desc: 'Merangkai gambar jadi film utuh.' },
  { title: 'Tata Suara & Musik Film', desc: 'Dialog, efek, dan musik yang bercerita.' },
  { title: 'Film Dokumenter', desc: 'Merekam kisah nyata dengan jujur.' },
  { title: 'Mengenal Jobdesk Crew Film', desc: 'Peran tiap kru dalam produksi.' },
  { title: 'Produksi & Manajemen Film', desc: 'Jadwal, anggaran, dan pengelolaan syuting.' },
  { title: 'Akting untuk Kamera', desc: 'Bermain alami di depan kamera.' },
]

const POINTS: { title: string; desc: string }[] = [
  { title: 'Gratis untuk pelajar', desc: 'Belajar film online tanpa biaya kursus.' },
  { title: 'Dibimbing Mentor Sineas', desc: 'Materi, tugas praktik, dan masukan mentor.' },
  { title: 'Sertifikat terverifikasi', desc: 'Sertifikat course dan kelulusan bisa dicek keasliannya.' },
  { title: 'Komunitas sineas pelajar', desc: 'Bertemu pelajar film dari berbagai daerah.' },
]

export default function SmaPublicPage() {
  return (
    <div className="page">
      <p className="muted">SINEVERSE — Sineas Muda</p>
      <h1>Kursus Film Gratis untuk SMA/SMK</h1>
      <p className="smp-public-lead">
        Belajar film online dari nol sampai produksi, bareng pelajar SMA/SMK
        se-Indonesia. Cukup pakai HP atau laptop.
      </p>
      <div className="notice-box">
        <p>
          <strong>Gratis</strong> untuk pelajar SMA/SMK. Pendaftaran dibuka saat
          peluncuran <strong>1 Januari 2027</strong> — isi daftar tunggu sekarang,
          kami kabari begitu dibuka.
        </p>
      </div>
      <p>
        <Link to="/register" className="btn btn-primary">
          Ikut Daftar Tunggu Sineas Muda
          <span aria-hidden="true"> →</span>
        </Link>
      </p>

      <section className="section" aria-label="Keunggulan Sineas Muda">
        <h2>Kenapa Sineas Muda?</h2>
        <div className="smp-safety-grid">
          {POINTS.map((s) => (
            <article key={s.title} className="smp-safety-card">
              <h3>{s.title}</h3>
              <p>{s.desc}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section" aria-label="10 course Sineas Muda">
        <h2>10 Course dalam 20 Minggu</h2>
        <div className="smp-module-grid">
          {COURSES.map((c, i) => (
            <article key={c.title} className="smp-module-card">
              <p className="smp-module-weeks">Course {i + 1}</p>
              <h3>{c.title}</h3>
              <p>{c.desc}</p>
            </article>
          ))}
        </div>
        <p className="muted">
          Tiap course ada materi, Quiz, dan tugas praktik. Selesai course dapat
          sertifikat; selesai semua dapat sertifikat kelulusan.
        </p>
        <p>
          <Link to="/akademi/perkenalan">Lihat Akademi SINEVERSE</Link> ·{' '}
          <Link to="/sertifikat/verifikasi">Verifikasi Sertifikat</Link> ·{' '}
          <Link to="/legalitas">Legalitas SINEVERSE</Link>
        </p>
      </section>

      <section className="section" aria-label="Daftar tunggu Sineas Muda">
        <h2>Siap Jadi Sineas Muda?</h2>
        <p>
          <Link to="/register" className="btn btn-primary">
            Ikut Daftar Tunggu — Meluncur 1 Januari 2027
            <span aria-hidden="true"> →</span>
          </Link>
        </p>
        <p className="muted">
          Untuk pelajar SMP ada <Link to="/sineas-cilik">Sineas Cilik</Link>.
        </p>
      </section>
    </div>
  )
}
