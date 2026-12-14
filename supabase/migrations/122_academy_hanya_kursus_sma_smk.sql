-- 122 (14 Des 2026) — Sertifikat Academy hanya mensyaratkan kursus SMA/SMK.
-- Migrasi 045 menghitung SEMUA baris courses; sejak kursus SMP
-- "Membuat Film Pertamaku" ada (total 11), siswa SMA/SMK tidak akan
-- pernah memenuhi syarat academy Sineas Muda. Syarat kini: sertifikat
-- course valid untuk seluruh kursus berjenjang sma/smk.
create or replace function public.issue_academy_certificate(p_user_id uuid)
returns table (serial text, already_issued boolean)
language plpgsql
security definer
as $$
#variable_conflict use_column
declare
  v_caller uuid := auth.uid();
  v_existing record;
  v_count int;
  v_required int;
  v_recipient text;
  v_seq int;
  v_serial text;
  v_year text := extract(year from now())::text;
  v_year_int int := extract(year from now())::int;
  v_token_hash text;
  v_cert_id uuid;
begin
  if p_user_id = v_caller then
    raise exception 'Kamu tidak dapat menerbitkan sertifikat untuk diri sendiri.';
  end if;
  if v_caller is null then
    raise exception 'harus login untuk menerbitkan sertifikat academy';
  end if;
  if not public.is_admin() then
    raise exception 'hanya admin yang dapat menerbitkan sertifikat academy';
  end if;
  select p.name into v_recipient from public.profiles p where p.id = p_user_id;
  if not found then
    raise exception 'siswa tidak ditemukan';
  end if;
  select c.serial into v_existing
  from public.certificates c
  where c.user_id = p_user_id and c.type = 'academy'
  limit 1;
  if found then
    return query select v_existing.serial, true;
    return;
  end if;
  select count(*) into v_required
  from public.courses
  where jenjang && array['sma','smk']::text[];
  if v_required = 0 then
    raise exception 'belum ada course di kurikulum';
  end if;
  select count(distinct cert.course_id) into v_count
  from public.certificates cert
  join public.courses co on co.id = cert.course_id
  where cert.user_id = p_user_id and cert.type = 'course' and cert.status = 'valid'
    and co.jenjang && array['sma','smk']::text[];
  if v_count < v_required then
    raise exception 'siswa baru memegang sertifikat course untuk % dari % course', v_count, v_required;
  end if;
  v_token_hash := encode(digest(gen_random_bytes(32), 'sha256'), 'hex');
  v_serial := null;
  for i in 1..10 loop
    insert into public.certificate_serial_counters (prefix, year, last_n)
    values ('SVS-ACD', v_year_int, 1)
    on conflict (prefix, year) do update set last_n = public.certificate_serial_counters.last_n + 1
    returning last_n into v_seq;
    v_serial := 'SVS-ACD-' || v_year || '-' || lpad(v_seq::text, 4, '0');
    insert into public.certificates (user_id, course_id, type, serial, score, verification_token_hash, issued_by, recipient_name_snapshot, program_name)
    values (p_user_id, null, 'academy', v_serial, null, v_token_hash, v_caller, v_recipient, 'SINEVERSE Academy')
    on conflict on constraint certificates_serial_key do nothing
    returning id into v_cert_id;
    exit when found;
    v_serial := null;
  end loop;
  if v_serial is null then
    raise exception 'gagal membuat nomor serial sertifikat (bentrok berulang)';
  end if;
  perform log_certificate_audit(v_cert_id, 'issue', null, 'valid', 'Sertifikat kelulusan Academy diterbitkan.');
  return query select v_serial, false;
end;
$$;
grant execute on function public.issue_academy_certificate(uuid) to authenticated;
