-- 215: Keuangan webinar pindah ke Founder (keputusan Arif, 22 Des 2026).
-- Harga webinar (webinars.price_idr), rekening tujuan / instruksi
-- pembayaran (webinar_settings.payment_instructions), dan konfirmasi
-- pembayaran (webinar_registrations.payment_status + amount_idr) HANYA
-- dapat diubah Founder. Admin tetap membaca semuanya dan membantu
-- operasional non-keuangan (judul, jadwal, poster, peserta, tautan
-- masuk, kehadiran, sertifikat) seperti sebelumnya.
-- Penegakan berlapis:
--   1. RPC: gerbang is_founder() untuk tulis keuangan; RPC lama
--      admin_confirm_webinar_payment/admin_webinar_settings kini menolak
--      admin (konfirmasi diteruskan ke RPC Founder).
--   2. Trigger guard di tiga tabel: pengguna login bukan Founder yang
--      mengubah kolom keuangan ditolak, lewat jalur RPC mana pun.
--      Pemanggil sistem tanpa sesi login (auth.uid() null: pendaftaran
--      publik anon, service_role/webhook pembayaran kelak, migrasi)
--      tetap jalan, jadi alur daftar/bayar peserta tidak putus.
-- Tabel webinar memang tanpa grant/policy untuk authenticated (migrasi
-- 133), jadi akses langsung dari klien sudah tertutup; trigger ini
-- menutup jalur tidak langsung lewat RPC security definer lain.
-- Pendaftar berbayar baru juga memberi notifikasi ke Founder (yang
-- mengonfirmasi), selain notifikasi admin yang sudah ada.

begin;

-- ---------------------------------------------------------------------------
-- Baca: admin dan Founder (sebelumnya admin saja, Founder tidak bisa
-- membuka daftar webinar/peserta sama sekali).
-- ---------------------------------------------------------------------------
create or replace function public.admin_list_webinars()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v jsonb;
begin
  if not (public.is_admin() or public.is_founder()) then
    raise exception 'Hanya admin dan Founder yang dapat melihat daftar webinar.';
  end if;
  select coalesce(jsonb_agg(x order by x.starts_at desc), '[]'::jsonb)
  into v
  from (
    select w.*,
      (select count(*) from public.webinar_registrations r
        where r.webinar_id = w.id) as registrants,
      (select count(*) from public.webinar_registrations r
        where r.webinar_id = w.id and r.payment_status = 'menunggu') as waiting,
      (select count(*) from public.webinar_registrations r
        where r.webinar_id = w.id and r.payment_status = 'terkonfirmasi') as confirmed,
      (select count(*) from public.webinar_registrations r
        where r.webinar_id = w.id and r.attended) as attended_count,
      (select coalesce(sum(r.amount_idr), 0) from public.webinar_registrations r
        where r.webinar_id = w.id and r.payment_status = 'terkonfirmasi') as revenue_idr
    from public.webinars w
    order by w.starts_at desc
    limit 200
  ) x;
  return v;
end;
$$;
revoke all on function public.admin_list_webinars() from public, anon;
grant execute on function public.admin_list_webinars() to authenticated;

create or replace function public.founder_list_webinars()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_founder() then
    raise exception 'Hanya Founder yang dapat membuka keuangan webinar.';
  end if;
  return public.admin_list_webinars();
end;
$$;
revoke all on function public.founder_list_webinars() from public, anon;
grant execute on function public.founder_list_webinars() to authenticated;

create or replace function public.admin_list_webinar_registrations(p_webinar_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v jsonb;
begin
  if not (public.is_admin() or public.is_founder()) then
    raise exception 'Hanya admin dan Founder yang dapat melihat peserta webinar.';
  end if;
  select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb)
  into v
  from (
    select id, webinar_id, name, email, whatsapp, amount_idr, payment_status,
           proof_note, attended, certificate_serial, join_email_sent_at, created_at
    from public.webinar_registrations
    where webinar_id = p_webinar_id
    order by created_at desc
    limit 2000
  ) x;
  return v;
end;
$$;
revoke all on function public.admin_list_webinar_registrations(uuid) from public, anon;
grant execute on function public.admin_list_webinar_registrations(uuid) to authenticated;

create or replace function public.founder_list_webinar_registrations(p_webinar_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_founder() then
    raise exception 'Hanya Founder yang dapat membuka keuangan webinar.';
  end if;
  return public.admin_list_webinar_registrations(p_webinar_id);
end;
$$;
revoke all on function public.founder_list_webinar_registrations(uuid) from public, anon;
grant execute on function public.founder_list_webinar_registrations(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Buat/edit webinar: operasional admin (dan Founder). Harga hanya
-- Founder: admin yang mengirim harga berbeda dari harga tersimpan
-- (atau harga > 0 saat membuat baru) ditolak; harga yang sama / tidak
-- dikirim dipertahankan apa adanya.
-- ---------------------------------------------------------------------------
create or replace function public.admin_upsert_webinar(p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid := nullif(p_payload->>'id', '')::uuid;
  v_title text := btrim(coalesce(p_payload->>'title', ''));
  v_status text := coalesce(nullif(p_payload->>'status', ''), 'draft');
  v_price int := nullif(p_payload->>'price_idr', '')::int;
  v_current_price int;
  v_founder boolean := public.is_founder();
begin
  if not (public.is_admin() or v_founder) then
    raise exception 'Hanya admin dan Founder yang dapat mengelola webinar.';
  end if;
  if char_length(v_title) not between 3 and 160 then
    raise exception 'Judul webinar wajib diisi (3-160 karakter).';
  end if;
  if v_status not in ('draft', 'published', 'closed', 'cancelled') then
    raise exception 'Status webinar tidak valid.';
  end if;
  if coalesce(v_price, 0) < 0 then
    raise exception 'Harga tidak boleh negatif.';
  end if;

  if v_id is null then
    if not v_founder and coalesce(v_price, 0) <> 0 then
      raise exception 'Harga webinar hanya dapat diatur Founder. Buat webinar sebagai gratis dulu, lalu Founder mengatur harganya.';
    end if;
    insert into public.webinars
      (title, speaker, description, starts_at, ends_at, price_idr, quota,
       poster_url, join_url, status, created_by)
    values
      (v_title,
       btrim(coalesce(p_payload->>'speaker', '')),
       coalesce(p_payload->>'description', ''),
       (p_payload->>'starts_at')::timestamptz,
       nullif(p_payload->>'ends_at', '')::timestamptz,
       coalesce(v_price, 0),
       nullif(p_payload->>'quota', '')::int,
       nullif(btrim(coalesce(p_payload->>'poster_url', '')), ''),
       nullif(btrim(coalesce(p_payload->>'join_url', '')), ''),
       v_status, auth.uid())
    returning id into v_id;
  else
    select price_idr into v_current_price
    from public.webinars where id = v_id for update;
    if not found then raise exception 'Webinar tidak ditemukan.'; end if;
    if not v_founder and v_price is not null and v_price <> v_current_price then
      raise exception 'Harga webinar hanya dapat diubah Founder.';
    end if;
    update public.webinars set
      title = v_title,
      speaker = btrim(coalesce(p_payload->>'speaker', '')),
      description = coalesce(p_payload->>'description', ''),
      starts_at = (p_payload->>'starts_at')::timestamptz,
      ends_at = nullif(p_payload->>'ends_at', '')::timestamptz,
      price_idr = case when v_founder then coalesce(v_price, v_current_price)
                       else v_current_price end,
      quota = nullif(p_payload->>'quota', '')::int,
      poster_url = nullif(btrim(coalesce(p_payload->>'poster_url', '')), ''),
      join_url = nullif(btrim(coalesce(p_payload->>'join_url', '')), ''),
      status = v_status,
      updated_at = now()
    where id = v_id;
  end if;
  return v_id;
end;
$$;
revoke all on function public.admin_upsert_webinar(jsonb) from public, anon;
grant execute on function public.admin_upsert_webinar(jsonb) to authenticated;

-- Harga webinar: khusus Founder.
create or replace function public.founder_set_webinar_price(
  p_webinar_id uuid, p_price_idr int
)
returns int
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_founder() then
    raise exception 'Harga webinar hanya dapat diubah Founder.';
  end if;
  if p_price_idr is null or p_price_idr < 0 then
    raise exception 'Harga tidak boleh negatif.';
  end if;
  update public.webinars
  set price_idr = p_price_idr, updated_at = now()
  where id = p_webinar_id;
  if not found then raise exception 'Webinar tidak ditemukan.'; end if;
  return p_price_idr;
end;
$$;
revoke all on function public.founder_set_webinar_price(uuid, int) from public, anon;
grant execute on function public.founder_set_webinar_price(uuid, int) to authenticated;

-- ---------------------------------------------------------------------------
-- Rekening tujuan / instruksi pembayaran: tulis khusus Founder.
-- RPC lama admin_webinar_settings kini baca-saja untuk admin.
-- ---------------------------------------------------------------------------
create or replace function public.founder_webinar_settings(p_instructions text default null)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare v text;
begin
  if not public.is_founder() then
    raise exception 'Rekening tujuan webinar hanya dapat diatur Founder.';
  end if;
  if p_instructions is not null then
    update public.webinar_settings
    set payment_instructions = left(p_instructions, 2000), updated_at = now()
    where id = 1;
    if not found then
      insert into public.webinar_settings (id, payment_instructions)
      values (1, left(p_instructions, 2000));
    end if;
  end if;
  select payment_instructions into v from public.webinar_settings where id = 1;
  return v;
end;
$$;
revoke all on function public.founder_webinar_settings(text) from public, anon;
grant execute on function public.founder_webinar_settings(text) to authenticated;

create or replace function public.admin_webinar_settings(p_instructions text default null)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare v text;
begin
  if not (public.is_admin() or public.is_founder()) then
    raise exception 'Hanya admin dan Founder yang dapat melihat pembayaran webinar.';
  end if;
  if p_instructions is not null then
    if not public.is_founder() then
      raise exception 'Keuangan webinar diatur Founder. Admin hanya dapat melihat instruksi pembayaran.';
    end if;
    return public.founder_webinar_settings(p_instructions);
  end if;
  select payment_instructions into v from public.webinar_settings where id = 1;
  return v;
end;
$$;
revoke all on function public.admin_webinar_settings(text) from public, anon;
grant execute on function public.admin_webinar_settings(text) to authenticated;

-- Teks bawaan lama menyebut admin; sesuaikan bila belum pernah diatur.
update public.webinar_settings
set payment_instructions =
  'Instruksi pembayaran belum diatur Founder. Hubungi admin@sineverse.online untuk info pembayaran.',
  updated_at = now()
where id = 1
  and payment_instructions like 'Instruksi pembayaran belum diatur admin.%';

-- ---------------------------------------------------------------------------
-- Konfirmasi pembayaran: khusus Founder. RPC lama diteruskan ke RPC
-- Founder sehingga admin ditolak di server walau memakai klien lama.
-- ---------------------------------------------------------------------------
create or replace function public.founder_confirm_webinar_payment(
  p_registration_id uuid, p_approve boolean
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare v_status text;
begin
  if not public.is_founder() then
    raise exception 'Konfirmasi pembayaran webinar hanya dapat dilakukan Founder.';
  end if;
  v_status := case when coalesce(p_approve, false) then 'terkonfirmasi' else 'ditolak' end;
  update public.webinar_registrations
  set payment_status = v_status, updated_at = now()
  where id = p_registration_id;
  if not found then raise exception 'Pendaftaran tidak ditemukan.'; end if;
  perform public.queue_webinar_email(p_registration_id,
    case when v_status = 'terkonfirmasi' then 'payment_confirmed' else 'payment_rejected' end);
  return v_status;
end;
$$;
revoke all on function public.founder_confirm_webinar_payment(uuid, boolean) from public, anon;
grant execute on function public.founder_confirm_webinar_payment(uuid, boolean) to authenticated;

create or replace function public.admin_confirm_webinar_payment(
  p_registration_id uuid, p_approve boolean
)
returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  return public.founder_confirm_webinar_payment(p_registration_id, p_approve);
end;
$$;
revoke all on function public.admin_confirm_webinar_payment(uuid, boolean) from public, anon;
grant execute on function public.admin_confirm_webinar_payment(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Trigger guard keuangan: lapis terakhir untuk jalur RPC mana pun.
-- Pemanggil tanpa sesi login (sistem/service_role/webhook) lolos.
-- ---------------------------------------------------------------------------
create or replace function public.guard_webinar_price()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_founder() then
    return new;
  end if;
  if tg_op = 'INSERT' and coalesce(new.price_idr, 0) <> 0 then
    raise exception 'Harga webinar hanya dapat diatur Founder.';
  end if;
  if tg_op = 'UPDATE' and new.price_idr is distinct from old.price_idr then
    raise exception 'Harga webinar hanya dapat diubah Founder.';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_webinar_price() from public, anon, authenticated;
drop trigger if exists trg_guard_webinar_price on public.webinars;
create trigger trg_guard_webinar_price
  before insert or update on public.webinars
  for each row execute function public.guard_webinar_price();

create or replace function public.guard_webinar_payment_instructions()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_founder() then
    return new;
  end if;
  if tg_op = 'INSERT'
     or new.payment_instructions is distinct from old.payment_instructions then
    raise exception 'Rekening tujuan webinar hanya dapat diatur Founder.';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_webinar_payment_instructions() from public, anon, authenticated;
drop trigger if exists trg_guard_webinar_payment_instructions on public.webinar_settings;
create trigger trg_guard_webinar_payment_instructions
  before insert or update on public.webinar_settings
  for each row execute function public.guard_webinar_payment_instructions();

-- Status/nominal pembayaran peserta: INSERT tidak dijaga karena nilainya
-- ditentukan server saat pendaftaran publik (harga webinar saat itu),
-- bukan masukan peserta. UPDATE oleh bukan-Founder yang login ditolak;
-- operasional admin (hadir, tautan terkirim, sertifikat) tidak menyentuh
-- dua kolom ini sehingga tetap jalan.
create or replace function public.guard_webinar_payment_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_founder() then
    return new;
  end if;
  if new.payment_status is distinct from old.payment_status
     or new.amount_idr is distinct from old.amount_idr then
    raise exception 'Konfirmasi pembayaran webinar hanya dapat dilakukan Founder.';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_webinar_payment_status() from public, anon, authenticated;
drop trigger if exists trg_guard_webinar_payment_status on public.webinar_registrations;
create trigger trg_guard_webinar_payment_status
  before update on public.webinar_registrations
  for each row execute function public.guard_webinar_payment_status();

-- Founder diberi tahu ada pembayaran menunggu konfirmasi (admin tetap
-- menerima notifikasi pendaftaran dari public_register_webinar).
create or replace function public.notify_founder_webinar_payment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare v_title text;
begin
  if new.payment_status <> 'menunggu' then
    return new;
  end if;
  select title into v_title from public.webinars where id = new.webinar_id;
  insert into public.notifications (user_id, kind, title, body, data)
  select p.id, 'webinar_payment_waiting',
    'Pembayaran webinar menunggu konfirmasi',
    new.name || ' mendaftar webinar "' || coalesce(v_title, '') ||
      '" dan menunggu konfirmasi pembayaran. Buka Menu Founder > Keuangan Webinar.',
    jsonb_build_object('webinar_id', new.webinar_id, 'registration_id', new.id)
  from public.profiles p
  where p.role = 'founder';
  return new;
end;
$$;
revoke all on function public.notify_founder_webinar_payment() from public, anon, authenticated;
drop trigger if exists trg_notify_founder_webinar_payment on public.webinar_registrations;
create trigger trg_notify_founder_webinar_payment
  after insert on public.webinar_registrations
  for each row execute function public.notify_founder_webinar_payment();

commit;
