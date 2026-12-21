-- 201: Unggah tugas/lampiran/bahan ajar tanpa batas ukuran di aplikasi
-- (Arif, 21 Des 2026). Bucket submission-files & discussion-attachments
-- memang sudah tanpa file_size_limit; lesson-resources diturunkan dari
-- 100 MB menjadi tanpa batas bucket. Batas teknis global proyek tetap
-- 50 MB per file (paket gratis Supabase, terverifikasi via Management
-- API config/storage 21 Des 2026) dan tidak bisa dinaikkan tanpa paket
-- berbayar.
--
-- Akar bug unggah tugas Cilik bukan di database: aplikasi memakai
-- upsert:true yang menuntut kebijakan UPDATE, sedangkan bucket hanya
-- punya INSERT + SELECT. Perbaikan di kode: INSERT biasa + nama unik.
update storage.buckets
set file_size_limit = null
where id = 'lesson-resources';
