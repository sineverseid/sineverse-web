-- SINEVERSE — Migrasi 227: poster FSIN 2027 versi jelas (1080x1350).
-- Perintah Founder 27 Desember 2026: poster jangan kepotong dan harus
-- jelas/pratinjau. URL lama w512-h640 diganti s1600 dari sumber poster
-- resmi yang sama (blogger.googleusercontent.com), terverifikasi
-- 1080x1350 pada 27 Des 2026. Tampilan utuh + pratinjau layar penuh
-- ditangani frontend (EventsPage). Idempotent: update berdasarkan judul.
update public.events
set poster_url = 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEi1wzcGCprD-iNoE5WIhVBU6bMDQ-MUy1AX1nQHbFUKSNlXyAbqPvuWtP7fw0O3CZ-hme7EPcUGut9e3uDuWxmoZgvuKA37u9fCZSgpm2fpt2xZtIpVaEW0vhEaq_fhkZBea34-SU2NNOWrRT2FlxDOhm7AQ-bHe2hF7lhXd3A5rA-1DDmzLXM6gtSliM0/s1600/1.jpg'
where title = 'FSIN 2027 — Festival Sinema Inklusi Nusantara (Kategori Pelajar)';
