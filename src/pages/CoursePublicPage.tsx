// SINEVERSE — Halaman detail course PUBLIK (10 Des 2026).
//
// Sepuluh halaman /kursus/:slug yang bisa dibuka tamu tanpa login.
// Data STATIS di file ini — diambil verbatim dari seed, bukan karangan:
// - Judul + deskripsi course: migrasi 001 (insert into public.courses),
//   sama persis dengan grid landing (LANDING_COURSES di HomePage.tsx).
// - Daftar lesson: supabase/seed-stage1-courses-01-02/03-04/05-06/07-08/
//   09-10.sql (10 lesson per course, 5 per minggu) + 1 lesson sambutan
//   per course ("Selamat Datang di SINEVERSE", modul Orientasi migrasi
//   001) = 11 lesson per course, 110 total.
// - "Yang akan kamu hasilkan" dirumuskan dari lesson praktik/evaluasi
//   course itu sendiri — bukan hasil yang tidak didukung isi course.
// - Penilaian: pretest 5%, posttest 15%, tugas mingguan 30%, tugas akhir
//   praktik 40%, diskusi 10%; lulus nilai 70 (FAQ landing, sumber
//   brand.ts PASSING_GRADE).
//
// Kenapa statis: tamu tidak bisa membaca tabel courses/lessons (RLS:
// select hanya untuk authenticated), dan /course/:id butuh login.
// Route publik ini /kursus/:slug — sengaja BUKAN /course/:slug supaya
// tidak bentrok dengan /course/:id yang sudah ada.
// Tanpa nama mentor di halaman publik mana pun (keputusan Arif, 9 Des 2026).
import { Link, useParams } from 'react-router-dom'
import { courseIllustration, rpsWeekLabel } from '../lib/brand'
import '../index-homepage.css'

export interface PublicCourse {
  slug: string
  id: string
  title: string
  desc: string
  intro: string
  week1: string[]
  week2: string[]
  outcome: string
}

export const PUBLIC_COURSES: PublicCourse[] = [
  {
    slug: 'dasar-sinematografi',
    id: '10000000-0000-4000-8000-000000000001',
    title: 'Dasar Sinematografi',
    desc: 'Pengenalan kamera, komposisi, pencahayaan, dan bahasa visual film.',
    intro: 'Selamat Datang di SINEVERSE',
    week1: [
      'Pengenalan sinematografi dan bahasa visual',
      'Jenis kamera, lensa, sensor, resolusi',
      'Exposure: ISO, aperture, shutter speed',
      'White balance, fokus, depth of field',
      'Camera shot: wide, medium, close-up',
    ],
    week2: [
      'Camera angle dan camera movement',
      'Komposisi: rule of thirds, leading lines, framing',
      'Lighting dasar dan natural light',
      'Praktik berbagai jenis shot',
      'Evaluasi visual dan analisis gambar',
    ],
    outcome:
      'Serangkaian shot yang kamu potret sendiri dengan berbagai jarak kamera, sudut, dan pencahayaan — lengkap dengan analisis visual: kenapa setiap gambar dipilih dan apa yang dirasakannya. Semua latihan bisa dikerjakan dengan HP.',
  },
  {
    slug: 'penulisan-skenario',
    id: '10000000-0000-4000-8000-000000000002',
    title: 'Penulisan Skenario',
    desc: 'Belajar menulis cerita, struktur tiga babak, dan format naskah film.',
    intro: 'Selamat Datang di SINEVERSE',
    week1: [
      'Ide, tema, premis',
      'Logline dan sinopsis',
      'Struktur awal, tengah, akhir',
      'Three-act structure',
      'Karakter dan karakterisasi',
    ],
    week2: [
      'Konflik, tujuan, motivasi karakter',
      'Dialog dan subteks',
      'Format penulisan skenario',
      'Menulis skenario film pendek',
      'Revisi dan pengembangan skenario',
    ],
    outcome:
      'Naskah film pendek yang sudah kamu tulis dari ide sampai revisi: logline, sinopsis, karakter dengan konflik dan motivasi yang jelas, dialog dengan subteks, dan format naskah yang benar — siap diproduksi.',
  },
  {
    slug: 'pembuatan-storyboard',
    id: '10000000-0000-4000-8000-000000000003',
    title: 'Pembuatan Storyboard',
    desc: 'Mengubah naskah menjadi gambar panel demi panel sebagai panduan syuting.',
    intro: 'Selamat Datang di SINEVERSE',
    week1: [
      'Pengertian dan fungsi storyboard',
      'Membaca skenario menjadi adegan',
      'Menentukan shot dan angle',
      'Menggambar panel storyboard',
      'Komposisi dan pergerakan',
    ],
    week2: [
      'Camera direction dan continuity',
      'Shot list dan shooting breakdown',
      'Storyboard digital',
      'Praktik storyboard berdasarkan skenario',
      'Presentasi dan evaluasi',
    ],
    outcome:
      'Storyboard lengkap dari sebuah skenario — panel demi panel dengan arah kamera dan kontinuitas yang terjaga, plus shot list dan shooting breakdown — siap dipakai sebagai panduan syuting dan dipresentasikan di depan kelas.',
  },
  {
    slug: 'penyutradaraan',
    id: '10000000-0000-4000-8000-000000000004',
    title: 'Penyutradaraan',
    desc: 'Memimpin proses kreatif: mengarahkan pemain, kamera, dan kru di lokasi syuting.',
    intro: 'Selamat Datang di SINEVERSE',
    week1: [
      'Peran dan tanggung jawab sutradara',
      'Interpretasi skenario',
      "Director's vision dan konsep visual",
      'Mengarahkan aktor',
      'Blocking dan staging',
    ],
    week2: [
      'Mengarahkan kamera dan kru',
      'Shot planning dan coverage',
      'Continuity dan penyampaian emosi',
      'Simulasi penyutradaraan adegan',
      'Evaluasi hasil penyutradaraan',
    ],
    outcome:
      'Simulasi penyutradaraan satu adegan secara utuh: interpretasi naskah, visi dan konsep visual, blocking, shot plan dan coverage, sampai pengarahan aktor dan kru — lalu dievaluasi hasilnya.',
  },
  {
    slug: 'editing-film',
    id: '10000000-0000-4000-8000-000000000005',
    title: 'Editing Film',
    desc: 'Merangkai gambar dan suara menjadi cerita yang utuh dengan ritme yang tepat.',
    intro: 'Selamat Datang di SINEVERSE',
    week1: [
      'Pengenalan post-production',
      'Mengenal software editing',
      'Import dan pengelolaan footage',
      'Timeline dan basic cutting',
      'Continuity editing',
    ],
    week2: [
      'Transisi dan pacing',
      'Audio editing dasar',
      'Color correction dan color grading',
      'Export dan format video',
      'Praktik editing film pendek',
    ],
    outcome:
      'Film pendek yang sudah kamu edit sampai final: potongan yang menjaga kontinuitas, transisi dan ritme yang tepat, suara yang dirapikan, warna yang di-grade, dan file ekspor siap ditonton. Cukup HP dan aplikasi editing gratis.',
  },
  {
    slug: 'tata-suara-musik-film',
    id: '10000000-0000-4000-8000-000000000006',
    title: 'Tata Suara & Musik Film',
    desc: 'Merekam, menata, dan memilih suara serta musik untuk memperkuat cerita.',
    intro: 'Selamat Datang di SINEVERSE',
    week1: [
      'Pengenalan audio dalam film',
      'Jenis mikrofon dan fungsinya',
      'Teknik recording dialog',
      'Ambient sound dan room tone',
      'Foley dan sound effects',
    ],
    week2: [
      'Dialog editing dan noise reduction',
      'Musik latar dan emotional scoring',
      'Audio mixing dan balancing',
      'Sinkronisasi audio-video',
      'Praktik sound design',
    ],
    outcome:
      'Sound design untuk sebuah adegan: dialog yang direkam dan dibersihkan, Foley dan efek suara buatanmu sendiri, musik latar yang memperkuat emosi, dan mixing yang seimbang serta sinkron dengan gambar.',
  },
  {
    slug: 'film-dokumenter',
    id: '10000000-0000-4000-8000-000000000007',
    title: 'Film Dokumenter',
    desc: 'Menceritakan kisah nyata: riset, observasi, dan wawancara di lapangan.',
    intro: 'Selamat Datang di SINEVERSE',
    week1: [
      'Pengenalan film dokumenter',
      'Jenis dan gaya dokumenter',
      'Menentukan topik dan isu',
      'Riset dan verifikasi informasi',
      'Konsep dan treatment',
    ],
    week2: [
      'Teknik wawancara',
      'Observasi dan pengambilan gambar',
      'Etika, izin, dan hak subjek',
      'Produksi dan editing dokumenter',
      'Presentasi film dokumenter',
    ],
    outcome:
      'Film dokumenter pendek dari kisah nyata di sekitarmu: topik yang diriset dan diverifikasi, wawancara dan observasi lapangan yang etis, sampai film jadi yang kamu presentasikan di depan kelas.',
  },
  {
    slug: 'mengenal-jobdesk-crew-film',
    id: '10000000-0000-4000-8000-000000000008',
    title: 'Mengenal Jobdesk Crew Film',
    desc: 'Mengenal peran dan tanggung jawab setiap kru dalam produksi film.',
    intro: 'Selamat Datang di SINEVERSE',
    week1: [
      'Struktur organisasi produksi film',
      'Sutradara dan assistant director',
      'Penulis skenario dan script supervisor',
      'DP dan camera department',
      'Lighting department',
    ],
    week2: [
      'Sound department',
      'Art department dan wardrobe',
      'Production design dan makeup',
      'Producer dan production management',
      'Simulasi pembagian jobdesk',
    ],
    outcome:
      'Peta jobdesk produksi yang kamu kuasai: peran dan tanggung jawab setiap departemen — dari sutradara sampai production design — plus pengalaman simulasi pembagian tugas seperti di lokasi syuting sungguhan.',
  },
  {
    slug: 'produksi-manajemen-film',
    id: '10000000-0000-4000-8000-000000000009',
    title: 'Produksi & Manajemen Film',
    desc: 'Merencanakan jadwal, anggaran, dan logistik produksi film dari awal sampai akhir.',
    intro: 'Selamat Datang di SINEVERSE',
    week1: [
      'Tahapan produksi film',
      'Development dan pre-production',
      'Breakdown skenario',
      'Budgeting dan pengelolaan biaya',
      'Scheduling dan shooting schedule',
    ],
    week2: [
      'Lokasi, perizinan, logistik',
      'Manajemen kru dan komunikasi',
      'Produksi dan problem solving',
      'Post-production dan distribusi',
      'Evaluasi dan laporan produksi',
    ],
    outcome:
      'Rencana produksi film yang lengkap: breakdown skenario, anggaran, jadwal syuting, urusan lokasi dan perizinan, sampai laporan evaluasi produksi — bekal untuk memimpin produksimu sendiri.',
  },
  {
    slug: 'akting-untuk-kamera',
    id: '10000000-0000-4000-8000-00000000000a',
    title: 'Akting untuk Kamera',
    desc: 'Teknik akting di depan kamera: ekspresi, blocking, dan konsistensi adegan.',
    intro: 'Selamat Datang di SINEVERSE',
    week1: [
      'Akting panggung vs kamera',
      'Memahami karakter',
      'Ekspresi dan emosi',
      'Gesture dan body language',
      'Dialog dan artikulasi',
    ],
    week2: [
      'Blocking aktor',
      'Continuity dalam akting',
      'Casting dan audition',
      'Praktik adegan film',
      'Evaluasi penampilan aktor',
    ],
    outcome:
      'Adegan film yang kamu perankan di depan kamera: karakter yang dipahami, ekspresi dan gestur yang jujur, dialog yang jelas, blocking dan kontinuitas yang terjaga — lalu dievaluasi penampilannya.',
  },
]

export function findPublicCourse(slug: string | undefined): PublicCourse | undefined {
  return PUBLIC_COURSES.find((c) => c.slug === slug)
}

export function CoursePublicPage() {
  const { slug } = useParams()
  const idx = PUBLIC_COURSES.findIndex((c) => c.slug === slug)
  const course = idx === -1 ? undefined : PUBLIC_COURSES[idx]
  if (!course) {
    return (
      <div className="page">
        <h1>Course tidak ditemukan</h1>
        <p className="muted">Alamat course yang kamu buka tidak ada di SINEVERSE.</p>
        <p>
          <Link to="/" className="btn btn-primary">
            Lihat semua course
          </Link>
        </p>
      </div>
    )
  }
  const weekLabel = rpsWeekLabel(course.id) ?? `Course ${idx + 1}`
  const img = courseIllustration(course.id)
  const week1Num = idx * 2 + 1
  const week2Num = idx * 2 + 2
  const prev = idx > 0 ? PUBLIC_COURSES[idx - 1] : undefined
  const next = idx < PUBLIC_COURSES.length - 1 ? PUBLIC_COURSES[idx + 1] : undefined
  const others = [prev, next].filter((c): c is PublicCourse => Boolean(c))
  return (
    <div className="page">
      <p>
        <Link to="/">← Semua course</Link>
      </p>
      {img && <img className="jurnal-article-img" src={img} alt="" />}
      <p className="landing-hero-eyebrow" style={{ color: 'var(--film-green)' }}>
        COURSE {idx + 1} DARI 10 · {weekLabel.toUpperCase()} · PEMULA
      </p>
      <h1>{course.title}</h1>
      <p>
        <span className="journal-card-tag">{weekLabel}</span>{' '}
        <span className="journal-card-tag">Pemula</span>{' '}
        <span className="journal-card-tag">11 Lesson</span>{' '}
        <span className="journal-card-tag">Gratis</span>
      </p>
      <p className="muted" style={{ fontSize: '1.05rem' }}>
        {course.desc}
      </p>
      <div className="jurnal-article-body">
        <h3>Yang akan kamu pelajari</h3>
        <p>
          <strong>Pembuka.</strong>
        </p>
        <ol>
          <li>{course.intro}</li>
        </ol>
        <p>
          <strong>Minggu {week1Num}.</strong>
        </p>
        <ol>
          {course.week1.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ol>
        <p>
          <strong>Minggu {week2Num}.</strong>
        </p>
        <ol>
          {course.week2.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ol>
        <h3>Yang akan kamu hasilkan</h3>
        <p>{course.outcome}</p>
        <h3>Penilaian</h3>
        <p>
          Nilai akhir terdiri dari pretest 5%, posttest 15%, tugas mingguan 30%, tugas akhir
          praktik 40%, dan diskusi 10%. Kamu lulus bila mencapai nilai 70 — lalu bisa lanjut ke
          course berikutnya dan, di akhir 20 minggu, meraih sertifikat.
        </p>
      </div>
      <p style={{ marginTop: '1.5rem' }}>
        <Link to="/register" className="btn btn-primary">
          Daftar Gratis
        </Link>{' '}
        <Link to="/akademi/perkenalan">Kenalan dengan Academy →</Link>
      </p>
      {others.length > 0 && (
        <>
          <h2>Course lain</h2>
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
                      {rpsWeekLabel(c.id) ?? `Course ${cIdx + 1}`} · Pemula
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
