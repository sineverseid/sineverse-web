-- 186: Pretest & Posttest di SETIAP pertemuan materi Sineas Muda +
-- Referensi/Pendukung terisi (21 Des 2026, perintah Arif: yang belum
-- ada dibuat isinya, bukan dihilangkan).
-- Desain: pertemuan 1 pretest kursus 10 soal (sudah ada) + posttest
-- pertemuan 5 soal; pertemuan 2-9 pretest 5 + posttest 5 soal sesuai
-- materi pertemuan; pertemuan 10 pretest 5 soal + posttest kursus
-- 20 soal (sudah ada). Nilai gradebook tetap: komponen Pretest 5%
-- = rata-rata pretest semua pertemuan, Posttest 15% = rata-rata
-- posttest semua pertemuan (gradebook memang merata-rata semua kuis
-- per kind). Posttest per pertemuan maks 2 percobaan + timer
-- 1 menit/soal (trigger 172). Soal disusun tim Academic & Curriculum.
-- Idempotent: kuis ditandai judul 'Pretest Pertemuan N - <kursus>' /
-- 'Posttest Pertemuan N - <kursus>'; insert hanya bila belum ada.

begin;


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000a01', 'Posttest Pertemuan 1 - Akting untuk Kamera', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000a01' and title='Posttest Pertemuan 1 - Akting untuk Kamera' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000a01' and title='Posttest Pertemuan 1 - Akting untuk Kamera' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Di panggung aktor bermain untuk penonton baris paling belakang, sedangkan di depan kamera penontonnya adalah apa?','["Lensa yang berjarak sekitar satu meter dari wajah", "Penonton di balkon yang jauh", "Juri festival di ruangan lain", "Penonton yang menonton dari rumah saja"]','Lensa yang berjarak sekitar satu meter dari wajah','Lensa dekat menangkap keraguan di mata, tarikan napas, dan kedipan, sehingga permainan harus lebih kecil dan jujur.',1),
('Mengapa suara aktor kamera cukup seperti percakapan biasa?','["Karena mikrofon yang bekerja menangkap suara", "Karena penonton film selalu memakai headphone", "Karena dialog film tidak penting", "Karena kamera merekam suara lebih keras dari panggung"]','Karena mikrofon yang bekerja menangkap suara','Suara panggung harus diproyeksikan ke baris belakang, sedangkan suara kamera cukup percakapan biasa.',2),
('Perbedaan urutan pengambilan adegan antara panggung dan film adalah apa?','["Panggung berjalan awal sampai akhir tiap malam; adegan film diambil tidak berurutan", "Film selalu diambil sesuai urutan cerita; panggung acak", "Keduanya selalu diambil tidak berurutan", "Panggung diulang take demi take dari berbagai sudut"]','Panggung berjalan awal sampai akhir tiap malam; adegan film diambil tidak berurutan','Cerita panggung berjalan dari awal sampai akhir, sedangkan adegan film diambil tidak berurutan dan diulang take demi take.',3),
('Pada wide shot, hal apa yang paling bercerita dari permainan aktor?','["Lirikan mata yang sangat kecil", "Kedipan yang tidak disadari", "Gerakan bibir yang halus", "Postur dan cara berjalan, karena seluruh tubuh dan ruang terlihat"]','Postur dan cara berjalan, karena seluruh tubuh dan ruang terlihat','Pada wide shot seluruh tubuh terlihat, jadi postur dan cara berjalan yang bercerita.',4),
('Pada extreme close-up mata atau mulut, permainan yang paling dibutuhkan adalah apa?','["Gestur tangan yang besar", "Keheningan, karena diam yang jujur lebih kuat daripada ekspresi dibuat-buat", "Suara yang diproyeksikan ke balkon", "Gerakan tubuh yang cepat"]','Keheningan, karena diam yang jujur lebih kuat daripada ekspresi dibuat-buat','Semakin dekat kamera, semakin kecil ekspresi yang dibutuhkan; di extreme close-up keheningan yang bekerja.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000a02', 'Posttest Pertemuan 2 - Akting untuk Kamera', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000a02' and title='Posttest Pertemuan 2 - Akting untuk Kamera' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000a02' and title='Posttest Pertemuan 2 - Akting untuk Kamera' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Akting terasa datar di tengah latihan. Langkah yang disarankan pertemuan ini adalah apa?','["Berteriak lebih keras agar terdengar hidup", "Menghafal ulang kata per kata lebih cepat", "Kembali ke tiga kalimat tujuan, hambatan, dan tindakan yang ditempel di naskah", "Mengganti kostum tokoh"]','Kembali ke tiga kalimat tujuan, hambatan, dan tindakan yang ditempel di naskah','Setiap kali akting terasa datar, kembali ke tiga kalimat jawaban pertanyaan karakter.',1),
('Contoh ciri fisik dan kebiasaan tokoh yang dicatat di kartu karakter adalah apa?','["Cara berjalan, cara bicara, dan benda yang selalu dibawa", "Jam kedatangan kru dan nomor darurat", "Ukuran shot dan sudut kamera", "Harga properti dan kostum"]','Cara berjalan, cara bicara, dan benda yang selalu dibawa','Detail kecil seperti cara berjalan dan benda yang selalu dibawa membuat tokoh terasa nyata dan konsisten.',2),
('Aktor yang mengejar tujuan tokoh akan terdengar bagaimana dibandingkan yang hanya menghafal kata-kata?','["Terdengar seperti pidato resmi", "Selalu lebih keras suaranya", "Terdengar hidup, bukan seperti membaca", "Tidak membutuhkan lawan main"]','Terdengar hidup, bukan seperti membaca','Aktor yang mengejar tujuan terdengar hidup; yang hanya menghafal kata-kata terdengar membaca.',3),
('Meminjam kebiasaan kecil hasil pengamatan, misalnya cara memegang gelas, untuk tokohmu bermanfaat untuk apa?','["Meniru orang itu persis untuk ditertawakan", "Membuat tokoh terasa nyata lewat detail tubuh yang spesifik", "Menggantikan tujuan tokoh", "Menghindari rehearsal"]','Membuat tokoh terasa nyata lewat detail tubuh yang spesifik','Pilih satu kebiasaan kecil yang diamati dan coba mainkan; tujuannya memahami tubuh bercerita.',4),
('Detail kebiasaan tokoh yang konsisten membantu apa dari adegan ke adegan?','["Dialog menjadi lebih panjang", "Kamera tidak perlu berpindah posisi", "Penonton menghafal nama aktor", "Tokoh terasa nyata dan konsisten walaupun adegan diambil tidak berurutan"]','Tokoh terasa nyata dan konsisten walaupun adegan diambil tidak berurutan','Detail kecil membuat tokoh terasa nyata dan konsisten dari adegan ke adegan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000a02', 'Pretest Pertemuan 2 - Akting untuk Kamera', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000a02' and title='Pretest Pertemuan 2 - Akting untuk Kamera' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000a02' and title='Pretest Pertemuan 2 - Akting untuk Kamera' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Tujuan tokoh dalam sebuah adegan berarti apa?','["Apa yang paling diinginkan tokoh dalam adegan itu", "Nama tokoh dalam naskah", "Kostum yang dipakai tokoh", "Jadwal tokoh datang ke lokasi"]','Apa yang paling diinginkan tokoh dalam adegan itu','Tiga pertanyaan karakter: apa yang diinginkan, apa yang menghalangi, dan apa yang akan dilakukan tokoh.',1),
('Hambatan tokoh adalah apa?','["Benda yang selalu dibawa tokoh", "Cara tokoh berjalan", "Hal yang menghalangi tokoh mendapatkan keinginannya", "Dialog terakhir tokoh"]','Hal yang menghalangi tokoh mendapatkan keinginannya','Tujuan, hambatan, dan tindakan adalah bahan bakar akting yang sesungguhnya.',2),
('Kartu karakter sebaiknya diisi kapan?','["Setelah film selesai diputar", "Saat penonton memberi umpan balik", "Setelah audisi berikutnya", "Sebelum rehearsal pertama, untuk setiap tokoh"]','Sebelum rehearsal pertama, untuk setiap tokoh','Kartu karakter adalah lembar kerja yang diisi untuk setiap tokoh sebelum rehearsal pertama.',3),
('Latihan mengamati orang di kantin atau halte selama dua menit bertujuan apa?','["Menertawakan orang yang diamati", "Mencari pemeran pengganti", "Menghafal dialog orang lain", "Memahami bagaimana tubuh bercerita lewat kebiasaan kecil seseorang"]','Memahami bagaimana tubuh bercerita lewat kebiasaan kecil seseorang','Tujuannya bukan menertawakan, melainkan memahami bagaimana tubuh bercerita.',4),
('Mengapa nada percakapan di sekitar kita layak didengarkan aktor?','["Karena nada menentukan jadwal syuting", "Karena kata-kata tidak pernah penting", "Karena nada menggantikan kartu karakter", "Karena nada sering lebih jujur daripada kata-kata"]','Karena nada sering lebih jujur daripada kata-kata','Perhatikan kapan suara seseorang naik dan kapan ia berhenti bicara; nada sering lebih jujur daripada kata-kata.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000a03', 'Posttest Pertemuan 3 - Akting untuk Kamera', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000a03' and title='Posttest Pertemuan 3 - Akting untuk Kamera' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000a03' and title='Posttest Pertemuan 3 - Akting untuk Kamera' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Contoh situasi yang bisa dimainkan untuk adegan sedih adalah apa?','["Aktor diperintah tampil lebih sedih", "Tokoh baru kehilangan barang berharga dan berusaha tidak menangis di depan adiknya", "Aktor diminta menangis sekeras mungkin", "Tokoh membaca daftar belanjaan"]','Tokoh baru kehilangan barang berharga dan berusaha tidak menangis di depan adiknya','Dengan situasi itu, emosi muncul dari usaha tokoh menahan tangisnya.',1),
('Film The Lunchbox dijadikan contoh akting yang bagaimana?','["Besar dan meledak-ledak di setiap adegan", "Sangat tenang dan kecil, perasaan disampaikan lewat tatapan dan keheningan", "Penuh dialog panjang tanpa jeda", "Mengandalkan gestur tubuh yang besar"]','Sangat tenang dan kecil, perasaan disampaikan lewat tatapan dan keheningan','Perasaan disampaikan lewat tatapan dan keheningan, bukan dialog panjang.',2),
('Ekspresi besar yang wajar di panggung akan terlihat bagaimana saat masuk close-up?','["Dibuat-buat, karena kamera dekat sudah menangkap detail terkecil wajah", "Semakin jujur dan natural", "Tidak terlihat sama sekali", "Sama persis seperti di panggung"]','Dibuat-buat, karena kamera dekat sudah menangkap detail terkecil wajah','Kamera satu meter dari wajah menangkap keraguan, napas, dan kedipan; ekspresi besar terlihat dibuat-buat.',3),
('Merekam close-up emosi lalu menontonnya tanpa suara dan meminta teman menebak emosi berguna untuk apa?','["Menguji kualitas mikrofon", "Menguji apakah emosi terbaca dari mata dan alis saja", "Menghafal dialog lebih cepat", "Menentukan jadwal syuting"]','Menguji apakah emosi terbaca dari mata dan alis saja','Kalau tebakan teman berbeda dengan maksudmu, ulangi dengan perubahan kecil pada tatapan atau alis.',4),
('Dalam adegan pertengkaran film Marriage Story yang dibahas, hal yang sama pentingnya dengan kalimat adalah apa?','["Volume teriakan tertinggi", "Kecepatan bicara tercepat", "Jeda di antara kalimat", "Jumlah dialog terbanyak"]','Jeda di antara kalimat','Emosi naik sedikit demi sedikit dan jeda memberi ruang merasakan pikiran tokoh.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000a03', 'Pretest Pertemuan 3 - Akting untuk Kamera', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000a03' and title='Pretest Pertemuan 3 - Akting untuk Kamera' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000a03' and title='Pretest Pertemuan 3 - Akting untuk Kamera' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Pada skala emosi 1 sampai 10, aktor panggung sering harus bermain di angka berapa agar terasa sampai baris belakang?','["8 atau 9", "1 atau 2", "3 atau 4", "Selalu tepat 5"]','8 atau 9','Di panggung emosi besar dibutuhkan, sedangkan close-up kamera hanya butuh emosi kecil yang jujur.',1),
('Jeda di antara kalimat dalam adegan emosi berfungsi apa?','["Mengisi waktu agar adegan lebih panjang saja", "Menandakan aktor lupa dialog", "Memberi penonton waktu merasakan pikiran tokoh dan aktor waktu memikirkan kalimat berikutnya", "Menggantikan ekspresi wajah sepenuhnya"]','Memberi penonton waktu merasakan pikiran tokoh dan aktor waktu memikirkan kalimat berikutnya','Jeda sama pentingnya dengan kalimat itu sendiri.',2),
('Latihan wajah untuk close-up dilakukan dengan cara apa?','["Berteriak tiga emosi sekeras mungkin", "Menunjukkan ragu, lega, dan marah hanya dengan mata dan alis tanpa menggerakkan mulut", "Menggerakkan seluruh tubuh mengikuti emosi", "Menghafal dialog tiga adegan sekaligus"]','Menunjukkan ragu, lega, dan marah hanya dengan mata dan alis tanpa menggerakkan mulut','Latihan ini melatih menyampaikan perasaan lewat bagian wajah yang paling dibaca kamera.',3),
('Emosi yang baik dalam adegan panjang sebaiknya bagaimana?','["Langsung paling besar di kalimat pertama", "Naik bertahap, bukan langsung meledak di awal", "Tetap datar dari awal sampai akhir", "Diulang dengan pola yang sama terus"]','Naik bertahap, bukan langsung meledak di awal','Dalam adegan pertengkaran panjang, emosi naik sedikit demi sedikit.',4),
('Emosi aktor sebaiknya lahir dari apa?','["Situasi dan tujuan tokoh, bukan perintah untuk merasakan emosi tertentu", "Perintah sutradara untuk langsung bersedih", "Musik latar yang keras", "Kostum yang dipakai tokoh"]','Situasi dan tujuan tokoh, bukan perintah untuk merasakan emosi tertentu','Aktor membutuhkan situasi yang bisa diperankan agar emosi muncul dari usaha tokoh.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000a04', 'Posttest Pertemuan 4 - Akting untuk Kamera', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000a04' and title='Posttest Pertemuan 4 - Akting untuk Kamera' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000a04' and title='Posttest Pertemuan 4 - Akting untuk Kamera' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Dalam film 12 Angry Men, penonton bisa membedakan dua belas tokoh dalam satu ruangan terutama dari apa?','["Kostum yang sangat berbeda warna", "Teriakan dan gerakan besar mereka", "Cara duduk, cara bicara, dan cara mendengarkan masing-masing aktor", "Latar ruangan yang terus berganti"]','Cara duduk, cara bicara, dan cara mendengarkan masing-masing aktor','Tidak ada yang berteriak atau bergerak besar, tetapi bahasa tubuh membedakan kedua belas tokoh.',1),
('Berjalan dengan cara lelah dalam latihan ditandai apa?','["Langkah menyeret dan kepala menunduk", "Napas memendek dan bahu menegang", "Langkah cepat dan bahu tegak", "Tangan bergerak besar ke segala arah"]','Langkah menyeret dan kepala menunduk','Saat berjalan lelah, langkah menyeret dan kepala menunduk.',2),
('Mengubah cara berjalan bisa mengubah emosi yang dirasakan. Hal itu menunjukkan apa?','["Emosi hanya ditentukan dialog", "Cara berjalan tidak berhubungan dengan akting", "Perasaan hanya muncul dari musik", "Tubuh dan perasaan saling memengaruhi dan bisa dipakai sadar sebagai alat akting"]','Tubuh dan perasaan saling memengaruhi dan bisa dipakai sadar sebagai alat akting','Mengubah cara berjalan bisa mengubah emosi; itu alat akting yang bisa dipakai secara sadar.',3),
('Memilih satu cara berjalan untuk tokoh filmmu harus disertai apa?','["Alasan agar terlihat lucu saja", "Alasan yang menghubungkannya dengan tokoh dan perasaannya", "Persetujuan penonton sebelum syuting", "Kostum yang paling mahal"]','Alasan yang menghubungkannya dengan tokoh dan perasaannya','Latihannya meminta memilih cara berjalan tokoh dan menjelaskan alasannya dalam dua kalimat.',4),
('Gestur tangan yang keluar frame terus-menerus pada medium shot sebaiknya bagaimana?','["Dibuat semakin besar agar terlihat", "Diganti dengan teriakan", "Dihilangkan dengan tidak bergerak sama sekali selamanya", "Dijaga tetap di dalam frame dan tidak berlebihan"]','Dijaga tetap di dalam frame dan tidak berlebihan','Pada medium shot gestur harus dijaga di dalam frame karena tangan dan bahu mulai terbaca.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000a04', 'Pretest Pertemuan 4 - Akting untuk Kamera', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000a04' and title='Pretest Pertemuan 4 - Akting untuk Kamera' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000a04' and title='Pretest Pertemuan 4 - Akting untuk Kamera' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Pada medium shot dari pinggang ke atas, bagian tubuh apa yang mulai terbaca sehingga gestur harus dijaga di dalam frame?','["Kaki dan sepatu", "Seluruh ruang di belakang aktor", "Ujung rambut saja", "Tangan dan bahu"]','Tangan dan bahu','Pada medium shot tangan dan bahu mulai terbaca, jadi gestur dijaga tetap di dalam frame dan tidak berlebihan.',1),
('Mengapa gestur besar mengganggu pada close-up?','["Kamera tidak bisa merekam gerakan tangan", "Penonton close-up selalu menutup mata", "Tubuh hampir tidak terlihat, sehingga gestur besar harus diganti ekspresi wajah kecil", "Gestur besar membuat suara hilang"]','Tubuh hampir tidak terlihat, sehingga gestur besar harus diganti ekspresi wajah kecil','Pada close-up yang terbaca adalah wajah; gestur besar justru mengganggu.',2),
('Saat berjalan tergesa-gesa dalam latihan kesadaran tubuh, apa yang dirasakan?','["Langkah menyeret dan kepala menunduk", "Napas sangat panjang dan bahu kendur", "Tidak ada perubahan apa pun", "Napas memendek dan bahu menegang"]','Napas memendek dan bahu menegang','Berjalan tergesa membuat napas memendek dan bahu menegang; berjalan lelah membuat langkah menyeret.',3),
('Gestur yang baik selalu punya apa?','["Ukuran yang sebesar mungkin", "Gerakan yang sama di semua adegan", "Tujuan: menunjukkan apa yang diinginkan atau disembunyikan tokoh", "Hiasan di atas dialog tanpa makna"]','Tujuan: menunjukkan apa yang diinginkan atau disembunyikan tokoh','Gestur bukan sekadar hiasan di atas dialog.',4),
('Bahu tegak dan langkah cepat dibandingkan punggung membungkuk pada wide shot memberi tahu penonton apa?','["Jadwal syuting tokoh itu", "Nama aktor pemerannya", "Harga kostum yang dipakai", "Siapa tokoh ini dan bagaimana perasaannya, sebelum ia bicara"]','Siapa tokoh ini dan bagaimana perasaannya, sebelum ia bicara','Tubuh bercerita bahkan sebelum tokoh mengucapkan satu kata pun.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000a05', 'Posttest Pertemuan 5 - Akting untuk Kamera', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000a05' and title='Posttest Pertemuan 5 - Akting untuk Kamera' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000a05' and title='Posttest Pertemuan 5 - Akting untuk Kamera' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Menghafal dialog sebaiknya menghafal apa?','["Maksud dan urutan pikiran tokoh, bukan setiap kata", "Setiap kata persis tanpa memahami maksud", "Dialog lawan main saja", "Urutan adegan di stripboard"]','Maksud dan urutan pikiran tokoh, bukan setiap kata','Dialog yang dihafal kata per kata terdengar dibaca; yang dipahami terdengar diucapkan.',1),
('Umumnya aktor tidak melihat langsung ke kamera, kecuali apa?','["Aktor sedang lupa dialog", "Kamera berada sangat dekat", "Gayanya memang menembus dinding keempat, seperti vlog atau menyapa penonton", "Lawan main sedang tidak bicara"]','Gayanya memang menembus dinding keempat, seperti vlog atau menyapa penonton','Dalam dialog biasa tataplah lawan main, bukan lensa.',2),
('Kalau lupa dialog di tengah take, tindakan yang benar adalah apa?','["Tetap dalam karakter, ulangi kalimat terakhir dengan kata sendiri atau minta take diulang", "Berhenti mendadak dan meminta maaf ke kamera", "Keluar frame mencari naskah", "Berteriak meminta bantuan penonton"]','Tetap dalam karakter, ulangi kalimat terakhir dengan kata sendiri atau minta take diulang','Editor bisa memotong bagian itu; jangan keluar dari karakter.',3),
('Napas yang tenang sebelum take pertama bermanfaat untuk apa?','["Membuat dialog terdengar seperti pidato", "Menggantikan pemanasan vokal sepenuhnya", "Menambah volume suara dua kali lipat", "Membuat suara stabil di depan mikrofon dan meredakan gugup"]','Membuat suara stabil di depan mikrofon dan meredakan gugup','Latihan pernapasan dua menit melengkapi pemanasan suara.',4),
('Kata yang terdengar tidak jelas saat rekaman latihan didengarkan kembali sebaiknya bagaimana?','["Diulangi dengan artikulasi bersih pada kecepatan natural tokoh sambil napas tetap tenang", "Diucapkan semakin keras seperti pidato", "Dihapus dari semua dialog", "Dibiarkan karena mikrofon akan memperbaikinya sendiri"]','Diulangi dengan artikulasi bersih pada kecepatan natural tokoh sambil napas tetap tenang','Latihannya mendengarkan rekaman tiga kecepatan, menemukan kata tak jelas, lalu mengulanginya.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000a05', 'Pretest Pertemuan 5 - Akting untuk Kamera', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000a05' and title='Pretest Pertemuan 5 - Akting untuk Kamera' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000a05' and title='Pretest Pertemuan 5 - Akting untuk Kamera' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Suara yang terlalu keras dan terlalu jelas di depan kamera akan terdengar seperti apa?','["Percakapan biasa yang natural", "Pidato, bukan orang sungguhan yang sedang berbicara", "Bisikan yang tidak tertangkap mikrofon", "Dialog yang paling jujur"]','Pidato, bukan orang sungguhan yang sedang berbicara','Yang dibutuhkan artikulasi bersih pada volume percakapan.',1),
('Artikulasi yang dibutuhkan dialog kamera adalah apa?','["Sejelas mungkin dengan suara sebesar-besarnya", "Secepat mungkin tanpa jeda", "Sama persis seperti proyeksi panggung", "Bersih pada volume percakapan agar kata tertangkap mikrofon tanpa terdengar dibuat-buat"]','Bersih pada volume percakapan agar kata tertangkap mikrofon tanpa terdengar dibuat-buat','Mikrofon yang bekerja, bukan proyeksi suara.',2),
('Pemanasan vokal sebelum syuting dilakukan dengan mengucapkan apa?','["Seluruh naskah dengan suara berteriak", "Nama-nama kru produksi", "Dialog lawan main saja", "Vokal A-I-U-E-O dengan mulut terbuka lebar"]','Vokal A-I-U-E-O dengan mulut terbuka lebar','Pemanasan tiga menit melenturkan otot mulut dan rahang agar artikulasi tidak kaku.',3),
('Latihan pernapasan sebelum take dilakukan dengan pola apa?','["Tarik napas empat hitungan, tahan empat, buang enam, diulang lima kali", "Tarik napas satu hitungan lalu berteriak", "Menahan napas selama mungkin tanpa pola", "Bernapas cepat lewat mulut terus-menerus"]','Tarik napas empat hitungan, tahan empat, buang enam, diulang lima kali','Napas tenang membuat suara stabil di depan mikrofon dan meredakan gugup.',4),
('Membaca satu kalimat dengan kecepatan lambat, normal, dan cepat dalam pemanasan bertujuan apa?','["Menghafal kalimat itu kata per kata", "Menguji daya tahan mikrofon", "Menentukan durasi film", "Melenturkan artikulasi dan menemukan kecepatan yang natural untuk tokoh"]','Melenturkan artikulasi dan menemukan kecepatan yang natural untuk tokoh','Pemanasan membaca tiga kecepatan membantu artikulasi tidak kaku.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000a01', 'Posttest Pertemuan 6 - Akting untuk Kamera', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000a01' and title='Posttest Pertemuan 6 - Akting untuk Kamera' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000a01' and title='Posttest Pertemuan 6 - Akting untuk Kamera' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Berhenti tepat di mark atau hitting your mark memastikan aktor berada di mana?','["Tepat menatap lensa kamera", "Dalam fokus dan dalam cahaya yang sudah diatur", "Di luar frame kamera", "Di posisi lawan mainnya"]','Dalam fokus dan dalam cahaya yang sudah diatur','Mark lakban berbentuk T atau V menandai tempat aktor berhenti agar fokus dan cahaya tepat.',1),
('Kalau eyeline salah, penonton akan merasa apa walaupun dialognya benar?','["Kedua aktor tidak sedang berbicara satu sama lain", "Film berjalan terlalu cepat", "Suara dialog terlalu keras", "Kostum kedua aktor tertukar"]','Kedua aktor tidak sedang berbicara satu sama lain','Arah pandang yang tidak cocok membuat sambungan potongan terasa salah.',2),
('Kamera melompat ke sisi lain garis antara dua aktor. Akibatnya di layar apa?','["A dan B tiba-tiba terlihat bertukar posisi dan penonton bingung", "Dialog terdengar lebih jelas", "Kedua aktor terlihat lebih dekat", "Cahaya menjadi lebih terang"]','A dan B tiba-tiba terlihat bertukar posisi dan penonton bingung','Itulah yang dicegah aturan 180 derajat.',3),
('Latihan masuk, berhenti di mark, mengucapkan satu kalimat, lalu keluar diulang lima kali bertujuan apa?','["Menghafal lima dialog berbeda", "Menguji daya tahan lakban lantai", "Melatih berhentinya konsisten tepat di mark", "Menentukan siapa pemeran utama"]','Melatih berhentinya konsisten tepat di mark','Hitting your mark dilatih dengan pengulangan sampai berhentinya konsisten.',4),
('Cheat yang bagus adalah cheat yang bagaimana?','["Terlihat jelas oleh semua penonton", "Mengubah cerita film sepenuhnya", "Dilakukan tanpa sepengetahuan sutradara dan kamera", "Tidak disadari penonton tetapi membuat shot bekerja"]','Tidak disadari penonton tetapi membuat shot bekerja','Menggeser sedikit posisi agar shot bekerja adalah alat yang sah bila penonton tidak sadar.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000a01', 'Pretest Pertemuan 6 - Akting untuk Kamera', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000a01' and title='Pretest Pertemuan 6 - Akting untuk Kamera' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000a01' and title='Pretest Pertemuan 6 - Akting untuk Kamera' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Blocking dalam adegan film adalah apa?','["Rencana posisi dan gerakan aktor: siapa masuk kapan, menyeberang, duduk, atau berdiri", "Daftar dialog yang harus dihafal", "Jadwal makan kru di lokasi", "Urutan kredit di akhir film"]','Rencana posisi dan gerakan aktor: siapa masuk kapan, menyeberang, duduk, atau berdiri','Blocking dibuat bersama kamera dan diuji saat rehearsal.',1),
('Eyeline adalah apa?','["Arah pandangan aktor, yang dalam close-up menatap sedikit ke samping lensa ke arah lawan main", "Garis lakban di lantai tempat aktor berhenti", "Sudut kamera dari atas", "Jarak aktor dari mikrofon"]','Arah pandangan aktor, yang dalam close-up menatap sedikit ke samping lensa ke arah lawan main','Eyeline memastikan arah pandang kedua aktor cocok saat potongan disambung.',2),
('Aturan 180 derajat mengharuskan kamera bagaimana?','["Selalu berada di satu sisi garis imajiner antara dua aktor yang berdialog", "Berputar mengelilingi aktor setiap take", "Selalu berada tepat di belakang aktor", "Berganti sisi setiap kalimat dialog"]','Selalu berada di satu sisi garis imajiner antara dua aktor yang berdialog','Kalau kamera melompat ke sisi lain, posisi A dan B terlihat bertukar dan penonton bingung.',3),
('Cheat dalam blocking berarti apa?','["Mencontek dialog lawan main", "Mengubah naskah tanpa izin sutradara", "Menggeser sedikit posisi aktor atau benda agar shot bekerja", "Melewatkan rehearsal"]','Menggeser sedikit posisi aktor atau benda agar shot bekerja','Kalau penonton tidak sadar, itu cheat yang bagus.',4),
('Blocking diuji bersama kamera saat rehearsal untuk memeriksa apa?','["Harga peralatan yang dipakai", "Jumlah penonton yang akan datang", "Warna kostum di layar", "Posisi masuk akal, gerakan di dalam frame, dan perpindahan membantu cerita"]','Posisi masuk akal, gerakan di dalam frame, dan perpindahan membantu cerita','Gerakan yang bagus membuat adegan natural dan menunjukkan siapa yang berkuasa tanpa dialog.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000a02', 'Posttest Pertemuan 7 - Akting untuk Kamera', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000a02' and title='Posttest Pertemuan 7 - Akting untuk Kamera' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000a02' and title='Posttest Pertemuan 7 - Akting untuk Kamera' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Tokoh baru saja menangis di adegan sebelumnya dalam cerita, tetapi adegan itu diambil tiga hari setelah adegan hari ini. Tantangan aktor adalah apa?','["Menghafal dialog tiga hari lebih cepat", "Menangis lebih keras dari sebelumnya", "Menghadirkan emosi yang sama di hari syuting yang berbeda", "Mengganti kostum agar terlihat sedih"]','Menghadirkan emosi yang sama di hari syuting yang berbeda','Kontinuitas juga berlaku untuk emosi antarhari syuting.',1),
('Kartu karakter dan tiga pertanyaan tujuan tokoh membantu kontinuitas emosi karena apa?','["Kartu karakter mencatat jadwal syuting", "Selama tahu keinginan dan hambatan tokoh, emosi bisa dipanggil kembali dengan konsisten", "Tiga pertanyaan menggantikan rehearsal", "Tujuan tokoh membuat kamera fokus otomatis"]','Selama tahu keinginan dan hambatan tokoh, emosi bisa dipanggil kembali dengan konsisten','Aktor memainkan kembali keadaan batin tokohnya dan tubuhnya mengikuti.',2),
('Gelas yang tiba-tiba penuh dan tangan yang berpindah saat dua take disambung adalah tanda apa?','["Editing yang sangat kreatif", "Kontinuitas tidak terjaga sehingga potongan tidak tersambung wajar", "Blocking yang sempurna", "Eyeline yang benar"]','Kontinuitas tidak terjaga sehingga potongan tidak tersambung wajar','Latihannya memeriksa apakah potongan tersambung wajar atau ada tangan berpindah dan gelas tiba-tiba penuh.',3),
('Aktor yang baik dalam menjaga kontinuitas tidak hanya bergantung pada apa?','["Kostum yang dipakainya", "Lawan mainnya saja", "Musik latar film", "Catatan script supervisor, karena ia mengingat kontinuitasnya sendiri"]','Catatan script supervisor, karena ia mengingat kontinuitasnya sendiri','Catatan membantu editor, tetapi aktor mengingat sendiri posisi dan nadanya.',4),
('Kontinuitas yang terjaga membuat penonton bagaimana?','["Sadar setiap potongan kamera", "Fokus pada lakban mark di lantai", "Tidak sadar ada potongan karena sambungan take terasa wajar", "Menghafal dialog aktor"]','Tidak sadar ada potongan karena sambungan take terasa wajar','Tujuan kontinuitas adalah potongan dari take berbeda tersambung wajar.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000a02', 'Pretest Pertemuan 7 - Akting untuk Kamera', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000a02' and title='Pretest Pertemuan 7 - Akting untuk Kamera' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000a02' and title='Pretest Pertemuan 7 - Akting untuk Kamera' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Kontinuitas akting menuntut aktor mengulang apa secara sama di setiap take?','["Judul film dan nama sutradara", "Posisi tangan, isi gelas, nada suara, dan kecepatan berjalan", "Jadwal kedatangan kru", "Urutan kredit akhir film"]','Posisi tangan, isi gelas, nada suara, dan kecepatan berjalan','Satu adegan diulang dari sudut berbeda, jadi penampilan harus sama persis take demi take.',1),
('Catatan script supervisor tentang kontinuitas dipakai oleh siapa saat menyambung potongan?','["Penonton pertama", "Pemilik lokasi", "Editor", "Petugas tiket festival"]','Editor','Script supervisor mencatat detail seperti tangan pemegang cangkir dan kepenuhan gelas; catatannya dipakai editor.',2),
('Sebelum take baru dimulai, pertanyaan yang sebaiknya diajukan aktor pada dirinya adalah apa?','["Di mana tanganku di akhir take tadi dan bagaimana nada kalimat terakhirku?", "Berapa penonton yang akan menonton film ini?", "Kapan festival berikutnya dibuka?", "Siapa yang menulis kredit film?"]','Di mana tanganku di akhir take tadi dan bagaimana nada kalimat terakhirku?','Aktor yang baik mengingat kontinuitasnya sendiri, tidak hanya bergantung pada catatan orang lain.',3),
('Berbeda dengan film, pertunjukan panggung dalam soal pengulangan penampilan bagaimana?','["Setiap pertunjukan boleh berbeda, kesadaran kontinuitas antar-take jarang dibutuhkan", "Harus sama persis dari banyak sudut kamera", "Diambil tidak berurutan menurut lokasi", "Diulang pagi dan sore untuk close-up"]','Setiap pertunjukan boleh berbeda, kesadaran kontinuitas antar-take jarang dibutuhkan','Di panggung tidak ada potongan take yang harus disambung, jadi tiap pertunjukan boleh berbeda.',4),
('Adegan yang dalam cerita terjadi sebelumnya justru baru diambil besok. Hal itu terjadi karena apa?','["Aktor menolak bermain sesuai urutan", "Syuting diatur menurut logistik lokasi dan cahaya, bukan urutan cerita", "Editor meminta cerita dibalik", "Penonton lebih suka cerita acak"]','Syuting diatur menurut logistik lokasi dan cahaya, bukan urutan cerita','Logistik lokasi dan cahaya menentukan urutan pengambilan adegan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000a03', 'Posttest Pertemuan 8 - Akting untuk Kamera', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000a03' and title='Posttest Pertemuan 8 - Akting untuk Kamera' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000a03' and title='Posttest Pertemuan 8 - Akting untuk Kamera' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Membaca naskah adegan audisi berulang kali bertujuan memahami apa?','["Jadwal syuting seluruh film", "Nama semua kru produksi", "Tujuan tokoh, bukan hanya kata-katanya", "Harga lokasi syuting"]','Tujuan tokoh, bukan hanya kata-katanya','Persiapan dimulai jauh sebelum hari audisi dengan memahami tujuan tokoh.',1),
('Audisi film sering direkam. Hal yang perlu ditanyakan aktor di tempat adalah apa?','["Berapa penonton yang akan menonton audisi", "Siapa yang akan menang audisi", "Kapan film akan diputar di bioskop", "Di mana kameranya dan ke arah mana eyeline seharusnya"]','Di mana kameranya dan ke arah mana eyeline seharusnya','Kenali kamera audisi dan arah eyeline sebelum mulai.',2),
('Kalau membuat kesalahan di tengah audisi, tindakan yang disarankan adalah apa?','["Berhenti dan meminta maaf berulang kali", "Melanjutkan dengan tenang tanpa meminta maaf berlebihan", "Keluar ruangan sebelum selesai", "Menyalahkan lawan main audisi"]','Melanjutkan dengan tenang tanpa meminta maaf berlebihan','Jangan meminta maaf sebelum mulai; kalau ada kesalahan, lanjutkan dengan tenang.',3),
('Setelah tidak terpilih audisi, langkah yang baik adalah apa?','["Berhenti berakting selamanya", "Meminta sutradara mengganti tokohnya", "Mengulang audisi yang sama tanpa izin", "Minta umpan balik singkat bila memungkinkan, ucapkan terima kasih, lanjut ke audisi berikutnya"]','Minta umpan balik singkat bila memungkinkan, ucapkan terima kasih, lanjut ke audisi berikutnya','Setiap audisi adalah latihan; aktor yang terus datang adalah yang terus belajar.',4),
('Latihan memainkan monolog lalu mengulanginya dengan arahan baru, misalnya menahan marah, meniru momen apa?','["Saat penonton memberi tepuk tangan", "Saat sutradara mengubah arahan di tengah audisi sungguhan", "Saat editor memotong adegan", "Saat wrap hari terakhir syuting"]','Saat sutradara mengubah arahan di tengah audisi sungguhan','Latihan itu melatih kemampuan menyesuaikan diri yang dicari di audisi.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000a03', 'Pretest Pertemuan 8 - Akting untuk Kamera', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000a03' and title='Pretest Pertemuan 8 - Akting untuk Kamera' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000a03' and title='Pretest Pertemuan 8 - Akting untuk Kamera' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Dua monolog pendek yang disiapkan untuk audisi sebaiknya bagaimana?','["Keduanya sangat panjang dan sedih", "Satu monolog untuk dua orang sekaligus", "Monolog yang belum pernah dilatih sama sekali", "Satu serius dan satu ringan, masing-masing sekitar satu menit"]','Satu serius dan satu ringan, masing-masing sekitar satu menit','Siapkan dua monolog yang bisa dimainkan kapan saja tanpa persiapan panjang.',1),
('Di hari audisi, aktor sebaiknya datang kapan dan membawa apa?','["Lima belas menit lebih awal, membawa air minum dan naskah", "Tepat saat giliran dipanggil, tanpa naskah", "Satu jam terlambat agar terlihat santai", "Membawa seluruh kru filmnya"]','Lima belas menit lebih awal, membawa air minum dan naskah','Datang lebih awal dan kenali kamera audisi serta arah eyeline.',2),
('Mengapa aktor tidak sebaiknya meminta maaf sebelum mulai audisi?','["Meminta maaf membuat penilai menilai lebih rendah sebelum aktor mulai", "Permintaan maaf membuat kamera berhenti merekam", "Penilai selalu menolak aktor yang sopan", "Meminta maaf mengubah naskah audisi"]','Meminta maaf membuat penilai menilai lebih rendah sebelum aktor mulai','Kalau ada kesalahan, lanjutkan saja dengan tenang.',3),
('Sutradara mengubah arahan di tengah audisi untuk melihat apa?','["Apakah aktor hafal seluruh naskah film", "Apakah aktor datang membawa kostum", "Apakah aktor mengenal semua kru", "Apakah aktor bisa menyesuaikan diri dengan arahan baru"]','Apakah aktor bisa menyesuaikan diri dengan arahan baru','Kemampuan menyesuaikan diri sering lebih menentukan daripada take pertama.',4),
('Audisi menilai lebih dari kemampuan berakting, yaitu juga apa?','["Apakah aktor punya pengikut media sosial terbanyak", "Apakah aktor membawa peralatan sendiri", "Apakah energi aktor cocok dengan tokoh dan ia enak diajak bekerja sama serta menerima arahan", "Apakah aktor pernah menang festival"]','Apakah energi aktor cocok dengan tokoh dan ia enak diajak bekerja sama serta menerima arahan','Sutradara mencari aktor yang tepat untuk tokoh dan enak diajak bekerja sama, bukan yang sempurna.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000a04', 'Posttest Pertemuan 9 - Akting untuk Kamera', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000a04' and title='Posttest Pertemuan 9 - Akting untuk Kamera' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000a04' and title='Posttest Pertemuan 9 - Akting untuk Kamera' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Tanpa kartu karakter kedua tokoh, adegan dua menit akan terasa bagaimana walaupun dialog dihafal sempurna?','["Terlalu emosional", "Datar, karena tujuan, hambatan, dan tindakan tokoh tidak jelas", "Terlalu panjang untuk ditonton", "Tidak bisa diedit sama sekali"]','Datar, karena tujuan, hambatan, dan tindakan tokoh tidak jelas','Kartu karakter penting agar adegan tidak datar.',1),
('Ritme syuting adegan praktik yang benar adalah apa?','["Blocking, lighting, latihan, lalu ambil gambar per setup, mengikuti call sheet", "Ambil gambar dulu, baru blocking dan lighting", "Latihan setelah semua take selesai", "Lighting dilakukan di ruang edit"]','Blocking, lighting, latihan, lalu ambil gambar per setup, mengikuti call sheet','Ikuti ritme hari syuting dan call sheet sampai rekaman tersimpan cadangan.',2),
('Contoh konflik kecil yang cocok untuk adegan dua orang dua menit adalah apa?','["Perang antarkerajaan selama sepuluh tahun", "Perjalanan keliling dunia dua tokoh", "Pertandingan olahraga satu musim penuh", "Seseorang meminjam barang dan tidak mengembalikannya"]','Seseorang meminjam barang dan tidak mengembalikannya','Satu konflik kecil yang jelas cukup untuk latihan adegan dua menit.',3),
('Setelah menonton hasil syuting adegan praktik, tiga hal yang dicatat untuk take berikutnya adalah soal apa?','["Poster, tiket, dan undangan", "Satu soal akting, satu soal kamera, dan satu soal kontinuitas", "Kostum, konsumsi, dan transportasi saja", "Judul, sinopsis, dan kredit"]','Satu soal akting, satu soal kamera, dan satu soal kontinuitas','Catatan tiga hal itu menjadi bahan perbaikan take berikutnya.',4),
('Rehearsal yang benar bertujuan menemukan apa, bukan sekadar menghafal dialog sampai lancar?','["Kecepatan bicara tercepat", "Gerakan terbesar untuk kamera", "Dialog lawan main", "Kebenaran adegan"]','Kebenaran adegan','Rehearsal adalah menemukan kebenaran adegan lewat arahan yang bisa dimainkan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000a04', 'Pretest Pertemuan 9 - Akting untuk Kamera', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000a04' and title='Pretest Pertemuan 9 - Akting untuk Kamera' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000a04' and title='Pretest Pertemuan 9 - Akting untuk Kamera' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Arahan sutradara yang bisa dimainkan berbeda dari penilaian karena berisi apa?','["Tujuan, hambatan, dan tindakan yang jelas bagi aktor", "Perintah untuk tampil lebih sedih", "Nilai angka untuk penampilan aktor", "Pujian tanpa arah yang jelas"]','Tujuan, hambatan, dan tindakan yang jelas bagi aktor','Lebih sedih adalah penilaian; situasi kehilangan barang dan menahan tangis adalah arahan yang bisa dimainkan.',1),
('Adegan praktik dua orang disyuting dalam dua ukuran shot apa?','["Medium shot dan close-up dengan aturan 180 derajat yang benar", "Wide shot saja dari dua arah berlawanan", "Extreme close-up saja tanpa dialog", "Shot dari atas saja sepanjang adegan"]','Medium shot dan close-up dengan aturan 180 derajat yang benar','Proyek mininya adegan dua menit, satu konflik kecil, dua ukuran shot.',2),
('Room tone yang direkam di setiap lokasi adalah apa?','["Musik latar yang diputar di lokasi", "Dialog cadangan aktor", "Suara penonton saat pemutaran", "Suara ruangan yang hening selama tiga puluh detik untuk mengisi celah suara di editing"]','Suara ruangan yang hening selama tiga puluh detik untuk mengisi celah suara di editing','Room tone dipakai editor untuk mengisi celah suara.',3),
('Salinan cadangan rekaman disimpan di dua tempat berbeda karena apa?','["Agar film bisa diputar dua kali", "Satu kartu memori yang hilang bisa menghapus satu hari kerja tim", "Agar aktor bisa menonton dirinya", "Syarat wajib audisi berikutnya"]','Satu kartu memori yang hilang bisa menghapus satu hari kerja tim','Cadangan dua tempat melindungi hasil kerja tim.',4),
('Saat rehearsal, blocking diuji dengan kamera untuk memeriksa apa?','["Harga kamera yang dipakai", "Mark masuk akal, eyeline konsisten, dan gerakan masih di dalam frame", "Jumlah dialog dalam naskah", "Warna dinding lokasi"]','Mark masuk akal, eyeline konsisten, dan gerakan masih di dalam frame','Rehearsal menemukan kebenaran adegan, termasuk menguji blocking dengan kamera.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000a05', 'Pretest Pertemuan 10 - Akting untuk Kamera', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000a05' and title='Pretest Pertemuan 10 - Akting untuk Kamera' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000a05' and title='Pretest Pertemuan 10 - Akting untuk Kamera' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Saat pemutaran kelas, tim sebaiknya mendengarkan umpan balik penonton dengan cara apa?','["Membantah setiap komentar penonton", "Menjelaskan betapa sulitnya setiap take", "Tanpa membela diri dan mencatat semuanya", "Hanya mendengar pujian saja"]','Tanpa membela diri dan mencatat semuanya','Pemutaran kelas adalah bagian dari proses, bukan ujian.',1),
('Mengapa umpan balik penonton yang bukan pembuat film sering paling berharga?','["Mereka tahu semua kesulitan teknis syuting", "Mereka selalu memberi nilai tertinggi", "Mereka menonton seperti penonton sungguhan dan hanya menilai apakah adegan terasa jujur", "Mereka mengenal semua aktornya"]','Mereka menonton seperti penonton sungguhan dan hanya menilai apakah adegan terasa jujur','Mereka tidak tahu betapa sulitnya take diambil; mereka tahu apakah adegannya terasa jujur.',2),
('Esai refleksi individu menjawab tiga hal apa?','["Berapa biaya, berapa penonton, dan berapa festival", "Siapa sutradara, siapa editor, dan siapa produser", "Apa yang berhasil, apa yang gagal, dan apa yang akan diubah di film berikutnya", "Kapan syuting, di mana lokasi, dan siapa aktornya"]','Apa yang berhasil, apa yang gagal, dan apa yang akan diubah di film berikutnya','Termasuk peranmu, kesulitan terbesarmu, dan satu paragraf dari umpan balik penonton.',3),
('Film pendek sebagai portofolio pertama sebaiknya disimpan rapi bersama apa?','["Hanya tangkapan layar adegan favorit", "File master, poster, sinopsis, dan credit lengkap", "Naskah awal tanpa hasil filmnya", "Daftar penonton pemutaran saja"]','File master, poster, sinopsis, dan credit lengkap','Simpan file master, poster, sinopsis, dan credit lengkap, plus buku harian produksi.',4),
('Pesan terakhir pertemuan ini tentang film yang selesai adalah apa?','["Film yang selesai selalu lebih berharga daripada film sempurna yang tidak pernah selesai", "Film sempurna harus ditunggu berapa lama pun", "Film yang selesai tidak perlu dievaluasi", "Hanya film pemenang festival yang berharga"]','Film yang selesai selalu lebih berharga daripada film sempurna yang tidak pernah selesai','Pilih keterampilan terlemah, latih dua minggu, dan ajukan film ke festival serta pemutaran komunitas.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000101', 'Posttest Pertemuan 1 - Dasar Sinematografi', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000101' and title='Posttest Pertemuan 1 - Dasar Sinematografi' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000101' and title='Posttest Pertemuan 1 - Dasar Sinematografi' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Dua foto orang yang sama terasa bercerita berbeda: yang satu orangnya kecil di tengah sawah luas, yang lain hanya matanya memenuhi layar. Apa yang sebenarnya berubah?','["Tokohnya berganti orang sehingga ceritanya berubah", "Dialog yang diucapkan tokoh di dalam foto", "Warna pakaian tokoh yang membuat suasana berbeda", "Jarak kamera dan seberapa ketat gambar dipotong (framing)"]','Jarak kamera dan seberapa ketat gambar dipotong (framing)','Tidak ada kata yang berubah, hanya jarak kamera. Foto lebar bercerita tentang kesepian dan tempat, foto sangat dekat tentang perasaan yang intens.',1),
('Sebelum satu kata pun diucapkan dalam sebuah adegan, penonton sudah bisa menebak siapa yang berkuasa dan siapa yang rentan. Informasi itu disampaikan oleh apa?','["Judul film yang muncul di awal adegan", "Nama tokoh yang disebut dalam dialog pertama", "Musik latar yang diputar paling keras", "Jarak kamera, sudut kamera, dan cahaya"]','Jarak kamera, sudut kamera, dan cahaya','Sinematografi bekerja sebelum dialog dimulai: jarak, sudut, dan cahaya memberi tahu penonton soal kuasa, kerentanan, dan keadaan dunia tokoh.',2),
('Dalam produksi, sinematografer berdiskusi dengan sutradara terutama untuk menentukan apa?','["Harga tiket dan strategi promosi film", "Urutan nama kru di kredit akhir", "Jadwal latihan para pemeran", "Gaya visual film yang akan dipakai"]','Gaya visual film yang akan dipakai','Sinematografer memutuskan framing, jarak, dan sudut bersama sutradara agar setiap gambar mendukung cerita dan gaya visual film.',3),
('Latihan menonton adegan film selama 5 menit dengan suara dimatikan melatihmu mencatat tiga hal pada setiap shot. Tiga hal itu adalah...','["Jumlah dialog, kecepatan bicara, dan volume suara", "Judul lagu, nama pemeran, dan tahun film dibuat", "Seberapa besar tokoh di frame, dari sudut mana kamera memandang, dan dari mana cahaya datang", "Merek kamera, harga lensa, dan ukuran file rekaman"]','Seberapa besar tokoh di frame, dari sudut mana kamera memandang, dan dari mana cahaya datang','Tanpa suara, kamu dipaksa membaca bahasa gambar: ukuran tokoh, sudut kamera, dan arah cahaya menyampaikan cerita tanpa dialog.',4),
('Dua film dengan naskah yang sama bisa terasa sangat berbeda bagi penonton. Penyebab utamanya menurut pelajaran ini adalah...','["Penonton menontonnya pada hari yang berbeda", "Poster kedua film dicetak dengan ukuran berbeda", "Pilihan gambarnya berbeda: jarak, sudut, cahaya, dan gerakan kamera", "Judul kedua film ditulis dengan huruf berbeda"]','Pilihan gambarnya berbeda: jarak, sudut, cahaya, dan gerakan kamera','Alat sinematografer adalah kamera, lensa, cahaya, dan gerakan; pilihan gambar yang berbeda membuat naskah yang sama terasa berbeda.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000102', 'Posttest Pertemuan 2 - Dasar Sinematografi', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000102' and title='Posttest Pertemuan 2 - Dasar Sinematografi' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000102' and title='Posttest Pertemuan 2 - Dasar Sinematografi' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Kamu memotret teman dari jarak yang sama dengan zoom 3x. Dibandingkan lensa wide, latar di belakang temanmu akan tampak...','["Lebih jauh dan semakin luas", "Hilang sama sekali menjadi hitam", "Berubah warna menjadi lebih cerah", "Lebih dekat dan padat, seperti menempel di belakang tokoh"]','Lebih dekat dan padat, seperti menempel di belakang tokoh','Lensa tele memampatkan latar sehingga latar tampak menempel di belakang tokoh, sedangkan lensa wide membuat latar terasa jauh dan luas.',1),
('Lensa 50 mm terasa ''normal'' di kamera full-frame. Jika lensa yang sama dipasang pada sensor yang lebih kecil, sudut pandangnya akan...','["Berubah menjadi buram dan tidak bisa fokus", "Menyempit, inilah yang disebut crop factor", "Tetap persis sama di semua ukuran sensor", "Melebar menjadi lensa wide"]','Menyempit, inilah yang disebut crop factor','Angka milimeter lensa bergantung pada ukuran sensor; di sensor lebih kecil sudutnya menyempit karena crop factor.',2),
('Urutan ukuran sensor dari yang paling besar ke paling kecil pada kamera umum adalah...','["Sensor HP, Micro Four Thirds, APS-C, full-frame", "Full-frame, APS-C, Micro Four Thirds, sensor HP", "APS-C, full-frame, sensor HP, Micro Four Thirds", "Micro Four Thirds, APS-C, full-frame, sensor HP"]','Full-frame, APS-C, Micro Four Thirds, sensor HP','Full-frame paling besar di kamera umum, diikuti APS-C, Micro Four Thirds, dan sensor HP yang paling kecil.',3),
('Kamu merekam film pendek sekolah dalam 4K padahal hanya akan ditayangkan di HP. Kerugian yang paling mungkin kamu alami adalah...','["Suara rekaman tidak ikut terekam", "Ukuran file membesar dan laptop bekerja lebih berat saat editing", "Gambar menjadi hitam putih secara otomatis", "Kamera tidak bisa dipakai lagi setelah merekam"]','Ukuran file membesar dan laptop bekerja lebih berat saat editing','Resolusi lebih tinggi memberi detail dan kebebasan memotong gambar, tetapi file membesar dan laptop bekerja lebih berat.',4),
('Di ruangan yang redup, gambar kamera bersensor besar terlihat lebih bersih dan latarnya lebih mudah blur dibandingkan HP. Sebabnya adalah sensor besar...','["Memiliki baterai yang lebih besar", "Menangkap lebih banyak cahaya", "Tidak membutuhkan lensa untuk membentuk gambar", "Merekam suara dengan lebih jernih"]','Menangkap lebih banyak cahaya','Semakin besar sensor, semakin banyak cahaya ditangkap, sehingga gambar lebih bersih di tempat gelap dan latar lebih mudah blur.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000102', 'Pretest Pertemuan 2 - Dasar Sinematografi', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000102' and title='Pretest Pertemuan 2 - Dasar Sinematografi' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000102' and title='Pretest Pertemuan 2 - Dasar Sinematografi' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Panjang lensa diukur dalam milimeter. Angka milimeter yang kecil, misalnya 16 mm, berarti lensa itu bersifat...','["Normal, meniru pandangan mata manusia", "Makro, hanya untuk memotret benda sangat kecil", "Wide (sudut lebar), menangkap ruang yang luas", "Tele, mendekatkan subjek yang jauh"]','Wide (sudut lebar), menangkap ruang yang luas','Angka kecil berarti wide, angka besar berarti tele. Lensa wide menangkap ruang luas dan membuat jarak terasa jauh.',1),
('Lensa yang sudut pandangnya paling mirip dengan pandangan mata manusia disebut lensa...','["Tele", "Normal", "Fisheye", "Wide"]','Normal','Lensa normal meniru pandangan mata manusia, lensa wide lebih lebar, dan lensa tele lebih sempit serta mendekatkan subjek jauh.',2),
('Bagian kamera yang bertugas menangkap cahaya lalu mengubahnya menjadi gambar adalah...','["Sensor", "Kartu memori", "Lensa", "Tripod"]','Sensor','Sensor menangkap cahaya dan mengubahnya menjadi gambar; lensa mengatur sudut pandang, sedangkan resolusi menentukan detail.',3),
('Resolusi 1080p (Full HD) berarti gambar memiliki lebar sekitar...','["720 piksel", "1920 piksel", "3840 piksel", "480 piksel"]','1920 piksel','1080p berarti gambar selebar 1920 piksel, sedangkan 4K berarti sekitar 3840 piksel.',4),
('Perbedaan kamera mirrorless dan DSLR dibandingkan HP, yang paling mendasar menurut pelajaran ini, adalah...','["Lensanya bisa diganti-ganti", "Baterainya tidak pernah habis", "Tidak membutuhkan cahaya sama sekali untuk merekam", "Selalu menghasilkan gambar yang bagus tanpa diatur"]','Lensanya bisa diganti-ganti','Mirrorless dan DSLR lensanya bisa diganti, dengan kendali manual dan fleksibilitas lensa lebih besar daripada HP.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000103', 'Posttest Pertemuan 3 - Dasar Sinematografi', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000103' and title='Posttest Pertemuan 3 - Dasar Sinematografi' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000103' and title='Posttest Pertemuan 3 - Dasar Sinematografi' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Di ruangan gelap kamu membuka aperture selebar mungkin agar gambar terang. Harga yang harus kamu bayar dari pilihan itu adalah...','["Latar menjadi blur dan fokus makin sulit dijaga", "Warna kulit tokoh berubah menjadi kebiruan", "Gerakan tokoh menjadi blur dan mengalir", "Gambar dipenuhi bintik-bintik noise"]','Latar menjadi blur dan fokus makin sulit dijaga','Membuka aperture memasukkan banyak cahaya, tetapi latar blur dan area tajam tipis sehingga fokus lebih sulit.',1),
('Kamu memperlambat shutter speed menjadi 1/30 detik untuk merekam orang berjalan. Hasil yang paling mungkin terlihat adalah...','["Gerakan membeku tajam seperti foto olahraga", "Latar menjadi blur sedangkan tokoh tetap sangat tajam", "Gambar menjadi jauh lebih gelap dari sebelumnya", "Gerakan tampak blur dan mengalir, gambar lebih terang tetapi berisiko goyang"]','Gerakan tampak blur dan mengalir, gambar lebih terang tetapi berisiko goyang','Shutter lambat membuat gerakan blur dan gambar lebih terang, tetapi berisiko goyang.',2),
('Di siang yang sangat terang kamu memakai aperture f/1.8 tanpa filter ND. Gambar hasil rekamanmu kemungkinan besar...','["Putih semua karena kelebihan cahaya", "Gelap total karena kekurangan cahaya", "Berwarna biru karena white balance berubah", "Berbintik kasar karena noise tinggi"]','Putih semua karena kelebihan cahaya','Bukaan lebar di cahaya terik memasukkan terlalu banyak cahaya; filter ND diperlukan agar gambar tidak putih semua.',3),
('Mengapa mengubah satu pengaturan eksposur hampir selalu memaksa kamu menyesuaikan pengaturan lainnya?','["Karena ketiganya memakai baterai yang sama", "Karena kamera akan mati jika hanya satu yang diubah", "Karena ketiganya saling terkait: mengubah satu mengubah kecerahan gambar", "Karena aturan sekolah mewajibkan ketiganya diubah bersamaan"]','Karena ketiganya saling terkait: mengubah satu mengubah kecerahan gambar','ISO, aperture, dan shutter speed saling memengaruhi seperti segitiga; mengubah satu berarti menyesuaikan yang lain.',4),
('Gambar adegan malammu terlalu gelap. ISO sudah tinggi dan kamu tidak mau menambah noise, aperture sudah paling lebar. Pilihan tersisa dalam segitiga eksposur adalah...','["Menaikkan resolusi menjadi 4K", "Memindahkan kamera lebih jauh dari subjek", "Memperlambat shutter speed, dengan risiko gerakan menjadi blur", "Mengganti white balance menjadi otomatis"]','Memperlambat shutter speed, dengan risiko gerakan menjadi blur','Tiga jalan menambah terang adalah menaikkan ISO, membuka aperture, atau memperlambat shutter; masing-masing punya harga yang harus dibayar.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000103', 'Pretest Pertemuan 3 - Dasar Sinematografi', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000103' and title='Pretest Pertemuan 3 - Dasar Sinematografi' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000103' and title='Pretest Pertemuan 3 - Dasar Sinematografi' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Exposure dalam fotografi dan sinematografi berarti...','["Seberapa terang atau gelap gambar yang dihasilkan", "Seberapa jauh jarak kamera dari subjek", "Seberapa lama film ditayangkan di bioskop", "Seberapa besar ukuran file hasil rekaman"]','Seberapa terang atau gelap gambar yang dihasilkan','Exposure adalah kecerahan gambar, yang dikendalikan oleh ISO, aperture, dan shutter speed.',1),
('ISO 100 paling cocok dipakai pada kondisi...','["Konser malam dengan cahaya sangat redup", "Ruangan gelap tanpa lampu sama sekali", "Siang hari yang terang, karena gambarnya bersih dan tajam", "Gua yang tidak terkena cahaya matahari"]','Siang hari yang terang, karena gambarnya bersih dan tajam','ISO rendah memberi gambar bersih dan tajam untuk cahaya terang; ISO tinggi untuk gelap tetapi menimbulkan noise.',2),
('Aperture f/16 menunjukkan bukaan lensa yang...','["Berubah-ubah sendiri mengikuti gerakan tokoh", "Lebar, cahaya yang masuk banyak dan latar menjadi blur", "Tertutup total sehingga tidak ada gambar sama sekali", "Sempit, cahaya yang masuk sedikit dan hampir semua di frame tajam"]','Sempit, cahaya yang masuk sedikit dan hampir semua di frame tajam','Angka-f besar berarti bukaan sempit: sedikit cahaya masuk, tetapi hampir semua yang ada di frame menjadi tajam.',3),
('Shutter speed 1/500 detik pada adegan aksi akan membuat gerakan tampak...','["Hilang karena terlalu cepat ditangkap mata", "Beku dan berhenti sesaat", "Berputar seperti roda yang berbalik arah", "Blur dan mengalir panjang"]','Beku dan berhenti sesaat','Shutter cepat membekukan gerakan, cocok untuk adegan aksi; shutter lambat membuat gerakan blur dan mengalir.',4),
('Tiga pengaturan yang membentuk segitiga eksposur adalah...','["Key light, fill light, dan back light", "Fokus, white balance, dan resolusi", "ISO, aperture, dan shutter speed", "Zoom, pan, dan tilt"]','ISO, aperture, dan shutter speed','Segitiga eksposur terdiri dari ISO (sensitivitas sensor), aperture (bukaan lensa), dan shutter speed (lama cahaya ditangkap).',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000104', 'Posttest Pertemuan 4 - Dasar Sinematografi', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000104' and title='Posttest Pertemuan 4 - Dasar Sinematografi' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000104' and title='Posttest Pertemuan 4 - Dasar Sinematografi' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Warna kulit tokohmu berubah-ubah antar shot dalam satu adegan, kadang kuning kadang biru. Penyebab paling mungkin dan cara mencegahnya adalah...','["Resolusi terlalu kecil; ganti ke 4K", "Kamera terlalu dekat; mundur sejauh mungkin", "ISO terlalu rendah; naikkan ISO setinggi mungkin", "White balance berubah di tengah adegan; kunci secara manual sebelum merekam"]','White balance berubah di tengah adegan; kunci secara manual sebelum merekam','White balance harus dikunci manual sebelum merekam dan tidak diubah di tengah adegan agar warna kulit konsisten.',1),
('Kamera HP-mu mengubah fokus sendiri di tengah shot sehingga gambar kadang tajam kadang buram. Akibat langsungnya bagi proses berikutnya adalah...','["Suara dialog menjadi tidak sinkron", "Editor kesulitan menyambung shot karena ketajaman berubah-ubah", "Baterai HP cepat habis saat editing", "File rekaman menjadi jauh lebih besar"]','Editor kesulitan menyambung shot karena ketajaman berubah-ubah','Fokus yang berubah sendiri di tengah shot menyulitkan editor; karena itu fokus dikunci sebelum merekam.',2),
('Kamu memotret teman 2 meter di depan gerbang sekolah dan ingin gerbang di belakangnya tetap terbaca jelas. Aperture yang tepat adalah...','["Bukaan paling lebar yang dimiliki lensa", "Aperture tidak berpengaruh, cukup naikkan ISO", "Bukaan lebar seperti f/1.8", "Bukaan kecil seperti f/8"]','Bukaan kecil seperti f/8','Bukaan kecil membuat depth of field dalam sehingga gerbang tetap tajam; bukaan lebar membuatnya blur dan tokoh menonjol.',3),
('Kamu mendekatkan kamera ke wajah temanmu tanpa mengubah aperture. Depth of field gambar itu akan...','["Hilang karena kamera terlalu dekat", "Menjadi makin dangkal", "Tetap sama persis seperti sebelumnya", "Menjadi makin dalam"]','Menjadi makin dangkal','Makin dekat jarak kamera ke subjek, makin dangkal depth of field-nya.',4),
('Latar blur dari bukaan lebar memang cantik, tetapi ada kesulitan yang menyertainya, yaitu...','["Warna kulit pasti berubah menjadi kuning", "Fokus lebih sulit dijaga karena area yang tajam sangat tipis", "Gambar menjadi terlalu gelap untuk dilihat", "Kamera tidak bisa merekam suara bersamaan"]','Fokus lebih sulit dijaga karena area yang tajam sangat tipis','Bukaan lebar memberi latar blur, tetapi area tajamnya tipis sehingga fokus mudah meleset.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000104', 'Pretest Pertemuan 4 - Dasar Sinematografi', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000104' and title='Pretest Pertemuan 4 - Dasar Sinematografi' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000104' and title='Pretest Pertemuan 4 - Dasar Sinematografi' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Fungsi utama white balance pada kamera adalah...','["Membuat gambar menjadi lebih terang di tempat gelap", "Membuat latar belakang menjadi blur", "Mengunci fokus pada wajah tokoh", "Membuat warna putih terlihat putih dalam cahaya apa pun"]','Membuat warna putih terlihat putih dalam cahaya apa pun','White balance menjaga warna tetap natural; jika salah, kulit tokoh terlihat terlalu kuning atau terlalu biru.',1),
('Cahaya langit pada hari mendung cenderung berwarna...','["Hangat kekuningan seperti pagi hari", "Merah menyala seperti lampu panggung", "Hijau seperti cahaya lampu neon rusak", "Dingin kebiruan"]','Dingin kebiruan','Matahari pagi hangat kekuningan, sedangkan langit mendung dingin kebiruan; kamera tidak menyesuaikan diri seotomatis mata manusia.',2),
('Teknik rack focus adalah...','["Memperbesar gambar dengan zoom secara perlahan", "Mengunci fokus dan eksposur dengan menahan ketukan di layar", "Memindahkan fokus dari satu subjek ke subjek lain di tengah shot", "Memutar kamera mengikuti tokoh yang berlari"]','Memindahkan fokus dari satu subjek ke subjek lain di tengah shot','Rack focus mengalihkan perhatian penonton dengan memindahkan fokus antar subjek dalam satu shot.',3),
('Dalam sebuah foto, tokoh di depan dan gerbang jauh di belakangnya sama-sama tajam. Kondisi depth of field foto itu disebut...','["Hampir semua yang ada di frame tajam, dari tokoh sampai latar", "Gambar terlihat sangat gelap di bagian belakang", "Hanya tokoh yang tajam dan latarnya blur", "Tokoh terlihat jauh lebih kecil dari aslinya"]','Hampir semua yang ada di frame tajam, dari tokoh sampai latar','Depth of field dalam membuat hampir semua tajam; depth of field dangkal hanya membuat tokoh tajam dan latar blur.',4),
('Kombinasi yang membuat depth of field menjadi dangkal adalah...','["Aperture sempit, kamera jauh, dan lensa wide", "Aperture lebar, kamera dekat ke subjek, dan lensa tele", "ISO tinggi, shutter lambat, dan white balance otomatis", "Resolusi 4K, sensor kecil, dan cahaya terang"]','Aperture lebar, kamera dekat ke subjek, dan lensa tele','Tiga hal memengaruhi depth of field: aperture, jarak kamera ke subjek, dan panjang lensa; bukaan lebar, jarak dekat, dan tele membuatnya dangkal.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000105', 'Posttest Pertemuan 5 - Dasar Sinematografi', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000105' and title='Posttest Pertemuan 5 - Dasar Sinematografi' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000105' and title='Posttest Pertemuan 5 - Dasar Sinematografi' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Kamu ingin penonton melihat bahasa tubuh, gerakan, dan kostum tokoh secara utuh, dengan tubuhnya memenuhi tinggi frame. Shot size yang tepat adalah...','["Extreme Close-Up (ECU)", "Full Shot (FS)", "Extreme Long Shot (ELS)", "Medium Close-Up (MCU)"]','Full Shot (FS)','Full Shot membuat seluruh tubuh memenuhi tinggi frame, bagus untuk bahasa tubuh, gerakan, dan kostum.',1),
('Long Shot atau Wide Shot (LS) menampilkan seluruh tubuh dari kepala sampai kaki dengan lingkungan yang masih banyak. Shot ini paling cocok untuk...','["Menampilkan detail jempol yang bergetar", "Menekankan reaksi emosi pada wajah", "Dialog emosional dua tokoh dari dekat", "Menunjukkan geografi adegan dan aksi tokoh di ruangnya"]','Menunjukkan geografi adegan dan aksi tokoh di ruangnya','LS menunjukkan tubuh utuh beserta lingkungannya, cocok untuk geografi adegan dan aksi.',2),
('Framing tokoh yang benar menurut aturan praktis profesional adalah memotong di...','["Tepat di siku agar tangan terlihat utuh", "Antara sendi, misalnya pertengahan paha atau pertengahan lengan bawah", "Tepat di leher agar wajah memenuhi frame", "Tepat di lutut agar terlihat rapi"]','Antara sendi, misalnya pertengahan paha atau pertengahan lengan bawah','Jangan memotong tepat di sendi alami seperti lutut atau siku karena terlihat janggal; potonglah di antara sendi.',3),
('Shot size yang sama bisa dicapai dengan mendekatkan kamera atau memakai lensa lebih panjang. Perbedaan hasilnya adalah...','["Keduanya menghasilkan gambar yang persis sama", "Lensa panjang mengubah warna kulit tokoh", "Lensa panjang memampatkan latar, sedangkan kamera yang mendekat mengubah perspektif", "Mendekatkan kamera membuat latar tampak menempel"]','Lensa panjang memampatkan latar, sedangkan kamera yang mendekat mengubah perspektif','Cara mencapai shot size memengaruhi gambar: tele memampatkan latar, mendekat mengubah perspektif.',4),
('Seorang DP menyebut sebuah framing close-up, DP lain menyebutnya medium close-up. Sikap yang benar menurut pelajaran ini adalah...','["Semua shot sebaiknya disebut medium shot saja", "Shot size tidak perlu dipelajari karena tidak ada aturannya", "Batas antar ukuran tidak mutlak; yang penting konsisten dan tahu fungsi tiap ukuran", "Salah satu dari mereka pasti salah dan harus ditegur"]','Batas antar ukuran tidak mutlak; yang penting konsisten dan tahu fungsi tiap ukuran','Batas shot size tidak mutlak; konsistensi dan pemahaman fungsi lebih penting daripada label yang persis.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000105', 'Pretest Pertemuan 5 - Dasar Sinematografi', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000105' and title='Pretest Pertemuan 5 - Dasar Sinematografi' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000105' and title='Pretest Pertemuan 5 - Dasar Sinematografi' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Extreme Long Shot (ELS) paling tepat dipakai untuk...','["Menekankan emosi wajah tokoh dari dekat", "Menunjukkan tempat, skala, dan rasa sepi dengan tokoh yang sangat kecil", "Menjadi ukuran standar dialog sehari-hari", "Menampilkan detail mata atau bibir tokoh"]','Menunjukkan tempat, skala, dan rasa sepi dengan tokoh yang sangat kecil','ELS membuat lingkungan mendominasi dan tokoh sangat kecil, cocok sebagai establishing shot.',1),
('Medium Shot (MS) memframing tokoh dari pinggang ke atas. Ukuran ini menjadi standar dialog sehari-hari karena...','["Membuat tokoh nyaris tak terlihat di lingkungan", "Menampilkan gerak tangan sekaligus ekspresi wajah", "Hanya menampilkan satu detail seperti mata", "Menampilkan seluruh tubuh dari kepala sampai kaki"]','Menampilkan gerak tangan sekaligus ekspresi wajah','MS menyeimbangkan bahasa tubuh bagian atas dan ekspresi, sehingga standar untuk dialog.',2),
('Medium Close-Up (MCU) memframing tokoh dari...','["Lutut ke atas", "Bahu ke atas hingga wajah memenuhi frame", "Pertengahan dada ke atas", "Pinggang ke atas"]','Pertengahan dada ke atas','MCU dari pertengahan dada ke atas dipakai untuk dialog yang lebih emosional dan menjadi andalan coverage.',3),
('Extreme Close-Up (ECU) hanya menampilkan satu detail, misalnya mata atau bibir. Fungsinya adalah...','["Membangun ketegangan, menonjolkan detail kunci, atau memberi kejutan", "Menunjukkan geografi dan denah ruangan", "Memperkenalkan tempat kejadian secara luas", "Menampilkan kostum tokoh secara utuh"]','Membangun ketegangan, menonjolkan detail kunci, atau memberi kejutan','ECU menekankan satu detail untuk ketegangan, detail kunci, atau kejutan.',4),
('Medium Long Shot (MLS), yang juga disebut cowboy shot, memframing tokoh dari sekitar...','["Pertengahan dada ke atas", "Kepala sampai kaki memenuhi tinggi frame", "Bahu ke atas", "Lutut ke atas, cocok untuk percakapan kelompok"]','Lutut ke atas, cocok untuk percakapan kelompok','MLS dari lutut ke atas cocok untuk percakapan kelompok; di bawahnya ada Full Shot dan Long Shot yang lebih lebar.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000101', 'Posttest Pertemuan 6 - Dasar Sinematografi', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000101' and title='Posttest Pertemuan 6 - Dasar Sinematografi' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000101' and title='Posttest Pertemuan 6 - Dasar Sinematografi' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Dalam dialog dua tokoh, kamera mengambil gambar dari belakang bahu satu tokoh ke arah tokoh lainnya. Shot ini disebut over-the-shoulder dan efeknya adalah...','["Tokoh terlihat kecil dan kalah oleh ruangan", "Penonton merasa ikut duduk di tengah dialog", "Penonton melihat persis dari mata tokoh", "Horizon menjadi miring dan menimbulkan kegelisahan"]','Penonton merasa ikut duduk di tengah dialog','Over-the-shoulder menempatkan penonton di tengah percakapan, seolah duduk bersama kedua tokoh.',1),
('Bird''s-eye atau overhead shot, kamera tepat di atas menatap lurus ke bawah, paling cocok untuk menunjukkan...','["Tokoh yang berkuasa dan heroik", "Ekspresi wajah tokoh secara intim", "Gerak tangan tokoh saat berdialog", "Pola, keteraturan, atau takdir dengan rasa menjaga jarak"]','Pola, keteraturan, atau takdir dengan rasa menjaga jarak','Overhead menunjukkan pola dan keteraturan dari atas, dengan rasa jarak observasi.',2),
('Kamera bergerak maju perlahan mendekati wajah tokoh yang baru membaca pesan penting (dolly-in). Makna gerakan itu bagi penonton adalah...','["\"Tokoh ini sedang diawasi dari jauh\"", "\"Perhatikan, momen ini penting\"", "\"Adegan ini sudah selesai, bersiaplah pindah\"", "\"Waktu dalam cerita berjalan mundur\""]','"Perhatikan, momen ini penting"','Dolly-in ke wajah berarti penekanan: perhatikan, ini penting. Gerakan kamera harus punya alasan cerita.',3),
('Kamera handheld yang dipegang tangan memberi rasa dokumenter, gelisah, atau intim. Syarat pemakaiannya menurut pelajaran ini adalah...','["Tidak boleh dipakai bersamaan dengan dialog", "Wajib dipakai di semua adegan agar terasa modern", "Harus ada alasan cerita, bukan karena malas memakai tripod", "Hanya boleh dipakai untuk adegan aksi"]','Harus ada alasan cerita, bukan karena malas memakai tripod','Handheld yang bergetar berarti dunia tokoh tidak stabil; tanpa alasan, gerakan hanya membuat penonton mabuk.',4),
('Perbedaan zoom dan dolly adalah...','["Keduanya sama persis, hanya beda nama", "Zoom menggerakkan kamera maju, dolly hanya mengubah lensa", "Zoom hanya mengubah focal length lensa tanpa menggerakkan kamera, dolly menggerakkan kamera itu sendiri", "Zoom hanya bisa dilakukan dengan HP, dolly hanya dengan kamera sinema"]','Zoom hanya mengubah focal length lensa tanpa menggerakkan kamera, dolly menggerakkan kamera itu sendiri','Zoom terasa artifisial di film cerita karena kamera tidak bergerak; mendekat dengan dolly lebih disarankan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000101', 'Pretest Pertemuan 6 - Dasar Sinematografi', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000101' and title='Pretest Pertemuan 6 - Dasar Sinematografi' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000101' and title='Pretest Pertemuan 6 - Dasar Sinematografi' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Kamera yang diletakkan setinggi mata tokoh dan sejajar dengannya disebut eye level. Kesan yang ditimbulkannya adalah...','["Tokoh tampak kecil dan kalah", "Tokoh tampak besar dan mengancam", "Netral dan setara, standar untuk dialog", "Gelisah dan tidak stabil seperti film thriller"]','Netral dan setara, standar untuk dialog','Eye level terasa netral dan setara; low angle membuat tokoh berkuasa, high angle membuatnya rentan, Dutch angle memberi kegelisahan.',1),
('High angle, yaitu kamera di atas tokoh dan menunduk ke bawah, umumnya membuat tokoh tampak...','["Seperti dilihat dari mata tokoh sendiri", "Setara dengan penonton", "Kecil, rentan, atau kalah", "Besar, heroik, dan berkuasa"]','Kecil, rentan, atau kalah','High angle membuat tokoh tampak kecil dan rentan, walau kadang hanya dipakai menunjukkan denah ruangan.',2),
('Gerakan pan adalah...','["Kamera bergerak maju mendekati tokoh", "Kamera diam yang menengadah atau menunduk", "Kamera diam di tripod yang menoleh ke kiri-kanan", "Lensa memperbesar gambar tanpa kamera bergerak"]','Kamera diam di tripod yang menoleh ke kiri-kanan','Pan menoleh kiri-kanan untuk mengikuti gerakan atau memperkenalkan ruangan; tilt menengadah-menunduk.',3),
('Gerakan tilt paling tepat dipakai untuk...','["Menunjukkan tinggi, misalnya dari sepatu naik ke wajah atau lantai ke langit-langit", "Membuat horizon miring dan gelisah", "Mendekati wajah tokoh secara perlahan", "Mengikuti tokoh yang berjalan menyamping"]','Menunjukkan tinggi, misalnya dari sepatu naik ke wajah atau lantai ke langit-langit','Tilt adalah kamera diam yang menengadah atau menunduk untuk menunjukkan ketinggian.',4),
('Shot point of view (POV) menempatkan kamera...','["Di bawah tokoh mendongak ke atas", "Tepat di posisi mata tokoh, sehingga penonton melihat apa yang tokoh lihat", "Di belakang bahu satu tokoh ke arah tokoh lain", "Tepat di atas kepala tokoh menatap lurus ke bawah"]','Tepat di posisi mata tokoh, sehingga penonton melihat apa yang tokoh lihat','POV membuat penonton melihat persis apa yang dilihat tokoh; over-the-shoulder mengambil dari belakang bahu tokoh lain.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000102', 'Posttest Pertemuan 7 - Dasar Sinematografi', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000102' and title='Posttest Pertemuan 7 - Dasar Sinematografi' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000102' and title='Posttest Pertemuan 7 - Dasar Sinematografi' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Tokohmu memandang ke arah kanan frame. Agar komposisinya terasa lega, ruang kosong yang lebih besar sebaiknya berada di...','["Tidak perlu ruang kosong, tokoh harus memenuhi frame", "Sisi kanan, di depan arah pandangnya", "Bagian atas, di atas kepalanya", "Sisi kiri, di belakang kepalanya"]','Sisi kanan, di depan arah pandangnya','Looking space disisakan di depan arah pandang subjek, bukan di belakangnya.',1),
('Kamu memotret teman di ujung jalan setapak, dan tepi jalan itu mengarah lurus ke arahnya. Garis jalan tersebut berfungsi sebagai leading lines karena...','["Membelah gambar menjadi dua bagian yang sama", "Membuat subjek terlihat lebih kecil dari aslinya", "Mengarahkan mata penonton menemukan subjek dan memberi kedalaman pada gambar", "Menggantikan kebutuhan akan cahaya yang baik"]','Mengarahkan mata penonton menemukan subjek dan memberi kedalaman pada gambar','Leading lines seperti jalan, pagar, atau rel mengarahkan mata ke subjek tanpa disadari dan memberi kedalaman.',2),
('Menaruh subjek tepat di tengah frame, melanggar rule of thirds, justru menjadi pilihan kuat ketika kamu ingin menegaskan...','["Simetri yang disengaja, keterisolasiannya tokoh, atau keteraturan", "Bahwa kamu tidak sempat mengatur komposisi", "Bahwa latar belakang lebih penting dari tokoh", "Bahwa tokoh sedang bergerak sangat cepat"]','Simetri yang disengaja, keterisolasiannya tokoh, atau keteraturan','Pusat frame kuat untuk simetri, isolasi, atau keteraturan; melanggar aturan dengan sengaja dan tahu alasannya adalah gaya.',3),
('Kamu memotret lanskap dengan langit yang dramatis dan ingin langit mendominasi gambar. Horizon sebaiknya diletakkan di...','["Di luar frame sama sekali", "Tengah frame, membelah langit dan tanah sama besar", "Garis horizontal atas, agar tanah mendominasi", "Garis horizontal bawah, agar langit mengisi sebagian besar frame"]','Garis horizontal bawah, agar langit mengisi sebagian besar frame','Horizon di garis bawah memberi ruang besar untuk langit; horizon di tengah membelah gambar dan terasa membosankan.',4),
('Dibandingkan menaruh subjek tepat di tengah, menaruhnya di titik potong rule of thirds menciptakan...','["Fokus yang otomatis lebih tajam", "Warna yang lebih cerah pada subjek", "Ketegangan dan ketertarikan visual yang lebih besar", "Gambar yang selalu terlihat simetris sempurna"]','Ketegangan dan ketertarikan visual yang lebih besar','Posisi di garis atau titik potong menciptakan ketegangan visual yang lebih hidup daripada posisi tengah.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000102', 'Pretest Pertemuan 7 - Dasar Sinematografi', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000102' and title='Pretest Pertemuan 7 - Dasar Sinematografi' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000102' and title='Pretest Pertemuan 7 - Dasar Sinematografi' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Rule of thirds membayangkan frame dibagi menjadi...','["Sembilan bagian sama besar oleh dua garis horizontal dan dua garis vertikal", "Empat bagian sama besar oleh satu garis silang di tengah", "Lingkaran-lingkaran konsentris dari tengah frame", "Dua bagian, atas untuk langit dan bawah untuk tanah"]','Sembilan bagian sama besar oleh dua garis horizontal dan dua garis vertikal','Dua garis horizontal dan dua garis vertikal yang berjarak sama membagi frame menjadi sembilan bagian.',1),
('Empat titik potong garis-garis rule of thirds sering disebut...','["Titik fokus otomatis kamera", "Titik tengah horizon", "Sudut mati yang harus dihindari", "Power point, tempat elemen penting diletakkan"]','Power point, tempat elemen penting diletakkan','Elemen penting diletakkan di sepanjang garis atau di titik potongnya untuk ketegangan visual yang lebih besar.',2),
('Leading room atau looking space adalah...','["Area kosong di atas kepala tokoh untuk judul", "Ruang kosong di belakang subjek yang sedang bergerak", "Ruang kosong yang disisakan di depan arah gerak atau arah pandang subjek", "Jarak aman antara kamera dan subjek"]','Ruang kosong yang disisakan di depan arah gerak atau arah pandang subjek','Subjek yang bergerak atau memandang ke satu arah perlu ruang kosong di depannya agar gambar terasa lega.',3),
('Framing dalam komposisi berarti memakai elemen di sekitar subjek, seperti jendela, pintu, dahan pohon, atau lorong, untuk...','["Membuat gambar menjadi hitam putih", "Menutupi subjek agar tidak terlihat penonton", "Mengganti latar belakang dengan warna polos", "Membingkai subjek, memusatkan perhatian, dan memberi kedalaman"]','Membingkai subjek, memusatkan perhatian, dan memberi kedalaman','Bingkai alami memusatkan perhatian, memberi kedalaman, dan membuat gambar terasa seperti dunia tersendiri.',4),
('Saat memotret orang dengan rule of thirds, kebiasaan yang sudah teruji adalah menyejajarkan...','["Kepala dengan garis horizontal bawah", "Tubuh dengan garis vertikal dan mata dengan garis horizontal atas", "Kaki dengan garis vertikal tengah", "Mulut dengan titik tengah frame"]','Tubuh dengan garis vertikal dan mata dengan garis horizontal atas','Tubuh sejajar garis vertikal dan mata di garis horizontal atas menghasilkan komposisi yang hidup.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000103', 'Posttest Pertemuan 8 - Dasar Sinematografi', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000103' and title='Posttest Pertemuan 8 - Dasar Sinematografi' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000103' and title='Posttest Pertemuan 8 - Dasar Sinematografi' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Untuk adegan bernuansa film noir dengan kontras tinggi dan bayangan dalam, rasio key-fill yang tepat adalah...','["Fill lebih terang daripada key", "Rasio tinggi seperti 8:1, fill sangat redup", "Rasio rendah 2:1, fill separuh key", "Tanpa key light sama sekali, hanya fill"]','Rasio tinggi seperti 8:1, fill sangat redup','Rasio tinggi menghasilkan kontras tinggi dan bayangan dalam khas film noir.',1),
('Kamu memotret teman dengan matahari tepat di belakangnya tanpa cahaya pengisi. Wajahnya akan tampak...','["Lebih tajam dari biasanya", "Berwarna hangat keemasan", "Terang merata seperti wawancara", "Gelap total menjadi siluet"]','Gelap total menjadi siluet','Matahari di belakang subjek tanpa fill membuat wajah gelap; siluet hanya baik jika bentuknya jelas dan disengaja.',2),
('Hari berawan sering disebut memberi cahaya yang cocok untuk wawancara karena awan bekerja sebagai...','["Reflektor yang memantulkan cahaya ke satu titik", "Filter yang mengubah warna kulit menjadi hangat", "Diffuser raksasa yang membuat cahaya rata dan lembut tanpa bayangan keras", "Pengganti tripod untuk kamera"]','Diffuser raksasa yang membuat cahaya rata dan lembut tanpa bayangan keras','Awan menyebarkan cahaya matahari sehingga wajah tidak memiliki bayangan keras.',3),
('Tokoh yang duduk menghadap jendela di siang hari mendapat key light lembut dari satu sisi. Fill alaminya bisa datang dari...','["Dinding putih di seberang jendela yang memantulkan cahaya", "Lampu plafon tepat di atas kepalanya", "Layar HP yang dimatikan", "Bayangan tokoh itu sendiri"]','Dinding putih di seberang jendela yang memantulkan cahaya','Cahaya jendela adalah softbox gratis; dinding di seberangnya menjadi fill alami, dan kertas putih pun bisa jadi fill.',4),
('Kulit tokohmu terlihat belang, separuh kuning separuh biru, saat memakai lampu meja kuning bersama cahaya siang dari jendela. Penyebabnya adalah...','["Suhu warna sumber cahaya yang dicampur tidak sama", "ISO yang terlalu rendah", "Aperture yang terlalu lebar", "Resolusi rekaman yang terlalu kecil"]','Suhu warna sumber cahaya yang dicampur tidak sama','Semua sumber cahaya wajib sama suhu warnanya; mencampur lampu kuning dan cahaya biru siang membuat kulit belang.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000103', 'Pretest Pertemuan 8 - Dasar Sinematografi', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000103' and title='Pretest Pertemuan 8 - Dasar Sinematografi' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000103' and title='Pretest Pertemuan 8 - Dasar Sinematografi' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Three-point lighting terdiri dari tiga lampu pada posisi berbeda, yaitu...','["Lampu merah, lampu hijau, dan lampu biru", "Key light, fill light, dan back light", "Lampu atas, lampu bawah, dan lampu samping", "Lampu utama, lampu cadangan, dan lampu darurat"]','Key light, fill light, dan back light','Key menerangi utama, fill melembutkan bayangan, dan back memberi garis cahaya pemisah dari latar.',1),
('Key light, lampu utama dan paling terang, diletakkan pada posisi...','["Tepat di atas kepala tokoh seperti lampu plafon", "Tepat di belakang tokoh menghadap kamera", "Di lantai menghadap ke atas wajah tokoh", "Di satu sisi kamera, 30 sampai 45 derajat dari sumbu kamera-subjek dan 30 sampai 45 derajat di atasnya"]','Di satu sisi kamera, 30 sampai 45 derajat dari sumbu kamera-subjek dan 30 sampai 45 derajat di atasnya','Key menentukan arah cahaya, mood, dan eksposur keseluruhan dari posisi miring di sisi kamera.',2),
('Back light diletakkan di belakang tokoh dari atas. Tugasnya adalah...','["Membuat garis cahaya di rambut dan bahu sehingga tokoh terpisah dari latar", "Membuat latar belakang menjadi blur", "Melembutkan bayangan di wajah tokoh", "Menjadi sumber cahaya utama adegan"]','Membuat garis cahaya di rambut dan bahu sehingga tokoh terpisah dari latar','Back light menciptakan rim di rambut dan bahu agar tokoh tidak menyatu dengan latar.',3),
('Rasio key dan fill 2:1, yaitu fill berkekuatan separuh key, menghasilkan gambar yang...','["Berwarna kuning di satu sisi dan biru di sisi lain", "Gelap total di separuh wajah tokoh", "Seimbang dan terang, cocok untuk komedi dan wawancara", "Berkontras tinggi dengan bayangan sangat dalam"]','Seimbang dan terang, cocok untuk komedi dan wawancara','Rasio rendah memberi gambar seimbang dan terang; rasio tinggi seperti 8:1 memberi kontras dan bayangan dalam.',4),
('Cahaya golden hour, satu jam setelah matahari terbit dan sebelum terbenam, digemari sinematografer karena sifatnya yang...','["Dingin kebiruan dan sangat redup", "Keras dan tegak lurus dari atas kepala", "Hangat, lembut, dan datang dari samping sehingga wajah memiliki bentuk", "Berubah-ubah warna setiap menit"]','Hangat, lembut, dan datang dari samping sehingga wajah memiliki bentuk','Golden hour memberi cahaya hangat dan lembut dari samping; tengah hari memberi cahaya keras dari atas.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000104', 'Posttest Pertemuan 9 - Dasar Sinematografi', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000104' and title='Posttest Pertemuan 9 - Dasar Sinematografi' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000104' and title='Posttest Pertemuan 9 - Dasar Sinematografi' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Dalam contoh shot list adegan menunggu kabar di halte, shot terakhir adalah ECU. Detail yang ditampilkan ECU itu adalah...','["Mata yang menatap layar HP", "Halte di tengah hujan dari jauh", "Jempol yang bergetar di atas tombol kirim", "Anak yang duduk di bangku halte"]','Jempol yang bergetar di atas tombol kirim','Progresinya dibuka lebar lalu makin dekat mengikuti ketegangan, berakhir pada detail jempol bergetar di ECU.',1),
('Dalam contoh adegan halte, satu Dutch angle ringan dipakai saat tokoh menoleh ke suara bus. Pelajaran dari pemakaian itu adalah...','["Semua shot sebaiknya memakai Dutch angle agar konsisten", "Dutch angle wajib ada di setiap adegan", "Dutch angle hanya boleh dipakai di awal film", "Efek yang dipakai sekali adalah penekanan; dipakai terus-menerus adalah kebiasaan buruk"]','Efek yang dipakai sekali adalah penekanan; dipakai terus-menerus adalah kebiasaan buruk','Dutch angle sesaat menandai dunia tokoh yang goyah; efek sekali adalah penekanan, efek terus-menerus kebiasaan buruk.',2),
('Dua manfaat utama shot list bagi produksi film pendek sekolah adalah...','["Membuat kamera tidak memerlukan baterai", "Menggantikan kebutuhan akan naskah", "Membuat film otomatis memenangkan lomba", "Menghemat waktu di lokasi dan memastikan editor punya bahan yang cukup"]','Menghemat waktu di lokasi dan memastikan editor punya bahan yang cukup','Shot list 8 sampai 12 baris adalah rencana sebelum menekan tombol rekam, menghemat waktu dan menjaga kelengkapan bahan.',3),
('Temanmu difoto low angle terlihat berwibawa, difoto high angle terlihat kecil dan rentan, padahal orang dan cahayanya sama. Kesimpulan latihan itu adalah...','["Cahaya menentukan segalanya, angle tidak berpengaruh", "Angle kamera mengubah kesan psikologis tokoh tanpa mengubah tokohnya", "Temanmu berubah menjadi dua orang berbeda", "Foto high angle selalu lebih bagus daripada low angle"]','Angle kamera mengubah kesan psikologis tokoh tanpa mengubah tokohnya','Sudut kamera adalah tuas psikologis: ia memberi tahu penonton siapa yang berkuasa dan siapa yang rentan.',4),
('Satu objek yang sama difoto dalam lima ukuran shot bisa bercerita tentang tiga hal berbeda, yaitu...','["Pagi, siang, dan malam hari", "Tempat, tindakan, atau perasaan, hanya dengan mengubah jarak kamera", "Harga kamera, merek lensa, dan ukuran sensor", "Dialog, musik, dan efek suara"]','Tempat, tindakan, atau perasaan, hanya dengan mengubah jarak kamera','Jarak kamera bukan soal teknis melainkan soal cerita: lebar bercerita tempat, dekat bercerita perasaan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000104', 'Pretest Pertemuan 9 - Dasar Sinematografi', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000104' and title='Pretest Pertemuan 9 - Dasar Sinematografi' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000104' and title='Pretest Pertemuan 9 - Dasar Sinematografi' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Latihan pertama praktik shot adalah memotret satu objek yang sama dalam lima ukuran. Kelima ukuran itu adalah...','["ELS, LS, MS, CU, dan ECU", "Wide, normal, tele, makro, dan fisheye", "Eye level, low angle, high angle, Dutch, dan POV", "Pan, tilt, dolly, zoom, dan handheld"]','ELS, LS, MS, CU, dan ECU','Lima foto lima bahasa mengajarkan bahwa jarak kamera adalah soal cerita: tempat, tindakan, atau perasaan.',1),
('Latihan kedua praktik adalah tiga foto angle pada subjek yang sama, yaitu...','["Key, fill, dan back", "ELS, MS, dan ECU", "Eye level, low angle, dan high angle", "Pan, tilt, dan dolly"]','Eye level, low angle, dan high angle','Tiga angle pada subjek dan cahaya yang sama memperlihatkan kesan yang berubah hanya karena sudut kamera.',2),
('Sebelum merekam video dolly-in 30 detik ke wajah teman yang membaca pesan penting, hal yang wajib kamu tulis dulu adalah...','["Satu kalimat alasan gerakan kamera itu", "Judul film yang akan kamu buat tahun depan", "Daftar harga alat yang kamu pakai", "Nama semua teman yang menonton rekamanmu"]','Satu kalimat alasan gerakan kamera itu','Gerakan kamera tanpa alasan hanya membuat penonton mabuk; gerakan dengan alasan membuat penonton merasakan sesuatu.',3),
('Shot list diurutkan berdasarkan...','["Ukuran shot dari yang paling besar", "Urutan cerita dari awal sampai akhir film", "Kebutuhan syuting, bukan urutan cerita", "Nama pemeran yang muncul lebih dulu"]','Kebutuhan syuting, bukan urutan cerita','Shot list adalah daftar shot yang akan diambil, diurutkan sesuai kebutuhan syuting di lokasi.',4),
('Sutradara yang syuting tanpa shot list biasanya pulang dengan masalah berupa...','["File rekaman yang terlalu kecil ukurannya", "Pemeran yang hafal semua dialognya", "Terlalu banyak angle berbeda untuk diedit", "40 take yang sama dan kehilangan satu angle penting"]','40 take yang sama dan kehilangan satu angle penting','Shot list menghemat waktu di lokasi dan memastikan editor punya bahan yang cukup.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000105', 'Pretest Pertemuan 10 - Dasar Sinematografi', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000105' and title='Pretest Pertemuan 10 - Dasar Sinematografi' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000105' and title='Pretest Pertemuan 10 - Dasar Sinematografi' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Latihan membaca gambar yang paling murah dan penting menurut pelajaran ini adalah menonton film tanpa suara selama 5 menit sambil mencatat...','["Shot size yang dipakai, angle kamera, dan arah datangnya cahaya", "Nama pemeran, sutradara, dan produser film", "Jumlah adegan, durasi tiap adegan, dan judul lagu", "Merek kamera dan harga lensa yang dipakai"]','Shot size yang dipakai, angle kamera, dan arah datangnya cahaya','Tanpa suara, kamu membaca bagaimana jarak, sudut, dan cahaya menyampaikan cerita.',1),
('Seorang anak di halte hujan difoto dengan ELS: anaknya kecil, jalan kosong dan lampu kota buram mendominasi frame. Cerita yang disampaikan gambar itu adalah tentang...','["Kekuatan dan keberanian anak menghadapi hujan", "Perasaan intens pada mata yang menatap layar HP", "Tempat dan kesepian: manusia kecil di dunia yang besar dan basah", "Detail jempol yang bergetar di atas tombol kirim"]','Tempat dan kesepian: manusia kecil di dunia yang besar dan basah','ELS bercerita tempat dan kesepian; CU pada anak yang sama bercerita perasaan.',2),
('Kesalahan pemula menaruh subjek selalu di tengah frame sebaiknya diperbaiki dengan...','["Rule of thirds dan memberi ruang pandang di arah tokoh memandang", "Memindahkan subjek ke sudut paling bawah frame", "Mengaburkan subjek agar latar lebih menonjol", "Memperbesar subjek dengan zoom sampai memenuhi frame"]','Rule of thirds dan memberi ruang pandang di arah tokoh memandang','Subjek di titik potong rule of thirds dengan ruang pandang membuat gambar lebih hidup daripada selalu di tengah.',3),
('Kebiasaan zoom in-out tanpa alasan sebaiknya diganti dengan...','["Menggerakkan kamera mendekat (dolly) atau memotong ke shot yang lebih dekat", "Menaikkan ISO setinggi mungkin", "Zoom yang lebih cepat agar tidak terlihat", "Memutar kamera ke kiri dan kanan bergantian"]','Menggerakkan kamera mendekat (dolly) atau memotong ke shot yang lebih dekat','Zoom tanpa alasan adalah kesalahan pemula; mendekat dengan dolly atau potong ke shot lebih dekat lebih bermakna.',4),
('Salah satu kriteria menilai seri foto bercerita yang baik adalah urutan fotonya...','["Bercerita dengan jelas tanpa teks, dengan progresi lebar ke dekat yang terasa", "Selalu dimulai dari close-up dan berakhir di wide shot", "Memakai filter warna yang sama di semua foto", "Menampilkan subjek di tengah frame pada semua foto"]','Bercerita dengan jelas tanpa teks, dengan progresi lebar ke dekat yang terasa','Seri yang baik memakai beragam ukuran shot, komposisi konsisten, cahaya sadar, dan urutan yang bercerita tanpa teks.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000501', 'Posttest Pertemuan 1 - Editing Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000501' and title='Posttest Pertemuan 1 - Editing Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000501' and title='Posttest Pertemuan 1 - Editing Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Pasca-produksi adalah tahap yang mencakup pekerjaan apa?','["Pekerjaan saat syuting berlangsung, seperti mengoperasikan kamera dan mengarahkan aktor", "Semua pekerjaan sebelum syuting, dari menulis naskah sampai mencari lokasi", "Pekerjaan promosi film setelah film tayang di bioskop dan platform digital", "Semua pekerjaan setelah syuting selesai, dari memilih dan menyusun gambar, mengolah suara dan warna, sampai mengekspor film siap tonton"]','Semua pekerjaan setelah syuting selesai, dari memilih dan menyusun gambar, mengolah suara dan warna, sampai mengekspor film siap tonton','Pasca-produksi dimulai setelah syuting selesai dan berakhir pada film yang siap ditonton.',1),
('Mengapa editor yang baik disebut berpikir seperti penulis cerita, bukan tukang potong?','["Karena editor wajib menulis ulang naskah dari awal sebelum mulai memotong", "Karena editor bertugas menulis poster dan sinopsis film untuk penonton", "Karena editor menentukan dialog baru yang harus diucapkan aktor di lokasi", "Karena keputusannya, misalnya kapan melihat wajah yang berbicara dan kapan wajah yang mendengarkan, adalah keputusan cerita"]','Karena keputusannya, misalnya kapan melihat wajah yang berbicara dan kapan wajah yang mendengarkan, adalah keputusan cerita','Pilihan potongan menentukan apa yang dirasakan dan dipahami penonton, jadi itu keputusan cerita.',2),
('Bahan latihan apa yang disarankan lesson ini untuk mulai belajar editing?','["Rekaman pemandangan tanpa dialog dari satu sudut saja selama sepuluh menit", "Kumpulan foto lokasi syuting tanpa rekaman video sama sekali", "Film panjang dua jam yang sudah jadi dan tinggal dipotong ulang", "Adegan dialog sederhana sekitar satu menit, direkam dari satu master shot dan dua close-up"]','Adegan dialog sederhana sekitar satu menit, direkam dari satu master shot dan dua close-up','Satu master shot dan dua close-up memberi bahan cukup untuk berlatih memilih dan menyusun shot.',3),
('Adegan dua teman di halte direkam 12 menit dari enam sudut, lalu setelah editing menjadi satu menit yang tegang dan jelas. Hal ini menunjukkan bahwa...','["Enam sudut kamera selalu menghasilkan film yang tegang dengan sendirinya", "Semakin panjang bahan mentah, semakin bagus film hasil akhirnya", "Keputusan memotong dan menyusun dapat mengubah rasa cerita yang sama menjadi sangat berbeda", "Editing hanya berguna untuk memperpendek durasi, bukan mengubah rasa adegan"]','Keputusan memotong dan menyusun dapat mengubah rasa cerita yang sama menjadi sangat berbeda','Cerita yang sama terasa berbeda karena pilihan opening, urutan shot, dan dialog inti yang dipertahankan.',4),
('Tahap fine cut dalam alur pasca-produksi adalah tahap ketika...','["Gambar dikunci dan tidak boleh berubah lagi sebelum suara dan warna dikerjakan", "Semua bahan pertama kali dikumpulkan dan disusun mengikuti naskah", "Ritme film dipoles frame demi frame setelah bagian yang lemah dibuang", "Film diekspor menjadi file akhir yang siap dibagikan ke penonton"]','Ritme film dipoles frame demi frame setelah bagian yang lemah dibuang','Fine cut adalah pemolesan ritme secara detail, sesudah rough cut dan sebelum picture lock.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000502', 'Posttest Pertemuan 2 - Editing Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000502' and title='Posttest Pertemuan 2 - Editing Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000502' and title='Posttest Pertemuan 2 - Editing Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Kamu punya HP dan laptop lama. Strategi kerja yang disarankan lesson ini adalah...','["Langsung memaksakan DaVinci Resolve di laptop lama meski sering macet", "Menunggu sampai punya laptop mahal dulu baru mulai belajar editing", "Mengedit hanya dengan template CapCut tanpa pernah memoles suara dan warna", "Edit di CapCut di HP sampai rough cut selesai, lalu pindahkan ke Kdenlive di laptop untuk memoles warna dan suara lebih teliti"]','Edit di CapCut di HP sampai rough cut selesai, lalu pindahkan ke Kdenlive di laptop untuk memoles warna dan suara lebih teliti','Gunakan perangkat yang ada: CapCut untuk perakitan cepat, Kdenlive untuk pemolesan di laptop biasa.',1),
('Mengapa kamu tidak perlu takut pindah aplikasi editing di kemudian hari?','["Karena aplikasi editing baru selalu lebih mudah daripada aplikasi lama", "Karena logika editingnya sama di semua aplikasi; yang berbeda hanya nama tombol dan tampilannya", "Karena file project dari aplikasi mana pun selalu bisa dibuka di aplikasi lain tanpa masalah", "Karena semua aplikasi editing memiliki tampilan dan tombol yang persis sama"]','Karena logika editingnya sama di semua aplikasi; yang berbeda hanya nama tombol dan tampilannya','Sekali paham logikanya, kamu bisa memakai aplikasi apa saja.',2),
('Siswa yang serius ingin mendalami editing dalam jangka panjang diarahkan ke DaVinci Resolve, tetapi harus siap dengan...','["Biaya langganan bulanan yang wajib dibayar sejak hari pertama", "Laptop yang cukup kuat dan waktu belajar yang lebih lama", "HP dengan kamera terbaik untuk merekam ulang semua bahan", "Koneksi internet cepat karena Resolve hanya berjalan secara online"]','Laptop yang cukup kuat dan waktu belajar yang lebih lama','Resolve adalah tujuan jangka panjang, dengan syarat perangkat kuat dan kesabaran belajar.',3),
('Menurut lesson ini, editor yang hebat ditentukan oleh...','["Banyaknya efek dan template yang ia pasang di setiap adegan", "Keputusan potongannya, bukan harga aplikasinya", "Mahalnya aplikasi editing yang ia pakai setiap hari", "Kecepatan laptop yang ia miliki untuk mengekspor video"]','Keputusan potongannya, bukan harga aplikasinya','Aplikasi hanyalah alat; kualitas film lahir dari keputusan memotong dan menyusun.',4),
('CapCut juga tersedia di laptop. Apa catatan lesson ini tentang hal itu?','["CapCut di laptop otomatis menjadi sekuat DaVinci Resolve Studio", "Kontrol halusnya tetap lebih terbatas daripada DaVinci Resolve, terutama untuk potongan presisi dan grading detail", "CapCut di laptop hanya bisa dipakai untuk membuat poster film", "CapCut di laptop tidak bisa mengekspor video sama sekali"]','Kontrol halusnya tetap lebih terbatas daripada DaVinci Resolve, terutama untuk potongan presisi dan grading detail','Di perangkat mana pun, CapCut unggul di kemudahan, bukan di kontrol halus.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000502', 'Pretest Pertemuan 2 - Editing Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000502' and title='Pretest Pertemuan 2 - Editing Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000502' and title='Pretest Pertemuan 2 - Editing Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Apa urutan langkah kerja yang sama di aplikasi editing mana pun?','["Beri warna, ekspor, lalu import bahan untuk dipotong terakhir", "Rapikan suara, ekspor, lalu susun bahan di timeline tanpa memotong", "Import bahan, susun di timeline, potong, rapikan suara, beri warna, lalu ekspor", "Ekspor dulu, lalu import bahan, baru susun dan potong di timeline"]','Import bahan, susun di timeline, potong, rapikan suara, beri warna, lalu ekspor','Logika kerja semua aplikasi editing sama; yang berbeda hanya nama tombol dan tampilannya.',1),
('Apa keunggulan utama DaVinci Resolve dibanding aplikasi lain di course ini?','["Template dan efek siap pakainya paling banyak untuk video pendek", "Timeline lengkap, alat warna yang sangat kuat, serta halaman khusus audio (Fairlight) dan efek visual (Fusion)", "Tidak perlu belajar sama sekali karena semua potongan dibuat otomatis", "Paling ringan sehingga berjalan lancar di HP dengan spesifikasi paling rendah"]','Timeline lengkap, alat warna yang sangat kuat, serta halaman khusus audio (Fairlight) dan efek visual (Fusion)','Resolve dipakai juga oleh editor profesional, terutama karena alat warnanya yang kuat.',2),
('Kdenlive paling cocok dipilih oleh siswa yang...','["Memakai laptop spesifikasi biasa yang tidak kuat menjalankan DaVinci Resolve", "Tidak punya perangkat apa pun untuk mengedit", "Hanya punya HP dan ingin mengedit secepat mungkin dengan template", "Sudah profesional dan membutuhkan alat warna paling canggih"]','Memakai laptop spesifikasi biasa yang tidak kuat menjalankan DaVinci Resolve','Kdenlive gratis dan ringan, dengan fitur dasar sampai menengah untuk laptop biasa.',3),
('Ciri khas CapCut yang membuatnya cocok untuk tugas pertama adalah...','["Halaman Color dengan scopes paling lengkap untuk grading detail", "Antarmuka sederhana, banyak template dan efek siap pakai, serta ekspor yang cepat di HP", "Kontrol potongan frame demi frame paling presisi di antara semua aplikasi", "Hanya berjalan di laptop berspesifikasi tinggi"]','Antarmuka sederhana, banyak template dan efek siap pakai, serta ekspor yang cepat di HP','CapCut ramah pemula dan cepat, meski kontrol halusnya terbatas.',4),
('Pernyataan yang benar tentang versi berbayar DaVinci Resolve adalah...','["Namanya DaVinci Resolve Studio dan tidak dibutuhkan untuk course ini karena versi gratisnya sudah sangat lengkap", "Wajib dibeli agar timeline bisa dipakai untuk memotong klip", "Versi gratisnya hanya bisa mengekspor video tanpa suara", "Versi berbayarnya khusus untuk HP dan menggantikan CapCut"]','Namanya DaVinci Resolve Studio dan tidak dibutuhkan untuk course ini karena versi gratisnya sudah sangat lengkap','Versi gratis Resolve sudah cukup lengkap untuk seluruh course ini.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000503', 'Posttest Pertemuan 3 - Editing Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000503' and title='Posttest Pertemuan 3 - Editing Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000503' and title='Posttest Pertemuan 3 - Editing Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Kamu baru selesai syuting adegan dialog di halte malam ini. Urutan tindakan yang benar adalah...','["Salin semua file ke folder project dan satu salinan ke Drive, ubah nama file secara konsisten, tonton dan tandai take terbaik, lalu susun ke bin adegan", "Mengekspor semua bahan mentah menjadi satu video panjang untuk dibagikan", "Memotong adegan langsung dari kartu memori agar lebih cepat selesai", "Langsung tidur dan membiarkan file tetap di kartu memori sampai minggu depan"]','Salin semua file ke folder project dan satu salinan ke Drive, ubah nama file secara konsisten, tonton dan tandai take terbaik, lalu susun ke bin adegan','Malam itu juga bahan diamankan dan diorganisasi, sehingga besok bisa langsung assembly.',1),
('Mengapa nama seperti Video001.mp4 atau Audio 001 bermasalah?','["Nama itu membuat aplikasi editing menolak mengimpor file tersebut", "Nama itu membuat suara dan gambar menjadi tidak sinkron", "Nama itu mengubah resolusi video menjadi lebih rendah", "Nama itu akan hilang di antara ratusan file dan membuatmu membuang waktu mencari isinya"]','Nama itu akan hilang di antara ratusan file dan membuatmu membuang waktu mencari isinya','Nama generik tidak memberi informasi adegan, shot, dan take.',2),
('File bernama Adegan2_Ambience_Halte.mp4 memberi tahu editor bahwa isinya adalah...','["Suara suasana (ambience) untuk adegan 2 yang direkam di halte", "Close-up wajah tokoh utama pada adegan 2 di halte", "Poster film untuk adegan 2 berlatar halte", "Hasil ekspor final adegan 2 yang siap ditonton"]','Suara suasana (ambience) untuk adegan 2 yang direkam di halte','Pola nama memuat adegan, jenis bahan, dan lokasi secara langsung.',3),
('Take yang gagal fokus atau goyang parah sebaiknya...','["Diberi warna paling mencolok supaya terlihat disengaja", "Dijadikan shot pembuka agar penonton langsung tertarik", "Dibuang atau disingkirkan sejak tahap penandaan bahan, agar tidak mengganggu saat menyusun", "Disimpan sebagai satu-satunya cadangan tanpa take lain"]','Dibuang atau disingkirkan sejak tahap penandaan bahan, agar tidak mengganggu saat menyusun','Menyingkirkan take gagal sejak awal membuat proses assembly lebih bersih.',4),
('Mengapa salinan cadangan harus berada di tempat yang terpisah dari folder project?','["Agar ukuran folder project utama terlihat lebih kecil", "Agar file cadangan otomatis berubah menjadi hasil ekspor", "Agar bahan tetap selamat bila folder utama rusak, terhapus, atau perangkatnya bermasalah", "Agar aplikasi editing bisa membuka dua project sekaligus"]','Agar bahan tetap selamat bila folder utama rusak, terhapus, atau perangkatnya bermasalah','Cadangan yang terpisah adalah pengaman bila sumber utama hilang.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000503', 'Pretest Pertemuan 3 - Editing Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000503' and title='Pretest Pertemuan 3 - Editing Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000503' and title='Pretest Pertemuan 3 - Editing Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Langkah pertama dalam setiap project editing menurut lesson ini adalah...','["Import dan backup: menyalin semua file video dan audio ke satu folder project", "Mengekspor hasil sementara untuk dibagikan ke teman", "Langsung memotong klip terbaik sebelum menyalin file apa pun", "Memberi warna pada semua shot sebelum bahan diorganisasi"]','Import dan backup: menyalin semua file video dan audio ke satu folder project','Import dan backup adalah fondasi agar file tidak hilang di tengah pengerjaan.',1),
('Apa gunanya pola nama file yang konsisten seperti Adegan1_CU_Rani_Take1.mp4?','["Membuat aplikasi editing otomatis memotong klip tersebut", "Membuat ukuran file menjadi lebih kecil saat diekspor", "Dari namanya saja sudah diketahui isi file itu adegan apa, shot apa, dan take ke berapa", "Mengubah kualitas gambar menjadi lebih tajam"]','Dari namanya saja sudah diketahui isi file itu adegan apa, shot apa, dan take ke berapa','Nama yang jelas menghemat waktu mencari file di antara ratusan bahan.',2),
('Folder atau bin per adegan di dalam aplikasi editing berfungsi untuk...','["Mengubah format file video menjadi format audio", "Menyimpan hasil ekspor akhir agar tidak tertukar dengan poster", "Menghapus otomatis take yang gagal fokus atau goyang parah", "Memisahkan bahan tiap adegan secara rapi agar mudah ditemukan saat menyusun"]','Memisahkan bahan tiap adegan secara rapi agar mudah ditemukan saat menyusun','Bin per adegan adalah kebiasaan organisasi yang membedakan editor rapi.',3),
('Sebelum memotong apa pun, apa yang harus dilakukan terhadap semua bahan?','["Menyamakan warna semua shot sebelum tahu isinya", "Menontonnya dari awal sampai akhir, menandai take terbaik, dan membuang take yang gagal fokus atau goyang parah", "Menghapus separuh bahan secara acak agar project lebih ringan", "Memberi efek transisi pada semua klip agar terlihat menarik"]','Menontonnya dari awal sampai akhir, menandai take terbaik, dan membuang take yang gagal fokus atau goyang parah','Editor harus mengenal bahannya dulu sebelum mengambil keputusan potongan.',4),
('Salinan cadangan bahan sebaiknya disimpan di...','["Tidak perlu disimpan, cukup mengandalkan file asli di HP", "Folder yang sama persis dengan folder project utama", "Tempat lain yang terpisah, misalnya folder Drive atau harddisk eksternal", "Kartu memori kamera yang sama dengan sumber rekaman"]','Tempat lain yang terpisah, misalnya folder Drive atau harddisk eksternal','Cadangan di tempat terpisah melindungi bahan bila satu perangkat bermasalah.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000504', 'Posttest Pertemuan 4 - Editing Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000504' and title='Posttest Pertemuan 4 - Editing Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000504' and title='Posttest Pertemuan 4 - Editing Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Kamu ingin menyisipkan shot lain di tengah sebuah klip. Cara yang benar adalah...','["Ekspor klip lama, lalu gabungkan dengan shot baru di aplikasi lain", "Hapus klip lama dan ganti seluruhnya dengan shot baru", "Tarik shot baru menimpa klip lama sampai klip lama hilang seluruhnya", "Potong dulu klip itu di titik sisipan, lalu selipkan shot baru di antara kedua potongannya"]','Potong dulu klip itu di titik sisipan, lalu selipkan shot baru di antara kedua potongannya','Memotong di titik sisipan membuka ruang untuk shot baru tanpa merusak sisanya.',1),
('Mengapa ritme tidak boleh dipoles sebelum assembly utuh?','["Karena aplikasi editing melarang trim sebelum semua klip diekspor", "Karena memoles adegan yang strukturnya salah adalah pekerjaan sia-sia; urutan cerita harus lengkap dulu", "Karena penonton tidak peduli pada ritme film sama sekali", "Karena ritme hanya bisa diatur setelah warna selesai dikerjakan"]','Karena memoles adegan yang strukturnya salah adalah pekerjaan sia-sia; urutan cerita harus lengkap dulu','Patokan pertama assembly adalah naskah: susun take terbaik mengikuti urutan adegan.',2),
('Pada tahap rough cut, bagian apa saja yang dibuang dari assembly?','["Seluruh dialog penting yang menggerakkan cerita", "Shot pembuka dan penutup adegan tanpa kecuali", "Semua close-up wajah tokoh utama", "Basa-basi pembuka, pengulangan dialog, dan bagian yang bertele-tele"]','Basa-basi pembuka, pengulangan dialog, dan bagian yang bertele-tele','Rough cut merapikan cerita dengan membuang bagian yang lemah dan berulang.',3),
('Memotong tepat di tengah gerakan, misalnya saat Rani menoleh, membuat sambungan...','["Membuat suara dialog hilang sesaat", "Nyaris tidak terlihat karena mata penonton mengikuti gerakan", "Berubah menjadi transisi dissolve secara otomatis", "Terasa sangat menonjol dan mengganggu penonton"]','Nyaris tidak terlihat karena mata penonton mengikuti gerakan','Potongan yang disembunyikan di dalam gerakan adalah dasar continuity editing.',4),
('Pengaturan frame rate timeline yang benar untuk bahan yang direkam 24 fps adalah...','["Diubah menjadi 60 fps agar file hasil ekspor lebih besar", "Tetap 24 fps, sama dengan pengaturan saat syuting", "Diubah menjadi 30 fps agar gerakan terlihat lebih halus", "Dibiarkan berbeda-beda untuk tiap klip dalam timeline"]','Tetap 24 fps, sama dengan pengaturan saat syuting','Frame rate yang konsisten menjaga gerakan tidak tersendat.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000504', 'Pretest Pertemuan 4 - Editing Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000504' and title='Pretest Pertemuan 4 - Editing Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000504' and title='Pretest Pertemuan 4 - Editing Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Timeline dalam aplikasi editing dapat digambarkan sebagai...','["Daftar nama file bahan yang belum diimpor ke project", "Ruang penyimpanan hasil ekspor yang sudah selesai", "Jadwal syuting harian yang dibuat sebelum produksi dimulai", "Meja kerja editor tempat semua shot disusun dari kiri ke kanan mengikuti urutan waktu cerita"]','Meja kerja editor tempat semua shot disusun dari kiri ke kanan mengikuti urutan waktu cerita','Timeline adalah tempat cerita dirakit mengikuti waktu.',1),
('Track yang bertumpuk di timeline biasanya dipakai untuk...','["Menyimpan salinan cadangan file project secara otomatis", "Memisahkan film menjadi beberapa file ekspor yang berbeda", "Menampilkan nama kru yang terlibat dalam produksi", "Track video utama untuk adegan, track di atasnya untuk judul atau cutaway, dan track audio terpisah untuk dialog, musik, dan efek suara"]','Track video utama untuk adegan, track di atasnya untuk judul atau cutaway, dan track audio terpisah untuk dialog, musik, dan efek suara','Track terpisah membuat gambar, judul, dan tiap lapisan suara bisa diatur sendiri.',2),
('Teknik trim dalam editing berarti...','["Mengubah warna klip agar seragam dengan shot lain", "Membagi satu klip menjadi dua bagian di titik playhead", "Memanjangkan atau memendekkan ujung sebuah klip dengan menyeret tepinya", "Memberi transisi dissolve di antara dua shot"]','Memanjangkan atau memendekkan ujung sebuah klip dengan menyeret tepinya','Trim merapikan ujung klip; membagi klip adalah cut atau split.',3),
('Alat untuk memotong klip bernama Split di CapCut, sedangkan di DaVinci Resolve bernama...','["Blade Edit", "Color Wheels", "Fairlight", "Media Pool"]','Blade Edit','Nama alat berbeda antar aplikasi, tetapi fungsi memotongnya sama.',4),
('Mencampur klip 24 fps dan 30 fps dalam satu timeline dapat menyebabkan...','["Suara dialog menjadi jauh lebih jernih", "Gerakan pada hasil akhir terasa tersendat", "Warna gambar otomatis menjadi seragam", "Durasi film berkurang tepat separuhnya"]','Gerakan pada hasil akhir terasa tersendat','Frame rate timeline harus sama dengan pengaturan saat syuting.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000505', 'Posttest Pertemuan 5 - Editing Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000505' and title='Posttest Pertemuan 5 - Editing Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000505' and title='Posttest Pertemuan 5 - Editing Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Tangan meraih gelas di shot lebar, lalu dipotong ke close-up saat tangan itu menggenggam gelas. Teknik ini disebut...','["Cross-cutting, karena dua tempat berbeda dipotong bergantian", "Match on action, karena gerakan yang dimulai di satu shot diselesaikan di shot berikutnya", "Fade out, karena gambar perlahan menjadi hitam", "Jump cut, karena waktu terasa melompat di shot yang sama"]','Match on action, karena gerakan yang dimulai di satu shot diselesaikan di shot berikutnya','Gerakan yang berlanjut menyembunyikan potongan di dalamnya.',1),
('Dialog dalam satu take melompat beberapa detik dan sambungannya terasa kasar. Solusi continuity yang tepat adalah...','["Percepat seluruh adegan dua kali lipat", "Tambahkan transisi wipe berwarna mencolok di sambungan itu", "Hapus seluruh dialog dan ganti dengan musik", "Sisipkan cutaway terkait, misalnya jam dinding, untuk menutupi lompatan waktu itu"]','Sisipkan cutaway terkait, misalnya jam dinding, untuk menutupi lompatan waktu itu','Cutaway menutupi lompatan waktu atau take yang rusak.',2),
('Dua orang sama-sama bergegas menuju tempat yang sama dan adegannya dipotong silih berganti sampai mereka bertemu. Teknik ini adalah...','["Cutaway untuk menutupi take yang rusak", "Cross-cutting atau parallel editing untuk membangun ketegangan", "Dissolve untuk menandakan kenangan masa lalu", "Match on action untuk menyembunyikan potongan dalam gerakan"]','Cross-cutting atau parallel editing untuk membangun ketegangan','Dua adegan di tempat berbeda yang bergantian adalah ciri cross-cutting.',3),
('Jika potongan dilakukan saat tokoh diam total, akibatnya...','["Sambungan otomatis menjadi tidak terlihat sama sekali", "Durasi adegan bertambah tanpa disadari penonton", "Sambungan terasa menonjol karena tidak ada gerakan yang menyembunyikannya", "Suara ruangan berubah menjadi musik latar"]','Sambungan terasa menonjol karena tidak ada gerakan yang menyembunyikannya','Latihan membuka pintu menunjukkan potongan saat tangan diam jauh lebih terasa.',4),
('Editing disebut invisible editing apabila...','["Editor menyembunyikan namanya dari credit film", "Gambar dibuat sangat gelap sehingga potongan tidak terlihat", "Penonton merasakan cerita, bukan potongan-potongannya", "Tidak ada satu pun potongan dalam seluruh film"]','Penonton merasakan cerita, bukan potongan-potongannya','Editing yang baik tidak menarik perhatian pada dirinya sendiri.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000505', 'Pretest Pertemuan 5 - Editing Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000505' and title='Pretest Pertemuan 5 - Editing Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000505' and title='Pretest Pertemuan 5 - Editing Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Tujuan utama continuity editing adalah...','["Membuat setiap potongan terlihat jelas agar penonton mengagumi teknik editor", "Membuat penonton merasa waktu dan ruang berjalan terus tanpa putus, tanpa sadar sedang menonton potongan gambar", "Mengganti semua dialog dengan musik latar yang keras", "Mempercepat semua adegan sampai durasinya separuh dari naskah"]','Membuat penonton merasa waktu dan ruang berjalan terus tanpa putus, tanpa sadar sedang menonton potongan gambar','Continuity editing menjaga ilusi waktu dan ruang yang utuh.',1),
('Establishing shot dalam continuity editing berfungsi untuk...','["Menggantikan dialog yang rusak saat perekaman", "Membangun ruang tempat aksi akan berkembang, agar penonton paham posisi dan lingkungan adegan", "Menampilkan nama pemain di akhir film", "Menutup adegan dengan gambar hitam perlahan"]','Membangun ruang tempat aksi akan berkembang, agar penonton paham posisi dan lingkungan adegan','Ruang dibangun dulu, lalu aksi manusia diikuti sehingga waktu terasa nyata.',2),
('Aturan praktis match on action adalah...','["Potonglah selalu saat tokoh diam agar sambungan terlihat rapi", "Potonglah setiap dua detik tanpa peduli gerakan tokoh", "Potonglah saat tokoh sedang bergerak, bukan saat diam total", "Potonglah hanya di akhir kalimat dialog tokoh"]','Potonglah saat tokoh sedang bergerak, bukan saat diam total','Mata penonton mengikuti gerakan, sehingga potongan di tengah gerakan hampir tidak terlihat.',3),
('Contoh cutaway yang tepat dalam adegan dialog adalah...','["Shot singkat jam dinding atau gelas di meja yang masih bagian dari dunia adegan", "Shot kota lain yang tidak berhubungan dengan cerita", "Tulisan nama editor yang muncul di tengah adegan", "Layar hitam kosong selama lima detik"]','Shot singkat jam dinding atau gelas di meja yang masih bagian dari dunia adegan','Cutaway terkait dengan adegan sehingga penonton menerimanya secara wajar.',4),
('Dalam cross-cutting, semakin cepat pergantian dua adegan, maka...','["Semakin tenang dan santai perasaan penonton", "Semakin jelas warna gambar pada kedua adegan", "Semakin pelan suara dialog pada kedua adegan", "Semakin besar rasa mendesak dan ketegangan yang dirasakan penonton"]','Semakin besar rasa mendesak dan ketegangan yang dirasakan penonton','Percepatan pergantian adegan sejajar membangun ketegangan menuju pertemuan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000501', 'Posttest Pertemuan 6 - Editing Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000501' and title='Posttest Pertemuan 6 - Editing Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000501' and title='Posttest Pertemuan 6 - Editing Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Dissolve dipakai di tengah percakapan yang berlangsung terus tanpa lompatan waktu. Risiko utamanya adalah...','["Suara dialog otomatis menjadi lebih keras", "Penonton bingung apakah waktunya melompat, karena dissolve menandakan berlalunya waktu, kenangan, atau mimpi", "Warna kedua shot menjadi seragam dengan sendirinya", "Durasi percakapan berkurang separuhnya"]','Penonton bingung apakah waktunya melompat, karena dissolve menandakan berlalunya waktu, kenangan, atau mimpi','Transisi harus sesuai dengan makna waktu yang ingin disampaikan.',1),
('Transisi wipe sebaiknya hanya dipakai apabila...','["Editor ingin sambungan yang paling tidak terlihat", "Adegan dialog berlangsung sangat serius dan intim", "Film membutuhkan tanda berlalunya waktu bertahun-tahun", "Gaya kuno atau bergaya yang ditimbulkannya memang sedang dicari"]','Gaya kuno atau bergaya yang ditimbulkannya memang sedang dicari','Wipe mendorong gambar lama keluar frame dan terasa bergaya.',2),
('Perbedaan match cut dan jump cut adalah...','["Match cut hanya untuk suara; jump cut hanya untuk musik", "Match cut menyambung dua shot karena bentuk, gerakan, atau suara yang mirip; jump cut memotong di dalam shot yang sama sehingga waktu terasa melompat", "Match cut selalu memakai dissolve; jump cut selalu memakai fade", "Keduanya sama persis dan hanya berbeda nama di aplikasi"]','Match cut menyambung dua shot karena bentuk, gerakan, atau suara yang mirip; jump cut memotong di dalam shot yang sama sehingga waktu terasa melompat','Match cut mengandalkan kemiripan, jump cut mengandalkan lompatan waktu dalam shot sama.',3),
('Pola ritme yang sering dipakai menjelang dan pada klimaks adalah...','["Musik dihentikan dan gambar dibiarkan diam selama klimaks", "Semua shot di klimaks dipotong secepat mungkin tanpa jeda", "Ritme dipercepat menjelang klimaks, lalu tiba-tiba melambat tepat di klimaks agar penonton merasakan bobot momen itu", "Ritme dibuat sama persis dari awal sampai akhir film"]','Ritme dipercepat menjelang klimaks, lalu tiba-tiba melambat tepat di klimaks agar penonton merasakan bobot momen itu','Kontras cepat dan lambat membuat klimaks terasa besar.',4),
('Saat menonton ulang adeganmu, kamu merasa ingin melihat HP di satu bagian. Menurut lesson ini, itu tanda bahwa...','["Musik latar harus dibuat jauh lebih keras di bagian itu", "Bagian itu adalah bagian terbaik film dan harus diperpanjang", "Ritme di bagian itu bermasalah dan shot-nya perlu dipersingkat atau diubah", "Transisi dissolve harus ditambahkan di semua sambungan"]','Ritme di bagian itu bermasalah dan shot-nya perlu dipersingkat atau diubah','Kebosanan penonton adalah petunjuk pacing yang perlu diperbaiki.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000501', 'Pretest Pertemuan 6 - Editing Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000501' and title='Pretest Pertemuan 6 - Editing Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000501' and title='Pretest Pertemuan 6 - Editing Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Setiap jenis transisi pada dasarnya mengatakan sesuatu tentang...','["Jumlah pemain yang muncul dalam adegan", "Harga aplikasi editing yang dipakai editor", "Waktu dan tempat: bagaimana satu shot berganti ke shot berikutnya", "Kualitas kamera yang digunakan saat syuting"]','Waktu dan tempat: bagaimana satu shot berganti ke shot berikutnya','Transisi adalah bahasa waktu dan tempat dalam film.',1),
('Cut sebagai transisi default dibaca penonton sebagai...','["Mimpi tokoh yang tidak nyata", "Akhir dari seluruh film yang sedang ditonton", "Saat berikutnya, dan sebaiknya dipakai untuk sekitar 90 persen sambungan", "Kenangan masa lalu yang jauh dari waktu cerita"]','Saat berikutnya, dan sebaiknya dipakai untuk sekitar 90 persen sambungan','Karena cut begitu umum, ia menjadi transisi yang paling tidak terlihat.',2),
('Fade in dan fade out sebaiknya dipakai secara hemat karena fade menandai...','["Setiap kali tokoh berpindah posisi duduk", "Setiap pergantian kalimat dalam dialog", "Awal atau akhir segmen besar cerita", "Bagian tengah percakapan yang berlangsung terus"]','Awal atau akhir segmen besar cerita','Film panjang rata-rata hanya punya beberapa fade.',3),
('L-cut adalah transisi suara ketika...','["Audio adegan lama masih terdengar setelah gambar berganti ke adegan berikutnya", "Musik latar berhenti mendadak di tengah kalimat", "Seluruh audio dimatikan saat gambar berganti", "Audio adegan berikutnya terdengar sebelum gambarnya muncul"]','Audio adegan lama masih terdengar setelah gambar berganti ke adegan berikutnya','Pada L-cut telinga tertinggal sesaat di adegan lama, menghaluskan sambungan.',4),
('Pacing atau ritme film pada dasarnya adalah...','["Kecepatan ekspor file video di aplikasi editing", "Kecepatan potongan yang menentukan perasaan waktu penonton", "Kecepatan kamera bergerak mengikuti aktor", "Jumlah transisi mewah yang dipakai dalam satu adegan"]','Kecepatan potongan yang menentukan perasaan waktu penonton','Panjang shot mengatur apakah penonton merenung, tegang, atau bersemangat.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000502', 'Posttest Pertemuan 7 - Editing Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000502' and title='Posttest Pertemuan 7 - Editing Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000502' and title='Posttest Pertemuan 7 - Editing Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Di antara potongan dialog terdengar jeda sunyi yang aneh seperti bunyi klik. Perbaikannya adalah...','["Menghapus semua jeda napas tokoh dalam adegan", "Menyelipkan room tone di bawah potongan itu agar tidak ada keheningan digital", "Menaikkan volume musik sampai menutupi seluruh dialog", "Menambahkan transisi wipe pada gambar di titik itu"]','Menyelipkan room tone di bawah potongan itu agar tidak ada keheningan digital','Room tone menambal jeda sunyi antar potongan dialog.',1),
('Standar aman suara film sekolah menurut lesson ini adalah...','["Dialog hanya jelas bila didengar dengan headphone studio mahal", "Musik selalu lebih keras daripada dialog agar terasa sinematik", "Dialog terdengar jelas di HP tanpa earphone dan musik tidak menenggelamkan dialog", "Suara lingkungan dihilangkan seluruhnya dari adegan"]','Dialog terdengar jelas di HP tanpa earphone dan musik tidak menenggelamkan dialog','Uji akhirnya adalah perangkat penonton yang sebenarnya, yaitu HP.',2),
('Mengapa musik yang masuk tepat setelah kalimat penting terasa lebih kuat?','["Karena musik yang masuk di momen yang tepat lebih berkesan daripada musik yang berbunyi terus dari awal sampai akhir", "Karena volume musik otomatis naik dua kali lipat di momen itu", "Karena musik selalu harus dimulai di tengah adegan", "Karena penonton berhenti mendengarkan dialog setelah kalimat penting"]','Karena musik yang masuk di momen yang tepat lebih berkesan daripada musik yang berbunyi terus dari awal sampai akhir','Ketepatan momen membuat musik mendukung emosi yang sudah ada.',3),
('Saat membersihkan dialog, bunyi mengganggu apa yang harus diperiksa dengan headphone?','["Jumlah frame rate pada tiap klip", "Warna kulit tokoh yang berubah antar shot", "Ejaan judul dan credit di akhir film", "Dengung AC, motor yang lewat, dan perbedaan level antar shot"]','Dengung AC, motor yang lewat, dan perbedaan level antar shot','Headphone membantu mendengar gangguan yang tidak terdengar di speaker kecil.',4),
('Dua versi audio adegan yang sama dibandingkan: dialog saja, dan dialog ditambah room tone serta musik pelan setelah kalimat penting. Versi kedua diharapkan...','["Mengubah cerita adegan menjadi genre yang berbeda", "Menghilangkan seluruh suara lingkungan ruangan", "Terasa lebih hidup tanpa membuat dialog sulit didengar di speaker HP", "Membuat dialog tenggelam oleh musik yang keras"]','Terasa lebih hidup tanpa membuat dialog sulit didengar di speaker HP','Lapisan suara yang tepat menghidupkan adegan sambil menjaga dialog jelas.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000502', 'Pretest Pertemuan 7 - Editing Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000502' and title='Pretest Pertemuan 7 - Editing Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000502' and title='Pretest Pertemuan 7 - Editing Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Sound design disebut separuh film yang tidak terlihat karena terdiri dari...','["Dialog yang bersih, suara lingkungan, efek suara, dan musik yang mengatur emosi", "Poster, judul, dan credit yang tampil di layar", "Naskah, jadwal, dan anggaran produksi film", "Warna, cahaya, dan komposisi gambar yang indah"]','Dialog yang bersih, suara lingkungan, efek suara, dan musik yang mengatur emosi','Lapisan suara membangun dunia film yang tidak terlihat mata.',1),
('Langkah awal membersihkan dialog di timeline adalah...','["Langsung menambahkan musik keras agar dialog terdengar dramatis", "Mengekspor adegan untuk diperiksa di HP teman", "Memberi color grading pada semua shot dialog", "Mendengarkan setiap klip dengan headphone, memotong bagian yang rusak, dan menyamakan level volume antar shot"]','Mendengarkan setiap klip dengan headphone, memotong bagian yang rusak, dan menyamakan level volume antar shot','Dialog bersih adalah fondasi sebelum lapisan suara lain ditambahkan.',2),
('Ambience dalam adegan berfungsi untuk...','["Menyamakan warna antar shot dalam satu adegan", "Menggantikan seluruh dialog tokoh utama", "Memberi tahu penonton di mana adegan terjadi tanpa perlu penjelasan", "Menandai akhir segmen besar cerita"]','Memberi tahu penonton di mana adegan terjadi tanpa perlu penjelasan','Suara lingkungan membuat ruangan dan tempat terasa nyata.',3),
('Musik dalam urutan audio editing sebaiknya...','["Dibunyikan terus dari awal sampai akhir tanpa jeda", "Dipasang paling awal dengan volume paling keras", "Menggantikan dialog yang kurang jelas", "Masuk terakhir dan diletakkan di bawah dialog agar tidak menenggelamkannya"]','Masuk terakhir dan diletakkan di bawah dialog agar tidak menenggelamkannya','Dialog adalah jangkar; musik mendukung dari bawahnya.',4),
('Patokan level akhir yang aman untuk platform seperti YouTube menurut lesson ini adalah sekitar...','["0 LUFS agar suara terdengar paling keras", "Minus 14 LUFS, dengan dialog tetap jelas di HP dan laptop", "Minus 40 LUFS agar suara sangat pelan dan halus", "Plus 14 LUFS agar melewati batas maksimal platform"]','Minus 14 LUFS, dengan dialog tetap jelas di HP dan laptop','Angka pastinya tidak wajib dihafal; kejelasan dialog di perangkat nyata yang utama.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000503', 'Posttest Pertemuan 8 - Editing Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000503' and title='Posttest Pertemuan 8 - Editing Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000503' and title='Posttest Pertemuan 8 - Editing Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Tiga shot adegan yang sama terlihat kekuningan, kebiruan, dan normal. Urutan kerja yang benar adalah...','["Ekspor dulu, lalu perbaiki warna pada file hasil ekspor", "Lakukan color correction dulu sampai ketiganya terlihat berasal dari ruangan yang sama, lalu beri grading yang sama pada ketiganya", "Beri grading berbeda pada tiap shot agar warnanya semakin bervariasi", "Hapus dua shot yang warnanya menyimpang dan sisakan satu shot"]','Lakukan color correction dulu sampai ketiganya terlihat berasal dari ruangan yang sama, lalu beri grading yang sama pada ketiganya','Keseragaman dulu, karakter warna kemudian.',1),
('Gambar terlihat benar di matamu, tetapi vectorscope menunjukkan warna kulit melenceng. Sikap yang disarankan lesson ini adalah...','["Ganti seluruh adegan dengan shot dari adegan lain", "Naikkan saturasi sampai warna kulit terlihat mencolok", "Percaya pada mata sendiri dan abaikan alat ukur", "Percaya pada vectorscope karena alat ukur lebih objektif daripada mata yang lelah"]','Percaya pada vectorscope karena alat ukur lebih objektif daripada mata yang lelah','Di DaVinci Resolve scopes ada di halaman Color untuk menjaga correction objektif.',2),
('Mengapa hasil grading harus diperiksa di perangkat yang berbeda?','["Karena file video hanya bisa diputar di satu perangkat saja", "Karena grading berubah setiap kali file dibuka", "Karena warna bisa terlihat berbeda di HP dan di laptop", "Karena penonton selalu menonton dengan dua perangkat sekaligus"]','Karena warna bisa terlihat berbeda di HP dan di laptop','Pemeriksaan lintas perangkat memastikan warna aman untuk penonton nyata.',3),
('Grading disebut keputusan cerita karena...','["Warna seharusnya memperkuat emosi yang sudah ada di adegan, bukan sekadar membuat gambar terlihat keren", "Grading menentukan dialog apa yang diucapkan tokoh", "Grading mengubah urutan adegan dalam cerita", "Grading menentukan siapa pemeran utama film"]','Warna seharusnya memperkuat emosi yang sudah ada di adegan, bukan sekadar membuat gambar terlihat keren','Sama seperti editing, warna melayani emosi cerita.',4),
('Cara memeriksa konsistensi warna satu adegan yang disarankan adalah...','["Membandingkan shot pertama dan terakhir dalam adegan secara berdampingan dengan mata yang segar", "Menonton adegan dengan volume suara paling keras", "Melihat satu shot saja berulang-ulang selama satu jam", "Memeriksa warna hanya dari thumbnail file video"]','Membandingkan shot pertama dan terakhir dalam adegan secara berdampingan dengan mata yang segar','Perbandingan berdampingan menunjukkan shot yang meloncat warnanya.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000503', 'Pretest Pertemuan 8 - Editing Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000503' and title='Pretest Pertemuan 8 - Editing Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000503' and title='Pretest Pertemuan 8 - Editing Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Perbedaan pokok color correction dan color grading adalah...','["Correction dikerjakan sebelum syuting; grading dikerjakan saat syuting", "Correction menyeragamkan dan memperbaiki warna antar shot; grading memberi karakter dan suasana setelah warna seragam", "Correction memberi suasana hangat atau dingin; grading memperbaiki white balance", "Keduanya sama persis, hanya berbeda nama di aplikasi yang berbeda"]','Correction menyeragamkan dan memperbaiki warna antar shot; grading memberi karakter dan suasana setelah warna seragam','Correction adalah perbaikan menuju konsistensi, grading adalah penataan karakter.',1),
('Menyeimbangkan white balance agar warna kulit terlihat natural termasuk pekerjaan...','["Export, karena dilakukan saat file akhir dibuat", "Color grading, karena tujuannya memberi suasana dramatis", "Audio editing, karena berkaitan dengan level suara", "Color correction, karena tujuannya konsistensi antar shot"]','Color correction, karena tujuannya konsistensi antar shot','White balance dan exposure yang seragam adalah bagian correction.',2),
('Grading berwarna hangat cocok untuk suasana..., sedangkan warna dingin kebiruan cocok untuk...','["Kenangan yang nyaman; suasana tegang atau sedih", "Dialog di luar ruangan; dialog di dalam ruangan", "Adegan kejar-kejaran; adegan komedi ringan", "Judul pembuka; credit penutup"]','Kenangan yang nyaman; suasana tegang atau sedih','Warna grading memperkuat emosi yang sudah ada di adegan.',3),
('Dua alat scopes yang membuat correction menjadi objektif adalah...','["Equalizer untuk warna dan compressor untuk kecerahan", "Vectorscope untuk frame rate dan waveform untuk resolusi", "Waveform untuk kecerahan dan vectorscope untuk warna", "Histogram untuk suara dan waveform untuk dialog"]','Waveform untuk kecerahan dan vectorscope untuk warna','Scopes memberi ukuran objektif, tidak hanya mengandalkan mata.',4),
('Shot yang gelap masih dapat diselamatkan saat grading dengan cara...','["Diberi transisi dissolve agar terlihat lebih terang", "Diubah menjadi shot siang hari yang terang benderang", "Dicerahkan sekitar satu atau dua stop", "Diekspor dengan resolusi yang lebih tinggi"]','Dicerahkan sekitar satu atau dua stop','Shot gelap masih punya detail; shot overexposed yang kehilangan detail sulit kembali.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000504', 'Posttest Pertemuan 9 - Editing Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000504' and title='Posttest Pertemuan 9 - Editing Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000504' and title='Posttest Pertemuan 9 - Editing Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Setelah ekspor selesai, mengapa hasil ekspor harus ditonton sekali penuh di perangkat lain?','["Karena menonton ulang membuat resolusi file meningkat", "Karena file ekspor hanya bisa diputar satu kali saja", "Karena file project dan file ekspor bisa berbeda: audio bisa hilang atau warna berubah saat render", "Karena penonton akan menonton film itu di perangkat yang sama persis"]','Karena file project dan file ekspor bisa berbeda: audio bisa hilang atau warna berubah saat render','Pemeriksaan akhir menangkap kesalahan render sebelum dibagikan.',1),
('Penonton uji tonton bingung pada menit pertama film. Penyebab yang paling mungkin menurut lesson ini adalah...','["Credit di akhir film ejaannya salah", "Musik latar terlalu pelan di menit pertama", "Resolusi ekspor terlalu tinggi untuk HP penonton", "Informasi penting datang terlambat atau tidak pernah datang"]','Informasi penting datang terlambat atau tidak pernah datang','Kebingungan awal biasanya soal informasi cerita, bukan teknis.',2),
('Daftar periksa sebelum membagikan film mencakup hal-hal berikut, kecuali...','["Judul dan credit ejaannya benar serta durasi sesuai target", "Dialog jelas di speaker HP dan musik tidak menenggelamkan dialog", "Cerita bisa dipahami tanpa penjelasan", "Jumlah pengikut akun media sosial pembuat film"]','Jumlah pengikut akun media sosial pembuat film','Daftar periksa berfokus pada cerita, suara, warna, credit, dan durasi.',3),
('Setelah uji tonton, langkah perbaikan yang benar adalah...','["Mengabaikan catatan penonton karena editor paling tahu", "Mencatat tiga hal, memperbaiki yang paling besar dulu, lalu menguji lagi", "Memperbaiki semua hal kecil sekaligus tanpa prioritas", "Mengganti seluruh pemain dan syuting ulang dari awal"]','Mencatat tiga hal, memperbaiki yang paling besar dulu, lalu menguji lagi','Prioritas pada masalah terbesar membuat revisi efektif.',4),
('Mengapa menyimpan hasil ekspor saja tidak cukup?','["File project membuat hasil ekspor terlihat lebih tajam", "Tanpa file project, kamu tidak bisa memperbaiki apa pun di kemudian hari", "Hasil ekspor akan terhapus otomatis setelah satu minggu", "Platform video menolak file yang tidak disertai project"]','Tanpa file project, kamu tidak bisa memperbaiki apa pun di kemudian hari','Master dan file project sama-sama disimpan untuk perbaikan mendatang.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000504', 'Pretest Pertemuan 9 - Editing Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000504' and title='Pretest Pertemuan 9 - Editing Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000504' and title='Pretest Pertemuan 9 - Editing Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Export dalam editing adalah langkah yang...','["Mengubah project editing menjadi file video yang bisa ditonton orang lain", "Menulis ulang dialog tokoh sebelum syuting dimulai", "Menyusun shot mengikuti urutan naskah untuk pertama kali", "Menyalin bahan mentah dari kartu memori ke folder project"]','Mengubah project editing menjadi file video yang bisa ditonton orang lain','Export adalah langkah terakhir yang menghasilkan file tontonan.',1),
('Resolusi 1080p berarti ukuran gambar sebesar...','["1080 kali 1920 piksel untuk semua film", "3840 kali 2160 piksel", "1920 kali 1080 piksel", "1280 kali 720 piksel"]','1920 kali 1080 piksel','1080p adalah standar aman ekspor film sekolah.',2),
('Format MP4 dengan codec H.264 dipilih karena...','["Bisa diputar di hampir semua perangkat dan diterima semua platform seperti YouTube dan TikTok", "Hanya bisa diputar di aplikasi editing profesional", "Ukurannya selalu paling besar di antara semua format", "Tidak membutuhkan pengaturan frame rate sama sekali"]','Bisa diputar di hampir semua perangkat dan diterima semua platform seperti YouTube dan TikTok','Kompatibilitas luas membuat MP4 H.264 aman untuk dibagikan.',3),
('Uji tonton sebelum ekspor sebaiknya dilakukan kepada...','["Kepada pemain yang sudah menghafal seluruh dialog", "Hanya kepada editor yang mengerjakan film itu sendiri", "Dua atau tiga orang yang belum pernah membaca naskahmu", "Tidak perlu dilakukan kepada siapa pun"]','Dua atau tiga orang yang belum pernah membaca naskahmu','Penonton segar menunjukkan apakah cerita bisa dipahami tanpa penjelasan.',4),
('Kesalahan ekspor yang paling sering terjadi menurut lesson ini adalah...','["Warna gambar berubah menjadi hitam putih sendiri", "Durasi film bertambah dua kali lipat saat render", "Judul film menjadi terlalu besar di layar", "Audio hasil ekspor terlalu pelan karena mengedit sambil memakai earphone dengan volume kecil"]','Audio hasil ekspor terlalu pelan karena mengedit sambil memakai earphone dengan volume kecil','Level dengar saat mengedit memengaruhi penilaian kekerasan suara akhir.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000505', 'Pretest Pertemuan 10 - Editing Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000505' and title='Pretest Pertemuan 10 - Editing Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000505' and title='Pretest Pertemuan 10 - Editing Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Selain file filmnya, apa saja yang harus diserahkan pada proyek akhir course Editing Film?','["File project dan tiga versi editing (assembly, rough cut, fine cut), musik bebas lisensi, color grading dasar, serta poster atau cover sederhana", "Hanya poster film dan daftar nama pemain", "Naskah baru untuk film berikutnya dan jadwal syuting", "Seluruh bahan mentah tanpa hasil editan sama sekali"]','File project dan tiga versi editing (assembly, rough cut, fine cut), musik bebas lisensi, color grading dasar, serta poster atau cover sederhana','Tiga versi menunjukkan proses editing dari assembly sampai fine cut.',1),
('Dalam studi kasus Rani dan Dimas, setelah rough cut kedua titik balik adegan terjadi pada...','["Detik ke-5, dan adegan berdurasi 4 menit penuh", "Menit ke-1:40, dan adegan berdurasi 2 menit 10 detik", "Detik ke-35, dan adegan berdurasi sekitar 1 menit 5 detik", "Akhir adegan, setelah semua dialog selesai diucapkan"]','Detik ke-35, dan adegan berdurasi sekitar 1 menit 5 detik','Memotong 40 detik pertama menjadi 15 detik membuat titik balik datang lebih cepat.',2),
('Pada fine cut studi kasus, close-up Rani ditahan dua detik lebih lama setelah HP bergetar karena...','["Emosi membutuhkan waktu untuk terasa oleh penonton", "Karena shot berikutnya belum direkam saat syuting", "Agar musik latar bisa berbunyi lebih lama", "Agar durasi film mencapai batas maksimal tiga menit"]','Emosi membutuhkan waktu untuk terasa oleh penonton','Fine cut memoles emosi lewat durasi shot yang tepat.',3),
('Memotong ke reaction shot Dimas tepat saat Rani berkata aku tidak apa-apa berfungsi untuk...','["Menunjukkan lewat wajah Dimas yang tidak percaya bahwa Rani berbohong", "Mengakhiri adegan dengan fade out perlahan", "Menutupi suara bus yang lewat di latar adegan", "Memperkenalkan tokoh baru ke dalam cerita"]','Menunjukkan lewat wajah Dimas yang tidak percaya bahwa Rani berbohong','Wajah pendengar sering memberi tahu penonton lebih banyak daripada wajah pembicara.',4),
('Skor penilaian diri 10 sampai 12 dari 15 pada lima kriteria berarti...','["Perbaiki satu kriteria terlemah sebelum menyerahkan film", "Semester 1 tuntas dengan baik tanpa perbaikan apa pun", "Film harus dibuang dan dibuat ulang dari nol", "Hanya poster film yang perlu diganti"]','Perbaiki satu kriteria terlemah sebelum menyerahkan film','Skor 13-15 tuntas baik; di bawah 10 perbaiki masalah terbesar, biasanya cerita atau suara.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000701', 'Posttest Pertemuan 1 - Film Dokumenter', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000701' and title='Posttest Pertemuan 1 - Film Dokumenter' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000701' and title='Posttest Pertemuan 1 - Film Dokumenter' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Sebuah film menampilkan tokoh nyata, tetapi dialognya ditulis ulang agar terdengar lebih dramatis tanpa diberi tahu ke penonton. Masalah utamanya adalah…','["Film kurang memakai kamera mahal", "Film terlalu banyak memakai wawancara", "Film tidak punya tokoh utama", "Film melanggar janji kejujuran dokumenter karena memutarbalikkan kenyataan"]','Film melanggar janji kejujuran dokumenter karena memutarbalikkan kenyataan','Dokumenter boleh memilih sudut pandang, tetapi pilihan kreatif tidak boleh membuat penonton menyimpulkan hal yang berlawanan dengan kenyataan.',1),
('Mengapa dokumenter tetap bisa disebut jujur meski pembuatnya memilih sudut kamera dan potongan gambar?','["Karena kamera merekam semua kejadian tanpa kecuali", "Karena dokumenter tidak boleh diedit sama sekali", "Karena penonton tidak perlu tahu konteks apa pun", "Karena kejujuran berarti pilihan kreatifnya tidak memutarbalikkan fakta"]','Karena kejujuran berarti pilihan kreatifnya tidak memutarbalikkan fakta','Memilih siapa yang diwawancarai dan potongan mana yang dipakai adalah pilihan kreatif yang sah selama tidak memutarbalikkan fakta.',2),
('Tim pelajar ingin membuat dokumenter tentang pedagang kaki lima. Langkah awal yang paling sesuai dengan materi adalah…','["Membeli kamera paling mahal yang tersedia", "Menulis dialog yang harus dihafal pedagang", "Menentukan kesimpulan film sebelum bertemu pedagang", "Melakukan riset tentang kehidupan dan masalah pedagang sebelum syuting"]','Melakukan riset tentang kehidupan dan masalah pedagang sebelum syuting','Dokumenter yang baik lahir dari riset yang kuat, bukan dari kamera yang mahal.',3),
('Perdebatan tentang Nanook of the North (1922) terutama berkisar pada…','["Filmnya memakai terlalu banyak musik latar", "Filmnya tidak memiliki tokoh sama sekali", "Beberapa adegannya diarahkan, sehingga dipertanyakan pengaruhnya terhadap kejujuran dokumenter", "Filmnya dibuat tanpa kamera"]','Beberapa adegannya diarahkan, sehingga dipertanyakan pengaruhnya terhadap kejujuran dokumenter','Beberapa adegan Nanook ternyata diarahkan, bukan spontan, dan itu memicu perdebatan soal kejujuran dokumenter sampai hari ini.',4),
('Seorang siswa menonton dokumenter dan merasa ragu pada satu momen. Sikap yang paling tepat menurut materi adalah…','["Langsung menganggap semua dokumenter bohong", "Mengabaikan keraguan karena dokumenter selalu benar", "Mempertanyakan apa yang dijanjikan film sebagai kenyataan dan alasan ia meragukannya", "Menilai film hanya dari kualitas gambarnya"]','Mempertanyakan apa yang dijanjikan film sebagai kenyataan dan alasan ia meragukannya','Penonton yang kritis menilai janji kenyataan film dan alasan ia percaya atau ragu pada momen tertentu.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000702', 'Posttest Pertemuan 2 - Film Dokumenter', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000702' and title='Posttest Pertemuan 2 - Film Dokumenter' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000702' and title='Posttest Pertemuan 2 - Film Dokumenter' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Kamu ingin penonton merasakan langsung suasana pasar pagi tanpa narasi dan tanpa wawancara. Mode yang paling cocok adalah…','["Ekspositori", "Performatif", "Refleksif", "Observasi"]','Observasi','Mode observasi membuat kamera mengintip tanpa voice-over dan tanpa wawancara, sehingga penonton merasakan langsung kejadiannya.',1),
('Film tanpa narasi yang hanya mengandalkan gambar dan musik untuk menggambarkan kehidupan modern, seperti Koyaanisqatsi, adalah contoh mode…','["Observasi", "Puitis", "Partisipatori", "Ekspositori"]','Puitis','Koyaanisqatsi (1982) adalah contoh klasik mode puitis yang mengandalkan gambar dan musik.',2),
('Seorang pembuat film tampil di layar mewawancarai warga dan reaksinya ikut membentuk adegan. Mode dominannya adalah…','["Puitis", "Partisipatori", "Refleksif", "Observasi"]','Partisipatori','Interaksi langsung pembuat film dengan subjek adalah ciri mode partisipatori.',3),
('Kamu ingin membuat film yang mempertanyakan cara dokumenter dibuat dan hubunganmu dengan penonton. Mode yang tepat adalah…','["Ekspositori", "Refleksif", "Observasi", "Performatif"]','Refleksif','Mode refleksif mempertanyakan proses pembuatan dokumenter itu sendiri, seperti Man with a Movie Camera.',4),
('Pertanyaan penentu untuk memilih mode dokumenter menurut materi adalah…','["Kamera apa yang paling mahal?", "Apa yang paling ingin penonton rasakan dan pahami?", "Berapa lama durasi filmnya?", "Siapa aktor terkenalnya?"]','Apa yang paling ingin penonton rasakan dan pahami?','Mode dipilih berdasarkan apa yang paling ingin penonton rasakan dan pahami: fakta jelas, merasakan kejadian, atau mendengar langsung dari orangnya.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000702', 'Pretest Pertemuan 2 - Film Dokumenter', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000702' and title='Pretest Pertemuan 2 - Film Dokumenter' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000702' and title='Pretest Pertemuan 2 - Film Dokumenter' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Enam mode dokumenter menurut Bill Nichols adalah…','["Drama, komedi, horor, aksi, romansa, dan thriller", "Wawancara, narasi, arsip, animasi, rekonstruksi, dan observasi", "Puitis, ekspositori, observasi, partisipatori, refleksif, dan performatif", "Panjang, pendek, vertikal, televisi, bioskop, dan festival"]','Puitis, ekspositori, observasi, partisipatori, refleksif, dan performatif','Bill Nichols membedakan enam mode: puitis, ekspositori, observasi, partisipatori, refleksif, dan performatif.',1),
('Mode yang mengutamakan suasana, ritme, dan asosiasi gambar dibanding argumen adalah mode…','["Ekspositori", "Puitis", "Partisipatori", "Refleksif"]','Puitis','Mode puitis mengutamakan suasana, ritme, dan asosiasi, seperti Koyaanisqatsi (1982).',2),
('Dalam mode partisipatori, ciri yang paling menonjol adalah…','["Pembuat film berinteraksi langsung dengan subjek, biasanya lewat wawancara", "Kamera diam tanpa campur tangan sama sekali", "Narasi suara otoritatif mendominasi film", "Proses editing ditampilkan di dalam film"]','Pembuat film berinteraksi langsung dengan subjek, biasanya lewat wawancara','Mode partisipatori menempatkan interaksi pembuat film dan subjek sebagai cermin peristiwa di depan kamera.',3),
('Mode performatif membangun kebenaran yang bersifat…','["Objektif dan sepenuhnya berdasarkan data statistik", "Subjektif dan emosional, berdasarkan pengalaman pembuat film", "Netral tanpa sudut pandang siapa pun", "Hanya berdasarkan rekaman arsip lama"]','Subjektif dan emosional, berdasarkan pengalaman pembuat film','Mode performatif mengutamakan pengalaman subjektif dan emosional pembuat film, seperti Tongues Untied (1989).',4),
('Satu film dokumenter memakai wawancara dan juga observasi diam. Kesimpulan yang tepat adalah…','["Satu film bisa memakai lebih dari satu mode, biasanya ada satu yang dominan", "Film itu tidak bisa disebut dokumenter", "Mode dokumenter harus selalu tunggal dan kaku", "Film itu otomatis menjadi film fiksi"]','Satu film bisa memakai lebih dari satu mode, biasanya ada satu yang dominan','Mode Nichols bukan genre kaku; satu film bisa menggabungkan beberapa mode dengan satu yang paling dominan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000703', 'Posttest Pertemuan 3 - Film Dokumenter', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000703' and title='Posttest Pertemuan 3 - Film Dokumenter' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000703' and title='Posttest Pertemuan 3 - Film Dokumenter' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Manakah rumusan yang paling tepat sebagai awal dokumenter tentang lapangan sekolah?','["Kenapa lapangan sekolah sepi padahal dulu selalu ramai?", "Lapangan sekolah itu membosankan", "Lapangan sekolah harus segera direnovasi", "Semua siswa tidak suka olahraga"]','Kenapa lapangan sekolah sepi padahal dulu selalu ramai?','Rumusan berupa pertanyaan terbuka memicu rasa penasaran dan riset, bukan kesimpulan yang membosankan.',1),
('Topik tentang harga kantin akan lebih kaya jika narasumbernya meliputi…','["Hanya siswa yang mengeluh", "Hanya penjaga kantin saja", "Tidak ada narasumber, cukup narasi", "Penjaga kantin, siswa, dan guru"]','Penjaga kantin, siswa, dan guru','Mendengar beberapa pihak dengan sudut pandang berbeda membuat film jauh lebih kaya.',2),
('Pertanyaan risetmu ternyata bisa dijawab tuntas hanya dengan membuka satu artikel. Artinya pertanyaan itu…','["Terlalu sempit", "Terlalu luas", "Sudah sempurna", "Terlalu penting"]','Terlalu sempit','Kalau bisa dijawab hanya dengan satu artikel, pertanyaan terlalu sempit untuk menjadi film.',3),
('Saat kamu menceritakan pertanyaanmu, calon narasumber hanya menjawab singkat tanpa cerita lanjutan. Tanda ini menunjukkan…','["Pertanyaan pasti akan menghasilkan film bagus", "Narasumber harus diganti dengan aktor", "Pertanyaan mungkin terlalu tertutup atau jauh dari pengalaman orang", "Film harus dibuat lebih panjang"]','Pertanyaan mungkin terlalu tertutup atau jauh dari pengalaman orang','Jawaban singkat tanpa lanjutan menandakan pertanyaan terlalu tertutup atau terlalu jauh dari pengalaman.',4),
('Mengapa isu kecil di sekolah atau kampung sering cocok untuk film pertama?','["Karena isu kecil tidak butuh riset sama sekali", "Karena penonton tidak peduli isu besar", "Karena pembuat memahaminya betul dan tokoh nyatanya dekat", "Karena film pendek tidak boleh membahas isu nyata"]','Karena pembuat memahaminya betul dan tokoh nyatanya dekat','Topik dekat yang dipahami betul sering menghasilkan film yang lebih jujur daripada isu besar dari berita.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000703', 'Pretest Pertemuan 3 - Film Dokumenter', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000703' and title='Pretest Pertemuan 3 - Film Dokumenter' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000703' and title='Pretest Pertemuan 3 - Film Dokumenter' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Dokumenter yang kuat menurut materi selalu berawal dari…','["Pertanyaan, bukan jawaban", "Kesimpulan yang sudah pasti", "Judul yang menarik", "Peralatan yang lengkap"]','Pertanyaan, bukan jawaban','Pertanyaan yang bagus memicu rasa penasaran yang menular ke penonton, sedangkan kesimpulan pasti membuat film tertutup.',1),
('Pertanyaan riset disebut terbuka apabila…','["Bisa dijawab dengan ya atau tidak", "Sudah ada jawabannya di satu artikel", "Jawabannya belum diketahui oleh pembuat film", "Tidak melibatkan tokoh nyata"]','Jawabannya belum diketahui oleh pembuat film','Pertanyaan terbuka berarti jawabannya belum diketahui, sehingga riset benar-benar mencari tahu.',2),
('Pertanyaan yang terlalu luas untuk dokumenter pendek adalah pertanyaan yang…','["Berkaitan dengan kehidupan di sekolah", "Melibatkan tokoh nyata di sekitar pembuat", "Bisa dijawab dalam film 2–3 menit", "Jawabannya butuh penelitian bertahun-tahun"]','Jawabannya butuh penelitian bertahun-tahun','Pertanyaan harus spesifik: cukup sempit untuk dijawab dalam film berdurasi 2–3 menit.',3),
('Setelah pertanyaan terbentuk, langkah mengenali tokoh yang tepat adalah mencari…','["Hanya orang yang paling terkenal", "Yang paling tahu, yang terdampak langsung, dan yang sudut pandangnya berbeda", "Hanya satu pihak agar film sederhana", "Orang yang bersedia menghafal naskah"]','Yang paling tahu, yang terdampak langsung, dan yang sudut pandangnya berbeda','Daftar tokoh dari berbagai sudut pandang menentukan kualitas film.',4),
('Cara menguji pertanyaan riset sebelum memutuskan adalah…','["Menunggu sampai peralatan lengkap", "Menulis kesimpulan film terlebih dahulu", "Menceritakannya ke satu orang yang dekat dengan topik dan melihat reaksinya", "Bertanya ke orang yang tidak terkait topik"]','Menceritakannya ke satu orang yang dekat dengan topik dan melihat reaksinya','Reaksi yang hidup dan penuh cerita adalah tanda pertanyaan punya bahan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000704', 'Posttest Pertemuan 4 - Film Dokumenter', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000704' and title='Posttest Pertemuan 4 - Film Dokumenter' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000704' and title='Posttest Pertemuan 4 - Film Dokumenter' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Kamu menemukan klaim harga kantin naik 20 persen dari satu unggahan media sosial. Langkah yang benar adalah…','["Langsung memasukkannya ke narasi film", "Menghapus klaim tanpa memeriksa", "Meminta narasumber mengucapkan angka itu", "Mencari dua sumber independen, misalnya data/dokumen dan wawancara, untuk mendukung atau membantahnya"]','Mencari dua sumber independen, misalnya data/dokumen dan wawancara, untuk mendukung atau membantahnya','Klaim penting harus diperiksa silang dengan sumber independen sebelum dipakai.',1),
('Dua sumbermu memberi versi berbeda tentang satu peristiwa. Sikap dokumenteris yang jujur adalah…','["Menyembunyikan versi yang tidak disukai", "Menunjukkan kedua sisinya kepada penonton", "Memilih versi yang paling dramatis", "Berhenti membuat film"]','Menunjukkan kedua sisinya kepada penonton','Perbedaan versi adalah bahan cerita; dokumenter jujur tidak takut pada perbedaan versi.',2),
('Narasumber mengingat peristiwa lama dari sudut pandangnya sendiri. Agar tidak bias, ingatannya perlu…','["Dianggap pasti benar karena ia saksi mata", "Dihapus dari film", "Diganti dengan pendapat pembuat film", "Dibandingkan dengan dokumen dan data"]','Dibandingkan dengan dokumen dan data','Sumber primer pun bisa bias, jadi ingatan seseorang harus dibandingkan dengan dokumen dan data.',3),
('Kolom yang berguna dalam dokumen dosier riset adalah…','["Hanya judul film dan nama sutradara", "Pertanyaan riset, sumber, fakta yang ditemukan, dan apa yang masih diragukan", "Daftar aktor dan kostum", "Jadwal tayang di bioskop"]','Pertanyaan riset, sumber, fakta yang ditemukan, dan apa yang masih diragukan','Dosier yang rapi dengan kolom pertanyaan, sumber, fakta, dan keraguan menjadi bukti saat film dipertanyakan.',4),
('Sebuah artikel tidak mencantumkan nama penulis dan tidak membedakan fakta dari opini. Penilaian yang tepat adalah…','["Pasti benar karena diterbitkan di internet", "Kredibilitasnya lemah dan harus diperiksa dengan sumber lain", "Boleh dipakai tanpa catatan sumber", "Lebih kuat dari dokumen resmi"]','Kredibilitasnya lemah dan harus diperiksa dengan sumber lain','Lima pertanyaan kredibilitas mencakup penulis, waktu terbit, rujukan, sumber independen, dan pemisahan fakta-opini.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000704', 'Pretest Pertemuan 4 - Film Dokumenter', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000704' and title='Pretest Pertemuan 4 - Film Dokumenter' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000704' and title='Pretest Pertemuan 4 - Film Dokumenter' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Dosier riset dokumenter berisi kumpulan…','["Hanya foto-foto lokasi syuting", "Naskah dialog untuk narasumber", "Daftar peralatan kamera", "Latar belakang dari berbagai sumber lengkap dengan catatan sumbernya"]','Latar belakang dari berbagai sumber lengkap dengan catatan sumbernya','Dosier riset mengumpulkan buku, artikel, arsip, data, dan wawancara awal beserta penulis, tanggal, dan tautannya.',1),
('Periksa silang atau cross-check berarti…','["Mengulang fakta yang sama dari satu sumber", "Memilih sumber yang paling menarik", "Menghapus sumber yang bertentangan", "Memeriksa fakta penting dengan minimal dua sumber independen"]','Memeriksa fakta penting dengan minimal dua sumber independen','Fakta penting harus didukung minimal dua sumber independen.',2),
('Salah satu dari lima pertanyaan menilai kredibilitas sumber adalah…','["Berapa banyak pengikut akunnya?", "Apakah judulnya menarik?", "Siapa penulisnya dan apa kepentingannya?", "Apakah warnanya bagus?"]','Siapa penulisnya dan apa kepentingannya?','Menilai sumber dimulai dari siapa penulisnya dan apa kepentingannya.',3),
('Sumber sekunder adalah sumber yang…','["Mengolah atau melaporkan kembali informasi dari sumber lain", "Wawancara langsung dengan pelaku peristiwa", "Dokumen resmi asli", "Rekaman asli peristiwa"]','Mengolah atau melaporkan kembali informasi dari sumber lain','Sumber primer seperti wawancara langsung dan dokumen resmi umumnya lebih kuat daripada sumber sekunder.',4),
('Sumber yang perlu diwaspadai dalam riset dokumenter adalah…','["Dokumen resmi dari instansi terkait", "Unggahan media sosial tanpa sumber dan angka tanpa penjelasan cara menghitungnya", "Wawancara langsung yang tercatat sumbernya", "Data statistik dengan metode yang jelas"]','Unggahan media sosial tanpa sumber dan angka tanpa penjelasan cara menghitungnya','Unggahan tanpa sumber, artikel tanpa penulis, dan angka tanpa metode adalah sumber yang harus diwaspadai.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000705', 'Posttest Pertemuan 5 - Film Dokumenter', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000705' and title='Posttest Pertemuan 5 - Film Dokumenter' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000705' and title='Posttest Pertemuan 5 - Film Dokumenter' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Logline mana yang paling lengkap menurut materi?','["Film tentang kantin sekolah", "Seorang penjaga kantin berusaha mempertahankan usahanya ketika harga bahan naik dan siswa beralih ke warung luar gerbang", "Kantin sekolah itu mahal dan harus berubah", "Seorang siswa pergi ke kantin setiap hari"]','Seorang penjaga kantin berusaha mempertahankan usahanya ketika harga bahan naik dan siswa beralih ke warung luar gerbang','Logline yang baik menyebut tokoh, masalah, dan taruhannya dalam satu kalimat.',1),
('Kamu membacakan logline ke teman dan ia langsung paham film tentang apa dan mengapa harus peduli. Artinya logline itu…','["Terlalu panjang untuk treatment", "Harus diganti dengan sinopsis", "Tidak membutuhkan tokoh kunci", "Sudah merumuskan inti cerita dengan jelas"]','Sudah merumuskan inti cerita dengan jelas','Uji logline adalah apakah pendengar langsung paham isi film dan alasan untuk peduli.',2),
('Tim awalnya ingin membuat film protes, tetapi wawancara menemukan harga naik karena harga bahan naik. Sikap yang jujur adalah…','["Memaksakan niat awal film protes", "Mengubah treatment mengikuti temuan menjadi cerita tentang rantai harga", "Menghapus wawancara penjaga kantin", "Berhenti membuat film"]','Mengubah treatment mengikuti temuan menjadi cerita tentang rantai harga','Pembuat yang jujur mengikuti temuan, bukan memaksakan niat awal.',3),
('Pilihan mode Nichols dalam treatment ikut menentukan…','["Harga peralatan yang harus dibeli", "Jumlah penonton di bioskop", "Gaya visual, misalnya banyak wawancara, observasi diam, atau narasi voice-over", "Nama festival tujuan film"]','Gaya visual, misalnya banyak wawancara, observasi diam, atau narasi voice-over','Mode menentukan gaya visual: wawancara, observasi, atau voice-over.',4),
('Treatment berguna untuk meyakinkan guru atau narasumber bahwa…','["Film pasti menang festival", "Anggaran film sangat besar", "Ide film layak dibuat karena konsepnya jelas", "Syuting tidak membutuhkan izin"]','Ide film layak dibuat karena konsepnya jelas','Treatment adalah alat meyakinkan orang lain bahwa ide layak dibuat.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000705', 'Pretest Pertemuan 5 - Film Dokumenter', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000705' and title='Pretest Pertemuan 5 - Film Dokumenter' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000705' and title='Pretest Pertemuan 5 - Film Dokumenter' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Treatment dokumenter adalah dokumen yang menggambarkan…','["Jadwal syuting harian kru", "Konsep dan cerita film dalam satu sampai dua halaman", "Anggaran peralatan kamera", "Daftar penonton film"]','Konsep dan cerita film dalam satu sampai dua halaman','Treatment adalah cetak biru film berisi judul, logline, sinopsis, tokoh kunci, dan gaya visual.',1),
('Logline berfungsi untuk…','["Mengganti seluruh sinopsis film", "Merumuskan inti cerita dalam satu kalimat", "Mencatat semua dialog narasumber", "Menentukan harga tiket film"]','Merumuskan inti cerita dalam satu kalimat','Logline memaksa pembuat menjawab film ini sebenarnya tentang apa.',2),
('Sinopsis dalam treatment dikembangkan menjadi…','["Satu kalimat saja", "Daftar peralatan syuting", "Tiga paragraf pendek mengikuti struktur cerita", "Transkrip wawancara lengkap"]','Tiga paragraf pendek mengikuti struktur cerita','Sinopsis tiga paragraf: dunia dan tokoh diperkenalkan, masalah digali, penonton pulang dengan wawasan baru.',3),
('Selain sinopsis, treatment perlu mencantumkan…','["Tiga tokoh kunci beserta perannya dan mode Nichols yang dipakai", "Nama semua penonton uji coba", "Harga sewa lokasi", "Jadwal distribusi bioskop"]','Tiga tokoh kunci beserta perannya dan mode Nichols yang dipakai','Tokoh kunci dan pilihan mode beserta alasannya menentukan gaya visual film.',4),
('Treatment ditulis sebelum syuting, tetapi sifatnya…','["Tidak boleh berubah dalam keadaan apa pun", "Hanya boleh diubah setelah film tayang", "Tidak perlu dibaca lagi setelah ditulis", "Boleh direvisi ketika riset atau wawancara menemukan hal baru"]','Boleh direvisi ketika riset atau wawancara menemukan hal baru','Treatment memberi arah di awal dan direvisi dengan sadar saat ada temuan baru.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000701', 'Posttest Pertemuan 6 - Film Dokumenter', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000701' and title='Posttest Pertemuan 6 - Film Dokumenter' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000701' and title='Posttest Pertemuan 6 - Film Dokumenter' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Narasumber menjawab sangat singkat. Gali lanjutan yang tepat adalah…','["Jadi kamu setuju, kan?", "Boleh diceritakan satu kejadian yang paling kamu ingat?", "Jawabanmu kurang dramatis, ulangi ya", "Kita pindah ke kesimpulan saja"]','Boleh diceritakan satu kejadian yang paling kamu ingat?','Pertanyaan terbuka lanjutan seperti meminta contoh kejadian mengundang narasumber bercerita.',1),
('Kamu memilih mewawancarai pemilik bengkel di bengkelnya, bukan di studio kosong. Alasan terkuatnya adalah…','["Bengkel lebih murah daripada studio", "Suara bengkel menutupi dialog", "Penonton tidak perlu melihat wajah narasumber", "Latar bercerita tentang narasumber sehingga penonton langsung memahami siapa dia"]','Latar bercerita tentang narasumber sehingga penonton langsung memahami siapa dia','Latar yang tepat membuat penonton memahami narasumber bahkan sebelum ia bicara, asal lokasinya tetap tenang.',2),
('Selama wawancara kamu mencatat kalimat mengejutkan dan momen narasumber terdiam. Catatan momen kunci ini berguna untuk…','["Mengganti rekaman audio", "Memilih potongan yang dipakai saat editing", "Menentukan harga film", "Menghindari izin narasumber"]','Memilih potongan yang dipakai saat editing','Catatan momen kunci membantu memilih potongan di ruang edit.',3),
('Rekaman utama wawancara ternyata rusak dan tidak ada cadangan. Akibatnya menurut materi adalah…','["Masih bisa diganti dengan karangan pembuat", "Cukup memakai ingatan pembuat film", "Wawancara itu sama dengan tidak pernah terjadi", "Penonton tidak akan peduli"]','Wawancara itu sama dengan tidak pernah terjadi','Karena itu audio cadangan dengan HP tidak boleh dilupakan.',4),
('Narasumber selesai menjawab dan suasana hening terasa canggung. Tindakan yang dianjurkan adalah…','["Segera memotong dengan pertanyaan berikutnya", "Mengisi jeda dengan pendapatmu sendiri", "Diam sejenak dan membiarkan narasumber mengisi jeda dengan pikirannya", "Mengakhiri wawancara saat itu juga"]','Diam sejenak dan membiarkan narasumber mengisi jeda dengan pikirannya','Keheningan adalah alat wawancara; narasumber sering menambahkan hal paling jujur saat mengisi jeda.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000701', 'Pretest Pertemuan 6 - Film Dokumenter', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000701' and title='Pretest Pertemuan 6 - Film Dokumenter' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000701' and title='Pretest Pertemuan 6 - Film Dokumenter' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Menurut materi, wawancara dokumenter pada dasarnya adalah keterampilan…','["Berbicara paling banyak", "Menghafal daftar pertanyaan", "Mendengarkan, bukan sekadar bertanya", "Mengarahkan jawaban narasumber"]','Mendengarkan, bukan sekadar bertanya','Kejujuran narasumber muncul kalau ia merasa aman dan didengarkan sungguh-sungguh.',1),
('Narasumber yang baik untuk dokumenter adalah yang…','["Paling terkenal di media sosial", "Paling cepat menjawab", "Paling jujur, bukan yang paling pandai bicara", "Bersedia menghafal naskah"]','Paling jujur, bukan yang paling pandai bicara','Kejujuran lebih penting daripada kepandaian bicara.',2),
('Pertanyaan tertutup yang sebaiknya dihindari adalah pertanyaan yang jawabannya…','["Mengundang cerita panjang", "Meminta contoh kejadian", "Hanya ya atau tidak", "Menanyakan alasan"]','Hanya ya atau tidak','Jawaban ya/tidak tidak memberi bahan cerita.',3),
('Persiapan wawancara yang menentukan separuh hasil meliputi…','["Mempelajari latar narasumber dan menyusun pertanyaan sebelum datang", "Datang tanpa rencana agar spontan", "Menyiapkan kesimpulan film", "Memilih musik latar film"]','Mempelajari latar narasumber dan menyusun pertanyaan sebelum datang','Persiapan menentukan separuh hasil wawancara.',4),
('Setelah wawancara selesai, lima menit yang diluangkan berguna untuk…','["Menghapus rekaman cadangan", "Menulis kesan terpenting dan hal yang masih perlu ditanyakan selagi segar", "Mengubah jawaban narasumber", "Menentukan judul film"]','Menulis kesan terpenting dan hal yang masih perlu ditanyakan selagi segar','Catatan kesan segar membantu di ruang edit dan untuk pertanyaan lanjutan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000702', 'Posttest Pertemuan 7 - Film Dokumenter', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000702' and title='Posttest Pertemuan 7 - Film Dokumenter' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000702' and title='Posttest Pertemuan 7 - Film Dokumenter' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Kamu merekam kantin saat istirahat: shot luas suasana, aktivitas tangan, dan close-up detail benda. Variasi ini berguna karena…','["Membuat film otomatis jadi panjang", "Memberi editor bahan untuk membangun ritme", "Menghilangkan kebutuhan wawancara", "Membuktikan kantin selalu ramai"]','Memberi editor bahan untuk membangun ritme','Variasi ukuran shot memberi editor bahan membangun ritme.',1),
('Setiap shot B-roll sebaiknya direkam beberapa detik lebih lama dari perkiraan karena…','["Editor wajib memakai semua rekaman", "Kamera harus selalu menyala", "Potongan panjang selalu bisa dipotong, potongan terlalu pendek sulit dipakai", "Penonton menyukai shot yang lama"]','Potongan panjang selalu bisa dipotong, potongan terlalu pendek sulit dipakai','Rekam lebih lama memberi ruang aman di editing.',2),
('Kamu memakai foto lama tetapi keterangan tahunnya ternyata salah. Risiko terbesarnya adalah…','["Kepercayaan penonton pada seluruh film bisa runtuh", "Film menjadi lebih menarik", "Foto otomatis menjadi milikmu", "Penonton tidak akan memperhatikan"]','Kepercayaan penonton pada seluruh film bisa runtuh','Satu foto arsip salah konteks bisa meruntuhkan kepercayaan penonton; keaslian dan sumber harus diperiksa.',3),
('Setelah 20 menit observasi, orang-orang mulai lupa ada kamera dan bersikap natural. Ini menunjukkan observasi membutuhkan…','["Pengarahan yang tegas", "Peralatan yang lebih mahal", "Musik yang keras", "Kesabaran menunggu momen terbaik"]','Kesabaran menunggu momen terbaik','Momen terbaik sering datang setelah orang lupa ada kamera.',4),
('Dokumenter yang hanya berisi kepala berbicara akan terasa…','["Paling jujur dan lengkap", "Selalu memenangkan festival", "Membosankan karena penonton tidak merasa berada di lokasi", "Tidak membutuhkan editing"]','Membosankan karena penonton tidak merasa berada di lokasi','B-roll membuat penonton merasa berada di tempat kejadian.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000702', 'Pretest Pertemuan 7 - Film Dokumenter', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000702' and title='Pretest Pertemuan 7 - Film Dokumenter' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000702' and title='Pretest Pertemuan 7 - Film Dokumenter' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('A-roll dalam dokumenter adalah…','["Materi utama pembawa cerita, biasanya wawancara dan narasi", "Gambar pendukung suasana tempat", "Rekaman suara ruangan kosong", "Foto arsip lama"]','Materi utama pembawa cerita, biasanya wawancara dan narasi','A-roll membawa cerita, B-roll mendukungnya.',1),
('Fungsi B-roll di ruang edit antara lain…','["Mengganti seluruh wawancara", "Menghapus kebutuhan izin subjek", "Menentukan judul film", "Menutupi potongan wawancara agar transisinya terasa mulus"]','Menutupi potongan wawancara agar transisinya terasa mulus','B-roll membuat penonton merasa hadir dan menutupi potongan wawancara.',2),
('Observasi yang baik dilakukan dengan cara…','["Meminta orang berpose untuk kamera", "Mengulang adegan sampai terlihat bagus", "Merekam kegiatan yang berlangsung tanpa mengarahkan orangnya", "Mengatur dialog orang yang direkam"]','Merekam kegiatan yang berlangsung tanpa mengarahkan orangnya','Momen yang diarahkan kehilangan kejujurannya.',3),
('Materi arsip dalam dokumenter dapat berupa…','["Hanya rekaman yang dibuat sendiri", "Dialog karangan pembuat film", "Musik tanpa lisensi", "Foto lama, rekaman berita, potongan koran, dan data statistik"]','Foto lama, rekaman berita, potongan koran, dan data statistik','Arsip menghidupkan masa lalu yang tidak bisa disyuting ulang.',4),
('Suara ambience atau suasana lokasi berfungsi sebagai…','["Pengganti dialog narasumber", "Bukti bahwa kamera benar-benar ada di tempat kejadian", "Alasan untuk tidak merekam gambar", "Musik latar utama film"]','Bukti bahwa kamera benar-benar ada di tempat kejadian','Ambience seperti suara pasar atau kelas membuktikan kehadiran kamera di lokasi.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000703', 'Posttest Pertemuan 8 - Film Dokumenter', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000703' and title='Posttest Pertemuan 8 - Film Dokumenter' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000703' and title='Posttest Pertemuan 8 - Film Dokumenter' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Narasumber menarik izin setelah syuting selesai. Sikap yang benar adalah…','["Tetap menayangkan karena sudah terlanjur syuting", "Menghormati keputusannya dan mendiskusikan bagian yang mengganggunya", "Mengancam narasumber agar berubah pikiran", "Menayangkan tanpa namanya saja tanpa diskusi"]','Menghormati keputusannya dan mendiskusikan bagian yang mengganggunya','Keputusan narasumber yang menarik izin harus dihormati dan didiskusikan.',1),
('Kamu memakai musik dramatis untuk memojokkan seseorang secara tidak adil. Tindakan ini termasuk…','["Gaya visual yang selalu sah", "Informed consent", "Perlindungan narasumber", "Manipulasi yang dilarang dalam etika dokumenter"]','Manipulasi yang dilarang dalam etika dokumenter','Musik atau gambar tidak boleh dipakai untuk memojokkan seseorang secara tidak adil.',2),
('Film awalnya hanya untuk kelas, lalu ingin diunggah ke media sosial. Hal etis yang harus dilakukan adalah…','["Langsung unggah karena film sudah jadi", "Menghapus nama narasumber dari credit", "Menjelaskan perubahan penayangan dan memastikan persetujuan narasumber mencakup itu", "Meminta penonton merahasiakan film"]','Menjelaskan perubahan penayangan dan memastikan persetujuan narasumber mencakup itu','Dampak tayang di kelas berbeda dengan media sosial; narasumber harus tahu di mana film ditayangkan sejak awal.',3),
('Wawancara dengan anak sebaiknya dilakukan…','["Dengan izin orang tua/wali dan pendamping yang dipercaya anak", "Tanpa memberi tahu orang tua", "Hanya berdua di tempat tertutup", "Setelah film selesai dibuat"]','Dengan izin orang tua/wali dan pendamping yang dipercaya anak','Izin anak harus dari orang tua atau wali dan wawancara didampingi orang yang ia percaya.',4),
('Surat izin narasumber sederhana sebaiknya memuat…','["Judul film, nama narasumber, penjelasan film dan tempat tayang, tanda tangan dan tanggal", "Hanya nama pembuat film", "Janji film akan viral", "Daftar harga peralatan"]','Judul film, nama narasumber, penjelasan film dan tempat tayang, tanda tangan dan tanggal','Surat izin memuat penjelasan film, tempat tayang, serta tanda tangan dan tanggal.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000703', 'Pretest Pertemuan 8 - Film Dokumenter', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000703' and title='Pretest Pertemuan 8 - Film Dokumenter' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000703' and title='Pretest Pertemuan 8 - Film Dokumenter' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Tiga prinsip etika dokumenter menurut materi adalah…','["Kecepatan, keindahan, dan popularitas", "Informed consent, tidak memanipulasi, dan melindungi narasumber", "Riset, syuting, dan editing", "Wawancara, observasi, dan arsip"]','Informed consent, tidak memanipulasi, dan melindungi narasumber','Tiga prinsip itu juga dipegang dalam Kode Etik International Documentary Association (IDA).',1),
('Izin narasumber sebaiknya diminta…','["Setelah film selesai diedit", "Hanya jika film akan masuk festival", "Tidak perlu jika kameranya kecil", "Sebelum merekam, dan tertulis untuk topik sensitif"]','Sebelum merekam, dan tertulis untuk topik sensitif','Minta izin sebelum merekam; kesepakatan tertulis di awal mencegah masalah.',2),
('Rekonstruksi atau adegan yang diperankan ulang dalam dokumenter…','["Boleh dipakai asal diberi label yang jelas kepada penonton", "Dilarang dalam semua keadaan", "Boleh disembunyikan agar terasa nyata", "Hanya boleh tanpa izin subjek"]','Boleh dipakai asal diberi label yang jelas kepada penonton','Menyembunyikan rekonstruksi adalah manipulasi.',3),
('Dokumenter harus jujur, bukan netral, artinya…','["Pembuat boleh mengubah fakta demi sudut pandangnya", "Pembuat tidak boleh punya pendapat sama sekali", "Pembuat boleh punya sudut pandang asal fakta akurat dan pihak berbeda diberi ruang adil", "Semua pihak harus disalahkan"]','Pembuat boleh punya sudut pandang asal fakta akurat dan pihak berbeda diberi ruang adil','Sudut pandang boleh ada, tetapi fakta harus akurat dan pihak lain diberi ruang yang adil.',4),
('Melindungi narasumber dapat dilakukan dengan…','["Menampilkan semua data pribadi narasumber", "Memaksa narasumber tampil di media sosial", "Menyamarkan wajah atau nama bila perlu dan tidak mempublikasikan info pribadi tanpa izin", "Mengabaikan dampak film bagi narasumber"]','Menyamarkan wajah atau nama bila perlu dan tidak mempublikasikan info pribadi tanpa izin','Dampak film terhadap narasumber, terutama yang rentan, harus dipikirkan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000704', 'Posttest Pertemuan 9 - Film Dokumenter', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000704' and title='Posttest Pertemuan 9 - Film Dokumenter' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000704' and title='Posttest Pertemuan 9 - Film Dokumenter' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Wawancara favoritmu ternyata tidak melayani cerita film. Keputusan editor yang tepat adalah…','["Memaksakannya masuk meski merusak struktur", "Membuat film dua kali lebih panjang", "Berani membuangnya, karena membunuh kesayangan adalah bagian pekerjaan editor", "Menghapus semua wawancara lain"]','Berani membuangnya, karena membunuh kesayangan adalah bagian pekerjaan editor','Editor harus berani membuang materi bagus yang tidak melayani cerita.',1),
('Musik sedih masuk sebelum narasumber selesai bicara dan membuat kesaksiannya terasa diarahkan. Perbaikannya adalah…','["Menambah volume musiknya", "Menghapus suara narasumber", "Mengganti kesaksian dengan narasi", "Membiarkan narasumber selesai bicara dulu dan memakai musik secukupnya"]','Membiarkan narasumber selesai bicara dulu dan memakai musik secukupnya','Musik terlalu dramatis bisa membuat kesaksian terasa diarahkan; biarkan narasumber selesai bicara.',2),
('Narasi voice-over dalam dokumenter harus ditulis berdasarkan…','["Ingatan pembuat film saja", "Imajinasi agar terdengar bagus", "Komentar penonton media sosial", "Riset, sehingga setiap kalimat bisa dilacak ke sumbernya"]','Riset, sehingga setiap kalimat bisa dilacak ke sumbernya','Setiap kalimat narasi harus bisa dilacak ke sumbernya.',3),
('Sebelum tayang, satu butir checklist belum terpenuhi, misalnya lisensi musik belum jelas. Kesimpulannya…','["Film tetap boleh tayang karena gambarnya bagus", "Film belum siap tayang", "Lisensi musik tidak penting untuk pelajar", "Checklist hanya formalitas"]','Film belum siap tayang','Kalau ada satu jawaban belum pada checklist verifikasi, film belum siap tayang.',4),
('Urutan kerja editing yang benar menurut materi adalah…','["Rough cut, logging, paper edit, lalu syuting ulang", "Logging, paper edit, rough cut, lalu perbaiki ritme dan kunci gambar", "Paper edit, logging, tayang, rough cut", "Musik, B-roll, logging, paper edit"]','Logging, paper edit, rough cut, lalu perbaiki ritme dan kunci gambar','Editing berjalan berurutan dari logging ke paper edit lalu rough cut.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000704', 'Pretest Pertemuan 9 - Film Dokumenter', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000704' and title='Pretest Pertemuan 9 - Film Dokumenter' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000704' and title='Pretest Pertemuan 9 - Film Dokumenter' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Babak 1 atau Setup dalam struktur tiga babak berisi…','["Perkenalan dunia, tokoh, masalah, dan hook agar penonton peduli", "Penggalian lapisan masalah lewat data", "Wawasan akhir dan ajakan bertindak", "Daftar credit film"]','Perkenalan dunia, tokoh, masalah, dan hook agar penonton peduli','Setup memperkenalkan dunia, tokoh, masalah, dan alasan penonton harus peduli.',1),
('Babak 3 atau Resolusi berarti…','["Semua masalah pasti selesai tuntas", "Film harus berakhir bahagia", "Penonton pulang dengan wawasan atau pemahaman baru", "Tidak ada lagi pertanyaan tersisa"]','Penonton pulang dengan wawasan atau pemahaman baru','Resolusi bukan berarti semua masalah selesai, tetapi penonton mendapat pemahaman baru.',2),
('Logging dalam editing dokumenter adalah…','["Mencatat isi semua rekaman", "Memotong gambar secara acak", "Menambah musik ke film", "Menulis narasi voice-over"]','Mencatat isi semua rekaman','Logging adalah langkah pertama sebelum paper edit dan rough cut.',3),
('Rough cut adalah…','["Hasil akhir film yang siap tayang", "Urutan adegan di atas kertas", "Potongan kasar pertama untuk melihat apakah struktur bekerja", "Catatan isi rekaman"]','Potongan kasar pertama untuk melihat apakah struktur bekerja','Rough cut dibuat setelah paper edit untuk menguji struktur.',4),
('Dalam dokumenter, cerita sesungguhnya sering baru ditemukan saat…','["Casting pemain", "Pembelian peralatan", "Penayangan perdana", "Editing"]','Editing','Karena materi berasal dari dunia nyata, cerita ditemukan saat menyusun potongan di editing.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000705', 'Pretest Pertemuan 10 - Film Dokumenter', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000705' and title='Pretest Pertemuan 10 - Film Dokumenter' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000705' and title='Pretest Pertemuan 10 - Film Dokumenter' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Film yang tidak ditonton penonton menurut materi dianggap…','["Belum selesai", "Sudah pasti bagus", "Tidak perlu umpan balik", "Harus segera dihapus"]','Belum selesai','Presentasi dan umpan balik penonton adalah bagian dari proses membuat dokumenter.',1),
('Latihan menonton dokumenter seperti kritikus mencakup pertanyaan tentang…','["Hanya kualitas kamera dan harga produksinya", "Jumlah pengikut pembuat filmnya", "Pertanyaan yang dijawab film, mode dominan, narasumber, momen yang terasa diatur, dan perasaan di akhir", "Durasi credit akhir film"]','Pertanyaan yang dijawab film, mode dominan, narasumber, momen yang terasa diatur, dan perasaan di akhir','Lima pertanyaan kritikus melatih mata pembuat dan menjadi bekal gaya.',2),
('Dokumenter pendek dan vertikal untuk media sosial tetap mengikuti aturan…','["Riset, kejujuran, dan etika yang sama", "Tanpa riset karena durasinya pendek", "Boleh memanipulasi demi viral", "Tidak perlu izin subjek"]','Riset, kejujuran, dan etika yang sama','Format pendek mengikuti aturan yang sama dengan cerita yang lebih fokus.',3),
('Di media sosial, bagian yang menentukan penonton lanjut menonton atau menggeser layar adalah…','["Tiga detik pertama", "Credit akhir film", "Judul file video", "Deskripsi unggahan"]','Tiga detik pertama','Karena itu dokumenter pendek sering membuka dengan momen paling kuat.',4),
('Umpan balik penonton sebaiknya dipakai untuk memperbaiki film berdasarkan…','["Apa yang penonton pahami dan bagian yang membingungkan mereka", "Selera pembuat film sendiri saja", "Jumlah suka di media sosial", "Pendapat satu teman terdekat saja"]','Apa yang penonton pahami dan bagian yang membingungkan mereka','Perbaiki berdasarkan jawaban penonton, bukan seleramu sendiri.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000801', 'Posttest Pertemuan 1 - Mengenal Jobdesk Crew Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000801' and title='Posttest Pertemuan 1 - Mengenal Jobdesk Crew Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000801' and title='Posttest Pertemuan 1 - Mengenal Jobdesk Crew Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Di lokasi, DOP ingin mengubah pencahayaan demi visi visual, tetapi perubahan itu memengaruhi jadwal. Urusan kreatif DOP melapor ke sutradara, sedangkan urusan uang dan jadwal melapor ke…','["Produser", "Penulis skenario", "Pemain utama", "Editor"]','Produser','Kepala departemen melapor ke sutradara untuk urusan kreatif dan ke produser untuk uang dan jadwal.',1),
('Tanpa script supervisor, masalah yang paling mungkin muncul adalah…','["Editor kebingungan menyambung potongan film", "Dialog tidak terekam sama sekali", "Tidak ada yang tahu jadwal adegan", "Lampu tidak menyala"]','Editor kebingungan menyambung potongan film','Tanpa catatan kontinuitas script supervisor, editor kebingungan menyambung potongan.',2),
('Rantai logistik produksi yang mengurus anggaran, jadwal, izin, dan kontrak dipimpin oleh…','["Produser", "Sutradara", "DOP", "Production designer"]','Produser','Rantai kreatif dipimpin sutradara, rantai logistik dipimpin produser.',3),
('Semua orang di tim pelajar mengerjakan semua hal tanpa pembagian jelas. Risiko yang disebut materi adalah…','["Film menjadi terlalu profesional", "Kru menjadi terlalu banyak", "Jadwal menjadi terlalu rapi", "Tidak ada yang bertanggung jawab, dan suara bersih serta catatan kontinuitas sering hilang"]','Tidak ada yang bertanggung jawab, dan suara bersih serta catatan kontinuitas sering hilang','Pembagian kerja yang jelas membuat setiap potong pekerjaan ada penanggung jawabnya.',4),
('Hampir semua orang memulai karier film dari posisi…','["Sutradara film besar", "Runner atau production assistant, lalu naik ke departemen yang disukai", "Produser eksekutif", "Kepala departemen kamera"]','Runner atau production assistant, lalu naik ke departemen yang disukai','Posisi paling bawah seperti runner/PA adalah pintu masuk industri film.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000802', 'Posttest Pertemuan 2 - Mengenal Jobdesk Crew Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000802' and title='Posttest Pertemuan 2 - Mengenal Jobdesk Crew Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000802' and title='Posttest Pertemuan 2 - Mengenal Jobdesk Crew Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Pemain terlambat 30 menit dan jadwal hari itu terancam. Siapa yang terutama menangani penyesuaian jadwal di lokasi?','["DOP", "Penata rias", "1st AD", "Boom operator"]','1st AD','1st AD menjaga jadwal dan menyelesaikan masalah di lokasi agar hari syuting tetap berjalan.',1),
('Sutradara ingin mengulang satu take karena akting belum tepat, padahal waktu mepet. Pembagian peran yang benar adalah…','["Sutradara memutuskan take diulang atau lanjut, 1st AD menjaga dampaknya terhadap jadwal", "1st AD memutuskan kualitas akting, sutradara menjaga jadwal", "Keduanya menyerahkan keputusan ke pemain", "Editor memutuskan di lokasi"]','Sutradara memutuskan take diulang atau lanjut, 1st AD menjaga dampaknya terhadap jadwal','Sutradara menjaga cerita, 1st AD menjaga jadwal; keduanya bekerja berpasangan.',2),
('Produksi meleset jauh dari jadwal dan anggaran. Jabatan below the line yang biasanya pertama diganti adalah…','["Sutradara", "Penulis", "1st AD", "Pemain utama"]','1st AD','1st AD bertanggung jawab atas jalannya hari syuting sehingga biasanya pertama diganti bila produksi meleset jauh.',3),
('Di pasca-produksi, tugas 1st AD antara lain…','["Memutuskan potongan akhir film", "Menyusun laporan harian produksi dan memastikan materi terserahkan ke editor", "Mengarahkan color grading", "Memilih pemain melalui casting"]','Menyusun laporan harian produksi dan memastikan materi terserahkan ke editor','1st AD menyusun laporan harian dan memastikan materi sampai ke editor.',4),
('Sutradara melapor ke produser untuk urusan…','["Gaya visual film", "Arahan akting pemain", "Pilihan potongan akhir", "Jadwal dan anggaran, meski secara kreatif ia pemimpin tertinggi di lokasi"]','Jadwal dan anggaran, meski secara kreatif ia pemimpin tertinggi di lokasi','Secara kreatif sutradara tertinggi di lokasi, tetapi jadwal dan anggaran melapor ke produser.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000802', 'Pretest Pertemuan 2 - Mengenal Jobdesk Crew Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000802' and title='Pretest Pertemuan 2 - Mengenal Jobdesk Crew Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000802' and title='Pretest Pertemuan 2 - Mengenal Jobdesk Crew Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Visi kreatif film dipegang oleh…','["Sutradara", "1st AD", "2nd AD", "Gaffer"]','Sutradara','Sutradara adalah pemimpin kreatif tertinggi di lokasi.',1),
('Di pra-produksi, sutradara antara lain melakukan…','["Membuat call sheet harian", "Memegang boom microphone", "Menyempurnakan naskah, casting, menentukan gaya visual bersama DOP, dan rehearsal", "Mencatat kontinuitas antartake"]','Menyempurnakan naskah, casting, menentukan gaya visual bersama DOP, dan rehearsal','Pra-produksi sutradara mencakup naskah, casting, gaya visual, dan rehearsal.',2),
('Di pasca-produksi, sutradara bekerja bersama editor untuk…','["Menyusun jadwal syuting", "Memastikan pemain hadir tepat waktu", "Menarik kabel listrik di lokasi", "Memutuskan potongan akhir serta mengarahkan musik dan color grading"]','Memutuskan potongan akhir serta mengarahkan musik dan color grading','Sutradara duduk bersama editor memutuskan potongan akhir, musik, dan color grading.',3),
('1st AD adalah singkatan dari…','["Aktor utama pertama", "Asisten kamera pertama", "Art director pertama", "Assistant director pertama, yang menjalankan hari syuting"]','Assistant director pertama, yang menjalankan hari syuting','1st AD menjalankan hari syuting sesuai jadwal.',4),
('Perintah seperti quiet on the set, roll sound, dan roll camera di lokasi biasanya dipanggil oleh…','["Penulis skenario", "Costume supervisor", "Editor", "1st AD"]','1st AD','1st AD memanggil kru bersiap dengan perintah-perintah tersebut.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000803', 'Posttest Pertemuan 3 - Mengenal Jobdesk Crew Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000803' and title='Posttest Pertemuan 3 - Mengenal Jobdesk Crew Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000803' and title='Posttest Pertemuan 3 - Mengenal Jobdesk Crew Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Di shot pertama gelas aktor penuh, di shot berikutnya tiba-tiba kosong tanpa adegan minum. Peran yang seharusnya mencegah kejanggalan ini adalah…','["Gaffer", "Script supervisor", "Boom operator", "Location manager"]','Script supervisor','Script supervisor menjaga posisi dan benda, termasuk isi gelas, tetap konsisten antartake.',1),
('Lokasi berubah karena cuaca sehingga adegan harus ditulis ulang di lokasi. Sutradara akan berdiskusi terutama dengan…','["2nd AC", "Penulis skenario", "Dolly grip", "Catering"]','Penulis skenario','Selama syuting sutradara berdiskusi dengan penulis bila adegan perlu diubah karena lokasi, cuaca, atau improvisasi.',2),
('Kru kecil melewatkan peran script supervisor. Harga yang dibayar kemudian adalah…','["Editor kesulitan menyambung potongan di ruang edit", "Sutradara tidak bisa memanggil Action", "Suara dialog tidak terekam", "Pemain tidak tahu kostumnya"]','Editor kesulitan menyambung potongan di ruang edit','Peran script supervisor yang dilewatkan dibayar editor di ruang edit.',3),
('Hubungan penulis dan script supervisor yang tepat adalah…','["Keduanya menulis dialog bersama di lokasi", "Penulis menentukan apa yang seharusnya terjadi, script supervisor memastikan rekaman konsisten dengan cerita itu", "Script supervisor menulis naskah, penulis mencatat take", "Keduanya melapor ke gaffer"]','Penulis menentukan apa yang seharusnya terjadi, script supervisor memastikan rekaman konsisten dengan cerita itu','Penulis menentukan cerita, script supervisor menjaga konsistensi rekaman take demi take.',4),
('Naskah yang baik menurut materi bukan hanya cerita bagus, tetapi juga…','["Paling panjang di antara semua naskah", "Penuh dialog tanpa deskripsi adegan", "Bisa dieksekusi: lokasi, tokoh yang hadir, dan kejadian tiap adegan jelas", "Tidak pernah direvisi"]','Bisa dieksekusi: lokasi, tokoh yang hadir, dan kejadian tiap adegan jelas','Setiap adegan harus jelas lokasinya, siapa di dalamnya, dan apa yang terjadi.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000803', 'Pretest Pertemuan 3 - Mengenal Jobdesk Crew Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000803' and title='Pretest Pertemuan 3 - Mengenal Jobdesk Crew Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000803' and title='Pretest Pertemuan 3 - Mengenal Jobdesk Crew Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Penulis skenario mengubah ide menjadi…','["Naskah berisi cerita, dialog, dan deskripsi adegan yang bisa difilmkan", "Jadwal syuting harian", "Catatan kontinuitas antartake", "Rancangan pencahayaan"]','Naskah berisi cerita, dialog, dan deskripsi adegan yang bisa difilmkan','Naskah yang baik adalah cerita yang bisa dieksekusi di lokasi.',1),
('Sebelum menulis skenario, penulis biasanya menyiapkan…','["Call sheet dan anggaran", "Lined script untuk editor", "Logline dan sinopsis satu paragraf", "Moodboard kostum"]','Logline dan sinopsis satu paragraf','Logline adalah premis satu kalimat, sinopsis cerita lengkap dalam 5–8 kalimat.',2),
('Adegan film diambil tidak berurutan dan diulang dari sudut berbeda. Karena itu dibutuhkan…','["Dialog yang selalu diimprovisasi", "Catatan kontinuitas agar potongan bisa disambung dengan wajar", "Kamera yang lebih mahal", "Pemain cadangan untuk setiap adegan"]','Catatan kontinuitas agar potongan bisa disambung dengan wajar','Script supervisor memastikan gelas, posisi tangan, dan dialog konsisten antartake.',3),
('Di pra-produksi, script supervisor menyiapkan…','["Anggaran produksi", "Lembar kontinuitas dan perkiraan durasi tiap adegan", "Rancangan set dan properti", "Jadwal distribusi film"]','Lembar kontinuitas dan perkiraan durasi tiap adegan','Script supervisor membaca naskah, menyiapkan lembar kontinuitas, dan mencatat perkiraan durasi adegan.',4),
('Catatan script supervisor diserahkan kepada editor…','["Setiap malam setelah syuting", "Hanya setelah film selesai tayang", "Sebelum naskah ditulis", "Saat casting pemain"]','Setiap malam setelah syuting','Catatan kontinuitas diserahkan ke editor setiap malam.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000804', 'Posttest Pertemuan 4 - Mengenal Jobdesk Crew Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000804' and title='Posttest Pertemuan 4 - Mengenal Jobdesk Crew Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000804' and title='Posttest Pertemuan 4 - Mengenal Jobdesk Crew Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Akting dalam satu take sangat bagus, tetapi fokusnya meleset. Take itu…','["Tetap bisa dipakai tanpa masalah", "Bisa diperbaiki sepenuhnya oleh editor suara", "Tidak bisa dipakai, sebagus apa pun aktingnya", "Menjadi tanggung jawab penulis"]','Tidak bisa dipakai, sebagus apa pun aktingnya','Satu take dengan fokus meleset tidak bisa dipakai; itulah pentingnya focus puller.',1),
('Pada film pendek pelajar, peran operator kamera paling sering dirangkap oleh…','["DOP yang mengoperasikan kamera sendiri", "Penulis skenario", "Produser", "Penata rias"]','DOP yang mengoperasikan kamera sendiri','Pada kru kecil DOP biasanya juga operator kamera.',2),
('Editor menghabiskan berjam-jam hanya mencari potongan yang tepat. Penyebab yang paling mungkin adalah…','["Sutradara terlalu sering memanggil Cut", "Pemain terlalu banyak improvisasi", "Musik film belum dibuat", "Catatan take dari 2nd AC tidak rapi"]','Catatan take dari 2nd AC tidak rapi','Tanpa catatan take yang rapi editor membuang waktu mencari potongan.',3),
('Rantai laporan di departemen kamera yang benar adalah…','["DOP melapor ke 2nd AC, 2nd AC ke sutradara", "2nd AC melapor ke DOP melalui 1st AC, dan DOP melapor ke sutradara", "Operator melapor ke penulis, penulis ke DOP", "Semua melapor langsung ke pemain"]','2nd AC melapor ke DOP melalui 1st AC, dan DOP melapor ke sutradara','2nd AC melapor ke DOP melalui 1st AC; DOP melapor ke sutradara.',4),
('Di pasca-produksi, DOP mengawasi…','["Pembuatan call sheet", "Casting pemain baru", "Penulisan ulang naskah", "Color grading agar tampilan akhir sesuai rancangan visual"]','Color grading agar tampilan akhir sesuai rancangan visual','DOP menentukan gaya visual sejak pra-produksi dan mengawasi color grading di pasca-produksi.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000804', 'Pretest Pertemuan 4 - Mengenal Jobdesk Crew Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000804' and title='Pretest Pertemuan 4 - Mengenal Jobdesk Crew Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000804' and title='Pretest Pertemuan 4 - Mengenal Jobdesk Crew Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('DOP adalah singkatan dari…','["Director of Production, kepala jadwal", "Design of Props, kepala properti", "Director of Performance, pelatih aktor", "Director of Photography, kepala departemen kamera"]','Director of Photography, kepala departemen kamera','DOP juga disebut sinematografer.',1),
('Tiga jalur di bawah DOP adalah…','["Suara, kostum, dan makeup", "Penulisan, penyutradaraan, dan editing", "Kamera, listrik yang dipimpin gaffer, dan grip yang dipimpin key grip", "Produksi, distribusi, dan festival"]','Kamera, listrik yang dipimpin gaffer, dan grip yang dipimpin key grip','Di bawah DOP ada kamera, listrik, dan grip.',2),
('Operator kamera bertugas…','["Menjaga fokus dan mengganti lensa", "Memegang slate di awal take", "Menentukan anggaran kamera", "Mengoperasikan kamera secara fisik dan menjalankan gerakan kamera sesuai arahan DOP"]','Mengoperasikan kamera secara fisik dan menjalankan gerakan kamera sesuai arahan DOP','Operator menjalankan kamera, 1st AC menjaga fokus, 2nd AC memegang slate.',3),
('2nd AC mengurus antara lain…','["Rencana pencahayaan film", "Dialog dan cerita film", "Slate, catatan data take, kartu memori, dan cadangan data", "Kostum pemain"]','Slate, catatan data take, kartu memori, dan cadangan data','2nd AC memegang slate, mencatat take, dan mengurus kartu memori serta cadangan data.',4),
('Keputusan DOP memengaruhi perasaan penonton lewat…','["Harga tiket dan jadwal tayang", "Jumlah pemain dalam film", "Judul film yang dipilih", "Pilihan lensa, sudut, dan cahaya yang membuat adegan terasa tegang, hangat, atau dingin"]','Pilihan lensa, sudut, dan cahaya yang membuat adegan terasa tegang, hangat, atau dingin','Lensa, sudut, dan cahaya berbeda mengubah rasa adegan yang sama.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000805', 'Posttest Pertemuan 5 - Mengenal Jobdesk Crew Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000805' and title='Posttest Pertemuan 5 - Mengenal Jobdesk Crew Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000805' and title='Posttest Pertemuan 5 - Mengenal Jobdesk Crew Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Sebuah stand menopang kamera dan flag menahan cahaya berlebih. Keduanya adalah urusan…','["Key grip, karena menahan, membentuk, atau menopang", "Gaffer, karena dialiri listrik", "Boom operator", "Script supervisor"]','Key grip, karena menahan, membentuk, atau menopang','Kalau sesuatu menahan, membentuk, atau menopang, itu urusan grip.',1),
('Lampu besar dengan kabel panjang akan dipasang di lokasi. Sikap yang benar menurut materi adalah…','["Pasang saja demi cahaya yang bagus", "Serahkan ke pemain yang sedang kosong", "Keselamatan listrik tidak boleh dikerjakan sembarangan; jika tidak yakin aman, jangan memaksakan", "Abaikan kabel agar tidak mengganggu gambar"]','Keselamatan listrik tidak boleh dikerjakan sembarangan; jika tidak yakin aman, jangan memaksakan','Cahaya bagus tidak sebanding dengan risiko kecelakaan di lokasi.',2),
('Pada kru kecil film pelajar, gabungan peran grip dan listrik dalam satu orang disebut…','["Swing", "Runner", "Focus puller", "Line producer"]','Swing','Satu orang swing mengerjakan grip dan listrik pada kru kecil.',3),
('Gaffer menentukan lampu apa, di mana, dan dialiri daya dari mana berdasarkan…','["Naskah dialog pemain", "Jadwal distribusi film", "Moodboard kostum", "Rencana pencahayaan DOP"]','Rencana pencahayaan DOP','Gaffer menjalankan rencana pencahayaan DOP.',4),
('Key grip juga bertanggung jawab atas keselamatan…','["Rigging, yaitu pemasangan penopang dan peralatan di lokasi", "Dialog aktor", "Anggaran produksi", "Kontinuitas riasan"]','Rigging, yaitu pemasangan penopang dan peralatan di lokasi','Key grip bertanggung jawab atas keselamatan rigging.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000805', 'Pretest Pertemuan 5 - Mengenal Jobdesk Crew Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000805' and title='Pretest Pertemuan 5 - Mengenal Jobdesk Crew Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000805' and title='Pretest Pertemuan 5 - Mengenal Jobdesk Crew Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Gaffer juga disebut…','["Kepala grip dan rigging", "Chief lighting technician, kepala listrik", "Operator kamera utama", "Penata suara lokasi"]','Chief lighting technician, kepala listrik','Gaffer menjalankan rencana pencahayaan DOP dan menjaga keselamatan listrik.',1),
('Best boy electric adalah tangan kanan gaffer yang mengurus…','["Dialog pemain", "Kontinuitas kostum", "Jadwal distribusi", "Kru dan logistik peralatan listrik"]','Kru dan logistik peralatan listrik','Best boy electric mengurus kru dan logistik peralatan listrik.',2),
('Flag, net, dan difusi adalah alat untuk…','["Merekam dialog aktor", "Menulis naskah film", "Mengatur jadwal syuting", "Membentuk atau mengendalikan cahaya tanpa menjadi lampu, urusan key grip"]','Membentuk atau mengendalikan cahaya tanpa menjadi lampu, urusan key grip','Pembentuk cahaya seperti flag, net, dan difusi adalah urusan key grip.',3),
('Dolly grip bertugas…','["Memasang rel dan mendorong dolly agar gerakan kamera mendarat tepat di mark", "Menentukan lampu apa yang dipakai", "Memegang mikrofon shotgun", "Mencatat kontinuitas adegan"]','Memasang rel dan mendorong dolly agar gerakan kamera mendarat tepat di mark','Dolly grip memastikan gerakan kamera berhenti tepat di tanda.',4),
('Gaffer dan key grip sama-sama melapor kepada…','["Penulis skenario", "Pemain utama", "Editor suara", "DOP"]','DOP','Keduanya bekerja dari rancangan pencahayaan DOP.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000801', 'Posttest Pertemuan 6 - Mengenal Jobdesk Crew Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000801' and title='Posttest Pertemuan 6 - Mengenal Jobdesk Crew Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000801' and title='Posttest Pertemuan 6 - Mengenal Jobdesk Crew Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Saat take berlangsung terdengar suara AC dan kulkas menutupi dialog. Siapa yang memberi tahu kru tentang suara pengganggu itu?','["Costume supervisor", "Production sound mixer yang memantau dengan headphone", "Dolly grip", "Location manager"]','Production sound mixer yang memantau dengan headphone','Mixer memantau level dan memberi tahu kru kalau ada suara pengganggu.',1),
('Boom turun masuk ke dalam frame pada take yang aktingnya bagus. Akibatnya…','["Take yang sebenarnya bagus bisa rusak", "Suara menjadi lebih bersih", "Editor wajib memakai take itu", "Tidak ada pengaruh apa pun"]','Take yang sebenarnya bagus bisa rusak','Boom di dalam frame atau mikrofon bergerak merusak take.',2),
('Pada kru kecil, peran boom operator sering dirangkap oleh…','["Production sound mixer", "Sutradara", "Penulis", "Gaffer"]','Production sound mixer','Pada kru kecil mixer merangkap boom operator.',3),
('Setelah syuting selesai, tim suara menyerahkan kepada editor suara…','["Call sheet dan anggaran", "Moodboard dan sketsa set", "Rekaman dan sound report", "Lined script dan catatan kontinuitas"]','Rekaman dan sound report','Di pasca-produksi tim suara menyerahkan rekaman dan laporan ke editor suara.',4),
('Gambar sedikit goyang masih bisa dipotong, tetapi dialog tertutup bising hampir tidak bisa diselamatkan. Pelajaran praktisnya adalah…','["Editing bisa memperbaiki semua masalah suara", "Dialog tidak penting dalam film", "Musik keras bisa menutupi semua bising", "Suara lokasi harus bersih sejak direkam, bukan mengandalkan perbaikan di editing"]','Suara lokasi harus bersih sejak direkam, bukan mengandalkan perbaikan di editing','Suara lokasi yang buruk hampir tidak bisa diperbaiki di pasca-produksi.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000801', 'Pretest Pertemuan 6 - Mengenal Jobdesk Crew Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000801' and title='Pretest Pertemuan 6 - Mengenal Jobdesk Crew Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000801' and title='Pretest Pertemuan 6 - Mengenal Jobdesk Crew Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Departemen suara di lokasi dipimpin oleh…','["Production sound mixer, penata suara lokasi", "Boom operator", "Gaffer", "Art director"]','Production sound mixer, penata suara lokasi','Mixer memasang mikrofon, merekam dialog bersih, dan memantau level dengan headphone.',1),
('Tugas production sound mixer antara lain…','["Memasang mikrofon ke aktor, memantau level, dan membuat sound report", "Menentukan gaya visual film", "Membangun set lokasi", "Menyusun jadwal syuting"]','Memasang mikrofon ke aktor, memantau level, dan membuat sound report','Mixer juga memberi tahu kru soal suara pengganggu dan merekam room tone.',2),
('Boom operator melapor kepada…','["Production sound mixer", "Sutradara secara langsung untuk semua hal", "Gaffer", "Penulis skenario"]','Production sound mixer','Boom operator adalah tangan dan lengan mixer.',3),
('ADR adalah…','["Alat perekam dialog di lokasi", "Jadwal harian kru suara", "Suara ulang yang direkam setelah syuting, hanya dilakukan kalau terpaksa", "Mikrofon shotgun di ujung boom"]','Suara ulang yang direkam setelah syuting, hanya dilakukan kalau terpaksa','ADR jarang senatural dialog asli di lokasi.',4),
('Di pra-produksi, tim suara melakukan…','["Color grading film", "Casting pemain", "Penulisan ulang naskah", "Survei lokasi, memilih mikrofon dan recorder, serta mengujinya di lokasi"]','Survei lokasi, memilih mikrofon dan recorder, serta mengujinya di lokasi','Survei lokasi mengetahui sumber bising sebelum syuting.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000802', 'Posttest Pertemuan 7 - Mengenal Jobdesk Crew Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000802' and title='Posttest Pertemuan 7 - Mengenal Jobdesk Crew Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000802' and title='Posttest Pertemuan 7 - Mengenal Jobdesk Crew Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Production designer menentukan dunia seperti apa yang harus tercipta, sedangkan art director memastikan…','["Dialog tokoh terdengar jelas", "Jadwal syuting tidak meleset", "Dunia itu benar-benar berdiri di lokasi, dari dinding yang dicat sampai gelas di meja", "Fokus kamera selalu tajam"]','Dunia itu benar-benar berdiri di lokasi, dari dinding yang dicat sampai gelas di meja','Art director mewujudkan rancangan dunia visual di lokasi.',1),
('Adegan tokoh jatuh ke lumpur harus diulang beberapa take. Costume supervisor perlu menyiapkan…','["Mikrofon cadangan untuk aktor", "Kostum cadangan atau multiples untuk adegan kotor atau basah", "Lampu cadangan untuk set", "Naskah cadangan untuk sutradara"]','Kostum cadangan atau multiples untuk adegan kotor atau basah','Multiples disiapkan untuk adegan kotor atau basah, selain fitting dan kontinuitas kostum.',2),
('Set yang salah atau kostum yang tidak cocok dengan tokoh akan…','["Tidak pernah diperhatikan penonton", "Langsung terasa oleh penonton, meski mereka tidak bisa menjelaskan mengapa", "Membuat dialog lebih jelas", "Menghemat anggaran film"]','Langsung terasa oleh penonton, meski mereka tidak bisa menjelaskan mengapa','Penonton membaca dunia visual sebelum membaca dialog.',3),
('Sebelum hari syuting, departemen artistik sebaiknya menyiapkan…','["Hanya mengandalkan improvisasi di lokasi", "Dialog tambahan untuk tokoh", "Jadwal distribusi film", "Foto referensi, contoh warna, dan daftar properti lewat riset visual"]','Foto referensi, contoh warna, dan daftar properti lewat riset visual','Riset visual dilakukan sebelum hari syuting.',4),
('Penata kostum melapor kepada…','["Gaffer dan key grip", "Mixer dan boom operator", "Sutradara dan production designer", "Penulis dan editor"]','Sutradara dan production designer','Penata kostum bekerja mengikuti visi sutradara dan production designer.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000802', 'Pretest Pertemuan 7 - Mengenal Jobdesk Crew Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000802' and title='Pretest Pertemuan 7 - Mengenal Jobdesk Crew Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000802' and title='Pretest Pertemuan 7 - Mengenal Jobdesk Crew Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Production designer menerjemahkan naskah menjadi…','["Jadwal syuting dan call sheet", "Dunia visual: set, warna, properti, kostum, dan makeup secara keseluruhan", "Dialog dan struktur cerita", "Rekaman suara lokasi"]','Dunia visual: set, warna, properti, kostum, dan makeup secara keseluruhan','Production designer menjawab bagaimana tempat terlihat dan apa katanya tentang tokoh.',1),
('Art director bekerja di bawah…','["Gaffer", "Production sound mixer", "Production designer", "1st AC"]','Production designer','Art director membangun dan menata set di bawah arahan production designer.',2),
('Penata kostum atau costume designer bertugas…','["Merancang atau mencari pakaian setiap tokoh", "Membangun dinding set", "Merekam dialog aktor", "Menyusun anggaran produksi"]','Merancang atau mencari pakaian setiap tokoh','Pakaian adalah cerita tentang kehidupan tokoh.',3),
('Seragam kusut dan sepatu usang pada seorang tokoh memberi tahu penonton tentang…','["Kehidupan tokoh itu, bahkan sebelum ia bicara", "Jadwal syuting film", "Anggaran kostum film", "Nama sutradara film"]','Kehidupan tokoh itu, bahkan sebelum ia bicara','Kostum bercerita sebelum tokoh berbicara.',4),
('Production designer melapor ke sutradara, dan untuk urusan anggaran melapor ke…','["Boom operator", "Produser", "Editor", "Pemain utama"]','Produser','Urusan kreatif ke sutradara, anggaran ke produser.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000803', 'Posttest Pertemuan 8 - Mengenal Jobdesk Crew Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000803' and title='Posttest Pertemuan 8 - Mengenal Jobdesk Crew Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000803' and title='Posttest Pertemuan 8 - Mengenal Jobdesk Crew Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Tokoh yang sama tampil pagi hari segar dan malam hari setelah bekerja seharian. Perbedaan visual yang dijaga meliputi…','["Hanya judul adegan", "Hanya nama tokoh", "Set atau properti, kostum, serta riasan atau rambut", "Tidak perlu perbedaan apa pun"]','Set atau properti, kostum, serta riasan atau rambut','Lompatan waktu dijaga lewat set, kostum, dan riasan yang dicatat agar konsisten.',1),
('Adegan yang sama diambil berjam-jam kemudian untuk take kesepuluh. Agar riasan tetap sama, penata rias…','["Mengandalkan ingatan saja", "Mengganti riasan agar lebih segar", "Meminta pemain merias sendiri", "Memotret tampilan pemain sebagai catatan kontinuitas"]','Memotret tampilan pemain sebagai catatan kontinuitas','Foto tampilan menjadi catatan kontinuitas riasan antartake.',2),
('Penata kostum dan penata rias bekerja berdekatan karena keduanya…','["Mengurus listrik dan grip", "Memastikan tampilan pemain bercerita tentang tokoh yang sama", "Merekam suara lokasi", "Menyusun anggaran produksi"]','Memastikan tampilan pemain bercerita tentang tokoh yang sama','Keduanya melapor ke sutradara dan production designer.',3),
('Proses production design dimulai jauh sebelum syuting dengan…','["Take pertama di lokasi", "Editing dan color grading", "Penayangan perdana", "Riset visual, sketsa, dan moodboard"]','Riset visual, sketsa, dan moodboard','Riset visual dan moodboard mendahului pembangunan set.',4),
('Dari dinding set sampai garis di wajah pemain, semuanya harus…','["Terlihat semahal mungkin", "Bercerita tentang tokoh yang sama dan menjaga dunia cerita tetap konsisten", "Berbeda di setiap take", "Mengikuti selera masing-masing kru"]','Bercerita tentang tokoh yang sama dan menjaga dunia cerita tetap konsisten','Set, kostum, dan makeup bersama-sama menjaga konsistensi dunia cerita.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000803', 'Pretest Pertemuan 8 - Mengenal Jobdesk Crew Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000803' and title='Pretest Pertemuan 8 - Mengenal Jobdesk Crew Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000803' and title='Pretest Pertemuan 8 - Mengenal Jobdesk Crew Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Production design adalah pekerjaan…','["Merekam suara di lokasi", "Menyusun jadwal harian kru", "Mengarahkan akting pemain", "Merancang dunia tempat cerita tinggal"]','Merancang dunia tempat cerita tinggal','Production designer memutuskan bagaimana dunia terlihat dan apa katanya tentang tokoh.',1),
('Kamar rapi terang dan kamar penuh barang remang bercerita berbeda karena…','["Pilihan warna, tekstur, dan properti adalah naskah visual yang dibaca penonton tanpa sadar", "Penonton hanya membaca dialog", "Set tidak memengaruhi cerita", "Kamera menentukan segalanya"]','Pilihan warna, tekstur, dan properti adalah naskah visual yang dibaca penonton tanpa sadar','Dunia visual bercerita tentang tokohnya.',2),
('Production designer berkoordinasi dengan DOP agar…','["Warna set selaras dengan pencahayaan", "Dialog terdengar bersih", "Jadwal syuting tepat waktu", "Kostum tidak kotor"]','Warna set selaras dengan pencahayaan','Koordinasi set dan pencahayaan membuat tampilan selaras.',3),
('Tugas penata rias dan rambut bukan hanya membuat pemain menarik, tetapi juga…','["Menentukan jadwal syuting", "Membangun set lokasi", "Menulis dialog tokoh", "Membuat tampilan konsisten dengan tokoh dan cerita"]','Membuat tampilan konsisten dengan tokoh dan cerita','Riasan lelah, luka, atau penuaan harus sesuai tokoh dan cerita.',4),
('Riasan khusus seperti luka dan penuaan membutuhkan…','["Improvisasi penuh di lokasi", "Tanpa catatan apa pun", "Perencanaan dan uji coba sebelum hari syuting", "Hanya alat seadanya"]','Perencanaan dan uji coba sebelum hari syuting','Riasan khusus tidak bisa dikerjakan mendadak tanpa uji coba.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000804', 'Posttest Pertemuan 9 - Mengenal Jobdesk Crew Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000804' and title='Posttest Pertemuan 9 - Mengenal Jobdesk Crew Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000804' and title='Posttest Pertemuan 9 - Mengenal Jobdesk Crew Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Saat syuting lokasi batal dan alat rusak. Masalah logistik seperti ini terutama diselesaikan oleh…','["Penata rias", "Produser bersama manajemen produksi", "Focus puller", "Penulis skenario"]','Produser bersama manajemen produksi','Produser memantau anggaran dan jadwal serta menyelesaikan masalah logistik saat syuting.',1),
('Pada film pendek pelajar, executive producer, line producer, dan associate producer biasanya…','["Dirangkap satu orang", "Selalu tiga orang berbeda", "Tidak dibutuhkan sama sekali", "Dirangkap oleh pemain utama"]','Dirangkap satu orang','Semua jenis produser biasanya dirangkap satu orang pada film pelajar.',2),
('Tanpa shooting schedule, anggaran, dan call sheet, produksi berjalan berdasarkan…','["Visi sutradara saja", "Keberuntungan semata", "Naskah film saja", "Ingatan, cara paling pasti kehilangan adegan atau pemain di hari syuting"]','Ingatan, cara paling pasti kehilangan adegan atau pemain di hari syuting','Ketiga alat manajemen itu mencegah produksi bergantung pada ingatan.',3),
('Call sheet dikirim pada malam sebelumnya agar setiap departemen tahu…','["Hasil akhir editing film", "Siapa dipanggil jam berapa, adegan apa, di mana, dan apa yang harus dibawa", "Pendapatan film di bioskop", "Nama pemenang festival"]','Siapa dipanggil jam berapa, adegan apa, di mana, dan apa yang harus dibawa','Call sheet adalah alat terpenting manajemen produksi.',4),
('Di pra-produksi, produser merekrut…','["Penonton uji coba film", "Kritikus film", "Pengelola bioskop", "Sutradara dan kepala departemen atau kru kunci"]','Sutradara dan kepala departemen atau kru kunci','Produser merekrut sutradara dan kru kunci serta mengurus izin dan kontrak.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000804', 'Pretest Pertemuan 9 - Mengenal Jobdesk Crew Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000804' and title='Pretest Pertemuan 9 - Mengenal Jobdesk Crew Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000804' and title='Pretest Pertemuan 9 - Mengenal Jobdesk Crew Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Produser adalah orang yang…','["Membuat film itu ada: mencari dana, menyusun anggaran, merekrut kru, dan mengurus izin", "Mengoperasikan kamera saat take", "Menjaga fokus kamera tetap tajam", "Memegang boom microphone"]','Membuat film itu ada: mencari dana, menyusun anggaran, merekrut kru, dan mengurus izin','Produser bekerja dari sebelum syuting sampai film sampai ke penonton.',1),
('Line producer terutama mengelola…','["Anggaran harian produksi", "Riasan dan rambut pemain", "Fokus kamera saat take", "Dialog dalam naskah"]','Anggaran harian produksi','Line producer menyusun dan menjaga anggaran bersama produser.',2),
('Di pasca-produksi, produser mengawasi…','["Casting pemain baru", "Pembangunan set lokasi", "Rehearsal dengan pemain", "Penyelesaian editing serta distribusi, festival, dan penayangan"]','Penyelesaian editing serta distribusi, festival, dan penayangan','Produser mengantar film sampai ke penonton.',3),
('Produser melapor kepada…','["Boom operator", "Penyandang dana atau executive producer", "2nd AC", "Costume supervisor"]','Penyandang dana atau executive producer','Produser bertanggung jawab kepada penyandang dana.',4),
('Production management adalah pekerjaan sehari-hari yang meliputi…','["Menentukan gaya visual film", "Menyusun jadwal, mengirim call sheet, mengatur transportasi dan konsumsi", "Mengarahkan akting pemain", "Menulis naskah film"]','Menyusun jadwal, mengirim call sheet, mengatur transportasi dan konsumsi','Production management membuat semua rencana berjalan sehari-hari.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000805', 'Pretest Pertemuan 10 - Mengenal Jobdesk Crew Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000805' and title='Pretest Pertemuan 10 - Mengenal Jobdesk Crew Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000805' and title='Pretest Pertemuan 10 - Mengenal Jobdesk Crew Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Film pendek yang lebih ambisius dengan beberapa lokasi dan banyak pemain lebih realistis dengan kru…','["2 orang saja", "Selalu lebih dari 100 orang", "10–15 orang", "Tanpa kru sama sekali"]','10–15 orang','Produksi lengkap bekerja dengan 15–25 orang atau lebih, sesuai kebutuhan.',1),
('Patokan menambah peran dalam kru adalah…','["Semakin banyak kru semakin bergengsi", "Kru harus selalu berjumlah genap", "Setiap peran tambahan harus menjawab satu masalah nyata di film", "Setiap teman harus dapat peran"]','Setiap peran tambahan harus menjawab satu masalah nyata di film','Patokannya kebutuhan, bukan gengsi.',2),
('Peran yang boleh dirangkap dan standar di film independen adalah…','["Produser sekaligus sutradara", "Sutradara sekaligus editor", "DOP sekaligus operator kamera", "Script supervisor ditiadakan"]','DOP sekaligus operator kamera','DOP-operator boleh dirangkap; produser-sutradara dan sutradara-editor sebaiknya tidak.',3),
('Siklus yang diulang setiap setup pada hari syuting adalah…','["Casting, rehearsal, distribusi, festival", "Blocking, setup, rehearsal, take, cek hasil, lalu pindah setup berikutnya", "Logging, paper edit, rough cut", "Riset, treatment, presentasi"]','Blocking, setup, rehearsal, take, cek hasil, lalu pindah setup berikutnya','Siklus setup diulang sepanjang hari syuting mengikuti call sheet.',4),
('Location manager bertugas…','["Mencari lokasi, mengurus izin dan biaya, serta menjadi penghubung dengan pemilik lokasi", "Menjaga fokus kamera", "Merekam dialog aktor", "Merancang kostum tokoh"]','Mencari lokasi, mengurus izin dan biaya, serta menjadi penghubung dengan pemilik lokasi','Location manager mengurus lokasi dan perizinannya.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000301', 'Posttest Pertemuan 1 - Pembuatan Storyboard', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000301' and title='Posttest Pertemuan 1 - Pembuatan Storyboard' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000301' and title='Posttest Pertemuan 1 - Pembuatan Storyboard' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Panel storyboard digambar dalam kotak dengan rasio aspek hasil akhir. Untuk video vertikal, rasio yang dipakai adalah …','["16:9", "2.39:1", "4:3", "9:16"]','9:16','Materi menyebut 16:9 untuk layar biasa, 2.39:1 sinema lebar, dan 9:16 untuk video vertikal.',1),
('Bagi editor, storyboard berfungsi sebagai …','["daftar harga peralatan", "pengganti naskah dialog", "jadwal kehadiran kru", "peta awal urutan shot, durasi, dan transisi"]','peta awal urutan shot, durasi, dan transisi','Editor memakai storyboard sebagai peta awal tentang urutan shot, durasi, dan transisi.',2),
('Dalam contoh adegan mandi film Psycho (1960), storyboard Saul Bass terdiri dari …','["48 panel untuk adegan kurang dari satu menit dengan lebih dari 70 shot", "10 panel untuk satu shot panjang", "100 panel untuk adegan sepuluh menit", "5 panel tanpa potongan gambar"]','48 panel untuk adegan kurang dari satu menit dengan lebih dari 70 shot','Adegan mandi Psycho direncanakan dalam 48 panel dan dibangun dari lebih dari 70 shot.',3),
('Storyboard membantu menyatukan bayangan kru karena …','["skenario bisa dibayangkan berbeda oleh tiap orang, sedangkan storyboard memberi satu gambar yang sama untuk semua", "semua kru wajib menggambar dengan gaya yang sama", "storyboard hanya dibaca sutradara", "storyboard menggantikan semua rapat produksi"]','skenario bisa dibayangkan berbeda oleh tiap orang, sedangkan storyboard memberi satu gambar yang sama untuk semua','Skenario dapat dibaca sepuluh orang dengan sepuluh bayangan berbeda; storyboard menyatukannya menjadi satu gambar yang sama.',4),
('Panel storyboard yang bagus menurut materi adalah panel yang …','["paling banyak warnanya", "paling detail arsirannya", "digambar tanpa catatan apa pun", "paling jelas dibaca orang lain, bukan yang paling indah gambarnya"]','paling jelas dibaca orang lain, bukan yang paling indah gambarnya','Storyboard bukan ujian menggambar; panel yang bagus adalah yang paling jelas dibaca orang lain.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000302', 'Posttest Pertemuan 2 - Pembuatan Storyboard', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000302' and title='Posttest Pertemuan 2 - Pembuatan Storyboard' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000302' and title='Posttest Pertemuan 2 - Pembuatan Storyboard' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Dialog yang panjang dalam satu adegan paling tepat divisualkan dengan …','["satu close-up yang menahan reaksi tokoh bila itu lebih kuat daripada banyak potongan", "menghapus dialog dari catatan panel", "selalu lima shot bergantian agar tidak membosankan", "extreme long shot tanpa wajah tokoh"]','satu close-up yang menahan reaksi tokoh bila itu lebih kuat daripada banyak potongan','Satu close-up yang menahan reaksi bisa lebih kuat daripada lima potongan gambar.',1),
('Aksi tanpa dialog, seperti tokoh melipat kertas ujian pelan-pelan, sering membutuhkan …','["tanpa panel sama sekali", "satu shot saja karena tidak ada dialog", "beberapa shot untuk menunjukkan setiap langkahnya", "hanya catatan suara"]','beberapa shot untuk menunjukkan setiap langkahnya','Aksi tanpa dialog justru sering butuh beberapa shot untuk menunjukkan setiap langkah.',2),
('Jika dalam sebuah adegan kamu tidak menemukan beat sama sekali, kemungkinan besar …','["adegan itu datar dan perlu dipikirkan ulang isinya", "kamera harus selalu bergerak", "dialognya harus diperpanjang", "adegan itu sudah sempurna"]','adegan itu datar dan perlu dipikirkan ulang isinya','Tanpa beat, adegan kemungkinan datar dan perlu dipikirkan ulang.',3),
('Mengapa menggambar storyboard dari skenario yang masih berubah tidak disarankan?','["Karena perubahan skenario berarti menggambar ulang panel", "Karena beat tidak bisa ditandai", "Karena storyboard hanya boleh dibuat setelah syuting", "Karena pensil akan cepat habis"]','Karena perubahan skenario berarti menggambar ulang panel','Storyboard dari skenario yang masih berubah berarti menggambar ulang.',4),
('Empat beat adegan Dina (menatap kertas, melipat kertas, berhenti di pintu, tersenyum kecil) menjadi dasar untuk …','["empat shot atau lebih", "empat adegan berbeda lokasi", "satu shot tanpa potongan", "empat transisi fade"]','empat shot atau lebih','Empat beat itu menjadi dasar empat shot atau lebih.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000302', 'Pretest Pertemuan 2 - Pembuatan Storyboard', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000302' and title='Pretest Pertemuan 2 - Pembuatan Storyboard' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000302' and title='Pretest Pertemuan 2 - Pembuatan Storyboard' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Mengapa skenario sebaiknya dibaca dua kali sebelum menggambar storyboard?','["Supaya storyboard selesai dua kali lebih cepat", "Bacaan pertama untuk menghafal dialog, kedua untuk memilih aktor", "Agar bisa menggambar tanpa membaca akhir cerita", "Bacaan pertama untuk cerita, bacaan kedua dengan pensil untuk menandai batas adegan dan beat"]','Bacaan pertama untuk cerita, bacaan kedua dengan pensil untuk menandai batas adegan dan beat','Materi: baca pertama untuk cerita, kedua dengan pensil untuk menandai batas adegan dan beat.',1),
('Perubahan dari ruang kelas pagi hari ke gerbang sekolah siang hari menandakan …','["transisi dissolve yang wajib dipakai", "awal adegan baru karena lokasi dan waktu berubah", "beat terakhir adegan yang sama", "shot sisipan dengan huruf"]','awal adegan baru karena lokasi dan waktu berubah','Adegan baru dimulai setiap kali tokoh berpindah tempat atau waktu berganti.',2),
('Dalam contoh adegan Dina di ruang kelas, momen ia berhenti di pintu dan menoleh ke papan tulis termasuk …','["camera direction", "beat, karena ada perubahan momen dalam adegan", "dialog yang terdengar", "batas adegan baru"]','beat, karena ada perubahan momen dalam adegan','Beat adalah momen ketika sesuatu berubah, misalnya tokoh berhenti dan menoleh.',3),
('Dalam storyboard, apa yang terlihat dan apa yang terdengar sebaiknya …','["dihapus salah satunya", "hanya ditulis suaranya saja", "dipisah: gambar di panel, suara di catatan bawah", "dicampur semua di dalam gambar"]','dipisah: gambar di panel, suara di catatan bawah','Storyboard memisah yang terlihat (gambar panel) dari yang terdengar (catatan bawah).',4),
('Membaca skenario dengan mata kamera berarti menanyakan pada setiap baris …','["siapa aktor termahal untuk adegan ini", "apa yang dilihat penonton, dari mana kamera melihatnya, dan berapa lama gambar bertahan", "berapa biaya lokasi adegan ini", "apakah dialognya bisa dihafal aktor"]','apa yang dilihat penonton, dari mana kamera melihatnya, dan berapa lama gambar bertahan','Tiga pertanyaan mata kamera: apa yang dilihat penonton, dari mana kamera melihat, berapa lama gambar bertahan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000303', 'Posttest Pertemuan 3 - Pembuatan Storyboard', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000303' and title='Posttest Pertemuan 3 - Pembuatan Storyboard' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000303' and title='Posttest Pertemuan 3 - Pembuatan Storyboard' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Urutan variasi shot yang disarankan dalam satu adegan adalah …','["buka dengan shot lebar, masuk ke medium saat dialog, simpan close-up untuk puncak emosi", "close-up di setiap dialog tanpa kecuali", "mulai close-up, lalu semua medium shot", "semua shot lebar sampai akhir"]','buka dengan shot lebar, masuk ke medium saat dialog, simpan close-up untuk puncak emosi','Buka lebar agar penonton tahu tempat, medium untuk dialog, close-up untuk emosi memuncak.',1),
('Adegan yang seluruhnya medium shot dari eye level terasa datar seperti rekaman CCTV karena …','["eye level dilarang dalam film cerita", "dialognya pasti terlalu panjang", "medium shot selalu salah dipakai", "tidak ada perubahan jarak dan sudut yang menuntun perasaan penonton"]','tidak ada perubahan jarak dan sudut yang menuntun perasaan penonton','Tanpa perubahan jarak dan sudut, perasaan penonton tidak dituntun.',2),
('Close-up paling tepat dipakai ketika …','["jarak antar tokoh harus ditunjukkan", "lokasi adalah informasi utama", "penonton belum tahu tempat adegan", "reaksi tokoh lebih penting daripada tempatnya berada"]','reaksi tokoh lebih penting daripada tempatnya berada','Close-up dipakai saat reaksi tokoh lebih penting daripada tempatnya.',3),
('Dalam contoh Rani Terlambat, ECU jarum jam pukul 07.01 dipakai karena …','["wajah Rani harus disembunyikan", "detail kecil itulah sumber masalahnya", "gerbang harus terlihat besar", "dialog Rani paling penting di shot itu"]','detail kecil itulah sumber masalahnya','Detail jarum jam adalah sumber masalah, sehingga ditampilkan dalam ECU.',4),
('Shot MS low angle Rani menengadah ke gerbang bertujuan membuat gerbang terasa …','["sejajar dan netral", "jauh dan tidak penting", "besar dan mengintimidasi", "kecil dan ramah"]','besar dan mengintimidasi','Low angle membuat subjek di atas kamera terasa besar dan mengintimidasi.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000303', 'Pretest Pertemuan 3 - Pembuatan Storyboard', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000303' and title='Pretest Pertemuan 3 - Pembuatan Storyboard' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000303' and title='Pretest Pertemuan 3 - Pembuatan Storyboard' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Medium shot (MS) menampilkan tokoh …','["dari pinggang ke atas", "hanya detail kecil seperti mata", "seluruh tubuh beserta lingkungan luas", "hanya wajah secara penuh"]','dari pinggang ke atas','MS memotong tubuh dari pinggang ke atas.',1),
('Close-up (CU) terutama menampilkan …','["wajah tokoh", "seluruh tubuh tokoh", "detail jarum jam saja", "lingkungan luas di sekitar tokoh"]','wajah tokoh','CU menampilkan wajah tokoh.',2),
('Angle eye level terasa netral karena …','["kamera selalu bergerak", "kamera memandang dari atas", "kamera memandang dari bawah", "kamera sejajar dengan mata tokoh"]','kamera sejajar dengan mata tokoh','Eye level berarti kamera sejajar mata tokoh sehingga terasa netral.',3),
('High angle membuat tokoh terasa …','["lebih dekat secara emosi saja", "kecil atau tak berdaya", "berkuasa dan mengancam", "sejajar dan netral"]','kecil atau tak berdaya','Kamera tinggi memandang ke bawah membuat tokoh terasa kecil atau tak berdaya.',4),
('Extreme close-up (ECU) cocok untuk menampilkan …','["dua tokoh dalam satu frame lebar", "lokasi adegan secara keseluruhan", "seluruh gerbang sekolah", "detail kecil seperti mata atau jarum jam"]','detail kecil seperti mata atau jarum jam','ECU hanya menunjukkan detail kecil seperti mata atau jarum jam.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000304', 'Posttest Pertemuan 4 - Pembuatan Storyboard', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000304' and title='Posttest Pertemuan 4 - Pembuatan Storyboard' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000304' and title='Posttest Pertemuan 4 - Pembuatan Storyboard' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Panel contoh Adegan 2 Shot 3 memuat durasi dan transisi berupa …','["10 detik, FADE OUT", "4 detik, CUT ke Shot 4", "durasi tidak perlu ditulis", "2 detik tanpa transisi"]','4 detik, CUT ke Shot 4','Contoh panel menulis durasi 4 detik dan transisi CUT ke Shot 4.',1),
('Gambar panel boleh kasar asalkan yang jelas adalah …','["warna pakaian tokoh", "detail wajah tokoh", "komposisi: posisi tokoh, arah pandangnya, dan garis horizon", "arsiran latar yang rumit"]','komposisi: posisi tokoh, arah pandangnya, dan garis horizon','Yang wajib jelas adalah komposisi, bukan keindahan gambar.',2),
('Cara menguji panelmu sudah jelas adalah …','["meminta teman menceritakan kembali shot itu hanya dari panel, tanpa penjelasan lisan", "membandingkan dengan poster film", "menanyakan apakah gambarmu indah", "menghitung jumlah warna panel"]','meminta teman menceritakan kembali shot itu hanya dari panel, tanpa penjelasan lisan','Uji panel: teman bisa menceritakan kembali shot hanya dari panelmu.',3),
('Panah horizontal di tepi bawah kotak pada contoh panel Rani menandai …','["transisi dissolve", "arah pandang Rani", "Rani berlari ke kanan", "gerakan kamera pan kanan mengikuti langkahnya"]','gerakan kamera pan kanan mengikuti langkahnya','Panah di tepi frame menandai gerakan kamera, dalam contoh pan kanan.',4),
('Thumbnail dibuat sebanyak …','["20 frame tanpa kotak", "4 sampai 6 frame per halaman seukuran kartu nama", "hanya satu frame untuk seluruh film", "satu frame sebesar poster per halaman"]','4 sampai 6 frame per halaman seukuran kartu nama','Thumbnail adalah sketsa sekecil kartu nama, 4 sampai 6 frame per halaman.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000304', 'Pretest Pertemuan 4 - Pembuatan Storyboard', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000304' and title='Pretest Pertemuan 4 - Pembuatan Storyboard' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000304' and title='Pretest Pertemuan 4 - Pembuatan Storyboard' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Nomor shot pada panel ditulis sebagai …','["nomor halaman buku saja", "nomor adegan ditambah nomor shot di dalamnya, misalnya Adegan 2, Shot 3", "nama aktor dalam shot", "tanggal menggambar panel"]','nomor adegan ditambah nomor shot di dalamnya, misalnya Adegan 2, Shot 3','Nomor shot adalah nomor adegan ditambah nomor shot di dalamnya.',1),
('Ukuran oval kepala pada sketsa panel menentukan …','["shot size", "angle kamera", "durasi shot", "transisi berikutnya"]','shot size','Kepala digambar sebagai oval dan ukuran oval menentukan shot size.',2),
('Thumbnail storyboard digambar cepat sekitar 30 detik per frame untuk …','["menguji apakah komposisi terbaca dengan cepat", "menilai keindahan gambar", "menggantikan panel final selamanya", "menghafal dialog adegan"]','menguji apakah komposisi terbaca dengan cepat','Jika komposisi tidak terbaca dalam 30 detik, ia tidak akan terbaca dalam ukuran besar.',3),
('Garis horizon digambar lebih dulu karena garis itu menentukan …','["isi dialog tokoh", "tinggi kamera dan perspektif seluruh gambar", "nama lokasi adegan", "warna kostum tokoh"]','tinggi kamera dan perspektif seluruh gambar','Garis horizon menentukan tinggi kamera dan perspektif sebelum apa pun digambar.',4),
('Jika ada bagian panel yang hanya kamu yang paham, yang harus dilakukan adalah …','["menghapus panel itu", "menggambar ulang dengan warna", "membiarkannya karena storyboard untuk diri sendiri", "memberi label atau tulisan penjelasan pada panel"]','memberi label atau tulisan penjelasan pada panel','Storyboard dibaca orang lain, jadi beri label pada yang tidak jelas.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000305', 'Posttest Pertemuan 5 - Pembuatan Storyboard', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000305' and title='Posttest Pertemuan 5 - Pembuatan Storyboard' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000305' and title='Posttest Pertemuan 5 - Pembuatan Storyboard' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Pada shot siswa berjalan di koridor dengan kamera tracking menyamping, panah lateral panjang di tepi bawah frame diberi label …','["TRUCK R", "PAN R", "ZOOM", "TILT D"]','TRUCK R','Tracking menyamping ditandai panah lateral di tepi bawah dengan label TRUCK R.',1),
('Siswa berhenti lalu kamera push-in ke wajahnya. Tanda yang muncul adalah …','["panah melengkung crane", "panah tokoh menempel di tubuh siswa", "tidak ada tanda apa pun", "panah sudut ke dalam di sudut-sudut frame, tanpa panah tokoh"]','panah sudut ke dalam di sudut-sudut frame, tanpa panah tokoh','Push-in ditandai panah sudut ke dalam; tokoh diam sehingga panah tokoh hilang.',2),
('Jika ingin mendekati emosi tokoh dengan ruang yang ikut berubah, pilihan yang disarankan materi adalah …','["zoom, karena kamera diam", "dolly-in, karena kamera benar-benar bergerak mendekat", "tilt, karena kamera menengadah", "pan, karena kamera berputar"]','dolly-in, karena kamera benar-benar bergerak mendekat','Dolly menggerakkan kamera sehingga ruang berubah; untuk mendekat lebih baik dolly daripada zoom.',3),
('Setiap panah pergerakan harus menjawab empat pertanyaan, yaitu …','["apa yang bergerak, ke arah mana, sejauh apa, dan kapan terjadinya", "berapa durasinya, apa dialognya, siapa editornya, apa transisinya", "apa warnanya, apa lensanya, apa cahayanya, apa suaranya", "siapa aktornya, apa kostumnya, di mana lokasinya, kapan syutingnya"]','apa yang bergerak, ke arah mana, sejauh apa, dan kapan terjadinya','Panah menjawab apa yang bergerak, ke mana, sejauh apa, dan kapan.',4),
('Tilt dipakai terutama untuk …','["mendekati wajah tokoh", "mengikuti tokoh berjalan menyamping", "menunjukkan ketinggian dengan kamera menengadah atau menunduk di tempat", "membuka skala dari atas crane"]','menunjukkan ketinggian dengan kamera menengadah atau menunduk di tempat','Tilt adalah kamera menengadah atau menunduk di tempat untuk menunjukkan tinggi.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000305', 'Pretest Pertemuan 5 - Pembuatan Storyboard', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000305' and title='Pretest Pertemuan 5 - Pembuatan Storyboard' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000305' and title='Pretest Pertemuan 5 - Pembuatan Storyboard' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Komposisi panel adalah …','["daftar peralatan kamera", "susunan segala sesuatu di dalam frame: posisi tokoh, arah pandang, dan garis horizon", "jadwal pengambilan gambar", "urutan dialog dalam adegan"]','susunan segala sesuatu di dalam frame: posisi tokoh, arah pandang, dan garis horizon','Komposisi adalah susunan di dalam frame, fondasinya posisi tokoh, arah pandang, dan garis horizon.',1),
('Gerakan kamera pan berarti …','["kamera naik dengan crane", "kamera maju mendekati tokoh", "lensa berubah sementara kamera diam", "kamera berputar kiri-kanan di tempat"]','kamera berputar kiri-kanan di tempat','Pan adalah kamera berputar kiri-kanan di tempat.',2),
('Gerakan crane ditandai dengan …','["panah empat sudut dan label Z", "panah vertikal label TILT", "panah melengkung dan label CRANE UP atau DOWN", "tanpa panah sama sekali"]','panah melengkung dan label CRANE UP atau DOWN','Crane ditandai panah melengkung dengan label CRANE UP atau DOWN.',3),
('Zoom ditandai dengan panah empat sudut dan label …','["PAN R", "TILT U", "Z", "TRUCK R"]','Z','Zoom memakai panah empat sudut dan label Z.',4),
('Tokoh yang menatap langsung ke arah kamera menciptakan kesan …','["konfrontasi dengan penonton", "penasaran tentang yang ia lihat di luar frame", "tokoh tidak sadar kamera", "netral tanpa makna"]','konfrontasi dengan penonton','Tatapan langsung ke kamera menciptakan konfrontasi.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000301', 'Posttest Pertemuan 6 - Pembuatan Storyboard', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000301' and title='Posttest Pertemuan 6 - Pembuatan Storyboard' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000301' and title='Posttest Pertemuan 6 - Pembuatan Storyboard' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Dissolve atau wipe yang dipakai di setiap sambungan akan …','["kehilangan maknanya, seperti tanda seru di setiap kalimat", "membuat film terasa lebih profesional", "mempercepat durasi adegan", "menggantikan kebutuhan continuity"]','kehilangan maknanya, seperti tanda seru di setiap kalimat','Transisi khusus di setiap sambungan kehilangan makna.',1),
('Gerakan kamera dan transisi yang baik harus …','["selalu berbeda di setiap shot demi variasi", "dipakai sebanyak mungkin", "punya alasan cerita: mengikuti emosi/aksi atau menandai perubahan waktu/babak", "ditentukan setelah film selesai"]','punya alasan cerita: mengikuti emosi/aksi atau menandai perubahan waktu/babak','Camera direction dan transisi harus punya alasan cerita.',2),
('Urutan panel Rani berlari keluar ke kanan lalu masuk dari kiri tetap berlari ke kanan menunjukkan …','["shot size yang berubah", "transisi fade yang benar", "screen direction terjaga", "continuity benda dilanggar"]','screen direction terjaga','Arah gerak konsisten dari panel 1 ke panel 2 sehingga screen direction terjaga.',3),
('Tokoh yang berdiri di sisi kiri frame lalu tiba-tiba di sisi kanan tanpa alasan melanggar …','["continuity posisi antar shot", "aturan thumbnail", "penulisan dialog", "rasio aspek panel"]','continuity posisi antar shot','Perpindahan sisi frame tanpa alasan melanggar kesinambungan posisi.',4),
('Label PAN R di samping panah di tepi frame berguna agar …','["dialog lebih mudah dihafal", "panel terlihat lebih ramai", "jenis dan arah gerakan kamera tidak bisa ditebak-tebak", "durasi shot bertambah"]','jenis dan arah gerakan kamera tidak bisa ditebak-tebak','Panah menunjukkan arah, label menunjukkan jenis gerakan, sehingga tidak ambigu.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000301', 'Pretest Pertemuan 6 - Pembuatan Storyboard', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000301' and title='Pretest Pertemuan 6 - Pembuatan Storyboard' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000301' and title='Pretest Pertemuan 6 - Pembuatan Storyboard' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Camera direction adalah …','["urutan dialog dalam adegan", "instruksi tertulis di panel tentang apa yang dilakukan kamera selama shot berlangsung", "arah pandang aktor ke kamera", "posisi editor saat memotong gambar"]','instruksi tertulis di panel tentang apa yang dilakukan kamera selama shot berlangsung','Camera direction adalah instruksi tertulis tentang gerakan kamera selama shot.',1),
('Gelas yang dipegang tangan kanan tokoh di satu shot tidak boleh tiba-tiba di tangan kiri di shot berikutnya karena melanggar …','["penomoran shot sisipan", "komposisi thumbnail", "kesinambungan benda dan posisi antar shot", "aturan rasio aspek"]','kesinambungan benda dan posisi antar shot','Itu pelanggaran continuity benda dan posisi antar shot.',2),
('Transisi default antar shot yang dianggap editor bila tidak ditulis adalah …','["WIPE", "FADE OUT", "CUT", "DISSOLVE"]','CUT','Cut adalah default; tanpa alasan lain tulis CUT atau tidak usah menulis apa-apa.',3),
('Fade in dan fade out dipakai untuk …','["menunjukkan detail benda", "menandai tokoh berjalan ke kanan", "membuka atau menutup adegan, babak, atau film dari/ke hitam", "mengganti semua cut"]','membuka atau menutup adegan, babak, atau film dari/ke hitam','Fade membuka atau menutup adegan, babak, atau film.',4),
('Wipe adalah transisi ketika …','["gambar menghilang ke hitam", "shot baru mendorong shot lama keluar, bergaya lama atau komik", "dua gambar melebur perlahan", "kamera berputar di tempat"]','shot baru mendorong shot lama keluar, bergaya lama atau komik','Wipe berarti shot baru mendorong shot lama keluar.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000302', 'Posttest Pertemuan 7 - Pembuatan Storyboard', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000302' and title='Posttest Pertemuan 7 - Pembuatan Storyboard' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000302' and title='Posttest Pertemuan 7 - Pembuatan Storyboard' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Total durasi enam shot contoh adegan Rani Terlambat adalah …','["60 detik", "10 detik", "19 detik", "30 detik"]','19 detik','Durasi shot contoh berjumlah 3+4+4+3+2+3 = 19 detik.',1),
('Adegan 1 menit dengan shot berdurasi 3 sampai 5 detik biasanya membutuhkan …','["40 panel lebih", "12 sampai 20 panel", "6 panel persis", "3 sampai 4 panel"]','12 sampai 20 panel','Adegan 1 menit dengan shot 3-5 detik membutuhkan 12 sampai 20 panel.',2),
('Shot gerbang sekolah dari tiga adegan berbeda sebaiknya diambil …','["sesuai urutan cerita meski beda hari", "hanya satu shot saja", "berbarengan dalam satu sesi pagi karena lokasi dan cahayanya sama", "paling akhir setelah editing"]','berbarengan dalam satu sesi pagi karena lokasi dan cahayanya sama','Breakdown mengelompokkan berdasarkan lokasi dan cahaya yang sama agar efisien.',3),
('Jika total durasi shot list jauh dari target durasi adegan, itu tanda …','["shot list sudah pasti benar", "dialog harus dihapus semua", "panel harus diwarnai", "adegan terlalu padat atau shot terlalu lama dan akan membosankan"]','adegan terlalu padat atau shot terlalu lama dan akan membosankan','Total yang jauh dari target menandakan adegan terlalu padat atau shot terlalu lama.',4),
('Shot list menjadi bahasa bersama kru karena …','["semua orang membaca daftar yang sama tentang apa yang harus diambil", "daftar itu berubah setiap jam", "hanya sutradara yang boleh membacanya", "kru tidak perlu tahu shot yang diambil"]','semua orang membaca daftar yang sama tentang apa yang harus diambil','Shot list adalah bahasa bersama: semua membaca daftar yang sama.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000302', 'Pretest Pertemuan 7 - Pembuatan Storyboard', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000302' and title='Pretest Pertemuan 7 - Pembuatan Storyboard' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000302' and title='Pretest Pertemuan 7 - Pembuatan Storyboard' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Shot list ditulis …','["sebelum satu panel pun digambar", "setelah syuting selesai", "hanya untuk adegan terakhir", "setelah editing selesai"]','sebelum satu panel pun digambar','Shot list adalah daftar shot yang ditulis sebelum menggambar panel.',1),
('Untuk film pendek sekolah, jumlah baris shot list yang cukup adalah …','["sebanyak dialog dalam naskah", "1 sampai 2 baris", "50 sampai 60 baris", "8 sampai 12 baris"]','8 sampai 12 baris','Untuk film pendek sekolah, 8 sampai 12 baris sudah cukup.',2),
('Durasi pada shot list penting karena jumlahnya harus …','["lebih lama dari adegan sebenarnya", "mendekati durasi adegan di layar", "selalu tepat 60 detik", "tidak berhubungan dengan adegan"]','mendekati durasi adegan di layar','Total durasi shot harus mendekati durasi adegan di layar.',3),
('Shooting breakdown juga mencatat kebutuhan setiap shot berupa …','["judul film berikutnya", "harga tiket penonton", "aktor, properti, kostum, dan peralatan", "nama penonton pertama"]','aktor, properti, kostum, dan peralatan','Breakdown mencatat aktor, properti, kostum, dan peralatan agar tidak ada yang tertinggal.',4),
('Nomor shot yang sama dipakai di shot list, storyboard, dan …','["sampul naskah saja", "tiket bioskop", "poster film", "slate kamera di lokasi"]','slate kamera di lokasi','Nomor yang sama dipakai di shot list, storyboard, dan slate kamera.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000303', 'Posttest Pertemuan 8 - Pembuatan Storyboard', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000303' and title='Posttest Pertemuan 8 - Pembuatan Storyboard' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000303' and title='Posttest Pertemuan 8 - Pembuatan Storyboard' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Sutradara meminta satu shot diubah pada storyboard digital. Keuntungannya adalah …','["seluruh storyboard harus dibuat ulang", "perubahan tidak bisa dilakukan", "cukup menggeser atau menggambar ulang satu panel, bukan seluruh halaman", "panel lain ikut terhapus"]','cukup menggeser atau menggambar ulang satu panel, bukan seluruh halaman','Revisi digital murah: ubah satu panel tanpa menggambar ulang seluruh halaman.',1),
('Berbagi storyboard digital secara instan memastikan …','["kru tidak perlu membaca storyboard", "file hanya bisa dibuka sutradara", "seluruh kru membaca versi terbaru yang sama lewat ponsel", "setiap kru punya versi berbeda"]','seluruh kru membaca versi terbaru yang sama lewat ponsel','File dikirim ke seluruh kru dan semua membaca versi terbaru yang sama.',2),
('Panel digital bisa diimpor ke CapCut atau DaVinci Resolve untuk …','["dicetak menjadi poster", "dihapus catatannya", "diganti dialognya oleh aplikasi", "diatur durasinya dan ditambah suara sementara menjadi animatic"]','diatur durasinya dan ditambah suara sementara menjadi animatic','Panel diimpor, diatur durasi, ditambah suara sementara sehingga ritmenya bisa diuji sebagai animatic.',3),
('Hal yang tidak digantikan aplikasi storyboard adalah …','["kemampuan mengirim file", "keputusan cerita: shot size, angle, dan urutan shot tetap ditentukan pembuatnya", "kemampuan memberi warna", "kemampuan menggeser panel"]','keputusan cerita: shot size, angle, dan urutan shot tetap ditentukan pembuatnya','Aplikasi tidak menggantikan keputusan cerita pembuat storyboard.',4),
('Langkah pertama alur kerja contoh memindahkan panel kertas ke digital adalah …','["menambah suara sementara", "mengirim file ke kru", "menghapus panel kertas", "memfoto panel kertas dengan ponsel"]','memfoto panel kertas dengan ponsel','Alur contoh dimulai dengan memfoto keenam panel kertas.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000303', 'Pretest Pertemuan 8 - Pembuatan Storyboard', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000303' and title='Pretest Pertemuan 8 - Pembuatan Storyboard' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000303' and title='Pretest Pertemuan 8 - Pembuatan Storyboard' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Isi storyboard digital dibandingkan storyboard kertas adalah …','["lebih sedikit karena tanpa catatan", "berbeda karena panel mewakili satu adegan", "sama persis: satu panel satu shot lengkap dengan catatannya", "hanya gambar tanpa nomor shot"]','sama persis: satu panel satu shot lengkap dengan catatannya','Isinya sama; yang berubah cara membuat dan mengubahnya.',1),
('Aplikasi Canva dalam materi cocok dipakai untuk …','["mengganti keputusan shot size", "menyusun panel yang sudah digambar menjadi lembar storyboard yang rapi", "mengedit suara film", "merekam dialog aktor"]','menyusun panel yang sudah digambar menjadi lembar storyboard yang rapi','Canva cocok menyusun panel menjadi lembar rapi yang mudah dibagikan.',2),
('Procreate menurut catatan materi …','["gratis di semua HP Android", "aplikasi khusus storyboard gratis", "hanya untuk presentasi", "berbayar dan hanya ada di iPad"]','berbayar dan hanya ada di iPad','Procreate berbayar dan hanya di iPad; Storyboarder dan MediBang gratis.',3),
('Aplikasi gambar umum seperti MediBang memberi kebebasan menggambar detail, tetapi …','["hanya bisa hitam putih", "panel otomatis menjadi animatic", "tidak bisa menyimpan gambar", "tata letak panel dan catatan harus diatur sendiri"]','tata letak panel dan catatan harus diatur sendiri','Pada aplikasi gambar umum, tata letak panel dan catatan diatur sendiri.',4),
('Panel digital tetap harus digambar dalam …','["format vertikal selalu", "rasio aspek hasil akhir", "rasio bebas setiap panel", "ukuran poster"]','rasio aspek hasil akhir','Panel digital tetap memakai rasio aspek hasil akhir.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000304', 'Posttest Pertemuan 9 - Pembuatan Storyboard', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000304' and title='Posttest Pertemuan 9 - Pembuatan Storyboard' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000304' and title='Posttest Pertemuan 9 - Pembuatan Storyboard' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Pada contoh adegan Dina, shot 4 memakai gerakan truck untuk …','["mengikuti Dina berdiri dan berjalan ke pintu", "menunjukkan jarum jam", "menutup adegan dengan fade", "memperlihatkan papan tulis saja"]','mengikuti Dina berdiri dan berjalan ke pintu','Shot 4 MS Dina berjalan ke pintu dengan truck mengikuti.',1),
('Shot terakhir contoh adegan Dina ditutup dengan …','["ELS gerbang sekolah", "ECU kertas ujian", "WIPE ke adegan lain", "CU Dina tersenyum kecil lalu FADE OUT"]','CU Dina tersenyum kecil lalu FADE OUT','Shot 6 adalah CU senyum kecil Dina lalu FADE OUT menutup adegan.',2),
('Pemeriksaan screen direction dalam praktik memastikan …','["tokoh yang keluar frame ke kanan masuk lagi dari kiri", "dialog terdengar jelas", "semua tokoh menatap kamera", "panel berwarna rapi"]','tokoh yang keluar frame ke kanan masuk lagi dari kiri','Periksa screen direction agar arah gerak tokoh konsisten.',3),
('Pemeriksaan terakhir kejelasan storyboard dilakukan dengan …','["memastikan gambar paling indah", "menanyakan harga aplikasi", "memberikannya kepada teman dan meminta ia menceritakan adegan hanya dari panel", "menghitung jumlah panel saja"]','memberikannya kepada teman dan meminta ia menceritakan adegan hanya dari panel','Teman menceritakan adegan hanya dari panel; jika bisa, storyboard bekerja.',4),
('Close-up pada contoh adegan Dina disimpan untuk …','["menunjukkan seluruh ruang kelas", "momen emosi, seperti menatap kertas dan tersenyum kecil", "menunjukkan jarak antar tokoh", "membuka adegan"]','momen emosi, seperti menatap kertas dan tersenyum kecil','Close-up disimpan untuk emosi memuncak.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000304', 'Pretest Pertemuan 9 - Pembuatan Storyboard', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000304' and title='Pretest Pertemuan 9 - Pembuatan Storyboard' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000304' and title='Pretest Pertemuan 9 - Pembuatan Storyboard' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Urutan empat langkah praktik storyboard adalah …','["buat shot list, periksa, tandai beat, gambar panel", "tandai beat, buat shot list 6 baris, gambar 6 panel, lalu periksa hasil", "gambar panel, tandai beat, periksa, buat shot list", "periksa hasil, gambar panel, buat shot list, tandai beat"]','tandai beat, buat shot list 6 baris, gambar 6 panel, lalu periksa hasil','Empat langkah: tandai beat, shot list 6 baris, gambar 6 panel, periksa.',1),
('Dalam praktik ini, satu panel mewakili …','["satu adegan penuh", "seluruh dialog adegan", "dua shot sekaligus", "satu shot, bukan dua shot dalam satu kotak"]','satu shot, bukan dua shot dalam satu kotak','Satu panel mewakili satu shot; jangan menggambar dua shot dalam satu kotak.',2),
('Shot list praktik wajib memiliki variasi dan …','["tanpa shot lebar pembuka", "semua close-up", "minimal satu gerakan kamera agar adegan tidak kaku", "semua shot statis"]','minimal satu gerakan kamera agar adegan tidak kaku','Pastikan variasi shot dan minimal satu gerakan kamera.',3),
('Total durasi 6 panel praktik harus berjumlah …','["20 sampai 30 detik", "5 sampai 10 detik", "bebas tanpa dijumlahkan", "60 sampai 90 detik"]','20 sampai 30 detik','Total durasi harus 20 sampai 30 detik sesuai adegan di layar.',4),
('Hasil praktik storyboard disimpan dalam folder bernama …','["Film_Selesai", "Storyboard_Nama", "Course_Terakhir", "Panel_Acak"]','Storyboard_Nama','Hasil disimpan dalam folder Storyboard_Nama.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000305', 'Pretest Pertemuan 10 - Pembuatan Storyboard', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000305' and title='Pretest Pertemuan 10 - Pembuatan Storyboard' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000305' and title='Pretest Pertemuan 10 - Pembuatan Storyboard' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Panel presentasi storyboard dibaca …','["dari kiri ke kanan, baris atas dulu lalu baris bawah, seperti membaca komik", "hanya panel terakhir", "acak sesuai keinginan pembaca", "dari bawah ke atas"]','dari kiri ke kanan, baris atas dulu lalu baris bawah, seperti membaca komik','Panel disusun berurutan dan dibaca kiri ke kanan, baris atas lalu bawah.',1),
('Kepala setiap halaman presentasi storyboard berisi …','["daftar aktor saja", "nama penonton dan harga tiket", "tanggal lahir pembuat", "judul produksi, nomor adegan, nomor halaman, dan slugline adegan"]','judul produksi, nomor adegan, nomor halaman, dan slugline adegan','Kepala halaman: judul produksi, nomor adegan, nomor halaman, slugline.',2),
('Untuk video vertikal, panel presentasi dibuat …','["satu panel per halaman selalu", "sempit rasio 9:16, disusun 4 sampai 5 panel per baris", "kotak 1:1 tanpa catatan", "lebar 16:9, 6 panel per halaman lanskap"]','sempit rasio 9:16, disusun 4 sampai 5 panel per baris','Video vertikal memakai panel 9:16, 4-5 panel per baris.',3),
('Pertanyaan pendengar seperti "ini siapa?" saat presentasi berarti …','["pendengar harus dikeluarkan", "presentasi gagal total", "storyboard harus dibuang", "informasi bahwa ada panel yang belum jelas dan perlu dicatat"]','informasi bahwa ada panel yang belum jelas dan perlu dicatat','Pertanyaan pendengar adalah informasi panel mana yang belum jelas.',4),
('Skor evaluasi 13 sampai 15 berarti …','["storyboard harus digambar ulang semua", "siap lanjut ke Course 4", "ulangi satu latihan minggu", "perbaiki satu kriteria terlemah"]','siap lanjut ke Course 4','Skor 13-15 berarti siap lanjut; 10-12 perbaiki kriteria terlemah; di bawah 10 ulangi latihan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000201', 'Posttest Pertemuan 1 - Penulisan Skenario', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000201' and title='Posttest Pertemuan 1 - Penulisan Skenario' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000201' and title='Posttest Pertemuan 1 - Penulisan Skenario' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('"HP rusak yang masih berdering setiap jam 7 malam" adalah contoh ide cerita. Kedudukan ide dalam penulisan skenario adalah...','["Benih cerita; ia belum menjadi cerita itu sendiri", "Pesan atau pertanyaan besar di balik cerita", "Cerita lengkap yang siap difilmkan", "Pertanyaan yang hanya terjawab di klimaks"]','Benih cerita; ia belum menjadi cerita itu sendiri','Ide adalah benihnya dan belum menjadi cerita; tema adalah pesannya, premis adalah cerita dalam satu kalimat.',1),
('Seorang penulis berkata filmnya bercerita "tentang keberanian memakai suara sendiri". Pernyataan itu menunjukkan unsur...','["Tema, pesan atau pertanyaan besar yang hidup di balik kejadian", "Klimaks, karena memutuskan konflik utama", "Logline, karena menjual cerita dalam satu kalimat", "Premis, karena menyebut tokoh dan halangannya"]','Tema, pesan atau pertanyaan besar yang hidup di balik kejadian','Tema adalah apa yang ingin dikatakan penulis lewat cerita; satu ide bisa melahirkan banyak tema.',2),
('Premis "Seorang siswi pendiam ingin memenangkan lomba pidato" terasa belum lengkap karena tidak menyebut...','["Apa yang menghalangi tokoh mencapai tujuannya", "Jumlah penonton lomba pidato itu", "Nama sekolah tempat tokoh belajar", "Warna seragam yang dipakai tokoh"]','Apa yang menghalangi tokoh mencapai tujuannya','Premis menjawab tiga hal dalam satu kalimat: siapa tokohnya, apa yang ia inginkan, dan apa yang menghalanginya.',3),
('Jika premis ceritamu tidak bisa diringkas menjadi satu kalimat, kesimpulan yang benar adalah...','["Kamu harus langsung menulis dialognya agar jelas", "Ceritamu terlalu bagus untuk diringkas", "Premis memang tidak pernah bisa satu kalimat", "Ceritamu belum jelas, dan menemukannya sekarang lebih baik daripada setelah menulis 40 halaman"]','Ceritamu belum jelas, dan menemukannya sekarang lebih baik daripada setelah menulis 40 halaman','Premis yang tidak bisa satu kalimat menandakan cerita belum jelas; itu kabar baik karena ditemukan lebih awal.',4),
('Pertanyaan dramatik yang sudah terjawab di tengah film akan membuat penonton...','["Menghafal semua dialog tokoh utama", "Tidak punya alasan untuk menonton sisanya sampai akhir", "Meminta film diputar ulang dari awal", "Semakin penasaran dengan akhir cerita"]','Tidak punya alasan untuk menonton sisanya sampai akhir','Pertanyaan dramatik hanya terjawab di klimaks; itulah yang membuat penonton bertahan sampai akhir.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000202', 'Posttest Pertemuan 2 - Penulisan Skenario', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000202' and title='Posttest Pertemuan 2 - Penulisan Skenario' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000202' and title='Posttest Pertemuan 2 - Penulisan Skenario' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Manakah logline yang paling baik menurut kriteria pelajaran ini?','["\"Kisah inspiratif tentang keberanian, persahabatan, dan masa remaja yang penuh warna\"", "\"Film ini tentang seorang siswi dan lomba pidato di sekolahnya yang seru dan mengharukan\"", "\"Seorang siswi pendiam harus memenangkan lomba pidato untuk membuktikan pada kakak kelas yang mempermalukannya bahwa suaranya layak didengar\"", "\"Seorang siswi pendiam akhirnya juara tiga dan berani menyapa kakak kelasnya di halte\""]','"Seorang siswi pendiam harus memenangkan lomba pidato untuk membuktikan pada kakak kelas yang mempermalukannya bahwa suaranya layak didengar"','Logline yang baik menyebut tokoh, tujuan, halangan, dan taruhan dalam satu kalimat tanpa membocorkan akhir cerita.',1),
('Kamu menulis sinopsis satu paragraf tetapi merasa ada bagian yang hilang dan tidak nyambung. Itu pertanda...','["Struktur ceritamu belum lengkap", "Sinopsismu terlalu pendek dan harus jadi sepuluh halaman", "Kamu harus mengganti judul filmnya", "Ceritamu sudah sempurna dan siap syuting"]','Struktur ceritamu belum lengkap','Jika sinopsis tidak bisa ditulis tanpa rasa ada yang hilang, struktur cerita belum lengkap.',2),
('Sebuah adegan yang sedang kamu tulis ternyata tidak melayani logline ceritamu. Tindakan yang disarankan pelajaran ini adalah...','["Logline harus segera diganti mengikuti adegan itu", "Seluruh naskah dibuang dan mulai dari nol", "Adegan itu mungkin perlu dipotong atau ditulis ulang", "Adegan itu dibiarkan saja karena sudah terlanjur ditulis"]','Adegan itu mungkin perlu dipotong atau ditulis ulang','Logline adalah kompas penulisan; adegan yang tidak melayaninya layak dipotong atau ditulis ulang.',3),
('Latihan menulis logline untuk tiga film favorit biasanya menemukan bahwa film yang terasa "sederhana" ternyata...','["Selalu berakhir dengan tidak bahagia", "Memiliki logline yang sangat jelas", "Tidak bisa diringkas dalam satu kalimat", "Tidak memiliki tokoh utama sama sekali"]','Memiliki logline yang sangat jelas','Film yang dianggap sederhana biasanya berlogline jelas; film yang membingungkan biasanya logline-nya kabur.',4),
('Setelah menulis logline, kamu membandingkannya dengan premis dari pelajaran sebelumnya. Jika tokoh, tujuan, dan halangannya berbeda, yang sebaiknya kamu lakukan adalah...','["Membuang logline dan premis dua-duanya", "Memakai keduanya sekaligus dalam satu film", "Menulis ulang film favoritmu sebagai gantinya", "Memutuskan mana yang lebih kuat dan memakai yang itu"]','Memutuskan mana yang lebih kuat dan memakai yang itu','Premis dan logline harus sejalan; jika berbeda, pilih versi yang lebih kuat sebagai kompas.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000202', 'Pretest Pertemuan 2 - Penulisan Skenario', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000202' and title='Pretest Pertemuan 2 - Penulisan Skenario' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000202' and title='Pretest Pertemuan 2 - Penulisan Skenario' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Logline adalah premis dalam satu kalimat yang berfungsi terutama untuk...','["Menjual cerita kepada pendengar atau pembaca", "Menggantikan naskah skenario secara keseluruhan", "Menjelaskan jadwal syuting film", "Menceritakan seluruh akhir cerita secara rinci"]','Menjual cerita kepada pendengar atau pembaca','Logline menjual cerita dalam satu kalimat dengan tokoh, tujuan, halangan, dan taruhan, tanpa menyebut akhir.',1),
('Berbeda dengan logline, sinopsis satu paragraf justru wajib...','["Hanya terdiri dari satu kalimat pendek", "Ditulis dalam bentuk dialog antar tokoh", "Menyebut bagaimana cerita berakhir", "Menyembunyikan akhir cerita dari pembaca"]','Menyebut bagaimana cerita berakhir','Sinopsis merangkum cerita lengkap awal, tengah, akhir dalam 5 sampai 8 kalimat, termasuk akhirnya.',2),
('Jika logline sebuah film terasa kabur, hal itu biasanya mencerminkan bahwa...','["Filmnya hanya cocok untuk penonton dewasa", "Penulisnya terlalu sibuk untuk menulis logline", "Filmnya pasti sangat dalam dan bermakna", "Ceritanya sendiri kemungkinan besar juga kabur"]','Ceritanya sendiri kemungkinan besar juga kabur','Logline adalah tes pertama kualitas cerita; kejelasan logline adalah cermin kejelasan cerita.',3),
('Saat pitching ide ke teman, guru, atau juri lomba, kalimat pertama yang kamu ucapkan sebaiknya adalah logline, karena dalam sepuluh detik mereka harus paham...','["Berapa biaya produksi film ini", "Siapa saja kru yang akan terlibat", "Di mana film ini akan ditayangkan", "Film ini tentang apa dan kenapa menarik"]','Film ini tentang apa dan kenapa menarik','Logline adalah kalimat pitching: dalam sepuluh detik pendengar paham film tentang apa dan kenapa menarik.',4),
('Sinopsis dipakai saat mendaftarkan film ke festival atau lomba supaya panitia tahu...','["Siapa pemeran favoritmu", "Berapa harga kamera yang kamu pakai", "Berapa lama kamu menulis naskahnya", "Ceritamu utuh dari awal sampai akhir sebelum menontonnya"]','Ceritamu utuh dari awal sampai akhir sebelum menontonnya','Sinopsis menunjukkan cerita yang utuh kepada panitia festival atau lomba.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000203', 'Posttest Pertemuan 3 - Penulisan Skenario', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000203' and title='Posttest Pertemuan 3 - Penulisan Skenario' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000203' and title='Posttest Pertemuan 3 - Penulisan Skenario' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Rani tidak menjadi juara satu, hanya juara tiga, tetapi di halte ia berani menyapa kakak kelas yang dulu mempermalukannya. Akhir ini memuaskan karena...','["Semua masalah selesai karena keberuntungan", "Menunjukkan perubahan tokoh: ia bukan lagi orang yang bersembunyi", "Kakak kelas itu tiba-tiba menjadi sahabatnya", "Tokoh mendapatkan persis apa yang ia inginkan sejak awal"]','Menunjukkan perubahan tokoh: ia bukan lagi orang yang bersembunyi','Akhir yang baik menjawab pertanyaan dramatik dan menunjukkan perubahan tokoh, walau tokoh tidak selalu mendapat yang diinginkan.',1),
('Di tengah cerita, Rani menemukan rekaman video dirinya yang direkam teman tanpa izin dan untuk pertama kalinya melihat dirinya dari luar. Momen itu penting karena...','["Ia berhenti berlatih dan menyerah pada lomba", "Ia menyadari dirinya tidak seburuk yang ia kira dan mulai berlatih sungguh-sungguh", "Ia mengganti naskah pidatonya dengan naskah teman", "Ia langsung memenangkan lomba pidato saat itu juga"]','Ia menyadari dirinya tidak seburuk yang ia kira dan mulai berlatih sungguh-sungguh','Penemuan di tengah cerita mengubah arah perjuangan tokoh dan menaikkan kesungguhannya.',2),
('Pada hari lomba, kakak kelas yang dulu mempermalukan Rani duduk di baris depan dan tersenyum sinis. Fungsi kehadirannya dalam struktur cerita adalah...','["Menaikkan tekanan pada tokoh tepat sebelum konflik diputuskan", "Menjadi tokoh utama baru menggantikan Rani", "Mengakhiri cerita dengan damai tanpa konflik", "Memperkenalkan dunia normal tokoh di awal cerita"]','Menaikkan tekanan pada tokoh tepat sebelum konflik diputuskan','Tekanan tertinggi menjelang akhir memaksa tokoh memilih: menyerah atau berubah.',3),
('Sebuah naskah terasa datar dari halaman ke halaman. Menurut pelajaran ini, penyebab yang paling mungkin adalah penulisnya...','["Menentukan pertanyaan dramatik sejak awal", "Langsung menulis dialog tanpa merancang tokoh, tujuan, halangan, dan perubahan lebih dulu", "Memakai struktur awal, tengah, dan akhir", "Menulis outline sebelum menulis adegan"]','Langsung menulis dialog tanpa merancang tokoh, tujuan, halangan, dan perubahan lebih dulu','Menulis terbalik, dialog dulu baru bingung, membuat cerita datar; merancang dulu adalah cara profesional.',4),
('Akhir cerita yang hanya terasa bahagia tetapi tidak menjawab pertanyaan dramatik dan tidak menunjukkan perubahan tokoh akan terasa...','["Cocok untuk semua jenis cerita tanpa kecuali", "Lebih dalam daripada akhir yang menjawab pertanyaan", "Kurang memuaskan, karena akhir yang baik bukan sekadar bahagia", "Sempurna, karena semua film harus berakhir bahagia"]','Kurang memuaskan, karena akhir yang baik bukan sekadar bahagia','Akhir yang memuaskan menjawab pertanyaan dramatik dan menunjukkan perubahan tokoh, bukan sekadar bahagia.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000203', 'Pretest Pertemuan 3 - Penulisan Skenario', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000203' and title='Pretest Pertemuan 3 - Penulisan Skenario' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000203' and title='Pretest Pertemuan 3 - Penulisan Skenario' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Bagian tengah (konfrontasi) adalah bagian terpanjang cerita. Di bagian ini tokoh...','["Mengejar tujuannya dan membayar harganya, sementara situasi makin memburuk", "Beristirahat tanpa menghadapi masalah apa pun", "Baru diperkenalkan beserta dunia normalnya", "Sudah menyelesaikan konflik dan hidup tenang"]','Mengejar tujuannya dan membayar harganya, sementara situasi makin memburuk','Tengah membuat tokoh mengejar tujuan sambil membayar harga yang makin mahal.',1),
('Rani selalu duduk di bangku paling belakang, tidak pernah mengangkat tangan, dan menyimpan naskah pidato di tasnya selama tiga minggu. Gambaran itu adalah fungsi bagian awal untuk menunjukkan...','["Klimaks ketika konflik diputuskan", "Dunia baru tokoh setelah berubah", "Tokoh dan dunia normalnya sebelum cerita mengubah hidupnya", "Titik terendah tokoh sebelum akhir cerita"]','Tokoh dan dunia normalnya sebelum cerita mengubah hidupnya','Awal memperkenalkan tokoh, dunia normal, dan hubungannya agar penonton merasakan ketika hidup itu berubah.',2),
('Bagian akhir (resolusi) dalam struktur cerita berfungsi sebagai tempat...','["Tokoh mulai mengejar tujuan untuk pertama kali", "Konflik diputuskan dan pertanyaan dramatik terjawab", "Tokoh dan dunia normalnya diperkenalkan", "Semua tokoh baru dimunculkan sekaligus"]','Konflik diputuskan dan pertanyaan dramatik terjawab','Akhir memutuskan konflik lewat pilihan tokoh dan menjawab pertanyaan dramatik.',3),
('Kesalahan pemula yang membuat cerita terasa datar adalah langsung menulis dialog halaman demi halaman. Penulis profesional bekerja sebaliknya, yaitu...','["Menulis akhir cerita dulu, lalu menghapus awalnya", "Merancang dulu tokoh, keinginan, halangan, dan perubahannya, baru menulis adegan", "Menyalin dialog dari film favoritnya", "Menulis tanpa tokoh utama agar bebas"]','Merancang dulu tokoh, keinginan, halangan, dan perubahannya, baru menulis adegan','Struktur bukan musuh kreativitas; merancang dulu membuat kreativitas sampai ke penonton.',4),
('Outline tiga bagian yang baik ditulis dalam 9 sampai 12 baris dan pada tiap bagian ditandai...','["Satu kalimat yang menjadi titik balik bagian itu", "Nama lokasi syuting untuk tiap adegan", "Daftar semua dialog yang akan diucapkan", "Perkiraan biaya produksi tiap bagian"]','Satu kalimat yang menjadi titik balik bagian itu','Menandai titik balik tiap bagian membantu melihat apakah struktur cerita benar-benar bergerak.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000204', 'Posttest Pertemuan 4 - Penulisan Skenario', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000204' and title='Posttest Pertemuan 4 - Penulisan Skenario' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000204' and title='Posttest Pertemuan 4 - Penulisan Skenario' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Dalam contoh "Hujan di Halte", pengumuman lomba pidato di papan kelas dan Bu Sinta yang berkata "Kamu ikut, ya?" adalah...','["Plot Point 1, saat Rani berkomitmen mengambil formulir", "Klimaks, saat konflik utama diputuskan", "Inciting incident yang merusak dunia normal Rani", "Midpoint, penemuan yang mengubah arah cerita"]','Inciting incident yang merusak dunia normal Rani','Pengumuman lomba adalah inciting incident; Rani mengambil formulir pendaftaran adalah Plot Point 1.',1),
('Rani melihat kakak kelas yang mempermalukannya duduk di baris depan, tangannya bergetar, dan ia hampir turun dari panggung. Momen ini adalah...','["Plot Point 2, titik terendah sebelum klimaks", "Midpoint di tengah Babak 2", "Dunia baru setelah klimaks", "Inciting incident di Babak 1"]','Plot Point 2, titik terendah sebelum klimaks','Plot Point 2 adalah tekanan tertinggi dan harapan terendah, tepat sebelum tokoh menghadapi klimaks.',2),
('Klimaks "Hujan di Halte" adalah Rani melipat kertas pidatonya dan berbicara tanpa teks. Klimaks ini kuat karena konflik diputuskan oleh...','["Keputusan juri lomba yang tidak terduga", "Keberuntungan yang datang tiba-tiba", "Tokoh lain yang menyelesaikan masalah untuknya", "Pilihan dan tindakan tokoh utama sendiri"]','Pilihan dan tindakan tokoh utama sendiri','Klimaks harus diputuskan pilihan tokoh sendiri; jika oleh kebetulan, penonton merasa ditipu.',3),
('Babak 2 sebuah naskah terasa mengendur padahal rintangannya banyak. Penyebab yang paling mungkin menurut pelajaran ini adalah...','["Babak 2 terlalu pendek dibandingkan Babak 1", "Harga yang harus dibayar tokoh tidak naik, hanya rintangan yang ditumpuk", "Dialognya terlalu pendek dan terpotong", "Tokoh terlalu sering membuat keputusan"]','Harga yang harus dibayar tokoh tidak naik, hanya rintangan yang ditumpuk','Yang harus naik adalah biaya dan taruhan, bukan jumlah rintangan.',4),
('Patokan proporsi 25-50-25 dalam struktur tiga babak sebaiknya diperlakukan sebagai...','["Aturan mutlak yang tidak boleh dilanggar satu halaman pun", "Pengganti kebutuhan akan tokoh dan konflik", "Syarat wajib agar film bisa masuk festival", "Panduan bentuk cerita, bukan hukum nomor halaman"]','Panduan bentuk cerita, bukan hukum nomor halaman','Field menekankan bentuknya, bukan nomor halamannya; 25-50-25 adalah panduan kasar.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000204', 'Pretest Pertemuan 4 - Penulisan Skenario', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000204' and title='Pretest Pertemuan 4 - Penulisan Skenario' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000204' and title='Pretest Pertemuan 4 - Penulisan Skenario' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Model struktur tiga babak yang dipakai modul ini dirumuskan oleh Syd Field dalam bukunya yang berjudul...','["Story: Substance, Structure, Style (1997)", "The Hero with a Thousand Faces (1949)", "Save the Cat! (2005)", "Screenplay: The Foundations of Screenwriting (1979)"]','Screenplay: The Foundations of Screenwriting (1979)','Syd Field merumuskan struktur tiga babak dalam Screenplay (1979) setelah membaca lebih dari 2.000 skenario.',1),
('Inciting incident dalam Babak 1 adalah peristiwa yang...','["Menunjukkan dunia baru tokoh setelah berubah", "Memutuskan konflik utama di akhir cerita", "Merusak dunia normal tokoh dan memulai masalah cerita", "Membalikkan arah cerita di tengah Babak 2"]','Merusak dunia normal tokoh dan memulai masalah cerita','Inciting incident mengganggu dunia normal; setelahnya Plot Point 1 membuat tokoh berkomitmen masuk perjalanan baru.',2),
('Midpoint terletak di tengah Babak 2 dan berfungsi sebagai...','["Pengenalan tokoh dan hubungannya", "Peristiwa pertama yang merusak dunia normal", "Adegan terakhir sebelum kredit film", "Penemuan atau pembalikan yang mengubah arah cerita"]','Penemuan atau pembalikan yang mengubah arah cerita','Midpoint mengubah arah di tengah konfrontasi, misalnya Rani menemukan rekaman video dirinya.',3),
('Plot Point 2, yang mengakhiri Babak 2, adalah momen ketika...','["Konflik utama sudah selesai diputuskan", "Tokoh pertama kali diperkenalkan kepada penonton", "Tokoh berada di titik harapan terendah atau tekanan tertinggi", "Tokoh hidup tenang di dunia barunya"]','Tokoh berada di titik harapan terendah atau tekanan tertinggi','Plot Point 2 membawa tokoh ke titik terendah sebelum klimaks, ketika pilihan mudah terakhir menghilang.',4),
('Babak 2 (Konfrontasi) adalah babak terpanjang karena di sanalah...','["Konflik diputuskan oleh pilihan tokoh", "Tokoh dan dunia normalnya diperkenalkan", "Tokoh menjalani dunia barunya setelah berubah", "Tokoh mengejar tujuan dan membayar harga yang makin mahal"]','Tokoh mengejar tujuan dan membayar harga yang makin mahal','Konfrontasi mengambil sekitar 50 persen cerita; Setup dan Resolusi masing-masing sekitar 25 persen.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000205', 'Posttest Pertemuan 5 - Penulisan Skenario', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000205' and title='Posttest Pertemuan 5 - Penulisan Skenario' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000205' and title='Posttest Pertemuan 5 - Penulisan Skenario' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Scrooge dalam A Christmas Carol yang berubah menjadi lebih baik setelah menghadapi konflik adalah contoh...','["Arc positif", "Arc negatif", "Tanpa arc sama sekali", "Arc datar"]','Arc positif','Arc positif adalah yang paling umum: tokoh belajar dan berubah menjadi lebih baik.',1),
('Tokohmu berganti pakaian dan gaya rambut di akhir cerita, tetapi keputusan-keputusannya tetap sama seperti di awal. Menurut pelajaran ini, tokoh itu...','["Mengalami arc negatif karena berganti penampilan", "Sudah mengalami arc positif yang sempurna", "Tidak benar-benar berubah; perubahan harus terlihat lewat pilihan di bawah tekanan", "Tidak membutuhkan konflik lagi"]','Tidak benar-benar berubah; perubahan harus terlihat lewat pilihan di bawah tekanan','Kalau keputusannya sama, tokoh tidak berubah, ia hanya berbelanja.',2),
('Penonton tahu Rani pemalu tanpa ada yang mengatakannya, dari bangku paling belakang, naskah yang disimpan tiga minggu, dan tangan yang bergetar. Cara menunjukkan sifat ini disebut...','["Karakterisasi lewat tindakan dan pilihan tokoh", "Subteks dalam dialog", "Slugline yang rinci", "Exposition yang malas"]','Karakterisasi lewat tindakan dan pilihan tokoh','Karakterisasi menunjukkan, bukan menjelaskan: sifat terlihat dari tindakan, pilihan, dan reaksi tokoh.',3),
('Perubahan tokoh yang meyakinkan dibangun bertahap dengan pola...','["Berubah setiap adegan tanpa pola yang jelas", "Berubah total sejak adegan pertama tanpa sebab", "Tetap sama sampai adegan terakhir lalu berubah tiba-tiba", "Menolak berubah di Babak 1, mencoba perilaku baru di Babak 2, jatuh di titik terendah, lalu memilih berbeda di klimaks"]','Menolak berubah di Babak 1, mencoba perilaku baru di Babak 2, jatuh di titik terendah, lalu memilih berbeda di klimaks','Arc harus diperoleh dengan susah payah dan bertahap, bukan tiba-tiba.',4),
('Want Rani adalah memenangkan lomba pidato. Need Rani, yang berbeda dari want-nya, adalah...','["Belajar percaya pada suaranya sendiri", "Mengalahkan kakak kelasnya di depan umum", "Mendapatkan piala juara satu", "Berlatih pidato setiap hari di halte"]','Belajar percaya pada suaranya sendiri','Want adalah tujuan luar yang disadari dan bisa difilmkan; need adalah perubahan dalam agar tokoh utuh.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000205', 'Pretest Pertemuan 5 - Penulisan Skenario', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000205' and title='Pretest Pertemuan 5 - Penulisan Skenario' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000205' and title='Pretest Pertemuan 5 - Penulisan Skenario' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Tokoh yang kuat bersifat aktif. Artinya tokoh itu...','["Tidak pernah berubah dari awal sampai akhir", "Membuat keputusan, mengambil risiko, dan menyebabkan sesuatu terjadi", "Hanya bereaksi terhadap kejadian di sekitarnya", "Selalu menunggu diselamatkan tokoh lain"]','Membuat keputusan, mengambil risiko, dan menyebabkan sesuatu terjadi','Tokoh yang hanya bereaksi membuat cerita terasa hanyut; tokoh aktif menggerakkan cerita.',1),
('Flaw atau wound pada tokoh adalah...','["Tujuan luar yang ingin dicapai tokoh", "Perubahan dalam yang dibutuhkan tokoh agar utuh", "Busur perubahan tokoh dari awal sampai akhir", "Sifat atau luka yang menimbulkan masalah, sering berakar pada pengalaman masa lalu"]','Sifat atau luka yang menimbulkan masalah, sering berakar pada pengalaman masa lalu','Flaw Rani adalah takut dipermalukan sejak diejek di depan kelas; want, need, dan arc adalah unsur yang berbeda.',2),
('Arc atau busur karakter adalah...','["Hubungan tokoh utama dengan tokoh pendukung", "Urutan adegan yang dilalui tokoh utama", "Daftar sifat fisik tokoh seperti tinggi dan warna rambut", "Perubahan tokoh dari awal sampai akhir cerita yang terlihat lewat pilihan-pilihannya"]','Perubahan tokoh dari awal sampai akhir cerita yang terlihat lewat pilihan-pilihannya','Arc terlihat lewat pilihan tokoh di bawah tekanan, bukan lewat penampilan baru.',3),
('Arc datar berarti tokoh hampir tidak berubah, tetapi...','["Keteguhannya mengubah orang dan dunia di sekitarnya", "Tokohnya pasti gagal di akhir cerita", "Ceritanya tidak memiliki konflik sama sekali", "Penonton tidak bisa memahami tokohnya"]','Keteguhannya mengubah orang dan dunia di sekitarnya','Arc datar banyak dipakai film detektif dan aksi; tokoh tetap teguh dan dunia di sekitarnya yang berubah.',4),
('Karakterisasi adalah cara menunjukkan sifat tokoh kepada penonton melalui...','["Judul film yang menggambarkan tokohnya", "Tulisan di layar yang menyebut sifat tokoh", "Penjelasan panjang narator tentang sifat tokoh", "Tindakan, pilihan, dialog, dan reaksi tokoh terhadap tekanan"]','Tindakan, pilihan, dialog, dan reaksi tokoh terhadap tekanan','Penonton tidak perlu diberi tahu Rani pemalu; mereka melihatnya dari tindakan dan pilihannya.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000201', 'Posttest Pertemuan 6 - Penulisan Skenario', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000201' and title='Posttest Pertemuan 6 - Penulisan Skenario' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000201' and title='Posttest Pertemuan 6 - Penulisan Skenario' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Di Babak 1 Rani hanya mempertaruhkan rasa malu, di Babak 2 harga dirinya di depan orang yang mempermalukannya, dan di klimaks segalanya saat melipat kertas pidato. Pola ini menunjukkan...','["Jumlah rintangan yang terus ditambah tanpa arti", "Taruhan atau harga yang harus dibayar naik dari babak ke babak", "Konflik yang selesai sebelum klimaks", "Tokoh yang semakin tidak aktif membuat keputusan"]','Taruhan atau harga yang harus dibayar naik dari babak ke babak','Yang naik bukan jumlah rintangan, melainkan harga yang dipertaruhkan tokoh.',1),
('Rani hanya juara tiga, tetapi pulang sebagai orang yang berani menyapa duluan. Penonton puas karena film memberinya...','["Need-nya, bukan want-nya: ia berubah, bukan sekadar menang", "Kesempatan mengulang lomba tahun depan", "Want-nya secara penuh, yaitu juara satu", "Hadiah hiburan dari juri lomba"]','Need-nya, bukan want-nya: ia berubah, bukan sekadar menang','Film yang baik sering memberi tokoh need-nya; kepuasan datang dari perubahan, bukan kemenangan.',2),
('Halangan yang baik dalam cerita adalah halangan yang memaksa tokoh untuk...','["Memilih: menyerah dan pulang, atau bertahan dan berubah", "Menunggu sampai masalah selesai sendiri", "Meminta tokoh lain menyelesaikan masalahnya", "Menghindari semua keputusan sulit"]','Memilih: menyerah dan pulang, atau bertahan dan berubah','Halangan memaksa pilihan di bawah tekanan, dan pilihan itulah yang menunjukkan perubahan tokoh.',3),
('Tujuan tokohmu sederhana, misalnya mengantar surat sebelum jam tujuh malam. Agar penonton peduli, yang paling perlu kamu kuatkan adalah...','["Panjang dialog tokoh di setiap adegan", "Warna amplop surat yang diantar", "Motivasinya: kenapa surat itu penting dan apa akibatnya jika gagal", "Jumlah lokasi yang dilalui tokoh"]','Motivasinya: kenapa surat itu penting dan apa akibatnya jika gagal','Motivasi yang kuat membuat penonton peduli, bahkan ketika tujuannya sederhana.',4),
('Babak 2 naskahmu berisi banyak adegan tetapi terasa mengendur. Diagnosis yang paling tepat menurut pelajaran ini adalah...','["Tokohnya terlalu aktif membuat keputusan", "Adegannya kurang banyak dan perlu ditambah", "Dialognya terlalu mirip orang bicara", "Harga yang dipertaruhkan tidak naik, walau adegannya banyak"]','Harga yang dipertaruhkan tidak naik, walau adegannya banyak','Kalau taruhan tidak naik, Babak 2 mengendur berapa pun banyaknya adegan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000201', 'Pretest Pertemuan 6 - Penulisan Skenario', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000201' and title='Pretest Pertemuan 6 - Penulisan Skenario' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000201' and title='Pretest Pertemuan 6 - Penulisan Skenario' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Konflik dalam cerita lahir ketika...','["Tokoh menginginkan sesuatu dan ada halangan yang menghalanginya", "Dua tokoh saling menyapa dengan ramah", "Tokoh menjalani hari biasa tanpa masalah", "Cerita diceritakan dari awal sampai akhir"]','Tokoh menginginkan sesuatu dan ada halangan yang menghalanginya','Cerita tanpa konflik adalah laporan, bukan drama; konflik adalah benturan keinginan dan halangan.',1),
('"Waktu yang tinggal sepuluh menit" sebelum lomba dimulai adalah contoh halangan berupa...','["Keadaan atau situasi", "Orang lain yang menjadi lawan tokoh", "Diri tokoh sendiri dan rasa takutnya", "Tokoh pendukung yang membantu tokoh"]','Keadaan atau situasi','Halangan bisa berupa orang lain, keadaan seperti waktu yang sempit, atau diri tokoh sendiri.',2),
('Motivasi tokoh adalah...','["Alasan di balik tujuannya: kenapa ia menginginkan hal itu dan apa yang terjadi kalau ia gagal", "Sifat buruk tokoh yang menimbulkan masalah", "Perubahan tokoh dari awal sampai akhir cerita", "Tujuan spesifik yang dikejar tokoh dan bisa difilmkan"]','Alasan di balik tujuannya: kenapa ia menginginkan hal itu dan apa yang terjadi kalau ia gagal','Tujuan adalah apa yang dikejar; motivasi menjelaskan kenapa tujuan itu penting bagi tokoh.',3),
('Antagonis atau halangan dalam cerita yang baik...','["Harus selalu menang di akhir cerita", "Tidak boleh muncul sebelum klimaks", "Tidak harus jahat; cukup memaksa tokoh memilih antara menyerah atau berubah", "Selalu harus menjadi penjahat yang kejam"]','Tidak harus jahat; cukup memaksa tokoh memilih antara menyerah atau berubah','Kakak kelas Rani cukup tersenyum sinis di baris depan; rasa takut Rani yang mengerjakan sisanya.',4),
('Manakah tujuan tokoh yang paling baik menurut kriteria pelajaran ini?','["\"Merasa lebih percaya diri suatu hari nanti\"", "\"Menjadi pribadi yang lebih baik\"", "\"Menjadi orang yang lebih berani\"", "\"Memenangkan lomba pidato minggu depan\""]','"Memenangkan lomba pidato minggu depan"','Tujuan harus spesifik dan bisa difilmkan agar penonton bisa melihat tokoh berhasil atau gagal.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000202', 'Posttest Pertemuan 7 - Penulisan Skenario', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000202' and title='Posttest Pertemuan 7 - Penulisan Skenario' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000202' and title='Posttest Pertemuan 7 - Penulisan Skenario' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Bu Sinta berkata pelan, "Waktunya tinggal sepuluh menit." Subteks kalimat itu bagi Rani adalah...','["Ancaman bahwa Rani akan dihukum jika terlambat", "Tanda bahwa lomba dibatalkan hari itu", "Dorongan: aku percaya kamu bisa, dan aku sedang menunggumu", "Informasi waktu semata tanpa maksud lain"]','Dorongan: aku percaya kamu bisa, dan aku sedang menunggumu','Subteks adalah makna di balik kata-kata; kalimat waktu itu menyampaikan kepercayaan dan penantian.',1),
('Rani menjawab dorongan gurunya dengan diam dan tangan yang berhenti bergetar. Diam itu adalah subteks yang berarti...','["Aku marah karena terus didesak", "Aku takut, tetapi aku akan mencoba", "Aku tidak mendengar apa yang Ibu katakan", "Aku sudah menyerah dan akan pulang"]','Aku takut, tetapi aku akan mencoba','Apa yang tidak diucapkan pun bercerita; diam Rani menunjukkan takut yang berubah menjadi tekad.',2),
('Kamu membaca dialog tulisanmu keras-keras dan lidahmu tersandung di beberapa kalimat. Kesimpulannya adalah...','["Dialogmu sudah sempurna karena sulit diucapkan", "Dialogmu belum natural dan perlu ditulis ulang seperti orang bicara", "Pemeran harus berlatih lebih keras mengucapkannya", "Dialog itu sebaiknya diganti narasi panjang"]','Dialogmu belum natural dan perlu ditulis ulang seperti orang bicara','Membaca keras-keras adalah latihan dialog pertama: kalau lidah tersandung, dialog belum natural.',3),
('Kamu menghapus sepertiga dialog dalam sebuah adegan dan adegan itu tetap bisa dipahami, bahkan terasa lebih kuat. Sebabnya adalah...','["Dialog tidak penting dalam film", "Penonton tidak suka mendengar tokoh berbicara", "Adegan yang pendek selalu lebih baik", "Yang terhapus adalah penjelasan yang sebenarnya sudah disampaikan gambar"]','Yang terhapus adalah penjelasan yang sebenarnya sudah disampaikan gambar','Menghapus sepertiga dialog membuang penjelasan berlebih; gambar sudah menyampaikan sisanya.',4),
('Tokoh yang menyembunyikan sesuatu dalam dialog yang baik biasanya...','["Berbicara sangat panjang dan rinci", "Selalu berkata jujur apa adanya", "Menjawab pertanyaan dengan pertanyaan lain", "Menjelaskan rahasianya secara lengkap"]','Menjawab pertanyaan dengan pertanyaan lain','Menghindar lewat pertanyaan lain menciptakan subteks: penonton merasakan ada yang disembunyikan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000202', 'Pretest Pertemuan 7 - Penulisan Skenario', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000202' and title='Pretest Pertemuan 7 - Penulisan Skenario' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000202' and title='Pretest Pertemuan 7 - Penulisan Skenario' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Dialog yang baik terdengar seperti orang bicara, yaitu...','["Kalimat panjang dan lengkap seperti esai", "Kalimat pendek, terpotong, tidak selesai, kadang mengulang", "Selalu memakai bahasa resmi dan baku", "Menjelaskan semua latar belakang tokoh"]','Kalimat pendek, terpotong, tidak selesai, kadang mengulang','Dialog buruk terdengar seperti esai; dialog baik pendek, terpotong, dan natural.',1),
('Exposition yang malas dalam dialog adalah ketika tokoh...','["Mengulang kata yang sama karena gugup", "Diam dan tidak menjawab pertanyaan", "Menjelaskan hal yang sudah mereka ketahui hanya demi penonton", "Berbicara dengan kalimat yang terpotong"]','Menjelaskan hal yang sudah mereka ketahui hanya demi penonton','Contohnya "Seperti yang kau tahu, kita bersaudara sejak kecil"; informasi harus muncul karena tokoh membutuhkannya.',2),
('Informasi dalam dialog sebaiknya muncul karena...','["Tokoh membutuhkannya saat itu, bukan karena penonton membutuhkannya", "Penulis ingin menunjukkan pengetahuannya", "Penonton harus tahu semua hal sejak awal", "Adegan harus terasa panjang dan padat"]','Tokoh membutuhkannya saat itu, bukan karena penonton membutuhkannya','Informasi yang dipaksakan demi penonton terasa malas; kebutuhan tokoh membuatnya natural.',3),
('Memberi setiap tokoh "filter" bicara yang berbeda berarti membedakan mereka lewat...','["Pilihan kata, panjang kalimat, dan kebiasaan bicara", "Ukuran huruf nama tokoh di naskah", "Warna pakaian dan gaya rambut", "Jumlah adegan yang mereka masuki"]','Pilihan kata, panjang kalimat, dan kebiasaan bicara','Filter bicara membuatmu bisa menebak siapa yang bicara tanpa melihat nama tokohnya.',4),
('Tokoh yang sedang marah dalam dialog yang baik biasanya...','["Berbicara lebih sopan dari biasanya", "Berkata singkat, memotong kalimat orang lain, atau diam sama sekali", "Menjelaskan alasan kemarahannya secara rinci", "Berkata \"aku marah\" dengan kalimat yang panjang"]','Berkata singkat, memotong kalimat orang lain, atau diam sama sekali','Tokoh jarang menyebut perasaannya langsung; subteks lahir dari jurang antara kata dan rasa.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000203', 'Posttest Pertemuan 8 - Penulisan Skenario', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000203' and title='Posttest Pertemuan 8 - Penulisan Skenario' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000203' and title='Posttest Pertemuan 8 - Penulisan Skenario' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Kalimat action "Rani merasa sedih" tidak boleh ada di skenario. Penulisan ulang yang benar adalah...','["\"Kesedihan Rani terasa sangat dalam hari itu\"", "\"Rani sangat sedih dan hatinya hancur berkeping-keping\"", "\"Rani menatap kertas itu, lalu melipatnya pelan-pelan\"", "\"Rani teringat masa lalunya yang menyedihkan\""]','"Rani menatap kertas itu, lalu melipatnya pelan-pelan"','Skenario tidak menulis isi pikiran; emosi disampaikan lewat tindakan yang bisa difilmkan.',1),
('Transition seperti CUT TO: atau FADE OUT dalam skenario dipakai...','["Di awal setiap baris dialog", "Sebagai pengganti slugline", "Di tengah action line setiap paragraf", "Seperlunya saja, di ujung adegan"]','Seperlunya saja, di ujung adegan','Transition dipakai hemat di ujung adegan, bukan di mana-mana.',2),
('Aturan nomor halaman dalam skenario adalah...','["Tidak ada nomor halaman sama sekali", "Nomor di kanan atas, dan halaman pertama tidak diberi nomor", "Nomor di tengah bawah setiap halaman", "Halaman pertama diberi nomor paling besar"]','Nomor di kanan atas, dan halaman pertama tidak diberi nomor','Nomor halaman di kanan atas; halaman pertama tanpa nomor.',3),
('Naskah film panjang biasanya 90 sampai 120 halaman. Dengan patokan satu halaman kira-kira satu menit layar, durasi filmnya adalah...','["Tidak bisa diperkirakan dari jumlah halaman", "180 sampai 240 menit", "45 sampai 60 menit", "90 sampai 120 menit"]','90 sampai 120 menit','Format baku membuat satu halaman kira-kira sama dengan satu menit waktu layar.',4),
('Kamu tidak perlu menghafal semua angka margin karena aplikasi seperti Celtx atau WriterSolo sudah mengaturnya. Yang wajib kamu hafal adalah logikanya, yaitu...','["Slugline hanya dipakai di adegan pertama", "Slugline untuk tempat dan waktu, action untuk yang terlihat, dialog hanya untuk yang diucapkan", "Action boleh menulis isi pikiran tokoh", "Semua dialog harus ditulis dengan huruf besar"]','Slugline untuk tempat dan waktu, action untuk yang terlihat, dialog hanya untuk yang diucapkan','Logika format lebih penting daripada hafalan angka: tempat-waktu, yang terlihat, dan yang diucapkan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000203', 'Pretest Pertemuan 8 - Penulisan Skenario', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000203' and title='Pretest Pertemuan 8 - Penulisan Skenario' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000203' and title='Pretest Pertemuan 8 - Penulisan Skenario' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Slugline atau scene heading membuka setiap adegan dan berisi tiga unsur, yaitu...','["Judul film, nama penulis, dan tanggal penulisan", "Nama tokoh, dialog, dan parenthetical", "Nomor adegan, durasi, dan daftar pemeran", "INT. atau EXT., lokasi, dan waktu, ditulis dengan huruf besar semua"]','INT. atau EXT., lokasi, dan waktu, ditulis dengan huruf besar semua','Contohnya INT. RUANG KELAS - SIANG; slugline memberi tahu kru di mana dan kapan adegan terjadi.',1),
('Action line dalam skenario ditulis dalam present tense dan hanya berisi...','["Deskripsi yang terlihat dan terdengar oleh penonton", "Komentar penulis tentang adegan itu", "Isi pikiran dan perasaan tokoh secara rinci", "Penjelasan masa lalu tokoh yang panjang"]','Deskripsi yang terlihat dan terdengar oleh penonton','Action hanya menulis yang bisa dilihat atau didengar; kesedihan ditulis sebagai tindakan.',2),
('Character cue adalah...','["Nama tokoh dengan huruf besar di tengah halaman, tepat di atas dialognya", "Baris pembuka adegan berisi tempat dan waktu", "Tanda perpindahan adegan seperti CUT TO:", "Petunjuk singkat seperti \"(pelan)\" di antara nama dan dialog"]','Nama tokoh dengan huruf besar di tengah halaman, tepat di atas dialognya','Dialog ditulis di bawah character cue dan menjorok ke dalam.',3),
('Parenthetical dalam format skenario adalah...','["Deskripsi tindakan yang terlihat di layar", "Keterangan lokasi dan waktu adegan", "Nama tokoh yang ditulis dengan huruf besar", "Petunjuk singkat di antara nama tokoh dan dialog, misalnya \"(pelan)\", dipakai hemat"]','Petunjuk singkat di antara nama tokoh dan dialog, misalnya "(pelan)", dipakai hemat','Parenthetical seperti "(menahan tangis)" dipakai seperlunya saja, tidak di setiap dialog.',4),
('Margin kiri skenario dibuat 1,5 inci, lebih lebar dari margin lain yang 1 inci, karena...','["Menyesuaikan dengan ukuran layar bioskop", "Membuat naskah terlihat lebih tebal", "Memberi ruang untuk jilid naskah", "Menghemat kertas saat mencetak"]','Memberi ruang untuk jilid naskah','Margin kiri 1,5 inci untuk jilid; kanan, atas, dan bawah 1 inci.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000204', 'Posttest Pertemuan 9 - Penulisan Skenario', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000204' and title='Posttest Pertemuan 9 - Penulisan Skenario' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000204' and title='Posttest Pertemuan 9 - Penulisan Skenario' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Latihan menulis cerita yang seluruhnya terjadi di satu halte bus, dengan dua tokoh, dalam waktu cerita 10 menit, mengajarkan bahwa batasan...','["Harus dilanggar agar cerita menarik", "Justru membebaskanmu dari keputusan yang tidak penting", "Selalu membuat cerita menjadi membosankan", "Hanya cocok untuk penulis profesional"]','Justru membebaskanmu dari keputusan yang tidak penting','Batasan bukan musuh penulis pemula; batasan adalah hadiah yang memaksa cerita menjadi dalam.',1),
('Dengan hanya dua tokoh dalam satu lokasi, setiap dialog harus bekerja keras karena...','["Tidak ada tokoh ketiga yang bisa datang menyelamatkan adegan yang membosankan", "Kedua tokoh harus berbicara bergantian tanpa henti", "Dialog harus menjelaskan semua hal kepada penonton", "Penonton tidak bisa membedakan kedua tokoh"]','Tidak ada tokoh ketiga yang bisa datang menyelamatkan adegan yang membosankan','Dua tokoh berarti konflik digali dari hubungan mereka; tidak ada penyelamat dari luar adegan.',2),
('Paket proyek akhir course penulisan skenario yang harus kamu serahkan terdiri dari...','["Poster film dan daftar pemain", "Video hasil syuting film pendekmu", "Hanya naskah dialog tanpa rancangan apa pun", "Skenario 5-8 halaman, logline, profil tokoh (want, need, flaw, arc), dan outline tiga babak satu halaman"]','Skenario 5-8 halaman, logline, profil tokoh (want, need, flaw, arc), dan outline tiga babak satu halaman','Proyek akhir menggabungkan semua yang dipelajari: premis, profil tokoh, outline, dan naskah format standar.',3),
('Cara menyelesaikan naskah yang disarankan pelajaran ini adalah...','["Menulis hanya pada malam sebelum tenggat", "Menulis satu adegan hari ini dan satu adegan lagi besok, sedikit demi sedikit", "Menulis dialog dulu baru memikirkan ceritanya", "Menunggu inspirasi datang baru menulis semuanya sekaligus"]','Menulis satu adegan hari ini dan satu adegan lagi besok, sedikit demi sedikit','Naskah yang ditulis sedikit demi sedikit lebih mudah selesai daripada menunggu inspirasi.',4),
('Film pertama yang selesai walau sederhana dinilai lebih berharga daripada film ambisius yang tidak pernah selesai ditulis, karena...','["Film ambisius dilarang dibuat pelajar", "Film sederhana selalu memenangkan lomba", "Penonton hanya menyukai film yang sederhana", "Karya yang selesai bisa ditonton, dinilai, dan menjadi pijakan film berikutnya"]','Karya yang selesai bisa ditonton, dinilai, dan menjadi pijakan film berikutnya','Selesaikan film pertamamu dalam batasan yang realistis; simpan ambisi besar untuk film berikutnya.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000204', 'Pretest Pertemuan 9 - Penulisan Skenario', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000204' and title='Pretest Pertemuan 9 - Penulisan Skenario' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000204' and title='Pretest Pertemuan 9 - Penulisan Skenario' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Skenario film pendek 5 sampai 8 halaman dianggap panjang yang tepat untuk pemula karena...','["Cukup untuk satu konflik utama yang utuh dan cukup pendek untuk disyuting dengan teman dan lokasi yang ada", "Naskah yang lebih panjang selalu lebih mudah disyuting", "Film pendek yang baik harus memuat banyak konflik sekaligus", "Festival hanya menerima film berdurasi 5 sampai 8 menit"]','Cukup untuk satu konflik utama yang utuh dan cukup pendek untuk disyuting dengan teman dan lokasi yang ada','5 sampai 8 halaman menjadi film 5 sampai 8 menit, utuh untuk satu konflik dan realistis diproduksi.',1),
('Film pendek pelajar terbaik hampir selalu memakai satu lokasi dan dua tokoh. Alasannya adalah batasan itu memaksa cerita menjadi...','["Dalam, bukan lebar: konflik digali dari hubungan kedua tokoh", "Bergantung pada banyak figuran", "Penuh pemandangan baru di setiap adegan", "Lebih mahal karena lokasi harus disewa lama"]','Dalam, bukan lebar: konflik digali dari hubungan kedua tokoh','Dengan satu lokasi kamu tidak bisa bersembunyi di balik pemandangan baru; konflik harus digali dari hubungan tokoh.',2),
('Outline tiga babak yang dibuat sebelum menulis naskah film pendek berisi...','["Seluruh dialog film secara lengkap", "Nama semua pemeran dan kru", "Daftar alat dan biaya produksi", "9 sampai 12 baris rancangan adegan dari awal sampai akhir"]','9 sampai 12 baris rancangan adegan dari awal sampai akhir','Urutan kerja: premis, profil tokoh, outline tiga babak 9-12 baris, baru naskah.',3),
('Saat menulis, sebuah adegan terasa panjang dan tidak jelas gunanya. Pertanyaan untuk mengujinya adalah...','["Apakah semua tokoh muncul di adegan ini?", "Apakah adegan ini memajukan cerita atau mengubah tokoh?", "Apakah dialog adegan ini cukup panjang?", "Apakah adegan ini memakai lokasi yang indah?"]','Apakah adegan ini memajukan cerita atau mengubah tokoh?','Adegan yang tidak memajukan cerita atau mengubah tokoh ditandai untuk dipotong di putaran revisi.',4),
('Idemu ternyata membutuhkan banyak lokasi, banyak tokoh bicara, dan beberapa konflik besar. Sikap yang disarankan pelajaran ini adalah...','["Buang ide itu karena tidak akan pernah bisa dibuat", "Simpan ide itu untuk film keduamu; film pertama patuhi batasan praktisnya", "Tambahkan figuran dan helikopter agar idenya terwujud", "Paksa ide itu menjadi film pertamamu apa pun yang terjadi"]','Simpan ide itu untuk film keduamu; film pertama patuhi batasan praktisnya','Aturan praktis naskah pertama: maksimal 3 lokasi, 4 tokoh bicara, satu konflik utama.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000205', 'Pretest Pertemuan 10 - Penulisan Skenario', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000205' and title='Pretest Pertemuan 10 - Penulisan Skenario' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000205' and title='Pretest Pertemuan 10 - Penulisan Skenario' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Draf pertama skenario yang jelek menurut pelajaran ini adalah...','["Sesuatu yang tidak pernah dialami penulis profesional", "Alasan untuk membuang cerita itu selamanya", "Normal, bahkan untuk penulis profesional; ia bahan baku revisi", "Tanda kamu tidak berbakat menulis"]','Normal, bahkan untuk penulis profesional; ia bahan baku revisi','Revisi bukan memperbaiki ejaan; draf pertama yang jelek adalah bahan baku, bukan kegagalan.',1),
('Langkah awal metode kartu adegan adalah mencetak naskah, membacanya sekali tanpa pulpen, lalu...','["Memperbaiki semua ejaan dan tanda baca", "Mengirim naskah ke festival film", "Menulis satu kalimat per adegan di kartu kecil dan menyusunnya di meja", "Langsung menghapus separuh adegan"]','Menulis satu kalimat per adegan di kartu kecil dan menyusunnya di meja','Kartu adegan membuat struktur terlihat secara fisik: kartu bisa digeser, dibuang, atau ditukar.',2),
('Dua kartu adegan ternyata memiliki fungsi yang sama dalam cerita. Tindakan revisi yang tepat adalah...','["Memindahkan keduanya ke akhir cerita", "Menambah satu adegan lagi yang sama", "Memotong atau menggabungkan salah satunya", "Membiarkannya karena naskah harus panjang"]','Memotong atau menggabungkan salah satunya','Kartu yang fungsinya ganda adalah kandidat pertama untuk dipotong atau digabung.',3),
('Checklist revisi berisi delapan pertanyaan, misalnya soal premis satu kalimat dan klimaks oleh pilihan tokoh. Jika satu jawabanmu "tidak", artinya...','["Naskahmu sudah siap diproduksi", "Naskahmu membutuhkan satu putaran revisi lagi", "Checklist itu tidak perlu dijawab jujur", "Ceritamu harus diganti total"]','Naskahmu membutuhkan satu putaran revisi lagi','Satu "tidak" berarti satu putaran revisi lagi sebelum naskah dinyatakan selesai.',4),
('Meminta umpan balik dengan bertukar naskah bersama teman berguna karena pembaca pertama...','["Melihat naskahmu seperti penonton kelak melihat filmmu", "Mengetahui akhir cerita sebelum membacanya", "Akan menulis ulang naskahmu untukmu", "Pasti memuji semua bagian naskahmu"]','Melihat naskahmu seperti penonton kelak melihat filmmu','Pendapat pembaca pertama sering menyakitkan, tetapi ia melihat naskah seperti penonton melihat film.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000401', 'Posttest Pertemuan 1 - Penyutradaraan', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000401' and title='Posttest Pertemuan 1 - Penyutradaraan' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000401' and title='Posttest Pertemuan 1 - Penyutradaraan' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Sutradara bekerja dengan penulis, sinematografer, aktor, dan editor. Peran sutradara di antara mereka adalah …','["hanya mengurus jadwal kehadiran", "menyerahkan visi film kepada editor", "memastikan semua pekerjaan mengarah ke cerita yang sama, bukan mengerjakan semuanya sendiri", "menggantikan semua pekerjaan mereka"]','memastikan semua pekerjaan mengarah ke cerita yang sama, bukan mengerjakan semuanya sendiri','Sutradara tidak melakukan semua pekerjaan sendiri, tetapi memastikan semuanya mengarah ke cerita yang sama.',1),
('Pertanyaan yang dijawab sutradara untuk setiap adegan adalah …','["kapan adegan ini ditayangkan", "berapa biaya adegan ini", "bagaimana caranya agar penonton merasakan apa yang harus mereka rasakan", "siapa aktor paling terkenal untuk adegan ini"]','bagaimana caranya agar penonton merasakan apa yang harus mereka rasakan','Sutradara menjawab bagaimana penonton merasakan apa yang harus mereka rasakan.',2),
('Kru yang tahu rencana sutradara akan bekerja cepat, sedangkan kru yang menebak-nebak akan …','["selesai lebih cepat", "tidak membutuhkan arahan", "selalu menghasilkan take terbaik", "mengulang setup yang sama tiga kali"]','mengulang setup yang sama tiga kali','Kru yang menebak-nebak mengulang setup yang sama tiga kali.',3),
('Tanggung jawab sutradara terhadap suasana kerja di lokasi meliputi …','["memperpanjang syuting tanpa istirahat", "membuat aktor takut salah", "melindungi aktor agar berani mencoba dan menjaga jadwal agar kru tidak kelelahan", "mengabaikan kelelahan kru"]','melindungi aktor agar berani mencoba dan menjaga jadwal agar kru tidak kelelahan','Sutradara melindungi aktor, menjaga jadwal, dan tetap tenang saat rencana runtuh.',4),
('Dalam contoh adegan halte, keputusan kamera mendekat menjadi close-up setelah HP bergetar ditentukan oleh …','["sutradara, sebagai bagian dari keputusan bercerita", "aktor tanpa arahan", "penonton lewat voting", "editor sendirian setelah film selesai"]','sutradara, sebagai bagian dari keputusan bercerita','Sutradara menentukan blocking, kamera, arahan aktor, dan kapan take cukup bagus.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000402', 'Posttest Pertemuan 2 - Penyutradaraan', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000402' and title='Posttest Pertemuan 2 - Penyutradaraan' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000402' and title='Posttest Pertemuan 2 - Penyutradaraan' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Dalam adegan Menunggu Kabar, titik baliknya adalah …','["saat adegan dimulai", "saat penumpang lain duduk", "saat HP Rani bergetar", "saat Rani tiba di halte"]','saat HP Rani bergetar','Sebelum HP bergetar Rani berpura-pura tenang; sesudahnya ia tidak bisa lagi berpura-pura.',1),
('Rani berkata "Aku tidak apa-apa" sambil menggenggam HP erat-erat menunjukkan …','["konflik sudah selesai", "subtext: kalimatnya tenang, tubuhnya tidak", "blocking yang salah", "dialog yang harus dihapus"]','subtext: kalimatnya tenang, tubuhnya tidak','Tubuhnya bercerita berlawanan dengan kalimatnya, itulah subtext.',2),
('Jika sutradara tidak tahu titik balik adegannya, akibatnya …','["kamera otomatis mendekat", "adegan menjadi lebih cepat", "semua bagian disutradarai dengan nada yang sama dan penonton mengantuk", "aktor bermain lebih jujur"]','semua bagian disutradarai dengan nada yang sama dan penonton mengantuk','Tanpa titik balik, semua bagian dimainkan dengan nada yang sama.',3),
('Pada titik balik, yang sebaiknya berubah adalah …','["lokasi syuting selamanya", "judul film", "nama tokoh", "kamera dan aktor: shot lebih dekat, gerakan baru, atau jeda lebih panjang"]','kamera dan aktor: shot lebih dekat, gerakan baru, atau jeda lebih panjang','Di titik balik kamera dan aktor harus berubah.',4),
('Blocking Rani berdiri dan berjalan dua langkah ke jalan lalu berhenti setelah HP bergetar menunjukkan …','["ia sudah tidak cemas sama sekali", "ia ingin berlari tetapi menahan diri", "ia tidak mendengar HP-nya", "ia meninggalkan adegan"]','ia ingin berlari tetapi menahan diri','Gerakan itu menunjukkan keinginan bergerak yang ditahan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000402', 'Pretest Pertemuan 2 - Penyutradaraan', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000402' and title='Pretest Pertemuan 2 - Penyutradaraan' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000402' and title='Pretest Pertemuan 2 - Penyutradaraan' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Konflik adegan ditemukan dengan bertanya …','["berapa halaman naskahnya", "apa yang diinginkan tokoh A dan B, dan kenapa keduanya tidak bisa mendapatkannya sekaligus", "siapa tokoh paling lucu", "di mana lokasi termurah"]','apa yang diinginkan tokoh A dan B, dan kenapa keduanya tidak bisa mendapatkannya sekaligus','Konflik lahir dari keinginan tokoh yang tidak bisa terpenuhi sekaligus.',1),
('Adegan dua orang yang setuju tentang segala hal biasanya …','["selalu punya titik balik kuat", "membosankan, sebagus apa pun dialognya", "paling menegangkan", "tidak membutuhkan kamera"]','membosankan, sebagus apa pun dialognya','Adegan tanpa konflik hampir selalu membosankan.',2),
('Konflik tidak harus berarti pertengkaran. Contohnya …','["tokoh berjalan ke lokasi lain", "dialog yang sangat panjang", "dua tokoh berteriak bersamaan", "siswa yang ingin terlihat tenang padahal sebenarnya cemas"]','siswa yang ingin terlihat tenang padahal sebenarnya cemas','Konflik bisa berupa pertentangan dalam diri tokoh sendiri.',3),
('Dialog "Silakan duduk" bisa berarti sambutan hangat, ancaman, atau jebakan tergantung …','["warna kostum pembicara", "siapa yang mengatakannya dan apa yang ia inginkan", "jumlah penonton adegan", "panjang kalimatnya"]','siapa yang mengatakannya dan apa yang ia inginkan','Makna dialog ditentukan subtext: siapa yang berkata dan apa keinginannya.',4),
('Tiga bacaan naskah oleh sutradara menanyakan berturut-turut …','["keinginan tiap tokoh, titik balik, lalu subtext", "kostum, properti, lalu poster", "dialog, judul, lalu kredit", "biaya, jadwal, lalu lokasi"]','keinginan tiap tokoh, titik balik, lalu subtext','Bacaan pertama keinginan tokoh, kedua titik balik, ketiga subtext.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000403', 'Posttest Pertemuan 3 - Penyutradaraan', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000403' and title='Posttest Pertemuan 3 - Penyutradaraan' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000403' and title='Posttest Pertemuan 3 - Penyutradaraan' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Vision adegan Menunggu Kabar berbunyi penonton harus merasakan …','["marah kepada Rani", "lucu sepanjang adegan", "cemasnya menunggu, lalu lega yang tertahan ketika kabar baik datang", "bosan menunggu bus"]','cemasnya menunggu, lalu lega yang tertahan ketika kabar baik datang','Vision contoh: cemas menunggu lalu lega yang tertahan.',1),
('Sebelum HP bergetar, konsep visual contoh memakai medium shot statis, warna dingin, dan Rani jauh dari orang lain untuk menunjukkan …','["kehangatan persahabatan", "jarak dan kesepian Rani", "kegembiraan Rani", "keramaian halte"]','jarak dan kesepian Rani','Jarak di frame dan warna dingin menunjukkan kesepian.',2),
('Setelah HP bergetar, perubahan visual pada contoh adalah …','["warna menjadi hitam putih", "dolly-in pelan ke close-up dan warna terasa sedikit lebih hangat", "kamera menjauh menjadi extreme long shot", "Rani keluar frame selamanya"]','dolly-in pelan ke close-up dan warna terasa sedikit lebih hangat','Kamera mendekat dan warna menghangat mengikuti perubahan perasaan.',3),
('Jika vision adalah "penonton harus merasa cemas" tetapi dialog santai dan blocking statis, sutradara sebaiknya …','["menghapus vision dari catatan", "mengganti aktor tanpa alasan", "menyesuaikan vision atau cara adegan dimainkan agar perasaan itu sampai", "membiarkan keduanya bertentangan"]','menyesuaikan vision atau cara adegan dimainkan agar perasaan itu sampai','Vision dan naskah harus disesuaikan agar perasaan yang diinginkan sampai.',4),
('Pilihan gambar yang tidak melayani perasaan vision sebaiknya …','["dipakai di semua adegan", "diserahkan ke editor tanpa catatan", "tetap dipakai karena indah", "dibuang, sebagus apa pun tampilannya"]','dibuang, sebagus apa pun tampilannya','Vision adalah kompas; pilihan yang tidak melayaninya dibuang.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000403', 'Pretest Pertemuan 3 - Penyutradaraan', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000403' and title='Pretest Pertemuan 3 - Penyutradaraan' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000403' and title='Pretest Pertemuan 3 - Penyutradaraan' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Director''s vision bukanlah ringkasan cerita, melainkan …','["daftar adegan film", "perasaan yang ingin ditinggalkan film di dada penonton", "jadwal produksi film", "sinopsis untuk poster"]','perasaan yang ingin ditinggalkan film di dada penonton','Vision adalah perasaan yang ingin ditinggalkan pada penonton.',1),
('Tone dalam konsep visual menjawab apakah film terasa …','["hangat atau dingin, terang atau gelap, tenang atau gelisah", "berdialog atau tanpa dialog", "mahal atau murah", "panjang atau pendek"]','hangat atau dingin, terang atau gelap, tenang atau gelisah','Tone adalah nada keseluruhan: hangat/dingin, terang/gelap, tenang/gelisah.',2),
('Bahasa kamera dalam konsep visual mencakup keputusan tentang …','["kamera banyak bergerak atau statis, shot lebar atau dekat", "merek lensa termahal", "harga kamera yang dipakai", "jumlah kru kamera"]','kamera banyak bergerak atau statis, shot lebar atau dekat','Bahasa kamera: bergerak atau statis, lebar atau dekat.',3),
('Vision harus dikomunikasikan kepada kru karena …','["naskah tidak perlu dibaca kru", "kru tidak boleh bertanya", "sinematografer, penata artistik, dan editor harus bekerja dari gambaran yang sama", "vision hanya untuk penonton"]','sinematografer, penata artistik, dan editor harus bekerja dari gambaran yang sama','Kru harus bekerja dari gambaran yang sama, bukan tebakan.',4),
('Referensi dalam konsep visual berupa …','["film, foto, atau gambar lain yang dekat dengan perasaan yang dimaksud", "daftar harga peralatan", "nama aktor terkenal", "jadwal tayang film lain"]','film, foto, atau gambar lain yang dekat dengan perasaan yang dimaksud','Referensi adalah contoh visual yang dekat dengan perasaan yang dituju.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000404', 'Posttest Pertemuan 4 - Penyutradaraan', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000404' and title='Posttest Pertemuan 4 - Penyutradaraan' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000404' and title='Posttest Pertemuan 4 - Penyutradaraan' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Untuk pemeran Rani, arahan yang tepat menurut contoh adalah …','["\"Hafalkan dialog kata per kata\"", "\"Lebih cemas!\"", "\"Menangislah sekarang\"", "\"Kamu ingin Dimas pergi agar bisa tenang, tetapi juga ingin ia tinggal karena takut sendirian; sembunyikan HP-mu\""]','"Kamu ingin Dimas pergi agar bisa tenang, tetapi juga ingin ia tinggal karena takut sendirian; sembunyikan HP-mu"','Arahan contoh memberi keinginan yang bertentangan dan tindakan menyembunyikan HP.',1),
('Kepada pemeran Dimas, kata kerja yang diberikan adalah …','["bujuk Rani supaya jujur bahwa ia takut", "lebih ceria dari Rani", "abaikan Rani sepenuhnya", "pergi tanpa berkata apa-apa"]','bujuk Rani supaya jujur bahwa ia takut','Dimas diarahkan membujuk Rani agar jujur soal ketakutannya.',2),
('Jika satu take sudah sangat bagus, sutradara sebaiknya …','["menghapus take itu", "mengulang sampai aktor kelelahan", "mengganti aktor", "melindunginya dan tidak mengulang sepuluh kali demi kesempurnaan teknis"]','melindunginya dan tidak mengulang sepuluh kali demi kesempurnaan teknis','Mengulang berlebihan menghabiskan energi dan take terbaik bisa hilang.',3),
('Untuk non-aktor, naskah sebaiknya …','["dihafal persis sebelum rehearsal", "tidak dihafal kata per kata; beri tujuan adegan dan biarkan mereka berkata dengan kata sendiri", "dibaca keras-keras di depan kamera", "tidak diberikan sama sekali tanpa tujuan"]','tidak dihafal kata per kata; beri tujuan adegan dan biarkan mereka berkata dengan kata sendiri','Non-aktor diberi tujuan, bukan hafalan kata per kata.',4),
('Take ke-12 non-aktor hampir selalu lebih buruk daripada take ke-3 karena …','["dialog menjadi lebih pendek", "kru semakin ramai", "non-aktor kehabisan energi lebih cepat", "kamera semakin panas"]','non-aktor kehabisan energi lebih cepat','Non-aktor cepat kehabisan energi, jadi sedikit take dengan rehearsal cukup.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000404', 'Pretest Pertemuan 4 - Penyutradaraan', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000404' and title='Pretest Pertemuan 4 - Penyutradaraan' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000404' and title='Pretest Pertemuan 4 - Penyutradaraan' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Arahan "Lebih sedih!" adalah contoh arahan berupa …','["tujuan adegan yang jelas", "umpan balik spesifik", "kata kerja yang bisa dimainkan", "kata sifat yang tidak bisa dimainkan aktor"]','kata sifat yang tidak bisa dimainkan aktor','Aktor tidak bisa memainkan kata sifat, hanya tindakan.',1),
('Contoh kata kerja yang bisa dimainkan adalah …','["\"Pokoknya bagus!\"", "\"Bujuk dia supaya tidak pergi\"", "\"Lebih marah!\"", "\"Lebih natural!\""]','"Bujuk dia supaya tidak pergi"','Kata kerja memberi aktor sesuatu untuk dilakukan.',2),
('Tujuan adegan sebaiknya diberikan kepada aktor …','["saat editing", "tidak pernah, agar aktor menebak", "sebelum take, bukan setelah take yang buruk", "hanya setelah syuting selesai"]','sebelum take, bukan setelah take yang buruk','Aktor yang tahu tujuan sebelum take bisa bermain dengan arah.',3),
('Umpan balik yang spesifik dan bisa diulang contohnya …','["\"Tahan jeda itu dua detik lebih lama sebelum menjawab\"", "\"Pokoknya ulangi\"", "\"Kurang terasa\"", "\"Bagus, sekali lagi\""]','"Tahan jeda itu dua detik lebih lama sebelum menjawab"','Umpan balik spesifik menyebut tindakan yang bisa diulang.',4),
('Mempermalukan aktor di depan kru dengan "Jelek! Ulangi!" akan …','["mematikan keberanian aktor untuk mencoba", "menghemat waktu syuting", "membuat aktor bermain lebih jujur", "memperbaiki take berikutnya"]','mematikan keberanian aktor untuk mencoba','Kalimat yang mempermalukan mematikan keberanian aktor.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000405', 'Posttest Pertemuan 5 - Penyutradaraan', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000405' and title='Posttest Pertemuan 5 - Penyutradaraan' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000405' and title='Posttest Pertemuan 5 - Penyutradaraan' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Denah blocking yang lengkap menandai …','["urutan kredit film", "posisi awal aktor, panah gerakan, posisi kamera, dan garis aksi", "nama penonton", "harga properti adegan"]','posisi awal aktor, panah gerakan, posisi kamera, dan garis aksi','Denah menandai posisi aktor, panah gerakan, kamera, dan garis aksi.',1),
('Menggambar denah sebelum syuting membantu menemukan masalah seperti …','["poster belum dibuat", "dialog terlalu panjang", "musik belum dipilih", "dua aktor saling menutupi atau kamera tidak punya ruang bergerak"]','dua aktor saling menutupi atau kamera tidak punya ruang bergerak','Denah menemukan masalah posisi sebelum syuting.',2),
('Stand-in dipakai saat menata cahaya agar …','["editor punya bahan cadangan", "blocking tidak perlu dibuat", "kamera tidak perlu dinyalakan", "aktor tidak kelelahan berdiri di bawah lampu"]','aktor tidak kelelahan berdiri di bawah lampu','Stand-in menggantikan aktor selama penataan cahaya dan framing.',3),
('Urutan kerja yang benar di lokasi adalah …','["blocking dulu, lalu cahaya dan framing, baru aktor memainkan adegan", "cahaya dulu, baru memikirkan gerakan", "editing dulu, baru syuting", "aktor bermain, baru blocking digambar"]','blocking dulu, lalu cahaya dan framing, baru aktor memainkan adegan','Blocking dulu; menata cahaya sebelum gerakan membuang waktu.',4),
('Satu langkah mundur tokoh dalam blocking bisa …','["menggantikan semua dialog film", "bercerita lebih banyak daripada satu paragraf dialog", "tidak bermakna apa-apa", "membuat adegan harus diulang"]','bercerita lebih banyak daripada satu paragraf dialog','Gerakan bermakna membaca emosi tanpa dialog tambahan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000405', 'Pretest Pertemuan 5 - Penyutradaraan', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000405' and title='Pretest Pertemuan 5 - Penyutradaraan' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000405' and title='Pretest Pertemuan 5 - Penyutradaraan' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Blocking adalah …','["daftar dialog tokoh", "penataan furnitur saja", "urutan editing adegan", "seni menempatkan dan menggerakkan aktor dalam hubungan dengan kamera dan satu sama lain"]','seni menempatkan dan menggerakkan aktor dalam hubungan dengan kamera dan satu sama lain','Blocking adalah penempatan dan gerakan aktor terhadap kamera dan sesamanya.',1),
('Staging adalah …','["penataan ruang adegan secara keseluruhan: aktor, furnitur, dan kamera", "tanda di lantai untuk aktor", "jadwal rehearsal", "gerakan satu aktor saja"]','penataan ruang adegan secara keseluruhan: aktor, furnitur, dan kamera','Staging menata seluruh ruang adegan.',2),
('Tokoh sebaiknya bergerak atau mengubah posisi setiap …','["2 sampai 3 menit", "20 sampai 30 detik", "hanya di akhir adegan", "setiap kalimat dialog"]','20 sampai 30 detik','Aturan praktis: bergerak atau berubah posisi tiap 20-30 detik.',3),
('Dua orang yang menjaga jarak jauh dalam blocking terasa …','["sangat akrab", "intim", "dingin atau sopan", "mengancam"]','dingin atau sopan','Jarak adalah bahasa: dekat terasa intim/mengancam, jauh terasa dingin/sopan.',4),
('Denah blocking digambar …','["dari samping seperti foto", "dari sudut kamera saja", "dari atas, seperti peta ruangan", "tanpa posisi kamera"]','dari atas, seperti peta ruangan','Denah blocking adalah gambar ruangan dari atas.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000401', 'Posttest Pertemuan 6 - Penyutradaraan', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000401' and title='Posttest Pertemuan 6 - Penyutradaraan' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000401' and title='Posttest Pertemuan 6 - Penyutradaraan' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Kalimat rencana yang jelas untuk kru contohnya …','["\"Kita ambil master dulu, lalu over-the-shoulder Rani, lalu close-up Rani, baru berbalik ke Dimas\"", "\"Pokoknya syuting saja\"", "\"Terserah kameramen\"", "\"Kita lihat saja nanti\""]','"Kita ambil master dulu, lalu over-the-shoulder Rani, lalu close-up Rani, baru berbalik ke Dimas"','Kalimat yang jelas memberi kru rencana yang bisa diikuti.',1),
('Waktu cadangan yang disarankan di akhir jadwal adalah …','["2 jam tanpa kegiatan", "tidak perlu cadangan", "5 menit", "30 menit kosong"]','30 menit kosong','Selalu sisakan 30 menit kosong di akhir jadwal.',2),
('Setup yang diperkirakan "hanya 10 menit" menurut materi hampir selalu memakan …','["seluruh hari", "30 menit", "2 menit", "tepat 10 menit"]','30 menit','Setup 10 menit hampir selalu menjadi 30 menit, alasan adanya cadangan.',3),
('Jika aktor utama terlambat satu jam, rencana cadangan yang masuk akal adalah …','["membatalkan seluruh syuting", "menghapus adegan dari film", "menunggu tanpa melakukan apa-apa", "syuting insert dan reaksi pemain lain dulu tanpa dia"]','syuting insert dan reaksi pemain lain dulu tanpa dia','Angle tanpa aktor utama, seperti insert dan reaksi pemain lain, bisa diambil dulu.',4),
('Saat mengambil angle aktor kedua, hal yang dijaga adalah …','["urutan kredit", "warna poster film", "eyeline agar konsisten dengan angle aktor pertama", "jumlah penonton"]','eyeline agar konsisten dengan angle aktor pertama','Eyeline dijaga konsisten antar angle yang berhadapan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000401', 'Pretest Pertemuan 6 - Penyutradaraan', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000401' and title='Pretest Pertemuan 6 - Penyutradaraan' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000401' and title='Pretest Pertemuan 6 - Penyutradaraan' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Shot list dan denah blocking bagi sutradara di lokasi berfungsi sebagai …','["alat komunikasi agar semua kru bekerja dari gambar yang sama", "pengganti jadwal syuting", "dokumen rahasia sutradara", "hiasan dinding lokasi"]','alat komunikasi agar semua kru bekerja dari gambar yang sama','Keduanya ditunjukkan ke kru sebelum syuting agar bekerja dari gambar yang sama.',1),
('Dalam contoh jadwal syuting, apa yang dicatat kru suara selama 30 detik untuk kebutuhan editor?','["30 detik suara ruangan yang dibutuhkan editor", "musik latar film", "5 menit dialog aktor", "seluruh adegan tanpa gambar"]','30 detik suara ruangan yang dibutuhkan editor','Contoh jadwal merekam 30 detik room tone untuk editor.',2),
('Master shot disyuting dengan cara …','["tanpa aktor", "memainkan seluruh adegan tanpa memotong di tengah, 3 sampai 4 take", "hanya satu kalimat dialog", "setelah insert dan reaksi"]','memainkan seluruh adegan tanpa memotong di tengah, 3 sampai 4 take','Master dimainkan utuh 3-4 take tanpa potong di tengah.',3),
('Sebelum pindah setup setelah master, yang dilakukan adalah …','["istirahat, pindah setup, dan cek hasil master di layar", "menghapus hasil master", "langsung pulang", "mengganti aktor"]','istirahat, pindah setup, dan cek hasil master di layar','Jadwal contoh: istirahat dan cek hasil master sebelum pindah.',4),
('Insert dan reaction shot dalam contoh jadwal diambil pada pukul …','["07.00 sebelum tiba di lokasi", "12.00 sampai 12.30, setelah angle kedua aktor", "sebelum blocking", "setelah semua kru pulang"]','12.00 sampai 12.30, setelah angle kedua aktor','Insert dan reaksi diambil setelah angle aktor pertama dan kedua.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000402', 'Posttest Pertemuan 7 - Penyutradaraan', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000402' and title='Posttest Pertemuan 7 - Penyutradaraan' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000402' and title='Posttest Pertemuan 7 - Penyutradaraan' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Pasangan angle berhadapan sebaiknya memakai …','["jarak acak di tiap sisi", "lensa sangat berbeda agar bervariasi", "tinggi kamera berlawanan ekstrem", "lensa, tinggi, dan jarak yang sama di kedua sisi"]','lensa, tinggi, dan jarak yang sama di kedua sisi','Angle berpasangan disamakan agar potongan bolak-balik seimbang.',1),
('Eyeline yang benar saat mengambil single adalah aktor memandang …','["sedikit melewati lensa ke arah posisi tokoh lain yang sebenarnya", "ke lantai terus-menerus", "lurus ke lensa kamera", "ke arah kru di belakang kamera"]','sedikit melewati lensa ke arah posisi tokoh lain yang sebenarnya','Pandangan sedikit melewati lensa menjaga hubungan antar tokoh.',2),
('Overlap aksi berarti setiap setup dimulai …','["setelah adegan selesai", "tanpa mengulang gerakan apa pun", "tepat di akhir dialog", "beberapa baris lebih awal dan gerakan kecil diulang pada kata yang sama"]','beberapa baris lebih awal dan gerakan kecil diulang pada kata yang sama','Overlap membuat potongan di tengah gerakan tersambung mulus.',3),
('Cutting on action adalah memotong gambar …','["sesudah gerakan selesai lama", "hanya saat dialog berhenti", "saat tokoh sedang bergerak", "sebelum tokoh bergerak"]','saat tokoh sedang bergerak','Cutting on action memotong di tengah gerakan.',4),
('Coverage adegan Menunggu Kabar terdiri dari enam setup, salah satunya …','["wawancara penumpang", "drone shot kota", "close-up HP yang bergetar sebagai insert", "adegan kejar-kejaran"]','close-up HP yang bergetar sebagai insert','Enam setup contoh termasuk insert HP bergetar dan reaksi penumpang.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000402', 'Pretest Pertemuan 7 - Penyutradaraan', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000402' and title='Pretest Pertemuan 7 - Penyutradaraan' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000402' and title='Pretest Pertemuan 7 - Penyutradaraan' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Coverage adalah …','["satu shot terpanjang adegan", "daftar aktor adegan", "jadwal istirahat kru", "seluruh set shot yang direkam untuk satu adegan"]','seluruh set shot yang direkam untuk satu adegan','Coverage adalah set lengkap shot satu adegan dari master sampai insert.',1),
('Two-shot menampilkan …','["benda penting seperti HP", "seluruh lokasi dari jauh", "dua tokoh dalam satu frame, lebih dekat dari master", "satu wajah saja"]','dua tokoh dalam satu frame, lebih dekat dari master','Two-shot menampung dua tokoh dan menunjukkan hubungan keduanya.',2),
('Over-the-shoulder (OTS) diambil dari …','["belakang kamera lain", "balik bahu satu tokoh ke tokoh lain", "atas kepala kedua tokoh", "sudut lantai ruangan"]','balik bahu satu tokoh ke tokoh lain','OTS dari balik bahu membuat dialog terasa intim.',3),
('Insert menampilkan …','["wajah pendengar", "seluruh ruangan adegan", "dua tokoh sekaligus", "benda penting seperti HP, surat, atau minuman yang membawa informasi plot"]','benda penting seperti HP, surat, atau minuman yang membawa informasi plot','Insert menunjukkan benda penting pembawa informasi plot.',4),
('Coverage yang tidak lengkap adalah utang yang dibayar …','["di ruang editing, dengan mahal", "tidak pernah terasa", "oleh penonton", "di lokasi dengan cepat"]','di ruang editing, dengan mahal','Coverage tidak lengkap menyulitkan editor dengan mahal.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000403', 'Posttest Pertemuan 8 - Penyutradaraan', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000403' and title='Posttest Pertemuan 8 - Penyutradaraan' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000403' and title='Posttest Pertemuan 8 - Penyutradaraan' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Shot netral yang sah untuk memindahkan garis aksi contohnya …','["shot lebar lokasi kosong", "dialog tanpa gambar", "close-up benda di meja", "tokoh menatap langsung ke kamera atau kendaraan datang lurus ke kamera"]','tokoh menatap langsung ke kamera atau kendaraan datang lurus ke kamera','Shot netral seperti tatapan ke kamera memindahkan garis secara sah.',1),
('Cara lain memindahkan garis secara sah adalah …','["menggerakkan kamera secara fisik selama shot sehingga penonton melihat perpindahannya", "meminta aktor bertukar tempat tanpa terlihat", "menghapus shot sebelumnya", "memotong diam-diam ke sisi lain"]','menggerakkan kamera secara fisik selama shot sehingga penonton melihat perpindahannya','Gerakan kamera yang terlihat membuat perpindahan garis sah.',2),
('Sebelum setiap setup, sutradara menjaga continuity emosi dengan …','["menaikkan volume suara kru", "mengganti dialog aktor", "mengingatkan aktor di mana emosi adegan berada", "meminta aktor melupakan adegan"]','mengingatkan aktor di mana emosi adegan berada','Ingatkan aktor posisi emosi adegan sebelum setup.',3),
('Latihan memeriksa adegan dialog film favorit dilakukan dengan …','["menyalin poster filmnya", "menghitung jumlah dialog", "menghafal nama aktornya", "menggambar denah sederhana: garis aksi dan sisi kamera pada setiap shot"]','menggambar denah sederhana: garis aksi dan sisi kamera pada setiap shot','Denah sederhana menunjukkan apakah semua shot di satu sisi garis.',4),
('Benda yang dipegang tangan kanan tidak boleh berpindah ke tangan kiri tanpa alasan karena itu melanggar …','["aturan moodboard", "penomoran shot", "screen direction dan continuity secara umum", "jadwal syuting"]','screen direction dan continuity secara umum','Kesinambungan benda adalah bagian continuity umum.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000403', 'Pretest Pertemuan 8 - Penyutradaraan', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000403' and title='Pretest Pertemuan 8 - Penyutradaraan' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000403' and title='Pretest Pertemuan 8 - Penyutradaraan' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Garis aksi atau axis of action adalah …','["garis horizon pada panel", "jalur berjalan aktor ke lokasi", "batas tepi frame kamera", "garis lurus yang ditarik melalui dua tokoh yang sedang berbicara"]','garis lurus yang ditarik melalui dua tokoh yang sedang berbicara','Garis aksi ditarik melalui dua tokoh yang berbicara.',1),
('Selama kamera di satu sisi garis aksi, arah pandang tokoh di layar …','["menghadap kamera semua", "selalu sama-sama ke kanan", "konsisten: A melihat ke kanan, B ke kiri, dan mata mereka bertemu saat dipotong", "berubah setiap shot"]','konsisten: A melihat ke kanan, B ke kiri, dan mata mereka bertemu saat dipotong','Satu sisi garis menjaga arah pandang konsisten.',2),
('Melompati garis aksi dengan sengaja boleh dilakukan bila …','["dilakukan di setiap shot", "disadari dan beralasan, misalnya di titik balik cerita", "aktor memintanya tanpa alasan", "tidak disadari kru"]','disadari dan beralasan, misalnya di titik balik cerita','Pelanggaran harus terasa disengaja, bukan kecelakaan.',3),
('Untuk film pertama, nasihat materi soal aturan 180 derajat adalah …','["abaikan aturan itu", "patuhi dulu, langgar nanti", "langgar selalu agar unik", "hanya patuhi di adegan terakhir"]','patuhi dulu, langgar nanti','Patuhi dulu, langgar nanti setelah paham.',4),
('Continuity emosi berarti emosi tokoh harus …','["hanya dijaga di master shot", "selalu meledak di setiap shot", "berbeda total di tiap angle", "tersambung antar shot dan antar take meski diambil berjam-jam terpisah"]','tersambung antar shot dan antar take meski diambil berjam-jam terpisah','Emosi harus tersambung antar shot dan take.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000404', 'Posttest Pertemuan 9 - Penyutradaraan', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000404' and title='Posttest Pertemuan 9 - Penyutradaraan' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000404' and title='Posttest Pertemuan 9 - Penyutradaraan' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Simulasi dimulai dari analisis adegan, lalu …','["langsung syuting close-up", "gambar denah blocking dan garis aksi, susun shot list coverage, sampaikan rencana, lalu syuting", "memilih poster film", "editing bahan yang belum ada"]','gambar denah blocking dan garis aksi, susun shot list coverage, sampaikan rencana, lalu syuting','Urutan simulasi: analisis, denah, shot list, sampaikan rencana, syuting.',1),
('Selama simulasi, setup sebaiknya dimulai beberapa baris lebih awal agar …','["cutting on action bisa bekerja", "kamera tidak perlu bergerak", "aktor cepat lelah", "dialog menjadi lebih panjang"]','cutting on action bisa bekerja','Overlap aksi membuat cutting on action bekerja.',2),
('Setelah syuting simulasi, yang dicatat adalah …','["harga peralatan", "judul film berikutnya", "angle yang hilang, emosi yang tidak tersambung, dan yang akan diubah berikutnya", "nama penonton pertama"]','angle yang hilang, emosi yang tidak tersambung, dan yang akan diubah berikutnya','Catatan evaluasi bahan menjadi bahan belajar adegan berikutnya.',3),
('Contoh simulasi dua hari membagi kegiatan menjadi …','["hari pertama poster, hari kedua kredit", "hari pertama editing, hari kedua menulis naskah", "dua hari syuting tanpa rehearsal", "hari pertama table read dan blocking, hari kedua syuting coverage 1 menit"]','hari pertama table read dan blocking, hari kedua syuting coverage 1 menit','Hari pertama rehearsal, hari kedua syuting mengikuti jadwal.',4),
('Sebelum pulang dari syuting simulasi, jangan lupa merekam …','["suara kru mengobrol", "room tone 30 detik", "dialog tambahan satu jam", "musik latar penuh"]','room tone 30 detik','Room tone 30 detik direkam sebelum pulang.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000404', 'Pretest Pertemuan 9 - Penyutradaraan', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000404' and title='Pretest Pertemuan 9 - Penyutradaraan' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000404' and title='Pretest Pertemuan 9 - Penyutradaraan' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Table read adalah …','["menghafal dialog di depan cermin", "membaca naskah sendirian di rumah", "duduk melingkar membaca naskah bersama tanpa akting berlebihan", "syuting tanpa kamera"]','duduk melingkar membaca naskah bersama tanpa akting berlebihan','Table read adalah membaca naskah bersama, kadang duduk melingkar.',1),
('Rehearsal menemukan blocking yang jujur, yaitu gerakan yang …','["muncul dari keinginan tokoh, bukan gambar di kepala sutradara", "ditentukan editor", "selalu sama di setiap adegan", "dipaksakan dari denah"]','muncul dari keinginan tokoh, bukan gambar di kepala sutradara','Blocking jujur lahir dari keinginan tokoh.',2),
('Rehearsal membangun kepercayaan karena aktor yang sudah mencoba dan gagal di rehearsal akan …','["menghafal tanpa bermain", "berani mencoba di lokasi", "menolak arahan sutradara", "takut membuat kesalahan"]','berani mencoba di lokasi','Pengalaman mencoba di rehearsal membuat aktor berani di lokasi.',3),
('Untuk film sekolah, rehearsal sederhana terdiri dari …','["tanpa membaca naskah sama sekali", "sepuluh kali syuting penuh", "hanya menonton film lain", "satu table read lalu satu blocking di lokasi sebenarnya tanpa kamera"]','satu table read lalu satu blocking di lokasi sebenarnya tanpa kamera','Satu table read dan satu blocking di lokasi sebenarnya.',4),
('Sutradara yang melewatkan rehearsal biasanya …','["menghabiskan hari syuting mengulang hal yang sama sambil berpikir", "selalu mendapat take terbaik", "tidak membutuhkan blocking", "selesai jauh lebih cepat"]','menghabiskan hari syuting mengulang hal yang sama sambil berpikir','Tanpa rehearsal, hari syuting habis untuk mengulang sambil berpikir.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000405', 'Pretest Pertemuan 10 - Penyutradaraan', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000405' and title='Pretest Pertemuan 10 - Penyutradaraan' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000405' and title='Pretest Pertemuan 10 - Penyutradaraan' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Evaluasi hasil penyutradaraan dimulai setelah bahan terkumpul berupa …','["video adegan dialog 1 menit, denah blocking, dan shot list coverage", "naskah tanpa video", "daftar penonton", "poster dan tiket film"]','video adegan dialog 1 menit, denah blocking, dan shot list coverage','Bahan evaluasi: video 1 menit, denah blocking, shot list coverage.',1),
('Hasil syuting ditonton dua kali: pertama untuk merasakan, kedua untuk …','["memilih musik", "menghitung penonton", "memeriksa dengan daftar kriteria dan memberi skor", "menghafal dialog"]','memeriksa dengan daftar kriteria dan memberi skor','Tontonan kedua memeriksa teknis dengan kriteria di tangan.',2),
('Evaluasi yang hanya mengandalkan perasaan akan …','["menemukan semua masalah", "melewatkan masalah teknis", "selalu paling akurat", "menggantikan kriteria"]','melewatkan masalah teknis','Perasaan saja melewatkan masalah teknis; teknis saja melewatkan hidupnya adegan.',3),
('Kriteria blocking dinilai dari …','["denah tidak diperlukan", "aktor selalu diam", "jumlah gerakan sebanyak mungkin", "gerakan bermakna sesuai subtext dan denah dari atas yang lengkap"]','gerakan bermakna sesuai subtext dan denah dari atas yang lengkap','Blocking dinilai dari makna gerakan dan kelengkapan denah.',4),
('Kriteria coverage dinilai dari …','["jumlah take terbanyak", "durasi terpanjang", "set lengkap master sampai insert dan pasangan angle cocok lensa serta jaraknya", "hanya master dan satu close-up"]','set lengkap master sampai insert dan pasangan angle cocok lensa serta jaraknya','Coverage lengkap memberi editor pilihan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000901', 'Posttest Pertemuan 1 - Produksi & Manajemen Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000901' and title='Posttest Pertemuan 1 - Produksi & Manajemen Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000901' and title='Posttest Pertemuan 1 - Produksi & Manajemen Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Casting pemain, pengurusan izin lokasi, dan pembuatan storyboard dikerjakan pada tahap apa?','["Pengembangan", "Produksi", "Distribusi", "Pra-produksi"]','Pra-produksi','Casting, izin lokasi, jadwal, anggaran, shot list, dan storyboard adalah persiapan sebelum syuting, yaitu pra-produksi.',1),
('Editing, desain suara, musik, dan color grading termasuk tahap apa?','["Pra-produksi", "Produksi", "Pengembangan", "Pasca-produksi"]','Pasca-produksi','Semua pekerjaan setelah pengambilan gambar utama, dari editing sampai credit, adalah pasca-produksi.',2),
('Sebuah film layar lebar bisa syuting hanya empat minggu setelah satu tahun persiapan. Fakta itu menunjukkan apa?','["Syuting adalah tahap terpanjang dalam pembuatan film", "Persiapan tidak terlalu penting bagi hasil film", "Film layar lebar selalu dibuat dengan cepat", "Pekerjaan persiapan sering jauh lebih lama daripada syuting itu sendiri"]','Pekerjaan persiapan sering jauh lebih lama daripada syuting itu sendiri','Hampir semua pekerjaan perfilman adalah bagian yang tidak pernah difoto; persiapan bisa memakan waktu jauh lebih lama daripada syuting.',3),
('Editing sudah dimulai selagi syuting masih berjalan dan rekaman harian langsung dikirim ke tim edit. Hal itu adalah contoh apa?','["Tahap distribusi yang dipercepat", "Kesalahan urutan produksi", "Tahap-tahap produksi yang tumpang tindih", "Syuting tanpa naskah"]','Tahap-tahap produksi yang tumpang tindih','Dalam praktik tahap-tahap produksi sering tumpang tindih, tetapi urutannya tetap menjadi peta kerja.',4),
('Timmu sudah punya naskah final, kru, lokasi berizin, jadwal, dan anggaran. Tahap berikutnya yang paling tepat adalah apa?','["Pengembangan ulang ide dari nol", "Distribusi ke festival", "Produksi, yaitu pengambilan gambar utama", "Pasca-produksi penuh"]','Produksi, yaitu pengambilan gambar utama','Setelah persiapan pra-produksi selesai, tahap berikutnya adalah produksi atau principal photography.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000902', 'Posttest Pertemuan 2 - Produksi & Manajemen Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000902' and title='Posttest Pertemuan 2 - Produksi & Manajemen Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000902' and title='Posttest Pertemuan 2 - Produksi & Manajemen Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Sehari sebelum syuting, taman yang akan dipakai ditutup untuk acara, tetapi syuting tim tetap berjalan. Apa yang menyelamatkan mereka?','["Anggaran yang sangat besar", "Kamera cadangan yang mahal", "Naskah yang lebih panjang", "Rencana cadangan dan call sheet berisi nomor kontak semua orang"]','Rencana cadangan dan call sheet berisi nomor kontak semua orang','Karena punya rencana cadangan dan call sheet, 1st AD bisa memberi tahu seluruh kru dalam satu jam.',1),
('Mengapa anggaran tidak bisa disusun sebelum kebutuhan dari naskah diketahui?','["Karena anggaran hanya dibuat setelah film diputar", "Karena anggaran dihitung dari kebutuhan nyata yang tercatat dari naskah", "Karena naskah tidak berhubungan dengan biaya", "Karena anggaran ditentukan oleh penonton"]','Karena anggaran dihitung dari kebutuhan nyata yang tercatat dari naskah','Kamu tidak bisa menyusun anggaran sebelum tahu apa saja kebutuhan dari naskah.',2),
('Logline dalam contoh latihan pertemuan ini berfungsi untuk apa?','["Mencatat semua pengeluaran harian", "Menulis ide film pendek dalam satu kalimat", "Menandai posisi aktor di lantai", "Mengatur urutan adegan di stripboard"]','Menulis ide film pendek dalam satu kalimat','Latihannya dimulai dengan menulis ide film pendek dalam satu kalimat logline, lalu daftar keputusan pengembangan.',3),
('Daftar cek pra-produksi sebelum hari syuting pertama sebaiknya berisi apa?','["Daftar festival yang akan diikuti tahun depan", "Hal-hal yang harus selesai sebelum syuting, seperti naskah final, izin lokasi, dan call sheet", "Nama-nama penonton pemutaran pertama", "Ulasan film dari kritikus"]','Hal-hal yang harus selesai sebelum syuting, seperti naskah final, izin lokasi, dan call sheet','Daftar cek berisi delapan hal yang harus selesai sebelum hari syuting pertama, misalnya naskah final, izin lokasi, dan call sheet.',4),
('Pra-produksi yang rapi disebut asuransi bagi film karena apa?','["Menjamin film pasti menang festival", "Membuat tim tetap tenang dan bisa bergerak saat rencana berubah", "Menghilangkan semua masalah di lokasi", "Membuat syuting tidak perlu dilakukan"]','Membuat tim tetap tenang dan bisa bergerak saat rencana berubah','Semakin rapi rencanamu, semakin tenang kamu saat rencana itu berubah; pra-produksi bukan birokrasi, melainkan asuransi.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000902', 'Pretest Pertemuan 2 - Produksi & Manajemen Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000902' and title='Pretest Pertemuan 2 - Produksi & Manajemen Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000902' and title='Pretest Pertemuan 2 - Produksi & Manajemen Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Tahap pengembangan adalah saat ide berubah menjadi apa?','["Film yang sudah jadi dan siap diputar", "Jadwal syuting harian yang final", "Naskah dan rencana yang bisa dikerjakan, lengkap dengan ruang lingkup dan pendanaan", "File master untuk distribusi"]','Naskah dan rencana yang bisa dikerjakan, lengkap dengan ruang lingkup dan pendanaan','Di pengembangan, ide ditulis menjadi naskah, ruang lingkup ditentukan, dan pendanaan disiapkan.',1),
('Menambah satu tokoh atau satu lokasi baru pada tahap pengembangan akan berdampak apa?','["Tidak berdampak apa-apa selama idenya bagus", "Menambah biaya, waktu, dan kerumitan produksi", "Selalu membuat film lebih murah", "Hanya berdampak pada tahap distribusi"]','Menambah biaya, waktu, dan kerumitan produksi','Setiap tambahan tokoh atau lokasi menambah biaya, waktu, dan kerumitan, karena itu ruang lingkup harus diputuskan sejak awal.',2),
('Pra-produksi dapat diartikan sebagai apa?','["Semua persiapan yang dilakukan sebelum kamera mulai merekam", "Pengambilan gambar utama di lokasi", "Proses editing setelah syuting selesai", "Pengiriman film ke festival dan platform"]','Semua persiapan yang dilakukan sebelum kamera mulai merekam','Pra-produksi mencakup naskah final, casting, kru, lokasi dan izin, jadwal, anggaran, shot list, dan storyboard.',3),
('Mengapa jadwal syuting belum bisa disusun sebelum lokasi diketahui?','["Karena jadwal hanya boleh dibuat sutradara", "Karena jadwal bergantung pada lokasi mana saja yang dipakai", "Karena lokasi menentukan judul film", "Karena jadwal dibuat setelah distribusi"]','Karena jadwal bergantung pada lokasi mana saja yang dipakai','Butir pra-produksi saling terkait: jadwal tidak bisa disusun sebelum tahu lokasi, dan anggaran tidak bisa disusun sebelum tahu kebutuhan naskah.',4),
('Mengubah satu adegan di atas kertas pada tahap pengembangan dibandingkan mengubahnya di hari syuting adalah...','["Jauh lebih murah, karena di hari syuting perubahan bisa menghabiskan satu hari penuh", "Sama mahalnya", "Lebih mahal, karena kertas lebih sulit diubah", "Tidak mungkin dilakukan di kedua tahap"]','Jauh lebih murah, karena di hari syuting perubahan bisa menghabiskan satu hari penuh','Tahap awal paling murah untuk diperbaiki; mengubah adegan saat syuting berjalan sangat mahal.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000903', 'Posttest Pertemuan 3 - Produksi & Manajemen Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000903' and title='Posttest Pertemuan 3 - Produksi & Manajemen Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000903' and title='Posttest Pertemuan 3 - Produksi & Manajemen Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Di lokasi, properti penting ternyata tidak dibawa karena tidak ada yang mencatatnya dari naskah. Dokumen apa yang seharusnya mencegah hal itu?','["Script breakdown", "Call sheet penonton", "Poster film", "Logline"]','Script breakdown','Breakdown mencatat semua kebutuhan fisik per adegan, termasuk properti, sehingga tidak ada yang terlupakan.',1),
('Isi shot list untuk setiap shot meliputi apa saja?','["Nama penonton dan nomor kursi", "Harga sewa lokasi dan konsumsi", "Judul lagu dan nama penyanyinya", "Ukuran shot, sudut kamera, gerakan, dan perlengkapannya"]','Ukuran shot, sudut kamera, gerakan, dan perlengkapannya','Shot list mendaftar setiap shot beserta ukuran, sudut, gerakan, dan perlengkapan, agar kru kamera menyiapkan alat yang tepat.',2),
('Gambar storyboard tidak perlu bagus. Yang paling penting dari storyboard adalah apa?','["Semua orang membayangkan adegan yang sama", "Warnanya harus seperti film jadi", "Digambar oleh pelukis profesional", "Ukurannya harus sebesar poster"]','Semua orang membayangkan adegan yang sama','Yang penting semua orang membayangkan adegan yang sama, bukan keindahan gambarnya.',3),
('Storyboard membantu menghindari perdebatan soal gambar di lokasi karena apa?','["Storyboard melarang kru berbicara di lokasi", "Storyboard menggantikan peran sutradara", "Sutradara, DOP, dan kru artistik sudah menyepakati tampilan adegan sebelum syuting", "Storyboard membuat waktu syuting berhenti"]','Sutradara, DOP, dan kru artistik sudah menyepakati tampilan adegan sebelum syuting','Kesepakatan visual dibuat sebelum hari syuting, sehingga perdebatan tidak terjadi saat waktu sedang berjalan.',4),
('Breakdown menjadi dasar bagi dokumen apa saja?','["Poster, trailer, dan ulasan", "Tiket, undangan, dan sertifikat", "Shot list, storyboard, jadwal, dan anggaran", "Lirik lagu dan koreografi"]','Shot list, storyboard, jadwal, dan anggaran','Tanpa breakdown kamu tidak tahu apa yang harus disiapkan, berapa biayanya, dan berapa lama syutingnya.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000903', 'Pretest Pertemuan 3 - Produksi & Manajemen Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000903' and title='Pretest Pertemuan 3 - Produksi & Manajemen Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000903' and title='Pretest Pertemuan 3 - Produksi & Manajemen Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Script breakdown adalah langkah pertama untuk apa?','["Mengubah naskah menjadi rencana kerja dengan mencatat kebutuhan fisik tiap adegan", "Menulis ulang dialog agar lebih lucu", "Memilih musik latar film", "Menentukan harga tiket pemutaran"]','Mengubah naskah menjadi rencana kerja dengan mencatat kebutuhan fisik tiap adegan','Breakdown membaca naskah adegan demi adegan dan mencatat pemain, lokasi, properti, kostum, dan efek yang dibutuhkan.',1),
('Shot list disusun oleh sutradara bersama siapa?','["Penonton pertama", "Pemilik lokasi", "Sinematografer atau DOP", "Petugas keamanan sekolah"]','Sinematografer atau DOP','Dari breakdown, sutradara bersama DOP menyusun shot list berisi setiap shot yang akan diambil.',2),
('Fungsi utama storyboard adalah apa?','["Menggantikan naskah sepenuhnya", "Mencatat pengeluaran harian", "Menentukan jadwal tayang film", "Menyepakati tampilan adegan secara visual sebelum hari syuting"]','Menyepakati tampilan adegan secara visual sebelum hari syuting','Storyboard adalah sketsa visual shot demi shot agar semua orang membayangkan adegan yang sama.',3),
('Stripboard adalah apa?','["Papan untuk menempel poster film", "Jadwal syuting dalam bentuk visual, satu strip untuk setiap adegan", "Alat untuk menandai dialog aktor", "Daftar harga peralatan kamera"]','Jadwal syuting dalam bentuk visual, satu strip untuk setiap adegan','Stripboard mengelompokkan adegan berdasarkan lokasi dan waktu cerita agar syuting efisien.',4),
('Semua adegan di kelas diambil pada hari yang sama walaupun urutan ceritanya berbeda. Alasan pengelompokan itu adalah apa?','["Agar aktor tidak perlu menghafal dialog", "Agar cerita menjadi lebih pendek", "Agar kru tidak perlu membongkar dan memasang peralatan dua kali", "Agar editing tidak diperlukan"]','Agar kru tidak perlu membongkar dan memasang peralatan dua kali','Adegan diambil sesuai logistik lokasi, bukan urutan cerita, supaya peralatan tidak dibongkar-pasang berulang.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000904', 'Posttest Pertemuan 4 - Produksi & Manajemen Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000904' and title='Posttest Pertemuan 4 - Produksi & Manajemen Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000904' and title='Posttest Pertemuan 4 - Produksi & Manajemen Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Dalam contoh latihan pertemuan ini, dana cadangan yang disisihkan minimal berapa?','["1 persen dari total anggaran", "50 persen dari total anggaran", "Tidak perlu disisihkan sama sekali", "10 persen dari total anggaran"]','10 persen dari total anggaran','Contohnya menyisihkan minimal 10 persen dari total sebagai dana cadangan.',1),
('Tim baru menghitung pengeluaran di akhir proyek dan menemukan uang habis sebelum editing selesai. Kesalahan mereka adalah apa?','["Terlalu sering memberi makan kru", "Tidak mencatat dan membandingkan pengeluaran harian dengan anggaran", "Memakai lokasi sekolah yang gratis", "Menyisihkan dana cadangan"]','Tidak mencatat dan membandingkan pengeluaran harian dengan anggaran','Tim yang baru menghitung di akhir biasanya menemukan uangnya sudah habis sebelum editing selesai.',2),
('Kalau total anggaran melebihi uang yang ada, pemotongan yang benar adalah apa?','["Memotong konsumsi dan air minum kru", "Memotong izin lokasi", "Memotong dana cadangan sampai habis", "Memotong hal yang tidak mengorbankan cerita, setelah kebutuhan nyata dihitung jujur"]','Memotong hal yang tidak mengorbankan cerita, setelah kebutuhan nyata dihitung jujur','Latihannya meminta menulis apa yang dipotong tanpa mengorbankan cerita; konsumsi dan cadangan adalah kebutuhan sah.',3),
('Kategori biaya pasca-produksi dalam anggaran film pendek contohnya apa?','["Izin lokasi dan transportasi", "Editing dan musik", "Properti dan kostum", "Konsumsi dan air minum"]','Editing dan musik','Kategori biaya meliputi kru dan konsumsi, lokasi dan izin, peralatan, properti dan kostum, transportasi, serta pasca-produksi seperti editing dan musik.',4),
('Mengapa biaya yang ditekan, misalnya lokasi gratis, tetap harus dicatat dengan jujur?','["Supaya anggaran terlihat besar", "Supaya tim tahu apa yang sebenarnya dibutuhkan filmnya", "Supaya penonton tahu lokasi syuting", "Supaya kru bisa meminta bayaran lebih"]','Supaya tim tahu apa yang sebenarnya dibutuhkan filmnya','Pencatatan jujur membuatmu tahu kebutuhan sebenarnya walaupun biayanya ditekan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000904', 'Pretest Pertemuan 4 - Produksi & Manajemen Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000904' and title='Pretest Pertemuan 4 - Produksi & Manajemen Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000904' and title='Pretest Pertemuan 4 - Produksi & Manajemen Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Anggaran film pendek sebaiknya disusun mulai dari apa?','["Jumlah uang yang ada, lalu kebutuhan dipaksakan masuk", "Perkiraan penonton yang akan datang", "Harga kamera termahal di toko", "Kebutuhan nyata dari breakdown yang diberi harga, baru disesuaikan dengan uang yang ada"]','Kebutuhan nyata dari breakdown yang diberi harga, baru disesuaikan dengan uang yang ada','Prinsipnya hitung kebutuhan nyata dulu, baru sesuaikan dengan uang; memulai dari uang membuat kebutuhan penting terpotong diam-diam.',1),
('Mengapa konsumsi kru harus masuk anggaran?','["Karena konsumsi adalah kemewahan kru film", "Karena makanan membuat film lebih panjang", "Karena konsumsi menggantikan gaji semua kru", "Karena kru yang lapar dan kelelahan membuat kesalahan"]','Karena kru yang lapar dan kelelahan membuat kesalahan','Air minum, makanan ringan, dan waktu makan adalah biaya yang sah, bukan kemewahan.',2),
('Contoh kejadian tak terduga yang membuat dana cadangan wajib ada adalah apa?','["Penonton memberi tepuk tangan", "Aktor datang tepat waktu", "Hujan membatalkan adegan luar ruangan atau peralatan rusak", "Lokasi tersedia sesuai izin"]','Hujan membatalkan adegan luar ruangan atau peralatan rusak','Hujan, lokasi yang tiba-tiba tidak bisa dipakai, dan peralatan rusak adalah alasan dana cadangan tidak boleh ditawar.',3),
('Film pelajar bisa menekan biaya dengan cara apa?','["Memakai lokasi gratis seperti sekolah, merangkap peran kru, dan meminjam peralatan", "Tidak memberi makan kru sama sekali", "Tidak meminta izin lokasi", "Menghapus tahap editing"]','Memakai lokasi gratis seperti sekolah, merangkap peran kru, dan meminjam peralatan','Biaya boleh ditekan, tetapi harus dicatat dengan jujur supaya tahu kebutuhan sebenarnya.',4),
('Selama produksi berjalan, pengeluaran sebaiknya bagaimana?','["Baru dihitung setelah film selesai diputar", "Dicatat setiap hari dan dibandingkan dengan anggaran", "Disembunyikan dari produser", "Dicatat hanya jika ada sisa uang"]','Dicatat setiap hari dan dibandingkan dengan anggaran','Produser yang tahu ke mana uang pergi setiap hari tidak akan terkejut di akhir proyek.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000905', 'Posttest Pertemuan 5 - Produksi & Manajemen Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000905' and title='Posttest Pertemuan 5 - Produksi & Manajemen Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000905' and title='Posttest Pertemuan 5 - Produksi & Manajemen Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Jadwal berisi 15 adegan dalam satu hari untuk tim pelajar. Masalah jadwal itu adalah apa?','["Terlalu sedikit untuk satu hari", "Tidak realistis dan akan runtuh di tengah hari membuat tim panik", "Membuat film pasti lebih bagus", "Tidak masalah selama aktor semangat"]','Tidak realistis dan akan runtuh di tengah hari membuat tim panik','Satu hari realistis tim pelajar hanya 4-6 setup; jadwal tidak realistis akan runtuh dan membuat panik.',1),
('Seorang kru bingung harus datang jam berapa dan adegan apa yang diambil dulu. Jawabannya ada di mana?','["Poster film", "Kartu karakter aktor", "Storyboard adegan terakhir", "Call sheet"]','Call sheet','Call sheet adalah satu-satunya sumber kebenaran di hari syuting.',2),
('Adegan kelas yang dalam cerita terjadi pagi, siang, dan sore diambil pada hari yang sama. Logika di baliknya adalah apa?','["Cerita harus selalu diambil sesuai urutan waktu", "Hemat waktu, tenaga, dan uang karena peralatan tidak dibongkar-pasang berulang", "Aktor hanya boleh bekerja satu hari", "Editing tidak bisa menyusun adegan beda hari"]','Hemat waktu, tenaga, dan uang karena peralatan tidak dibongkar-pasang berulang','Itulah logika stripboard: pengelompokan berdasarkan logistik, bukan urutan cerita.',3),
('Nomor rumah sakit terdekat dicantumkan di call sheet sebagai bagian dari apa?','["Daftar lokasi cadangan", "Kontak festival film", "Nomor darurat untuk keselamatan di lokasi", "Alamat penonton pertama"]','Nomor darurat untuk keselamatan di lokasi','Call sheet mencantumkan nomor darurat termasuk rumah sakit terdekat.',4),
('Call sheet dibagikan kapan agar semua orang siap?','["Setelah syuting selesai", "Saat film diputar perdana", "Malam sebelum hari syuting", "Seminggu setelah wrap"]','Malam sebelum hari syuting','Call sheet dibagikan malam sebelum syuting agar jam kedatangan dan urutan adegan diketahui semua orang.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000905', 'Pretest Pertemuan 5 - Produksi & Manajemen Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000905' and title='Pretest Pertemuan 5 - Produksi & Manajemen Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000905' and title='Pretest Pertemuan 5 - Produksi & Manajemen Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Adegan syuting dikelompokkan berdasarkan apa dalam jadwal?','["Urutan halaman naskah saja", "Lokasi dan waktu cerita, seperti siang atau malam dan interior atau eksterior", "Nama aktor yang paling terkenal", "Warna kostum pemain"]','Lokasi dan waktu cerita, seperti siang atau malam dan interior atau eksterior','Pengelompokan berdasarkan lokasi dan waktu cerita membuat kru tidak membongkar-pasang peralatan berulang kali.',1),
('Ritme setiap setup pada hari syuting yang benar adalah apa?','["Pengambilan gambar, blocking, lighting, latihan", "Blocking, lighting, latihan, lalu pengambilan gambar", "Latihan, pengambilan gambar, blocking, lighting", "Lighting, pengambilan gambar, blocking, latihan"]','Blocking, lighting, latihan, lalu pengambilan gambar','Setiap hari syuting mengikuti ritme blocking bersama aktor, lighting, latihan, baru pengambilan gambar per setup.',2),
('Slate atau clapperboard berfungsi untuk apa?','["Menandai posisi aktor berdiri", "Mengatur jadwal makan kru", "Menandai take agar gambar dan suara bisa disatukan di editing", "Menulis nama penonton"]','Menandai take agar gambar dan suara bisa disatukan di editing','Setiap take ditandai slate agar gambar dan suara bisa disinkronkan saat editing.',3),
('Shot tanpa suara ditandai dengan istilah apa?','["MOS", "Dailies", "Wrap", "Call sheet"]','MOS','Shot tanpa suara ditandai MOS, sedangkan take bersuara ditandai slate.',4),
('Call sheet berisi informasi apa saja?','["Ulasan penonton dan nilai film", "Daftar festival dan tenggatnya", "Lirik musik latar film", "Siapa yang dibutuhkan, urutan adegan, jam kedatangan, lokasi, cuaca, dan nomor darurat"]','Siapa yang dibutuhkan, urutan adegan, jam kedatangan, lokasi, cuaca, dan nomor darurat','Call sheet mengatur satu hari syuting dan menjadi satu-satunya sumber kebenaran di hari itu.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000901', 'Posttest Pertemuan 6 - Produksi & Manajemen Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000901' and title='Posttest Pertemuan 6 - Produksi & Manajemen Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000901' and title='Posttest Pertemuan 6 - Produksi & Manajemen Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Pemilik lokasi berubah pikiran di hari syuting karena izin hanya disampaikan lisan dan dilupakan. Pelajarannya adalah apa?','["Izin tidak pernah diperlukan di film pelajar", "Izin lisan yang dilupakan adalah sumber konflik paling umum; minta izin tertulis", "Syuting saja tanpa memberi tahu pemilik", "Ganti judul film agar pemilik tidak tahu"]','Izin lisan yang dilupakan adalah sumber konflik paling umum; minta izin tertulis','Izin tertulis melindungi tim dan pemilik lokasi karena semua pihak tahu apa yang disepakati.',1),
('Logistik kecil apa yang sering menghentikan satu hari syuting jika dilupakan?','["Poster film yang belum dicetak", "Undangan pemutaran perdana", "Sertifikat untuk kru", "Baterai dan kartu memori cadangan yang siap pakai"]','Baterai dan kartu memori cadangan yang siap pakai','Baterai terisi penuh plus cadangan dan kartu memori kosong terformat plus cadangan sering menjadi penentu hari syuting berjalan atau berhenti.',2),
('Room tone direncanakan direkam di setiap lokasi untuk keperluan apa?','["Menggantikan dialog aktor", "Bahan suara ruangan hening untuk kebutuhan editing suara", "Menandai awal pemutaran film", "Mengukur jumlah penonton"]','Bahan suara ruangan hening untuk kebutuhan editing suara','Daftar periksa hari syuting mencantumkan room tone yang direncanakan di setiap lokasi untuk dipakai di pasca-produksi suara.',3),
('Syuting di jalan raya tanpa pengaman dan memanjat tanpa pengawas dilarang karena apa?','["Hasil gambarnya pasti jelek", "Penonton tidak menyukai adegan jalan", "Keselamatan kru adalah tanggung jawab produksi di lokasi", "Editor tidak bisa memotong adegan itu"]','Keselamatan kru adalah tanggung jawab produksi di lokasi','Jangan syuting di jalan raya tanpa pengaman, jangan memanjat tanpa pengawas, dan siapkan kotak P3K.',4),
('Satu item daftar periksa hari syuting terlewat, misalnya izin lokasi belum beres. Akibat yang mungkin terjadi adalah apa?','["Film otomatis menjadi lebih panjang", "Tidak ada akibat apa pun", "Satu hari syuting bisa berhenti seluruhnya", "Penonton bertambah dua kali lipat"]','Satu hari syuting bisa berhenti seluruhnya','Satu item yang terlewat bisa menghentikan satu hari syuting.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000901', 'Pretest Pertemuan 6 - Produksi & Manajemen Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000901' and title='Pretest Pertemuan 6 - Produksi & Manajemen Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000901' and title='Pretest Pertemuan 6 - Produksi & Manajemen Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Saat meminta izin syuting di sekolah atau pasar, hal apa yang perlu disampaikan kepada pengelola?','["Judul film saja tanpa jadwal", "Nama semua penonton yang akan datang", "Jadwal, jumlah kru, dan apa yang akan direkam", "Rencana distribusi lima tahun ke depan"]','Jadwal, jumlah kru, dan apa yang akan direkam','Izin tertulis diminta dengan menyampaikan jadwal, jumlah kru, dan apa yang akan direkam.',1),
('Release form atau izin tampil adalah apa?','["Izin meminjam kamera sekolah", "Formulir pendaftaran festival", "Formulir persetujuan tampil yang ditandatangani orang yang muncul jelas di film", "Surat izin tidak masuk sekolah"]','Formulir persetujuan tampil yang ditandatangani orang yang muncul jelas di film','Orang yang muncul jelas sebaiknya menandatangani formulir persetujuan tampil.',2),
('Mengapa izin tampil penting terutama jika film diunggah ke platform daring atau dikirim ke festival?','["Platform selalu membayar film tanpa izin", "Festival melarang film berizin", "Tanpa persetujuan, seseorang bisa meminta film diturunkan", "Penonton tidak bisa menonton film berizin"]','Tanpa persetujuan, seseorang bisa meminta film diturunkan','Tanpa persetujuan tampil, seseorang yang muncul di film bisa meminta film diturunkan.',3),
('Keselamatan di lokasi syuting termasuk bagian dari apa?','["Logistik produksi, bukan tambahan belakangan", "Urusan penonton setelah pemutaran", "Tugas editor di ruang edit", "Bagian dari distribusi film"]','Logistik produksi, bukan tambahan belakangan','Keselamatan adalah bagian dari logistik: jangan syuting di jalan raya tanpa pengaman dan siapkan kotak P3K.',4),
('Rencana B dalam perencanaan lokasi disiapkan untuk menghadapi apa?','["Aktor yang memenangkan penghargaan", "Adegan luar ruangan yang batal karena hujan, diganti adegan dalam ruangan", "Penonton yang terlalu banyak", "Musik yang terlalu keras"]','Adegan luar ruangan yang batal karena hujan, diganti adegan dalam ruangan','Cuaca harus direncanakan; selalu punya rencana B agar adegan yang batal punya pengganti.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000902', 'Posttest Pertemuan 7 - Produksi & Manajemen Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000902' and title='Posttest Pertemuan 7 - Produksi & Manajemen Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000902' and title='Posttest Pertemuan 7 - Produksi & Manajemen Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Di lokasi, siapa yang memanggil action dan cut, dan siapa yang memanggil quiet on set dan roll sound?','["1st AD memanggil action; sutradara memanggil quiet on set", "Sutradara memanggil action dan cut; 1st AD memanggil quiet on set dan roll sound", "Produser memanggil semuanya", "Aktor memanggil action untuk dirinya sendiri"]','Sutradara memanggil action dan cut; 1st AD memanggil quiet on set dan roll sound','Hanya 1st AD yang mengatur giliran dan memanggil quiet on set serta roll sound, sedangkan sutradara memanggil action dan cut.',1),
('Mengapa produser dan sutradara sebaiknya tetap dua orang berbeda walaupun peran lain boleh dirangkap?','["Supaya biaya produksi menjadi dua kali lipat", "Karena sutradara tidak boleh datang ke lokasi", "Supaya ada yang menjaga visi kreatif dan ada yang menjaga jadwal serta logistik", "Karena produser harus ikut berakting"]','Supaya ada yang menjaga visi kreatif dan ada yang menjaga jadwal serta logistik','Satu orang boleh merangkap misalnya sutradara-editor, tetapi produser dan sutradara sebaiknya berbeda agar visi dan jadwal sama-sama terjaga.',2),
('Departemen suara dipimpin production sound mixer yang dibantu siapa untuk merekam dialog bersih?','["Operator boom", "Gaffer", "Key grip", "Script supervisor"]','Operator boom','Production sound mixer merekam dialog bersih dibantu operator boom.',3),
('Production designer memimpin departemen apa dan membangun apa?','["Departemen kamera, merancang tampilan gambar", "Departemen produksi, mengurus anggaran", "Pasca-produksi, memotong gambar", "Departemen artistik, membangun dunia visual film"]','Departemen artistik, membangun dunia visual film','Departemen artistik dipimpin production designer yang membangun dunia visual.',4),
('Kalau semua orang berteriak memberi perintah di lokasi, akibatnya apa?','["Syuting menjadi lebih cepat", "Aktor berakting lebih jujur", "Lokasi kacau dan aktor tidak tahu harus mendengarkan siapa", "Kamera merekam lebih jernih"]','Lokasi kacau dan aktor tidak tahu harus mendengarkan siapa','Aturan satu suara komando membuat aktor dan kru tahu instruksi siapa yang harus diikuti.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000902', 'Pretest Pertemuan 7 - Produksi & Manajemen Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000902' and title='Pretest Pertemuan 7 - Produksi & Manajemen Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000902' and title='Pretest Pertemuan 7 - Produksi & Manajemen Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Tugas 1st AD pada hari syuting meliputi apa?','["Menyusun jadwal dari breakdown, menulis call sheet, menjaga waktu, dan keselamatan lokasi", "Menentukan visi kreatif dan arahan pemain saja", "Merekam dialog bersih dengan boom", "Membangun dunia visual film"]','Menyusun jadwal dari breakdown, menulis call sheet, menjaga waktu, dan keselamatan lokasi','1st AD menjalankan hari syuting: jadwal, call sheet, ketepatan waktu, dan keselamatan.',1),
('Rantai komando logistik yang menjawab soal uang, jadwal, dan izin dipimpin oleh siapa?','["Sutradara", "Editor", "Operator boom", "Produser"]','Produser','Rantai kreatif dipimpin sutradara, sedangkan rantai logistik dipimpin produser.',2),
('Departemen kamera yang merancang tampilan gambar dipimpin oleh siapa?','["Production sound mixer", "Script supervisor", "DOP atau sinematografer", "Line producer"]','DOP atau sinematografer','Departemen kamera dipimpin DOP yang merancang tampilan gambar.',3),
('Script supervisor bertugas apa?','["Menjalankan rencana pencahayaan DOP", "Mengurus penyangga kamera dan rigging", "Merekam dialog bersih", "Mencatat kontinuitas setiap take"]','Mencatat kontinuitas setiap take','Script supervisor mencatat kontinuitas, gaffer menjalankan pencahayaan, dan key grip mengurus rigging.',4),
('Gaffer dan key grip masing-masing mengurus apa?','["Gaffer mencatat kontinuitas; key grip menulis call sheet", "Gaffer menjalankan rencana pencahayaan DOP; key grip mengurus penyangga kamera dan rigging", "Gaffer merekam suara; key grip mengarahkan aktor", "Gaffer mengurus anggaran; key grip mengurus izin"]','Gaffer menjalankan rencana pencahayaan DOP; key grip mengurus penyangga kamera dan rigging','Gaffer menjalankan rencana pencahayaan DOP, sedangkan key grip mengurus penyangga kamera dan rigging.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000903', 'Posttest Pertemuan 8 - Produksi & Manajemen Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000903' and title='Posttest Pertemuan 8 - Produksi & Manajemen Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000903' and title='Posttest Pertemuan 8 - Produksi & Manajemen Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Hujan turun saat adegan luar ruangan akan diambil. Langkah produser yang baik adalah apa?','["Panik dan membubarkan tim hari itu juga", "Mengubah urutan adegan, memindahkan adegan yang bisa dipindah, dan mengabari semua orang secepat mungkin", "Tetap syuting tanpa memberi tahu siapa pun", "Menunggu hujan reda tanpa rencana apa pun"]','Mengubah urutan adegan, memindahkan adegan yang bisa dipindah, dan mengabari semua orang secepat mungkin','Produser yang baik tidak panik: ia mengubah urutan, memindahkan yang bisa dipindah, dan mengabari semua orang.',1),
('Keputusan saat konflik antaranggota tim lebih mudah diterima jika bagaimana?','["Diumumkan sepihak secara tiba-tiba", "Ditentukan oleh penonton", "Dirahasiakan dari seluruh tim", "Diambil bersama, dicatat, dan kembali ke naskah serta jadwal"]','Diambil bersama, dicatat, dan kembali ke naskah serta jadwal','Konflik diselesaikan dengan kembali ke naskah dan jadwal: apa yang terpenting untuk cerita dan apa yang bisa dikorbankan hari ini.',2),
('Kesalahan gambar baru ketahuan di ruang edit, padahal lokasi sudah tidak bisa dipakai lagi. Pelajaran dari kejadian itu adalah apa?','["Editing harus dilakukan sebelum syuting", "Lokasi tidak perlu izin tertulis", "Dailies harus ditonton di akhir hari selagi kesalahan masih bisa diperbaiki", "Aktor harus menghafal dialog lebih keras"]','Dailies harus ditonton di akhir hari selagi kesalahan masih bisa diperbaiki','Yang ketahuan di ruang edit sudah terlambat; dailies ditonton di hari yang sama.',3),
('Aktor utama telat dua jam. Langkah pertama yang paling masuk akal dalam sepuluh menit pertama adalah apa?','["Mengabari tim dan mengambil adegan lain yang bisa dikerjakan tanpa aktor itu lebih dulu", "Membatalkan seluruh produksi", "Menyuruh kru pulang tanpa kabar", "Menghapus adegan aktor utama dari naskah"]','Mengabari tim dan mengambil adegan lain yang bisa dikerjakan tanpa aktor itu lebih dulu','Penyelesaian masalah adalah mengubah urutan adegan, memindahkan yang bisa dipindah, dan mengabari semua orang secepat mungkin.',4),
('Studi kasus taman yang ditutup mendadak membuktikan pra-produksi adalah apa?','["Asuransi yang menyelamatkan syuting, bukan birokrasi", "Hambatan yang memperlambat tim", "Pengganti tahap produksi", "Urusan yang hanya penting untuk film besar"]','Asuransi yang menyelamatkan syuting, bukan birokrasi','Karena punya rencana cadangan dan call sheet berisi kontak semua orang, syuting tetap berjalan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000903', 'Pretest Pertemuan 8 - Produksi & Manajemen Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000903' and title='Pretest Pertemuan 8 - Produksi & Manajemen Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000903' and title='Pretest Pertemuan 8 - Produksi & Manajemen Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Dailies sebaiknya ditonton kapan dan untuk apa?','["Sebulan setelah film diputar, untuk kenang-kenangan", "Di akhir hari syuting, agar kesalahan yang ketahuan masih bisa diperbaiki besok", "Sebelum naskah ditulis, untuk mencari ide", "Hanya oleh penonton saat pemutaran perdana"]','Di akhir hari syuting, agar kesalahan yang ketahuan masih bisa diperbaiki besok','Kesalahan yang ketahuan di hari yang sama masih bisa diperbaiki besok; yang ketahuan di ruang edit sudah terlambat.',1),
('Hari syuting yang baik dimulai bagaimana?','["Aktor datang paling awal menyiapkan lokasi", "Kamera dinyalakan sebelum ada jadwal", "Penonton dipersilakan masuk lebih dulu", "Produser dan 1st AD memastikan lokasi siap lebih dulu sebelum aktor datang"]','Produser dan 1st AD memastikan lokasi siap lebih dulu sebelum aktor datang','Produser dan 1st AD datang paling awal dan pulang paling akhir.',2),
('Contoh masalah yang hampir pasti muncul di hari syuting adalah apa?','["Aktor sakit, lokasi tiba-tiba dipakai orang lain, atau hujan di adegan luar ruangan", "Penonton memberi nilai sempurna", "Festival menerima film sebelum dibuat", "Kamera merekam tanpa baterai"]','Aktor sakit, lokasi tiba-tiba dipakai orang lain, atau hujan di adegan luar ruangan','Tidak ada syuting yang berjalan 100 persen sesuai rencana.',3),
('Kru mendengar kabar perubahan jadwal dari gosip, bukan dari produser. Akibatnya apa?','["Kru bekerja lebih semangat", "Jadwal menjadi lebih rapi", "Kepercayaan pada pimpinan langsung runtuh", "Tidak ada akibat apa pun"]','Kepercayaan pada pimpinan langsung runtuh','Aturan emasnya kabari perubahan sebelum orang lain mengetahuinya dari orang lain.',4),
('Menjadwalkan makan dan istirahat kru termasuk apa?','["Pemborosan yang harus dihapus", "Urusan penonton", "Manajemen produksi, bukan kemewahan", "Tugas editor setelah syuting"]','Manajemen produksi, bukan kemewahan','Kru yang lapar dan kelelahan membuat kesalahan, jadi konsumsi dan istirahat harus dijadwalkan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000904', 'Posttest Pertemuan 9 - Produksi & Manajemen Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000904' and title='Posttest Pertemuan 9 - Produksi & Manajemen Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000904' and title='Posttest Pertemuan 9 - Produksi & Manajemen Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Mengapa revisi gambar setelah picture lock merusak pekerjaan tim lain?','["Poster film harus dicetak ulang", "Penonton harus menonton ulang dari awal", "Suara dan musik yang sudah disesuaikan dengan potongan itu harus diulang pekerjaannya", "Izin lokasi menjadi tidak berlaku"]','Suara dan musik yang sudah disesuaikan dengan potongan itu harus diulang pekerjaannya','Setiap perubahan gambar setelah dikunci merusak pekerjaan suara dan musik; disiplin picture lock tanda tim profesional.',1),
('Menunggu semua syuting selesai baru mulai editing adalah apa?','["Cara paling profesional", "Syarat wajib festival pelajar", "Cara menghemat dana cadangan", "Kesalahan umum pemula, karena pasca-produksi dimulai sejak hari pertama syuting"]','Kesalahan umum pemula, karena pasca-produksi dimulai sejak hari pertama syuting','Rekaman harian dikirim ke tim edit sejak hari pertama syuting.',2),
('Sebelum mengunggah film ke platform daring, hal yang harus diperhatikan adalah apa?','["Jumlah pengikut akun sekolah", "Warna poster film", "Nama file master saja", "Hak musik serta izin narasumber dan lokasi"]','Hak musik serta izin narasumber dan lokasi','Platform daring cocok untuk jangkauan luas, tetapi perhatikan hak musik dan izin sebelum mengunggah.',3),
('Mengirim film ke festival jauh sebelum tenggat bermanfaat untuk apa?','["Menjamin film pasti menang", "Menghindari keterlambatan dan memberi waktu memperbaiki syarat yang belum terpenuhi", "Membuat film lebih panjang", "Menghapus kebutuhan file master"]','Menghindari keterlambatan dan memberi waktu memperbaiki syarat yang belum terpenuhi','Syarat festival dibaca teliti dan film dikirim jauh sebelum tenggat.',4),
('Mencatat reaksi penonton, misalnya adegan yang membingungkan atau membuat bosan, berguna sebagai apa?','["Pengganti laporan produksi", "Bahan perbaikan untuk film berikutnya", "Syarat izin lokasi berikutnya", "Pengganti dana cadangan"]','Bahan perbaikan untuk film berikutnya','Umpan balik adalah distribusi juga: reaksi penonton adalah bahan perbaikan filmmu berikutnya.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000904', 'Pretest Pertemuan 9 - Produksi & Manajemen Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000904' and title='Pretest Pertemuan 9 - Produksi & Manajemen Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000904' and title='Pretest Pertemuan 9 - Produksi & Manajemen Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Assembly cut adalah apa?','["Semua materi dirangkai sesuai urutan naskah sebagai potongan awal", "Potongan final yang siap diputar", "Gambar yang sudah dikunci tidak berubah", "File master untuk distribusi"]','Semua materi dirangkai sesuai urutan naskah sebagai potongan awal','Urutan pasca-produksi dimulai assembly cut, lalu rough cut, kemudian picture lock.',1),
('Rough cut berfungsi untuk menguji apa?','["Kualitas poster film", "Jumlah penonton pemutaran", "Struktur dan ritme cerita dengan potongan yang diperketat", "Harga tiket festival"]','Struktur dan ritme cerita dengan potongan yang diperketat','Rough cut adalah potongan yang diperketat untuk menguji struktur dan ritme cerita.',2),
('Picture lock berarti apa?','["Gambar dikunci dan tidak ada lagi perubahan potongan", "Kamera dikunci di gudang peralatan", "Naskah dikunci sebelum casting", "Lokasi dikunci setelah syuting"]','Gambar dikunci dan tidak ada lagi perubahan potongan','Setelah picture lock, tim suara, musik, dan color grading bekerja penuh.',3),
('Pemutaran sekolah dan komunitas adalah jalur distribusi yang keunggulannya apa?','["Menjamin film dibeli platform besar", "Tidak membutuhkan penonton sama sekali", "Cara tercepat mendapat penonton dan umpan balik jujur", "Menghapus kebutuhan izin tampil"]','Cara tercepat mendapat penonton dan umpan balik jujur','Siapkan juga sesi tanya jawab setelah pemutaran untuk mendapat umpan balik.',4),
('Sebelum mengirim film ke festival pelajar, hal yang harus dibaca teliti adalah apa?','["Ulasan penonton film lain", "Daftar harga kamera terbaru", "Jadwal pelajaran semester depan", "Syaratnya, seperti durasi maksimal, tahun produksi, format file, dan tenggat"]','Syaratnya, seperti durasi maksimal, tahun produksi, format file, dan tenggat','Baca syarat festival dengan teliti lalu kirim jauh sebelum tenggat.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000905', 'Pretest Pertemuan 10 - Produksi & Manajemen Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000905' and title='Pretest Pertemuan 10 - Produksi & Manajemen Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000905' and title='Pretest Pertemuan 10 - Produksi & Manajemen Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Saat wrap, peralatan sewaan harus bagaimana?','["Dikembalikan dalam kondisi baik dan kerusakannya dicatat", "Ditinggalkan di lokasi syuting", "Disimpan tanpa memberi tahu pemiliknya", "Dijual untuk menambah anggaran"]','Dikembalikan dalam kondisi baik dan kerusakannya dicatat','Wrap mencakup mengembalikan peralatan, mengembalikan lokasi seperti semula, dan berterima kasih kepada pemiliknya.',1),
('Mengapa rekaman harus disalin ke dua tempat penyimpanan berbeda saat wrap?','["Agar film menjadi dua kali lebih panjang", "Agar penonton bisa menonton dua kali", "Satu kartu memori yang rusak bisa menghilangkan seluruh rekaman", "Agar editing tidak diperlukan"]','Satu kartu memori yang rusak bisa menghilangkan seluruh rekaman','Satu langkah terlewat di wrap bisa menimbulkan masalah berminggu-minggu kemudian.',2),
('Evaluasi tim 30 menit setelah wrap adalah warisan berharga karena apa?','["Tim berikutnya tidak perlu mengulang kesalahan yang sama", "Menjamin film menang festival", "Menggantikan laporan produksi", "Menghapus kebutuhan pra-produksi berikutnya"]','Tim berikutnya tidak perlu mengulang kesalahan yang sama','Hasil evaluasi ditulis satu halaman dan disimpan bersama paket pra-produksi.',3),
('Laporan produksi membandingkan apa saja?','["Jadwal dan anggaran yang direncanakan dengan yang benar-benar terjadi, plus masalah dan pelajarannya", "Poster film ini dengan poster film lain", "Jumlah penonton dengan jumlah kru", "Judul film dengan judul naskah awal saja"]','Jadwal dan anggaran yang direncanakan dengan yang benar-benar terjadi, plus masalah dan pelajarannya','Laporan berisi perbandingan rencana dan kenyataan, masalah dan penyelesaiannya, serta pelajaran yang dipetik.',4),
('Laporan yang mengakui jadwal molor dan biaya membengkak lebih berguna daripada laporan yang berpura-pura sempurna karena apa?','["Kejujurannya menjadi pelajaran nyata untuk proyek berikutnya", "Membuat tim terlihat lebih hebat", "Menghapus kesalahan yang sudah terjadi", "Menambah dana cadangan secara otomatis"]','Kejujurannya menjadi pelajaran nyata untuk proyek berikutnya','Laporan yang jujur jauh lebih berguna daripada yang berpura-pura semuanya berjalan sempurna.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000601', 'Posttest Pertemuan 1 - Tata Suara & Musik Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000601' and title='Posttest Pertemuan 1 - Tata Suara & Musik Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000601' and title='Posttest Pertemuan 1 - Tata Suara & Musik Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Dua sifat gelombang suara yang wajib dipahami adalah frekuensi dan amplitudo. Keduanya menentukan...','["Frekuensi menentukan tinggi-rendahnya nada (Hertz); amplitudo menentukan keras-pelannya suara (desibel)", "Frekuensi menentukan arah datangnya suara; amplitudo menentukan jarak sumber suara", "Frekuensi menentukan keras-pelannya suara; amplitudo menentukan tinggi-rendahnya nada", "Frekuensi dan amplitudo sama-sama menentukan warna suara musik"]','Frekuensi menentukan tinggi-rendahnya nada (Hertz); amplitudo menentukan keras-pelannya suara (desibel)','Nada diukur dalam Hertz, kekerasan suara diukur dalam desibel.',1),
('Percakapan normal berada di sekitar 60 desibel. Suara di atas berapa desibel yang didengar dalam waktu lama dapat merusak pendengaran?','["Di atas 85 desibel", "Di atas 65 desibel", "Di atas 50 desibel", "Di atas 30 desibel"]','Di atas 85 desibel','Paparan suara di atas 85 desibel dalam waktu lama berbahaya bagi pendengaran.',2),
('Dalam lima lapisan soundtrack, lapisan Foley dan musik masing-masing berfungsi sebagai...','["Foley adalah efek yang direkam ulang sambil menonton gambar seperti langkah kaki; musik adalah skor yang digubah khusus atau lagu yang sudah ada", "Foley dan musik sama-sama berupa dialog tokoh utama", "Foley adalah kata-kata aktor; musik adalah suara suasana tempat", "Foley adalah suara angin dan lalu lintas; musik adalah bunyi pintu dibanting"]','Foley adalah efek yang direkam ulang sambil menonton gambar seperti langkah kaki; musik adalah skor yang digubah khusus atau lagu yang sudah ada','Dialog, ambience, efek suara, Foley, dan musik adalah lima lapisan soundtrack.',3),
('Mengapa keheningan disebut alat yang kuat dalam tata suara film?','["Keheningan menggantikan kebutuhan merekam dialog yang bersih", "Keheningan membuat file video menjadi jauh lebih kecil", "Penonton selalu tertidur saat adegan menjadi hening", "Adegan tanpa suara setelah keramaian bisa terasa lebih kuat daripada musik yang keras"]','Adegan tanpa suara setelah keramaian bisa terasa lebih kuat daripada musik yang keras','Kontras antara ramai dan sunyi menciptakan ketegangan dan penekanan.',4),
('Mengapa suara yang direkam buruk lebih sulit diselamatkan daripada gambar yang kurang terang?','["Suara buruk selalu bisa diganti dengan musik latar yang keras", "Suara buruk hampir tidak bisa diperbaiki di editing, sedangkan gambar kurang terang masih bisa dicerahkan", "Keduanya sama mudahnya diperbaiki dengan satu tombol otomatis", "Gambar kurang terang tidak bisa diubah sama sekali di editing"]','Suara buruk hampir tidak bisa diperbaiki di editing, sedangkan gambar kurang terang masih bisa dicerahkan','Karena itu perekam suara dan penata suara adalah posisi kunci sejajar kamera.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000602', 'Posttest Pertemuan 2 - Tata Suara & Musik Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000602' and title='Posttest Pertemuan 2 - Tata Suara & Musik Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000602' and title='Posttest Pertemuan 2 - Tata Suara & Musik Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Wawancara dua orang berhadapan di kantin yang ramai: mengapa figure-of-eight lebih baik daripada cardioid yang diarahkan ke satu orang?','["Suara kantin yang ramai membuat dialog terdengar lebih jelas", "Cardioid menangkap kedua pembicara sekaligus dari segala arah", "Figure-of-eight di antara keduanya menangkap kedua pembicara dan menolak suara kantin dari samping", "Figure-of-eight menghilangkan kebutuhan memakai mikrofon sama sekali"]','Figure-of-eight di antara keduanya menangkap kedua pembicara dan menolak suara kantin dari samping','Pola depan-belakang dengan penolakan samping ideal untuk dua orang berhadapan.',1),
('Untuk vokal, wawancara satu orang, dan podcast, pola yang paling umum dipakai adalah cardioid karena...','["Ia menangkap suara orang di depannya sambil mengurangi suara dari belakang", "Ia menangkap suara sama kuat dari semua arah ruangan", "Ia menolak suara orang yang ada tepat di depannya", "Ia hanya menangkap suara dari belakang pembicara"]','Ia menangkap suara orang di depannya sambil mengurangi suara dari belakang','Grafik cardioid berbentuk hati: peka di depan, menolak di belakang.',2),
('Sumber suara dalam rekaman kelompok bergerak ke segala arah. Pola yang paling cocok adalah...','["Shotgun, karena sangat terarah ke satu titik sempit", "Supercardioid, karena paling sempit ke depan", "Omnidirectional, karena menangkap sama kuat dari semua arah", "Figure-of-eight, karena menolak suara dari samping"]','Omnidirectional, karena menangkap sama kuat dari semua arah','Omni cocok untuk suasana ruangan dan rekaman kelompok yang bergerak.',3),
('Dialog direkam di lapangan yang luas dari jarak cukup jauh. Pilihan mikrofon yang tepat adalah...','["Mikrofon HP yang dibiarkan di dalam tas", "Shotgun di ujung boom, karena pola lobarnya sangat terarah ke depan", "Mikrofon omnidirectional yang diarahkan ke langit", "Lavalier yang diletakkan di tanah dekat kamera"]','Shotgun di ujung boom, karena pola lobarnya sangat terarah ke depan','Shotgun merekam dialog bersih dari jarak jauh di lokasi syuting.',4),
('Untuk latihan film pelajar, mikrofon HP sebenarnya sudah cukup asalkan...','["HP diletakkan jauh agar menangkap seluruh suasana", "Volume rekaman dinaikkan sampai melewati 0 desibel", "Dialog direkam di tengah jalan raya yang ramai", "Jaraknya dekat dengan sumber suara dan lokasinya tenang"]','Jaraknya dekat dengan sumber suara dan lokasinya tenang','Untuk dialog penting mikrofon eksternal tetap jauh lebih baik.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000602', 'Pretest Pertemuan 2 - Tata Suara & Musik Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000602' and title='Pretest Pertemuan 2 - Tata Suara & Musik Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000602' and title='Pretest Pertemuan 2 - Tata Suara & Musik Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Pola tangkap atau polar pattern mikrofon adalah...','["Peta arah dari mana mikrofon paling peka menangkap suara", "Bentuk fisik gagang mikrofon yang dipegang penyanyi", "Pengaturan volume maksimal pada perekam suara", "Daftar harga mikrofon dari yang termurah sampai termahal"]','Peta arah dari mana mikrofon paling peka menangkap suara','Memilih pola yang salah sama seperti mengarahkan kamera ke arah yang salah.',1),
('Mikrofon lavalier umumnya berpola omnidirectional karena...','["Ia hanya menangkap suara dari belakang pembicara", "Ia menolak semua suara dari samping secara total", "Posisinya menempel di baju dan tidak selalu menghadap mulut, sehingga harus menangkap suara dari segala arah", "Ia dipasang di ujung boom yang diarahkan tepat ke mulut aktor"]','Posisinya menempel di baju dan tidak selalu menghadap mulut, sehingga harus menangkap suara dari segala arah','Omnidirectional menangkap sama kuat dari semua arah dan cocok juga untuk suasana ruangan.',2),
('Pola supercardioid dan hypercardioid adalah...','["Pola khusus untuk merekam musik orkestra dari jarak sangat jauh", "Pola yang menangkap depan dan belakang tetapi menolak samping", "Pola yang menangkap sama kuat dari semua arah berbentuk lingkaran", "Versi cardioid yang lebih sempit ke depan dengan sedikit tangkapan dari belakang, cocok dipakai di tempat ramai"]','Versi cardioid yang lebih sempit ke depan dengan sedikit tangkapan dari belakang, cocok dipakai di tempat ramai','Semakin sempit pola ke depan, semakin terarah tangkapannya di tempat ramai.',3),
('Kelemahan utama mikrofon shotgun adalah...','["Ia tidak bisa dipasang di ujung boom pole", "Ia hanya bisa merekam suara musik, bukan dialog", "Ia menangkap suara dari semua arah tanpa kecuali", "Ia harus dibidik tepat ke sumber suara; sedikit meleset saja kualitasnya langsung turun"]','Ia harus dibidik tepat ke sumber suara; sedikit meleset saja kualitasnya langsung turun','Tabung interferensi membuat shotgun sangat terarah, tetapi menuntut bidikan presisi.',4),
('Prinsip dasar penempatan mikrofon apa pun adalah...','["Naikkan volume semaksimal mungkin agar semua suara tertangkap", "Jauhkan mikrofon agar suara ruangan lebih dominan", "Letakkan mikrofon di belakang kamera agar tidak terlihat", "Dekatkan mikrofon ke sumber suara, bukan menaikkan volumenya"]','Dekatkan mikrofon ke sumber suara, bukan menaikkan volumenya','Jarak dekat menghasilkan dialog bersih; volume besar hanya memperkeras gangguan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000603', 'Posttest Pertemuan 3 - Tata Suara & Musik Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000603' and title='Posttest Pertemuan 3 - Tata Suara & Musik Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000603' and title='Posttest Pertemuan 3 - Tata Suara & Musik Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Saat uji lavalier terdengar bunyi gesekan kain ketika aktor bergerak. Tindakan yang benar adalah...','["Menaikkan volume dialog agar bunyi kain tertutup", "Memindahkan posisi jepit atau menyelipkan pelindung di antara mikrofon dan kain, lalu menguji lagi", "Mengganti seluruh dialog dengan musik latar", "Membiarkannya karena bunyi kain akan hilang sendiri di editing"]','Memindahkan posisi jepit atau menyelipkan pelindung di antara mikrofon dan kain, lalu menguji lagi','Uji sebelum take mencegah bunyi kain merusak adegan.',1),
('Mengapa operator suara tidak boleh percaya meter level saja?','["Karena headphone membuat level rekaman otomatis naik", "Karena dengung AC, motor lewat, dan suara angin hanya ketahuan bila didengarkan dengan headphone", "Karena meter level hanya berfungsi untuk musik, bukan dialog", "Karena meter level selalu menunjukkan angka yang salah"]','Karena dengung AC, motor lewat, dan suara angin hanya ketahuan bila didengarkan dengan headphone','Mendengarkan langsung adalah kebiasaan wajib di setiap sesi rekaman.',2),
('Rekaman cadangan dalam sesi dialog, misalnya dengan perekam HP, berfungsi sebagai...','["Pengaman bila rekaman utama rusak atau terganggu", "Sumber musik latar untuk adegan berikutnya", "Bukti kehadiran kru di lokasi syuting", "Pengganti kebutuhan memakai mikrofon yang baik"]','Pengaman bila rekaman utama rusak atau terganggu','Cadangan menyelamatkan take yang suaranya rusak.',3),
('Dialog terdengar jauh dan bergema karena mikrofon terlalu jauh. Perbaikan yang benar di lokasi adalah...','["Merekam ulang dialog dari jarak yang lebih jauh lagi", "Mendekatkan mikrofon ke aktor, bukan menaikkan volume untuk menambal jarak", "Menambahkan musik keras agar gema tidak terdengar", "Menaikkan volume perekam sampai dialog terdengar keras"]','Mendekatkan mikrofon ke aktor, bukan menaikkan volume untuk menambal jarak','Volume besar memperkeras gema juga; jarak dekat yang menyelesaikan masalah.',4),
('Dialog yang sama direkam dari jarak 2 meter dan 30 cm. Perbedaan yang akan terdengar adalah...','["Rekaman 30 cm hanya menangkap suara ruangan tanpa dialog", "Keduanya terdengar persis sama di headphone", "Rekaman 30 cm dialognya lebih jelas, sedangkan rekaman 2 meter gemanya lebih terasa dan suara ruangan ikut terekam", "Rekaman 2 meter selalu lebih jernih karena menangkap lebih banyak suara"]','Rekaman 30 cm dialognya lebih jelas, sedangkan rekaman 2 meter gemanya lebih terasa dan suara ruangan ikut terekam','Pengalaman jarak ini mengubah cara menempatkan mikrofon selamanya.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000603', 'Pretest Pertemuan 3 - Tata Suara & Musik Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000603' and title='Pretest Pertemuan 3 - Tata Suara & Musik Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000603' and title='Pretest Pertemuan 3 - Tata Suara & Musik Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Teknik boom dalam merekam dialog adalah...','["Mikrofon shotgun di ujung tongkat yang dipegang di atas kepala aktor, di luar frame, mengarah ke mulut", "Perekam suara yang disembunyikan di dalam properti adegan", "Mikrofon kecil yang dijepit di baju aktor dekat mulut", "Mikrofon yang diletakkan di atas kamera menghadap ke langit"]','Mikrofon shotgun di ujung tongkat yang dipegang di atas kepala aktor, di luar frame, mengarah ke mulut','Boom memberi suara natural dan bisa mengikuti aktor yang bergerak.',1),
('Kelebihan dan kelemahan lavalier adalah...','["Memberi suara paling natural, tetapi harus dipegang di atas kepala aktor", "Paling murah, tetapi hanya bisa merekam musik latar", "Praktis untuk adegan bergerak dan aktor yang berjalan jauh dari kamera, tetapi rawan bunyi gesekan kain", "Menolak semua suara ruangan, tetapi tidak bisa dijepit di baju"]','Praktis untuk adegan bergerak dan aktor yang berjalan jauh dari kamera, tetapi rawan bunyi gesekan kain','Lavalier dijepit di baju dekat mulut dan wajib diuji dari gesekan kain.',2),
('Mikrofon yang terlalu jauh dari aktor akan menangkap...','["Hanya dialog tanpa suara ruangan sama sekali", "Lebih banyak gema ruangan daripada suara aktor, sehingga dialog terdengar bergema dan jauh", "Suara aktor yang lebih jernih dan dekat", "Musik latar yang lebih keras daripada dialog"]','Lebih banyak gema ruangan daripada suara aktor, sehingga dialog terdengar bergema dan jauh','Jarak adalah segalanya dalam perekaman dialog.',3),
('Dialog di ruangan kosong berdinding keras sering bergema. Perbaikan di lokasi yang disarankan adalah...','["Membuka semua jendela agar gema keluar ruangan", "Menambahkan benda penyerap suara seperti gorden, kasur, atau karpet, dan mendekatkan mikrofon", "Menaikkan volume perekam sampai maksimal", "Memindahkan aktor menjauhi mikrofon sejauh mungkin"]','Menambahkan benda penyerap suara seperti gorden, kasur, atau karpet, dan mendekatkan mikrofon','Permukaan lunak menyerap pantulan suara yang menyebabkan gema.',4),
('Saat merekam dialog di luar ruangan, perlengkapan yang perlu dipasang pada mikrofon adalah...','["Windscreen berbulu untuk mengurangi bunyi angin", "Kain hitam untuk menutup seluruh mikrofon", "Lampu tambahan agar suara terdengar lebih terang", "Speaker kecil untuk memutar ulang dialog"]','Windscreen berbulu untuk mengurangi bunyi angin','Angin adalah gangguan utama rekaman luar ruangan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000604', 'Posttest Pertemuan 4 - Tata Suara & Musik Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000604' and title='Posttest Pertemuan 4 - Tata Suara & Musik Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000604' and title='Posttest Pertemuan 4 - Tata Suara & Musik Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Nama file seperti Adegan1_RoomTone_Halte.mp4 berguna agar...','["File otomatis terpasang di timeline tanpa campur tangan editor", "Room tone berubah menjadi musik latar adegan", "Editor mudah menemukan room tone yang tepat untuk adegan dan lokasi tersebut", "Ukuran file menjadi lebih kecil saat disimpan"]','Editor mudah menemukan room tone yang tepat untuk adegan dan lokasi tersebut','Penamaan yang jelas mempercepat pekerjaan editing.',1),
('Di tahap editing, room tone diletakkan...','["Di track audio tersendiri di bawah dialog dengan level sangat pelan, dipanjangkan mengikuti durasi adegan", "Hanya di detik pertama adegan lalu dimatikan", "Menggantikan seluruh track dialog yang rusak", "Di atas dialog dengan volume paling keras"]','Di track audio tersendiri di bawah dialog dengan level sangat pelan, dipanjangkan mengikuti durasi adegan','Room tone bekerja diam-diam di bawah dialog.',2),
('Kipas atau AC di lokasi tidak bisa dimatikan saat merekam dialog. Mengapa room tone-nya tetap harus direkam?','["Agar dialog tidak perlu direkam ulang sama sekali", "Agar bunyi kipas bisa dijadikan musik latar film", "Agar penonton tahu merek AC yang dipakai di lokasi", "Agar editor bisa mengurangi noise secara konsisten di seluruh adegan"]','Agar editor bisa mengurangi noise secara konsisten di seluruh adegan','Contoh noise yang konsisten membantu editor membersihkan dialog.',3),
('Pernyataan yang tepat tentang room tone bagi penonton adalah...','["Room tone adalah lapisan suara yang paling keras dalam film", "Penonton tidak akan sadar room tone ada, tetapi mereka akan sadar kalau ia tidak ada", "Tanpa room tone dialog menjadi jauh lebih jelas", "Penonton selalu memperhatikan room tone di setiap adegan"]','Penonton tidak akan sadar room tone ada, tetapi mereka akan sadar kalau ia tidak ada','Ketiadaan room tone membuat potongan terdengar seperti bunyi klik.',4),
('Kantin terdengar ramai, perpustakaan hening dan jauh, jalan raya bising. Perbedaan ini menunjukkan bahwa ambience...','["Hanya berguna untuk menutupi dialog yang rusak", "Ditentukan oleh jenis kamera yang dipakai syuting", "Harus selalu dihilangkan agar dialog terdengar bersih", "Memberi identitas lokasi dan memengaruhi perasaan penonton terhadap adegan"]','Memberi identitas lokasi dan memengaruhi perasaan penonton terhadap adegan','Tiga suasana berbeda langsung memberi tahu penonton di mana mereka berada.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000604', 'Pretest Pertemuan 4 - Tata Suara & Musik Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000604' and title='Pretest Pertemuan 4 - Tata Suara & Musik Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000604' and title='Pretest Pertemuan 4 - Tata Suara & Musik Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Contoh ambience yang memberi identitas sebuah tempat adalah...','["Bunyi tepukan clapperboard di awal take", "Musik orkestra yang hanya didengar penonton", "Dialog tokoh utama yang diucapkan dengan jelas", "Angin dan lalu lintas jauh di jalan, atau suara jangkrik di malam hari"]','Angin dan lalu lintas jauh di jalan, atau suara jangkrik di malam hari','Ambience memberi tahu penonton di mana adegan terjadi.',1),
('Tanpa ambience, sebuah adegan akan terasa...','["Lebih jernih karena dialog tidak terganggu", "Lebih tegang dan dramatis dari biasanya", "Kosong dan palsu, seperti tokoh berbicara di ruang hampa", "Seperti film bisu zaman dahulu"]','Kosong dan palsu, seperti tokoh berbicara di ruang hampa','Suara suasana membuat adegan terasa nyata.',2),
('Room tone terdengar seperti diam, tetapi sebenarnya berisi...','["Musik latar dengan volume sangat kecil", "Keheningan digital yang benar-benar kosong", "Dialog aktor yang diucapkan sangat pelan", "Bunyi AC, kipas, jalan di luar, dan dengung listrik ruangan itu"]','Bunyi AC, kipas, jalan di luar, dan dengung listrik ruangan itu','Diam di sebuah ruangan tidak pernah benar-benar diam.',3),
('Room tone sebaiknya direkam dengan...','["HP yang diletakkan di luar lokasi syuting", "Mikrofon berbeda dari ruangan sebelah agar lebih bersih", "Mikrofon dan posisi yang sama seperti saat merekam dialog", "Volume paling keras agar semua bunyi tertangkap jelas"]','Mikrofon dan posisi yang sama seperti saat merekam dialog','Posisi yang sama membuat room tone menyatu dengan rekaman dialog.',4),
('Room tone perlu direkam ulang setiap kali...','["Kamera berganti lensa untuk shot yang lebih dekat", "Aktor berganti kostum untuk adegan berikutnya", "Sutradara memberikan arahan baru kepada pemain", "Berpindah lokasi atau suasana ruangan berubah, misalnya AC dimatikan atau jendela dibuka"]','Berpindah lokasi atau suasana ruangan berubah, misalnya AC dimatikan atau jendela dibuka','Suara dasar tiap lokasi dan kondisi ruangan berbeda-beda.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000605', 'Posttest Pertemuan 5 - Tata Suara & Musik Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000605' and title='Posttest Pertemuan 5 - Tata Suara & Musik Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000605' and title='Posttest Pertemuan 5 - Tata Suara & Musik Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Suara aksi di lokasi terlalu berisik atau tidak cukup jelas. Yang dilakukan penata suara adalah...','["Menambahkan atau mengganti efek suara itu di pasca-produksi", "Menghapus aksi tersebut dari cerita film", "Mengganti dialog tokoh dengan bunyi efek", "Menaikkan volume seluruh adegan sampai maksimal"]','Menambahkan atau mengganti efek suara itu di pasca-produksi','Banyak efek ditambahkan atau diganti setelah syuting selesai.',1),
('Seniman Foley bekerja dengan cara...','["Memilih lagu terkenal untuk dipasang di adegan", "Merekam semua bunyi sekali jalan tanpa melihat gambar", "Menonton adegan berulang kali dan mengulang gerakannya sampai bunyinya terasa menyatu dengan gambar", "Menulis ulang dialog tokoh agar sesuai bunyi"]','Menonton adegan berulang kali dan mengulang gerakannya sampai bunyinya terasa menyatu dengan gambar','Foley adalah pekerjaan teliti mengikuti gerakan frame demi frame.',2),
('Rekaman langkah di kerikil dipasangkan ke video langkah yang sama. Kesan yang muncul dibanding langkah di lantai adalah...','["Kerikil terasa di luar ruangan dan tergesa-gesa, sedangkan lantai terasa di dalam ruangan", "Lantai terasa di luar ruangan dan kerikil di dalam ruangan", "Kerikil membuat adegan terasa seperti di bawah air", "Keduanya memberi kesan yang persis sama"]','Kerikil terasa di luar ruangan dan tergesa-gesa, sedangkan lantai terasa di dalam ruangan','Permukaan bunyi mengubah kesan tempat dan tempo adegan.',3),
('Suara pintu diambil dari pustaka suara lalu ditempelkan ke momen pintu menutup. Ini adalah contoh...','["Room tone, karena direkam saat ruangan diam", "Foley, karena semua bunyi pintu otomatis termasuk Foley", "Ambience, karena pintu adalah bagian dari suasana ruangan", "Efek suara biasa, karena diambil dari pustaka dan ditempelkan, bukan dibuat sambil menonton gerakan"]','Efek suara biasa, karena diambil dari pustaka dan ditempelkan, bukan dibuat sambil menonton gerakan','Foley selalu dibuat sambil menonton gambar agar sinkron dengan gerakan.',4),
('Mengapa Foley direkam mengikuti gerakan tokoh frame demi frame?','["Agar setiap bunyi sinkron dengan gerakan yang terlihat dan terasa menyatu dengan gambar", "Agar editor tidak perlu memakai track audio sama sekali", "Agar durasi bunyi menjadi lebih panjang dari adegannya", "Agar suara langkah terdengar lebih keras dari dialog"]','Agar setiap bunyi sinkron dengan gerakan yang terlihat dan terasa menyatu dengan gambar','Sinkronisasi bunyi dan gerakan memberi rasa fisik yang dekat.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '31000000-0000-4000-8000-000000000605', 'Pretest Pertemuan 5 - Tata Suara & Musik Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000605' and title='Pretest Pertemuan 5 - Tata Suara & Musik Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='31000000-0000-4000-8000-000000000605' and title='Pretest Pertemuan 5 - Tata Suara & Musik Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Efek suara atau sound effects dalam film berfungsi untuk...','["Menyamakan level volume antar shot dialog", "Memberi informasi tentang apa yang terjadi di layar dan membuat aksi terasa nyata, misalnya pintu dibanting atau gelas pecah", "Menggantikan seluruh dialog tokoh dalam adegan", "Menandai awal dan akhir segmen besar cerita"]','Memberi informasi tentang apa yang terjadi di layar dan membuat aksi terasa nyata, misalnya pintu dibanting atau gelas pecah','Efek suara adalah bunyi aksi dan benda tertentu.',1),
('Foley memberi rasa fisik pada adegan karena penonton dapat merasakan...','["Warna kostum yang dipakai tokoh utama", "Isi pikiran tokoh yang tidak diucapkan", "Judul film yang akan muncul di akhir", "Berat langkah tokoh, permukaan yang diinjak, dan jaraknya dari kamera"]','Berat langkah tokoh, permukaan yang diinjak, dan jaraknya dari kamera','Foley membuat penonton merasakan gerakan, bukan hanya melihatnya.',2),
('Contoh Foley murah yang bisa dibuat sendiri dengan HP adalah...','["Dialog seluruh pemain yang direkam ulang di studio", "Orkestra lengkap untuk musik latar film", "Ledakan besar dan suara pesawat tempur", "Langkah kaki di lantai, tanah, dan kerikil, serta gesekan baju dengan menggerakkan kain di depan mikrofon"]','Langkah kaki di lantai, tanah, dan kerikil, serta gesekan baju dengan menggerakkan kain di depan mikrofon','Foley sederhana bisa direkam di halaman sekolah.',3),
('Kunci membuat Foley yang baik adalah...','["Merekam sambil menonton gambar agar ritme bunyi mengikuti ritme gerakan di layar", "Mengambil bunyi dari film terkenal yang sudah jadi", "Merekam bunyi sekeras mungkin tanpa melihat gambar", "Mempercepat semua bunyi dua kali lipat dari gerakan"]','Merekam sambil menonton gambar agar ritme bunyi mengikuti ritme gerakan di layar','Sinkronisasi dengan gerakan adalah ciri khas Foley.',4),
('Langkah kaki di lantai, tanah, dan kerikil terdengar berbeda karena...','["Penonton tidak bisa membedakan bunyi permukaan apa pun", "Volume langkah selalu sama di semua permukaan", "Mikrofon berubah jenisnya di tiap permukaan", "Permukaan yang diinjak mengubah bunyi dan kesan adegannya"]','Permukaan yang diinjak mengubah bunyi dan kesan adegannya','Permukaan berbeda memberi kesan tempat dan suasana yang berbeda.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000601', 'Posttest Pertemuan 6 - Tata Suara & Musik Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000601' and title='Posttest Pertemuan 6 - Tata Suara & Musik Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000601' and title='Posttest Pertemuan 6 - Tata Suara & Musik Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Take terbaik aktor A rusak di tengah kalimat. Trik editing yang menyelamatkannya adalah...','["Menghapus seluruh kalimat A dari adegan", "Memotong ke wajah aktor B yang mendengarkan sambil membiarkan audio A tetap berjalan di bawahnya", "Mempercepat dialog A dua kali lipat", "Menutup kerusakan dengan musik yang sangat keras"]','Memotong ke wajah aktor B yang mendengarkan sambil membiarkan audio A tetap berjalan di bawahnya','Penonton akan mengira potongan ke wajah pendengar itu disengaja.',1),
('Mengapa level volume dialog antar shot harus disamakan?','["Karena dialog yang tiba-tiba pelan atau keras akan langsung disadari penonton", "Agar musik latar bisa dihilangkan seluruhnya", "Agar semua shot memiliki warna yang seragam", "Agar durasi tiap shot menjadi sama persis"]','Karena dialog yang tiba-tiba pelan atau keras akan langsung disadari penonton','Level yang rata menjaga percakapan mudah diikuti.',2),
('Noise reduction sebaiknya diterapkan dengan cara...','["Secukupnya saja sambil mendengarkan hasilnya dengan headphone agar suara tetap natural", "Semaksimal mungkin sampai latar benar-benar sunyi total", "Tanpa mendengarkan hasil akhirnya sama sekali", "Hanya pada musik latar, bukan pada dialog"]','Secukupnya saja sambil mendengarkan hasilnya dengan headphone agar suara tetap natural','Pengurangan berlebihan membuat suara terdengar artifisial.',3),
('Prinsip merekam dialog yang aman terkait level adalah...','["Level rekaman tidak berpengaruh pada hasil akhir", "Dialog pelan selalu harus dibuang dan direkam ulang", "Lebih baik merekam sedikit pelan daripada pecah karena clipping tidak bisa diperbaiki", "Selalu rekam sekeras mungkin sampai melewati 0 desibel"]','Lebih baik merekam sedikit pelan daripada pecah karena clipping tidak bisa diperbaiki','Suara yang hilang karena clipping tidak dapat dikembalikan.',4),
('Tanpa profil noise, alat noise reduction akan...','["Otomatis merekam ulang dialog di studio", "Bekerja jauh lebih cepat dan bersih", "Mengubah dialog menjadi musik latar", "Hanya menebak bunyi mana yang harus dikurangi, sehingga hasilnya tidak akurat"]','Hanya menebak bunyi mana yang harus dikurangi, sehingga hasilnya tidak akurat','Profil noise memberi tahu alat bunyi latar yang menjadi target pengurangan.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000601', 'Pretest Pertemuan 6 - Tata Suara & Musik Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000601' and title='Pretest Pertemuan 6 - Tata Suara & Musik Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000601' and title='Pretest Pertemuan 6 - Tata Suara & Musik Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Langkah pertama dialog editing adalah...','["Memilih take terbaik untuk setiap kalimat, lalu memotong bagian yang rusak", "Memberi color grading pada shot dialog", "Menambahkan musik latar ke seluruh adegan", "Mengekspor adegan untuk diperiksa penonton"]','Memilih take terbaik untuk setiap kalimat, lalu memotong bagian yang rusak','Dialog editing merapikan rekaman percakapan menjadi alur yang bersih.',1),
('Bagian dialog yang dipotong saat dialog editing antara lain...','["Jeda yang terlalu panjang, bunyi napas yang mengganggu, dan kata yang tertutup suara lain", "Seluruh kalimat penting yang menggerakkan cerita", "Semua jeda napas alami tokoh tanpa kecuali", "Bagian dialog yang terdengar paling jelas"]','Jeda yang terlalu panjang, bunyi napas yang mengganggu, dan kata yang tertutup suara lain','Yang dibuang adalah bagian rusak, bukan isi percakapan.',2),
('Pencegahan noise yang lebih baik daripada perbaikan di editing adalah...','["Mematikan AC atau kipas saat merekam dialog bila bisa, dan mendekatkan mikrofon ke aktor", "Merekam dialog di dekat jalan raya yang ramai", "Menambahkan musik keras di atas seluruh dialog", "Menaikkan volume perekam sampai noise tertutup dialog"]','Mematikan AC atau kipas saat merekam dialog bila bisa, dan mendekatkan mikrofon ke aktor','Rekaman bersih sejak lokasi mengalahkan perbaikan apa pun.',3),
('Alat noise reduction membutuhkan apa sebelum diterapkan ke klip dialog?','["Shot close-up wajah aktor yang berbicara", "File poster film yang sudah selesai dibuat", "Contoh beberapa detik bagian yang hanya berisi noise tanpa dialog, dijadikan profil noise", "Musik latar yang sudah dipilih untuk adegan itu"]','Contoh beberapa detik bagian yang hanya berisi noise tanpa dialog, dijadikan profil noise','Tanpa profil noise, alatnya hanya menebak bunyi yang harus dikurangi.',4),
('ADR atau Automated Dialogue Replacement adalah...','["Musik sementara yang dipasang editor saat merakit potongan awal", "Teknik memotong dialog di jeda napas tokoh", "Alat otomatis yang menghapus noise tanpa campur tangan manusia", "Dialog yang direkam ulang di studio sunyi sambil menonton gambar sampai gerak bibir dan bunyinya sinkron"]','Dialog yang direkam ulang di studio sunyi sambil menonton gambar sampai gerak bibir dan bunyinya sinkron','ADR adalah pilihan terakhir bila dialog lokasi rusak parah.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000602', 'Posttest Pertemuan 7 - Tata Suara & Musik Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000602' and title='Posttest Pertemuan 7 - Tata Suara & Musik Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000602' and title='Posttest Pertemuan 7 - Tata Suara & Musik Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Lagu dari radio mobil membesar menjadi skor saat kamera menjauh dari mobil. Ini menunjukkan...','["Dialog tokoh berubah menjadi lagu", "Suara mobil berubah menjadi Foley langkah kaki", "Film berpindah dari musik diegetik ke non-diegetik dalam satu adegan", "Musik berubah menjadi ambience ruangan"]','Film berpindah dari musik diegetik ke non-diegetik dalam satu adegan','Banyak film berpindah di antara kedua jenis musik ini.',1),
('Temp track yang tidak berizin lolos ke penayangan publik akan menimbulkan...','["Dialog yang terdengar lebih jelas", "Masalah hukum karena memakai musik tanpa izin", "Kenaikan jumlah penonton secara otomatis", "Perubahan resolusi video saat diunggah"]','Masalah hukum karena memakai musik tanpa izin','Temp harus diganti musik berizin sebelum film ditayangkan.',2),
('Memakai lagu terkenal dalam film membutuhkan izin apa saja?','["Hanya izin dari penonton yang menonton film", "Izin sinkronisasi dan izin rekaman masternya", "Hanya menyebutkan nama penyanyinya di credit", "Tidak membutuhkan izin apa pun untuk film pelajar"]','Izin sinkronisasi dan izin rekaman masternya','Karena itu jalan aman film pelajar adalah musik orisinal atau berlisensi bebas.',3),
('Adegan yang sebenarnya tidak sedih diberi musik yang sangat sedih. Hasilnya menurut prinsip musik film adalah...','["Warna adegan berubah menjadi dingin kebiruan", "Adegan langsung menjadi sangat sedih dan mengharukan", "Penonton berhenti memperhatikan dialog tokoh", "Adegan itu tidak otomatis menjadi sedih, karena musik mendukung emosi yang sudah ada, bukan menciptakannya dari nol"]','Adegan itu tidak otomatis menjadi sedih, karena musik mendukung emosi yang sudah ada, bukan menciptakannya dari nol','Emosi harus sudah ada di adegan; musik memperkuatnya.',4),
('Latihan tiga versi musik pada adegan bisu 60 detik membuktikan bahwa...','["Musik ceria cocok untuk semua jenis adegan", "Musik tegang harus selalu berbunyi paling keras", "Musik yang sama bisa mengubah cerita, dan adegan yang kuat seharusnya tetap bekerja meski tanpa musik", "Adegan tanpa musik selalu gagal menyampaikan emosi"]','Musik yang sama bisa mengubah cerita, dan adegan yang kuat seharusnya tetap bekerja meski tanpa musik','Membandingkan versi ceria, tegang, dan tanpa musik melatih kepekaan scoring.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000602', 'Pretest Pertemuan 7 - Tata Suara & Musik Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000602' and title='Pretest Pertemuan 7 - Tata Suara & Musik Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000602' and title='Pretest Pertemuan 7 - Tata Suara & Musik Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Musik dalam film dapat berfungsi untuk hal-hal berikut, kecuali...','["Menandai waktu dan tempat adegan", "Menggantikan kebutuhan merekam dialog yang bersih di lokasi", "Mengungkap perasaan tokoh yang tidak diucapkan", "Membangun ketegangan dan mengatur tempo editing"]','Menggantikan kebutuhan merekam dialog yang bersih di lokasi','Musik juga menjaga kesinambungan antar potongan dan memberi sinyal genre.',1),
('Musik non-diegetik atau skor adalah musik yang...','["Dimainkan band di pesta dalam adegan", "Dinyanyikan tokoh di dalam kamar", "Hanya didengar penonton, sedangkan tokoh dalam cerita tidak mendengar apa-apa", "Berasal dari radio mobil yang didengar tokohnya"]','Hanya didengar penonton, sedangkan tokoh dalam cerita tidak mendengar apa-apa','Orkestra pengiring adegan sedih adalah contoh skor non-diegetik.',2),
('Perbedaan skor dan soundtrack adalah...','["Skor digubah khusus untuk film, biasanya tanpa lirik; soundtrack adalah kumpulan lagu yang muncul di film", "Keduanya sama persis dan hanya berbeda bahasa", "Skor adalah kumpulan lagu terkenal; soundtrack digubah khusus tanpa lirik", "Skor hanya untuk film dokumenter; soundtrack hanya untuk film fiksi"]','Skor digubah khusus untuk film, biasanya tanpa lirik; soundtrack adalah kumpulan lagu yang muncul di film','Skor tanpa lirik tidak bersaing dengan dialog.',3),
('Musik temp atau temp track berbahaya karena...','["Sutradara bisa jatuh cinta padanya (temp love) sampai skor asli terasa salah, dan temp tak berizin bisa menimbulkan masalah hukum", "Temp mengubah warna gambar menjadi kebiruan", "Temp selalu membuat dialog menjadi tidak jelas", "Temp hanya bisa diputar di aplikasi editing tertentu"]','Sutradara bisa jatuh cinta padanya (temp love) sampai skor asli terasa salah, dan temp tak berizin bisa menimbulkan masalah hukum','Temp berguna sebagai alat komunikasi, tetapi harus diganti sebelum tayang.',4),
('Musik film sebaiknya dipikirkan sejak...','["Tidak perlu dipikirkan sama sekali", "Pra-produksi, bukan sebagai tempelan terakhir saat film hampir selesai", "Saat poster film sedang didesain", "Setelah film diekspor dan dibagikan ke penonton"]','Pra-produksi, bukan sebagai tempelan terakhir saat film hampir selesai','Musik adalah jalan paling langsung menuju emosi penonton.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000603', 'Posttest Pertemuan 8 - Tata Suara & Musik Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000603' and title='Posttest Pertemuan 8 - Tata Suara & Musik Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000603' and title='Posttest Pertemuan 8 - Tata Suara & Musik Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Urutan mengatur level satu adegan yang benar adalah...','["Efek suara dulu paling keras, dialog terakhir paling pelan", "Musik dulu paling keras, lalu dialog menyesuaikan di bawahnya", "Dialog dulu sampai jelas, musik diturunkan 2 sampai 4 desibel di bawah dialog, lalu ambience dan efek diletakkan pelan di bawah keduanya", "Semua trek diatur sama keras agar terdengar penuh"]','Dialog dulu sampai jelas, musik diturunkan 2 sampai 4 desibel di bawah dialog, lalu ambience dan efek diletakkan pelan di bawah keduanya','Dialog adalah jangkar campuran suara film.',1),
('Editor pemula hanya mengecek mix dengan earphone bervolume kecil. Akibat yang sering terjadi adalah...','["Dialog menjadi terlalu jelas di semua perangkat", "Warna gambar berubah saat diekspor", "Musik latar hilang dari hasil ekspor", "Hasil akhir terlalu pelan saat diputar di speaker HP"]','Hasil akhir terlalu pelan saat diputar di speaker HP','Karena itu mix wajib dicek di headphone dan speaker HP.',2),
('Patokan level akhir untuk platform seperti YouTube dan syarat utamanya adalah...','["Level berapa pun asal musik terdengar paling dominan", "Sekitar minus 14 LUFS, dengan dialog tetap jelas di perangkat apa pun", "0 LUFS agar suara paling keras di platform", "Minus 40 LUFS agar suara sangat pelan dan halus"]','Sekitar minus 14 LUFS, dengan dialog tetap jelas di perangkat apa pun','Kejelasan dialog di perangkat nyata lebih penting daripada angka semata.',3),
('Sebelum mixing dimulai, gambar film harus sudah...','["Dihapus separuhnya agar durasi lebih pendek", "Diekspor ke semua platform video", "Diberi poster dan judul pembuka", "Dikunci setelah editing selesai (picture lock), lalu dilakukan spotting session"]','Dikunci setelah editing selesai (picture lock), lalu dilakukan spotting session','Mixing bekerja di atas gambar yang sudah final.',4),
('Musik dan ambience berbunyi penuh terus-menerus tanpa jeda sepanjang film. Masalahnya adalah...','["Penonton semakin fokus pada setiap kalimat dialog", "Penonton menjadi kebal terhadap musik dan momen penting kehilangan penekanan", "File hasil ekspor menjadi lebih kecil ukurannya", "Dialog otomatis menjadi jauh lebih jelas"]','Penonton menjadi kebal terhadap musik dan momen penting kehilangan penekanan','Sunyi yang disengaja adalah alat yang kuat dalam mixing.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000603', 'Pretest Pertemuan 8 - Tata Suara & Musik Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000603' and title='Pretest Pertemuan 8 - Tata Suara & Musik Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000603' and title='Pretest Pertemuan 8 - Tata Suara & Musik Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Mixing dalam tata suara film adalah proses...','["Memilih lagu terkenal untuk musik latar film", "Merekam dialog aktor di lokasi syuting", "Menyusun shot mengikuti urutan naskah", "Menyeimbangkan semua trek suara menjadi satu hasil akhir yang seimbang dan jelas"]','Menyeimbangkan semua trek suara menjadi satu hasil akhir yang seimbang dan jelas','Mixing mengatur dialog, musik, ambience, dan efek menjadi satu kesatuan.',1),
('Spotting session dalam alur kerja suara profesional adalah...','["Menonton film bersama dan mencatat kebutuhan suara adegan demi adegan", "Mengekspor hasil akhir untuk platform video", "Memilih lokasi syuting yang paling tenang", "Menguji lavalier dari bunyi gesekan kain"]','Menonton film bersama dan mencatat kebutuhan suara adegan demi adegan','Spotting memetakan kebutuhan suara sebelum trek dirakit.',2),
('Urutan akhir alur mixing profesional setelah trek dirakit adalah...','["Pra-campur per kelompok suara, lalu final mix oleh re-recording mixer yang menyeimbangkan semuanya", "Ekspor dulu, lalu spotting session di akhir", "Color grading dulu, baru merekam room tone", "Final mix dulu, baru merekam suara produksi di lokasi"]','Pra-campur per kelompok suara, lalu final mix oleh re-recording mixer yang menyeimbangkan semuanya','Pada film sekolah semua langkah dilakukan sendiri, tetapi urutannya tetap sama.',3),
('Aturan memberi ruang dalam mixing berarti...','["Dialog harus berhenti agar musik bisa berbunyi penuh", "Ruangan tempat mixing harus sebesar mungkin", "Semua trek harus berbunyi paling keras sepanjang film", "Musik dan ambience tidak berbunyi penuh terus-menerus; keheningan sesaat membuat momen penting terasa lebih besar"]','Musik dan ambience tidak berbunyi penuh terus-menerus; keheningan sesaat membuat momen penting terasa lebih besar','Musik yang tidak pernah berhenti membuat penonton kebal terhadapnya.',4),
('Fade masuk dan keluar musik sebaiknya berdurasi sekitar...','["Setengah durasi film untuk satu kali fade", "10 sampai 15 detik agar musik sangat lama menghilang", "1 sampai 2 detik agar musik yang muncul dan hilang tidak terdengar kasar", "Tanpa fade sama sekali agar musik berhenti mendadak"]','1 sampai 2 detik agar musik yang muncul dan hilang tidak terdengar kasar','Fade yang halus adalah bagian dari mixing yang rapi.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000604', 'Posttest Pertemuan 9 - Tata Suara & Musik Film', 'posttest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000604' and title='Posttest Pertemuan 9 - Tata Suara & Musik Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000604' and title='Posttest Pertemuan 9 - Tata Suara & Musik Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Tanpa penanda clapperboard atau tepukan tangan, menyelaraskan rekaman terpisah menjadi...','["Tidak perlu dilakukan sama sekali", "Pekerjaan menebak-nebak yang melelahkan", "Jauh lebih cepat dan akurat", "Otomatis selesai oleh aplikasi editing"]','Pekerjaan menebak-nebak yang melelahkan','Penanda tepuk di setiap take adalah kebiasaan yang menyelamatkan editing.',1),
('Jika editor memotong dulu baru menyinkronkan audio dan video, akibatnya...','["Pekerjaannya akan berantakan karena sinkronisasi harus dilakukan di tahap assembly sebelum memotong", "Dialog menjadi lebih jelas secara otomatis", "Film selesai lebih cepat dari biasanya", "Musik latar menyatu sendiri dengan gambar"]','Pekerjaannya akan berantakan karena sinkronisasi harus dilakukan di tahap assembly sebelum memotong','Kunci klip tersinkron dulu, baru susun cerita.',2),
('Ketidaksinkronan kecil beberapa frame dapat diperbaiki dengan cara...','["Menurunkan volume dialog sampai tidak terdengar", "Mengganti gambar dengan poster film", "Menghapus seluruh track audio adegan itu", "Menggeser klip audio beberapa frame ke kiri atau kanan, atau memakai alat sinkronisasi otomatis berbasis gelombang"]','Menggeser klip audio beberapa frame ke kiri atau kanan, atau memakai alat sinkronisasi otomatis berbasis gelombang','Geseran kecil cukup untuk meluruskan bibir dan suara.',3),
('Perbedaan frame rate video dan perbedaan sample rate audio adalah dua masalah berbeda karena...','["Keduanya hanya memengaruhi musik latar", "Frame rate yang berbeda membuat gerakan tersendat, sedangkan sample rate yang berbeda membuat suara meleset makin jauh seiring durasi", "Keduanya tidak berpengaruh pada hasil akhir film", "Keduanya membuat warna gambar berubah"]','Frame rate yang berbeda membuat gerakan tersendat, sedangkan sample rate yang berbeda membuat suara meleset makin jauh seiring durasi','Jaga frame rate dan sample rate tetap sama dari syuting sampai ekspor.',4),
('Kebiasaan yang mencegah masalah sinkronisasi sejak lokasi adalah...','["Memakai sample rate berbeda di tiap perangkat", "Merekam dialog tanpa penanda agar lebih natural", "Mengubah frame rate di tengah-tengah syuting", "Memberi penanda tepuk di setiap take, menyamakan sample rate audio di semua perangkat, dan menjaga frame rate tetap sama"]','Memberi penanda tepuk di setiap take, menyamakan sample rate audio di semua perangkat, dan menjaga frame rate tetap sama','Pencegahan di lokasi jauh lebih mudah daripada perbaikan di editing.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000604', 'Pretest Pertemuan 9 - Tata Suara & Musik Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000604' and title='Pretest Pertemuan 9 - Tata Suara & Musik Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000604' and title='Pretest Pertemuan 9 - Tata Suara & Musik Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Otak penonton sangat peka terhadap ketidaksinkronan audio-video karena...','["Dialog yang meleset hanya beberapa frame saja sudah terasa aneh, seperti film yang di-dubbing dengan buruk", "Suara selalu terdengar lebih dulu daripada gambar di dunia nyata", "Penonton selalu menghitung jumlah frame dalam film", "Penonton tidak peduli pada gerak bibir tokoh"]','Dialog yang meleset hanya beberapa frame saja sudah terasa aneh, seperti film yang di-dubbing dengan buruk','Sinkronisasi adalah fondasi semua pekerjaan suara.',1),
('Masalah sinkronisasi muncul karena...','["Suara dan gambar sering direkam perangkat berbeda, misalnya kamera untuk gambar dan perekam audio terpisah untuk dialog yang lebih baik", "Layar penonton terlalu kecil untuk melihat gerak bibir", "Musik latar dipasang sebelum dialog direkam", "Aktor berbicara terlalu cepat saat syuting"]','Suara dan gambar sering direkam perangkat berbeda, misalnya kamera untuk gambar dan perekam audio terpisah untuk dialog yang lebih baik','Dua rekaman terpisah harus disatukan di editing.',2),
('Cara menyelaraskan rekaman suara terpisah dengan gambar di timeline adalah...','["Menghapus audio kamera sebelum melihat bentuk gelombangnya", "Menambahkan musik agar ketidaksinkronan tidak terdengar", "Mempercepat gambar sampai mengikuti suara", "Menyejajarkan puncak gelombang audio perekam eksternal dengan audio dari kamera, lalu mengunci keduanya menjadi satu klip tersinkron"]','Menyejajarkan puncak gelombang audio perekam eksternal dengan audio dari kamera, lalu mengunci keduanya menjadi satu klip tersinkron','Bunyi tepuk yang tajam terlihat dan terdengar jelas di bentuk gelombang.',3),
('Audio direkam pada 44,1 kHz sedangkan kamera pada 48 kHz. Akibatnya...','["Tidak ada akibat apa pun pada sinkronisasi", "Keduanya meleset makin jauh seiring durasi dan harus diperbaiki di sumbernya", "Gambar bergerak lebih halus dari biasanya", "Suara menjadi lebih jernih dari biasanya"]','Keduanya meleset makin jauh seiring durasi dan harus diperbaiki di sumbernya','Sample rate semua perangkat harus disamakan sejak perekaman.',4),
('Di DaVinci Resolve, sinkronisasi otomatis berdasarkan bentuk gelombang ada di menu...','["Fairlight, lalu Export, lalu Based on Waveform", "Clip, lalu Auto Sync Audio, lalu Based on Waveform", "Media, lalu Render, lalu Based on Frame Rate", "Color, lalu Auto Sync Audio, lalu Based on Color"]','Clip, lalu Auto Sync Audio, lalu Based on Waveform','Alat otomatis membandingkan bentuk gelombang kedua rekaman.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


with ins as (
  insert into public.quizzes (lesson_id, title, kind, passing_score)
  select '32000000-0000-4000-8000-000000000605', 'Pretest Pertemuan 10 - Tata Suara & Musik Film', 'pretest', 70
  where not exists (select 1 from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000605' and title='Pretest Pertemuan 10 - Tata Suara & Musik Film' and not is_archived)
  returning id
), qz as (select id from ins union all select id from public.quizzes where lesson_id='32000000-0000-4000-8000-000000000605' and title='Pretest Pertemuan 10 - Tata Suara & Musik Film' and not is_archived limit 1)
insert into public.quiz_questions (quiz_id, kind, question, options, correct_answer, explanation, order_index)
select qz.id, 'mc', v.question, v.options::jsonb, v.correct, v.expl, v.ord
from qz, (values
('Selain file video hasil mix, apa yang harus diserahkan pada proyek soundscape 90 detik?','["Seluruh bahan mentah tanpa hasil mix sama sekali", "Naskah film berikutnya yang akan dibuat", "Daftar trek atau track list yang menjelaskan setiap lapisan suara dan dari mana asalnya", "Poster film dan daftar nama pemain"]','Daftar trek atau track list yang menjelaskan setiap lapisan suara dan dari mana asalnya','Track list menunjukkan rancangan tiap lapisan soundscape.',1),
('Dalam studi kasus pelajar membuka surat pengumuman beasiswa tanpa dialog, lapisan suara yang dirancang adalah...','["Dialog panjang yang menjelaskan isi surat secara rinci", "Suara ledakan dan kejar-kejaran di latar adegan", "Ambience ruang kelas yang sepi, suara kertas dibuka pelan, detak jam dinding, lalu satu nada piano tepat saat matanya membesar", "Musik riang yang keras sejak detik pertama sampai akhir"]','Ambience ruang kelas yang sepi, suara kertas dibuka pelan, detak jam dinding, lalu satu nada piano tepat saat matanya membesar','Penonton memahami seluruh emosi tanpa satu kata pun.',2),
('Musik riang yang keras dipasang sejak detik pertama pada adegan surat beasiswa akan...','["Tidak berpengaruh apa pun pada perasaan penonton", "Membuat adegan terasa jauh lebih menegangkan", "Mengubah emosi adegan secara total karena musik terlalu awal memberi tahu penonton apa yang harus dirasakan", "Membantu penonton mendengar detak jam dinding"]','Mengubah emosi adegan secara total karena musik terlalu awal memberi tahu penonton apa yang harus dirasakan','Penata suara yang baik menahan musik sampai momen yang tepat.',3),
('Rantai kerja soundscape yang benar dimulai dari...','["Mixing dulu, baru merekam Foley dan ambience", "Rekaman yang bersih, kunci gambar dulu, spotting session, rakit trek dialog-ambience-efek-Foley, lalu mixing dan cek di headphone serta speaker HP", "Memasang musik paling keras, lalu menyesuaikan dialog di bawahnya", "Mengekspor dulu, baru merancang kebutuhan suara tiap adegan"]','Rekaman yang bersih, kunci gambar dulu, spotting session, rakit trek dialog-ambience-efek-Foley, lalu mixing dan cek di headphone serta speaker HP','Urutan rantai audio yang benar menghasilkan soundscape yang rapi.',4),
('Daftar periksa sebelum menyerahkan soundscape mencakup pertanyaan berikut, kecuali...','["Apakah poster film sudah dicetak dalam ukuran besar?", "Apakah sudah mencoba adegan itu tanpa musik?", "Apakah musiknya bersaing dengan dialog?", "Apakah musiknya orisinal atau berlisensi bebas?"]','Apakah poster film sudah dicetak dalam ukuran besar?','Pemeriksaan akhir soal lisensi, persaingan dengan dialog, kecocokan waktu-tempat, dan uji tanpa musik.',5)
) as v(question,options,correct,expl,ord)
where not exists (select 1 from public.quiz_questions qq where qq.quiz_id=qz.id);


-- Referensi: tautan Pustaka SINEVERSE per pertemuan materi (hanya bila pertemuan belum punya referensi sejenis)

insert into public.lesson_resources (lesson_id, kind, title, url)
select v.lesson_id::uuid, v.kind, v.title, v.url from (values
('30000000-0000-4000-8000-00000000000a','link','Bacaan Pustaka SINEVERSE: 07 Akting untuk Kamera','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000207'),
('31000000-0000-4000-8000-000000000a01','link','Bacaan Pustaka SINEVERSE: 07 Akting untuk Kamera','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000207'),
('31000000-0000-4000-8000-000000000a02','link','Bacaan Pustaka SINEVERSE: 07 Akting untuk Kamera','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000207'),
('31000000-0000-4000-8000-000000000a03','link','Bacaan Pustaka SINEVERSE: 07 Akting untuk Kamera','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000207'),
('31000000-0000-4000-8000-000000000a04','link','Bacaan Pustaka SINEVERSE: 07 Akting untuk Kamera','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000207'),
('31000000-0000-4000-8000-000000000a05','link','Bacaan Pustaka SINEVERSE: 07 Akting untuk Kamera','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000207'),
('32000000-0000-4000-8000-000000000a01','link','Bacaan Pustaka SINEVERSE: 07 Akting untuk Kamera','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000207'),
('32000000-0000-4000-8000-000000000a02','link','Bacaan Pustaka SINEVERSE: 07 Akting untuk Kamera','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000207'),
('32000000-0000-4000-8000-000000000a03','link','Bacaan Pustaka SINEVERSE: 07 Akting untuk Kamera','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000207'),
('32000000-0000-4000-8000-000000000a04','link','Bacaan Pustaka SINEVERSE: 07 Akting untuk Kamera','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000207'),
('32000000-0000-4000-8000-000000000a05','link','Bacaan Pustaka SINEVERSE: 07 Akting untuk Kamera','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000207'),
('30000000-0000-4000-8000-000000000001','link','Bacaan Pustaka SINEVERSE: 01 Dasar Sinematografi dengan HP','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000201'),
('31000000-0000-4000-8000-000000000101','link','Bacaan Pustaka SINEVERSE: 01 Dasar Sinematografi dengan HP','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000201'),
('31000000-0000-4000-8000-000000000102','link','Bacaan Pustaka SINEVERSE: 01 Dasar Sinematografi dengan HP','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000201'),
('31000000-0000-4000-8000-000000000103','link','Bacaan Pustaka SINEVERSE: 01 Dasar Sinematografi dengan HP','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000201'),
('31000000-0000-4000-8000-000000000104','link','Bacaan Pustaka SINEVERSE: 01 Dasar Sinematografi dengan HP','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000201'),
('31000000-0000-4000-8000-000000000105','link','Bacaan Pustaka SINEVERSE: 01 Dasar Sinematografi dengan HP','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000201'),
('32000000-0000-4000-8000-000000000101','link','Bacaan Pustaka SINEVERSE: 01 Dasar Sinematografi dengan HP','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000201'),
('32000000-0000-4000-8000-000000000102','link','Bacaan Pustaka SINEVERSE: 01 Dasar Sinematografi dengan HP','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000201'),
('32000000-0000-4000-8000-000000000103','link','Bacaan Pustaka SINEVERSE: 01 Dasar Sinematografi dengan HP','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000201'),
('32000000-0000-4000-8000-000000000104','link','Bacaan Pustaka SINEVERSE: 01 Dasar Sinematografi dengan HP','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000201'),
('32000000-0000-4000-8000-000000000105','link','Bacaan Pustaka SINEVERSE: 01 Dasar Sinematografi dengan HP','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000201'),
('30000000-0000-4000-8000-000000000005','link','Bacaan Pustaka SINEVERSE: 05 Editing Film di HP','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000205'),
('31000000-0000-4000-8000-000000000501','link','Bacaan Pustaka SINEVERSE: 05 Editing Film di HP','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000205'),
('31000000-0000-4000-8000-000000000502','link','Bacaan Pustaka SINEVERSE: 05 Editing Film di HP','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000205'),
('31000000-0000-4000-8000-000000000503','link','Bacaan Pustaka SINEVERSE: 05 Editing Film di HP','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000205'),
('31000000-0000-4000-8000-000000000504','link','Bacaan Pustaka SINEVERSE: 05 Editing Film di HP','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000205'),
('31000000-0000-4000-8000-000000000505','link','Bacaan Pustaka SINEVERSE: 05 Editing Film di HP','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000205'),
('32000000-0000-4000-8000-000000000501','link','Bacaan Pustaka SINEVERSE: 05 Editing Film di HP','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000205'),
('32000000-0000-4000-8000-000000000502','link','Bacaan Pustaka SINEVERSE: 05 Editing Film di HP','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000205'),
('32000000-0000-4000-8000-000000000503','link','Bacaan Pustaka SINEVERSE: 05 Editing Film di HP','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000205'),
('32000000-0000-4000-8000-000000000504','link','Bacaan Pustaka SINEVERSE: 05 Editing Film di HP','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000205'),
('32000000-0000-4000-8000-000000000505','link','Bacaan Pustaka SINEVERSE: 05 Editing Film di HP','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000205'),
('30000000-0000-4000-8000-000000000007','link','Bacaan Pustaka SINEVERSE: 08 Film Dokumenter Sekolah','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000208'),
('31000000-0000-4000-8000-000000000701','link','Bacaan Pustaka SINEVERSE: 08 Film Dokumenter Sekolah','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000208'),
('31000000-0000-4000-8000-000000000702','link','Bacaan Pustaka SINEVERSE: 08 Film Dokumenter Sekolah','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000208'),
('31000000-0000-4000-8000-000000000703','link','Bacaan Pustaka SINEVERSE: 08 Film Dokumenter Sekolah','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000208'),
('31000000-0000-4000-8000-000000000704','link','Bacaan Pustaka SINEVERSE: 08 Film Dokumenter Sekolah','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000208'),
('31000000-0000-4000-8000-000000000705','link','Bacaan Pustaka SINEVERSE: 08 Film Dokumenter Sekolah','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000208'),
('32000000-0000-4000-8000-000000000701','link','Bacaan Pustaka SINEVERSE: 08 Film Dokumenter Sekolah','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000208'),
('32000000-0000-4000-8000-000000000702','link','Bacaan Pustaka SINEVERSE: 08 Film Dokumenter Sekolah','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000208'),
('32000000-0000-4000-8000-000000000703','link','Bacaan Pustaka SINEVERSE: 08 Film Dokumenter Sekolah','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000208'),
('32000000-0000-4000-8000-000000000704','link','Bacaan Pustaka SINEVERSE: 08 Film Dokumenter Sekolah','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000208'),
('32000000-0000-4000-8000-000000000705','link','Bacaan Pustaka SINEVERSE: 08 Film Dokumenter Sekolah','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000208'),
('30000000-0000-4000-8000-000000000008','link','Bacaan Pustaka SINEVERSE: 09 Jobdesk Kru dan Produksi Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000209'),
('31000000-0000-4000-8000-000000000801','link','Bacaan Pustaka SINEVERSE: 09 Jobdesk Kru dan Produksi Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000209'),
('31000000-0000-4000-8000-000000000802','link','Bacaan Pustaka SINEVERSE: 09 Jobdesk Kru dan Produksi Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000209'),
('31000000-0000-4000-8000-000000000803','link','Bacaan Pustaka SINEVERSE: 09 Jobdesk Kru dan Produksi Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000209'),
('31000000-0000-4000-8000-000000000804','link','Bacaan Pustaka SINEVERSE: 09 Jobdesk Kru dan Produksi Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000209'),
('31000000-0000-4000-8000-000000000805','link','Bacaan Pustaka SINEVERSE: 09 Jobdesk Kru dan Produksi Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000209'),
('32000000-0000-4000-8000-000000000801','link','Bacaan Pustaka SINEVERSE: 09 Jobdesk Kru dan Produksi Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000209'),
('32000000-0000-4000-8000-000000000802','link','Bacaan Pustaka SINEVERSE: 09 Jobdesk Kru dan Produksi Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000209'),
('32000000-0000-4000-8000-000000000803','link','Bacaan Pustaka SINEVERSE: 09 Jobdesk Kru dan Produksi Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000209'),
('32000000-0000-4000-8000-000000000804','link','Bacaan Pustaka SINEVERSE: 09 Jobdesk Kru dan Produksi Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000209'),
('32000000-0000-4000-8000-000000000805','link','Bacaan Pustaka SINEVERSE: 09 Jobdesk Kru dan Produksi Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000209'),
('30000000-0000-4000-8000-000000000003','link','Bacaan Pustaka SINEVERSE: 03 Storyboard untuk Pemula','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000203'),
('31000000-0000-4000-8000-000000000301','link','Bacaan Pustaka SINEVERSE: 03 Storyboard untuk Pemula','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000203'),
('31000000-0000-4000-8000-000000000302','link','Bacaan Pustaka SINEVERSE: 03 Storyboard untuk Pemula','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000203'),
('31000000-0000-4000-8000-000000000303','link','Bacaan Pustaka SINEVERSE: 03 Storyboard untuk Pemula','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000203'),
('31000000-0000-4000-8000-000000000304','link','Bacaan Pustaka SINEVERSE: 03 Storyboard untuk Pemula','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000203'),
('31000000-0000-4000-8000-000000000305','link','Bacaan Pustaka SINEVERSE: 03 Storyboard untuk Pemula','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000203'),
('32000000-0000-4000-8000-000000000301','link','Bacaan Pustaka SINEVERSE: 03 Storyboard untuk Pemula','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000203'),
('32000000-0000-4000-8000-000000000302','link','Bacaan Pustaka SINEVERSE: 03 Storyboard untuk Pemula','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000203'),
('32000000-0000-4000-8000-000000000303','link','Bacaan Pustaka SINEVERSE: 03 Storyboard untuk Pemula','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000203'),
('32000000-0000-4000-8000-000000000304','link','Bacaan Pustaka SINEVERSE: 03 Storyboard untuk Pemula','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000203'),
('32000000-0000-4000-8000-000000000305','link','Bacaan Pustaka SINEVERSE: 03 Storyboard untuk Pemula','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000203'),
('30000000-0000-4000-8000-000000000002','link','Bacaan Pustaka SINEVERSE: 02 Menulis Naskah Film Pendek','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000202'),
('31000000-0000-4000-8000-000000000201','link','Bacaan Pustaka SINEVERSE: 02 Menulis Naskah Film Pendek','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000202'),
('31000000-0000-4000-8000-000000000202','link','Bacaan Pustaka SINEVERSE: 02 Menulis Naskah Film Pendek','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000202'),
('31000000-0000-4000-8000-000000000203','link','Bacaan Pustaka SINEVERSE: 02 Menulis Naskah Film Pendek','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000202'),
('31000000-0000-4000-8000-000000000204','link','Bacaan Pustaka SINEVERSE: 02 Menulis Naskah Film Pendek','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000202'),
('31000000-0000-4000-8000-000000000205','link','Bacaan Pustaka SINEVERSE: 02 Menulis Naskah Film Pendek','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000202'),
('32000000-0000-4000-8000-000000000201','link','Bacaan Pustaka SINEVERSE: 02 Menulis Naskah Film Pendek','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000202'),
('32000000-0000-4000-8000-000000000202','link','Bacaan Pustaka SINEVERSE: 02 Menulis Naskah Film Pendek','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000202'),
('32000000-0000-4000-8000-000000000203','link','Bacaan Pustaka SINEVERSE: 02 Menulis Naskah Film Pendek','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000202'),
('32000000-0000-4000-8000-000000000204','link','Bacaan Pustaka SINEVERSE: 02 Menulis Naskah Film Pendek','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000202'),
('32000000-0000-4000-8000-000000000205','link','Bacaan Pustaka SINEVERSE: 02 Menulis Naskah Film Pendek','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000202'),
('30000000-0000-4000-8000-000000000004','link','Bacaan Pustaka SINEVERSE: 04 Penyutradaraan Film Pelajar','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000204'),
('31000000-0000-4000-8000-000000000401','link','Bacaan Pustaka SINEVERSE: 04 Penyutradaraan Film Pelajar','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000204'),
('31000000-0000-4000-8000-000000000402','link','Bacaan Pustaka SINEVERSE: 04 Penyutradaraan Film Pelajar','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000204'),
('31000000-0000-4000-8000-000000000403','link','Bacaan Pustaka SINEVERSE: 04 Penyutradaraan Film Pelajar','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000204'),
('31000000-0000-4000-8000-000000000404','link','Bacaan Pustaka SINEVERSE: 04 Penyutradaraan Film Pelajar','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000204'),
('31000000-0000-4000-8000-000000000405','link','Bacaan Pustaka SINEVERSE: 04 Penyutradaraan Film Pelajar','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000204'),
('32000000-0000-4000-8000-000000000401','link','Bacaan Pustaka SINEVERSE: 04 Penyutradaraan Film Pelajar','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000204'),
('32000000-0000-4000-8000-000000000402','link','Bacaan Pustaka SINEVERSE: 04 Penyutradaraan Film Pelajar','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000204'),
('32000000-0000-4000-8000-000000000403','link','Bacaan Pustaka SINEVERSE: 04 Penyutradaraan Film Pelajar','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000204'),
('32000000-0000-4000-8000-000000000404','link','Bacaan Pustaka SINEVERSE: 04 Penyutradaraan Film Pelajar','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000204'),
('32000000-0000-4000-8000-000000000405','link','Bacaan Pustaka SINEVERSE: 04 Penyutradaraan Film Pelajar','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000204'),
('30000000-0000-4000-8000-000000000009','link','Bacaan Pustaka SINEVERSE: 09 Jobdesk Kru dan Produksi Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000209'),
('31000000-0000-4000-8000-000000000901','link','Bacaan Pustaka SINEVERSE: 09 Jobdesk Kru dan Produksi Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000209'),
('31000000-0000-4000-8000-000000000902','link','Bacaan Pustaka SINEVERSE: 09 Jobdesk Kru dan Produksi Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000209'),
('31000000-0000-4000-8000-000000000903','link','Bacaan Pustaka SINEVERSE: 09 Jobdesk Kru dan Produksi Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000209'),
('31000000-0000-4000-8000-000000000904','link','Bacaan Pustaka SINEVERSE: 09 Jobdesk Kru dan Produksi Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000209'),
('31000000-0000-4000-8000-000000000905','link','Bacaan Pustaka SINEVERSE: 09 Jobdesk Kru dan Produksi Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000209'),
('32000000-0000-4000-8000-000000000901','link','Bacaan Pustaka SINEVERSE: 09 Jobdesk Kru dan Produksi Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000209'),
('32000000-0000-4000-8000-000000000902','link','Bacaan Pustaka SINEVERSE: 09 Jobdesk Kru dan Produksi Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000209'),
('32000000-0000-4000-8000-000000000903','link','Bacaan Pustaka SINEVERSE: 09 Jobdesk Kru dan Produksi Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000209'),
('32000000-0000-4000-8000-000000000904','link','Bacaan Pustaka SINEVERSE: 09 Jobdesk Kru dan Produksi Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000209'),
('32000000-0000-4000-8000-000000000905','link','Bacaan Pustaka SINEVERSE: 09 Jobdesk Kru dan Produksi Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000209'),
('30000000-0000-4000-8000-000000000006','link','Bacaan Pustaka SINEVERSE: 06 Tata Suara dan Musik Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000206'),
('31000000-0000-4000-8000-000000000601','link','Bacaan Pustaka SINEVERSE: 06 Tata Suara dan Musik Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000206'),
('31000000-0000-4000-8000-000000000602','link','Bacaan Pustaka SINEVERSE: 06 Tata Suara dan Musik Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000206'),
('31000000-0000-4000-8000-000000000603','link','Bacaan Pustaka SINEVERSE: 06 Tata Suara dan Musik Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000206'),
('31000000-0000-4000-8000-000000000604','link','Bacaan Pustaka SINEVERSE: 06 Tata Suara dan Musik Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000206'),
('31000000-0000-4000-8000-000000000605','link','Bacaan Pustaka SINEVERSE: 06 Tata Suara dan Musik Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000206'),
('32000000-0000-4000-8000-000000000601','link','Bacaan Pustaka SINEVERSE: 06 Tata Suara dan Musik Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000206'),
('32000000-0000-4000-8000-000000000602','link','Bacaan Pustaka SINEVERSE: 06 Tata Suara dan Musik Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000206'),
('32000000-0000-4000-8000-000000000603','link','Bacaan Pustaka SINEVERSE: 06 Tata Suara dan Musik Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000206'),
('32000000-0000-4000-8000-000000000604','link','Bacaan Pustaka SINEVERSE: 06 Tata Suara dan Musik Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000206'),
('32000000-0000-4000-8000-000000000605','link','Bacaan Pustaka SINEVERSE: 06 Tata Suara dan Musik Film','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000206')
) as v(lesson_id,kind,title,url)
where not exists (select 1 from public.lesson_resources r where r.lesson_id=v.lesson_id::uuid and (r.kind='link' or (r.kind='reading' and r.url is not null and r.title not like 'Materi Inti SINEVERSE%')));


-- Pendukung: tautan Pustaka SINEVERSE per pertemuan materi (hanya bila pertemuan belum punya pendukung sejenis)

insert into public.lesson_resources (lesson_id, kind, title, url)
select v.lesson_id::uuid, v.kind, v.title, v.url from (values
('30000000-0000-4000-8000-00000000000a','file','Template Pustaka: 08 Casting Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000108'),
('31000000-0000-4000-8000-000000000a01','file','Template Pustaka: 08 Casting Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000108'),
('31000000-0000-4000-8000-000000000a02','file','Template Pustaka: 09 Talent Release Tanpa Fee','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000109'),
('31000000-0000-4000-8000-000000000a03','file','Template Pustaka: 12 Surat Perjanjian Pemeran Utama','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000112'),
('31000000-0000-4000-8000-000000000a04','file','Template Pustaka: 08 Casting Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000108'),
('31000000-0000-4000-8000-000000000a05','file','Template Pustaka: 09 Talent Release Tanpa Fee','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000109'),
('32000000-0000-4000-8000-000000000a01','file','Template Pustaka: 12 Surat Perjanjian Pemeran Utama','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000112'),
('32000000-0000-4000-8000-000000000a02','file','Template Pustaka: 08 Casting Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000108'),
('32000000-0000-4000-8000-000000000a03','file','Template Pustaka: 09 Talent Release Tanpa Fee','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000109'),
('32000000-0000-4000-8000-000000000a04','file','Template Pustaka: 12 Surat Perjanjian Pemeran Utama','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000112'),
('32000000-0000-4000-8000-000000000a05','file','Template Pustaka: 08 Casting Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000108'),
('30000000-0000-4000-8000-000000000001','file','Template Pustaka: 04 Shot List','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000104'),
('31000000-0000-4000-8000-000000000101','file','Glosarium Pustaka: Shot Size — ELS sampai ECU','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000003'),
('31000000-0000-4000-8000-000000000102','file','Glosarium Pustaka: Aturan 180 Derajat & Rule of Thirds','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000004'),
('31000000-0000-4000-8000-000000000103','file','Template Pustaka: 04 Shot List','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000104'),
('31000000-0000-4000-8000-000000000104','file','Template Pustaka: 05 Continuity Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000105'),
('31000000-0000-4000-8000-000000000105','file','Glosarium Pustaka: Shot Size — ELS sampai ECU','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000003'),
('32000000-0000-4000-8000-000000000101','file','Glosarium Pustaka: Aturan 180 Derajat & Rule of Thirds','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000004'),
('32000000-0000-4000-8000-000000000102','file','Template Pustaka: 04 Shot List','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000104'),
('32000000-0000-4000-8000-000000000103','file','Template Pustaka: 05 Continuity Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000105'),
('32000000-0000-4000-8000-000000000104','file','Glosarium Pustaka: Shot Size — ELS sampai ECU','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000003'),
('32000000-0000-4000-8000-000000000105','file','Glosarium Pustaka: Aturan 180 Derajat & Rule of Thirds','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000004'),
('30000000-0000-4000-8000-000000000005','file','Template Pustaka: 05 Continuity Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000105'),
('31000000-0000-4000-8000-000000000501','file','Template Pustaka: 05 Continuity Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000105'),
('31000000-0000-4000-8000-000000000502','file','Template Pustaka: 06 Sound Report','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000106'),
('31000000-0000-4000-8000-000000000503','file','Template Pustaka: 05 Continuity Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000105'),
('31000000-0000-4000-8000-000000000504','file','Template Pustaka: 06 Sound Report','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000106'),
('31000000-0000-4000-8000-000000000505','file','Template Pustaka: 05 Continuity Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000105'),
('32000000-0000-4000-8000-000000000501','file','Template Pustaka: 06 Sound Report','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000106'),
('32000000-0000-4000-8000-000000000502','file','Template Pustaka: 05 Continuity Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000105'),
('32000000-0000-4000-8000-000000000503','file','Template Pustaka: 06 Sound Report','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000106'),
('32000000-0000-4000-8000-000000000504','file','Template Pustaka: 05 Continuity Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000105'),
('32000000-0000-4000-8000-000000000505','file','Template Pustaka: 06 Sound Report','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000106'),
('30000000-0000-4000-8000-000000000007','file','Template Pustaka: 10 Location Release','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000110'),
('31000000-0000-4000-8000-000000000701','file','Template Pustaka: 10 Location Release','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000110'),
('31000000-0000-4000-8000-000000000702','file','Template Pustaka: 09 Talent Release Tanpa Fee','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000109'),
('31000000-0000-4000-8000-000000000703','file','Template Pustaka: 11 Music Release','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000111'),
('31000000-0000-4000-8000-000000000704','file','Template Pustaka: 10 Location Release','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000110'),
('31000000-0000-4000-8000-000000000705','file','Template Pustaka: 09 Talent Release Tanpa Fee','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000109'),
('32000000-0000-4000-8000-000000000701','file','Template Pustaka: 11 Music Release','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000111'),
('32000000-0000-4000-8000-000000000702','file','Template Pustaka: 10 Location Release','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000110'),
('32000000-0000-4000-8000-000000000703','file','Template Pustaka: 09 Talent Release Tanpa Fee','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000109'),
('32000000-0000-4000-8000-000000000704','file','Template Pustaka: 11 Music Release','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000111'),
('32000000-0000-4000-8000-000000000705','file','Template Pustaka: 10 Location Release','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000110'),
('30000000-0000-4000-8000-000000000008','file','Template Pustaka: 05 Continuity Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000105'),
('31000000-0000-4000-8000-000000000801','file','Template Pustaka: 02 Call Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000102'),
('31000000-0000-4000-8000-000000000802','file','Template Pustaka: 08 Casting Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000108'),
('31000000-0000-4000-8000-000000000803','file','Template Pustaka: 05 Continuity Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000105'),
('31000000-0000-4000-8000-000000000804','file','Template Pustaka: 06 Sound Report','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000106'),
('31000000-0000-4000-8000-000000000805','file','Template Pustaka: 02 Call Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000102'),
('32000000-0000-4000-8000-000000000801','file','Template Pustaka: 08 Casting Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000108'),
('32000000-0000-4000-8000-000000000802','file','Template Pustaka: 05 Continuity Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000105'),
('32000000-0000-4000-8000-000000000803','file','Template Pustaka: 06 Sound Report','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000106'),
('32000000-0000-4000-8000-000000000804','file','Template Pustaka: 02 Call Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000102'),
('32000000-0000-4000-8000-000000000805','file','Template Pustaka: 08 Casting Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000108'),
('30000000-0000-4000-8000-000000000003','file','Template Pustaka: 07 Storyboard','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000107'),
('31000000-0000-4000-8000-000000000301','file','Template Pustaka: 07 Storyboard','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000107'),
('31000000-0000-4000-8000-000000000302','file','Template Pustaka: 04 Shot List','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000104'),
('31000000-0000-4000-8000-000000000303','file','Glosarium Pustaka: Shot Size — ELS sampai ECU','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000003'),
('31000000-0000-4000-8000-000000000304','file','Template Pustaka: 07 Storyboard','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000107'),
('31000000-0000-4000-8000-000000000305','file','Template Pustaka: 04 Shot List','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000104'),
('32000000-0000-4000-8000-000000000301','file','Glosarium Pustaka: Shot Size — ELS sampai ECU','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000003'),
('32000000-0000-4000-8000-000000000302','file','Template Pustaka: 07 Storyboard','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000107'),
('32000000-0000-4000-8000-000000000303','file','Template Pustaka: 04 Shot List','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000104'),
('32000000-0000-4000-8000-000000000304','file','Glosarium Pustaka: Shot Size — ELS sampai ECU','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000003'),
('32000000-0000-4000-8000-000000000305','file','Template Pustaka: 07 Storyboard','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000107'),
('30000000-0000-4000-8000-000000000002','file','Template Pustaka: 03 Script Breakdown','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000103'),
('31000000-0000-4000-8000-000000000201','file','Template Pustaka: 03 Script Breakdown','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000103'),
('31000000-0000-4000-8000-000000000202','file','Template Pustaka: 07 Storyboard','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000107'),
('31000000-0000-4000-8000-000000000203','file','Template Pustaka: 03 Script Breakdown','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000103'),
('31000000-0000-4000-8000-000000000204','file','Template Pustaka: 07 Storyboard','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000107'),
('31000000-0000-4000-8000-000000000205','file','Template Pustaka: 03 Script Breakdown','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000103'),
('32000000-0000-4000-8000-000000000201','file','Template Pustaka: 07 Storyboard','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000107'),
('32000000-0000-4000-8000-000000000202','file','Template Pustaka: 03 Script Breakdown','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000103'),
('32000000-0000-4000-8000-000000000203','file','Template Pustaka: 07 Storyboard','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000107'),
('32000000-0000-4000-8000-000000000204','file','Template Pustaka: 03 Script Breakdown','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000103'),
('32000000-0000-4000-8000-000000000205','file','Template Pustaka: 07 Storyboard','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000107'),
('30000000-0000-4000-8000-000000000004','file','Template Pustaka: 02 Call Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000102'),
('31000000-0000-4000-8000-000000000401','file','Template Pustaka: 02 Call Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000102'),
('31000000-0000-4000-8000-000000000402','file','Template Pustaka: 04 Shot List','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000104'),
('31000000-0000-4000-8000-000000000403','file','Template Pustaka: 05 Continuity Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000105'),
('31000000-0000-4000-8000-000000000404','file','Template Pustaka: 02 Call Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000102'),
('31000000-0000-4000-8000-000000000405','file','Template Pustaka: 04 Shot List','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000104'),
('32000000-0000-4000-8000-000000000401','file','Template Pustaka: 05 Continuity Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000105'),
('32000000-0000-4000-8000-000000000402','file','Template Pustaka: 02 Call Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000102'),
('32000000-0000-4000-8000-000000000403','file','Template Pustaka: 04 Shot List','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000104'),
('32000000-0000-4000-8000-000000000404','file','Template Pustaka: 05 Continuity Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000105'),
('32000000-0000-4000-8000-000000000405','file','Template Pustaka: 02 Call Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000102'),
('30000000-0000-4000-8000-000000000009','file','Template Pustaka: 03 Script Breakdown','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000103'),
('31000000-0000-4000-8000-000000000901','file','Template Pustaka: 01 Budget Produksi','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000101'),
('31000000-0000-4000-8000-000000000902','file','Template Pustaka: 02 Call Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000102'),
('31000000-0000-4000-8000-000000000903','file','Template Pustaka: 03 Script Breakdown','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000103'),
('31000000-0000-4000-8000-000000000904','file','Template Pustaka: 10 Location Release','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000110'),
('31000000-0000-4000-8000-000000000905','file','Template Pustaka: 01 Budget Produksi','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000101'),
('32000000-0000-4000-8000-000000000901','file','Template Pustaka: 02 Call Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000102'),
('32000000-0000-4000-8000-000000000902','file','Template Pustaka: 03 Script Breakdown','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000103'),
('32000000-0000-4000-8000-000000000903','file','Template Pustaka: 10 Location Release','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000110'),
('32000000-0000-4000-8000-000000000904','file','Template Pustaka: 01 Budget Produksi','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000101'),
('32000000-0000-4000-8000-000000000905','file','Template Pustaka: 02 Call Sheet','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000102'),
('30000000-0000-4000-8000-000000000006','file','Template Pustaka: 06 Sound Report','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000106'),
('31000000-0000-4000-8000-000000000601','file','Template Pustaka: 06 Sound Report','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000106'),
('31000000-0000-4000-8000-000000000602','file','Template Pustaka: 11 Music Release','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000111'),
('31000000-0000-4000-8000-000000000603','file','Template Pustaka: 06 Sound Report','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000106'),
('31000000-0000-4000-8000-000000000604','file','Template Pustaka: 11 Music Release','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000111'),
('31000000-0000-4000-8000-000000000605','file','Template Pustaka: 06 Sound Report','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000106'),
('32000000-0000-4000-8000-000000000601','file','Template Pustaka: 11 Music Release','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000111'),
('32000000-0000-4000-8000-000000000602','file','Template Pustaka: 06 Sound Report','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000106'),
('32000000-0000-4000-8000-000000000603','file','Template Pustaka: 11 Music Release','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000111'),
('32000000-0000-4000-8000-000000000604','file','Template Pustaka: 06 Sound Report','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000106'),
('32000000-0000-4000-8000-000000000605','file','Template Pustaka: 11 Music Release','https://sineverse.online/#/pustaka/60000000-0000-0000-0000-000000000111')
) as v(lesson_id,kind,title,url)
where not exists (select 1 from public.lesson_resources r where r.lesson_id=v.lesson_id::uuid and r.kind in ('file','image'));


commit;
