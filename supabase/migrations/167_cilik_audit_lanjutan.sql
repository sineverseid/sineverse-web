-- 167: Audit Sineas Cilik lanjutan (19 Des 2026) — LOKAL, belum diterapkan.
-- Celah yang ditutup (frontend pasangannya di commit yang sama):
-- 1. Webinar umum tertutup server untuk siswa SMP: rute /webinar
--    sudah tertutup di UI (SmpConsentGate), tetapi RPC publik
--    public_list_webinars/public_register_webinar bisa dipanggil
--    langsung siswa SMP yang login (atau memakai email akun SMP-nya).
-- 2. Suara Siswa (survei NPS rating 0-10 + usulan fitur/voting lintas
--    jenjang) tertutup untuk Sineas Cilik: RPC submit_satisfaction
--    menolak SMP, policy RESTRICTIVE menutup insert langsung
--    satisfaction_surveys + baca/tulis feature_requests/votes.
--    Rute /suara-siswa + /glosarium ikut ditutup di SmpConsentGate.
-- 3. FAQ 'Bagaimana cara menghubungi admin?' tidak lagi bertanda
--    aman SMP (migrasi 163): isinya mengarahkan mengirim email ke
--    admin, padahal aturan anak SINEBOT: tanpa email admin, arahkan
--    ke mentor moderator/orang tua.
-- Idempotent: create or replace / drop policy if exists / update
-- bertarget. Tanda tangan fungsi dipertahankan persis.

begin;

-- ---------------------------------------------------------------------------
-- 1. Webinar tertutup untuk Sineas Cilik (server)
-- ---------------------------------------------------------------------------
create or replace function public.public_list_webinars()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v jsonb;
begin
  -- Webinar tertutup untuk Sineas Cilik (audit 19 Des 2026): rute
  -- /webinar tertutup di UI, RPC publik ini jalan pintasnya.
  if public.is_smp_student() then
    return '[]'::jsonb;
  end if;
  select coalesce(jsonb_agg(x order by x.starts_at), '[]'::jsonb)
  into v
  from (
    select w.id, w.title, w.speaker, w.description, w.starts_at, w.ends_at,
           w.price_idr, w.quota, w.poster_url, w.status,
           case when w.quota is null then null
                else greatest(w.quota - (
                  select count(*) from public.webinar_registrations r
                  where r.webinar_id = w.id and r.payment_status <> 'ditolak'
                ), 0)
           end as seats_left
    from public.webinars w
    where w.status = 'published'
      and w.starts_at > now() - interval '1 day'
    order by w.starts_at
    limit 50
  ) x;
  return v;
end;
$$;
revoke all on function public.public_list_webinars() from public;
grant execute on function public.public_list_webinars() to anon, authenticated;

create or replace function public.public_register_webinar(
  p_webinar_id uuid,
  p_name text,
  p_email text,
  p_whatsapp text,
  p_consent boolean,
  p_proof_note text default '',
  p_website text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_wa text := regexp_replace(coalesce(p_whatsapp, ''), '[^0-9+]', '', 'g');
  v_webinar record;
  v_existing record;
  v_id uuid;
  v_status text;
  v_instructions text;
begin
  -- Webinar tertutup untuk Sineas Cilik: pemanggil login siswa SMP,
  -- atau email pendaftaran milik akun siswa SMP, ditolak server.
  if public.is_smp_student() or exists (
    select 1 from public.profiles p
    where p.role = 'siswa' and p.jenjang = 'smp'
      and lower(btrim(coalesce(p.email, ''))) = v_email
  ) then
    raise exception 'Webinar umum belum dibuka untuk Sineas Cilik.';
  end if;
  if btrim(coalesce(p_website, '')) <> '' then
    return jsonb_build_object('ok', true, 'already', false);
  end if;
  if char_length(v_name) not between 2 and 100 then
    raise exception 'Nama wajib diisi (2-100 karakter).';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_email) > 254 then
    raise exception 'Alamat email tidak valid.';
  end if;
  if char_length(regexp_replace(v_wa, '\D', '', 'g')) not between 9 and 15 then
    raise exception 'Nomor WhatsApp tidak valid.';
  end if;
  if coalesce(p_consent, false) is not true then
    raise exception 'Persetujuan wajib dicentang.';
  end if;

  select * into v_webinar from public.webinars where id = p_webinar_id;
  if not found or v_webinar.status <> 'published' then
    raise exception 'Webinar tidak ditemukan atau pendaftaran belum dibuka.';
  end if;
  if v_webinar.starts_at <= now() then
    raise exception 'Webinar ini sudah dimulai atau selesai.';
  end if;

  select payment_instructions into v_instructions
  from public.webinar_settings where id = 1;

  select id, payment_status into v_existing
  from public.webinar_registrations
  where webinar_id = p_webinar_id and email = v_email;
  if found then
    return jsonb_build_object(
      'ok', true, 'already', true,
      'payment_status', v_existing.payment_status,
      'amount_idr', v_webinar.price_idr,
      'payment_instructions',
        case when v_webinar.price_idr > 0 then v_instructions else null end
    );
  end if;

  if v_webinar.quota is not null and (
    select count(*) from public.webinar_registrations
    where webinar_id = p_webinar_id and payment_status <> 'ditolak'
  ) >= v_webinar.quota then
    raise exception 'Kuota webinar sudah penuh.';
  end if;

  v_status := case when v_webinar.price_idr = 0 then 'terkonfirmasi' else 'menunggu' end;

  insert into public.webinar_registrations
    (webinar_id, name, email, whatsapp, consent, amount_idr, payment_status, proof_note)
  values
    (p_webinar_id, v_name, v_email, v_wa, true, v_webinar.price_idr, v_status,
     left(btrim(coalesce(p_proof_note, '')), 500))
  returning id into v_id;

  insert into public.notifications (user_id, kind, title, body, data)
  select p.id, 'webinar_registration', 'Pendaftar webinar baru',
    v_name || ' mendaftar webinar "' || v_webinar.title || '" (' ||
      case when v_webinar.price_idr = 0 then 'gratis'
           else 'menunggu konfirmasi pembayaran' end ||
      '). Lihat di Admin > Webinar.',
    jsonb_build_object('webinar_id', p_webinar_id, 'registration_id', v_id)
  from public.profiles p
  where p.role = 'admin';

  perform public.queue_webinar_email(v_id, 'registered',
    jsonb_build_object('payment_instructions',
      case when v_webinar.price_idr > 0 then v_instructions else null end));

  return jsonb_build_object(
    'ok', true, 'already', false,
    'payment_status', v_status,
    'amount_idr', v_webinar.price_idr,
    'payment_instructions',
      case when v_webinar.price_idr > 0 then v_instructions else null end
  );
end;
$$;
revoke all on function public.public_register_webinar(uuid, text, text, text, boolean, text, text) from public;
grant execute on function public.public_register_webinar(uuid, text, text, text, boolean, text, text)
  to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Suara Siswa tertutup untuk Sineas Cilik (server)
-- ---------------------------------------------------------------------------
create or replace function public.submit_satisfaction(p_score int, p_comment text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_role text;
declare v_jenjang text;
begin
  select role, jenjang into v_role, v_jenjang from public.profiles where id = auth.uid();
  -- Survei NPS (rating 0-10) bukan untuk Sineas Cilik.
  if v_role = 'siswa' and v_jenjang = 'smp' then
    raise exception 'Survei kepuasan belum dibuka untuk Sineas Cilik.';
  end if;
  if v_role is null or v_role not in ('siswa','mentor') then
    raise exception 'Survei kepuasan untuk siswa dan mentor yang sudah masuk.';
  end if;
  if p_score is null or p_score < 0 or p_score > 10 then
    raise exception 'Skor harus 0 sampai 10.';
  end if;
  insert into public.satisfaction_surveys (user_id, role_snapshot, score, comment)
  values (auth.uid(), v_role, p_score, nullif(btrim(coalesce(p_comment,'')),''))
  on conflict (user_id, period) do update
    set score = excluded.score, comment = excluded.comment, created_at = now();
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.submit_satisfaction(int,text) from public, anon;
grant execute on function public.submit_satisfaction(int,text) to authenticated;

-- Insert/update langsung (melewati RPC) juga tertutup untuk SMP.
drop policy if exists satisfaction_no_smp_insert on public.satisfaction_surveys;
create policy satisfaction_no_smp_insert on public.satisfaction_surveys
  as restrictive for insert to authenticated
  with check (not public.is_smp_student());
drop policy if exists satisfaction_no_smp_update on public.satisfaction_surveys;
create policy satisfaction_no_smp_update on public.satisfaction_surveys
  as restrictive for update to authenticated
  using (not public.is_smp_student())
  with check (not public.is_smp_student());

-- Usulan fitur + voting lintas jenjang: SMP tidak membaca/menulis.
-- Mentor/admin/founder bukan siswa SMP, jadi tetap lolos.
drop policy if exists feature_requests_no_smp_select on public.feature_requests;
create policy feature_requests_no_smp_select on public.feature_requests
  as restrictive for select to authenticated
  using (not public.is_smp_student());
drop policy if exists feature_requests_no_smp_insert on public.feature_requests;
create policy feature_requests_no_smp_insert on public.feature_requests
  as restrictive for insert to authenticated
  with check (not public.is_smp_student());
drop policy if exists feature_votes_no_smp_select on public.feature_request_votes;
create policy feature_votes_no_smp_select on public.feature_request_votes
  as restrictive for select to authenticated
  using (not public.is_smp_student());
drop policy if exists feature_votes_no_smp_write on public.feature_request_votes;
create policy feature_votes_no_smp_write on public.feature_request_votes
  as restrictive for insert to authenticated
  with check (not public.is_smp_student());
drop policy if exists feature_votes_no_smp_delete on public.feature_request_votes;
create policy feature_votes_no_smp_delete on public.feature_request_votes
  as restrictive for delete to authenticated
  using (not public.is_smp_student());

-- ---------------------------------------------------------------------------
-- 3. FAQ kontak admin bukan untuk anak
-- ---------------------------------------------------------------------------
update public.ai_faq
set audience_jenjang = array['sma', 'smk']::text[]
where question = 'Bagaimana cara menghubungi admin?'
  and coalesce(audience_jenjang, '{}'::text[]) @> array['smp']::text[];

commit;
