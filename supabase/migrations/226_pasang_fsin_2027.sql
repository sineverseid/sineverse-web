-- SINEVERSE — Migrasi 226: pasang FSIN 2027 sebagai acara eksternal.
-- Perintah Founder 27 Desember 2026: "Setuju, pasang FSIN 2027 di
-- platform sekarang". FSIN (Festival Sinema Inklusi Nusantara) 2027
-- diselenggarakan Yayasan Happyself Harmony Family bersama Kementerian
-- Kebudayaan RI, Dana Indonesiaraya, LPDP, KCFI, dan Inklusi Film
-- Indonesia. SINEVERSE hanya meneruskan informasi; pendaftaran dan
-- pengiriman karya dilakukan di formulir resmi penyelenggara, bukan
-- di SINEVERSE. Karena itu dipasang sebagai events.kind='external'
-- (tanpa pendaftaran di aplikasi), bukan kompetisi internal.
-- Fakta dicek 27 Des 2026: kategori Pelajar SMP/SMA/SMK/SLB, gratis,
-- film fiksi 5-10 menit, tema "Layar Kita, Suara Kita", penerimaan
-- karya 9 Des 2026 - 3 Jan 2027, Saujana Future Filmmakers Award
-- pelajar Rp7.000.000 + piala + sertifikat, festival puncak 20 Jan
-- 2027 di Gedung A Kementerian Kebudayaan, Jakarta. Tautan formulir
-- dan juknis diverifikasi hidup (HTTP 200) pada hari yang sama.
-- Idempotent: hanya menyisipkan bila belum ada acara berjudul sama.

insert into public.events (
  title, description, kind, organizer, official_link,
  starts_at, ends_at, location, capacity, poster_url, created_by
)
select
  'FSIN 2027 — Festival Sinema Inklusi Nusantara (Kategori Pelajar)',
  'Kompetisi film pendek fiksi nasional bertema "Layar Kita, Suara Kita", mengangkat isu disabilitas dan inklusi. Kategori Pelajar terbuka untuk siswa aktif SMP, SMA, SMK, SLB, atau sederajat se-Indonesia. Pendaftaran GRATIS. Durasi film 5–10 menit (termasuk title card dan credit title), diproduksi setelah 1 Januari 2026, boleh direkam dengan HP. Penerimaan karya ditutup 3 Januari 2027. Film fiksi terbaik pelajar menerima Saujana Future Filmmakers Award: Rp7.000.000 + Piala Saujana Perak + sertifikat (total apresiasi festival Rp35.000.000). Festival puncak dan penganugerahan 20 Januari 2027 di Gedung A Kementerian Kebudayaan, Jakarta. Baca petunjuk teknisnya dulu: https://bit.ly/juknisfsin2027 — lalu daftar dan kirim karya di formulir resmi penyelenggara lewat tombol tautan resmi di halaman ini. SINEVERSE hanya meneruskan informasi ini; pendaftaran tidak dilakukan di SINEVERSE.',
  'external',
  'Yayasan Happyself Harmony Family bersama Kementerian Kebudayaan RI, Dana Indonesiaraya, LPDP, KCFI, dan Inklusi Film Indonesia',
  'https://bit.ly/daftarFSIN2027',
  '2027-01-20T00:00:00+07:00'::timestamptz,
  '2027-01-20T23:59:59+07:00'::timestamptz,
  'Gedung A Kementerian Kebudayaan, Jakarta',
  null,
  'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEi1wzcGCprD-iNoE5WIhVBU6bMDQ-MUy1AX1nQHbFUKSNlXyAbqPvuWtP7fw0O3CZ-hme7EPcUGut9e3uDuWxmoZgvuKA37u9fCZSgpm2fpt2xZtIpVaEW0vhEaq_fhkZBea34-SU2NNOWrRT2FlxDOhm7AQ-bHe2hF7lhXd3A5rA-1DDmzLXM6gtSliM0/w512-h640-rw/1.jpg',
  null
where not exists (
  select 1 from public.events
  where title = 'FSIN 2027 — Festival Sinema Inklusi Nusantara (Kategori Pelajar)'
);
