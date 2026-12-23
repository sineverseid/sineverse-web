-- Migrasi 218: Dinding Semangat (perintah Arif 23 Des 2026).
-- Pengunjung landing tanpa akun bisa mengirim pesan semangat; pesan
-- TIDAK langsung tampil — masuk antrean 'menunggu' dan hanya tampil
-- setelah disetujui admin/Founder (pra-moderasi, aman PP TUNAS:
-- tanpa email/nomor HP, tanpa tautan, tanpa nama sekolah, bisa
-- anonim, ada Laporkan, auto-sembunyi setelah 5 laporan).
-- Semua tulis lewat RPC security definer; tabel tidak bisa diakses
-- langsung oleh anon, dan hanya admin/Founder yang bisa membaca
-- antrean. Publik membaca kartu tampil lewat RPC get_dinding_semangat.

create table if not exists public.dinding_semangat (
  id uuid primary key default gen_random_uuid(),
  display_name text,
  category text not null check (category in (
    'Pelajar SMA/SMK', 'Pelajar SMP', 'Guru', 'Orang tua',
    'Komunitas', 'Umum'
  )),
  message text not null check (char_length(btrim(message)) between 3 and 280),
  is_anonymous boolean not null default false,
  status text not null default 'menunggu'
    check (status in ('menunggu', 'tampil', 'ditolak', 'disembunyikan')),
  report_count int not null default 0 check (report_count >= 0),
  last_reported_at timestamptz,
  moderated_by uuid references public.profiles (id) on delete set null,
  moderated_at timestamptz,
  created_at timestamptz not null default now(),
  check (is_anonymous or char_length(btrim(coalesce(display_name, ''))) between 1 and 40)
);

create index if not exists dinding_semangat_status_idx
  on public.dinding_semangat (status, created_at desc);

alter table public.dinding_semangat enable row level security;

revoke all on public.dinding_semangat from anon;
grant select on public.dinding_semangat to authenticated;

drop policy if exists "dinding_semangat_moderator_select" on public.dinding_semangat;
create policy "dinding_semangat_moderator_select"
  on public.dinding_semangat for select to authenticated
  using (public.is_admin() or public.is_founder());

-- Kirim pesan semangat tanpa akun. Validasi server: kategori sah,
-- nama panggilan 1-40 (boleh kosong bila anonim; nama tidak disimpan
-- bila anonim), pesan 3-280, tanpa tautan/email/nomor telepon,
-- lolos filter konten admin, bukan duplikat persis, antrean tidak
-- dibanjiri. Status selalu 'menunggu'.
create or replace function public.submit_dinding_semangat(
  p_name text,
  p_category text,
  p_message text,
  p_anonymous boolean
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := nullif(btrim(coalesce(p_name, '')), '');
  v_message text := btrim(coalesce(p_message, ''));
  v_anon boolean := coalesce(p_anonymous, false);
  v_id uuid;
  v_pattern text;
begin
  if p_category not in ('Pelajar SMA/SMK', 'Pelajar SMP', 'Guru',
                        'Orang tua', 'Komunitas', 'Umum') then
    raise exception 'Pilih dulu kamu siapa.';
  end if;
  if not v_anon and (v_name is null or char_length(v_name) > 40) then
    raise exception 'Isi nama panggilan singkat, atau pilih tampil sebagai anonim.';
  end if;
  if char_length(v_message) < 3 or char_length(v_message) > 280 then
    raise exception 'Pesan semangat maksimal 280 karakter.';
  end if;
  if v_message ~* '(https?://|www\.|[a-z0-9-]+\.(com|net|org|id|online|io|co|me|link|site)(/|\s|$))'
     or coalesce(v_name, '') ~* '(https?://|www\.)' then
    raise exception 'Pesan tidak boleh berisi tautan.';
  end if;
  if v_message ~ '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'
     or v_message ~ '(\+?62|0)[\s.-]?8[0-9][\s.-]?[0-9]{3,}'
     or v_message ~ '[0-9]{9,}' then
    raise exception 'Jangan tulis email atau nomor HP di pesan.';
  end if;
  select f.pattern into v_pattern
  from public.moderation_filters f
  where f.is_active and f.pattern <> ''
    and position(lower(f.pattern) in lower(v_message || ' ' || coalesce(v_name, ''))) > 0
  limit 1;
  if v_pattern is not null then
    raise exception 'Pesan ini mengandung kata yang tidak diizinkan. Ubah pesanmu lalu kirim ulang.';
  end if;
  if exists (
    select 1 from public.dinding_semangat d
    where lower(d.message) = lower(v_message)
      and d.status in ('menunggu', 'tampil')
  ) then
    raise exception 'Pesan yang sama sudah ada di Dinding Semangat.';
  end if;
  if (select count(*) from public.dinding_semangat where status = 'menunggu') >= 200 then
    raise exception 'Antrean Dinding Semangat sedang penuh. Coba lagi nanti.';
  end if;

  insert into public.dinding_semangat
    (display_name, category, message, is_anonymous, status)
  values
    (case when v_anon then null else v_name end,
     p_category, v_message, v_anon, 'menunggu')
  returning id into v_id;

  begin
    perform public.enqueue_telegram_notification('laporan',
      'dinding_semangat:' || v_id,
      'Dinding Semangat: Pesan Baru Menunggu Moderasi',
      '👤 Dari: ' || p_category
        || E'\n👁 Status: Menunggu diperiksa, belum tampil'
        || E'\n⚡ Periksa: setujui atau tolak di Moderasi',
      '/admin/moderasi');
  exception when others then
    null; -- notifikasi gagal tidak boleh menggagalkan kiriman
  end;
  return v_id;
end;
$$;
revoke all on function public.submit_dinding_semangat(text, text, text, boolean) from public;
grant execute on function public.submit_dinding_semangat(text, text, text, boolean)
  to anon, authenticated;

-- Kartu yang tampil untuk publik (nama 'Anonim' bila anonim).
create or replace function public.get_dinding_semangat(p_limit int default 24)
returns table (
  id uuid,
  display_name text,
  category text,
  message text,
  created_at timestamptz
)
language sql
security definer
stable
set search_path = public
as $$
  select d.id,
         case when d.is_anonymous then 'Anonim'
              else coalesce(d.display_name, 'Anonim') end,
         d.category, d.message, d.created_at
  from public.dinding_semangat d
  where d.status = 'tampil'
  order by d.created_at desc
  limit least(greatest(coalesce(p_limit, 24), 1), 48);
$$;
revoke all on function public.get_dinding_semangat(int) from public;
grant execute on function public.get_dinding_semangat(int) to anon, authenticated;

-- Laporkan kartu tampil. 5 laporan = otomatis disembunyikan sampai
-- moderator memeriksa dan menampilkan kembali.
create or replace function public.report_dinding_semangat(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
  v_status text;
begin
  update public.dinding_semangat
  set report_count = report_count + 1,
      last_reported_at = now(),
      status = case when report_count + 1 >= 5
                    then 'disembunyikan' else status end
  where id = p_id and status = 'tampil'
  returning report_count, status into v_count, v_status;
  if v_count is null then
    return false;
  end if;
  if v_count = 1 or v_status = 'disembunyikan' then
    begin
      perform public.enqueue_telegram_notification('laporan',
        'dinding_semangat_report:' || p_id || ':' || v_count,
        'Dinding Semangat: Kartu Dilaporkan',
        '🚩 Jumlah laporan: ' || v_count
          || E'\n👁 Status: ' || case when v_status = 'disembunyikan'
               then 'Otomatis disembunyikan, menunggu moderator'
               else 'Masih tampil, perlu diperiksa' end
          || E'\n⚡ Periksa di Moderasi',
        '/admin/moderasi');
    exception when others then
      null;
    end;
  end if;
  return true;
end;
$$;
revoke all on function public.report_dinding_semangat(uuid) from public;
grant execute on function public.report_dinding_semangat(uuid) to anon, authenticated;

-- Keputusan moderator (admin/Founder): tampil / ditolak /
-- disembunyikan / menunggu. Menampilkan kembali mengosongkan laporan.
create or replace function public.moderate_dinding_semangat(
  p_id uuid,
  p_status text
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not (public.is_admin() or public.is_founder()) then
    raise exception 'Hanya admin atau Founder yang bisa memoderasi Dinding Semangat.';
  end if;
  if p_status not in ('menunggu', 'tampil', 'ditolak', 'disembunyikan') then
    raise exception 'Status moderasi tidak dikenal.';
  end if;
  update public.dinding_semangat
  set status = p_status,
      moderated_by = auth.uid(),
      moderated_at = now(),
      report_count = case when p_status = 'tampil' then 0 else report_count end
  where id = p_id;
  return found;
end;
$$;
revoke all on function public.moderate_dinding_semangat(uuid, text) from public;
grant execute on function public.moderate_dinding_semangat(uuid, text) to authenticated;
