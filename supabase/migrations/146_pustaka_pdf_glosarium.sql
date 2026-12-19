-- 146: PDF Pustaka SINEVERSE untuk dua glosarium tersisa (19 Des 2026).
-- Kop PUSTAKA SINEVERSE, gambar contoh tiap bab, penjelasan detail live.
update public.library_items
set attachment_url = 'https://drive.google.com/uc?export=download&id=1xI9xk1ALIHDr9RPvd3dvYX2FrgUVm8OK',
    attachment_name = 'pustaka-sineverse-shot-size-els-sampai-ecu.pdf'
where id = '60000000-0000-0000-0000-000000000003';

update public.library_items
set attachment_url = 'https://drive.google.com/uc?export=download&id=1f_K1-UDGkxd47olFJiw4dbj_tjWhOK5p',
    attachment_name = 'pustaka-sineverse-aturan-180-derajat-rule-of-thirds.pdf'
where id = '60000000-0000-0000-0000-000000000004';
