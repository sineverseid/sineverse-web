// SINEVERSE — halaman pengenalan fitur (Akademi, Komunitas, Proyek,
// Etalase). Teks awal dari Master Prompt; 12 Des 2026 dipangkas ringkas
// atas prinsip Founder (terlalu banyak tulisan = malas dibaca), isi sama.
// PENGECUALIAN 10 Des 2026 (perintah rapikan akun mentor): sapuan bahasa
// mengganti kata Inggris tertentu menjadi Indonesia — "Academy"→"Akademi",
// "Community"→"Komunitas", "course"→"kursus", "pretest/posttest"→
// "tes awal/tes akhir", "filmmaker"→"pembuat film",
// "filmmaking"→"pembuatan film" (hanya intro Komunitas, round 2). Bukan
// parafrase; hanya kata itu yang diganti, kalimatnya tetap sama.
import { Link, Navigate, useNavigate } from 'react-router-dom'
import Icon from '../components/icons'
import type { IconName } from '../components/icons'
import { useAuth } from '../context/AuthContext'

type IntroConfig = {
  icon: IconName
  heroSrc: string
  heroAlt: string
  title: string
  paragraphs: string[]
  items: string[]
  ctaLabel: string
  /** Tujuan CTA bila user sudah login (atau selalu, untuk fitur publik). */
  ctaTo: string
  /** true bila fitur tujuan butuh login — CTA mengantar ke /login dengan
      state.from bila user belum login (return-to, pola LoginPage). */
  requiresAuth: boolean
  support: string
}

function FeatureIntro({ config }: { config: IntroConfig }) {
  const navigate = useNavigate()
  const { user } = useAuth()

  const goBack = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx
    if (typeof idx === 'number' && idx > 0) navigate(-1)
    else navigate('/')
  }

  const cta =
    !config.requiresAuth || user ? (
      <Link to={config.ctaTo} className="btn btn-primary btn-block intro-cta">
        {config.ctaLabel}
      </Link>
    ) : (
      <button
        type="button"
        className="btn btn-primary btn-block intro-cta"
        onClick={() => navigate('/login', { state: { from: config.ctaTo } })}
      >
        {config.ctaLabel}
      </button>
    )

  return (
    <div className="page intro-page">
      <button type="button" className="btn btn-ghost intro-back" onClick={goBack}>
        ← Kembali
      </button>

      {/* Semua hero intro 1920x1280 (dicek di public/): aspect-ratio +
          width/height mencadangkan ruang sebelum gambar termuat, jadi
          tinggi tidak kolaps ke 0px; latar navy brand selama memuat. */}
      <img
        className="intro-hero"
        src={config.heroSrc}
        alt={config.heroAlt}
        width={1920}
        height={1280}
        loading="eager"
        fetchPriority="high"
        decoding="async"
        style={{
          aspectRatio: '3 / 2',
          objectFit: 'cover',
          backgroundColor: '#172438',
        }}
      />

      <div className="intro-icon">
        <Icon name={config.icon} size={28} />
      </div>
      <h1 className="intro-title">{config.title}</h1>

      <div className="intro-desc">
        {config.paragraphs.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>

      <section className="intro-list-card" aria-label="Apa yang Bisa Kamu Lakukan?">
        <h2>Apa yang Bisa Kamu Lakukan?</h2>
        <ul className="intro-list">
          {config.items.map((item) => (
            <li key={item}>
              <span className="intro-check" aria-hidden="true">
                <Icon name="check" size={16} />
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      {cta}
      <p className="intro-support">{config.support}</p>
    </div>
  )
}

export function IntroAcademyPage() {
  const { profile } = useAuth()
  // Mentor langsung ke daftar kursus: intro ini ditulis untuk siswa baru
  // ("Mulai Perjalananmu di Dunia Filmmaking"), salah peran untuk mentor
  // (temuan inspeksi mentor, 10 Des 2026). Tamu/siswa tetap melihat intro.
  if (profile?.role === 'mentor') return <Navigate to="/akademi" replace />
  return (
    <FeatureIntro
      config={{
        icon: 'academy',
        heroSrc: './value-learn.webp',
        heroAlt: 'Kamera di atas buku terbuka',
        title: 'Mulai Perjalananmu di Dunia Pembuatan Film',
        paragraphs: [
          'Belajar film dari dasar sampai praktik produksi. Gratis, dibimbing mentor.',
        ],
        items: [
          '10 kursus dalam 20 minggu.',
          'Sinematografi, skenario, storyboard, penyutradaraan, editing, tata suara, dokumenter.',
          'Materi, video, modul, diskusi, Quiz, tugas praktik.',
          'Penilaian + feedback mentor.',
          'Sertifikat setelah memenuhi syarat kelulusan.',
        ],
        ctaLabel: 'MULAI BELAJAR SEKARANG →',
        ctaTo: '/akademi',
        requiresAuth: false,
        support: 'Satu pelajaran dalam satu waktu.',
      }}
    />
  )
}

export function IntroCommunityPage() {
  const { profile } = useAuth()
  // Mentor langsung ke daftar komunitas: intro ini ditulis untuk siswa baru
  // ("Berkembang Bersama Komunitas Film Indonesia"), salah peran untuk
  // mentor — pola yang sama dengan IntroAcademyPage (round 1). Tamu/siswa
  // tetap melihat intro.
  if (profile?.role === 'mentor') return <Navigate to="/komunitas" replace />
  return (
    <FeatureIntro
      config={{
        icon: 'community',
        heroSrc: './value-collaborate.webp',
        heroAlt: 'Tiga pelajar berdiskusi di sekitar storyboard',
        title: 'Berkembang Bersama Komunitas Film Indonesia',
        paragraphs: [
          'Belajar film tidak harus sendirian. Temukan teman se-minat dari berbagai daerah.',
        ],
        items: [
          'Komunitas film lintas sekolah dan daerah.',
          'Klub sesuai minatmu.',
          'Diskusi, tips, dan referensi.',
          'Kolaborasi bareng anggota lain.',
        ],
        ctaLabel: 'GABUNG DENGAN KOMUNITAS →',
        ctaTo: '/komunitas',
        requiresAuth: true,
        support: 'Semangat dan mimpi yang sama.',
      }}
    />
  )
}

export function IntroProjectsPage() {
  return (
    <FeatureIntro
      config={{
        icon: 'project',
        heroSrc: './value-create.webp',
        heroAlt: 'Clapperboard film',
        title: 'Dari Ide Menjadi Karya Film Nyata',
        paragraphs: [
          'Punya ide film? Wujudkan bareng tim lintas sekolah — tidak perlu kru lengkap di sekolahmu.',
        ],
        items: [
          'Buat proyek atau gabung proyek lain.',
          'Cari kru: sutradara, penulis, kamerawan, editor, aktor.',
          'Sinopsis, storyboard, shot list, jadwal produksi.',
          'Upload file + diskusi tim.',
          'Arahan dan feedback mentor.',
        ],
        ctaLabel: 'MULAI BUAT PROYEK FILM →',
        ctaTo: '/proyek',
        requiresAuth: true,
        support: 'Satu ide, satu tim, satu karya.',
      }}
    />
  )
}

export function IntroShowcasePage() {
  return (
    <FeatureIntro
      config={{
        icon: 'showcase',
        heroSrc: './home-hero-screening.webp',
        heroAlt: 'Pemutaran film malam di lapangan dengan layar besar',
        title: 'Saatnya Karyamu Dilihat Dunia',
        paragraphs: [
          'Pamerkan film pendek, dokumenter, dan karya audiovisualmu. Bangun portofoliomu.',
        ],
        items: [
          'Upload dan pamerkan karya.',
          'Tonton + comment karya pelajar lain.',
          'Acara, festival, kompetisi.',
          'Portofolio karya.',
        ],
        ctaLabel: 'JELAJAHI KARYA & EVENT →',
        ctaTo: '/showcase',
        requiresAuth: false,
        support: 'Jangan hanya membuat karya. Tunjukkan.',
      }}
    />
  )
}
