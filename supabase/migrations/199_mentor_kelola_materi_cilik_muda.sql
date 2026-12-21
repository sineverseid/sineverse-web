-- 199: Mentor Sineas Cilik & Muda mengelola materi sendiri
-- (perintah Arif 21 Des 2026).
--
-- Masalah: isi ruang belajar Cilik (headline, kalimat inti, misi,
-- catatan, prompt forum, tujuan) dan soal Pretest/Posttest Cilik
-- selama ini hardcoded di frontend (src/lib/smpCilik*.ts), jadi
-- editan mentor di database tidak tampil ke siswa. Selain itu
-- kebijakan tulis lessons/modules/quizzes/assignments hanya
-- mengizinkan courses.mentor_id, sehingga co-teacher yang
-- ditugaskan di course_teachers tidak bisa menulis konten,
-- padahal lesson_resources/quiz_questions/rubrics sudah memakai
-- is_course_teacher (mentor utama + co-teacher).
--
-- Isi migrasi:
-- 1. lessons.mentor_content jsonb {headline, core, mission, note,
--    forum, goal}, di-seed dari hardcoded TS untuk 12 pertemuan
--    Cilik (hanya bila masih kosong, editan mentor tidak ditimpa).
-- 2. Soal Cilik di-seed ke quizzes/quiz_questions: Pretest 5 soal
--    dan Posttest 10 soal per pertemuan (180 soal), judul pola
--    Muda 'Pretest Pertemuan N - Membuat Film Pertamaku'.
--    Idempotent: hanya bila kuis/soal belum ada.
-- 3. RPC get_cilik_quiz / submit_cilik_quiz: siswa mengambil soal
--    TANPA kunci jawaban dan dinilai di server; skor bintang
--    terbaik tercatat lewat record_cilik_quiz_score (gerbang
--    urutan langkah 197 tetap berlaku).
-- 4. RLS tulis lessons/modules/quizzes/assignments disamakan
--    memakai is_course_teacher(course): mentor utama dan
--    co-teacher yang ditugaskan bisa mengelola konten kursusnya,
--    mentor lain tetap ditolak. courses/profiles/keuangan/
--    dokumen tidak diubah.

begin;

-- ------------------------------------------------------------------
-- 1. Kolom konten yang bisa diedit mentor + seed 12 pertemuan Cilik
-- ------------------------------------------------------------------
alter table public.lessons
  add column if not exists mentor_content jsonb;

comment on column public.lessons.mentor_content is
  'Konten pertemuan yang diedit mentor: {headline, core, mission, note, forum, goal}. Null = pakai bawaan frontend.';

with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), seed (n, content) as (values
  (1, '{"headline":"Kenali Shot Size","core":"Tiga framing, tiga rasa.","mission":"Foto 1 benda di rumah: Long Shot, Medium Shot, Close Up.","note":"Cukup kamera HP. Angle bebas. Subjek bebas.","forum":"Foto mana yang paling kuat menurutmu: Long Shot, Medium Shot, atau Close Up? Ceritakan rasanya dalam 2 kalimat.","goal":"Kamu bisa membedakan Long Shot, Medium Shot, dan Close Up, lalu memilihnya sesuai rasa yang mau kamu tunjukkan."}'::jsonb),
  (2, '{"headline":"Berkarya dengan Aman","core":"Izin dulu, baru merekam.","mission":"Tulis Janji Berkarya Aman: minimal 5 aturan bahasamu sendiri.","note":"Latih kalimat izin ke keluarga di rumah.","forum":"Aturan aman apa yang paling penting menurutmu? Tulis satu aturan dan alasannya.","goal":"Kamu bisa berkarya dengan aman: minta izin, menjaga data pribadi, menghargai karya orang, dan jujur soal bantuan AI."}'::jsonb),
  (3, '{"headline":"Ide dari Sekitar Kita","core":"Cerita besar mulai dari hal kecil di rumah.","mission":"Tulis 5 ide cerita, pilih 1, tulis premisnya.","note":"Lihat benda dan kegiatan di rumahmu. Subjek bebas.","forum":"Tulis premismu dalam 2 kalimat. Baca premis temanmu dan beri satu semangat.","goal":"Kamu bisa menemukan ide cerita dari rumahmu dan menulisnya jadi premis 2 kalimat."}'::jsonb),
  (4, '{"headline":"Tokoh, Masalah, Akhir","core":"Cerita seru punya tokoh, masalah, dan akhir.","mission":"Gambar storyboard 6 kotak dari ide pilihanmu.","note":"Gambar sederhana saja. Kertas dan pensil cukup.","forum":"Masalah apa yang dihadapi tokohmu? Tulis satu kalimat.","goal":"Kamu bisa menyusun cerita: tokoh, masalah, akhir, lalu menggambarnya jadi storyboard 6 kotak."}'::jsonb),
  (5, '{"headline":"Framing dengan Kamera HP","core":"Gambar rapi: mendatar, stabil, terang.","mission":"Foto 1 benda: cahaya depan, membelakangi cahaya, sudut redup.","note":"HP mendatar, pegang dua tangan. Cukup kamera HP.","forum":"Angle mana yang paling kamu suka untuk benda pilihanmu? Kenapa?","goal":"Kamu bisa mengatur Framing dengan kamera HP: mendatar, stabil, dan terang."}'::jsonb),
  (6, '{"headline":"Shot Size","core":"Pilih ukuran gambar untuk tiap bagian cerita.","mission":"Rekam 1 kegiatan di rumah: Long Shot, Medium Shot, Close Up.","note":"Berpindah dengan kakimu, jangan zoom. Cukup kamera HP.","forum":"Kegiatan apa yang kamu rekam? Bagian Close Up-nya menunjukkan apa?","goal":"Kamu bisa merekam satu kegiatan dengan Long Shot, Medium Shot, dan Close Up yang bercerita."}'::jsonb),
  (7, '{"headline":"Suara Jelas, Gerakan Pelan","core":"Suara dekat terdengar jelas. Kamera bergerak pelan.","mission":"Rekam dirimu bercerita 30 detik, suara sejelas mungkin.","note":"Ruangan tenang. Sandarkan HP di tumpukan buku.","forum":"Suara apa di rumahmu yang paling jelas terekam? Ceritakan.","goal":"Kamu bisa merekam suara yang jelas dan menggerakkan kamera pelan dengan Pan dan Tilt."}'::jsonb),
  (8, '{"headline":"Editing: Potong & Susun","core":"Potong yang tidak perlu, susun jadi cerita.","mission":"Rekam 3 klip pendek, edit jadi video 30 detik.","note":"Aplikasi edit gratis di HP cukup.","forum":"Bagian apa yang kamu potong dari klipmu? Kenapa?","goal":"Kamu bisa mengedit klip jadi video pendek: potong yang tidak perlu, susun jadi cerita."}'::jsonb),
  (9, '{"headline":"Judul & Musik Aman","core":"Judul terbaca. Musik aman dan tidak menutupi suara.","mission":"Tambahkan judul, namamu, dan musik aman ke videomu.","note":"Tulis sumber musiknya dengan jujur.","forum":"Judul film pendekmu apa? Kenapa kamu memilih judul itu?","goal":"Kamu bisa memberi judul yang terbaca dan musik aman yang tidak menutupi suara."}'::jsonb),
  (10, '{"headline":"Rencana Film Soloku","core":"Rencana rapi membuat syuting mudah.","mission":"Kumpulkan rencana film solomu lengkap.","note":"Semua direncanakan untuk syuting di rumah.","forum":"Judul film solomu apa? Ceritakan premisnya dalam 2 kalimat.","goal":"Kamu bisa membuat rencana film solomu: premis, storyboard, dan shot list yang siap syuting di rumah."}'::jsonb),
  (11, '{"headline":"Hari Syuting di Rumah","core":"Rekam sesuai shot list, centang yang selesai.","mission":"Syuting film solomu, kumpulkan laporan syutingnya.","note":"Cukup kamera HP. Keluarga tampil hanya bila berizin.","forum":"Bagian syuting apa yang paling seru atau paling sulit? Ceritakan.","goal":"Kamu bisa syuting film solomu di rumah mengikuti shot list, dengan jurnal proses."}'::jsonb),
  (12, '{"headline":"Tayang & Rayakan Karyamu","core":"Film solo pertamamu selesai. Hebat!","mission":"Kumpulkan film solo 1–3 menit + jurnal + refleksi.","note":"Tayang di etalase hanya dengan izin orang tua/wali.","forum":"Apa yang paling kamu banggakan dari film pertamamu? Ceritakan ke teman-temanmu.","goal":"Kamu menyelesaikan film solo 1–3 menit, menonton ulang, memperbaiki seperlunya, dan merayakan karyamu."}'::jsonb)
)
update public.lessons l
set mentor_content = seed.content
from cilik_lessons cl
join seed on seed.n = cl.n
where l.id = cl.id
  and l.mentor_content is null;

-- ------------------------------------------------------------------
-- 2. Seed soal Pretest (5) + Posttest (10) tiap pertemuan Cilik
-- ------------------------------------------------------------------

-- Pretest Pertemuan 1 - Membuat Film Pertamaku (5 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Pretest Pertemuan 1 - Membuat Film Pertamaku', 'pretest', 70
  from cilik_lessons cl where cl.n = 1
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Pretest Pertemuan 1 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 1 and q.title = 'Pretest Pertemuan 1 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Menurutmu, film bercerita paling kuat lewat…', '["Gambar","Tulisan panjang","Suara keras"]', 'Gambar', 'Film bercerita lewat gambar. Itu yang kita pelajari hari ini.', 1),
  ('Kalau kamera sangat dekat ke wajah tokoh, penonton merasa…', '["Jauh","Dekat dengan perasaan tokoh","Bingung"]', 'Dekat dengan perasaan tokoh', 'Gambar dekat membuat kita dekat dengan rasa tokoh. Namanya Close Up.', 2),
  ('Tokoh kecil di tengah lapangan kosong terasa…', '["Rame","Sendirian","Lucu"]', 'Sendirian', 'Tokoh kecil di tempat luas terasa sendirian. Itu Long Shot.', 3),
  ('Tokoh terlihat setengah badan, gerak tangan dan wajahnya sama-sama terlihat. Itu…', '["Close Up","Medium Shot","Long Shot"]', 'Medium Shot', 'Medium Shot menunjukkan gerak dan ekspresi sekaligus.', 4),
  ('Kamera dari bawah membuat tokoh terasa…', '["Kecil dan lemah","Hilang dari layar","Besar dan gagah"]', 'Besar dan gagah', 'Angle dari bawah membuat tokoh terlihat gagah.', 5)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Posttest Pertemuan 1 - Membuat Film Pertamaku (10 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Posttest Pertemuan 1 - Membuat Film Pertamaku', 'posttest', 70
  from cilik_lessons cl where cl.n = 1
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Posttest Pertemuan 1 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 1 and q.title = 'Posttest Pertemuan 1 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Tokoh terlihat utuh dan tempatnya terlihat. Itu…', '["Long Shot","Close Up","Medium Shot"]', 'Long Shot', 'Long Shot menunjukkan tokoh utuh dan tempatnya.', 1),
  ('Wajah tokoh memenuhi layar. Itu…', '["Long Shot","Close Up","Angle"]', 'Close Up', 'Close Up membuat penonton dekat dengan rasa tokoh.', 2),
  ('Supaya gambar tidak pecah, lebih baik…', '["Zoom maksimal","Berpindah dengan kaki","Goyang-goyangkan HP"]', 'Berpindah dengan kaki', 'Mendekat dengan kaki menjaga gambar tetap jernih.', 3),
  ('Kamu mau penonton tahu dulu bahwa adegan terjadi di dapur. Shot Size yang tepat…', '["Close Up","Long Shot","Medium Shot"]', 'Long Shot', 'Long Shot menunjukkan tokoh utuh dan tempatnya.', 4),
  ('Tokoh mengangkat cangkir sambil tersenyum, gerak dan wajahnya terlihat. Itu…', '["Medium Shot","Long Shot","Close Up"]', 'Medium Shot', 'Medium Shot memperlihatkan gerak tangan dan ekspresi bersama.', 5),
  ('Mata tokoh berkaca-kaca di momen paling sedih. Gambar yang paling terasa…', '["Long Shot dari pintu","Medium Shot setengah badan","Close Up wajah tokoh"]', 'Close Up wajah tokoh', 'Close Up membuat penonton dekat dengan perasaan tokoh.', 6),
  ('Shot Size berubah terutama karena…', '["Jarak kamera ke subjek","Warna baju tokoh","Suara di ruangan"]', 'Jarak kamera ke subjek', 'Maju dan mundur dengan kaki mengubah ukuran gambar.', 7),
  ('Lampu kamar yang hangat dan terang membuat adegan terasa…', '["Tegang dan sepi","Ceria dan akrab","Gelap dan menakutkan"]', 'Ceria dan akrab', 'Cahaya terang dan hangat terasa ceria dan akrab.', 8),
  ('Kamera dari atas membuat tokoh terasa…', '["Gagah","Besar","Kecil atau lemah"]', 'Kecil atau lemah', 'Angle dari atas membuat tokoh terlihat kecil.', 9),
  ('Bonekamu kepotong di tepi layar tanpa sengaja. Yang kamu lakukan…', '["Geser HP sampai boneka utuh di layar","Biarkan saja","Zoom sampai makin kepotong"]', 'Geser HP sampai boneka utuh di layar', 'Atur posisi HP supaya subjek tidak kepotong tanpa sengaja.', 10)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Pretest Pertemuan 2 - Membuat Film Pertamaku (5 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Pretest Pertemuan 2 - Membuat Film Pertamaku', 'pretest', 70
  from cilik_lessons cl where cl.n = 2
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Pretest Pertemuan 2 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 2 and q.title = 'Pretest Pertemuan 2 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Kamu mau merekam kakakmu untuk film. Langkah pertama yang aman…', '["Rekam diam-diam","Minta izin dulu","Rekam dari jauh"]', 'Minta izin dulu', 'Minta izin dulu sebelum merekam orang.', 1),
  ('Mana yang aman ditampilkan di film?', '["Alamat rumah","Nomor HP","Cangkir di meja"]', 'Cangkir di meja', 'Alamat dan nomor HP adalah data pribadi, jangan ditampilkan.', 2),
  ('Kamu memakai lagu orang lain di film. Yang benar…', '["Akui karyamu","Pakai yang bebas dipakai dan tulis sumbernya","Sembunyikan"]', 'Pakai yang bebas dipakai dan tulis sumbernya', 'Hargai karya orang lain dan tulis sumbernya.', 3),
  ('Orang yang mau kamu rekam ternyata menolak. Yang benar…', '["Tetap rekam diam-diam","Hormati penolakannya, ganti subjek dengan benda","Paksa sampai mau"]', 'Hormati penolakannya, ganti subjek dengan benda', 'Penolakan harus dihormati. Benda di rumah juga bisa jadi subjek.', 4),
  ('AI membantumu mencari ide cerita. Yang jujur adalah…', '["Tulis bantuan AI apa adanya di catatan proses","Akui semua karyamu sendiri","Sembunyikan dari mentor"]', 'Tulis bantuan AI apa adanya di catatan proses', 'Bantuan AI boleh, asal ditulis jujur apa adanya.', 5)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Posttest Pertemuan 2 - Membuat Film Pertamaku (10 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Posttest Pertemuan 2 - Membuat Film Pertamaku', 'posttest', 70
  from cilik_lessons cl where cl.n = 2
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Posttest Pertemuan 2 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 2 and q.title = 'Posttest Pertemuan 2 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Sebelum memfilmkan adikmu, kamu harus…', '["Langsung rekam","Minta izin dulu","Sembunyi-sembunyi"]', 'Minta izin dulu', 'Izin dulu, baru merekam.', 1),
  ('Yang tidak boleh tampil di film adalah…', '["Cangkir di meja","Alamat rumahmu","Boneka kesayangan"]', 'Alamat rumahmu', 'Alamat rumah adalah data pribadi.', 2),
  ('Musik orang lain yang kamu pakai harus…', '["Disembunyikan","Bebas dipakai dan sumbernya ditulis","Diakui karyamu"]', 'Bebas dipakai dan sumbernya ditulis', 'Hargai karya orang lain dan tulis sumbernya.', 3),
  ('Di latar rekaman terlihat alamat rumah pada paket. Yang benar…', '["Biarkan, tidak apa-apa","Geser kamera supaya alamat tidak terlihat","Perbesar gambarnya"]', 'Geser kamera supaya alamat tidak terlihat', 'Alamat rumah adalah data pribadi, jangan sampai terlihat.', 4),
  ('Saat minta izin merekam, kamu sebaiknya menjelaskan…', '["Filmnya untuk apa dan akan ditayangkan di mana","Harga HP-mu","Alamat rumahmu"]', 'Filmnya untuk apa dan akan ditayangkan di mana', 'Orang berhak tahu filmnya untuk apa dan tayang di mana.', 5),
  ('Kata sandi akunmu sebaiknya…', '["Dibagikan ke teman","Ditulis di film","Tidak pernah dibagikan ke siapa pun"]', 'Tidak pernah dibagikan ke siapa pun', 'Akun dan kata sandi tidak pernah dibagikan.', 6),
  ('Kakakmu menolak tampil di filmmu. Pilihan yang aman…', '["Rekam kakak diam-diam","Rekam benda di rumah sebagai subjek","Paksa kakak tampil"]', 'Rekam benda di rumah sebagai subjek', 'Hormati penolakan, benda di rumah tetap bisa bercerita.', 7),
  ('Nama sekolahmu terbaca jelas di seragam pada rekaman. Sebaiknya…', '["Hindari atau geser kamera supaya tidak terbaca","Tampilkan besar-besar","Tulis juga di judul"]', 'Hindari atau geser kamera supaya tidak terbaca', 'Nama sekolah adalah data pribadi yang harus dijaga.', 8),
  ('Karyamu sendiri selesai dibuat. Di credit akhir kamu menulis…', '["Alamat rumahmu","Namamu sebagai pembuatnya","Nomor HP-mu"]', 'Namamu sebagai pembuatnya', 'Karyamu berharga, tulis namamu di credit.', 9),
  ('Ide awal filmmu dibantu AI, naskah dan rekaman kamu buat sendiri. Catatan yang jujur…', '["“Semua kubuat tanpa bantuan apa pun.”","“Film ini rekaman AI.”","“Ide awal dibantu AI, naskah dan rekaman kubuat sendiri.”"]', '“Ide awal dibantu AI, naskah dan rekaman kubuat sendiri.”', 'Tulis bantuan AI apa adanya, jangan mengaku karya AI sebagai rekamanmu.', 10)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Pretest Pertemuan 3 - Membuat Film Pertamaku (5 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Pretest Pertemuan 3 - Membuat Film Pertamaku', 'pretest', 70
  from cilik_lessons cl where cl.n = 3
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Pretest Pertemuan 3 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 3 and q.title = 'Pretest Pertemuan 3 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Ide cerita film bisa datang dari…', '["Benda di rumah","Harus tempat jauh","Harus orang terkenal"]', 'Benda di rumah', 'Benda dan kegiatan di rumah bisa jadi cerita.', 1),
  ('Cerita yang seru biasanya punya…', '["Tokoh yang mau sesuatu","Daftar harga","Banyak angka"]', 'Tokoh yang mau sesuatu', 'Tokoh yang punya keinginan membuat cerita bergerak.', 2),
  ('Premis itu…', '["Judul film","Cerita dalam 2 kalimat","Nama kamera"]', 'Cerita dalam 2 kalimat', 'Premis merangkum cerita dalam 2 kalimat.', 3),
  ('Pertanyaan yang membantu menemukan ide cerita adalah…', '["Berapa harga kameranya?","Siapa yang paling terkenal?","Apa yang terjadi kalau…?"]', 'Apa yang terjadi kalau…?', 'Pertanyaan “Apa yang terjadi kalau…?” memancing ide dari hal kecil.', 4),
  ('Saat mencari ide, langkah yang baik adalah…', '["Buang ide yang sederhana","Tunggu ide besar datang","Tulis semua ide dulu, jangan langsung menilai"]', 'Tulis semua ide dulu, jangan langsung menilai', 'Tulis dulu semua ide, baru pilih yang paling bisa direkam.', 5)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Posttest Pertemuan 3 - Membuat Film Pertamaku (10 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Posttest Pertemuan 3 - Membuat Film Pertamaku', 'posttest', 70
  from cilik_lessons cl where cl.n = 3
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Posttest Pertemuan 3 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 3 and q.title = 'Posttest Pertemuan 3 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Premis yang baik berisi…', '["Tokoh dan masalah","Daftar alat","Judul saja"]', 'Tokoh dan masalah', 'Premis = tokoh + masalah dalam 2 kalimat.', 1),
  ('Ide cerita bisa datang dari…', '["Benda di rumah","Harus luar negeri","Harus film terkenal"]', 'Benda di rumah', 'Hal kecil di rumah bisa jadi cerita besar.', 2),
  ('Ide terbaik untukmu adalah yang…', '["Paling mahal","Bisa kamu rekam dan selesaikan","Paling panjang"]', 'Bisa kamu rekam dan selesaikan', 'Selesai lebih penting daripada besar.', 3),
  ('Premis: “Rani mau membuat teh untuk ibu. Gula di dapur ternyata habis.” Masalahnya adalah…', '["Rani membuat teh","Ibu menunggu","Gula di dapur habis"]', 'Gula di dapur habis', 'Kalimat kedua premis berisi masalah yang menghalangi tokoh.', 4),
  ('Kalimat pertama premis berisi…', '["Akhir cerita","Siapa tokohnya dan apa maunya","Sumber musik"]', 'Siapa tokohnya dan apa maunya', 'Premis dimulai dari tokoh dan keinginannya.', 5),
  ('Premismu hanya berisi tokoh, tanpa masalah. Perbaikannya…', '["Tambahkan rintangan yang menghalangi tokoh","Hapus tokohnya","Panjangkan judulnya"]', 'Tambahkan rintangan yang menghalangi tokoh', 'Tokoh plus masalah membuat premis jadi cerita.', 6),
  ('Ide mana yang paling bisa kamu rekam dan selesaikan di rumah?', '["Petualangan di luar negeri","Film dengan seratus pemain","Cangkir kesayangan hilang sebelum sarapan"]', 'Cangkir kesayangan hilang sebelum sarapan', 'Ide sederhana di rumah bisa direkam hari ini juga.', 7),
  ('Kamu keliling rumah dan mencatat 5 benda menarik. Itu langkah untuk…', '["Mencari ide cerita","Mengedit film","Memilih musik"]', 'Mencari ide cerita', 'Benda dan kegiatan di rumah adalah sumber ide.', 8),
  ('Benda pilihanmu adalah payung. Pertanyaan pemancing idenya…', '["Berapa harga payung ini?","Apa yang terjadi kalau payung ini hilang saat hujan?","Payung ini merek apa?"]', 'Apa yang terjadi kalau payung ini hilang saat hujan?', 'Pertanyaan “Apa yang terjadi kalau…?” mengubah benda jadi cerita.', 9),
  ('Ide besar yang berhenti di tengah jalan dibandingkan ide sederhana yang selesai…', '["Ide besar selalu lebih baik","Keduanya sama saja","Ide sederhana yang selesai lebih baik"]', 'Ide sederhana yang selesai lebih baik', 'Selesai lebih penting daripada besar.', 10)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Pretest Pertemuan 4 - Membuat Film Pertamaku (5 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Pretest Pertemuan 4 - Membuat Film Pertamaku', 'pretest', 70
  from cilik_lessons cl where cl.n = 4
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Pretest Pertemuan 4 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 4 and q.title = 'Pretest Pertemuan 4 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Dalam cerita, masalah tokoh gunanya…', '["Membuat cerita seru","Menghias cerita","Tidak penting"]', 'Membuat cerita seru', 'Masalah membuat penonton penasaran dengan usaha tokoh.', 1),
  ('Storyboard itu…', '["Gambar rencana film kotak demi kotak","Poster film","Lagu film"]', 'Gambar rencana film kotak demi kotak', 'Storyboard adalah rencana gambar sebelum syuting.', 2),
  ('Akhir cerita yang baik itu…', '["Berhenti tiba-tiba","Menunjukkan hasil usaha tokoh","Selalu sedih"]', 'Menunjukkan hasil usaha tokoh', 'Akhir menunjukkan hasil usaha tokoh.', 3),
  ('Penonton peduli pada tokoh karena tokoh…', '["Punya keinginan yang jelas","Selalu diam","Tidak punya masalah"]', 'Punya keinginan yang jelas', 'Keinginan tokoh membuat penonton ingin mengikutinya.', 4),
  ('Satu kotak storyboard berisi…', '["Seluruh film","Satu gambar penting","Daftar pemain"]', 'Satu gambar penting', 'Satu kotak untuk satu gambar penting dalam cerita.', 5)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Posttest Pertemuan 4 - Membuat Film Pertamaku (10 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Posttest Pertemuan 4 - Membuat Film Pertamaku', 'posttest', 70
  from cilik_lessons cl where cl.n = 4
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Posttest Pertemuan 4 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 4 and q.title = 'Posttest Pertemuan 4 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Cerita seru punya…', '["Tokoh, masalah, akhir","Hanya tokoh","Hanya judul"]', 'Tokoh, masalah, akhir', 'Tiga bagian itu membuat cerita utuh.', 1),
  ('Storyboard gunanya…', '["Menghias kertas","Merencanakan gambar sebelum syuting","Mengganti film"]', 'Merencanakan gambar sebelum syuting', 'Storyboard adalah rencana gambar film.', 2),
  ('Di bawah kotak storyboard ditulis…', '["Shot Size","Harga HP","Nama sekolah"]', 'Shot Size', 'Shot Size membantu saat merekam.', 3),
  ('“Rani mau membuat teh hangat untuk ibu yang lelah.” Bagian cerita itu adalah…', '["Masalah","Akhir","Keinginan tokoh"]', 'Keinginan tokoh', 'Keinginan tokoh membuat penonton peduli dan mengikuti cerita.', 4),
  ('“Gula habis, Rani mencari cara lain.” Bagian cerita itu adalah…', '["Judul","Masalah dan usaha tokoh","Credit"]', 'Masalah dan usaha tokoh', 'Masalah dan usaha tokoh adalah isi cerita yang seru.', 5),
  ('“Teh jadi dengan madu, ibu tersenyum.” Bagian cerita itu adalah…', '["Awal","Masalah","Akhir, hasil usaha tokoh"]', 'Akhir, hasil usaha tokoh', 'Akhir menunjukkan hasil usaha tokoh.', 6),
  ('Akhir cerita yang baik boleh juga berupa…', '["Tokoh belajar dari kegagalannya","Cerita berhenti tiba-tiba","Tokoh hilang tanpa kabar"]', 'Tokoh belajar dari kegagalannya', 'Berhasil atau belajar dari kegagalan, akhir yang jelas membuat penonton puas.', 7),
  ('Semua kotak storyboard-mu Shot Size-nya sama. Perbaikannya…', '["Biarkan saja","Variasikan Long Shot, Medium Shot, dan Close Up","Hapus storyboard-nya"]', 'Variasikan Long Shot, Medium Shot, dan Close Up', 'Ukuran gambar yang bervariasi membuat cerita terasa lengkap.', 8),
  ('Kamu menggambar storyboard terlalu detail sampai lama sekali. Sebaiknya…', '["Gambar sederhana saja, yang penting rencananya jelas","Teruskan sampai sempurna","Tidak usah membuat storyboard"]', 'Gambar sederhana saja, yang penting rencananya jelas', 'Storyboard sederhana sudah cukup sebagai rencana gambar.', 9),
  ('Kotak storyboard berisi Close Up wajah kaget. Kotak itu menunjukkan…', '["Tempat kejadian","Perasaan tokoh","Daftar alat"]', 'Perasaan tokoh', 'Close Up menunjukkan rasa tokoh dari dekat.', 10)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Pretest Pertemuan 5 - Membuat Film Pertamaku (5 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Pretest Pertemuan 5 - Membuat Film Pertamaku', 'pretest', 70
  from cilik_lessons cl where cl.n = 5
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Pretest Pertemuan 5 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 5 and q.title = 'Pretest Pertemuan 5 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Untuk merekam film, HP dipegang…', '["Tegak","Mendatar","Digoyang"]', 'Mendatar', 'Film ditonton mendatar, jadi HP juga mendatar.', 1),
  ('Gambar goyang membuat penonton…', '["Nyaman","Pusing","Senang"]', 'Pusing', 'Gambar stabil membuat penonton nyaman.', 2),
  ('Wajah terlihat gelap kalau cahaya datang dari…', '["Depan","Belakang tokoh","Samping"]', 'Belakang tokoh', 'Membelakangi cahaya membuat wajah gelap.', 3),
  ('Framing artinya…', '["Mengatur isi gambar di layar","Menambah musik","Memotong klip"]', 'Mengatur isi gambar di layar', 'Framing adalah mengatur apa yang terlihat di layar.', 4),
  ('Supaya HP stabil saat merekam, pegang HP dengan…', '["Satu tangan sambil berjalan","Ujung jari saja","Dua tangan, siku menempel badan"]', 'Dua tangan, siku menempel badan', 'Dua tangan dan siku menempel badan membuat gambar stabil.', 5)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Posttest Pertemuan 5 - Membuat Film Pertamaku (10 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Posttest Pertemuan 5 - Membuat Film Pertamaku', 'posttest', 70
  from cilik_lessons cl where cl.n = 5
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Posttest Pertemuan 5 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 5 and q.title = 'Posttest Pertemuan 5 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Film direkam dengan HP…', '["Tegak","Mendatar","Terbalik"]', 'Mendatar', 'Film ditonton mendatar.', 1),
  ('Angle dari bawah membuat tokoh terasa…', '["Gagah","Kecil","Hilang"]', 'Gagah', 'Dari bawah, tokoh terlihat besar dan gagah.', 2),
  ('Wajah terlihat jelas bila cahaya…', '["Dari belakang","Dari depan","Tidak ada cahaya"]', 'Dari depan', 'Cahaya depan menerangi wajah.', 3),
  ('Tokohmu melihat ke kanan layar. Ruang kosong sebaiknya diberi di…', '["Kiri layar","Kanan layar, searah pandangan tokoh","Tidak perlu ruang kosong"]', 'Kanan layar, searah pandangan tokoh', 'Ruang kosong searah pandangan tokoh membuat Framing enak dilihat.', 4),
  ('Kepala tokoh kepotong di atas layar tanpa sengaja. Perbaikannya…', '["Mundurkan HP atau atur ulang Framing","Zoom lebih dekat","Putar HP jadi tegak"]', 'Mundurkan HP atau atur ulang Framing', 'Atur Framing supaya tokoh tidak kepotong tanpa sengaja.', 5),
  ('Gambar rekamanmu goyang karena HP dipegang satu tangan. Cara menstabilkannya…', '["Goyangkan lebih keras","Sandarkan HP di tumpukan buku","Rekam sambil berlari"]', 'Sandarkan HP di tumpukan buku', 'Sandaran buku membuat HP stabil dan gambar tenang.', 6),
  ('Angle sejajar mata tokoh membuat adegan terasa…', '["Akrab dan jujur","Gagah seperti pahlawan","Kecil dan lemah"]', 'Akrab dan jujur', 'Sejajar mata terasa akrab, seperti berbicara langsung.', 7),
  ('Boneka difoto dari bawah terlihat seperti pahlawan karena Angle dari bawah membuat subjek terasa…', '["Kecil","Hilang","Besar dan gagah"]', 'Besar dan gagah', 'Angle bawah membesarkan rasa gagah subjek.', 8),
  ('Kamu berdiri menghadap jendela saat merekam wajahmu. Hasilnya…', '["Wajah gelap","Wajah terang dan jelas","Wajah hilang"]', 'Wajah terang dan jelas', 'Cahaya dari depan menerangi wajah dengan jelas.', 9),
  ('Film ditonton mendatar, jadi saat merekam HP-mu sebaiknya…', '["Diputar mendatar","Tetap tegak","Dibalik"]', 'Diputar mendatar', 'HP mendatar membuat gambar pas di layar film.', 10)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Pretest Pertemuan 6 - Membuat Film Pertamaku (5 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Pretest Pertemuan 6 - Membuat Film Pertamaku', 'pretest', 70
  from cilik_lessons cl where cl.n = 6
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Pretest Pertemuan 6 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 6 and q.title = 'Pretest Pertemuan 6 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Satu kegiatan direkam dari tiga ukuran gambar. Gunanya…', '["Supaya lama","Supaya cerita terasa lengkap","Supaya boros"]', 'Supaya cerita terasa lengkap', 'Long Shot, Medium Shot, Close Up membuat cerita lengkap.', 1),
  ('Close Up paling cocok untuk menunjukkan…', '["Detail penting","Seluruh ruangan","Langit"]', 'Detail penting', 'Close Up menunjukkan detail dan rasa.', 2),
  ('Sebelum merekam kegiatan, yang disiapkan dulu…', '["Urutan gambarnya","Penonton","Tiket"]', 'Urutan gambarnya', 'Rencana urutan gambar membuat rekaman rapi.', 3),
  ('Long Shot di awal kegiatan gunanya…', '["Menunjukkan tempatnya dulu","Menunjukkan detail kecil","Menutup cerita"]', 'Menunjukkan tempatnya dulu', 'Long Shot membuka tempat supaya penonton paham di mana kejadiannya.', 4),
  ('Medium Shot paling cocok menunjukkan…', '["Seluruh kota","Gerak tokoh saat beraktivitas","Langit yang luas"]', 'Gerak tokoh saat beraktivitas', 'Medium Shot menunjukkan gerak dan ekspresi tokoh.', 5)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Posttest Pertemuan 6 - Membuat Film Pertamaku (10 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Posttest Pertemuan 6 - Membuat Film Pertamaku', 'posttest', 70
  from cilik_lessons cl where cl.n = 6
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Posttest Pertemuan 6 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 6 and q.title = 'Posttest Pertemuan 6 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Urutan yang enak ditonton…', '["Close Up terus","Long Shot, Medium Shot, Close Up","Acak saja"]', 'Long Shot, Medium Shot, Close Up', 'Dari tempat, ke gerak, ke rasa.', 1),
  ('Tiap klip direkam minimal…', '["1 detik","5 detik","1 jam"]', '5 detik', '5 detik memberi ruang untuk edit.', 2),
  ('Mengubah Shot Size sebaiknya…', '["Zoom","Berpindah dengan kaki","Menggoyang HP"]', 'Berpindah dengan kaki', 'Kaki menjaga gambar jernih.', 3),
  ('Membuat teh: dapur terlihat utuh di awal klip. Itu…', '["Close Up","Medium Shot","Long Shot pembuka tempat"]', 'Long Shot pembuka tempat', 'Long Shot membuka tempat sebelum masuk ke gerak dan detail.', 4),
  ('Tangan menuang air ke cangkir terlihat setengah layar. Itu…', '["Long Shot","Close Up mata","Medium Shot yang menunjukkan gerak"]', 'Medium Shot yang menunjukkan gerak', 'Medium Shot menunjukkan gerak kegiatan dengan jelas.', 5),
  ('Uap teh terlihat besar memenuhi layar. Itu…', '["Long Shot","Close Up detail","Pan"]', 'Close Up detail', 'Close Up menunjukkan detail penting dari dekat.', 6),
  ('Klipmu baru mulai langsung berhenti, terlalu pendek untuk diedit. Perbaikannya…', '["Rekam minimal 5 detik, diam sebentar di awal dan akhir","Rekam 1 detik saja","Hapus klipnya"]', 'Rekam minimal 5 detik, diam sebentar di awal dan akhir', 'Klip yang cukup panjang mudah dipotong dan disusun.', 7),
  ('Gambar jadi pecah saat kamu zoom dari jauh. Cara yang lebih jernih…', '["Zoom lebih maksimal","Maju mendekat dengan kakimu","Goyang-goyangkan HP"]', 'Maju mendekat dengan kakimu', 'Berpindah dengan kaki menjaga gambar tetap jernih.', 8),
  ('Supaya tiga klip kegiatanmu menyambung enak, Angle-nya sebaiknya…', '["Berubah-ubah ekstrem","Dari lantai semua","Tetap sejajar"]', 'Tetap sejajar', 'Angle yang sejajar membuat gambar menyambung dengan rapi.', 9),
  ('Urutan Long Shot, Medium Shot, Close Up membuat penonton…', '["Paham tempatnya, lalu merasa dekat","Bingung","Mengantuk"]', 'Paham tempatnya, lalu merasa dekat', 'Dari tempat, ke gerak, ke rasa: penonton paham lalu dekat.', 10)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Pretest Pertemuan 7 - Membuat Film Pertamaku (5 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Pretest Pertemuan 7 - Membuat Film Pertamaku', 'pretest', 70
  from cilik_lessons cl where cl.n = 7
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Pretest Pertemuan 7 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 7 and q.title = 'Pretest Pertemuan 7 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Suara jelas terekam kalau HP…', '["Dekat sumber suara","Jauh sekali","Di dalam tas"]', 'Dekat sumber suara', 'HP dekat sumber suara membuat suara jelas.', 1),
  ('Kamera bergerak pelan ke samping namanya…', '["Pan","Cut","Zoom"]', 'Pan', 'Gerakan menyamping namanya Pan.', 2),
  ('Kamera bergerak pelan ke atas dan bawah namanya…', '["Tilt","Pan","Close Up"]', 'Tilt', 'Gerakan naik-turun namanya Tilt.', 3),
  ('Ruangan yang baik untuk merekam suara adalah…', '["Ruangan tenang, kipas dan TV dimatikan","Dekat jalan raya","Sambil TV menyala keras"]', 'Ruangan tenang, kipas dan TV dimatikan', 'Ruangan tenang membuat suaramu terekam jelas.', 4),
  ('Gerakan Pan dan Tilt sebaiknya…', '["Cepat dan menyentak","Pelan, mulai dan berhenti dengan lembut","Berputar-putar"]', 'Pelan, mulai dan berhenti dengan lembut', 'Gerakan pelan membuat penonton nyaman, tidak pusing.', 5)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Posttest Pertemuan 7 - Membuat Film Pertamaku (10 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Posttest Pertemuan 7 - Membuat Film Pertamaku', 'posttest', 70
  from cilik_lessons cl where cl.n = 7
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Posttest Pertemuan 7 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 7 and q.title = 'Posttest Pertemuan 7 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Suara paling jelas bila HP…', '["Jauh dari mulut","Dekat sumber suara","Di dalam tas"]', 'Dekat sumber suara', 'Suara dekat terdengar jelas.', 1),
  ('Pan adalah gerakan…', '["Menyamping pelan","Naik-turun","Melompat"]', 'Menyamping pelan', 'Pan geser menyamping.', 2),
  ('Tilt adalah gerakan…', '["Menyamping","Naik-turun pelan","Berputar cepat"]', 'Naik-turun pelan', 'Tilt geser naik atau turun.', 3),
  ('Suaramu terdengar kecil dan bergema karena HP jauh. Perbaikannya…', '["Jauhkan HP lagi","Tutup mikrofon HP","Dekatkan HP sekitar satu lengan dari mulut"]', 'Dekatkan HP sekitar satu lengan dari mulut', 'HP dekat sumber suara membuat suara jelas.', 4),
  ('Suara kipas dan TV lebih keras dari suaramu di rekaman. Sebaiknya…', '["Berteriak lebih keras","Matikan kipas dan TV, rekam di ruangan tenang","Biarkan saja"]', 'Matikan kipas dan TV, rekam di ruangan tenang', 'Ruangan tenang membantu mikrofon menangkap suaramu.', 5),
  ('Kamera geser pelan dari jendela ke meja menunjukkan seluruh ruangan. Gerakan itu…', '["Tilt","Cut","Pan"]', 'Pan', 'Pan adalah gerakan menyamping pelan.', 6),
  ('Kamera geser pelan dari sepatu naik ke wajah tokoh. Gerakan itu…', '["Tilt naik","Pan","Zoom"]', 'Tilt naik', 'Tilt naik terasa dramatis, dari kaki ke wajah.', 7),
  ('Kamu mau menunjukkan lantai dan kaki tokoh. Gerakan yang tepat…', '["Pan menyamping","Tilt turun pelan","Cut"]', 'Tilt turun pelan', 'Tilt turun menunjukkan bagian bawah, seperti lantai atau kaki.', 8),
  ('Hasil Pan-mu buram dan membuat pusing. Penyebabnya kemungkinan…', '["Gerakannya terlalu pelan","HP terlalu stabil","Gerakannya terlalu cepat dan menyentak"]', 'Gerakannya terlalu cepat dan menyentak', 'Pan dan Tilt harus pelan, mulai dan berhenti dengan lembut.', 9),
  ('Setelah merekam cerita 30 detik, ada kata yang kurang jelas. Langkah berikutnya…', '["Dengarkan ulang, lalu rekam lagi lebih dekat dan tenang","Hapus semua rekaman","Tambahkan musik keras"]', 'Dengarkan ulang, lalu rekam lagi lebih dekat dan tenang', 'Mendengarkan ulang membantumu memperbaiki rekaman berikutnya.', 10)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Pretest Pertemuan 8 - Membuat Film Pertamaku (5 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Pretest Pertemuan 8 - Membuat Film Pertamaku', 'pretest', 70
  from cilik_lessons cl where cl.n = 8
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Pretest Pertemuan 8 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 8 and q.title = 'Pretest Pertemuan 8 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Editing film itu…', '["Memotong dan menyusun klip","Merekam ulang","Mengganti HP"]', 'Memotong dan menyusun klip', 'Editing menyusun klip jadi cerita.', 1),
  ('Bagian klip yang goyang dan kosong sebaiknya…', '["Dibiarkan","Dipotong","Diulang"]', 'Dipotong', 'Potong bagian yang tidak perlu.', 2),
  ('Urutan klip yang benar membuat cerita…', '["Mudah diikuti","Membingungkan","Panjang"]', 'Mudah diikuti', 'Urutan yang rapi membuat cerita jelas.', 3),
  ('Untuk mengedit film pendek, yang kamu butuhkan adalah…', '["Studio besar","Komputer mahal","Aplikasi edit gratis di HP"]', 'Aplikasi edit gratis di HP', 'Aplikasi edit gratis di HP sudah cukup untuk mulai.', 4),
  ('Bagian tengah cerita biasanya berisi…', '["Judul film","Usaha tokoh menghadapi masalah","Credit akhir"]', 'Usaha tokoh menghadapi masalah', 'Di tengah, tokoh berusaha mengatasi masalahnya.', 5)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Posttest Pertemuan 8 - Membuat Film Pertamaku (10 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Posttest Pertemuan 8 - Membuat Film Pertamaku', 'posttest', 70
  from cilik_lessons cl where cl.n = 8
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Posttest Pertemuan 8 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 8 and q.title = 'Posttest Pertemuan 8 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Cut artinya…', '["Menambah klip","Memotong klip","Menghapus film"]', 'Memotong klip', 'Cut memotong bagian yang tidak perlu.', 1),
  ('Urutan klip yang baik…', '["Acak","Awal, tengah, akhir jelas","Paling panjang dulu"]', 'Awal, tengah, akhir jelas', 'Urutan membuat cerita paham.', 2),
  ('Klip asli sebaiknya…', '["Langsung dihapus","Disimpan","Dibagikan semua"]', 'Disimpan', 'Klip asli adalah cadanganmu.', 3),
  ('Klip 10 detik, awalnya goyang dan kosong. Editing yang tepat…', '["Masukkan semuanya","Ulangi bagian goyang","Cut bagian goyang, sisakan 4 detik terbaik"]', 'Cut bagian goyang, sisakan 4 detik terbaik', 'Cut membuang bagian yang tidak bercerita.', 4),
  ('Urutan klip membuat teh yang bercerita adalah…', '["Teh jadi, dapur utuh, menuang","Dapur utuh, menuang, teh jadi","Menuang, teh jadi, dapur utuh"]', 'Dapur utuh, menuang, teh jadi', 'Awal memperkenalkan, tengah berusaha, akhir menyelesaikan.', 5),
  ('Semua klip kamu masukkan tanpa dipotong. Akibatnya video terasa…', '["Makin seru","Makin jelas","Banyak bagian kosong dan membosankan"]', 'Banyak bagian kosong dan membosankan', 'Potong yang tidak perlu supaya cerita padat.', 6),
  ('Untuk memeriksa susunan klipmu, cara yang baik adalah…', '["Tonton ulang dan tanya: orang baru paham tidak?","Tidak usah ditonton","Acak urutannya"]', 'Tonton ulang dan tanya: orang baru paham tidak?', 'Tontonan ulang menunjukkan bagian yang membingungkan.', 7),
  ('Tiga hal pertama yang dipelajari di aplikasi edit adalah…', '["Potong, susun, simpan","Hapus, hapus, hapus","Zoom, goyang, putar"]', 'Potong, susun, simpan', 'Film besar pun mulai dari potong, susun, dan simpan.', 8),
  ('Hasil editmu belum tersimpan, klip aslinya sudah kamu hapus. Itu berisiko karena…', '["Tidak ada risikonya","Kamu kehilangan cadangan untuk mengedit ulang","HP jadi lebih ringan"]', 'Kamu kehilangan cadangan untuk mengedit ulang', 'Simpan klip asli sampai hasil akhir aman tersimpan.', 9),
  ('Urutan klipmu acak sampai cerita tidak paham. Perbaikannya…', '["Tambahkan klip acak lagi","Hapus filmnya","Susun ulang: awal, tengah, akhir"]', 'Susun ulang: awal, tengah, akhir', 'Urutan yang rapi membuat cerita mudah diikuti.', 10)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Pretest Pertemuan 9 - Membuat Film Pertamaku (5 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Pretest Pertemuan 9 - Membuat Film Pertamaku', 'pretest', 70
  from cilik_lessons cl where cl.n = 9
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Pretest Pertemuan 9 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 9 and q.title = 'Pretest Pertemuan 9 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Judul film yang baik itu…', '["Terbaca jelas","Sangat kecil","Berputar"]', 'Terbaca jelas', 'Judul harus terbaca dengan jelas.', 1),
  ('Musik di film sebaiknya…', '["Menutupi suara tokoh","Mendukung rasa tanpa menutupi suara","Paling keras"]', 'Mendukung rasa tanpa menutupi suara', 'Musik mendukung cerita, suara tokoh tetap jelas.', 2),
  ('Musik yang aman dipakai adalah…', '["Lagu terkenal tanpa izin","Musik bebas dipakai","Musik teman tanpa izin"]', 'Musik bebas dipakai', 'Pakai musik bebas dipakai dan tulis sumbernya.', 3),
  ('Judul film mudah terbaca bila hurufnya…', '["Besar dan warnanya kontras","Kecil dan pucat","Berputar cepat"]', 'Besar dan warnanya kontras', 'Huruf besar dan kontras terbaca jelas oleh penonton.', 4),
  ('Selain judul, di awal film sebaiknya tertulis…', '["Alamat rumahmu","Nomor HP-mu","Namamu sebagai pembuat film"]', 'Namamu sebagai pembuat film', 'Namamu sebagai pembuat film boleh dan sebaiknya ditulis.', 5)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Posttest Pertemuan 9 - Membuat Film Pertamaku (10 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Posttest Pertemuan 9 - Membuat Film Pertamaku', 'posttest', 70
  from cilik_lessons cl where cl.n = 9
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Posttest Pertemuan 9 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 9 and q.title = 'Posttest Pertemuan 9 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Judul film harus…', '["Kecil","Terbaca jelas","Sembunyi"]', 'Terbaca jelas', 'Judul terbaca membuat penonton siap.', 1),
  ('Musik yang dipakai harus…', '["Lagu terkenal apa saja","Bebas dipakai dan sumbernya ditulis","Tanpa sumber"]', 'Bebas dipakai dan sumbernya ditulis', 'Musik aman menghargai pemiliknya.', 2),
  ('Volume musik sebaiknya…', '["Di atas suara","Di bawah suara utama","Paling keras"]', 'Di bawah suara utama', 'Suara utama tetap yang utama.', 3),
  ('Judul putih di latar gelap mudah terbaca karena…', '["Warnanya kontras","Hurufnya kecil","Tampil sebentar"]', 'Warnanya kontras', 'Warna kontras membuat judul terbaca dari jauh.', 4),
  ('Judul filmmu kecil dan cepat hilang. Perbaikannya…', '["Kecilkan lagi","Perbesar hurufnya dan tampilkan cukup lama","Sembunyikan judulnya"]', 'Perbesar hurufnya dan tampilkan cukup lama', 'Judul besar dan tampil cukup lama sempat dibaca penonton.', 5),
  ('Tokoh sedang berbicara di filmmu. Volume musik sebaiknya…', '["Dinaikkan","Paling keras","Diturunkan di bawah suara tokoh"]', 'Diturunkan di bawah suara tokoh', 'Musik mendukung, suara utama tetap yang utama.', 6),
  ('Untuk memeriksa suara filmmu, dengarkan dengan cara…', '["Dengan earphone dan tanpa earphone","Tidak usah didengarkan","Sambil TV menyala keras"]', 'Dengan earphone dan tanpa earphone', 'Dua cara mendengar membantu memastikan suara jelas di mana-mana.', 7),
  ('Contoh tulisan sumber musik yang benar di credit adalah…', '["“Musik: lagu terkenal, tanpa izin.”","“Musik: pustaka bebas pakai, nama lagunya…”","Tidak ditulis sama sekali"]', '“Musik: pustaka bebas pakai, nama lagunya…”', 'Tulis sumber musik bebas pakai di credit akhir.', 8),
  ('Kamu ingin memakai lagu terkenal tanpa izin di filmmu. Pilihan yang aman…', '["Pakai saja diam-diam","Akui lagumu","Ganti dengan musik bebas dipakai"]', 'Ganti dengan musik bebas dipakai', 'Musik terkenal tanpa izin tidak boleh dipakai.', 9),
  ('Di awal film, selain judul, penonton sebaiknya melihat…', '["Namamu sebagai pembuat film","Alamat rumahmu","Nama sekolahmu"]', 'Namamu sebagai pembuat film', 'Judul dan nama pembuat membuka film dengan jelas dan aman.', 10)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Pretest Pertemuan 10 - Membuat Film Pertamaku (5 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Pretest Pertemuan 10 - Membuat Film Pertamaku', 'pretest', 70
  from cilik_lessons cl where cl.n = 10
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Pretest Pertemuan 10 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 10 and q.title = 'Pretest Pertemuan 10 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Sebelum syuting film solo, yang dibuat dulu…', '["Rencana: premis, storyboard, shot list","Poster besar","Undangan"]', 'Rencana: premis, storyboard, shot list', 'Rencana membuat syuting lancar.', 1),
  ('Shot list itu…', '["Daftar gambar yang akan direkam","Daftar belanja","Daftar lagu"]', 'Daftar gambar yang akan direkam', 'Shot list adalah daftar gambar untuk direkam.', 2),
  ('Film solo artinya…', '["Dibuat sendiri di rumah","Dibuat di studio besar","Tanpa cerita"]', 'Dibuat sendiri di rumah', 'Film solo dibuat sendiri, cukup kamera HP.', 3),
  ('Storyboard film solo 1–3 menit biasanya berisi…', '["6–10 kotak gambar","100 kotak gambar","1 kotak saja"]', '6–10 kotak gambar', 'Enam sampai sepuluh kotak cukup untuk film solo pendek.', 4),
  ('Sebelum hari syuting, benda dan tempat syuting sebaiknya…', '["Dibiarkan saja","Disiapkan di rumah","Dipinjam dari kota lain"]', 'Disiapkan di rumah', 'Benda dan tempat yang siap membuat syuting lancar.', 5)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Posttest Pertemuan 10 - Membuat Film Pertamaku (10 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Posttest Pertemuan 10 - Membuat Film Pertamaku', 'posttest', 70
  from cilik_lessons cl where cl.n = 10
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Posttest Pertemuan 10 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 10 and q.title = 'Posttest Pertemuan 10 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Shot list adalah…', '["Daftar gambar yang direkam","Daftar belanja","Daftar lagu"]', 'Daftar gambar yang direkam', 'Shot list memandu syutingmu.', 1),
  ('Film solomu direkam…', '["Di rumah dengan HP","Harus studio","Harus luar kota"]', 'Di rumah dengan HP', 'Solo di rumah, cukup kamera HP.', 2),
  ('Storyboard membantumu…', '["Bingung","Tidak bingung saat syuting","Menghapus cerita"]', 'Tidak bingung saat syuting', 'Rencana gambar membuat syuting tenang.', 3),
  ('Premis final film solomu harus jelas berisi…', '["Daftar harga alat","Nama semua temanmu","Tokoh, keinginan, dan masalah"]', 'Tokoh, keinginan, dan masalah', 'Premis adalah janji ceritamu ke penonton.', 4),
  ('Di tiap kotak storyboard rencana film solomu, kamu menulis…', '["Harga HP","Shot Size dan Angle","Alamat rumah"]', 'Shot Size dan Angle', 'Shot Size dan Angle membantumu saat syuting nanti.', 5),
  ('Shot list film solomu diurutkan mengikuti…', '["Urutan acak","Daftar belanja","Storyboard"]', 'Storyboard', 'Shot list berurutan sesuai storyboard membuat syuting tenang.', 6),
  ('Sebelum mengumpulkan rencana, kamu memeriksa bahwa semua adegan…', '["Bisa direkam di rumah dengan HP","Butuh studio besar","Butuh banyak pemain"]', 'Bisa direkam di rumah dengan HP', 'Film solo direncanakan untuk syuting di rumah.', 7),
  ('Rencanamu butuh lokasi jauh dan banyak pemain. Perbaikannya…', '["Tetap paksakan","Ubah jadi cerita yang bisa direkam sendiri di rumah","Batalkan filmnya"]', 'Ubah jadi cerita yang bisa direkam sendiri di rumah', 'Solo di rumah, cukup kamera HP dan benda di sekitarmu.', 8),
  ('Benda penting untuk adeganmu belum disiapkan di rumah. Sebaiknya…', '["Siapkan sebelum hari syuting","Cari saat syuting saja","Hapus adegannya diam-diam"]', 'Siapkan sebelum hari syuting', 'Benda yang siap membuat syuting cepat dan tenang.', 9),
  ('Storyboard-mu belum ada tulisan Shot Size-nya. Akibatnya saat syuting kamu bisa…', '["Makin cepat","Bingung memilih ukuran gambar","Tidak berpengaruh"]', 'Bingung memilih ukuran gambar', 'Shot Size di storyboard adalah panduanmu merekam.', 10)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Pretest Pertemuan 11 - Membuat Film Pertamaku (5 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Pretest Pertemuan 11 - Membuat Film Pertamaku', 'pretest', 70
  from cilik_lessons cl where cl.n = 11
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Pretest Pertemuan 11 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 11 and q.title = 'Pretest Pertemuan 11 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Saat syuting, shot list gunanya…', '["Pengingat gambar yang belum direkam","Hiasan dinding","Pengganti kamera"]', 'Pengingat gambar yang belum direkam', 'Shot list membantu tidak ada gambar yang lupa.', 1),
  ('Satu gambar direkam ulang beberapa kali namanya…', '["Take","Cut","Pan"]', 'Take', 'Pengulangan rekaman namanya Take.', 2),
  ('Jurnal proses gunanya…', '["Mencatat perjalanan membuat film","Menghitung uang","Mengganti film"]', 'Mencatat perjalanan membuat film', 'Jurnal mencatat proses dan pelajaranmu.', 3),
  ('Setelah satu gambar selesai direkam, shot list sebaiknya…', '["Dicentang","Dibuang","Disembunyikan"]', 'Dicentang', 'Centang membantu memastikan tidak ada gambar yang terlewat.', 4),
  ('Satu gambar hasil rekamanmu gagal. Sebaiknya…', '["Biarkan saja","Tunggu bulan depan","Rekam ulang selagi masih di tempat"]', 'Rekam ulang selagi masih di tempat', 'Merekam ulang di tempat yang sama lebih mudah dan cepat.', 5)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Posttest Pertemuan 11 - Membuat Film Pertamaku (10 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Posttest Pertemuan 11 - Membuat Film Pertamaku', 'posttest', 70
  from cilik_lessons cl where cl.n = 11
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Posttest Pertemuan 11 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 11 and q.title = 'Posttest Pertemuan 11 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Tiap adegan direkam minimal…', '["1 take","2 take","10 take"]', '2 take', 'Dua take memberi pilihan terbaik.', 1),
  ('Jurnal berisi…', '["Proses dan belajarmu","Alamat rumah","Kata sandi"]', 'Proses dan belajarmu', 'Jurnal mencatat prosesmu.', 2),
  ('Keluarga boleh tampil bila…', '["Dipaksa","Berizin","Diam-diam"]', 'Berizin', 'Izin dulu, baru merekam.', 3),
  ('Kamu mencentang shot list setiap gambar selesai supaya…', '["Tidak ada gambar yang terlewat","Kertasnya penuh","Syuting makin lama"]', 'Tidak ada gambar yang terlewat', 'Centang demi centang, filmmu terbentuk lengkap.', 4),
  ('Take kedua adeganmu lebih tenang dari take pertama. Saat editing kamu…', '["Pilih take terbaik","Hapus keduanya","Pakai yang paling goyang"]', 'Pilih take terbaik', 'Dua take memberi pilihan, pilih yang terbaik saat editing.', 5),
  ('Jurnalmu berbunyi: “Take pertama goyang. Kusandarkan HP di buku, hasilnya stabil.” Jurnal itu mencatat…', '["Alamat rumah","Proses dan pelajaranmu","Kata sandi"]', 'Proses dan pelajaranmu', 'Jurnal jujur menunjukkan proses dan belajarmu.', 6),
  ('Sebelum merekam, kamu memeriksa latar gambar untuk memastikan…', '["Data pribadi tidak terlihat","Alamat rumah terbaca","Nomor HP tampil"]', 'Data pribadi tidak terlihat', 'Periksa latar: data pribadi tidak boleh terlihat.', 7),
  ('Kamu hanya merekam satu take, ternyata hasilnya goyang. Pelajarannya…', '["Satu take selalu cukup","Rekam tiap adegan minimal 2 take","Tidak usah syuting lagi"]', 'Rekam tiap adegan minimal 2 take', 'Take cadangan menyelamatkanmu saat editing.', 8),
  ('Kamu lelah di tengah syuting. Yang sebaiknya dilakukan…', '["Paksa terus","Hapus semua rekaman","Istirahat, film bagus dibuat dengan tenang"]', 'Istirahat, film bagus dibuat dengan tenang', 'Aman dan nyaman membuat karya lebih baik.', 9),
  ('Sebelum mulai syuting hari ini, kamu menyiapkan…', '["Benda dan tempat sesuai shot list","Undangan penonton","Poster besar"]', 'Benda dan tempat sesuai shot list', 'Persiapan sesuai shot list membuat syuting lancar.', 10)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Pretest Pertemuan 12 - Membuat Film Pertamaku (5 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Pretest Pertemuan 12 - Membuat Film Pertamaku', 'pretest', 70
  from cilik_lessons cl where cl.n = 12
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Pretest Pertemuan 12 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 12 and q.title = 'Pretest Pertemuan 12 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Sebelum film dikumpulkan, sebaiknya…', '["Ditonton ulang dulu","Langsung lupa","Dihapus"]', 'Ditonton ulang dulu', 'Tonton ulang untuk memeriksa hasil akhir.', 1),
  ('Film solo pertamamu selesai. Yang paling penting…', '["Berani menyelesaikannya","Harus sempurna","Harus mahal"]', 'Berani menyelesaikannya', 'Menyelesaikan film adalah keberanian sineas.', 2),
  ('Credit di akhir film berisi…', '["Nama pembuat dan sumber musik","Alamat rumah","Nomor HP"]', 'Nama pembuat dan sumber musik', 'Credit menghargai pembuat dan sumber karya.', 3),
  ('Refleksi di akhir film berisi…', '["Cerita tentang belajarmu membuat film","Alamat rumahmu","Kata sandi akunmu"]', 'Cerita tentang belajarmu membuat film', 'Refleksi menceritakan apa yang kamu pelajari dan banggakan.', 4),
  ('Setelah film selesai, file akhir dan klip aslinya sebaiknya…', '["Dihapus semua","Disimpan baik-baik","Dibagikan ke semua orang"]', 'Disimpan baik-baik', 'Simpan file akhir dan klip asli sebagai karyamu dan cadanganmu.', 5)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- Posttest Pertemuan 12 - Membuat Film Pertamaku (10 soal)
with cilik_lessons as (
  select l.id, row_number() over (order by mo.order_index, l.order_index) as n
  from public.lessons l
  join public.modules mo on mo.id = l.module_id
  join public.courses c on c.id = mo.course_id
  where c.title = 'Membuat Film Pertamaku' and c.jenjang @> array['smp']
), ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select cl.id, 'Posttest Pertemuan 12 - Membuat Film Pertamaku', 'posttest', 70
  from cilik_lessons cl where cl.n = 12
    and not exists (select 1 from public.quizzes q where q.lesson_id = cl.id and q.title = 'Posttest Pertemuan 12 - Membuat Film Pertamaku' and not q.is_archived)
  returning id
), qz as (
  select id from ins
  union all
  select q.id from public.quizzes q
  join cilik_lessons cl on cl.id = q.lesson_id
  where cl.n = 12 and q.title = 'Posttest Pertemuan 12 - Membuat Film Pertamaku' and not q.is_archived
  limit 1
)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
  ('Film solomu berdurasi…', '["1–3 menit","1 jam","10 detik"]', '1–3 menit', 'Film solo pertamamu 1–3 menit.', 1),
  ('Sebelum mengumpulkan, kamu harus…', '["Menonton ulang penuh","Menghapus klip asli","Mengganti judul diam-diam"]', 'Menonton ulang penuh', 'Tonton ulang menangkap kesalahan.', 2),
  ('Tayang di etalase perlu…', '["Izin orang tua/wali","Tidak perlu izin","Izin teman"]', 'Izin orang tua/wali', 'Izin orang tua atau wali menjaga keamananmu.', 3),
  ('Editing akhir film solomu menyusun semua klip mengikuti…', '["Urutan acak","Storyboard","Daftar lagu"]', 'Storyboard', 'Storyboard adalah panduan susunan akhir filmmu.', 4),
  ('Kamu menonton film dari awal sampai akhir tanpa berhenti untuk…', '["Menemukan bagian yang membingungkan","Menghapus klip asli","Mengganti judul diam-diam"]', 'Menemukan bagian yang membingungkan', 'Tontonan penuh menunjukkan bagian yang perlu diperbaiki.', 5),
  ('Suara filmmu kecil dan judulnya tidak terbaca. Yang diperbaiki dulu adalah…', '["Warna baju tokoh","Hal yang paling mengganggu penonton itu","Nama file saja"]', 'Hal yang paling mengganggu penonton itu', 'Perbaiki yang paling mengganggu dulu: suara, gambar goyang, judul.', 6),
  ('Film pertamamu masih punya kekurangan. Sikap yang benar…', '["Hapus filmnya","Edit terus tanpa pernah selesai","Selesai dan jujur lebih penting daripada sempurna"]', 'Selesai dan jujur lebih penting daripada sempurna', 'Kekurangan film pertama adalah tanda belajar semua sineas.', 7),
  ('Refleksi yang baik berisi…', '["Yang paling kamu banggakan dan yang mau kamu coba berikutnya","Alamat rumahmu","Kata sandi akunmu"]', 'Yang paling kamu banggakan dan yang mau kamu coba berikutnya', 'Refleksi membuatmu sineas yang terus tumbuh.', 8),
  ('Sebelum film tayang di etalase, selain izin orang tua atau wali, kamu memeriksa lagi bahwa…', '["Tidak ada data pribadi di film","Alamat rumah tampil jelas","Nomor HP tertulis besar"]', 'Tidak ada data pribadi di film', 'Periksa lagi keamanan film sebelum tayang.', 9),
  ('Kamu mengedit terus dan film tidak pernah selesai. Langkah yang benar…', '["Tetap edit selamanya","Selesaikan perbaikan seperlunya, simpan file akhir, kumpulkan","Hapus filmnya"]', 'Selesaikan perbaikan seperlunya, simpan file akhir, kumpulkan', 'Film selesai dan terkumpul adalah keberanian sineas.', 10)
) as v(question, options, correct, expl, ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id = qz.id);

-- ------------------------------------------------------------------
-- 3. RPC kuis Cilik: ambil soal tanpa kunci, nilai di server
-- ------------------------------------------------------------------
-- p_kind menerima 'pretest'/'posttest' (juga 'awal'/'akhir').
-- Kuis yang dipakai: kuis aktif (tidak diarsipkan) terbaru dengan
-- kind tersebut pada pertemuan itu, jadi mentor bisa mengganti
-- soal lewat panel atau mengarsipkan kuis lama dan membuat baru.
create or replace function public.get_cilik_quiz(
  p_lesson_id uuid,
  p_kind text
)
returns table (id uuid, question text, options jsonb, order_index int)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_kind text := case lower(coalesce(p_kind, ''))
    when 'pretest' then 'pretest'
    when 'awal' then 'pretest'
    when 'posttest' then 'posttest'
    when 'akhir' then 'posttest'
    else null
  end;
  v_quiz_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Harus masuk dulu.';
  end if;
  if v_kind is null then
    raise exception 'Jenis tes tidak valid.';
  end if;
  if not exists (
    select 1
    from public.lessons l
    join public.modules mo on mo.id = l.module_id
    join public.courses c on c.id = mo.course_id
    where l.id = p_lesson_id and c.jenjang @> array['smp']
  ) then
    raise exception 'Pertemuan Sineas Cilik tidak ditemukan.';
  end if;
  if not (public.can_read_lesson(p_lesson_id)
          or public.is_admin() or public.is_founder()) then
    raise exception 'Pertemuan ini tidak bisa kamu buka.';
  end if;

  select q.id into v_quiz_id
  from public.quizzes q
  where q.lesson_id = p_lesson_id
    and q.kind = v_kind
    and not q.is_archived
  order by q.created_at desc
  limit 1;

  if v_quiz_id is null then
    raise exception 'Soal % pertemuan ini belum tersedia.', v_kind;
  end if;

  return query
    select qq.id, qq.question, qq.options, qq.order_index
    from public.quiz_questions qq
    where qq.quiz_id = v_quiz_id
    order by qq.order_index, qq.created_at;
end;
$$;

revoke all on function public.get_cilik_quiz(uuid, text) from public, anon;
grant execute on function public.get_cilik_quiz(uuid, text) to authenticated;

-- p_answers: objek jsonb {question_id: jawaban}. Jawaban adalah
-- teks opsi yang dipilih (format correct_answer yang sudah ada);
-- angka indeks opsi (0-based) juga diterima. Penilaian di server,
-- lalu skor dicatat lewat record_cilik_quiz_score supaya gerbang
-- urutan (pertemuan terkunci, Posttest paling akhir) dan aturan
-- bintang terbaik tetap satu pintu. Mengembalikan skor percobaan
-- ini, bintang terbaik, dan hasil per soal termasuk kunci +
-- penjelasan untuk layar pembahasan.
create or replace function public.submit_cilik_quiz(
  p_lesson_id uuid,
  p_kind text,
  p_answers jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kind text := case lower(coalesce(p_kind, ''))
    when 'pretest' then 'pretest'
    when 'awal' then 'pretest'
    when 'posttest' then 'posttest'
    when 'akhir' then 'posttest'
    else null
  end;
  v_score_kind text;
  v_quiz_id uuid;
  v_total int;
  v_score int;
  v_results jsonb;
  v_record record;
begin
  if auth.uid() is null then
    raise exception 'Harus masuk dulu.';
  end if;
  if v_kind is null then
    raise exception 'Jenis tes tidak valid.';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then
    raise exception 'Jawaban tidak valid.';
  end if;
  if not public.is_smp_student(auth.uid()) then
    raise exception 'Pretest dan Posttest hanya untuk siswa Sineas Cilik.';
  end if;
  if not exists (
    select 1
    from public.lessons l
    join public.modules mo on mo.id = l.module_id
    join public.courses c on c.id = mo.course_id
    where l.id = p_lesson_id and c.jenjang @> array['smp']
  ) then
    raise exception 'Pertemuan Sineas Cilik tidak ditemukan.';
  end if;

  select q.id into v_quiz_id
  from public.quizzes q
  where q.lesson_id = p_lesson_id
    and q.kind = v_kind
    and not q.is_archived
  order by q.created_at desc
  limit 1;

  if v_quiz_id is null then
    raise exception 'Soal % pertemuan ini belum tersedia.', v_kind;
  end if;

  select count(*)::int,
         count(*) filter (where graded.is_correct)::int,
         coalesce(jsonb_agg(
           jsonb_build_object(
             'id', graded.id,
             'correct', graded.is_correct,
             'correct_answer', graded.correct_answer,
             'explanation', graded.explanation
           ) order by graded.order_index, graded.created_at
         ), '[]'::jsonb)
    into v_total, v_score, v_results
  from (
    select qq.id, qq.correct_answer, qq.explanation,
           qq.order_index, qq.created_at,
           coalesce(
             btrim(case
               when jsonb_typeof(p_answers -> qq.id::text) = 'number'
                 then qq.options ->> (p_answers ->> qq.id::text)::int
               else p_answers ->> qq.id::text
             end) = btrim(qq.correct_answer),
             false
           ) as is_correct
    from public.quiz_questions qq
    where qq.quiz_id = v_quiz_id
  ) graded;

  if v_total = 0 then
    raise exception 'Soal % pertemuan ini belum tersedia.', v_kind;
  end if;

  v_score_kind := case v_kind when 'pretest' then 'awal' else 'akhir' end;

  select * into v_record
  from public.record_cilik_quiz_score(p_lesson_id, v_score_kind, v_score, v_total);

  return jsonb_build_object(
    'kind', v_kind,
    'score', v_score,
    'total', v_total,
    'best_score', v_record.best_score,
    'attempts', v_record.attempts,
    'results', v_results
  );
end;
$$;

revoke all on function public.submit_cilik_quiz(uuid, text, jsonb) from public, anon;
grant execute on function public.submit_cilik_quiz(uuid, text, jsonb) to authenticated;

-- ------------------------------------------------------------------
-- 4. RLS tulis konten: mentor utama + co-teacher kursus tersebut
-- ------------------------------------------------------------------
-- modules
drop policy if exists "modules_insert_mentor" on public.modules;
drop policy if exists "modules_insert_teacher" on public.modules;
create policy "modules_insert_teacher"
  on public.modules for insert to authenticated
  with check (public.is_course_teacher(course_id));

drop policy if exists "modules_update_mentor" on public.modules;
drop policy if exists "modules_update_teacher" on public.modules;
create policy "modules_update_teacher"
  on public.modules for update to authenticated
  using (public.is_course_teacher(course_id))
  with check (public.is_course_teacher(course_id));

drop policy if exists "modules_delete_mentor" on public.modules;
drop policy if exists "modules_delete_teacher" on public.modules;
create policy "modules_delete_teacher"
  on public.modules for delete to authenticated
  using (public.is_course_teacher(course_id));

-- lessons
drop policy if exists "lessons_insert_mentor" on public.lessons;
drop policy if exists "lessons_insert_teacher" on public.lessons;
create policy "lessons_insert_teacher"
  on public.lessons for insert to authenticated
  with check (exists (
    select 1 from public.modules mo
    where mo.id = lessons.module_id
      and public.is_course_teacher(mo.course_id)
  ));

drop policy if exists "lessons_update_mentor" on public.lessons;
drop policy if exists "lessons_update_teacher" on public.lessons;
create policy "lessons_update_teacher"
  on public.lessons for update to authenticated
  using (exists (
    select 1 from public.modules mo
    where mo.id = lessons.module_id
      and public.is_course_teacher(mo.course_id)
  ))
  with check (exists (
    select 1 from public.modules mo
    where mo.id = lessons.module_id
      and public.is_course_teacher(mo.course_id)
  ));

drop policy if exists "lessons_delete_mentor" on public.lessons;
drop policy if exists "lessons_delete_teacher" on public.lessons;
create policy "lessons_delete_teacher"
  on public.lessons for delete to authenticated
  using (exists (
    select 1 from public.modules mo
    where mo.id = lessons.module_id
      and public.is_course_teacher(mo.course_id)
  ));

-- quizzes
drop policy if exists "quizzes_insert_mentor" on public.quizzes;
drop policy if exists "quizzes_insert_teacher" on public.quizzes;
create policy "quizzes_insert_teacher"
  on public.quizzes for insert to authenticated
  with check (exists (
    select 1
    from public.lessons l
    join public.modules mo on mo.id = l.module_id
    where l.id = quizzes.lesson_id
      and public.is_course_teacher(mo.course_id)
  ));

drop policy if exists "quizzes_update_mentor" on public.quizzes;
drop policy if exists "quizzes_update_teacher" on public.quizzes;
create policy "quizzes_update_teacher"
  on public.quizzes for update to authenticated
  using (exists (
    select 1
    from public.lessons l
    join public.modules mo on mo.id = l.module_id
    where l.id = quizzes.lesson_id
      and public.is_course_teacher(mo.course_id)
  ))
  with check (exists (
    select 1
    from public.lessons l
    join public.modules mo on mo.id = l.module_id
    where l.id = quizzes.lesson_id
      and public.is_course_teacher(mo.course_id)
  ));

drop policy if exists "quizzes_delete_mentor" on public.quizzes;
drop policy if exists "quizzes_delete_teacher" on public.quizzes;
create policy "quizzes_delete_teacher"
  on public.quizzes for delete to authenticated
  using (exists (
    select 1
    from public.lessons l
    join public.modules mo on mo.id = l.module_id
    where l.id = quizzes.lesson_id
      and public.is_course_teacher(mo.course_id)
  ));

-- assignments
drop policy if exists "assignments_insert_mentor" on public.assignments;
drop policy if exists "assignments_insert_teacher" on public.assignments;
create policy "assignments_insert_teacher"
  on public.assignments for insert to authenticated
  with check (exists (
    select 1
    from public.lessons l
    join public.modules mo on mo.id = l.module_id
    where l.id = assignments.lesson_id
      and public.is_course_teacher(mo.course_id)
  ));

drop policy if exists "assignments_update_mentor" on public.assignments;
drop policy if exists "assignments_update_teacher" on public.assignments;
create policy "assignments_update_teacher"
  on public.assignments for update to authenticated
  using (exists (
    select 1
    from public.lessons l
    join public.modules mo on mo.id = l.module_id
    where l.id = assignments.lesson_id
      and public.is_course_teacher(mo.course_id)
  ))
  with check (exists (
    select 1
    from public.lessons l
    join public.modules mo on mo.id = l.module_id
    where l.id = assignments.lesson_id
      and public.is_course_teacher(mo.course_id)
  ));

drop policy if exists "assignments_delete_mentor" on public.assignments;
drop policy if exists "assignments_delete_teacher" on public.assignments;
create policy "assignments_delete_teacher"
  on public.assignments for delete to authenticated
  using (exists (
    select 1
    from public.lessons l
    join public.modules mo on mo.id = l.module_id
    where l.id = assignments.lesson_id
      and public.is_course_teacher(mo.course_id)
  ));

commit;
