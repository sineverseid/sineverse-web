-- 147: Pustaka kategori Template — 13 template film berkop SINEVERSE
-- (19 Des 2026, perintah Founder). Tiap item: penjelasan detail dokumen,
-- contoh terisi film fiktif Layang-Layang Terakhir, dan tiga unduhan
-- untuk siswa: template kosong, contoh terisi, contoh PDF.
alter table public.library_items
  add column if not exists template_url text,
  add column if not exists template_name text,
  add column if not exists example_url text,
  add column if not exists example_name text,
  add column if not exists example_pdf_url text,
  add column if not exists example_pdf_name text;

comment on column public.library_items.template_url is
  'URL unduh template kosong berkop SINEVERSE; null bila bukan item template.';
comment on column public.library_items.example_url is
  'URL unduh contoh terisi template; null bila tidak ada.';
comment on column public.library_items.example_pdf_url is
  'URL unduh PDF contoh terisi template; null bila tidak ada.';

insert into public.library_items
  (id, title, category, body, source_url, legal_basis, attribution, usage_limits,
   image_url, template_url, template_name, example_url, example_name,
   example_pdf_url, example_pdf_name)
values
  ('60000000-0000-0000-0000-000000000101', 'Template: 01 Budget Produksi', 'Template', $body$Budget Produksi adalah rincian semua biaya film dari pra-produksi sampai pasca-produksi. Dokumen ini yang menjawab pertanyaan paling jujur dalam produksi pelajar: uangnya dari mana, dipakai untuk apa, dan cukup atau tidak. Template ini berkop SINEVERSE dan rumusnya sudah terpasang, jadi total tiap baris, subtotal tiap kategori, cadangan 10 persen, dan grand total terhitung otomatis.

## Untuk Apa Dokumen Ini

![Contoh 01 Budget Produksi berkop SINEVERSE, terisi film Layang-Layang Terakhir](https://sineverse.online/illustrations/pustaka-template/01-budget-produksi.svg)

Produser dan sutradara memakai budget untuk merencanakan belanja sebelum syuting, meminta persetujuan dana ke sekolah atau sponsor, dan mengendalikan pengeluaran saat produksi berjalan. Tanpa budget, biaya kecil seperti konsumsi, transport, dan cetak dokumen mudah bocor tanpa terasa, lalu tim kehabisan uang di tengah jalan. Budget yang rapi juga jadi bukti pertanggungjawaban setelah film selesai.

## Isi Dokumen

- Kepala dokumen: judul film, produksi, produser, sutradara, durasi dan format, hari syuting.
- Kategori A Pra-Produksi: reading, survei lokasi, cetak naskah dan dokumen.
- Kategori B Kru: transport dan kebutuhan kru inti selama hari syuting.
- Kategori C Lokasi: izin dan balas jasa lokasi, sewa tempat bila ada.
- Kategori berikutnya: peralatan, properti dan wardrobe, pemeran dan extras, konsumsi, transportasi, pasca-produksi, dan publikasi.
- Kolom Hari, Jumlah, Harga Satuan, Total, dan Keterangan. Total terhitung dari Hari kali Jumlah kali Harga Satuan; kolom Hari boleh kosong untuk belanja sekali beli.
- Rekap di bawah: total keseluruhan, cadangan 10 persen, dan grand total.

## Cara Mengisi

1. Isi kepala dokumen lebih dulu supaya jelas film apa dan berapa hari syutingnya.
2. Tulis semua kebutuhan per kategori, jangan ada yang disimpan di kepala saja.
3. Isi Hari, Jumlah, dan Harga Satuan dari harga nyata hasil survei, bukan tebakan.
4. Periksa subtotal tiap kategori dan grand total; bila melebihi dana, kurangi dari kategori terbesar, bukan dari konsumsi dan keselamatan.
5. Simpan versi final sebelum syuting, lalu catat realisasi belanja di kolom Keterangan selama produksi.

## Contoh Terisi: Layang-Layang Terakhir

Pada contoh Layang-Layang Terakhir, film pendek sekitar 8 menit syuting 2 hari, 24 sampai 25 Januari 2026. Pra-produksi Rp220.000, kru Rp420.000, lokasi Rp250.000 termasuk balas jasa rumah Rani Rp200.000. Total keseluruhan Rp3.510.000, cadangan 10 persen Rp351.000, grand total Rp3.861.000. Angka fee pemeran utama Rp300.000, extras Rp50.000, lokasi Rp200.000, dan musik Rp100.000 sama persis dengan dokumen perjanjian dan release-nya, karena budget dan dokumen hukum harus selalu cocok.

## Kesalahan Umum

- Mengisi harga satuan dari ingatan tanpa survei, lalu kaget saat belanja.
- Lupa cadangan, padahal selalu ada biaya tak terduga di hari syuting.
- Angka fee di budget berbeda dengan angka di perjanjian pemeran atau release.
- Menghapus rumus saat mengedit; isi hanya kolom putih Hari, Jumlah, dan Harga Satuan.

## Dokumen yang Bisa Diunduh

Tombol unduh ada di bagian atas halaman ini. **Template Kosong** adalah file berkop SINEVERSE yang siap kamu isi untuk produksimu sendiri. **Contoh Terisi** adalah file yang sama, sudah diisi contoh film fiktif Layang-Layang Terakhir sebagai gambaran. **Contoh PDF** adalah versi PDF dari contoh terisi, enak dibaca di HP sebelum mengisi. Nama, alamat, dan angka pada contoh seluruhnya fiktif.$body$, null,
   'Template asli SINEVERSE untuk produksi pelajar; dokumen perjanjian dan release adalah contoh, bukan nasihat hukum, sesuaikan sebelum produksi komersial.', 'Redaksi SINEVERSE',
   'Untuk pembelajaran dan produksi film pelajar SINEVERSE.',
   'https://sineverse.online/illustrations/pustaka-template/01-budget-produksi.svg',
   'https://drive.google.com/uc?export=download&id=1oQTugm7cpjv2lesMZ55H2jrQat_DrJqS', '01-Budget-Produksi.xlsx',
   'https://drive.google.com/uc?export=download&id=1gmAq8JDg2AdSUTI0qA-IteNLNkmlteBU', '01-Budget-Produksi-CONTOH.xlsx',
   'https://drive.google.com/uc?export=download&id=1p0BkIBWSUO0ecat73vO6K5pre6VlgntD', '01-Budget-Produksi-CONTOH.pdf')
on conflict (id) do update set
  title = excluded.title, category = excluded.category, body = excluded.body,
  legal_basis = excluded.legal_basis, attribution = excluded.attribution,
  usage_limits = excluded.usage_limits, image_url = excluded.image_url,
  template_url = excluded.template_url, template_name = excluded.template_name,
  example_url = excluded.example_url, example_name = excluded.example_name,
  example_pdf_url = excluded.example_pdf_url,
  example_pdf_name = excluded.example_pdf_name;

insert into public.library_items
  (id, title, category, body, source_url, legal_basis, attribution, usage_limits,
   image_url, template_url, template_name, example_url, example_name,
   example_pdf_url, example_pdf_name)
values
  ('60000000-0000-0000-0000-000000000102', 'Template: 02 Call Sheet', 'Template', $body$Call Sheet adalah lembar panggilan hari syuting: siapa datang jam berapa, di mana, adegan apa saja yang diambil, dan siapa yang dihubungi bila ada masalah. Satu lembar ini dibagikan ke semua kru dan pemeran sebelum hari syuting, biasanya malam sebelumnya.

## Untuk Apa Dokumen Ini

![Contoh 02 Call Sheet berkop SINEVERSE, terisi film Layang-Layang Terakhir](https://sineverse.online/illustrations/pustaka-template/02-call-sheet.svg)

Call sheet mencegah kekacauan paling umum di produksi pelajar: kru datang terlambat, pemeran salah lokasi, dan tidak ada yang tahu urutan adegan. Asisten sutradara memegang dokumen ini di lokasi dan menjalankannya jam demi jam. Bila jadwal molor, call sheet jadi patokan adegan mana yang harus didahulukan dan mana yang bisa digeser.

## Isi Dokumen

- Kepala dokumen: judul film, hari syuting ke berapa dari berapa, hari dan tanggal, lokasi, crew call, perkiraan kamera pertama, perkiraan wrap, kontak darurat.
- Perhatian di lokasi: aturan set, keselamatan, dan pendampingan pemeran anak.
- Jadwal adegan: waktu, scene, set dan deskripsi adegan, INT atau EXT, waktu cerita, cast, dan keterangan properti.
- Daftar kru dan pemeran beserta jam panggilan masing-masing.

## Cara Mengisi

1. Tentukan lokasi dan jam crew call dari hasil survei, beri waktu persiapan sebelum kamera pertama.
2. Susun adegan per lokasi dan per pemeran, bukan urutan cerita, supaya tidak bolak-balik pindah tempat.
3. Tulis cast yang dibutuhkan tiap adegan agar pemeran tahu kapan harus siap berkostum.
4. Cantumkan kontak darurat yang benar-benar aktif di hari syuting.
5. Kirim ke semua kru dan pemeran malam sebelum syuting, lalu konfirmasi siapa yang sudah membaca.

## Contoh Terisi: Layang-Layang Terakhir

Contoh hari pertama Layang-Layang Terakhir: Sabtu, 24 Januari 2026 di Rumah Rani, crew call 06.30 WIB, kamera pertama 08.00, perkiraan wrap 17.00. Adegan pertama yang diambil Scene 2 di Kamar Rani pukul 08.00 sampai 09.30, Rani menemukan layang-layang lama yang robek. Perhatian di lokasi menegaskan pemeran anak selalu didampingi orang tua atau wali dan dilarang berkata kasar di area set.

## Kesalahan Umum

- Crew call dan kamera pertama ditulis jam yang sama, padahal kru butuh waktu menata set dan alat.
- Jadwal adegan mengikuti urutan cerita sehingga tim pindah lokasi berkali-kali.
- Kontak darurat kosong atau nomornya tidak aktif.
- Call sheet baru dibagikan pagi hari syuting, bukan malam sebelumnya.

## Dokumen yang Bisa Diunduh

Tombol unduh ada di bagian atas halaman ini. **Template Kosong** adalah file berkop SINEVERSE yang siap kamu isi untuk produksimu sendiri. **Contoh Terisi** adalah file yang sama, sudah diisi contoh film fiktif Layang-Layang Terakhir sebagai gambaran. **Contoh PDF** adalah versi PDF dari contoh terisi, enak dibaca di HP sebelum mengisi. Nama, alamat, dan angka pada contoh seluruhnya fiktif.$body$, null,
   'Template asli SINEVERSE untuk produksi pelajar; dokumen perjanjian dan release adalah contoh, bukan nasihat hukum, sesuaikan sebelum produksi komersial.', 'Redaksi SINEVERSE',
   'Untuk pembelajaran dan produksi film pelajar SINEVERSE.',
   'https://sineverse.online/illustrations/pustaka-template/02-call-sheet.svg',
   'https://drive.google.com/uc?export=download&id=1ZK14-vdVTeWCgrRjG7tEL96dgsa2jXLo', '02-Call-Sheet.xlsx',
   'https://drive.google.com/uc?export=download&id=1LqO8l0EaVI-3ygQoATG5xD4-ebIOb-kR', '02-Call-Sheet-CONTOH.xlsx',
   'https://drive.google.com/uc?export=download&id=1aylPiTVsSXF3GHEj65Z5Z1qVEae0Xf6Q', '02-Call-Sheet-CONTOH.pdf')
on conflict (id) do update set
  title = excluded.title, category = excluded.category, body = excluded.body,
  legal_basis = excluded.legal_basis, attribution = excluded.attribution,
  usage_limits = excluded.usage_limits, image_url = excluded.image_url,
  template_url = excluded.template_url, template_name = excluded.template_name,
  example_url = excluded.example_url, example_name = excluded.example_name,
  example_pdf_url = excluded.example_pdf_url,
  example_pdf_name = excluded.example_pdf_name;

insert into public.library_items
  (id, title, category, body, source_url, legal_basis, attribution, usage_limits,
   image_url, template_url, template_name, example_url, example_name,
   example_pdf_url, example_pdf_name)
values
  ('60000000-0000-0000-0000-000000000103', 'Template: 03 Script Breakdown', 'Template', $body$Script Breakdown adalah bedah naskah per adegan: setiap scene diurai menjadi lokasi, pemeran, properti, kostum, make-up, dan kebutuhan suara. Dokumen ini jembatan antara naskah dan jadwal syuting.

## Untuk Apa Dokumen Ini

![Contoh 03 Script Breakdown berkop SINEVERSE, terisi film Layang-Layang Terakhir](https://sineverse.online/illustrations/pustaka-template/03-script-breakdown.svg)

Dari breakdown, produser tahu properti apa yang harus disiapkan, kostum apa yang harus dicari, dan pemeran siapa saja yang dibutuhkan di tiap adegan. Tanpa breakdown, kebutuhan baru ketahuan di lokasi dan syuting berhenti hanya karena satu properti tertinggal. Breakdown juga dasar menyusun call sheet dan budget.

## Isi Dokumen

- Kepala dokumen: judul film, hari syuting, produser, sutradara, asisten sutradara, lokasi.
- Kolom waktu, scene, setting atau lokasi, INT atau EXT, waktu cerita, deskripsi adegan.
- Kolom cast, properti, kostum dan make-up, serta sound dan catatan khusus tiap adegan.

## Cara Mengisi

1. Baca naskah adegan demi adegan, satu baris untuk satu scene.
2. Tulis semua yang terlihat dan terdengar di adegan itu: orang, benda, pakaian, suara.
3. Tandai kebutuhan khusus seperti adegan malam, hujan buatan, atau properti yang harus dibuat.
4. Kelompokkan baris per lokasi untuk menyusun jadwal syuting yang hemat perpindahan.
5. Perbarui breakdown bila naskah berubah, jangan sampai tim bekerja dari versi lama.

## Contoh Terisi: Layang-Layang Terakhir

Pada contoh hari pertama, Scene 2 di Kamar Rani membutuhkan layang-layang robek, kotak kayu, foto keluarga, seragam SMP, make-up natural, dan ambience suara burung pagi. Scene 3 di Dapur membutuhkan kain perca, cangkir teh, kompor, dan daster plus celemek untuk Ibu. Scene 5 di Warung Bu Tini dicatat hati-hati suara motor lewat karena lokasinya eksterior siang hari.

## Kesalahan Umum

- Hanya menulis deskripsi adegan tanpa properti dan kostumnya.
- Lupa mencatat kebutuhan suara, lalu dialog tertutup bunyi jalan.
- Breakdown dibuat sekali lalu tidak diperbarui saat naskah direvisi.
- Adegan dengan pemeran anak tidak ditandai kebutuhan pendampingannya.

## Dokumen yang Bisa Diunduh

Tombol unduh ada di bagian atas halaman ini. **Template Kosong** adalah file berkop SINEVERSE yang siap kamu isi untuk produksimu sendiri. **Contoh Terisi** adalah file yang sama, sudah diisi contoh film fiktif Layang-Layang Terakhir sebagai gambaran. **Contoh PDF** adalah versi PDF dari contoh terisi, enak dibaca di HP sebelum mengisi. Nama, alamat, dan angka pada contoh seluruhnya fiktif.$body$, null,
   'Template asli SINEVERSE untuk produksi pelajar; dokumen perjanjian dan release adalah contoh, bukan nasihat hukum, sesuaikan sebelum produksi komersial.', 'Redaksi SINEVERSE',
   'Untuk pembelajaran dan produksi film pelajar SINEVERSE.',
   'https://sineverse.online/illustrations/pustaka-template/03-script-breakdown.svg',
   'https://drive.google.com/uc?export=download&id=1-04voCVQICstL4lJK72OZxOspF33X4b8', '03-Script-Breakdown.xlsx',
   'https://drive.google.com/uc?export=download&id=1jEIQT-GaW7NKNjel-IOPqdi5d_H-i0dh', '03-Script-Breakdown-CONTOH.xlsx',
   'https://drive.google.com/uc?export=download&id=1S7IEILF6dix35SrFuP2-kg_7LzuH3XjT', '03-Script-Breakdown-CONTOH.pdf')
on conflict (id) do update set
  title = excluded.title, category = excluded.category, body = excluded.body,
  legal_basis = excluded.legal_basis, attribution = excluded.attribution,
  usage_limits = excluded.usage_limits, image_url = excluded.image_url,
  template_url = excluded.template_url, template_name = excluded.template_name,
  example_url = excluded.example_url, example_name = excluded.example_name,
  example_pdf_url = excluded.example_pdf_url,
  example_pdf_name = excluded.example_pdf_name;

insert into public.library_items
  (id, title, category, body, source_url, legal_basis, attribution, usage_limits,
   image_url, template_url, template_name, example_url, example_name,
   example_pdf_url, example_pdf_name)
values
  ('60000000-0000-0000-0000-000000000104', 'Template: 04 Shot List', 'Template', $body$Shot List adalah daftar semua shot yang akan diambil kamera, urut per scene: jenis shot, subjek, lensa, angle, dan deskripsi gerakannya. Dokumen ini rencana visual sutradara dan DOP sebelum masuk lokasi.

## Untuk Apa Dokumen Ini

![Contoh 04 Shot List berkop SINEVERSE, terisi film Layang-Layang Terakhir](https://sineverse.online/illustrations/pustaka-template/04-shot-list.svg)

Shot list membuat syuting terarah: kamera tidak menebak-nebak, editor mendapat bahan yang cukup untuk menyusun adegan, dan tidak ada shot penting yang tertinggal sampai lokasi sudah dibongkar. Untuk film pelajar berkamera HP, kolom lensa diisi perkiraan setara lensa HP yang dipakai.

## Isi Dokumen

- Kepala dokumen: judul film, tanggal, sutradara, DOP atau kameramen, kamera, halaman.
- Kolom nomor, scene, shot, jenis shot seperti Wide Shot, Medium Shot, Close-Up.
- Kolom subjek, lensa, angle, deskripsi shot, dan keterangan fungsi shot.

## Cara Mengisi

1. Pecah tiap adegan menjadi shot pembuka, shot aksi, shot reaksi, dan shot detail bila perlu.
2. Tulis jenis shot dan angle dengan istilah yang sama seperti glosarium Shot Size di Pustaka ini.
3. Deskripsikan gerakan kamera dan subjek dengan kalimat pendek yang jelas.
4. Urutkan pengambilan per posisi kamera agar set tidak dibongkar pasang berulang kali.
5. Centang shot yang sudah diambil di lokasi supaya tidak ada yang terlewat.

## Contoh Terisi: Layang-Layang Terakhir

Contoh Scene 2 Layang-Layang Terakhir dipecah tiga shot: Wide Shot kamar pagi hari sebagai establishing, Close-Up tangan Rani mengangkat layang-layang robek sebagai detail emosi, lalu Medium Close-Up wajah Rani yang sedih lalu bertekad sebagai reaksi. Scene 3 memakai Medium Shot dua orang di dapur saat Ibu menyerahkan kain perca.

## Kesalahan Umum

- Shot list hanya berisi jenis shot tanpa deskripsi, sehingga DOP menafsir sendiri.
- Semua shot ukuran sama, adegan terasa datar dan editor kekurangan pilihan.
- Tidak ada shot reaksi dan detail, emosi adegan hilang di editing.
- Shot list dibuat di lokasi sambil syuting berjalan, bukan sebelumnya.

## Dokumen yang Bisa Diunduh

Tombol unduh ada di bagian atas halaman ini. **Template Kosong** adalah file berkop SINEVERSE yang siap kamu isi untuk produksimu sendiri. **Contoh Terisi** adalah file yang sama, sudah diisi contoh film fiktif Layang-Layang Terakhir sebagai gambaran. **Contoh PDF** adalah versi PDF dari contoh terisi, enak dibaca di HP sebelum mengisi. Nama, alamat, dan angka pada contoh seluruhnya fiktif.$body$, null,
   'Template asli SINEVERSE untuk produksi pelajar; dokumen perjanjian dan release adalah contoh, bukan nasihat hukum, sesuaikan sebelum produksi komersial.', 'Redaksi SINEVERSE',
   'Untuk pembelajaran dan produksi film pelajar SINEVERSE.',
   'https://sineverse.online/illustrations/pustaka-template/04-shot-list.svg',
   'https://drive.google.com/uc?export=download&id=1opii1jlSo_3NnSruL1A7JKnwuzAh0_jH', '04-Shot-List.xlsx',
   'https://drive.google.com/uc?export=download&id=1va-WMpO8w1flozAYvLgkN0fNQHX-O23O', '04-Shot-List-CONTOH.xlsx',
   'https://drive.google.com/uc?export=download&id=1hpGZN7NwFPPbgrVUJmS8jmfV9NGTK8LZ', '04-Shot-List-CONTOH.pdf')
on conflict (id) do update set
  title = excluded.title, category = excluded.category, body = excluded.body,
  legal_basis = excluded.legal_basis, attribution = excluded.attribution,
  usage_limits = excluded.usage_limits, image_url = excluded.image_url,
  template_url = excluded.template_url, template_name = excluded.template_name,
  example_url = excluded.example_url, example_name = excluded.example_name,
  example_pdf_url = excluded.example_pdf_url,
  example_pdf_name = excluded.example_pdf_name;

insert into public.library_items
  (id, title, category, body, source_url, legal_basis, attribution, usage_limits,
   image_url, template_url, template_name, example_url, example_name,
   example_pdf_url, example_pdf_name)
values
  ('60000000-0000-0000-0000-000000000105', 'Template: 05 Continuity Sheet', 'Template', $body$Continuity Sheet atau Script Continuity Log adalah catatan kesinambungan tiap take: kostum, properti, posisi, arah gerak, dan dialog, beserta status take OK atau NG. Petugas continuity duduk di dekat sutradara selama syuting.

## Untuk Apa Dokumen Ini

![Contoh 05 Continuity Sheet berkop SINEVERSE, terisi film Layang-Layang Terakhir](https://sineverse.online/illustrations/pustaka-template/05-continuity-sheet.svg)

Film diambil tidak berurutan dan satu adegan diulang berkali-kali. Tanpa catatan continuity, gelas yang tadi di tangan kiri tiba-tiba berpindah, tas berganti bahu, dan penonton menyadari kejanggalannya. Catatan ini juga membantu editor memilih take terbaik tanpa menonton semuanya dari awal.

## Isi Dokumen

- Kepala dokumen: judul film, tanggal, nama script continuity, halaman.
- Kolom slate, scene, shot, take, dan kamera yang dipakai.
- Kolom deskripsi continuity: kostum, properti, posisi, arah masuk, tangan yang memegang benda, dialog.
- Kolom status OK atau NG dan keterangan alasan, misalnya suara motor lewat atau take dipilih sutradara.

## Cara Mengisi

1. Catat setiap take segera setelah kamera berhenti, jangan menunggu adegan selesai.
2. Tulis detail yang mudah berubah: tangan mana memegang benda, posisi duduk, arah pandang, isi gelas.
3. Tandai status OK atau NG dan alasannya, termasuk gangguan suara.
4. Foto kostum dan set dengan HP sebagai pendukung catatan sebelum pindah adegan.
5. Serahkan lembar ini ke editor bersama file video di akhir hari syuting.

## Contoh Terisi: Layang-Layang Terakhir

Contoh Scene 2 Shot 1 Take 1 dicatat NG karena suara motor lewat, dengan catatan Rani masuk dari kiri, tas di bahu kanan, kotak kayu di bawah tempat tidur sisi kanan. Take 2 dicatat OK dan dipilih sutradara. Pada Scene 3, perpindahan kain perca dari tangan kiri Ibu ke tangan kanan Rani dicatat khusus karena itu insert penting.

## Kesalahan Umum

- Hanya mencatat take bagus, take NG tidak ditulis alasannya.
- Deskripsi terlalu umum seperti bagus atau sama, tanpa detail posisi dan properti.
- Catatan dibuat dari ingatan setelah syuting selesai.
- Nomor slate di catatan berbeda dengan slate yang diucapkan di depan kamera.

## Dokumen yang Bisa Diunduh

Tombol unduh ada di bagian atas halaman ini. **Template Kosong** adalah file berkop SINEVERSE yang siap kamu isi untuk produksimu sendiri. **Contoh Terisi** adalah file yang sama, sudah diisi contoh film fiktif Layang-Layang Terakhir sebagai gambaran. **Contoh PDF** adalah versi PDF dari contoh terisi, enak dibaca di HP sebelum mengisi. Nama, alamat, dan angka pada contoh seluruhnya fiktif.$body$, null,
   'Template asli SINEVERSE untuk produksi pelajar; dokumen perjanjian dan release adalah contoh, bukan nasihat hukum, sesuaikan sebelum produksi komersial.', 'Redaksi SINEVERSE',
   'Untuk pembelajaran dan produksi film pelajar SINEVERSE.',
   'https://sineverse.online/illustrations/pustaka-template/05-continuity-sheet.svg',
   'https://drive.google.com/uc?export=download&id=1tRGIARjwxMZGEVo8qL8AdXcua0nStl77', '05-Continuity-Sheet.xlsx',
   'https://drive.google.com/uc?export=download&id=1gHRxIAd7UCsflnl0jABGK-KyYcM4D3X3', '05-Continuity-Sheet-CONTOH.xlsx',
   'https://drive.google.com/uc?export=download&id=1imyFhcvu93KM4PH9rYBgSaUHC470t8nB', '05-Continuity-Sheet-CONTOH.pdf')
on conflict (id) do update set
  title = excluded.title, category = excluded.category, body = excluded.body,
  legal_basis = excluded.legal_basis, attribution = excluded.attribution,
  usage_limits = excluded.usage_limits, image_url = excluded.image_url,
  template_url = excluded.template_url, template_name = excluded.template_name,
  example_url = excluded.example_url, example_name = excluded.example_name,
  example_pdf_url = excluded.example_pdf_url,
  example_pdf_name = excluded.example_pdf_name;

insert into public.library_items
  (id, title, category, body, source_url, legal_basis, attribution, usage_limits,
   image_url, template_url, template_name, example_url, example_name,
   example_pdf_url, example_pdf_name)
values
  ('60000000-0000-0000-0000-000000000106', 'Template: 06 Sound Report', 'Template', $body$Sound Report adalah laporan perekaman suara tiap take: nama file, slate, scene, shot, take, status, isi track, dan catatan gangguan. Dokumen ini pasangan continuity sheet untuk departemen suara.

## Untuk Apa Dokumen Ini

![Contoh 06 Sound Report berkop SINEVERSE, terisi film Layang-Layang Terakhir](https://sineverse.online/illustrations/pustaka-template/06-sound-report.svg)

Editor suara menyinkronkan file audio dengan gambar berdasarkan laporan ini. Tanpa sound report, editor menebak file mana untuk adegan mana, apalagi bila perekam terpisah dari kamera. Catatan gangguan seperti motor lewat atau dialog tertutup angin menghemat waktu karena editor langsung tahu take mana yang bersih.

## Isi Dokumen

- Kepala dokumen: judul film, tanggal, produksi, sutradara, recorder, sound recordist, sample rate.
- Kolom nama file, slate, scene, shot, take, status OK atau NG, deskripsi isi suara.
- Kolom track 1, track 2, track 3: sumber tiap track seperti boom, clip-on pemeran, ambience.
- Kolom keterangan gangguan dan take terpilih.

## Cara Mengisi

1. Samakan nama file dan slate dengan yang diucapkan sebelum take dimulai.
2. Catat sumber tiap track setiap kali susunan mikrofon berubah.
3. Tandai status dan gangguan suara segera setelah take selesai.
4. Rekam ambience lokasi satu menit tanpa dialog di tiap lokasi untuk kebutuhan editing.
5. Cadangkan file suara di dua tempat sebelum pulang dari lokasi.

## Contoh Terisi: Layang-Layang Terakhir

Contoh file LL_2401_001.wav untuk Scene 2 Shot 1 Take 1 berstatus NG karena suara motor lewat, track 1 boom dan track 3 ambience. File LL_2401_002.wav take berikutnya berstatus OK dan menjadi take terpilih. Dialog dapur direkam tiga track sekaligus: clip-on Rani, clip-on Ibu, dan boom sebagai cadangan.

## Kesalahan Umum

- Nama file di laporan berbeda dengan nama file asli di recorder.
- Track tidak dicatat, editor bingung suara siapa di track mana.
- Sample rate berubah-ubah antar hari syuting.
- Ambience lokasi tidak direkam, sambungan antar shot terdengar meloncat.

## Dokumen yang Bisa Diunduh

Tombol unduh ada di bagian atas halaman ini. **Template Kosong** adalah file berkop SINEVERSE yang siap kamu isi untuk produksimu sendiri. **Contoh Terisi** adalah file yang sama, sudah diisi contoh film fiktif Layang-Layang Terakhir sebagai gambaran. **Contoh PDF** adalah versi PDF dari contoh terisi, enak dibaca di HP sebelum mengisi. Nama, alamat, dan angka pada contoh seluruhnya fiktif.$body$, null,
   'Template asli SINEVERSE untuk produksi pelajar; dokumen perjanjian dan release adalah contoh, bukan nasihat hukum, sesuaikan sebelum produksi komersial.', 'Redaksi SINEVERSE',
   'Untuk pembelajaran dan produksi film pelajar SINEVERSE.',
   'https://sineverse.online/illustrations/pustaka-template/06-sound-report.svg',
   'https://drive.google.com/uc?export=download&id=10GmU41zKrS058MmNts5dKluUbF8z_7Bb', '06-Sound-Report.xlsx',
   'https://drive.google.com/uc?export=download&id=111UC_XZpDtK9wZq1pRuNWBSXE2GT_6O6', '06-Sound-Report-CONTOH.xlsx',
   'https://drive.google.com/uc?export=download&id=1RpRYnw42D6JmNmrUnJ7f8K5Q4U04MjT2', '06-Sound-Report-CONTOH.pdf')
on conflict (id) do update set
  title = excluded.title, category = excluded.category, body = excluded.body,
  legal_basis = excluded.legal_basis, attribution = excluded.attribution,
  usage_limits = excluded.usage_limits, image_url = excluded.image_url,
  template_url = excluded.template_url, template_name = excluded.template_name,
  example_url = excluded.example_url, example_name = excluded.example_name,
  example_pdf_url = excluded.example_pdf_url,
  example_pdf_name = excluded.example_pdf_name;

insert into public.library_items
  (id, title, category, body, source_url, legal_basis, attribution, usage_limits,
   image_url, template_url, template_name, example_url, example_name,
   example_pdf_url, example_pdf_name)
values
  ('60000000-0000-0000-0000-000000000107', 'Template: 07 Storyboard', 'Template', $body$Storyboard adalah gambar rencana tiap shot dalam panel-panel berurutan, lengkap dengan keterangan scene, shot, deskripsi, dan dialog. Sketsanya tidak harus bagus; yang penting posisi tokoh, arah pandang, dan ukuran shot terbaca.

## Untuk Apa Dokumen Ini

![Contoh 07 Storyboard berkop SINEVERSE, terisi film Layang-Layang Terakhir](https://sineverse.online/illustrations/pustaka-template/07-storyboard.svg)

Storyboard menyamakan bayangan sutradara, DOP, dan pemeran sebelum syuting. Dari panel, tim tahu kamera diletakkan di mana, tokoh menghadap ke mana, dan latar apa yang terlihat. Untuk pelajar, storyboard sederhana jauh lebih berguna daripada gambar indah yang tidak sesuai rencana shot.

## Isi Dokumen

- Kepala dokumen: judul film, scene yang digambar, sutradara, halaman.
- Sembilan panel gambar per halaman dengan label scene, shot, dan jenis shot.
- Di bawah tiap panel: deskripsi adegan dan dialog yang diucapkan.

## Cara Mengisi

1. Gambar satu panel untuk satu shot penting, ikuti urutan shot list.
2. Tulis label scene, shot, dan jenis shot di tiap panel, misalnya Scene 2 Shot 3 MCU.
3. Tunjukkan posisi tokoh dan arah geraknya dengan sketsa sederhana dan panah bila perlu.
4. Tulis dialog inti di bawah panel agar pemeran dan kru tahu momen gambarnya.
5. Bawa storyboard ke lokasi dan centang panel yang sudah diambil.

## Contoh Terisi: Layang-Layang Terakhir

Contoh storyboard Layang-Layang Terakhir merangkum Scene 1 sampai 7 dalam sembilan panel: lapangan sekolah sore dengan layang-layang naik, kamar Rani membuka kotak kayu, wajah Rani bertekad dengan dialog Masih bisa diperbaiki, dapur bersama Ibu, warung Bu Tini, teras menambal bersama Bima, sampai layang-layang terbang lagi di senja. Panelnya sketsa sederhana, tetapi urutan cerita dan ukuran shotnya jelas.

## Kesalahan Umum

- Panel digambar indah tetapi tidak diberi label scene dan shot.
- Storyboard tidak cocok dengan shot list, tim bingung mengikuti yang mana.
- Semua panel ukuran shot sama, tidak ada variasi luas dan dekat.
- Dialog tidak ditulis, momen ekspresi yang digambar jadi tidak jelas.

## Dokumen yang Bisa Diunduh

Tombol unduh ada di bagian atas halaman ini. **Template Kosong** adalah file berkop SINEVERSE yang siap kamu isi untuk produksimu sendiri. **Contoh Terisi** adalah file yang sama, sudah diisi contoh film fiktif Layang-Layang Terakhir sebagai gambaran. **Contoh PDF** adalah versi PDF dari contoh terisi, enak dibaca di HP sebelum mengisi. Nama, alamat, dan angka pada contoh seluruhnya fiktif.$body$, null,
   'Template asli SINEVERSE untuk produksi pelajar; dokumen perjanjian dan release adalah contoh, bukan nasihat hukum, sesuaikan sebelum produksi komersial.', 'Redaksi SINEVERSE',
   'Untuk pembelajaran dan produksi film pelajar SINEVERSE.',
   'https://sineverse.online/illustrations/pustaka-template/07-storyboard.svg',
   'https://drive.google.com/uc?export=download&id=1uJZ-DRA-LzUJmHm_moncXvEVskCMnd5Q', '07-Storyboard.xlsx',
   'https://drive.google.com/uc?export=download&id=1ANbgXmzyzZC9NXFjX7KlAhfqe80Nwcgs', '07-Storyboard-CONTOH.xlsx',
   'https://drive.google.com/uc?export=download&id=19gsxlxQIeG1vt4G_FdLI3EcKNDljNLXX', '07-Storyboard-CONTOH.pdf')
on conflict (id) do update set
  title = excluded.title, category = excluded.category, body = excluded.body,
  legal_basis = excluded.legal_basis, attribution = excluded.attribution,
  usage_limits = excluded.usage_limits, image_url = excluded.image_url,
  template_url = excluded.template_url, template_name = excluded.template_name,
  example_url = excluded.example_url, example_name = excluded.example_name,
  example_pdf_url = excluded.example_pdf_url,
  example_pdf_name = excluded.example_pdf_name;

insert into public.library_items
  (id, title, category, body, source_url, legal_basis, attribution, usage_limits,
   image_url, template_url, template_name, example_url, example_name,
   example_pdf_url, example_pdf_name)
values
  ('60000000-0000-0000-0000-000000000108', 'Template: 08 Casting Sheet', 'Template', $body$Casting Sheet adalah formulir data calon pemeran untuk keperluan casting, kostum, dan penjadwalan: identitas, peran yang dilamar, ukuran tubuh dan pakaian, pengalaman, sampai ketersediaan jadwal.

## Untuk Apa Dokumen Ini

![Contoh 08 Casting Sheet berkop SINEVERSE, terisi film Layang-Layang Terakhir](https://sineverse.online/illustrations/pustaka-template/08-casting-sheet.svg)

Data casting membantu sutradara memilih pemeran yang cocok dengan tokoh, bagian wardrobe menyiapkan kostum dengan ukuran yang benar, dan produser menyusun jadwal tanpa bentrok sekolah. Data pribadi di formulir ini hanya untuk produksi film tersebut dan tidak disebarluaskan.

## Isi Dokumen

- Judul film dan peran yang dilamar.
- Nama lengkap, jenis kelamin, umur dan kelas, alamat, nomor HP atau WhatsApp, email.
- Tinggi dan berat badan, ukuran baju, celana, dan sepatu untuk wardrobe.
- Pengalaman akting, kemampuan khusus, dan ketersediaan jadwal syuting.
- Untuk pemeran di bawah 18 tahun: nama dan persetujuan orang tua atau wali.

## Cara Mengisi

1. Isi formulir saat pendaftaran casting, satu formulir untuk satu calon pemeran.
2. Ukur ukuran pakaian dan sepatu yang sebenarnya, jangan dikira-kira.
3. Tulis jadwal yang benar-benar tidak bisa diganggu, misalnya jam sekolah dan les.
4. Simpan formulir secara tertutup; nomor HP dan alamat tidak dibagikan ke luar tim inti.
5. Setelah pemeran terpilih, lanjutkan dengan talent release atau perjanjian pemeran.

## Contoh Terisi: Layang-Layang Terakhir

Contoh formulir Ayu Lestari, 15 tahun kelas 9 SMP, melamar peran Rani pemeran utama 14 tahun. Ukuran baju M, celana 28, sepatu 38, pengalaman teater sekolah dua tahun dan film pendek kelas 8. Nomor HP dan alamat pada contoh disamarkan dan fiktif, mencontohkan cara menjaga data pribadi pemeran.

## Kesalahan Umum

- Ukuran kostum dikosongkan, wardrobe menebak saat hari syuting.
- Jadwal ketersediaan tidak ditanyakan, pemeran bentrok dengan sekolah.
- Data pribadi calon pemeran disebar ke grup besar.
- Pemeran anak diterima tanpa diketahui orang tua atau walinya.

## Dokumen yang Bisa Diunduh

Tombol unduh ada di bagian atas halaman ini. **Template Kosong** adalah file berkop SINEVERSE yang siap kamu isi untuk produksimu sendiri. **Contoh Terisi** adalah file yang sama, sudah diisi contoh film fiktif Layang-Layang Terakhir sebagai gambaran. **Contoh PDF** adalah versi PDF dari contoh terisi, enak dibaca di HP sebelum mengisi. Nama, alamat, dan angka pada contoh seluruhnya fiktif.$body$, null,
   'Template asli SINEVERSE untuk produksi pelajar; dokumen perjanjian dan release adalah contoh, bukan nasihat hukum, sesuaikan sebelum produksi komersial.', 'Redaksi SINEVERSE',
   'Untuk pembelajaran dan produksi film pelajar SINEVERSE.',
   'https://sineverse.online/illustrations/pustaka-template/08-casting-sheet.svg',
   'https://drive.google.com/uc?export=download&id=1rKvZeD94Y0GOwK2zu_wyfXLeRpHB7uY2', '08-Casting-Sheet.docx',
   'https://drive.google.com/uc?export=download&id=1n9RgIQWu1LaRnmErwPlfPiGilCEElyxp', '08-Casting-Sheet-CONTOH.docx',
   'https://drive.google.com/uc?export=download&id=1kecaEI6E14HCrA_NgT2F-pn_pu6XC-t_', '08-Casting-Sheet-CONTOH.pdf')
on conflict (id) do update set
  title = excluded.title, category = excluded.category, body = excluded.body,
  legal_basis = excluded.legal_basis, attribution = excluded.attribution,
  usage_limits = excluded.usage_limits, image_url = excluded.image_url,
  template_url = excluded.template_url, template_name = excluded.template_name,
  example_url = excluded.example_url, example_name = excluded.example_name,
  example_pdf_url = excluded.example_pdf_url,
  example_pdf_name = excluded.example_pdf_name;

insert into public.library_items
  (id, title, category, body, source_url, legal_basis, attribution, usage_limits,
   image_url, template_url, template_name, example_url, example_name,
   example_pdf_url, example_pdf_name)
values
  ('60000000-0000-0000-0000-000000000109', 'Template: 09 Talent Release Tanpa Fee', 'Template', $body$Persetujuan dan Talent Release Tanpa Fee adalah surat izin tampil untuk pemeran yang berpartisipasi sukarela tanpa bayaran, misalnya teman sekolah atau anggota ekskul. Isinya persetujuan direkam, ditampilkan, dan disebarluaskan untuk keperluan film tersebut.

## Untuk Apa Dokumen Ini

![Contoh 09 Talent Release Tanpa Fee berkop SINEVERSE, terisi film Layang-Layang Terakhir](https://sineverse.online/illustrations/pustaka-template/09-talent-release-tanpa-fee.svg)

Tanpa release, film bisa bermasalah saat ditayangkan di festival, YouTube, atau acara sekolah karena pemeran merasa tidak pernah memberi izin. Dokumen ini melindungi kedua pihak: pemeran tahu filmnya dipakai untuk apa, produksi punya bukti persetujuan tertulis. Untuk pemeran di bawah 18 tahun, orang tua atau wali ikut menandatangani.

## Isi Dokumen

- Identitas pemeran dan peran yang dimainkan, judul film dan pihak produksi.
- Persetujuan perekaman gambar dan suara serta penggunaan hasil rekaman untuk film dan publikasinya.
- Pernyataan partisipasi sukarela tanpa fee, dengan kebutuhan produksi seperti konsumsi dan transport ditanggung produksi bila disepakati.
- Batas penggunaan, misalnya festival, penayangan sekolah, dan kanal resmi produksi.
- Tanda tangan pemeran dan orang tua atau wali untuk pemeran anak, beserta tanggal.

## Cara Mengisi

1. Jelaskan isi surat dengan bahasa sederhana sebelum pemeran menandatangani.
2. Isi judul film, peran, dan batas penayangannya dengan jelas, jangan dikosongkan.
3. Minta tanda tangan sebelum syuting dimulai, bukan setelah film jadi.
4. Berikan salinan ke pemeran atau walinya dan simpan aslinya di folder produksi.
5. Bila pemeran menerima fee, gunakan perjanjian pemeran atau talent release dengan fee, bukan dokumen ini.

## Contoh Terisi: Layang-Layang Terakhir

Pada contoh Layang-Layang Terakhir, pemeran pendukung tampil sukarela tanpa fee untuk penayangan festival pelajar, sekolah, dan kanal SINEVERSE. Karena pemerannya masih pelajar, persetujuan orang tua atau wali dicantumkan dan jam syuting dibatasi agar tidak mengganggu sekolah. Nama dan data pada contoh seluruhnya fiktif.

## Kesalahan Umum

- Release ditandatangani setelah film selesai dan siap tayang.
- Batas penayangan tidak ditulis, pemeran kaget filmnya tampil di tempat yang tidak ia setujui.
- Pemeran anak menandatangani sendiri tanpa wali.
- Dokumen tanpa fee dipakai padahal pemeran dijanjikan bayaran.

## Dokumen yang Bisa Diunduh

Tombol unduh ada di bagian atas halaman ini. **Template Kosong** adalah file berkop SINEVERSE yang siap kamu isi untuk produksimu sendiri. **Contoh Terisi** adalah file yang sama, sudah diisi contoh film fiktif Layang-Layang Terakhir sebagai gambaran. **Contoh PDF** adalah versi PDF dari contoh terisi, enak dibaca di HP sebelum mengisi. Nama, alamat, dan angka pada contoh seluruhnya fiktif.$body$, null,
   'Template asli SINEVERSE untuk produksi pelajar; dokumen perjanjian dan release adalah contoh, bukan nasihat hukum, sesuaikan sebelum produksi komersial.', 'Redaksi SINEVERSE',
   'Untuk pembelajaran dan produksi film pelajar SINEVERSE.',
   'https://sineverse.online/illustrations/pustaka-template/09-talent-release-tanpa-fee.svg',
   'https://drive.google.com/uc?export=download&id=1TqZbcjEBGNwoli58UJE7ydNcbUmtfDCS', '09-Talent-Release-Tanpa-Fee.docx',
   'https://drive.google.com/uc?export=download&id=1zPcRyqCRyIfTG17ybbwaHAbLsPpnb51E', '09-Talent-Release-Tanpa-Fee-CONTOH.docx',
   'https://drive.google.com/uc?export=download&id=17eEHwMBcdEMrwwsqZZK0hejUNpQSXVir', '09-Talent-Release-Tanpa-Fee-CONTOH.pdf')
on conflict (id) do update set
  title = excluded.title, category = excluded.category, body = excluded.body,
  legal_basis = excluded.legal_basis, attribution = excluded.attribution,
  usage_limits = excluded.usage_limits, image_url = excluded.image_url,
  template_url = excluded.template_url, template_name = excluded.template_name,
  example_url = excluded.example_url, example_name = excluded.example_name,
  example_pdf_url = excluded.example_pdf_url,
  example_pdf_name = excluded.example_pdf_name;

insert into public.library_items
  (id, title, category, body, source_url, legal_basis, attribution, usage_limits,
   image_url, template_url, template_name, example_url, example_name,
   example_pdf_url, example_pdf_name)
values
  ('60000000-0000-0000-0000-000000000110', 'Template: 10 Location Release', 'Template', $body$Location Release adalah surat izin penggunaan lokasi syuting dari pemilik atau penanggung jawab tempat, misalnya rumah warga, warung, atau ruang sekolah. Isinya izin merekam di lokasi itu, waktu pemakaian, dan kewajiban produksi menjaga tempatnya.

## Untuk Apa Dokumen Ini

![Contoh 10 Location Release berkop SINEVERSE, terisi film Layang-Layang Terakhir](https://sineverse.online/illustrations/pustaka-template/10-location-release.svg)

Izin tertulis mencegah syuting dibubarkan di tengah jalan dan melindungi produksi bila ada keluhan setelahnya. Pemilik lokasi juga jelas haknya: tempat dikembalikan seperti semula, kerusakan diganti, dan balas jasa bila ada tertulis nominalnya.

## Isi Dokumen

- Identitas pemilik atau penanggung jawab lokasi dan alamat lokasi.
- Judul film, pihak produksi, tanggal dan jam pemakaian lokasi.
- Izin perekaman gambar dan suara serta penayangan hasil rekaman yang menampilkan lokasi.
- Balas jasa atau keterangan tanpa biaya, kewajiban menjaga kebersihan dan mengganti kerusakan.
- Tanda tangan pemilik lokasi dan pihak produksi.

## Cara Mengisi

1. Minta izin jauh sebelum hari syuting, jelaskan adegan apa yang diambil dan berapa orang yang datang.
2. Tulis tanggal, jam mulai, dan jam selesai yang realistis termasuk waktu beres-beres.
3. Foto kondisi lokasi sebelum dan sesudah syuting sebagai bukti pengembalian.
4. Samakan nominal balas jasa dengan angka di budget produksi.
5. Simpan surat bersama dokumen produksi dan bawa salinannya ke lokasi.

## Contoh Terisi: Layang-Layang Terakhir

Contoh izin Rumah Rani untuk syuting 24 sampai 25 Januari 2026 dengan balas jasa Rp200.000, sama dengan kategori lokasi di budget. Lapangan sekolah pada contoh yang sama berizin resmi tanpa biaya. Keduanya menunjukkan lokasi berbayar dan lokasi gratis sama-sama perlu izin tertulis.

## Kesalahan Umum

- Izin hanya lisan dari orang yang bukan pemilik atau penanggung jawab tempat.
- Jam pemakaian tidak ditulis, produksi dianggap mengganggu karena pulang terlalu malam.
- Nominal balas jasa berbeda dengan budget.
- Lokasi ditinggalkan berantakan, pemilik kapok meminjamkan lagi.

## Dokumen yang Bisa Diunduh

Tombol unduh ada di bagian atas halaman ini. **Template Kosong** adalah file berkop SINEVERSE yang siap kamu isi untuk produksimu sendiri. **Contoh Terisi** adalah file yang sama, sudah diisi contoh film fiktif Layang-Layang Terakhir sebagai gambaran. **Contoh PDF** adalah versi PDF dari contoh terisi, enak dibaca di HP sebelum mengisi. Nama, alamat, dan angka pada contoh seluruhnya fiktif.$body$, null,
   'Template asli SINEVERSE untuk produksi pelajar; dokumen perjanjian dan release adalah contoh, bukan nasihat hukum, sesuaikan sebelum produksi komersial.', 'Redaksi SINEVERSE',
   'Untuk pembelajaran dan produksi film pelajar SINEVERSE.',
   'https://sineverse.online/illustrations/pustaka-template/10-location-release.svg',
   'https://drive.google.com/uc?export=download&id=1JP2EXahqTs_kNFIk6c3L018J7xrT-l4z', '10-Location-Release.docx',
   'https://drive.google.com/uc?export=download&id=1qkwgzcZfuEmJrttGX8hs65tqIsBLJYao', '10-Location-Release-CONTOH.docx',
   'https://drive.google.com/uc?export=download&id=1_LN2HC0LAjjmdr6jfskZpcWWeYEGOCTI', '10-Location-Release-CONTOH.pdf')
on conflict (id) do update set
  title = excluded.title, category = excluded.category, body = excluded.body,
  legal_basis = excluded.legal_basis, attribution = excluded.attribution,
  usage_limits = excluded.usage_limits, image_url = excluded.image_url,
  template_url = excluded.template_url, template_name = excluded.template_name,
  example_url = excluded.example_url, example_name = excluded.example_name,
  example_pdf_url = excluded.example_pdf_url,
  example_pdf_name = excluded.example_pdf_name;

insert into public.library_items
  (id, title, category, body, source_url, legal_basis, attribution, usage_limits,
   image_url, template_url, template_name, example_url, example_name,
   example_pdf_url, example_pdf_name)
values
  ('60000000-0000-0000-0000-000000000111', 'Template: 11 Music Release', 'Template', $body$Music Release adalah surat izin penggunaan musik dalam film dari pencipta atau pemilik hak lagu, misalnya musisi sekolah atau komposer lokal yang membuat musik khusus untuk film pelajar.

## Untuk Apa Dokumen Ini

![Contoh 11 Music Release berkop SINEVERSE, terisi film Layang-Layang Terakhir](https://sineverse.online/illustrations/pustaka-template/11-music-release.svg)

Musik yang terdengar gratis di internet belum tentu boleh dipakai di film yang ditayangkan publik. Release ini membuktikan lagu dipakai dengan izin, untuk film apa, dan di penayangan mana saja, sehingga film aman masuk festival dan kanal resmi tanpa klaim hak cipta.

## Isi Dokumen

- Identitas pencipta atau pemilik hak musik dan judul lagu atau karya musiknya.
- Judul film dan pihak produksi yang memakai musik tersebut.
- Ruang lingkup izin: film, trailer, festival, penayangan sekolah, dan kanal resmi.
- Fee atau keterangan tanpa fee, serta kewajiban mencantumkan nama pencipta di kredit film.
- Tanda tangan pemilik hak musik dan pihak produksi.

## Cara Mengisi

1. Pastikan yang menandatangani benar-benar pencipta atau pemilik haknya, bukan sekadar pengunggah lagu.
2. Tulis judul lagu dan nama pencipta persis seperti yang akan tampil di kredit.
3. Sebutkan semua rencana penayangan sejak awal agar izinnya mencakup semuanya.
4. Samakan nominal fee dengan budget dan simpan file musik aslinya bersama suratnya.
5. Untuk musik dari pustaka bebas royalti, simpan bukti lisensinya sebagai pengganti release ini.

## Contoh Terisi: Layang-Layang Terakhir

Contoh musik pembuka dan penutup Layang-Layang Terakhir diizinkan penciptanya untuk film, festival pelajar, dan kanal SINEVERSE dengan fee Rp100.000, sama dengan angka di budget. Nama pencipta wajib tampil di kredit akhir film sesuai isi suratnya.

## Kesalahan Umum

- Memakai lagu terkenal dari internet tanpa izin karena merasa filmnya hanya untuk sekolah.
- Izin hanya untuk festival, lalu film diunggah ke kanal publik tanpa izin baru.
- Nama pencipta salah tulis di kredit film.
- Surat ditandatangani orang yang tidak memegang hak lagunya.

## Dokumen yang Bisa Diunduh

Tombol unduh ada di bagian atas halaman ini. **Template Kosong** adalah file berkop SINEVERSE yang siap kamu isi untuk produksimu sendiri. **Contoh Terisi** adalah file yang sama, sudah diisi contoh film fiktif Layang-Layang Terakhir sebagai gambaran. **Contoh PDF** adalah versi PDF dari contoh terisi, enak dibaca di HP sebelum mengisi. Nama, alamat, dan angka pada contoh seluruhnya fiktif.$body$, null,
   'Template asli SINEVERSE untuk produksi pelajar; dokumen perjanjian dan release adalah contoh, bukan nasihat hukum, sesuaikan sebelum produksi komersial.', 'Redaksi SINEVERSE',
   'Untuk pembelajaran dan produksi film pelajar SINEVERSE.',
   'https://sineverse.online/illustrations/pustaka-template/11-music-release.svg',
   'https://drive.google.com/uc?export=download&id=1BR_PsVYdE8x3qkUzDpKh97zNuiC3tj80', '11-Music-Release.docx',
   'https://drive.google.com/uc?export=download&id=1hoyjdPebQi6oPzcWmbVK4quijNdU-LSg', '11-Music-Release-CONTOH.docx',
   'https://drive.google.com/uc?export=download&id=1jjXLqwNjzf0fNsK2bw-Ua4s2-5Ia5w-C', '11-Music-Release-CONTOH.pdf')
on conflict (id) do update set
  title = excluded.title, category = excluded.category, body = excluded.body,
  legal_basis = excluded.legal_basis, attribution = excluded.attribution,
  usage_limits = excluded.usage_limits, image_url = excluded.image_url,
  template_url = excluded.template_url, template_name = excluded.template_name,
  example_url = excluded.example_url, example_name = excluded.example_name,
  example_pdf_url = excluded.example_pdf_url,
  example_pdf_name = excluded.example_pdf_name;

insert into public.library_items
  (id, title, category, body, source_url, legal_basis, attribution, usage_limits,
   image_url, template_url, template_name, example_url, example_name,
   example_pdf_url, example_pdf_name)
values
  ('60000000-0000-0000-0000-000000000112', 'Template: 12 Surat Perjanjian Pemeran Utama', 'Template', $body$Surat Perjanjian Kerja Pemeran Utama adalah kontrak tertulis antara produksi dan pemeran utama yang menerima fee: peran, jadwal, bayaran, hak dan kewajiban, sampai keselamatan pemeran anak.

## Untuk Apa Dokumen Ini

![Contoh 12 Surat Perjanjian Pemeran Utama berkop SINEVERSE, terisi film Layang-Layang Terakhir](https://sineverse.online/illustrations/pustaka-template/12-surat-perjanjian-pemeran-utama.svg)

Pemeran utama memikul beban terbesar film, jadi kesepakatannya tidak cukup lisan. Perjanjian ini mengunci jadwal, nominal dan waktu pembayaran fee, kewajiban hadir dan menjaga kerahasiaan cerita, serta perlindungan pemeran di bawah 18 tahun: pendampingan wali, batas jam syuting, dan tidak mengganggu sekolah.

## Isi Dokumen

- Identitas pihak produksi dan pemeran, judul film dan peran yang dimainkan.
- Jadwal syuting, lokasi, dan kewajiban pemeran selama produksi dan promosi.
- Nominal fee, cara dan waktu pembayaran, serta kebutuhan yang ditanggung produksi.
- Persetujuan perekaman dan penayangan, pencantuman nama di kredit.
- Pasal keselamatan anak dan tanda tangan wali untuk pemeran di bawah 18 tahun.

## Cara Mengisi

1. Sepakati jadwal dan fee sebelum tanda tangan, sesuaikan dengan kalender sekolah pemeran.
2. Tulis nominal fee dan tanggal pembayarannya dengan angka dan huruf yang jelas.
3. Jelaskan pasal keselamatan dan pendampingan wali kepada pemeran dan orang tuanya.
4. Tandatangani sebelum syuting, berikan salinan ke pemeran atau walinya.
5. Samakan nominal fee dengan budget produksi dan catat pembayarannya sebagai bukti.

## Contoh Terisi: Layang-Layang Terakhir

Contoh perjanjian pemeran utama Rani pada Layang-Layang Terakhir: syuting dua hari 24 sampai 25 Januari 2026, fee Rp300.000 sama dengan budget, dibayar setelah syuting selesai. Karena pemerannya 15 tahun, perjanjian ditandatangani juga oleh orang tua atau wali, jam syuting dibatasi, dan pemeran selalu didampingi selama di lokasi.

## Kesalahan Umum

- Fee hanya dijanjikan lisan tanpa nominal dan waktu pembayaran tertulis.
- Jadwal syuting bentrok ujian karena tidak dicek ke kalender sekolah.
- Pemeran anak dikontrak tanpa tanda tangan dan pendampingan wali.
- Nominal di perjanjian berbeda dengan budget dan bukti pembayaran.

## Dokumen yang Bisa Diunduh

Tombol unduh ada di bagian atas halaman ini. **Template Kosong** adalah file berkop SINEVERSE yang siap kamu isi untuk produksimu sendiri. **Contoh Terisi** adalah file yang sama, sudah diisi contoh film fiktif Layang-Layang Terakhir sebagai gambaran. **Contoh PDF** adalah versi PDF dari contoh terisi, enak dibaca di HP sebelum mengisi. Nama, alamat, dan angka pada contoh seluruhnya fiktif.$body$, null,
   'Template asli SINEVERSE untuk produksi pelajar; dokumen perjanjian dan release adalah contoh, bukan nasihat hukum, sesuaikan sebelum produksi komersial.', 'Redaksi SINEVERSE',
   'Untuk pembelajaran dan produksi film pelajar SINEVERSE.',
   'https://sineverse.online/illustrations/pustaka-template/12-surat-perjanjian-pemeran-utama.svg',
   'https://drive.google.com/uc?export=download&id=12w1r30psw6g5nDk5r0fdLJ6IOosgupaZ', '12-Surat-Perjanjian-Pemeran-Utama.docx',
   'https://drive.google.com/uc?export=download&id=14BIdoS4lnZw2qLTUv-C2ei2JhRSUrac-', '12-Surat-Perjanjian-Pemeran-Utama-CONTOH.docx',
   'https://drive.google.com/uc?export=download&id=1d_PXlPWepx4SfwuH5x1d0qh3cmvL5uaT', '12-Surat-Perjanjian-Pemeran-Utama-CONTOH.pdf')
on conflict (id) do update set
  title = excluded.title, category = excluded.category, body = excluded.body,
  legal_basis = excluded.legal_basis, attribution = excluded.attribution,
  usage_limits = excluded.usage_limits, image_url = excluded.image_url,
  template_url = excluded.template_url, template_name = excluded.template_name,
  example_url = excluded.example_url, example_name = excluded.example_name,
  example_pdf_url = excluded.example_pdf_url,
  example_pdf_name = excluded.example_pdf_name;

insert into public.library_items
  (id, title, category, body, source_url, legal_basis, attribution, usage_limits,
   image_url, template_url, template_name, example_url, example_name,
   example_pdf_url, example_pdf_name)
values
  ('60000000-0000-0000-0000-000000000113', 'Template: 13 Talent Release Extras dengan Fee', 'Template', $body$Talent Release Extras dengan Fee adalah surat persetujuan tampil untuk pemeran figuran atau extras yang menerima bayaran harian, misalnya siswa yang mengisi adegan lapangan atau keramaian warung.

## Untuk Apa Dokumen Ini

![Contoh 13 Talent Release Extras dengan Fee berkop SINEVERSE, terisi film Layang-Layang Terakhir](https://sineverse.online/illustrations/pustaka-template/13-talent-release-extras.svg)

Extras jumlahnya banyak dan sering datang hanya satu hari, tetapi izin tampilnya tetap wajib tertulis agar film aman ditayangkan. Dokumen ringkas ini mencatat identitas, hari tampil, nominal fee, dan persetujuan penayangan dalam satu lembar yang cepat diisi di lokasi.

## Isi Dokumen

- Identitas extras dan judul film, peran atau adegan yang diisi.
- Hari dan tanggal tampil serta lokasi syuting.
- Nominal fee harian dan keterangan pembayaran diterima.
- Persetujuan perekaman dan penayangan hasil rekaman untuk film dan publikasinya.
- Tanda tangan extras, dan wali untuk extras di bawah 18 tahun.

## Cara Mengisi

1. Siapkan lembar kosong sejumlah extras ditambah cadangan sebelum hari syuting.
2. Isi dan tandatangani saat extras tiba, sebelum masuk set.
3. Bayar fee sesuai nominal tertulis dan minta tanda terima pada lembar yang sama.
4. Untuk extras anak, pastikan izin orang tua atau wali sudah ada sebelumnya.
5. Arsipkan semua lembar release extras bersama dokumen produksi lainnya.

## Contoh Terisi: Layang-Layang Terakhir

Contoh extras adegan lapangan sekolah Layang-Layang Terakhir menerima fee Rp50.000 per hari, sama dengan angka extras di budget. Lembarnya diisi dan ditandatangani sebelum adegan diambil, dan pembayaran dicatat pada dokumen yang sama sebagai tanda terima.

## Kesalahan Umum

- Extras dibayar tunai tanpa catatan dan tanpa persetujuan tampil tertulis.
- Nominal fee tiap extras berbeda tanpa alasan dan tidak tertulis.
- Extras anak tampil tanpa izin wali karena dianggap hanya figuran.
- Lembar release tercecer dan tidak diarsipkan bersama dokumen produksi.

## Dokumen yang Bisa Diunduh

Tombol unduh ada di bagian atas halaman ini. **Template Kosong** adalah file berkop SINEVERSE yang siap kamu isi untuk produksimu sendiri. **Contoh Terisi** adalah file yang sama, sudah diisi contoh film fiktif Layang-Layang Terakhir sebagai gambaran. **Contoh PDF** adalah versi PDF dari contoh terisi, enak dibaca di HP sebelum mengisi. Nama, alamat, dan angka pada contoh seluruhnya fiktif.$body$, null,
   'Template asli SINEVERSE untuk produksi pelajar; dokumen perjanjian dan release adalah contoh, bukan nasihat hukum, sesuaikan sebelum produksi komersial.', 'Redaksi SINEVERSE',
   'Untuk pembelajaran dan produksi film pelajar SINEVERSE.',
   'https://sineverse.online/illustrations/pustaka-template/13-talent-release-extras.svg',
   'https://drive.google.com/uc?export=download&id=1pzEcFmbGBNNi9cSG2cqUcJlsfq73fqhb', '13-Talent-Release-Extras.docx',
   'https://drive.google.com/uc?export=download&id=1bSBJWy4VwhdzV58dkm09vEhEG7rkyLag', '13-Talent-Release-Extras-CONTOH.docx',
   'https://drive.google.com/uc?export=download&id=1dX3BxKACutE-buF7tCoBSOe3ZoawGeWg', '13-Talent-Release-Extras-CONTOH.pdf')
on conflict (id) do update set
  title = excluded.title, category = excluded.category, body = excluded.body,
  legal_basis = excluded.legal_basis, attribution = excluded.attribution,
  usage_limits = excluded.usage_limits, image_url = excluded.image_url,
  template_url = excluded.template_url, template_name = excluded.template_name,
  example_url = excluded.example_url, example_name = excluded.example_name,
  example_pdf_url = excluded.example_pdf_url,
  example_pdf_name = excluded.example_pdf_name;
