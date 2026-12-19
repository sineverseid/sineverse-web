// SINEVERSE — Halaman detail course PUBLIK (10 Des 2026).
//
// Sepuluh halaman /kursus/:slug yang bisa dibuka tamu tanpa login.
// Data STATIS di file ini — diambil verbatim dari seed, bukan karangan:
// - Judul + deskripsi course: migrasi 001 (insert into public.courses),
//   sama persis dengan grid landing (LANDING_COURSES di HomePage.tsx).
// - "Yang akan kamu pelajari": narasi 2 paragraf per course yang dirumuskan
//   DARI isi lesson seed (supabase/seed-stage1-courses-*.sql) — menggambarkan
//   apa yang akan dipelajari tanpa mendaftar materi tiap pertemuan
//   (perintah Arif, 10 Des 2026: jangan beri tahu materi tiap pertemuan;
//   cukup gambarkan penjelasannya, bikin menarik, + CTA).
// - "Yang akan kamu hasilkan" dirumuskan dari lesson praktik/evaluasi
//   course itu sendiri — bukan hasil yang tidak didukung isi course.
// - Info penilaian (pretest 5%, posttest 15%, tugas mingguan 30%, tugas
//   akhir praktik 40%, diskusi 10%; lulus 70) TIDAK ditampilkan di halaman
//   publik ini (perintah Arif, 10 Des 2026: "Gausah kasih info penilaian").
//   Bobot itu tetap berlaku di dalam platform dan masih disebut di FAQ
//   landing — hanya halaman course yang tidak menampilkannya.
//
// Kenapa statis: tamu tidak bisa membaca tabel courses/lessons (RLS:
// select hanya untuk authenticated), dan /course/:id butuh login.
// Route publik ini /kursus/:slug — sengaja BUKAN /course/:slug supaya
// tidak bentrok dengan /course/:id yang sudah ada.
// Tanpa nama mentor di halaman publik mana pun (keputusan Arif, 9 Des 2026).
import { Link, useParams } from 'react-router-dom'
import { courseIllustration, rpsWeekLabel } from '../lib/brand'
import { useRegistrationOpen } from '../lib/registrationGate'
import '../index-homepage.css'

export interface PublicCourse {
  slug: string
  id: string
  title: string
  desc: string
  learn: string[]
  outcome: string
}

export const PUBLIC_COURSES: PublicCourse[] = [
  {
    slug: 'dasar-sinematografi',
    id: '10000000-0000-4000-8000-000000000001',
    title: 'Dasar Sinematografi',
    desc: 'Pengenalan kamera, komposisi, pencahayaan, dan bahasa visual film.',
    learn: [
      'Baca gambar seperti bahasa: kenapa satu shot tegang, shot lain tenang. Kamera, lensa, cahaya, fokus, jarak, dan sudut — semua dipraktikkan, cukup HP.',
    ],
    outcome:
      'Shot hasil potretanmu sendiri + analisis visualnya. Cukup HP.',
  },
  {
    slug: 'penulisan-skenario',
    id: '10000000-0000-4000-8000-000000000002',
    title: 'Penulisan Skenario',
    desc: 'Belajar menulis cerita, struktur tiga babak, dan format naskah film.',
    learn: [
      'Ide jadi premis tajam, struktur tiga babak, karakter dengan konflik nyata, dialog yang hidup. Di akhir: naskah film pendekmu sendiri, siap produksi.',
    ],
    outcome:
      'Naskah film pendek dari ide sampai revisi: logline, sinopsis, karakter, dialog, format benar.',
  },
  {
    slug: 'pembuatan-storyboard',
    id: '10000000-0000-4000-8000-000000000003',
    title: 'Pembuatan Storyboard',
    desc: 'Mengubah naskah menjadi gambar panel demi panel sebagai panduan syuting.',
    learn: [
      'Ubah naskah jadi panel gambar: shot, angle, kontinuitas, shot list. Tidak perlu jago menggambar — yang penting idemu terbaca.',
    ],
    outcome:
      'Storyboard lengkap + shot list, siap jadi panduan shooting dan dipresentasikan.',
  },
  {
    slug: 'penyutradaraan',
    id: '10000000-0000-4000-8000-000000000004',
    title: 'Penyutradaraan',
    desc: 'Memimpin proses kreatif: mengarahkan pemain, kamera, dan kru di lokasi syuting.',
    learn: [
      'Ubah naskah jadi visi, arahkan aktor, atur blocking dan kamera. Di akhir: simulasi menyutradarai satu adegan penuh.',
    ],
    outcome:
      'Simulasi penyutradaraan satu adegan: visi, blocking, shot plan, pengarahan kru — lalu dievaluasi.',
  },
  {
    slug: 'editing-film',
    id: '10000000-0000-4000-8000-000000000005',
    title: 'Editing Film',
    desc: 'Merangkai gambar dan suara menjadi cerita yang utuh dengan ritme yang tepat.',
    learn: [
      'Rangkai gambar jadi cerita: ritme potongan, kontinuitas, suara, color grading. Aplikasi gratis di HP.',
    ],
    outcome:
      'Film pendek final hasil editmu: ritme pas, suara rapi, file siap ditonton. Cukup HP.',
  },
  {
    slug: 'tata-suara-musik-film',
    id: '10000000-0000-4000-8000-000000000006',
    title: 'Tata Suara & Musik Film',
    desc: 'Merekam, menata, dan memilih suara serta musik untuk memperkuat cerita.',
    learn: [
      'Suara adalah separuh film. Rekam dialog jernih, ambience, Foley dari benda sekitarmu, lalu mixing sampai sinkron.',
    ],
    outcome:
      'Sound design satu adegan: dialog bersih, Foley buatanmu, musik, mixing seimbang.',
  },
  {
    slug: 'film-dokumenter',
    id: '10000000-0000-4000-8000-000000000007',
    title: 'Film Dokumenter',
    desc: 'Menceritakan kisah nyata: riset, observasi, dan wawancara di lapangan.',
    learn: [
      'Temukan kisah nyata di sekitarmu: riset, verifikasi fakta, wawancara, observasi lapangan yang etis dan berizin.',
    ],
    outcome:
      'Film dokumenter pendek dari kisah nyata pilihanmu, dipresentasikan di kelas.',
  },
  {
    slug: 'mengenal-jobdesk-crew-film',
    id: '10000000-0000-4000-8000-000000000008',
    title: 'Mengenal Jobdesk Crew Film',
    desc: 'Mengenal peran dan tanggung jawab setiap kru dalam produksi film.',
    learn: [
      'Kenali semua departemen produksi: kamera, cahaya, suara, artistik, jadwal, anggaran. Lewat simulasi, temukan peran yang cocok untukmu.',
    ],
    outcome:
      'Peta peran kru produksi yang kamu kuasai + pengalaman simulasi pembagian tugas.',
  },
  {
    slug: 'produksi-manajemen-film',
    id: '10000000-0000-4000-8000-000000000009',
    title: 'Produksi & Manajemen Film',
    desc: 'Merencanakan jadwal, anggaran, dan logistik produksi film dari awal sampai akhir.',
    learn: [
      'Urus film dari balik layar: breakdown naskah, anggaran, jadwal, lokasi, perizinan, memimpin kru.',
    ],
    outcome:
      'Rencana produksi lengkap: breakdown, anggaran, jadwal, lokasi — bekal memimpin produksimu.',
  },
  {
    slug: 'akting-untuk-kamera',
    id: '10000000-0000-4000-8000-00000000000a',
    title: 'Akting untuk Kamera',
    desc: 'Teknik akting di depan kamera: ekspresi, blocking, dan konsistensi adegan.',
    learn: [
      'Akting jujur di depan kamera: karakter, ekspresi, dialog jelas, konsistensi antar-take. Termasuk casting dan audition.',
    ],
    outcome:
      'Satu adegan film yang kamu perankan di depan kamera, lalu dievaluasi.',
  },
]

export function findPublicCourse(slug: string | undefined): PublicCourse | undefined {
  return PUBLIC_COURSES.find((c) => c.slug === slug)
}

export function CoursePublicPage() {
  // Label CTA mengikuti sakelar pendaftaran (fail-closed = daftar tunggu).
  const registrationOpen = useRegistrationOpen()
  const { slug } = useParams()
  const idx = PUBLIC_COURSES.findIndex((c) => c.slug === slug)
  const course = idx === -1 ? undefined : PUBLIC_COURSES[idx]
  if (!course) {
    return (
      <div className="page">
        <h1>Kursus tidak ditemukan</h1>
        <p className="muted">Alamat kursus yang kamu buka tidak ada di SINEVERSE.</p>
        <p>
          <Link to="/" className="btn btn-primary">
            Lihat semua kursus
          </Link>
        </p>
      </div>
    )
  }
  const weekLabel = rpsWeekLabel(course.id) ?? `Kursus ${idx + 1}`
  const img = courseIllustration(course.id)
  const prev = idx > 0 ? PUBLIC_COURSES[idx - 1] : undefined
  const next = idx < PUBLIC_COURSES.length - 1 ? PUBLIC_COURSES[idx + 1] : undefined
  const others = [prev, next].filter((c): c is PublicCourse => Boolean(c))
  return (
    <div className="page">
      <p>
        <Link to="/">← Semua kursus</Link>
      </p>
      {img && <img className="jurnal-article-img" src={img} alt="" />}
      <p className="landing-hero-eyebrow" style={{ color: 'var(--film-green)' }}>
        COURSE {idx + 1} DARI 10 · {weekLabel.toUpperCase()} · PEMULA
      </p>
      <h1>{course.title}</h1>
      <p>
        <span className="journal-card-tag">{weekLabel}</span>{' '}
        <span className="journal-card-tag">Pemula</span>{' '}
        <span className="journal-card-tag">11 Pelajaran</span>{' '}
        <span className="journal-card-tag">Gratis</span>
      </p>
      <p className="muted" style={{ fontSize: '1.05rem' }}>
        {course.desc}
      </p>
      <div className="jurnal-article-body">
        <h3>Yang akan kamu pelajari</h3>
        {course.learn.map((p) => (
          <p key={p.slice(0, 24)}>{p}</p>
        ))}
        <h3>Yang akan kamu hasilkan</h3>
        <p>{course.outcome}</p>
      </div>
      <div className="course-cta">
        <h3>Siap membuat filmmu sendiri?</h3>
        <p>
          {registrationOpen
            ? 'Sineas Muda, gratis, tanpa pengalaman sebelumnya. Daftar dan mulai minggu ini.'
            : 'Sineas Muda, gratis, tanpa pengalaman sebelumnya. Pendaftaran dibuka saat launching 1 Januari 2027 — ikut daftar tunggu sekarang.'}
        </p>
        <Link to="/register" className="btn btn-primary">
          {registrationOpen ? 'Daftar Gratis' : 'Ikut Daftar Tunggu'}
        </Link>
      </div>
      <p style={{ marginTop: '1rem' }}>
        <Link to="/akademi/perkenalan">Kenalan dengan Akademi →</Link>
      </p>
      {others.length > 0 && (
        <>
          <h2>Kursus lain</h2>
          <div className="course-grid">
            {others.map((c) => {
              const cIdx = PUBLIC_COURSES.indexOf(c)
              return (
                <Link key={c.slug} to={`/kursus/${c.slug}`} className="course-card">
                  <img
                    className="course-card-img"
                    src={courseIllustration(c.id) ?? './illustrations/course-01-dasar-sinematografi.jpg'}
                    alt=""
                    loading="lazy"
                  />
                  <span className="course-card-body">
                    <span className="course-card-meta">
                      {rpsWeekLabel(c.id) ?? `Kursus ${cIdx + 1}`} · Pemula
                    </span>
                    <span className="course-card-title">{c.title}</span>
                    <span className="course-card-desc">{c.desc}</span>
                  </span>
                </Link>
              )
            })}
          </div>
        </>
      )}
      <p className="landing-section-more">
        <Link to="/">← Kembali ke Beranda</Link>
      </p>
    </div>
  )
}
