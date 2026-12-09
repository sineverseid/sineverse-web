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
      'Dua minggu pertama ini mengubah caramu melihat. Kamu akan belajar membaca gambar seperti bahasa: kenapa satu shot terasa tegang dan shot lain terasa tenang. Dari mengenal kamera, lensa, dan sensor, mengatur cahaya dan fokus sampai ISO dan aperture, sampai memilih jarak dan sudut kamera yang tepat untuk tiap adegan.',
      'Semua langsung dipraktikkan — memotret dengan HP pun bisa — lalu gambarmu dianalisis bersama: apa yang berhasil, dan apa yang bisa dibuat lebih kuat.',
    ],
    outcome:
      'Serangkaian shot yang kamu potret sendiri dengan berbagai jarak kamera, sudut, dan pencahayaan — lengkap dengan analisis visual: kenapa setiap gambar dipilih dan apa yang dirasakannya. Semua latihan bisa dikerjakan dengan HP.',
  },
  {
    slug: 'penulisan-skenario',
    id: '10000000-0000-4000-8000-000000000002',
    title: 'Penulisan Skenario',
    desc: 'Belajar menulis cerita, struktur tiga babak, dan format naskah film.',
    learn: [
      'Cerita yang bagus tidak lahir dari kebetulan — ia dibangun. Di sini kamu belajar menemukan ide dan merumuskannya jadi premis yang tajam, menyusunnya dalam struktur tiga babak yang membuat penonton tidak bisa berhenti menonton, dan menciptakan karakter yang punya tujuan, konflik, dan motivasi yang terasa nyata.',
      'Kamu juga akan menulis dialog yang hidup — yang penting bukan cuma apa yang diucapkan, tapi apa yang tidak diucapkan. Di akhir dua minggu, kamu memegang naskah film pendekmu sendiri, hasil revisi, siap diproduksi.',
    ],
    outcome:
      'Naskah film pendek yang sudah kamu tulis dari ide sampai revisi: logline, sinopsis, karakter dengan konflik dan motivasi yang jelas, dialog dengan subteks, dan format naskah yang benar — siap diproduksi.',
  },
  {
    slug: 'pembuatan-storyboard',
    id: '10000000-0000-4000-8000-000000000003',
    title: 'Pembuatan Storyboard',
    desc: 'Mengubah naskah menjadi gambar panel demi panel sebagai panduan syuting.',
    learn: [
      'Sebelum kamera menyala, film sudah jadi di atas kertas. Kamu akan belajar mengubah naskah menjadi gambar panel demi panel: memilih shot dan angle untuk tiap adegan, menjaga kontinuitas agar cerita mengalir, sampai menyusun shot list dan shooting breakdown yang dipakai kru di lokasi.',
      'Tidak perlu bisa menggambar bagus — yang penting idemu terbaca. Hasilnya: storyboard lengkap dari sebuah skenario, yang kamu presentasikan sendiri di depan kelas.',
    ],
    outcome:
      'Storyboard lengkap dari sebuah skenario — panel demi panel dengan arah kamera dan kontinuitas yang terjaga, plus shot list dan shooting breakdown — siap dipakai sebagai panduan syuting dan dipresentasikan di depan kelas.',
  },
  {
    slug: 'penyutradaraan',
    id: '10000000-0000-4000-8000-000000000004',
    title: 'Penyutradaraan',
    desc: 'Memimpin proses kreatif: mengarahkan pemain, kamera, dan kru di lokasi syuting.',
    learn: [
      'Sutradara adalah orang yang melihat film itu lebih dulu — sebelum ada yang melihatnya. Kamu akan belajar membaca naskah dan mengubahnya jadi visi: konsep visual, suasana, dan emosi yang ingin dirasakan penonton. Lalu memimpinnya: mengarahkan aktor sampai dialognya jujur, mengatur blocking dan pergerakan kamera, memastikan tiap shot nyambung.',
      'Di akhir course, kamu mensimulasikan penyutradaraan satu adegan penuh — dari visi sampai evaluasi.',
    ],
    outcome:
      'Simulasi penyutradaraan satu adegan secara utuh: interpretasi naskah, visi dan konsep visual, blocking, shot plan dan coverage, sampai pengarahan aktor dan kru — lalu dievaluasi hasilnya.',
  },
  {
    slug: 'editing-film',
    id: '10000000-0000-4000-8000-000000000005',
    title: 'Editing Film',
    desc: 'Merangkai gambar dan suara menjadi cerita yang utuh dengan ritme yang tepat.',
    learn: [
      'Film ditulis tiga kali: di naskah, di lokasi syuting, dan di ruang editing — dan potongan terakhir inilah yang menentukan. Kamu akan belajar merangkai gambar jadi cerita: memotong dengan ritme yang tepat, menjaga kontinuitas antar shot, merapikan suara, sampai mewarnai gambar dengan color grading supaya suasananya terasa.',
      'Semua dengan aplikasi gratis di HP. Di akhir dua minggu, film pendekmu sudah jadi — diekspor, siap ditonton.',
    ],
    outcome:
      'Film pendek yang sudah kamu edit sampai final: potongan yang menjaga kontinuitas, transisi dan ritme yang tepat, suara yang dirapikan, warna yang di-grade, dan file ekspor siap ditonton. Cukup HP dan aplikasi editing gratis.',
  },
  {
    slug: 'tata-suara-musik-film',
    id: '10000000-0000-4000-8000-000000000006',
    title: 'Tata Suara & Musik Film',
    desc: 'Merekam, menata, dan memilih suara serta musik untuk memperkuat cerita.',
    learn: [
      'Tutup matamu saat menonton film — separuh ceritanya hilang. Suara adalah setengah dari film: dialog yang jernih, suasana yang terasa, musik yang membuat dada sesak di adegan yang tepat. Kamu akan belajar merekam dialog dengan mikrofon yang benar, menangkap ambience dan room tone, menciptakan efek suara Foley dari benda-benda di sekitarmu, sampai me-mixing semuanya agar seimbang dan sinkron dengan gambar.',
      'Hasilnya: sound design utuh untuk sebuah adegan — dari bisik sampai dentuman.',
    ],
    outcome:
      'Sound design untuk sebuah adegan: dialog yang direkam dan dibersihkan, Foley dan efek suara buatanmu sendiri, musik latar yang memperkuat emosi, dan mixing yang seimbang serta sinkron dengan gambar.',
  },
  {
    slug: 'film-dokumenter',
    id: '10000000-0000-4000-8000-000000000007',
    title: 'Film Dokumenter',
    desc: 'Menceritakan kisah nyata: riset, observasi, dan wawancara di lapangan.',
    learn: [
      'Kisah nyata di sekitarmu lebih dramatis dari fiksi — kalau kamu tahu cara menemukannya. Kamu akan belajar memilih topik dan isu yang layak diceritakan, meriset dan memverifikasi fakta, mewawancarai orang dengan teknik yang membuat mereka terbuka, dan merekam observasi lapangan dengan etis — menghormati izin dan hak subjekmu.',
      'Di akhir course, kamu mempresentasikan film dokumenter pendekmu sendiri, dari kisah nyata yang kamu temukan sendiri.',
    ],
    outcome:
      'Film dokumenter pendek dari kisah nyata di sekitarmu: topik yang diriset dan diverifikasi, wawancara dan observasi lapangan yang etis, sampai film jadi yang kamu presentasikan di depan kelas.',
  },
  {
    slug: 'mengenal-jobdesk-crew-film',
    id: '10000000-0000-4000-8000-000000000008',
    title: 'Mengenal Jobdesk Crew Film',
    desc: 'Mengenal peran dan tanggung jawab setiap kru dalam produksi film.',
    learn: [
      'Film besar tidak dibuat satu orang — ia dibuat oleh kru yang masing-masing tahu persis tugasnya. Kamu akan mengenal semua departemen dalam produksi: siapa yang memegang kamera, siapa yang mengatur cahaya, siapa yang menjaga suara, siapa yang merancang dunia di dalam frame, dan siapa yang memastikan semuanya jalan sesuai jadwal dan anggaran.',
      'Lewat simulasi pembagian jobdesk, kamu merasakan langsung cara kerja lokasi syuting sungguhan — dan menemukan peran yang paling cocok untukmu.',
    ],
    outcome:
      'Peta jobdesk produksi yang kamu kuasai: peran dan tanggung jawab setiap departemen — dari sutradara sampai production design — plus pengalaman simulasi pembagian tugas seperti di lokasi syuting sungguhan.',
  },
  {
    slug: 'produksi-manajemen-film',
    id: '10000000-0000-4000-8000-000000000009',
    title: 'Produksi & Manajemen Film',
    desc: 'Merencanakan jadwal, anggaran, dan logistik produksi film dari awal sampai akhir.',
    learn: [
      'Ide bagus bisa mati di tengah jalan kalau produksinya berantakan. Di sini kamu belajar mengurus film dari balik layar: memecah naskah jadi kebutuhan syuting, menyusun anggaran, membuat jadwal yang realistis, mengurus lokasi dan perizinan, sampai memimpin kru dan menyelesaikan masalah yang muncul di lapangan.',
      'Di akhir dua minggu, kamu memegang rencana produksi lengkap — bekal untuk memimpin produksimu sendiri dari awal sampai akhir.',
    ],
    outcome:
      'Rencana produksi film yang lengkap: breakdown skenario, anggaran, jadwal syuting, urusan lokasi dan perizinan, sampai laporan evaluasi produksi — bekal untuk memimpin produksimu sendiri.',
  },
  {
    slug: 'akting-untuk-kamera',
    id: '10000000-0000-4000-8000-00000000000a',
    title: 'Akting untuk Kamera',
    desc: 'Teknik akting di depan kamera: ekspresi, blocking, dan konsistensi adegan.',
    learn: [
      'Kamera tidak bisa dibohongi — ia menangkap yang palsu dalam sekejap. Kamu akan belajar akting yang jujur di depan kamera: memahami karakter dari dalam, memainkan emosi lewat ekspresi dan bahasa tubuh, mengucapkan dialog dengan artikulasi yang jelas, sampai menjaga konsistensi dari satu take ke take berikutnya.',
      'Termasuk cara menghadapi casting dan audition. Di akhir course, kamu memerankan satu adegan film penuh — dan penampilanmu dievaluasi seperti di produksi sungguhan.',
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
        {course.learn.map((p) => (
          <p key={p.slice(0, 24)}>{p}</p>
        ))}
        <h3>Yang akan kamu hasilkan</h3>
        <p>{course.outcome}</p>
        <h3>Penilaian</h3>
        <p>
          Nilai akhir terdiri dari pretest 5%, posttest 15%, tugas mingguan 30%, tugas akhir
          praktik 40%, dan diskusi 10%. Kamu lulus bila mencapai nilai 70 — lalu bisa lanjut ke
          course berikutnya dan, di akhir 20 minggu, meraih sertifikat.
        </p>
      </div>
      <div className="course-cta">
        <h3>Siap membuat filmmu sendiri?</h3>
        <p>
          {course.title} terbuka untuk semua pelajar SMA/SMK — tanpa biaya, tanpa pengalaman
          sebelumnya. Daftar gratis sekarang dan mulai belajar minggu ini.
        </p>
        <Link to="/register" className="btn btn-primary">
          Daftar Gratis
        </Link>
      </div>
      <p style={{ marginTop: '1rem' }}>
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
