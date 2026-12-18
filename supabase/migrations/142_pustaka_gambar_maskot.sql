-- Pustaka bergambar maskot Saka & Kirana (19 Des 2026, perintah Founder).
-- URL gambar baru illustrations/pustaka-maskot/ supaya cache PWA lama
-- tidak menahan diagram lama; berlaku semua peran termasuk Sineas Muda.
update public.library_items
set body = replace(body, 'illustrations/pustaka/', 'illustrations/pustaka-maskot/')
where body like '%illustrations/pustaka/%';

update public.library_items set image_url = 'https://sineverse.online/illustrations/library-trip-to-the-moon-maskot.svg' where title like 'A Trip to the Moon%';
update public.library_items set image_url = 'https://sineverse.online/illustrations/library-nosferatu-maskot.svg' where title like 'Nosferatu%';
update public.library_items set image_url = 'https://sineverse.online/illustrations/library-shot-size-maskot.svg' where title like 'Glosarium: Shot Size%';
update public.library_items set image_url = 'https://sineverse.online/illustrations/library-180-derajat-maskot.svg' where title like 'Glosarium: Aturan 180%';
update public.library_items set image_url = 'https://sineverse.online/illustrations/library-membaca-film-maskot.svg' where title like 'Membaca Film%';
update public.library_items set image_url = 'https://sineverse.online/illustrations/library-shot-list-maskot.svg' where title like 'Template Shot List%';
update public.library_items set image_url = 'https://sineverse.online/illustrations/library-call-sheet-maskot.svg' where title like 'Template Call Sheet%';
update public.library_items set image_url = 'https://sineverse.online/illustrations/library-storyboard-maskot.svg' where title like 'Template Storyboard%';
update public.library_items set image_url = 'https://sineverse.online/illustrations/library-izin-tampil-lokasi-maskot.svg' where title like 'Formulir Izin%';
