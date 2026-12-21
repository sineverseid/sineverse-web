-- Migrasi 180: body lesson_resources video ajar berisi durasi desimal
-- (mis. '209.8'), sedangkan RPC migrasi 179 hanya percaya body integer.
-- Bulatkan ke bawah jadi integer supaya durasi efektif selalu dari server,
-- bukan kiriman klien.
update public.lesson_resources
set body = floor(body::numeric)::int::text
where kind = 'video'
  and title like 'Video Ajar SINEVERSE%'
  and body ~ '^[0-9]+\.[0-9]+$';
