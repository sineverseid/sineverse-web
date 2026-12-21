-- 191: Sineas Cilik memakai bahasa film untuk pengambilan gambar
-- (keputusan Arif 21 Des 2026): Long Shot, Medium Shot, Close Up,
-- Shot Size, Framing, Angle — bukan jauh/sedang/dekat/lebar untuk
-- ukuran gambar. Hanya kursus Membuat Film Pertamaku (Sineas Cilik);
-- kata jauh/sedang/dekat yang bukan istilah ukuran gambar tidak
-- diubah.
do $$
declare
  v_course uuid;
begin
  select id into v_course from courses where title ilike '%film pertamaku%' limit 1;
  if v_course is null then
    raise notice 'kursus Cilik tidak ditemukan, lewati';
    return;
  end if;

  -- Judul pertemuan 6 + judul tugas pertemuan 1 dan 6.
  update lessons l set title = 'Shot Size: Long Shot, Medium Shot, Close Up'
    from modules m
   where l.module_id = m.id and m.course_id = v_course
     and l.title = 'Ukuran Gambar: Lebar, Sedang, Dekat';

  update assignments a set title = 'Tugas Pertemuan 1 — Tiga Shot Size, Tiga Perasaan'
    from lessons l join modules m on m.id = l.module_id
   where a.lesson_id = l.id and m.course_id = v_course
     and a.title = 'Tugas Pertemuan 1 — Tiga Jarak, Tiga Perasaan';

  update assignments a set title = 'Tugas Pertemuan 6 — Long Shot, Medium Shot, Close Up'
    from lessons l join modules m on m.id = l.module_id
   where a.lesson_id = l.id and m.course_id = v_course
     and a.title = 'Tugas Pertemuan 6 — Lebar, Sedang, Dekat';

  -- Isi materi: frasa ukuran gambar menjadi istilah film.
  update lessons l set content =
    replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(
      l.content,
      'tiga hal yang membuat sebuah gambar terasa kuat: jarak kamera, sudut kamera, dan cahaya',
      'tiga hal yang membuat sebuah gambar terasa kuat: Shot Size, Angle, dan cahaya'),
      'Pertama, jarak kamera. Kamera yang jauh menunjukkan',
      'Pertama, Shot Size. Long Shot menunjukkan'),
      'Kamera yang dekat menunjukkan perasaan',
      'Close Up menunjukkan perasaan'),
      'Kedua, sudut kamera.',
      'Kedua, Angle.'),
      'ambil tiga foto temanmu (minta izin dulu, ya) di tempat yang sama: satu dari jauh sampai seluruh badan terlihat, satu dari jarak sedang, dan satu dekat hanya wajahnya',
      'ambil tiga foto satu benda di rumah di tempat yang sama: satu Long Shot sampai seluruh benda terlihat, satu Medium Shot, dan satu Close Up hanya detailnya'),
      'tiga ukuran gambar — lebar, sedang, dan dekat —',
      'tiga Shot Size — Long Shot, Medium Shot, dan Close Up —'),
      'dalam tiga ukuran: lebar, sedang, dan dekat',
      'dalam tiga Shot Size: Long Shot, Medium Shot, dan Close Up'),
      'Beri label tiap gambar: lebar, sedang, dekat',
      'Beri label tiap gambar: Long Shot, Medium Shot, Close Up'),
      'susun gambar lebar, sedang, dan dekat secara bergantian',
      'susun Long Shot, Medium Shot, dan Close Up secara bergantian'),
      'Gambar lebar', 'Long Shot'),
      'gambar lebar', 'Long Shot'),
      'Gambar sedang', 'Medium Shot'),
      'gambar sedang', 'Medium Shot'),
      'Gambar dekat', 'Close Up'),
      'gambar dekat', 'Close Up'),
      'satu gambar sedang terasa akrab', 'satu Medium Shot terasa akrab'),
      'dalam gambar lebar terasa', 'dalam Long Shot terasa')
    from modules m
   where l.module_id = m.id and m.course_id = v_course and l.content is not null;

  -- Deskripsi tugas: frasa ukuran gambar menjadi istilah film.
  update assignments a set description =
    replace(replace(
      a.description,
      'di tempat yang sama: dari jauh, jarak sedang, dan dekat',
      'di tempat yang sama: Long Shot, Medium Shot, dan Close Up'),
      'Buat tiga ukuran gambar: lebar, sedang, dekat',
      'Buat tiga Shot Size: Long Shot, Medium Shot, Close Up')
    from lessons l join modules m on m.id = l.module_id
   where a.lesson_id = l.id and m.course_id = v_course and a.description is not null;
end $$;
