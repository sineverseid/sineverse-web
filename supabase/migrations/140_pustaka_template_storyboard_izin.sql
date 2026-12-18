-- 140: Pustaka rapi (19 Des 2026) — tambah Template Storyboard dan
-- Formulir Izin Tampil & Lokasi (bergambar), pangkas isi item lama
-- jadi ringkas dan scannable. Dasar hukum/atribusi tidak diubah.

insert into public.library_items (id, title, category, body, source_url, legal_basis, attribution, usage_limits, image_url)
values
  ('60000000-0000-0000-0000-000000000008',
   'Template Storyboard',
   'Template',
   $lib$## Untuk apa
Storyboard adalah gambar rencana tiap shot sebelum syuting. Gambar boleh coretan sederhana — yang penting urutan gambarnya jelas.

## Isi tiap kotak
- **Nomor shot** — mis. 1, 2, 3 atau Adegan–Shot (3-02)
- **Gambar** — posisi tokoh, arah tatap, ukuran gambar (jauh/sedang/dekat)
- **Aksi** — apa yang terjadi, satu kalimat
- **Dialog/suara** — kalimat yang diucapkan atau bunyi penting
- **Gerakan kamera** — diam, pan, tilt, atau mengikuti tokoh

## Contoh enam kotak
1. **LS** — Rani masuk kantin membawa nampan. Suara: kantin ramai.
2. **MS** — Rani memindai meja, arah tatap ke kanan.
3. **CU** — Tangan Rani meletakkan nampan, HP bergetar.
4. **MCU** — Wajah Rani kaget membaca pesan.
5. **MS** — Rani berdiri, berlari keluar kantin. Kamera mengikuti.
6. **LS** — Rani sampai di gerbang, temannya melambai.

## Langkah membuat
1. Bedah naskah per adegan, tandai momen wajib terlihat.
2. Gambar shot pembuka terlebar dan shot penutup tiap adegan.
3. Isi shot di antaranya dari jauh ke dekat.
4. Cek arah tatap dan gerak tokoh tetap konsisten.
5. Bawa ke lokasi, coret kotak yang selesai direkam.$lib$,
   null,
   'Template orisinal SINEVERSE, gratis untuk penggunaan pendidikan.',
   'Tim Kurikulum SINEVERSE',
   'Gratis untuk produksi pelajar dan kegiatan belajar; tidak untuk dijual kembali.',
   'https://sineverse.online/illustrations/library-storyboard.svg'),
  ('60000000-0000-0000-0000-000000000009',
   'Formulir Izin Tampil & Lokasi',
   'Template',
   $lib$## Untuk apa
Izin tertulis sebelum merekam orang atau tempat milik orang lain. Tanpa izin, karya tidak ditayangkan di etalase SINEVERSE.

## Izin tampil — isi formulir
- Judul film dan nama pembuat
- Nama orang yang tampil (anak: nama depan saja di kredit)
- Peran dalam film
- Persetujuan: tampil di film, ditayangkan di platform, atau keduanya
- Untuk anak di bawah 18 tahun: nama dan tanda tangan orang tua/wali
- Tanggal dan tanda tangan

## Izin lokasi — isi formulir
- Nama lokasi dan pemilik/penanggung jawab
- Tanggal dan jam syuting
- Area yang boleh dan tidak boleh direkam
- Aturan lokasi: jam tenang, kebersihan, keamanan
- Tanggal dan tanda tangan pemilik/penanggung jawab

## Contoh kalimat izin
"Saya yang bertanda tangan di bawah ini mengizinkan anak saya tampil dalam film berjudul … dan film tersebut ditayangkan di platform SINEVERSE. Izin ini dapat ditarik dengan menghubungi admin@sineverse.online."

## Aturan SINEVERSE
- Izin tampil, izin tayang, dan izin publikasi di luar platform adalah tiga izin berbeda — minta sesuai kebutuhan.
- Orang boleh menolak; hormati penolakan, cari pengganti.
- Simpan formulir terisi di tempat aman, jangan unggah ke grup terbuka.
- Penarikan izin: karya turun paling lama 2×24 jam setelah permintaan masuk.$lib$,
   null,
   'Template orisinal SINEVERSE, gratis untuk penggunaan pendidikan.',
   'Tim Kurikulum SINEVERSE',
   'Gratis untuk produksi pelajar. Formulir terisi berisi data pribadi — simpan aman, bagikan hanya ke mentor/admin.',
   'https://sineverse.online/illustrations/library-izin-tampil-lokasi.svg')
on conflict (id) do update set
  title = excluded.title, category = excluded.category, body = excluded.body,
  legal_basis = excluded.legal_basis, attribution = excluded.attribution,
  usage_limits = excluded.usage_limits, image_url = excluded.image_url;

-- Pangkas isi lama: ringkas, poin-poin, tetap memuat inti materi.
update public.library_items set body = $lib$## Tentang film ini
Le Voyage dans la Lune (1902) karya Georges Méliès, terinspirasi Jules Verne dan H. G. Wells. Sekelompok astronom terbang ke Bulan dengan kapsul meriam, bertemu makhluk Bulan, lalu pulang diarak sebagai pahlawan. Film bisu sekitar 14 menit.

## Yang dipelajari
- **Efek khusus awal** — trik berhenti kamera, lukisan latar, miniatur
- **Bercerita dengan gambar** — hampir tanpa dialog, adegan jelas dari gerak dan ekspresi
- **Panggung teater** — kamera diam, tokoh bergerak di dalam frame

## Cara memakai di SINEVERSE
1. Tonton filmnya, catat tiga adegan yang paling kamu ingat.
2. Tulis bagaimana tiap adegan bercerita tanpa kata.
3. Bandingkan dengan film solomu: gambar apa yang bercerita paling kuat?$lib$
where id = '60000000-0000-0000-0000-000000000001';

update public.library_items set body = $lib$## Tentang film ini
Nosferatu (1922) karya F. W. Murnau, skenario Henrik Galeen. Adaptasi tidak resmi Dracula karya Bram Stoker: Dracula menjadi Count Orlok, Harker menjadi Hutter, Mina menjadi Ellen. Pengadilan memerintahkan salinannya dimusnahkan, tetapi beberapa selamat dan kini domain publik di banyak negara.

## Yang dipelajari
- **Bayangan sebagai ancaman** — siluet Orlok di dinding lebih menakutkan daripada wujudnya
- **Cahaya dan kontras** — gelap-terang membangun rasa takut
- **Akting bisu** — ekspresi dan gerak tubuh menggantikan dialog

## Cara memakai di SINEVERSE
1. Perhatikan adegan bayangan naik tangga, catat sumber cahayanya.
2. Coba tiru satu shot bayangan dengan HP dan lampu ruangan.
3. Tulis kenapa shot itu terasa menegangkan.$lib$
where id = '60000000-0000-0000-0000-000000000002';

update public.library_items set body = $lib$## Ukuran gambar
- **ELS** (Extreme Long Shot) — tokoh sangat kecil, tempat yang bercerita
- **LS** (Long Shot) — tokoh utuh dari kepala sampai kaki
- **MS** (Medium Shot) — pinggang ke atas, untuk dialog
- **MCU** (Medium Close-Up) — dada ke atas
- **CU** (Close-Up) — wajah memenuhi frame, emosi terbaca
- **ECU** (Extreme Close-Up) — mata, tangan, atau benda kecil

## Aturan pakai
- Mulai adegan dari gambar terlebar, lalu makin dekat.
- Makin dekat gambar, makin kuat emosi — pakai CU untuk momen penting.
- Jangan lompat ukuran terlalu jauh tanpa alasan; penonton bisa bingung.

## Latihan
Foto satu benda dari enam ukuran di atas. Urutkan dari ELS sampai ECU dan tulis rasa tiap gambar.$lib$
where id = '60000000-0000-0000-0000-000000000003';

update public.library_items set body = $lib$## Aturan 180 derajat
Bayangkan garis lurus di antara dua tokoh yang berdialog. Kamera tetap di satu sisi garis itu, supaya arah tatap tokoh tidak bertukar dan penonton tidak bingung.

- Tokoh A menatap ke kanan, tokoh B ke kiri — konsisten di semua shot.
- Harus pindah sisi? Gerakkan kamera terlihat menyeberangi garis, atau sisipkan shot netral tepat di atas garis.

## Rule of thirds
Bagi frame jadi sembilan kotak. Letakkan subjek di garis atau titik potongnya, bukan selalu di tengah.

- Mata tokoh dialog di garis horizontal atas.
- Sisakan ruang kosong di arah tatapan atau gerak tokoh (lead room).

## Gabungan keduanya
180 derajat mengatur konsistensi antar-shot; rule of thirds mengatur komposisi di dalam frame. Dialog yang rapi memakai keduanya.$lib$
where id = '60000000-0000-0000-0000-000000000004';

update public.library_items set body = $lib$## Untuk apa
Shot list adalah daftar semua shot yang akan direkam, dibuat sebelum hari syuting dan diurutkan per lokasi agar rekam efisien.

## Kolom yang dipakai
- **No. Shot** — kode Adegan–Shot, mis. 3-02
- **Adegan** — nomor dan nama adegan
- **Shot Size** — ELS / LS / MS / MCU / CU / ECU
- **Angle & gerakan** — eye level, low/high angle; diam, pan, tilt, tracking
- **Aksi/visual** — yang terjadi di frame, singkat dan konkret
- **Dialog/suara** — potongan dialog atau bunyi penting
- **Durasi & catatan** — perkiraan detik; properti, kostum, risiko

## Contoh — adegan kantin
- **4-01** LS diam — kantin ramai, Rani masuk membawa nampan — 6 dtk
- **4-02** MS pan pelan — Rani memindai meja kosong — 5 dtk
- **4-03** CU — tangan meletakkan nampan, HP bergetar — 3 dtk

## Langkah pengisian
1. Bedah naskah, tandai momen wajib terlihat.
2. Tentukan shot pembuka dan penutup tiap adegan.
3. Isi di antaranya dari terlebar ke terketat.
4. Urutkan per lokasi untuk jadwal rekam, cetak, bawa ke lokasi.$lib$
where id = '60000000-0000-0000-0000-000000000005';

update public.library_items set body = $lib$## Untuk apa
Call sheet adalah lembar panggilan satu hari syuting: jam kumpul, lokasi, urutan adegan, siapa dipanggil. Dibagikan malam sebelumnya, bukan pagi hari syuting.

## Isi call sheet
- **Kepala** — judul produksi, hari ke-berapa, tanggal, koordinator
- **Jam** — kumpul kru, panggilan pemain, perkiraan selesai
- **Lokasi** — alamat, titik kumpul, cadangan bila hujan
- **Urutan adegan** — menurut jadwal rekam, bukan urutan naskah
- **Pemain & kru** — nama, peran, jam tiba, kebutuhan khusus
- **Perlengkapan & catatan** — alat siap sebelum jam kumpul; cuaca, aturan lokasi, keselamatan

## Contoh ringkas
Produksi "Sinyal Terakhir" — Hari 2 dari 3 — Sabtu. Kumpul kru 06.30 di gerbang sekolah, pemain 07.00, selesai sekitar 15.00. Urutan: Adegan 4 kantin, Adegan 5 koridor, sisipan Adegan 2 tangga.

## Keamanan berbagi
Call sheet berisi nama dan kontak tim. Bagikan hanya ke tim hari itu, jangan ke grup terbuka atau media sosial.$lib$
where id = '60000000-0000-0000-0000-000000000006';

update public.library_items set body = $lib$## Cara memakai
Daftar bacaan pengantar membaca film sebagai bahasa visual. Pinjam atau beli dari sumber resmi: perpustakaan sekolah, perpustakaan umum, toko buku resmi. Baca berurutan.

## Bacaan utama
- **Film Art: An Introduction** — Bordwell, Thompson & Smith. Fondasi analisis: mise-en-scène, sinematografi, penyuntingan, suara.
- **The Visual Story** — Bruce Block. Ruang, garis, bentuk, nada, warna, gerakan, ritme untuk membangun emosi.
- **Film Directing Shot by Shot** — Steven D. Katz. Mengubah naskah jadi storyboard, denah kamera, daftar shot.
- **In the Blink of an Eye** — Walter Murch. Kenapa sebuah cut berhasil; emosi penonton di atas kontinuitas teknis.
- **The Filmmaker's Handbook** — Ascher & Pincus. Kamus produksi: kamera, cahaya, suara, pascaproduksi.

## Langkah membaca
1. Baca satu bab, lalu tonton satu adegan film pendek.
2. Catat tiga pilihan gambar yang disengaja pembuatnya.
3. Tulis ulasan singkat: satu konsep, satu contoh dari film yang pernah ditonton, satu hal yang ingin dicoba.$lib$
where id = '60000000-0000-0000-0000-000000000007';
