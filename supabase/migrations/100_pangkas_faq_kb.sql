-- 100 — Pangkas isi FAQ + KB Pusat Bantuan (keputusan Founder 12 Des 2026:
-- terlalu banyak tulisan = malas dibaca). Substansi dipertahankan,
-- istilah LMS Inggris umum tetap (Quiz, Gradebook, Reply, course, lesson).
-- Artikel Jalur SMP sudah ringkas, tidak diubah.

-- FAQ (7)
update public.ai_faq set
  question = 'Saya lupa password. Bagaimana cara masuk lagi?',
  answer = 'Halaman Masuk belum punya tautan lupa password. Bila masih login di perangkat lain, ganti password dari halaman Profil (minimal 6 karakter). Bila sudah keluar, email ke sineverse.id@gmail.com dari email pendaftaranmu.'
where question like 'Saya lupa kata sandi%';

update public.ai_faq set
  answer = 'Nilai minimum lulus 70. Nilai akhir: pretest 5%, posttest 15%, tugas mingguan 30%, tugas praktik akhir 40%, partisipasi diskusi 10%. Komponen yang belum ada nilainya tidak dihitung nol. Sertifikat hanya untuk yang lulus.'
where question like 'Berapa nilai minimum%';

update public.ai_faq set
  answer = 'Buka halaman Verifikasi Sertifikat, masukkan nomor serial atau pindai QR di sertifikat. VALID = asli dan berlaku, REVOKED = dicabut, NOT FOUND = serial tidak ditemukan, INACTIVE = belum aktif. Bisa dibuka tanpa login.'
where question like 'Apakah sertifikat saya asli%';

update public.ai_faq set
  answer = 'Film Publik bisa dilihat semua orang, termasuk tamu, dan diulas pengguna yang login. Film Privat hanya kamu dan admin. Draf tidak tampil di Etalase.'
where question like 'Siapa yang bisa melihat film%';

update public.ai_faq set
  question = 'Apakah saya harus login untuk melihat Etalase dan Acara?',
  answer = 'Tidak. Etalase, Acara, Pustaka, dan perkenalan fitur terbuka untuk tamu. Login perlu untuk ikut course, quiz, tugas, nilai, komunitas, proyek, pencari kru, dan daftar acara.'
where question like 'Apakah saya harus login%';

update public.ai_faq set
  answer = 'Gratis. Pendaftaran dan course tidak meminta pembayaran; tidak ada halaman harga atau paket berbayar.'
where question like 'Apakah SINEVERSE gratis%';

update public.ai_faq set
  answer = 'Email ke sineverse.id@gmail.com. Sebutkan nama akun, email pendaftaran, dan masalahmu. Belum ada formulir kontak atau chat admin di aplikasi.'
where question like 'Bagaimana cara menghubungi admin%';

-- KB Akademi (5)
update public.ai_knowledge_base set content =
'Course tersusun atas modul berisi beberapa lesson, dikerjakan berurutan: modul berikutnya terbuka setelah modul sebelumnya selesai.

1. Buka course, pilih lesson.
2. Tonton video di bagian Video Materi bila ada; bila tidak bisa diputar, tekan Buka Video.
3. Baca Tentang Materi dan Materi Tambahan.
4. Kerjakan pretest sebelum belajar, posttest sesudahnya.
5. Tekan Tandai Selesai; kamu lanjut ke lesson berikutnya.

Progres hanya tercatat untuk siswa terdaftar. Admin mode pantau dan pratinjau mentor tidak tercatat.'
where title = 'Cara Membuka Materi dan Menandai Lesson Selesai';

update public.ai_knowledge_base set
  title = 'Cara Mengerjakan Quiz',
  content =
'Quiz dikerjakan dari halaman lesson atau course. Ada pretest, posttest, dan quiz biasa; hanya pretest dan posttest masuk nilai akhir.

1. Pilih quiz, periksa jenis, nilai lulus, dan batas percobaan.
2. Jawab soal, tekan Kirim Jawaban.
3. Nilai langsung tampil, termasuk nilai terbaikmu.
4. Bila percobaan tersisa, boleh kerjakan ulang untuk memperbaiki nilai.

Riwayat percobaan tampil di bawah soal. Pratinjau mentor tidak tercatat.'
where title = 'Cara Mengerjakan Kuis';

update public.ai_knowledge_base set content =
'Course hanya bisa diambil setelah login. Tamu bisa melihat daftarnya.

1. Buka menu Akademi, pilih course.
2. Tekan Ambil Course. Bila memakai Kode Akses, masukkan kode dari mentor lalu Konfirmasi Kode.
3. Setelah terdaftar, semua lesson, quiz, dan tugas terbuka.

Course tanpa mentor: tombolnya Ikuti untuk Bergabung (daftar tunggu). Kamu jadi peserta setelah ada mentor dan pendaftaran diproses.'
where title = 'Cara Mengikuti Course di Academy';

update public.ai_knowledge_base set content =
'Hanya siswa terdaftar yang bisa mengumpulkan tugas course-nya. Semua tugas dan tenggat ada di halaman Tenggat.

1. Buka tugas, baca deskripsi dan rubriknya.
2. Isi jawaban teks dan/atau unggah file (minimal salah satu).
3. Belum siap? Simpan sebagai draf di perangkatmu.
4. Tekan kirim. Status awal: belum dinilai.

Kirim ulang boleh; yang dinilai pengiriman terbaru. Nilai dan feedback mentor tampil di halaman tugas yang sama.'
where title = 'Cara Mengumpulkan Tugas';

update public.ai_knowledge_base set content =
'Pretest mengukur pengetahuan awal (bobot 5%), posttest pemahaman setelah belajar (15%). Keduanya masuk nilai akhir.

1. Pretest di awal halaman lesson, posttest di akhir.
2. Baca petunjuk dan nilai lulus, jawab semua soal, tekan Kirim Jawaban.
3. Nilai langsung tampil; sisa percobaan berkurang bila dibatasi.

Kerjakan pretest sebelum belajar, posttest sesudahnya. Yang dipakai nilai terbaik. Quiz biasa tidak masuk nilai akhir.'
where title like 'Pretest dan Posttest%';

-- KB lain (10)
update public.ai_knowledge_base set content =
'Tamu bisa melihat acara; mendaftar perlu login.

1. Menu Acara, tab Kalender, pilih acara.
2. Tekan Daftar Acara. Bila penuh, tombolnya Kapasitas Penuh.
3. Berubah pikiran? Tekan Batalkan Pendaftaran.

Kompetisi/festival ada di tab Kompetisi dan Festival. Kompetisi pihak luar daftarnya di situs penyelenggara lewat tautan resmi di halaman detail.'
where title like 'Acara dan Kompetisi%';

update public.ai_knowledge_base set content =
'Khusus admin, dari Admin Panel.

Lamaran mentor: periksa yang Menunggu persetujuan, lalu setujui (peran otomatis jadi mentor), tolak (bisa melamar lagi), atau minta revisi dengan catatan.

Juga dari Admin Panel: pengajuan mengampu course, pengajuan sekolah baru, halaman Pengguna, Enrollment, Sertifikat (terbitkan/cabut), Moderasi, dan Analitik.

Keputusan penting tercatat di log audit. Jangan ubah peran di luar alur persetujuan.'
where title like 'Panduan Dasar untuk Admin%';

update public.ai_knowledge_base set content =
'Masuk memakai email dan password saat mendaftar.

1. Buka halaman Masuk, isi email dan password, tekan Masuk. Tombol Lihat memeriksa ketikan.
2. Baru mendaftar? Verifikasi email dulu (cek kotak masuk dan spam).

Gagal masuk: samakan email dengan saat mendaftar (tanpa spasi), periksa huruf besar/kecil password, pastikan koneksi stabil.

Ganti password dari halaman Profil (minimal 6 karakter). Lupa password dan sudah keluar: email sineverse.id@gmail.com dari email pendaftaranmu.'
where title like 'Cara Masuk ke SINEVERSE%';

update public.ai_knowledge_base set content =
'Daftar sebagai Pelajar atau Mentor (Pengajar) dari halaman Daftar. Akun admin ditetapkan pengelola, tidak bisa dibuat di sini.

1. Pilih jenis pendaftaran.
2. Isi nama lengkap; username terisi otomatis dan bisa diubah (huruf kecil, angka, tanda hubung, garis bawah; minimal 3 karakter).
3. Isi email aktif dan password minimal 8 karakter.
4. Pilih provinsi, kabupaten/kota, lalu sekolahmu. Belum terdaftar? Pilih Sekolah saya belum terdaftar, isi nama dan NPSN bila tahu; admin meninjau.
5. Kirim, lalu verifikasi email lewat tautan atau kode 8 digit.

Pelajar SMP: akun aktif setelah persetujuan orang tua/wali.'
where title = 'Cara Mendaftar Akun SINEVERSE';

update public.ai_knowledge_base set content =
'Komunitas adalah kelompok filmmaker pelajar per sekolah, daerah, atau minat. Bergabung perlu login.

1. Menu Komunitas, pilih komunitas.
2. Tekan Gabung; kamu bisa ikut diskusi dan melihat karya anggota. Mentor bergabung sebagai Pembimbing.

Belum ada komunitasnya? Usulkan dari halaman Komunitas; admin meninjau, dan bila disetujui kamu otomatis jadi anggota. Keluar bisa kapan saja dari halaman detail.'
where title like 'Komunitas: Cara Bergabung%';

update public.ai_knowledge_base set content =
'Mentor daftar lewat formulir pendaftaran, bukan dari akun siswa.

1. Pilih Daftar sebagai Mentor (Pengajar).
2. Isi profesi saat ini dan pilih minimal satu dari 12 bidang keahlian (atau Lainnya).
3. Afiliasi sekolah/institusi opsional. Lengkapi data, kirim.

Peran mentor aktif setelah lamaran disetujui admin. Sesudahnya kamu bisa mengajukan mengampu course dari tab Pengajuan di Mentor Workspace. Ditolak? Hubungi sineverse.id@gmail.com.'
where title = 'Cara Mengajukan Diri sebagai Mentor';

update public.ai_knowledge_base set content =
'Nilai akhir: pretest 5%, posttest 15%, tugas mingguan 30%, tugas praktik akhir 40%, partisipasi diskusi 10%. Minimum lulus 70. Detailnya di halaman Gradebook.

Komponen kosong tampil sebagai strip, bukan nol; nilai akhir dihitung dari komponen yang ada. Feedback mentor ada di riwayat pengumpulan tiap tugas.

Quiz memakai nilai terbaik, tugas memakai pengiriman terbaru yang dinilai. Quiz biasa tidak masuk nilai akhir. Nilai terasa keliru? Sampaikan lewat diskusi course atau ke admin.'
where title = 'Cara Melihat Nilai dan Umpan Balik Mentor';

update public.ai_knowledge_base set content =
'Proyek adalah tempat merencanakan film bersama kru lintas sekolah.

1. Menu Proyek, Buat Proyek Baru (dari nol atau template), isi judul dan deskripsi, tekan Buat Proyek.
2. Cari kru di menu Pencari Kru berdasarkan nama, peran, keahlian, atau kabupaten/kota.
3. Hanya anggota yang membuka diri untuk kru yang tampil; email tidak pernah ditampilkan.
4. Mengundang kru harus punya proyek dulu.

Tidak ada yang cocok? Longgarkan filter pencarian.'
where title = 'Cara Membuat Proyek dan Mencari Kru';

update public.ai_knowledge_base set content =
'Sertifikat diterbitkan mentor/admin untuk siswa lulus (nilai akhir minimal 70, dicek ulang di server).

Lihat sertifikatmu di tab Sertifikat Saya (halaman Acara) atau halaman Sertifikat. Unduh sebagai PNG; yang dicabut tidak bisa diunduh dan berpratinjau pita DICABUT.

Keaslian bisa diperiksa siapa saja tanpa login di halaman Verifikasi Sertifikat: masukkan nomor serial atau pindai QR. VALID, REVOKED, NOT FOUND, atau INACTIVE.'
where title = 'Sertifikat Course dan Cara Memverifikasinya';

update public.ai_knowledge_base set
  title = 'Cara Mempublikasikan Film ke Etalase',
  content =
'Film Etalase berasal dari proyek akhir yang disetujui mentor; tidak bisa unggah langsung.

1. Kirim proyek akhir, tunggu penilaian dan persetujuan mentor.
2. Di halaman detail proyek akhir, isi formulir Publikasikan ke Etalase.
3. Unggah poster film aslimu sendiri. Tanpa poster tidak bisa terbit.
4. Tekan Publikasikan; film tampil di Etalase.

Atur visibilitas di halaman detail film: Publik dilihat dan diulas semua orang, Privat hanya kamu dan admin.'
where title = 'Cara Mempublikasikan Film ke Showcase';
