-- Migrasi 219: Dinding Semangat tampil langsung (perintah Arif
-- 23 Des 2026, menggantikan pra-moderasi migrasi 218).
-- Pesan lolos filter server (tanpa tautan/email/nomor HP, filter
-- kata kasar moderation_filters, bukan duplikat) langsung berstatus
-- 'tampil'. Laporkan tetap ada (5 laporan auto-sembunyi) dan
-- moderator tetap bisa menyembunyikan/menampilkan kembali.
-- Lima pesan uji yang menunggu disetujui tampil sekalian.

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
  if (select count(*) from public.dinding_semangat
      where created_at > now() - interval '1 minute') >= 60 then
    raise exception 'Dinding Semangat sedang ramai. Coba lagi sebentar.';
  end if;

  insert into public.dinding_semangat
    (display_name, category, message, is_anonymous, status)
  values
    (case when v_anon then null else v_name end,
     p_category, v_message, v_anon, 'tampil')
  returning id into v_id;

  begin
    perform public.enqueue_telegram_notification('laporan',
      'dinding_semangat:' || v_id,
      'Dinding Semangat: Pesan Baru Tampil',
      '👤 Dari: ' || p_category
        || E'\n👁 Status: Langsung tampil di landing'
        || E'\n⚡ Periksa: sembunyikan di Moderasi bila perlu',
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


-- Setujui pesan yang masih menunggu (5 pesan uji 23 Des 2026).
update public.dinding_semangat
set status = 'tampil', report_count = 0
where status = 'menunggu';
