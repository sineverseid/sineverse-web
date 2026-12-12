-- 102: sampul kursus SMP + batas usia minimum 12 tahun jalur SMP
-- Keputusan Founder 12 Des 2026 21:03: terima usia 12 tahun,
-- sampul contoh disetujui dan dipasang.

update public.courses
set cover_url = 'https://sineverse.online/illustrations/course-11-membuat-film-pertamaku.jpg'
where id = '10000000-0000-4000-8000-00000000000b';

create or replace function public.enforce_smp_min_age()
returns trigger
language plpgsql
as $$
begin
  if new.jenjang = 'smp' then
    if new.birth_date is null then
      raise exception 'Tanggal lahir wajib diisi untuk jalur SMP.';
    end if;
    if new.birth_date > (current_date - interval '12 years')::date then
      raise exception 'Jalur SMP untuk usia 12 tahun ke atas.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_smp_min_age on public.profiles;
create trigger trg_enforce_smp_min_age
before insert or update of jenjang, birth_date on public.profiles
for each row execute function public.enforce_smp_min_age();
