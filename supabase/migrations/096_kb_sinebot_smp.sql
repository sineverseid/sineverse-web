-- 096: Artikel knowledge base SINEBOT khusus jalur SMP.
-- Agar jawaban SINEBOT untuk siswa SMP sesuai menu dan alur jalur SMP
-- (Beranda, Belajar, Proyek, Karya, Komunitas sekolah, Profil),
-- bukan alur SMA/SMK. Bahasa sederhana untuk anak 12-15 tahun.

insert into public.ai_knowledge_base (title, category, content, status, audience_roles, version, published_at)
values
(
  'SMP: Mulai Belajar di Jalur SMP',
  'Jalur SMP',
  'Siswa SMP belajar lewat menu Belajar. Di sana ada kursus Membuat Film Pertamaku dengan 5 modul dan 12 pertemuan. Pertemuan dibuka berurutan: selesaikan satu pertemuan dulu, baru pertemuan berikutnya terbuka. Setiap pertemuan punya materi bacaan, kegiatan praktik dengan HP, dan tugas kecil. Menu Beranda menunjukkan pertemuan berikutnya dan badge yang sudah didapat. Bila ada yang membingungkan, tanyakan ke guru pendamping di sekolah.',
  'published', array['siswa'], 1, now()
),
(
  'SMP: Mengumpulkan Tugas',
  'Jalur SMP',
  'Tugas di jalur SMP dikumpulkan dari halaman pertemuan di menu Belajar. Baca dulu perintah tugasnya, kerjakan kegiatannya, lalu unggah hasil karyamu atau tulis jawabanmu sesuai perintah. Tugas kelompok film dikumpulkan lewat menu Proyek oleh kelompokmu. Setelah mengumpulkan, tunggu umpan balik dari mentor atau guru pendamping. Tidak perlu terburu-buru; yang penting kamu mencoba dan jujur dengan karyamu sendiri.',
  'published', array['siswa'], 1, now()
),
(
  'SMP: Badge dan Sertifikat Penyelesaian',
  'Jalur SMP',
  'Badge adalah tanda penghargaan yang kamu dapat saat menyelesaikan tahap belajar, misalnya selesai modul pertama atau menayangkan film kelompok. Badge terlihat di menu Profil dan Beranda. Di jalur SMP tidak ada nilai persentase dan tidak ada peringkat. Setelah menyelesaikan semua pertemuan dan film kelompok, kamu mendapat sertifikat penyelesaian. Penilaian memakai rubrik dengan bahasa sederhana: cerita, gambar, suara, kerja sama, dan tanggung jawab.',
  'published', array['siswa'], 1, now()
),
(
  'SMP: Proyek Film Kelompok',
  'Jalur SMP',
  'Di akhir program, kamu membuat film pendek 1 sampai 3 menit bersama kelompok berisi 4 sampai 6 teman dari sekolahmu. Kelompok dibentuk dengan bantuan guru pendamping. Di menu Proyek kamu bisa melihat kelompokmu, rencana film, dan jurnal proses. Setiap anggota punya peran, misalnya penulis cerita, kamerawan, pemain, atau editor. Film ditayangkan di kelas pada pertemuan terakhir.',
  'published', array['siswa'], 1, now()
),
(
  'SMP: Aman dan Sopan di SINEVERSE',
  'Jalur SMP',
  'Jaga data pribadimu: jangan membagikan nomor HP, alamat rumah, kata sandi, atau foto pribadi di SINEVERSE maupun internet. Komunitas jalur SMP hanya untuk teman satu sekolah dan diawasi guru pendamping serta admin; tulisanmu dibaca moderator dulu sebelum tampil. Minta izin sebelum memfilmkan orang lain. Bila ada yang membuatmu tidak nyaman, ceritakan segera ke guru pendamping atau orang tua/wali. Karya di menu Karya awalnya hanya terlihat olehmu; menampilkan karya ke etalase perlu izin orang tua dan pilihanmu sendiri.',
  'published', array['siswa'], 1, now()
)
on conflict do nothing;
