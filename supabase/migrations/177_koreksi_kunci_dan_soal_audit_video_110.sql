-- Migrasi 177: koreksi penilaian Sineas Muda dari audit kesesuaian
-- 110 video materi Model 2 v4 (21 Desember 2026), disetujui Arif
-- ("perbaiki semua").
--
-- 1) Tujuh kunci jawaban yang salah dibetulkan ke opsi yang diajarkan
--    lesson/video pertemuan asalnya:
--    - Kursus 2 posttest 17: durasi skenario 5-8 halaman.
--    - Kursus 3 posttest 6: horizon di atas kepala = high angle.
--    - Kursus 6 posttest 15: musik 2-4 desibel di bawah dialog.
--    - Kursus 7 posttest 2: Nanook of the North = kehidupan Inuit.
--    - Kursus 8 posttest 1, 2, 6: departemen below the line,
--      rantai komando bertemu di 1st AD, lined script.
-- 2) Tiga soal yang materinya tidak diajarkan di video diganti soal
--    dari materi pertemuan slot yang sama:
--    - Kursus 3 posttest 16 (jatah P8 Storyboard digital).
--    - Kursus 5 posttest 4 (jatah P2 Mengenal software editing).
--    - Kursus 8 pretest 3 (jatah P3 Penulis skenario dan
--      script supervisor).
-- 3) Sisa editorial "[Perlu ditinjau mentor]" di akhir content lesson
--    dibuang bila ada (di database live 21 Des 2026 tidak ditemukan;
--    update ini berjaga untuk instalasi dari seed lama).
--
-- Idempotent: setiap update hanya menyentuh baris yang masih memuat
-- soal/kunci lama, jadi menjalankan ulang migrasi ini aman.

begin;

-- ===== 1) Koreksi tujuh kunci jawaban =====

-- Kursus 2 (Penulisan Skenario) posttest soal 17.
update public.quiz_questions qq
set correct_answer = '5 sampai 8 menit, karena satu halaman kira-kira satu menit layar'
from public.quizzes qz, public.lessons l, public.modules m, public.courses c
where qq.quiz_id = qz.id and qz.lesson_id = l.id and l.module_id = m.id
  and m.course_id = c.id
  and c.title = 'Penulisan Skenario'
  and qz.kind = 'posttest' and coalesce(qz.is_archived, false) = false
  and qq.order_index = 16
  and qq.correct_answer = '30 menit';

-- Kursus 3 (Pembuatan Storyboard) posttest soal 6.
update public.quiz_questions qq
set correct_answer = 'tinggi (high angle)'
from public.quizzes qz, public.lessons l, public.modules m, public.courses c
where qq.quiz_id = qz.id and qz.lesson_id = l.id and l.module_id = m.id
  and m.course_id = c.id
  and c.title = 'Pembuatan Storyboard'
  and qz.kind = 'posttest' and coalesce(qz.is_archived, false) = false
  and qq.order_index = 5
  and qq.correct_answer = 'rendah (low angle)';

-- Kursus 6 (Tata Suara & Musik Film) posttest soal 15.
update public.quiz_questions qq
set correct_answer = '2 sampai 4 desibel di bawah dialog'
from public.quizzes qz, public.lessons l, public.modules m, public.courses c
where qq.quiz_id = qz.id and qz.lesson_id = l.id and l.module_id = m.id
  and m.course_id = c.id
  and c.title = 'Tata Suara & Musik Film'
  and qz.kind = 'posttest' and coalesce(qz.is_archived, false) = false
  and qq.order_index = 14
  and qq.correct_answer = '10 desibel di atas dialog';

-- Kursus 7 (Film Dokumenter) posttest soal 2.
update public.quiz_questions qq
set correct_answer = 'Kehidupan Inuit'
from public.quizzes qz, public.lessons l, public.modules m, public.courses c
where qq.quiz_id = qz.id and qz.lesson_id = l.id and l.module_id = m.id
  and m.course_id = c.id
  and c.title = 'Film Dokumenter'
  and qz.kind = 'posttest' and coalesce(qz.is_archived, false) = false
  and qq.order_index = 1
  and qq.correct_answer = 'Kehidupan di kota besar';

-- Kursus 8 (Mengenal Jobdesk Crew Film) posttest soal 1.
update public.quiz_questions qq
set correct_answer = 'produksi, kamera, listrik dan grip, suara, artistik, serta pasca-produksi'
from public.quizzes qz, public.lessons l, public.modules m, public.courses c
where qq.quiz_id = qz.id and qz.lesson_id = l.id and l.module_id = m.id
  and m.course_id = c.id
  and c.title = 'Mengenal Jobdesk Crew Film'
  and qz.kind = 'posttest' and coalesce(qz.is_archived, false) = false
  and qq.order_index = 0
  and qq.correct_answer = 'pemeran utama, pemeran pendukung, dan figuran';

-- Kursus 8 posttest soal 2.
update public.quiz_questions qq
set correct_answer = '1st AD'
from public.quizzes qz, public.lessons l, public.modules m, public.courses c
where qq.quiz_id = qz.id and qz.lesson_id = l.id and l.module_id = m.id
  and m.course_id = c.id
  and c.title = 'Mengenal Jobdesk Crew Film'
  and qz.kind = 'posttest' and coalesce(qz.is_archived, false) = false
  and qq.order_index = 1
  and qq.correct_answer = 'editor';

-- Kursus 8 posttest soal 6.
update public.quiz_questions qq
set correct_answer = 'naskah yang digarisi per take untuk editor'
from public.quizzes qz, public.lessons l, public.modules m, public.courses c
where qq.quiz_id = qz.id and qz.lesson_id = l.id and l.module_id = m.id
  and m.course_id = c.id
  and c.title = 'Mengenal Jobdesk Crew Film'
  and qz.kind = 'posttest' and coalesce(qz.is_archived, false) = false
  and qq.order_index = 5
  and qq.correct_answer = 'naskah yang ditulis dengan garis tepi lebar';

-- ===== 2) Ganti tiga soal di luar materi video =====

-- Kursus 3 posttest soal 16 (jatah P8 Storyboard digital):
-- soal harga/platform aplikasi diganti kebiasaan thumbnail kertas
-- yang diajarkan lesson dan video P8.
update public.quiz_questions qq
set question = 'Sebelum menggambar panel final di aplikasi, kebiasaan baik yang disarankan lesson ini adalah ...',
    options = '["langsung memberi warna pada semua panel", "membuat thumbnail cepat di kertas untuk menguji komposisi", "menghapus storyboard kertasnya", "memilih aplikasi yang paling mahal"]'::jsonb,
    correct_answer = 'membuat thumbnail cepat di kertas untuk menguji komposisi'
from public.quizzes qz, public.lessons l, public.modules m, public.courses c
where qq.quiz_id = qz.id and qz.lesson_id = l.id and l.module_id = m.id
  and m.course_id = c.id
  and c.title = 'Pembuatan Storyboard'
  and qz.kind = 'posttest' and coalesce(qz.is_archived, false) = false
  and qq.order_index = 15
  and qq.question like 'Catatan penting soal aplikasi: Procreate%';

-- Kursus 5 (Editing Film) posttest soal 4 (jatah P2 Mengenal software
-- editing): soal nama versi berbayar diganti prinsip memilih aplikasi
-- yang diajarkan lesson dan video P2.
update public.quiz_questions qq
set question = 'Prinsip memilih aplikasi editing menurut lesson ini adalah ...',
    options = '["pilih yang paling mahal supaya hasilnya bagus", "pilih yang paling populer di media sosial", "pilih yang bisa berjalan lancar di perangkatmu dan yang kamu mau pelajari sungguh-sungguh", "pilih yang hanya dipakai editor profesional"]'::jsonb,
    correct_answer = 'pilih yang bisa berjalan lancar di perangkatmu dan yang kamu mau pelajari sungguh-sungguh'
from public.quizzes qz, public.lessons l, public.modules m, public.courses c
where qq.quiz_id = qz.id and qz.lesson_id = l.id and l.module_id = m.id
  and m.course_id = c.id
  and c.title = 'Editing Film'
  and qz.kind = 'posttest' and coalesce(qz.is_archived, false) = false
  and qq.order_index = 3
  and qq.question like 'DaVinci Resolve gratis sudah sangat lengkap%';

-- Kursus 8 pretest soal 3 (jatah P3 Penulis skenario dan script
-- supervisor): soal logline/sinopsis diganti tugas script supervisor
-- yang diajarkan lesson dan video P3.
update public.quiz_questions qq
set question = 'Script supervisor bertugas menjaga ...',
    options = '["jadwal syuting dan call sheet", "kontinuitas antartake, seperti posisi benda, tangan aktor, dan dialog, agar potongan film bisa disambung dengan wajar", "anggaran dan biaya produksi harian", "kamera dan pencahayaan di lokasi"]'::jsonb,
    correct_answer = 'kontinuitas antartake, seperti posisi benda, tangan aktor, dan dialog, agar potongan film bisa disambung dengan wajar'
from public.quizzes qz, public.lessons l, public.modules m, public.courses c
where qq.quiz_id = qz.id and qz.lesson_id = l.id and l.module_id = m.id
  and m.course_id = c.id
  and c.title = 'Mengenal Jobdesk Crew Film'
  and qz.kind = 'pretest' and coalesce(qz.is_archived, false) = false
  and qq.order_index = 2
  and qq.question like 'Sebelum menulis draf skenario, penulis biasanya menyiapkan%';

-- ===== 3) Buang sisa editorial di akhir content lesson =====
-- Hanya penanda persis di ujung teks; isi lain tidak disentuh.
update public.lessons
set content = regexp_replace(content, '\s*\[Perlu ditinjau mentor\]\s*$', '')
where content ~ '\[Perlu ditinjau mentor\]\s*$';

commit;
