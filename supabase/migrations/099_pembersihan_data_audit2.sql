-- 099 — Pembersihan data kotor audit 2 (keputusan Founder 12 Des 2026).
-- Judul kursus 8 sudah "Mengenal Jobdesk Crew Film" di DB; landing
-- disamakan di frontend. is_verified sekolah TIDAK diubah (direktori).

-- Pesan uji "Ts" milik Siswa Uji di komunitas (24 Nov 2026, tanpa balasan).
delete from public.community_posts
where id = '552a9b88-4b20-43f2-b8d1-bc8d639f9b4d'
  and trim(body) = 'Ts';

-- Username turunan email -> bentuk wajar (tidak bentrok).
update public.profiles
set username = 'arifhidayat1732'
where username = 'arifhidayat1732gmailcom'
  and not exists (select 1 from public.profiles where username = 'arifhidayat1732');

-- Kapitalisasi nama. Jenjang kosong TIDAK ditebak.
update public.profiles
set name = 'Raihan Ramadhan'
where name = 'Raihan ramadhan';

-- Phone placeholder akun uji -> kosong.
update public.profiles
set phone = null
where phone in ('081234567891', '081234567892');

-- Judul modul Inggris -> pola konsisten "Bagian N — Minggu N"
-- (modul SMP memakai "Modul N — ..."; kursus SMA/SMK per minggu).
update public.modules set title = 'Bagian 1 — Minggu 1' where title = 'Section 1 — Minggu 1';
update public.modules set title = 'Bagian 2 — Minggu 2' where title = 'Section 2 — Minggu 2';

-- Kategori KB/FAQ Inggris -> Indonesia konsisten dengan label tampil.
update public.ai_knowledge_base set category = 'Akademi' where category = 'Academy';
update public.ai_knowledge_base set category = 'Etalase' where category = 'Showcase';
update public.ai_faq set category = 'Etalase' where category = 'Showcase';

-- Judul Pustaka "Glossary:" -> "Glosarium:" (kategori sudah Glosarium).
update public.library_items
set title = replace(title, 'Glossary:', 'Glosarium:')
where title like 'Glossary:%';

-- 34 sekolah jenjang kosong: jelas dari awalan nama.
update public.schools set jenjang = 'sma'
where jenjang is null and (name like 'SMA%' or name like 'UPT SMA%');
update public.schools set jenjang = 'smk'
where jenjang is null and (name like 'SMK%' or name like 'UPT SMK%');
