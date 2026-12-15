-- Migrasi 136: 9 ekskul film terverifikasi (riset 11-12 Des 2026, tier A).
-- Cocokkan sekolah via ilike nama; lewati bila tidak ketemu. Idempotent.
insert into public.film_clubs (school_id, name, description, status)
select s.id, v.club, 'Ekskul film terverifikasi dari riset SINEVERSE.', 'approved'
from (values
  ('%Al Ma%soem%', 'Filmmaker Club'),
  ('%SMAN 45 Jakarta%', 'SPECTR45 Cinematography'),
  ('%SMK PGRI 3 Malang%', 'Broadcasting & Film Maker'),
  ('%Muhammadiyah 1 Temanggung%', 'MUHITA Studio'),
  ('%SMAN 1 Gresik%', 'EXPOSE'),
  ('%MAN 1 Gresik%', 'Movie Mansagres'),
  ('%SMAN 2 Sangatta Utara%', 'Cinema Mandara'),
  ('%SMAN 9 Manado%', 'Binix Sinematografi'),
  ('%Katolik Kefamenanu%', 'Kefaska Film Community')
) as v(pattern, club)
join lateral (select id from public.schools where name ilike v.pattern order by name limit 1) s on true
where not exists (select 1 from public.film_clubs f where f.school_id = s.id and f.name = v.club);
