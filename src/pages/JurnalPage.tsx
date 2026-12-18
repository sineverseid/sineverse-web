// SINEVERSE — Jurnal publik "Catatan dari SINEVERSE" (9 Des 2026).
//
// Artikel di bawah DIADAPTASI dari materi Pustaka SINEVERSE
// (library_items di supabase/seed-from-artifact.sql). Isi artikel disalin
// dari materi tersebut — bukan karangan. Tamu tidak bisa membaca tabel
// library_items (RLS: select hanya untuk authenticated, migrasi 006),
// jadi artikel Panduan/Bacaan disajikan statis di sini dan bisa dibaca
// tanpa login. Entri kategori Glosarium TIDAK tampil di Jurnal publik
// (perintah Founder 18 Des 2026): glosarium hanya untuk pengguna yang
// sudah punya akun, dijangkau dari menu akun (/profil → Glosarium,
// rute /glosarium yang dilindungi ProtectedRoute).
//
// Bila materi pustaka diperbarui, perbarui juga salinan di file ini.
// Artikel baru: tambah entri ke JURNAL_ARTICLES + kartu di HomePage.tsx
// (JOURNAL_ITEMS) bila ingin tampil di landing.
import { Link, useParams } from 'react-router-dom'
import '../index-homepage.css'

export interface JurnalArticle {
  slug: string
  title: string
  category: string
  img: string
  excerpt: string
  body: string
  source?: string
  date?: string
  author?: string
  abstract?: string
  keywords?: string
}

export const JURNAL_ARTICLES: JurnalArticle[] = [
  {
    slug: 'cara-membuat-film-pendek-untuk-pelajar',
    title: 'Cara Membuat Film Pendek untuk Pelajar: Dari Ide sampai Tayang',
    category: 'Panduan',
    img: './home-hero-shoot.webp',
    excerpt:
      'Film pendek pertamamu tidak butuh kamera mahal. Cukup HP, ide yang sederhana, dan langkah yang rapi. Ini panduan praktisnya, dari ide sampai film siap ditonton.',
    source:
      'Ditulis untuk Jurnal SINEVERSE, platform belajar film gratis untuk pelajar Indonesia. Pendaftaran dibuka 1 Januari 2027, saat ini daftar tunggu.',
    date: '18 Desember 2026',
    author: 'Redaksi SINEVERSE',
    abstract:
      'Banyak pelajar menunda membuat film karena merasa peralatan yang dimiliki kurang memadai. Artikel panduan ini menunjukkan bahwa film pendek yang baik lahir dari cerita yang jelas, bukan dari kamera mahal, dan bahwa telepon genggam yang dipakai sehari-hari sudah cukup untuk menyelesaikan film pertama. Pembahasan disusun dalam sepuluh langkah praktis, mulai dari menulis ide dalam satu kalimat, menentukan akhir cerita, menyusun naskah dan daftar adegan, meminta izin, menyiapkan perangkat, syuting dengan cahaya yang tersedia, merekam suara, menyunting, hingga menonton ulang dan menayangkan karya. Artikel ini juga menguraikan tiga kesalahan yang paling sering terjadi pada pembuat film pemula, yaitu cerita yang terlalu besar, dialog yang menjelaskan semuanya, dan karya yang tidak diselesaikan. Dengan target durasi satu sampai lima menit, pelajar diajak memilih adegan yang benar-benar penting dan menyelesaikan film pertamanya sebagai fondasi belajar berikutnya.',
    keywords:
      'film pendek pelajar; belajar film; sinematografi dasar; film dengan HP; Sineas Cilik; Sineas Muda',
    body: `## Mulai dari yang kamu punya

Banyak pelajar menunda membuat film karena merasa alatnya kurang. Padahal film pendek yang bagus lahir dari cerita yang jelas, bukan dari kamera mahal. HP yang kamu pegang setiap hari sudah cukup untuk film pertamamu. Yang kamu butuhkan hanya ide sederhana, waktu beberapa jam, dan keberanian menyelesaikan.

Targetkan film berdurasi **1 sampai 5 menit**. Pendek itu bukan kekurangan. Film pendek memaksamu memilih adegan yang benar-benar penting.

## 10 langkah membuat film pendek dengan HP

1. **Tulis ide dalam satu kalimat.** Contoh: "Seorang siswa berani tampil di depan kelas setelah menemukan catatan lama ayahnya." Kalau idemu belum bisa ditulis dalam satu kalimat, sederhanakan dulu.
2. **Tentukan akhir cerita lebih dulu.** Penonton harus tahu perubahan apa yang terjadi. Tokohmu berani, memaafkan, atau memahami sesuatu yang sebelumnya tidak ia pahami.
3. **Buat naskah pendek.** Untuk film 3 menit, naskah sekitar 2 sampai 3 halaman sudah cukup. Tulis dialog seperlunya, biarkan gambar yang bercerita.
4. **Buat daftar adegan.** Tulis lokasi, tokoh, dan kebutuhan tiap adegan. Pilih lokasi yang dekat dan aman, misalnya rumah, sekolah, atau taman dekat rumah.
5. **Minta izin.** Izin orang tua untuk syuting, izin pemilik lokasi, dan izin orang yang wajahnya tampil di film. Langkah kecil ini membuat filmmu aman ditayangkan.
6. **Siapkan HP.** Bersihkan lensa, kosongkan ruang penyimpanan, isi baterai penuh, dan aktifkan mode pesawat agar rekaman tidak terganggu telepon masuk.
7. **Syuting dengan cahaya yang ada.** Dekat jendela pada siang hari adalah pencahayaan gratis terbaik. Hindari merekam melawan cahaya terang kecuali memang itu gaya yang kamu mau.
8. **Rekam suara sedekat mungkin.** Suara yang jelas lebih penting daripada gambar yang tajam. Rekam di tempat tenang dan dekatkan HP ke tokoh yang berbicara.
9. **Edit dengan sederhana.** Potong bagian yang tidak perlu, susun adegan sesuai naskah, tambahkan judul dan kredit nama. Musik gunakan yang bebas lisensi atau buat sendiri.
10. **Tonton ulang dan tayangkan.** Tonton filmmu dari awal sampai akhir tanpa berhenti. Perbaiki bagian yang membingungkan, lalu tayangkan untuk keluarga, teman, atau komunitas film sekolahmu.

## Tiga kesalahan yang sering terjadi

**Cerita terlalu besar.** Perang, kota hancur, dan sepuluh tokoh sekaligus sulit dibuat dengan HP. Cerita kecil yang selesai selalu lebih baik daripada cerita besar yang berhenti di tengah.

**Dialog menjelaskan semuanya.** Film adalah gambar bergerak. Tunjukkan tokoh yang gugup lewat tangan yang gemetar, bukan lewat dialog "aku gugup".

**Tidak selesai.** Film pertama tidak harus sempurna. Film yang selesai mengajarkan jauh lebih banyak daripada film sempurna yang hanya ada di kepala.

## Setelah film pertamamu jadi

Catat apa yang berhasil dan apa yang ingin kamu perbaiki. Lalu buat film kedua dengan satu tantangan baru, misalnya tanpa dialog, satu lokasi saja, atau satu pengambilan gambar panjang.

Di SINEVERSE, pelajar SMP belajar lewat Sineas Cilik dengan film solo di rumah, dan pelajar SMA/SMK belajar lewat Sineas Muda dengan sepuluh course dari dasar sinematografi sampai akting untuk kamera. Keduanya gratis dan dibimbing Mentor Sineas. Pendaftaran dibuka 1 Januari 2027, jadi kamu bisa ikut daftar tunggu dari sekarang.`,
  },
  {
    slug: 'ekskul-film-di-sekolah',
    title: 'Ekskul Film di Sekolah: Cara Memulai dan Mengelolanya',
    category: 'Panduan',
    img: './home-hero-film-crew.webp',
    excerpt:
      'Ekskul film bisa dimulai dari kelompok kecil, satu guru pembina, dan HP yang sudah dimiliki anggota. Ini delapan langkah memulainya dan cara mengelolanya agar tetap hidup satu semester.',
    source:
      'Ditulis untuk Jurnal SINEVERSE, platform belajar film gratis untuk pelajar Indonesia. Pendaftaran dibuka 1 Januari 2027, saat ini daftar tunggu.',
    date: '19 Desember 2026',
    author: 'Redaksi SINEVERSE',
    abstract:
      'Ekskul film sering tertunda karena sekolah merasa belum punya kamera, ruangan khusus, atau guru yang ahli film. Artikel panduan ini menunjukkan bahwa ekskul film dapat dimulai dari kelompok kecil pelajar, satu guru pembina, dan telepon genggam yang sudah dimiliki anggota, selama jadwalnya jelas, aturannya aman, dan karya kecilnya selesai. Pembahasan disusun dalam delapan langkah memulai, mulai dari mencari teman dan guru pembina, menyampaikan usulan sederhana, menentukan jadwal tetap, membagi peran secara bergilir, membuat aturan aman dan izin sejak awal, memulai dari film sangat pendek, memakai alat yang ada, hingga menayangkan karya dan memberi masukan. Artikel ini juga menguraikan pengelolaan satu semester, pengarsipan, beban anggota, pelibatan orang tua, evaluasi tanpa menjatuhkan, serta tiga kesalahan yang sering terjadi. Pelajar SMP dan SMA/SMK diajak memperkuat dasar lewat Sineas Cilik dan Sineas Muda di SINEVERSE.',
    keywords:
      'ekskul film; ekstrakurikuler film sekolah; belajar film; film pelajar; Sineas Cilik; Sineas Muda',
    body: `## Mulai dari kelompok kecil, bukan peralatan mahal

Ekskul film sering tertunda karena sekolah merasa belum punya kamera, ruangan khusus, atau guru yang ahli film. Padahal ekskul film bisa dimulai dari kelompok kecil pelajar yang mau belajar bercerita dengan gambar, satu guru pembina, dan HP yang sudah dimiliki anggota. Peralatan dapat menyusul. Yang paling penting di awal adalah jadwal yang jelas, aturan yang aman, dan karya kecil yang selesai.

Ekskul film bukan hanya tempat membuat video untuk acara sekolah. Di dalamnya pelajar belajar menulis cerita, bekerja sama, mengatur waktu, menghargai izin orang lain, dan menerima masukan. Guru juga tidak harus menjadi sineas profesional. Tugas pembina adalah menjaga arah, keselamatan, dan keberlanjutan kegiatan.

## Delapan langkah memulai ekskul film

1. **Cari teman dan guru pembina.** Mulailah dari lima sampai sepuluh pelajar yang benar-benar berminat. Ajak satu guru menjadi pembina agar kegiatan diakui sekolah dan ada orang dewasa yang bertanggung jawab.
2. **Sampaikan usulan sederhana.** Tulis tujuan, jadwal, tempat, jumlah anggota, dan rencana karya pertama dalam satu halaman. Usulan yang ringkas lebih mudah dipahami kepala sekolah dan orang tua.
3. **Tentukan jadwal tetap.** Misalnya satu kali seminggu selama 60 sampai 90 menit setelah jam pelajaran. Jadwal yang tetap lebih baik daripada pertemuan panjang yang jarang terjadi.
4. **Bagi peran bergilir.** Ketua, penulis, juru kamera, pemeran, penyunting, dan penata suara dapat berganti setiap proyek. Dengan begitu semua anggota belajar, bukan hanya yang sudah bisa.
5. **Buat aturan aman sejak awal.** Minta izin orang tua, izin pemilik lokasi, dan izin orang yang wajahnya tampil. Jangan merekam di tempat pribadi, jangan memaksa teman tampil, dan jangan menyebarkan karya tanpa izin.
6. **Mulai dari film sangat pendek.** Film satu sampai tiga menit tentang kehidupan sekolah sudah cukup untuk proyek pertama. Cerita kecil yang selesai mengajarkan lebih banyak daripada rencana besar yang berhenti.
7. **Pakai alat yang ada.** HP, cahaya jendela, dan ruangan yang tenang sudah bisa dipakai belajar. Catat kebutuhan alat berdasarkan pengalaman proyek, bukan berdasarkan keinginan.
8. **Tayangkan dan beri masukan.** Putar karya untuk anggota dan guru pembina. Bahas yang berhasil lebih dulu, lalu satu hal yang bisa diperbaiki pada proyek berikutnya.

## Mengelola ekskul agar tetap hidup

**Buat program satu semester.** Bagi kegiatan menjadi tahap belajar dasar, latihan pendek, produksi, dan pemutaran karya. Setiap pertemuan punya tujuan kecil, misalnya menulis ide satu kalimat, berlatih ukuran gambar, merekam suara yang jelas, atau menyunting satu adegan.

**Simpan arsip dengan rapi.** Naskah, daftar anggota, izin tampil, dan file karya sebaiknya disimpan dalam satu folder yang hanya diakses pembina dan pengurus. Beri nama file yang jelas agar karya lama mudah ditemukan dan tidak tertukar.

**Jaga beban anggota.** Ekskul tidak boleh mengganggu pelajaran dan istirahat. Batasi proyek besar, misalnya satu film utama dalam satu semester, diselingi latihan ringan. Anggota yang sedang ujian boleh beristirahat tanpa dihukum.

**Libatkan orang tua dan sekolah.** Sampaikan jadwal, lokasi syuting, dan rencana penayangan kepada orang tua. Jika karya akan ditayangkan di luar sekolah atau diunggah ke internet, izinnya harus jelas dan terpisah dari izin mengikuti ekskul.

**Evaluasi tanpa menjatuhkan.** Masukan diarahkan pada karya, bukan pada orangnya. Gunakan urutan sederhana: sebutkan bagian yang berhasil, jelaskan bagian yang membingungkan, lalu usulkan perbaikan yang bisa dicoba.

## Tiga kesalahan yang sering terjadi

**Menunggu alat lengkap.** Kamera bagus tidak otomatis membuat cerita bagus. Mulailah dengan HP dan selesaikan karya pertama.

**Satu orang mengerjakan semuanya.** Jika ketua selalu menulis, merekam, dan menyunting, anggota lain tidak belajar dan ekskul mudah berhenti ketika ketua lulus.

**Lupa izin dan keselamatan.** Syuting di jalan, merekam orang tanpa izin, atau mengunggah wajah teman tanpa persetujuan dapat merugikan orang lain. Izin adalah bagian dari belajar film, bukan urusan tambahan.

## Penutup: karya kecil yang selesai

Ekskul film yang baik tidak diukur dari mahalnya alat, tetapi dari anggota yang berani bercerita, bekerja sama, dan menyelesaikan karya dengan aman. Mulailah kecil, jadwalkan dengan tetap, bagi peran secara bergilir, dan rayakan setiap film yang selesai.

Pelajar SMP dapat memperkuat dasar lewat Sineas Cilik di SINEVERSE, termasuk membuat film solo di rumah dengan bimbingan Mentor Sineas. Pelajar SMA/SMK dapat belajar lebih jauh lewat Sineas Muda, dari dasar sinematografi, penulisan skenario, penyutradaraan, editing, sampai akting untuk kamera. Keduanya gratis. Pendaftaran dibuka 1 Januari 2027, dan daftar tunggu dapat diikuti dari halaman Sineas Cilik atau Sineas Muda.`,
  },
  {
    slug: 'shot-size-els-sampai-ecu',
    title: 'Shot Size: ELS sampai ECU',
    category: 'Glosarium',
    img: './illustrations/library-shot-size.jpg',
    excerpt:
      'Shot size adalah seberapa besar subjek tampak di dalam frame. Pilihan shot size menentukan apa yang dirasakan penonton: jarak emosional, informasi ruang, dan titik perhatian.',
    body: `## Mengapa shot size penting

Shot size adalah seberapa besar subjek tampak di dalam frame. Pilihan shot size menentukan apa yang dirasakan penonton: jarak emosional, informasi ruang, dan titik perhatian. Berikut tangga shot size dari yang terlebar sampai terketat, beserta fungsi dan contoh pemakaiannya dalam produksi pelajar.

## Extreme Long Shot (ELS)

Subjek sangat kecil atau bahkan tidak tampak; yang berbicara adalah tempatnya. Fungsi: establishing shot (memperkenalkan lokasi dan skala), menunjukkan kesendirian atau keterasingan tokoh. Contoh: seorang siswa tampak kecil di lapangan sekolah yang kosong sepulang jam pelajaran.

## Long Shot (LS / Wide Shot)

Seluruh tubuh subjek terlihat dari kepala sampai kaki, masih dengan ruang lingkungan yang lega. Fungsi: menunjukkan hubungan tokoh dengan tempatnya dan membuka adegan. Contoh: tokoh masuk gerbang sekolah dan berjalan menuju kamera.

## Medium Long Shot (MLS)

Subjek terpotong kira-kira sebatas lutut ke atas (sering disebut American shot). Fungsi: transisi antara konteks ruang dan ekspresi; nyaman untuk tokoh yang berjalan sambil berbicara.

## Medium Shot (MS)

Subjek terpotong sebatas pinggang ke atas. Fungsi: shot kerja untuk dialog — gestur tangan dan ekspresi masih sama-sama terbaca. Contoh: dua siswa mengobrol di meja kantin.

## Medium Close Up (MCU)

Subjek terpotong sebatas dada ke atas. Fungsi: dialog yang lebih intim; latar mulai tidak penting. Penonton mulai membaca emosi, bukan lagi situasi.

## Close Up (CU)

Wajah atau satu objek mengisi sebagian besar frame. Fungsi: puncak emosi, reaksi, dan detail penting cerita (tangan gemetar, layar HP, kunci di atas meja). Contoh: wajah tokoh yang baru membaca pesan mengejutkan.

## Extreme Close Up (ECU)

Hanya sebagian kecil subjek: mata, bibir, ujung jari, angka pada jam. Fungsi: tekanan maksimum dan detail yang tidak boleh terlewat. Pakai hemat — ECU yang terlalu sering kehilangan dayanya.

## Latihan cepat

Ambil satu kalimat cerita, misalnya "Rani akhirnya berani masuk ruang OSIS sendirian." Rekam kalimat itu dalam lima shot size berbeda (ELS, LS, MS, CU, ECU) tanpa mengubah dialog. Putar berurutan dan diskusikan: versi mana yang paling bercerita, dan kenapa?`,
  },
  {
    slug: 'aturan-180-derajat-rule-of-thirds',
    title: 'Aturan 180 Derajat & Rule of Thirds',
    category: 'Glosarium',
    img: './illustrations/library-180-derajat.jpg',
    excerpt:
      'Saat dua tokoh berinteraksi, ada garis imajiner yang menghubungkan keduanya — disebut sumbu aksi atau axis line. Kamera harus tetap berada di satu sisi garis itu selama satu rangkaian adegan.',
    body: `## Aturan 180 derajat (axis line)

Saat dua tokoh berinteraksi, ada garis imajiner yang menghubungkan keduanya — disebut sumbu aksi atau axis line. Kamera harus tetap berada di satu sisi garis itu selama satu rangkaian adegan. Hasilnya: tokoh A selalu menatap ke kanan dan tokoh B selalu menatap ke kiri di layar, sehingga penonton tidak bingung siapa menghadap ke mana.

## Apa yang terjadi kalau dilanggar

Melintasi garis (crossing the line) membuat arah tatap dan posisi tokoh tampak bertukar tempat secara tiba-tiba. Penonton merasakan "ada yang salah" walaupun tidak bisa menjelaskan apa. Pelanggaran yang disengaja memang ada (misalnya untuk menunjukkan kebingungan tokoh), tetapi untuk produksi pelajar, kuasai dulu aturannya sebelum melanggarnya dengan alasan.

## Cara menjaganya di lokasi

1. Tentukan sumbu aksi sebelum kamera dipasang: berdiri di antara dua tokoh, tarik garis lurus di antara mereka.
2. Gambar denah sederhana (peta blocking) dan tandai area kamera yang aman — setengah lingkaran di satu sisi garis.
3. Rekam satu master shot lebar sebagai jangkar; semua shot berikutnya mengacu padanya.
4. Kalau memang harus pindah sisi, lakukan dengan gerakan kamera yang terlihat (dolly/tracking melewati garis di dalam satu shot) atau sisipkan shot netral tepat di atas garis.

## Rule of thirds

Bagi frame menjadi sembilan kotak sama besar dengan dua garis vertikal dan dua garis horizontal. Letakkan subjek atau titik penting pada garis dan titik potongnya, bukan selalu di tengah. Mata tokoh pada shot dialog biasanya diletakkan di garis horizontal atas, dan ruang kosong (lead room) disisakan di arah tatapan atau arah gerak tokoh.

## Menggabungkan keduanya

Rule of thirds mengatur komposisi di dalam satu frame; aturan 180 derajat mengatur konsistensi antar-frame. Adegan dialog yang rapi biasanya memakai keduanya sekaligus: kamera tetap di satu sisi sumbu, tokoh A duduk di sepertiga kiri menatap kanan, tokoh B di sepertiga kanan menatap kiri — arah tatap bertemu, komposisi seimbang, dan penonton bisa fokus ke akting, bukan menebak ruang.`,
  },
  {
    slug: 'membaca-film-pengantar-analisis-visual',
    title: 'Membaca Film: Pengantar Analisis Visual',
    category: 'Bacaan',
    img: './illustrations/library-membaca-film.jpg',
    excerpt:
      'Daftar bacaan pengantar untuk mulai membaca film sebagai bahasa visual, bukan sekadar cerita. Baca berurutan dari nomor 1; setiap buku membangun buku berikutnya.',
    body: `## Cara memakai daftar ini

Daftar bacaan pengantar untuk mulai membaca film sebagai bahasa visual, bukan sekadar cerita. Semua judul tersedia melalui perpustakaan sekolah, perpustakaan umum, atau toko buku resmi — pinjam atau beli dari sumber resmi, sesuai catatan lisensi pada kartu item ini. Baca berurutan dari nomor 1; setiap buku membangun buku berikutnya.

## 1. Film Art: An Introduction — David Bordwell, Kristin Thompson, & Jeff Smith

Buku fondasi analisis film yang dipakai di banyak sekolah dan kampus film dunia. Membahas empat unsur bentuk film secara sistematis: mise-en-scène, sinematografi, penyuntingan, dan suara — lengkap dengan contoh frame dan latihan analisis di akhir bab. Mulai dari bab mise-en-scène dan sinematografi bila kamu sedang mengambil kursus kamera.

## 2. The Visual Story — Bruce Block

Menjelaskan komponen visual yang bisa dikendalikan pembuat film: ruang, garis, bentuk, nada (tone), warna, gerakan, dan ritme — serta bagaimana intensitas setiap komponen membangun emosi penonton. Sangat berguna untuk merancang tampilan film pendek sebelum syuting, bukan memperbaikinya sesudahnya.

## 3. Film Directing Shot by Shot — Steven D. Katz

Panduan visualisasi bagi sutradara: mengubah naskah menjadi storyboard, denah kamera, dan daftar shot. Pasangan praktik yang tepat untuk template shot list di Library ini — baca bab visualisasi, lalu terapkan langsung pada naskah proyekmu.

## 4. In the Blink of an Eye — Walter Murch

Esai pendek dan padat dari editor film legendaris tentang mengapa sebuah cut berhasil atau gagal. Murch menawarkan "Rule of Six" — urutan prioritas alasan memotong gambar, dengan emosi penonton di peringkat pertama, jauh di atas kontinuitas teknis. Bacaan satu-dua malam yang mengubah cara editor pelajar mengambil keputusan.

## 5. The Filmmaker's Handbook — Steven Ascher & Edward Pincus

Referensi teknis menyeluruh: kamera, pencahayaan, suara, sampai pascaproduksi dan distribusi. Bukan buku yang dibaca dari awal sampai akhir — jadikan kamus produksi: buka bab yang relevan setiap kali timmu menghadapi masalah teknis baru di lokasi.

## Langkah lanjutan

Setelah satu buku selesai, tulis ulasan bacaan 300–500 kata di komunitas SINEVERSE: satu konsep utama, satu contoh penerapannya pada film yang pernah kamu tonton, dan satu hal yang ingin kamu coba di proyek berikutnya. Bacaan yang dibagikan menjadi jauh lebih melekat daripada bacaan yang disimpan sendiri.`,
  },
]

// Pemisahan publik vs akun (18 Des 2026): Jurnal publik hanya Panduan/
// Bacaan; Glosarium khusus pengguna login lewat menu akun.
export const JURNAL_PUBLIK: JurnalArticle[] = JURNAL_ARTICLES.filter(
  (a) => a.category !== 'Glosarium',
)
export const GLOSARIUM_ARTICLES: JurnalArticle[] = JURNAL_ARTICLES.filter(
  (a) => a.category === 'Glosarium',
)

// Perender markdown minimal untuk isi artikel di atas: heading ##, daftar
// bernomor "1. ", paragraf, dan **tebal**. Tidak memakai pustaka luar.
function renderInline(text: string, keyPrefix: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={`${keyPrefix}-${i}`}>{part.slice(2, -2)}</strong>
    }
    return <span key={`${keyPrefix}-${i}`}>{part}</span>
  })
}

function renderBody(body: string) {
  const lines = body.split('\n')
  const nodes: React.ReactNode[] = []
  let list: string[] = []
  let headingNo = 0
  const flushList = (key: string) => {
    if (list.length > 0) {
      nodes.push(
        <div key={key} className="jurnal-table-wrap">
          <table className="jurnal-table">
            <thead>
              <tr>
                <th>No</th>
                <th>Langkah</th>
                <th>Penjelasan</th>
              </tr>
            </thead>
            <tbody>
              {list.map((item, i) => {
                const m = item.match(/^\*\*([^*]+)\*\*\s*(.*)$/)
                return (
                  <tr key={i}>
                    <td className="jurnal-table-no">{i + 1}</td>
                    <td className="jurnal-table-title">{m ? m[1].replace(/\.$/, '') : ''}</td>
                    <td>{renderInline(m ? m[2] : item, `${key}-${i}`)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>,
      )
      list = []
    }
  }
  lines.forEach((line, idx) => {
    const trimmed = line.trim()
    if (trimmed.startsWith('## ')) {
      flushList(`list-${idx}`)
      headingNo += 1
      nodes.push(
        <h3 key={idx} className="jurnal-heading">
          {headingNo}. {trimmed.slice(3)}
        </h3>,
      )
    } else if (/^\d+\.\s/.test(trimmed)) {
      list.push(trimmed.replace(/^\d+\.\s/, ''))
    } else if (trimmed === '') {
      flushList(`list-${idx}`)
    } else {
      flushList(`list-${idx}`)
      nodes.push(<p key={idx}>{renderInline(trimmed, `p-${idx}`)}</p>)
    }
  })
  flushList('list-end')
  return nodes
}

function ArticleCards({
  articles,
  basePath,
}: {
  articles: JurnalArticle[]
  basePath: string
}) {
  return (
    <div className="journal-grid">
      {articles.map((a) => (
        <Link key={a.slug} to={`${basePath}/${a.slug}`} className="journal-card">
          <img className="journal-card-img" src={a.img} alt="" loading="lazy" />
          <span className="journal-card-body">
            <span className="journal-card-tag">{a.category}</span>
            <span className="journal-card-title">{a.title}</span>
            <span className="journal-card-excerpt">{a.excerpt}</span>
            <span className="journal-card-more">Baca →</span>
          </span>
        </Link>
      ))}
    </div>
  )
}

export function JurnalPage() {
  return (
    <div className="page">
      <p className="landing-hero-eyebrow" style={{ color: 'var(--film-green)' }}>
        CATATAN DARI SINEVERSE
      </p>
      <h1>Jurnal</h1>
      <p className="muted">
        Panduan dan bacaan dari materi belajar SINEVERSE — bisa dibaca gratis, tanpa perlu
        daftar.
      </p>
      <ArticleCards articles={JURNAL_PUBLIK} basePath="/jurnal" />
      <p className="landing-section-more">
        <Link to="/">← Kembali ke Beranda</Link>
      </p>
    </div>
  )
}

// Glosarium khusus pengguna yang sudah punya akun (18 Des 2026): dijangkau
// dari menu akun (/profil), rutenya dilindungi ProtectedRoute di App.tsx.
export function GlosariumPage() {
  return (
    <div className="page">
      <p className="landing-hero-eyebrow" style={{ color: 'var(--film-green)' }}>
        MENU AKUN
      </p>
      <h1>Glosarium</h1>
      <p className="muted">
        Istilah pembuatan film untuk anggota SINEVERSE. Buka saat belajar atau sebelum syuting,
        supaya bahasa di lokasi dan di kelas sama.
      </p>
      <ArticleCards articles={GLOSARIUM_ARTICLES} basePath="/glosarium" />
      <p className="landing-section-more">
        <Link to="/profil">← Kembali ke Profil</Link>
      </p>
    </div>
  )
}

function ArticleDetailPage({
  articles,
  basePath,
  backLabel,
  notFoundText,
  showNotes,
}: {
  articles: JurnalArticle[]
  basePath: string
  backLabel: string
  notFoundText: string
  showNotes: boolean
}) {
  const { slug } = useParams()
  const article = articles.find((a) => a.slug === slug)
  if (!article) {
    return (
      <div className="page">
        <h1>Artikel tidak ditemukan</h1>
        <p className="muted">{notFoundText}</p>
        <p>
          <Link to={basePath} className="btn btn-primary">
            {backLabel}
          </Link>
        </p>
      </div>
    )
  }
  const others = articles.filter((a) => a.slug !== article.slug)
  return (
    <div className="page">
      <p>
        <Link to={basePath}>← {backLabel}</Link>
      </p>
      <div className="jurnal-kop">
        <span className="jurnal-kop-nama">
          SINEVERSE <span className="jurnal-kop-jurnal">J U R N A L</span>
        </span>
        <span className="jurnal-kop-kanan">
          Platform Belajar Film
          <br />
          untuk Pelajar Indonesia
        </span>
      </div>
      <p className="jurnal-meta">
        Jurnal SINEVERSE &middot; Kategori: {article.category}
        {article.date ? <> &middot; {article.date}</> : null} &middot; sineverse.online
      </p>
      <h1 className="jurnal-title">{article.title}</h1>
      <p className="jurnal-author">{article.author ?? 'Redaksi SINEVERSE'}</p>
      <p className="jurnal-affiliation">
        SINEVERSE &mdash; Your World of Filmmaking &middot; admin@sineverse.online
      </p>
      <img className="jurnal-article-img" src={article.img} alt="" />
      {article.abstract ? (
        <div className="jurnal-abstract">
          <p className="jurnal-abstract-label">A B S T R A K</p>
          <p>{article.abstract}</p>
          {article.keywords ? (
            <p>
              <strong>Kata kunci:</strong> <em>{article.keywords}</em>
            </p>
          ) : null}
        </div>
      ) : null}
      <div className="jurnal-article-body">{renderBody(article.body)}</div>
      <p className="muted jurnal-article-source">
        {article.source ??
          'Diadaptasi dari materi Pustaka SINEVERSE. Anggota SINEVERSE bisa membaca materi pustaka lengkap setelah masuk.'}
      </p>
      {showNotes ? (
        <div className="jurnal-notes">
          <p className="jurnal-notes-title">Catatan Tautan</p>
          <p>
            [1] Sineas Cilik untuk pelajar SMP:{' '}
            <Link to="/sineas-cilik">https://sineverse.online/#/sineas-cilik</Link>
          </p>
          <p>
            [2] Sineas Muda untuk pelajar SMA/SMK:{' '}
            <Link to="/sineas-muda">https://sineverse.online/#/sineas-muda</Link>
          </p>
          <p>
            [3] Legalitas SINEVERSE:{' '}
            <Link to="/legalitas">https://sineverse.online/#/legalitas</Link>
          </p>
          <p>
            Pendaftaran dibuka 1 Januari 2027. Ikut daftar tunggu dari halaman Sineas Cilik atau
            Sineas Muda.
          </p>
        </div>
      ) : null}
      {others.length > 0 ? (
        <>
          <h2>Baca juga</h2>
          <ArticleCards articles={others} basePath={basePath} />
        </>
      ) : null}
    </div>
  )
}

export function JurnalArticlePage() {
  return (
    <ArticleDetailPage
      articles={JURNAL_PUBLIK}
      basePath="/jurnal"
      backLabel="Semua catatan"
      notFoundText="Alamat jurnal yang kamu buka tidak ada di SINEVERSE."
      showNotes
    />
  )
}

export function GlosariumArticlePage() {
  return (
    <ArticleDetailPage
      articles={GLOSARIUM_ARTICLES}
      basePath="/glosarium"
      backLabel="Semua glosarium"
      notFoundText="Alamat glosarium yang kamu buka tidak ada di SINEVERSE."
      showNotes={false}
    />
  )
}
