-- Migrasi 154: penamaan tahap produksi konsisten Bahasa Indonesia
-- pra-produksi, produksi, pasca-produksi (pengembangan untuk development).
-- Mengganti istilah Inggris post-production/pre-production/development pada
-- judul dan isi lesson, materi inti (lesson_resources), tugas, dan soal kuis.
-- Idempotent: aman dijalankan ulang.

create or replace function public.selaraskan_tahap_produksi(t text)
returns text
language sql
immutable
as $$
  select replace(replace(replace(replace(replace(replace(replace(replace(
         replace(replace(replace(replace(replace(replace(replace(replace(
         replace(replace(replace(replace(t,
    'pengembangan (development)', 'pengembangan'),
    'Pengembangan (development)', 'Pengembangan'),
    'praproduksi (pre-production)', 'pra-produksi'),
    'Praproduksi (pre-production)', 'Pra-produksi'),
    'pascaproduksi (post-production)', 'pasca-produksi'),
    'Pascaproduksi (post-production)', 'Pasca-produksi'),
    'produksi (production)', 'produksi'),
    'distribusi (distribution)', 'distribusi'),
    'POST-PRODUCTION', 'PASCA-PRODUKSI'),
    'Post-production', 'Pasca-produksi'),
    'post-production', 'pasca-produksi'),
    'PRE-PRODUCTION', 'PRA-PRODUKSI'),
    'Pre-production', 'Pra-produksi'),
    'pre-production', 'pra-produksi'),
    'Development', 'Pengembangan'),
    'development', 'pengembangan'),
    'Praproduksi', 'Pra-produksi'),
    'praproduksi', 'pra-produksi'),
    'Pascaproduksi', 'Pasca-produksi'),
    'pascaproduksi', 'pasca-produksi')
$$;

update public.lessons
set title = public.selaraskan_tahap_produksi(title),
    content = public.selaraskan_tahap_produksi(content)
where title ilike '%post-production%' or title ilike '%pre-production%'
   or title ilike '%development%'
   or content ilike '%post-production%' or content ilike '%pre-production%'
   or content ilike '%development%'
   or content ilike '%praproduksi%' or content ilike '%pascaproduksi%';

update public.lesson_resources
set title = public.selaraskan_tahap_produksi(title),
    body = public.selaraskan_tahap_produksi(body)
where title ilike '%post-production%' or title ilike '%pre-production%'
   or title ilike '%development%'
   or body ilike '%post-production%' or body ilike '%pre-production%'
   or body ilike '%development%'
   or body ilike '%praproduksi%' or body ilike '%pascaproduksi%';

update public.assignments
set title = public.selaraskan_tahap_produksi(title),
    description = public.selaraskan_tahap_produksi(description),
    rubric = public.selaraskan_tahap_produksi(rubric)
where title ilike '%post-production%' or title ilike '%pre-production%'
   or title ilike '%development%'
   or description ilike '%post-production%' or description ilike '%pre-production%'
   or description ilike '%development%'
   or description ilike '%praproduksi%' or description ilike '%pascaproduksi%'
   or rubric ilike '%post-production%' or rubric ilike '%pre-production%'
   or rubric ilike '%development%'
   or rubric ilike '%praproduksi%' or rubric ilike '%pascaproduksi%';

update public.quiz_questions
set question = public.selaraskan_tahap_produksi(question),
    correct_answer = public.selaraskan_tahap_produksi(correct_answer),
    options = public.selaraskan_tahap_produksi(options::text)::jsonb
where question ilike '%post-production%' or question ilike '%pre-production%'
   or question ilike '%development%'
   or correct_answer ilike '%post-production%'
   or correct_answer ilike '%pre-production%'
   or correct_answer ilike '%development%'
   or options::text ilike '%post-production%'
   or options::text ilike '%pre-production%'
   or options::text ilike '%development%'
   or question ilike '%praproduksi%' or question ilike '%pascaproduksi%'
   or correct_answer ilike '%praproduksi%'
   or correct_answer ilike '%pascaproduksi%'
   or options::text ilike '%praproduksi%'
   or options::text ilike '%pascaproduksi%';

update public.courses
set title = public.selaraskan_tahap_produksi(title),
    description = public.selaraskan_tahap_produksi(description)
where title ilike '%post-production%' or title ilike '%pre-production%'
   or description ilike '%post-production%'
   or description ilike '%pre-production%';

update public.library_items
set title = public.selaraskan_tahap_produksi(title),
    body = public.selaraskan_tahap_produksi(body)
where title ilike '%post-production%' or title ilike '%pre-production%'
   or body ilike '%post-production%' or body ilike '%pre-production%';

drop function public.selaraskan_tahap_produksi(text);
