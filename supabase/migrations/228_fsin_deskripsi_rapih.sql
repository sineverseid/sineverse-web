-- SINEVERSE — Migrasi 228: deskripsi FSIN 2027 dirapikan.
-- Perintah Founder 27 Desember 2026: "Dirapihin lagi biar ga acak
-- acakan begini" (ss halaman detail FSIN: deskripsi satu dinding
-- teks). Isi fakta sama persis dengan migrasi 226, hanya ditulis
-- ulang terstruktur: paragraf pembuka singkat, lalu subjudul
-- "## " dan poin "- " yang dirender EventsPage sebagai subjudul +
-- daftar poin. Tautan juknis tetap di dalam deskripsi supaya tombol
-- "Baca Petunjuk Teknis (Juknis)" tetap muncul.
-- Idempotent: update berdasarkan judul, aman dijalankan ulang.

update public.events
set description = 'Kompetisi film pendek fiksi nasional bertema "Layar Kita, Suara Kita", mengangkat isu disabilitas dan inklusi.

## Siapa yang bisa ikut
- Siswa aktif SMP, SMA, SMK, SLB, atau sederajat se-Indonesia (Kategori Pelajar)
- Pendaftaran GRATIS

## Ketentuan film
- Film fiksi berdurasi 5–10 menit, termasuk title card dan credit title
- Diproduksi setelah 1 Januari 2026
- Boleh direkam dengan HP

## Batas waktu & hadiah
- Penerimaan karya ditutup 3 Januari 2027
- Film fiksi terbaik pelajar menerima Saujana Future Filmmakers Award: Rp7.000.000 + Piala Saujana Perak + sertifikat (total apresiasi festival Rp35.000.000)
- Festival puncak dan penganugerahan: 20 Januari 2027 di Gedung A Kementerian Kebudayaan, Jakarta

## Cara ikut
- Baca petunjuk teknisnya dulu: https://bit.ly/juknisfsin2027
- Lalu daftar dan kirim karya di formulir resmi penyelenggara lewat tombol tautan resmi di bawah

SINEVERSE hanya meneruskan informasi ini; pendaftaran tidak dilakukan di SINEVERSE.'
where title = 'FSIN 2027 — Festival Sinema Inklusi Nusantara (Kategori Pelajar)';
