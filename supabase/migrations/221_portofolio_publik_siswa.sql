-- Migrasi 221: Portofolio publik siswa (24 Des 2026).
-- Siswa memilih tampil/sembunyi (default sembunyi). Halaman publik
-- hanya lewat RPC sempit get_public_portfolio(slug):
--   * Sineas Muda (SMA/SMK): nama lengkap, kota/provinsi, bio, foto.
--   * Sineas Cilik (SMP): NAMA DEPAN saja, tanpa sekolah, tanpa foto,
--     tanpa kota, dan hanya bila persetujuan orang tua scope akun
--     berstatus disetujui dan belum dicabut.
-- Film hanya yang published+public; sertifikat hanya yang valid
-- (serial untuk QR verifikasi, tanpa nilai); badge dari smp_badge_awards.
-- Tidak ada email/telepon/alamat/sekolah Cilik yang keluar dari RPC ini.

alter table public.profiles
  add column if not exists portfolio_public boolean not null default false;
alter table public.profiles
  add column if not exists portfolio_slug text;

create unique index if not exists profiles_portfolio_slug_uidx
  on public.profiles (portfolio_slug) where portfolio_slug is not null;

-- Siswa mengatur tampil/sembunyi portofolionya sendiri; slug dibuat
-- sekali dari nama + sufiks id supaya stabil dan tidak mudah ditebak
-- dari nama saja untuk Cilik (nama depan + sufiks).
create or replace function public.set_my_portfolio_public(p_public boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles%rowtype;
  v_slug text;
  v_base text;
begin
  if auth.uid() is null then
    raise exception 'Harus masuk dulu.';
  end if;
  select * into v_profile from public.profiles where id = auth.uid();
  if not found or v_profile.role <> 'siswa' then
    raise exception 'Portofolio publik hanya untuk siswa.';
  end if;
  if p_public and v_profile.jenjang = 'smp' then
    if not exists (
      select 1 from public.parent_consents
      where student_id = auth.uid() and scope = 'akun'
        and status = 'disetujui' and revoked_at is null
    ) then
      raise exception 'Portofolio Sineas Cilik tampil setelah persetujuan orang tua disetujui.';
    end if;
  end if;
  v_slug := v_profile.portfolio_slug;
  if v_slug is null then
    if v_profile.jenjang = 'smp' then
      v_base := split_part(coalesce(nullif(btrim(v_profile.name), ''), 'sineas-cilik'), ' ', 1);
    else
      v_base := coalesce(nullif(btrim(v_profile.name), ''), 'siswa');
    end if;
    v_base := lower(regexp_replace(v_base, '[^a-zA-Z0-9]+', '-', 'g'));
    v_base := btrim(v_base, '-');
    if v_base = '' then v_base := 'siswa'; end if;
    v_slug := v_base || '-' || substr(replace(auth.uid()::text, '-', ''), 1, 6);
  end if;
  update public.profiles
     set portfolio_public = p_public, portfolio_slug = v_slug
   where id = auth.uid();
  return jsonb_build_object('portfolio_public', p_public, 'portfolio_slug', v_slug);
end;
$$;

revoke all on function public.set_my_portfolio_public(boolean) from public, anon;
grant execute on function public.set_my_portfolio_public(boolean) to authenticated;

create or replace function public.get_public_portfolio(p_slug text)
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_profile public.profiles%rowtype;
  v_is_smp boolean;
begin
  if p_slug is null or btrim(p_slug) = '' then
    return null;
  end if;
  select * into v_profile from public.profiles
   where portfolio_slug = lower(btrim(p_slug))
     and portfolio_public = true
     and role = 'siswa';
  if not found then
    return null;
  end if;
  v_is_smp := v_profile.jenjang = 'smp';
  if v_is_smp and not exists (
    select 1 from public.parent_consents
    where student_id = v_profile.id and scope = 'akun'
      and status = 'disetujui' and revoked_at is null
  ) then
    return null;
  end if;
  return jsonb_build_object(
    'slug', v_profile.portfolio_slug,
    'jenjang', case when v_is_smp then 'smp' else 'sma_smk' end,
    'name', case when v_is_smp
      then split_part(coalesce(nullif(btrim(v_profile.name), ''), 'Sineas Cilik'), ' ', 1)
      else coalesce(nullif(btrim(v_profile.name), ''), 'Siswa SINEVERSE') end,
    'photo_url', case when v_is_smp then null else v_profile.photo_url end,
    'city', case when v_is_smp then null else v_profile.city end,
    'province', case when v_is_smp then null else v_profile.province end,
    'bio', case when v_is_smp then null else v_profile.bio end,
    'stats', jsonb_build_object(
      'films', (select count(*) from public.films f
                 where f.owner_id = v_profile.id
                   and f.visibility = 'public' and f.status = 'published'),
      'courses_done', (select count(distinct c.course_id) from public.certificates c
                        where c.user_id = v_profile.id and c.type = 'course'
                          and coalesce(c.status, 'valid') = 'valid'),
      'certificates', (select count(*) from public.certificates c
                        where c.user_id = v_profile.id
                          and coalesce(c.status, 'valid') = 'valid')
    ),
    'films', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', f.id, 'title', f.title, 'description', f.description,
        'poster_url', f.poster_url, 'film_url', f.film_url,
        'trailer_url', f.trailer_url, 'created_at', f.created_at
      ) order by f.created_at desc)
      from public.films f
      where f.owner_id = v_profile.id
        and f.visibility = 'public' and f.status = 'published'
    ), '[]'::jsonb),
    'certificates', coalesce((
      select jsonb_agg(jsonb_build_object(
        'serial', c.serial, 'type', c.type,
        'program_name', c.program_name, 'issued_at', c.issued_at
      ) order by c.issued_at desc)
      from public.certificates c
      where c.user_id = v_profile.id
        and coalesce(c.status, 'valid') = 'valid'
    ), '[]'::jsonb),
    'badges', coalesce((
      select jsonb_agg(jsonb_build_object(
        'badge_key', b.badge_key, 'earned_at', b.earned_at
      ) order by b.earned_at)
      from public.smp_badge_awards b
      where b.student_id = v_profile.id
    ), '[]'::jsonb),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'kind', i.kind, 'title', i.title, 'description', i.description
      ) order by i.created_at desc)
      from public.portfolio_items i
      where i.user_id = v_profile.id and i.visibility = 'public'
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.get_public_portfolio(text) from public;
grant execute on function public.get_public_portfolio(text) to anon, authenticated;
