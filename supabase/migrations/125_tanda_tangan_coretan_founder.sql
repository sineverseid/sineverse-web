-- 125 (14 Des 2026) — Coretan tanda tangan Founder untuk sertifikat
-- kelulusan: Founder menggambar/mengunggah sekali, tersimpan privat
-- (hanya Founder), otomatis menempel saat Setujui & Tanda Tangani.
-- Snapshot per sertifikat tidak berubah bila tanda tangan diganti.

create table if not exists public.founder_signatures (
  founder_id uuid primary key references public.profiles(id) on delete cascade,
  image_data text not null check (length(image_data) between 100 and 900000),
  updated_at timestamptz not null default now()
);
alter table public.founder_signatures enable row level security;
drop policy if exists "founder_signature_own" on public.founder_signatures;
create policy "founder_signature_own"
  on public.founder_signatures for all to authenticated
  using (founder_id = auth.uid() and public.is_founder())
  with check (founder_id = auth.uid() and public.is_founder());

create table if not exists public.certificate_founder_signatures (
  certificate_id uuid primary key references public.certificates(id) on delete cascade,
  founder_id uuid references public.profiles(id) on delete set null,
  image_data text not null check (length(image_data) between 100 and 900000),
  signed_at timestamptz not null default now()
);
alter table public.certificate_founder_signatures enable row level security;
-- Tanpa policy: snapshot hanya lewat RPC security definer di bawah.

create or replace function public.save_founder_signature(p_image_data text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.is_founder() then
    raise exception 'hanya Founder yang dapat menyimpan tanda tangan coretan';
  end if;
  if p_image_data is null
     or length(p_image_data) < 100 or length(p_image_data) > 900000
     or not (p_image_data like 'data:image/png;base64,%' or p_image_data like 'data:image/jpeg;base64,%') then
    raise exception 'gambar tanda tangan tidak valid (PNG/JPG, maks sekitar 650 KB)';
  end if;
  insert into public.founder_signatures (founder_id, image_data, updated_at)
  values (v_uid, p_image_data, now())
  on conflict (founder_id) do update
    set image_data = excluded.image_data, updated_at = now();
  return jsonb_build_object('ok', true, 'updated_at', now());
end;
$$;
revoke all on function public.save_founder_signature(text) from public, anon;
grant execute on function public.save_founder_signature(text) to authenticated;

create or replace function public.get_my_founder_signature()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_uid uuid := auth.uid(); v_row record;
begin
  if v_uid is null or not public.is_founder() then
    raise exception 'hanya Founder yang dapat melihat tanda tangan coretan';
  end if;
  select image_data, updated_at into v_row
  from public.founder_signatures where founder_id = v_uid;
  if not found then return jsonb_build_object('image_data', null, 'updated_at', null); end if;
  return jsonb_build_object('image_data', v_row.image_data, 'updated_at', v_row.updated_at);
end;
$$;
revoke all on function public.get_my_founder_signature() from public, anon;
grant execute on function public.get_my_founder_signature() to authenticated;

-- Snapshot coretan untuk render sertifikat: hanya pemilik sertifikat
-- atau Founder. Admin/siswa lain tidak bisa membaca file mentahnya.
create or replace function public.get_graduation_certificate_signature(p_serial text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare v_uid uuid := auth.uid(); v_image text;
begin
  if v_uid is null then return null; end if;
  select s.image_data into v_image
  from public.certificate_founder_signatures s
  join public.certificates c on c.id = s.certificate_id
  where c.serial = p_serial and c.type = 'academy'
    and (c.user_id = v_uid or public.is_founder());
  return v_image;
end;
$$;
revoke all on function public.get_graduation_certificate_signature(text) from public, anon;
grant execute on function public.get_graduation_certificate_signature(text) to authenticated;

-- Founder mereview + tanda tangan digital / menolak dengan alasan.
create or replace function public.founder_review_graduation(
  p_request_id uuid,
  p_action text,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_caller uuid := auth.uid();
  v_request record;
  v_snapshot jsonb;
  v_recipient text;
  v_founder_name text;
  v_existing_serial text;
  v_seq int;
  v_serial text;
  v_year text := extract(year from now())::text;
  v_year_int int := extract(year from now())::int;
  v_token_hash text;
  v_cert_id uuid;
  v_signature text;
begin
  if v_caller is null or not public.is_founder() then
    raise exception 'hanya Founder yang dapat mereview dan menandatangani sertifikat kelulusan';
  end if;
  if p_action not in ('approve','reject') then
    raise exception 'aksi tidak dikenal';
  end if;
  select * into v_request
  from public.graduation_certificate_requests
  where id = p_request_id
  for update;
  if not found then raise exception 'pengajuan tidak ditemukan'; end if;
  if v_request.status <> 'pending' then
    raise exception 'pengajuan ini sudah diputuskan';
  end if;

  if p_action = 'reject' then
    if coalesce(btrim(p_reason), '') = '' then
      raise exception 'alasan penolakan wajib diisi';
    end if;
    update public.graduation_certificate_requests
    set status = 'rejected', reviewed_by = v_caller, reviewed_at = now(),
        rejection_reason = btrim(p_reason), updated_at = now()
    where id = p_request_id;
    begin
      insert into public.notifications (user_id, kind, title, body, data)
      values (v_request.user_id, 'certificate',
        'Pengajuan sertifikat kelulusan ditolak',
        'Founder belum menyetujui sertifikat kelulusanmu. Alasan: ' || btrim(p_reason),
        jsonb_build_object('link', '/sertifikat', 'request_id', p_request_id));
    exception when others then null; end;
    return jsonb_build_object('ok', true, 'status', 'rejected');
  end if;

  -- Coretan tanda tangan Founder wajib ada sebelum menerbitkan.
  select image_data into v_signature
  from public.founder_signatures where founder_id = v_caller;
  if coalesce(btrim(v_signature), '') = '' then
    raise exception 'Isi kolom tanda tangan coretan Founder dulu di panel Sertifikat Kelulusan, lalu simpan, sebelum menyetujui.';
  end if;

  -- Setujui: cek ulang syarat + segarkan transkrip saat tanda tangan.
  v_snapshot := public.graduation_transcript_snapshot(v_request.user_id);
  if coalesce((v_snapshot ->> 'completed')::int, 0) < coalesce((v_snapshot ->> 'required')::int, 0) then
    raise exception 'siswa belum memenuhi syarat seluruh kursus SMA/SMK';
  end if;
  select serial into v_existing_serial
  from public.certificates
  where user_id = v_request.user_id and type = 'academy' and status = 'valid'
  limit 1;
  if found then
    update public.graduation_certificate_requests
    set status = 'approved', reviewed_by = v_caller, reviewed_at = now(), updated_at = now()
    where id = p_request_id;
    return jsonb_build_object('ok', true, 'status', 'approved', 'serial', v_existing_serial, 'already_issued', true);
  end if;

  select name into v_recipient from public.profiles where id = v_request.user_id;
  select name into v_founder_name from public.profiles where id = v_caller;
  v_token_hash := encode(digest(gen_random_bytes(32), 'sha256'), 'hex');
  v_serial := null;
  for i in 1..10 loop
    insert into public.certificate_serial_counters (prefix, year, last_n)
    values ('SVS-ACD', v_year_int, 1)
    on conflict (prefix, year) do update set last_n = public.certificate_serial_counters.last_n + 1
    returning last_n into v_seq;
    v_serial := 'SVS-ACD-' || v_year || '-' || lpad(v_seq::text, 4, '0');
    insert into public.certificates
      (user_id, course_id, type, serial, score, verification_token_hash, issued_by,
       recipient_name_snapshot, program_name, graduation_transcript, final_average,
       founder_signed_by, founder_signed_at)
    values
      (v_request.user_id, null, 'academy', v_serial,
       nullif(v_snapshot ->> 'final_average', '')::numeric::int,
       v_token_hash, v_caller, v_recipient, 'SINEVERSE Academy', v_snapshot,
       nullif(v_snapshot ->> 'final_average', '')::numeric, v_caller, now())
    on conflict on constraint certificates_serial_key do nothing
    returning id into v_cert_id;
    exit when found;
    v_serial := null;
  end loop;
  if v_serial is null then
    raise exception 'gagal membuat nomor serial sertifikat (bentrok berulang)';
  end if;

  insert into public.certificate_founder_signatures
    (certificate_id, founder_id, image_data)
  values (v_cert_id, v_caller, v_signature)
  on conflict (certificate_id) do nothing;

  perform log_certificate_audit(v_cert_id, 'issue', null, 'valid',
    'Sertifikat kelulusan Sineas Muda diterbitkan setelah review nilai dan tanda tangan digital Founder (' || coalesce(v_founder_name, 'Founder') || ').');

  update public.graduation_certificate_requests
  set status = 'approved', reviewed_by = v_caller, reviewed_at = now(),
      transcript_snapshot = v_snapshot,
      final_average = nullif(v_snapshot ->> 'final_average', '')::numeric,
      certificate_id = v_cert_id, updated_at = now()
  where id = p_request_id;

  begin
    insert into public.notifications (user_id, kind, title, body, data)
    values (v_request.user_id, 'certificate',
      'Sertifikat kelulusan terbit',
      'Selamat! Founder sudah mereview nilaimu dan menandatangani sertifikat kelulusan Sineas Muda: ' || v_serial || '. Unduh PDF dua halamannya di Sertifikat Saya.',
      jsonb_build_object('link', '/sertifikat', 'certificate_serial', v_serial, 'certificate_type', 'academy'));
  exception when others then null; end;

  return jsonb_build_object('ok', true, 'status', 'approved', 'serial', v_serial, 'already_issued', false);
end;
$$;
revoke all on function public.founder_review_graduation(uuid, text, text) from public, anon;
grant execute on function public.founder_review_graduation(uuid, text, text) to authenticated;


update public.ai_knowledge_base
set content = content || ' Tanda tangan Founder berupa coretan yang otomatis menempel di halaman depan sertifikat kelulusan saat Founder menyetujui.',
    updated_at = now()
where title = 'Sertifikat Kelulusan Sineas Muda';
