// SINEVERSE — halaman publik Sineas Cilik.
// Ruang belajar film online nasional terbuka untuk pelajar SMP Indonesia.
// Teks sengaja ringkas (keputusan Founder 12 Des 2026: terlalu banyak
// tulisan membuat malas dibaca). Penjagaan tetap: persetujuan orang
// tua/wali, tanpa DM 1-1, moderasi + izin karya.
import { Link } from 'react-router-dom'

const MODULES: { title: string; weeks: string; desc: string }[] = [
  { title: 'Modul 1 — Mengenal Film', weeks: 'Minggu 1–2', desc: 'Cerita lewat gambar, aman dan sopan berkarya.' },
  { title: 'Modul 2 — Menulis Cerita', weeks: 'Minggu 3–4', desc: 'Ide dari sekitarmu, jadi cerita sederhana.' },
  { title: 'Modul 3 — Kamera HP', weeks: 'Minggu 5–7', desc: 'Ambil gambar dan suara yang jelas pakai HP.' },
  { title: 'Modul 4 — Editing Dasar', weeks: 'Minggu 8–9', desc: 'Potong, susun, beri musik dan teks.' },
  { title: 'Modul 5 — Produksi Film Solo', weeks: 'Minggu 10–12', desc: 'Buat film pendekmu sendiri di rumah dan tayangkan berizin.' },
]

const SAFETY_POINTS: { title: string; desc: string }[] = [
  { title: 'Persetujuan orang tua/wali', desc: 'Aktif setelah izin orang tua/wali.' },
  { title: 'Komunitas termoderasi', desc: 'Ruang SMP, diawasi moderator.' },
  { title: 'Tanpa DM', desc: 'Semua obrolan terbuka dan termoderasi.' },
  { title: 'Karya berizin', desc: 'Tampil publik hanya berizin.' },
]

export default function SmpPublicPage() {
  return (
    <div className="page">
      <p className="muted">SINEVERSE — Sineas Cilik</p>
      <h1>Membuat Film Pertamaku</h1>
      <p className="smp-public-lead">
        Belajar film online bareng pelajar SMP se-Indonesia. Cukup pakai HP.
      </p>
      <div className="notice-box">
        <p>
          <strong>Gratis</strong>, usia <strong>12+</strong>. Daftar langsung. Akun aktif
          setelah izin orang tua/wali.
        </p>
      </div>
      <p>
        <Link to="/register?jenjang=smp" className="btn btn-primary">
          Daftar sebagai Pelajar SMP
          <span aria-hidden="true"> →</span>
        </Link>
      </p>

      <section className="section" aria-label="Alur modul">
        <h2>12 Pertemuan, 5 Modul</h2>
        <div className="smp-module-grid">
          {MODULES.map((m) => (
            <article key={m.title} className="smp-module-card">
              <p className="smp-module-weeks">{m.weeks}</p>
              <h3>{m.title}</h3>
              <p>{m.desc}</p>
            </article>
          ))}
        </div>
        <p className="notice-box">Kurikulum masih dikembangkan. Pembaruan menyusul.</p>
        <p className="muted">Selesai modul dapat badge. Selesai semua dapat sertifikat.</p>
      </section>

      <section className="section" aria-label="Keamanan anak">
        <h2>Aman untuk Pelajar SMP</h2>
        <div className="smp-safety-grid">
          {SAFETY_POINTS.map((s) => (
            <article key={s.title} className="smp-safety-card">
              <h3>{s.title}</h3>
              <p>{s.desc}</p>
            </article>
          ))}
        </div>
        <p>
          <Link to="/kebijakan-perlindungan-anak">Kebijakan Perlindungan Anak</Link> ·{' '}
          <Link to="/panduan-orang-tua">Panduan Orang Tua/Wali</Link> ·{' '}
          <Link to="/aturan-komunitas-smp">Aturan Komunitas SMP</Link>
        </p>
      </section>

      <section className="section" aria-label="Daftar Sineas Cilik">
        <h2>Siap Membuat Film Pertamamu?</h2>
        <p>
          <Link to="/register?jenjang=smp" className="btn btn-primary">
            Daftar sebagai Pelajar SMP
            <span aria-hidden="true"> →</span>
          </Link>
        </p>
      </section>
    </div>
  )
}
