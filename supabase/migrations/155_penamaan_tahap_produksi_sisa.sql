-- Migrasi 155: sisa penamaan tahap produksi di platform live.
-- Mengganti kata Inggris "production" sebagai tahap menjadi "produksi"
-- (lima tahap Course 9), dan varian tanpa tanda hubung praproduksi/
-- pascaproduksi menjadi pra-produksi/pasca-produksi.
-- Istilah jabatan/bidang TIDAK diubah: Production design, production
-- designer, production sound mixer, production assistant, production
-- management, production manager, Producer tetap seperti semula.
-- Idempotent: aman dijalankan ulang.

update public.lesson_resources
set body = replace(body,
  'pengembangan, pra-produksi, production, pasca-produksi, distribusi',
  'pengembangan, pra-produksi, produksi, pasca-produksi, distribusi')
where body ilike '%pengembangan, pra-produksi, production, pasca-produksi, distribusi%';

update public.lessons
set title = replace(replace(title, 'Praproduksi', 'Pra-produksi'), 'praproduksi', 'pra-produksi'),
    content = replace(replace(replace(replace(content,
      'Praproduksi', 'Pra-produksi'), 'praproduksi', 'pra-produksi'),
      'Pascaproduksi', 'Pasca-produksi'), 'pascaproduksi', 'pasca-produksi')
where title ilike '%praproduksi%' or title ilike '%pascaproduksi%'
   or content ilike '%praproduksi%' or content ilike '%pascaproduksi%';

update public.lesson_resources
set title = replace(replace(title, 'Praproduksi', 'Pra-produksi'), 'praproduksi', 'pra-produksi'),
    body = replace(replace(replace(replace(body,
      'Praproduksi', 'Pra-produksi'), 'praproduksi', 'pra-produksi'),
      'Pascaproduksi', 'Pasca-produksi'), 'pascaproduksi', 'pasca-produksi')
where title ilike '%praproduksi%' or title ilike '%pascaproduksi%'
   or body ilike '%praproduksi%' or body ilike '%pascaproduksi%';

update public.library_items
set title = replace(replace(title, 'Praproduksi', 'Pra-produksi'), 'praproduksi', 'pra-produksi'),
    body = replace(replace(replace(replace(body,
      'Praproduksi', 'Pra-produksi'), 'praproduksi', 'pra-produksi'),
      'Pascaproduksi', 'Pasca-produksi'), 'pascaproduksi', 'pasca-produksi')
where title ilike '%praproduksi%' or title ilike '%pascaproduksi%'
   or body ilike '%praproduksi%' or body ilike '%pascaproduksi%';
