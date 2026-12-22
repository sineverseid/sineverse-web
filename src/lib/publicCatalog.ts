// Katalog publik SINEVERSE untuk tamu (audit UI/UX 22 Des 2026):
// judul + ringkasan singkat saja, tanpa membuka materi terkunci.
// Judul kursus sama dengan seed kurikulum Sineas Muda; judul Pustaka
// sama dengan library_items (Bacaan 10 + Glosarium 2 + Template 13).
// Bila kurikulum/Pustaka berubah, perbarui daftar ini juga.
export const PUBLIC_COURSES: { slug: string; title: string; desc: string }[] = [
  { slug: 'dasar-sinematografi', title: 'Dasar Sinematografi', desc: 'Kamera, komposisi, pencahayaan, bahasa visual.' },
  { slug: 'penulisan-skenario', title: 'Penulisan Skenario', desc: 'Cerita, struktur tiga babak, format naskah.' },
  { slug: 'pembuatan-storyboard', title: 'Pembuatan Storyboard', desc: 'Naskah jadi panel gambar panduan syuting.' },
  { slug: 'penyutradaraan', title: 'Penyutradaraan', desc: 'Mengarahkan pemain, kamera, dan kru.' },
  { slug: 'editing-film', title: 'Editing Film', desc: 'Merangkai gambar dan suara jadi cerita utuh.' },
  { slug: 'tata-suara-musik-film', title: 'Tata Suara & Musik Film', desc: 'Suara dan musik yang memperkuat cerita.' },
  { slug: 'film-dokumenter', title: 'Film Dokumenter', desc: 'Kisah nyata: riset, observasi, wawancara.' },
  { slug: 'mengenal-jobdesk-crew-film', title: 'Mengenal Jobdesk Crew Film', desc: 'Peran dan tanggung jawab tiap kru.' },
  { slug: 'produksi-manajemen-film', title: 'Produksi & Manajemen Film', desc: 'Jadwal, anggaran, dan logistik produksi.' },
  { slug: 'akting-untuk-kamera', title: 'Akting untuk Kamera', desc: 'Ekspresi, blocking, konsistensi adegan.' },
]

export const PUBLIC_LIBRARY: { group: string; note: string; titles: string[] }[] = [
  {
    group: 'Bacaan',
    note: '10 bacaan dasar perfilman.',
    titles: [
      'Dasar Sinematografi dengan HP',
      'Menulis Naskah Film Pendek',
      'Storyboard untuk Pemula',
      'Penyutradaraan Film Pelajar',
      'Editing Film di HP',
      'Tata Suara dan Musik Film',
      'Akting untuk Kamera',
      'Film Dokumenter Sekolah',
      'Jobdesk Kru dan Produksi Film',
      'Portofolio Sineas Pelajar',
    ],
  },
  {
    group: 'Glosarium',
    note: 'Istilah film, dijelaskan singkat.',
    titles: ['Aturan 180 Derajat & Rule of Thirds', 'Shot Size — ELS sampai ECU'],
  },
  {
    group: 'Template',
    note: '13 template produksi siap pakai.',
    titles: [
      'Budget Produksi',
      'Call Sheet',
      'Script Breakdown',
      'Shot List',
      'Continuity Sheet',
      'Sound Report',
      'Storyboard',
      'Casting Sheet',
      'Talent Release Tanpa Fee',
      'Location Release',
      'Music Release',
      'Surat Perjanjian Pemeran Utama',
      'Talent Release Extras dengan Fee',
    ],
  },
]
