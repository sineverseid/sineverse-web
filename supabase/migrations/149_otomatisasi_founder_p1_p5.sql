-- 149: Otomatisasi menu Founder P1-P5 (19 Des 2026)
-- P1 rating/alumni/akun flag/target dari sistem; P2 sumber trafik, NPS,
-- permintaan kelas/usulan fitur + voting; P3 kesehatan sistem otomatis;
-- P4 kemitraan/testimoni/alumni dikelola Admin, Founder pantau/setujui;
-- P5 metadata dokumen internal dari storage tanpa deploy.

-- P2 sumber trafik
alter table public.profiles add column if not exists referral_source text
  check (referral_source is null or referral_source in
    ('Instagram','TikTok','YouTube','Referral','Sekolah','Google','Lainnya'));
alter table public.launch_waitlist add column if not exists referral_source text
  check (referral_source is null or referral_source in
    ('Instagram','TikTok','YouTube','Referral','Sekolah','Google','Lainnya'));

drop function if exists public.join_launch_waitlist(text,text,text,boolean,text);
create or replace function public.join_launch_waitlist(
  p_name text, p_email text, p_interest text, p_consent boolean,
  p_website text default '', p_referral_source text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_name text := btrim(coalesce(p_name,''));
  v_email text := lower(btrim(coalesce(p_email,'')));
  v_source text := nullif(btrim(coalesce(p_referral_source,'')),'');
  v_id uuid; v_log_id uuid; v_label text;
begin
  if btrim(coalesce(p_website,'')) <> '' then
    return jsonb_build_object('ok',true,'already',false);
  end if;
  if char_length(v_name) not between 2 and 100 then raise exception 'Nama wajib diisi (2-100 karakter).'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_email) > 254 then
    raise exception 'Alamat email tidak valid.'; end if;
  if p_interest not in ('sineas_cilik','sineas_muda','mentor') then
    raise exception 'Pilih minat yang tersedia.'; end if;
  if coalesce(p_consent,false) is not true then
    raise exception 'Persetujuan untuk dihubungi wajib dicentang.'; end if;
  if v_source is not null and v_source not in
     ('Instagram','TikTok','YouTube','Referral','Sekolah','Google','Lainnya') then
    v_source := 'Lainnya';
  end if;
  insert into public.launch_waitlist (name,email,interest,consent,referral_source)
  values (v_name,v_email,p_interest,true,v_source)
  on conflict (email) do update
    set referral_source = coalesce(public.launch_waitlist.referral_source, excluded.referral_source)
  returning id into v_id;
  -- Baris lama yang sudah ada: jangan kirim email ulang.
  if exists (select 1 from public.launch_waitlist where id=v_id and email_log_id is not null) then
    return jsonb_build_object('ok',true,'already',true);
  end if;
  v_label := case p_interest when 'sineas_cilik' then 'Sineas Cilik'
    when 'sineas_muda' then 'Sineas Muda' else 'Mentor Sineas' end;
  insert into public.notifications (user_id,kind,title,body,data)
  select p.id,'launch_waitlist','Pendaftar daftar tunggu baru',
    v_name || ' menunggu peluncuran (' || v_label || '). Lihat di Admin > Pengaturan Sistem.',
    jsonb_build_object('waitlist_id',v_id,'interest',p_interest,'referral_source',v_source)
  from public.profiles p where p.role='admin';
  insert into public.email_logs (user_id,event,template_key,recipient_email,status,metadata)
  values (null,'launch_waitlist_'||v_id::text,'launch_waitlist',v_email,'queued',
    jsonb_build_object('waitlist_id',v_id,'name',v_name,'interest_label',v_label))
  returning id into v_log_id;
  update public.launch_waitlist set email_log_id=v_log_id where id=v_id;
  perform public.notify_launch_waitlist_email_queued(v_log_id);
  return jsonb_build_object('ok',true,'already',false);
end $$;
revoke all on function public.join_launch_waitlist(text,text,text,boolean,text,text) from public;
grant execute on function public.join_launch_waitlist(text,text,text,boolean,text,text) to anon, authenticated;

-- P2 NPS / survei kepuasan berkala (siswa & mentor, sekali per bulan)
create table if not exists public.satisfaction_surveys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role_snapshot text not null,
  score int not null check (score between 0 and 10),
  comment text check (comment is null or char_length(comment) <= 1000),
  period date not null default date_trunc('month', now())::date,
  created_at timestamptz not null default now(),
  unique (user_id, period)
);
alter table public.satisfaction_surveys enable row level security;
drop policy if exists satisfaction_own on public.satisfaction_surveys;
create policy satisfaction_own on public.satisfaction_surveys for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists satisfaction_staff_read on public.satisfaction_surveys;
create policy satisfaction_staff_read on public.satisfaction_surveys for select to authenticated
  using (public.is_admin() or public.is_founder());

create or replace function public.submit_satisfaction(p_score int, p_comment text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_role text;
begin
  select role into v_role from public.profiles where id = auth.uid();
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

-- P2 permintaan kelas & usulan fitur dari siswa/mentor + voting
create table if not exists public.feature_requests (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('permintaan_kelas','usulan_fitur')),
  title text not null check (char_length(btrim(title)) between 3 and 160),
  detail text check (detail is null or char_length(detail) <= 2000),
  status text not null default 'Baru'
    check (status in ('Baru','Dipertimbangkan','Divoting','Dikerjakan','Dibuat','Selesai','Ditolak')),
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.feature_request_votes (
  request_id uuid not null references public.feature_requests(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (request_id, user_id)
);
alter table public.feature_requests enable row level security;
alter table public.feature_request_votes enable row level security;
drop policy if exists feature_requests_read on public.feature_requests;
create policy feature_requests_read on public.feature_requests for select to authenticated using (true);
drop policy if exists feature_requests_insert on public.feature_requests;
create policy feature_requests_insert on public.feature_requests for insert to authenticated
  with check (created_by = auth.uid() and status = 'Baru'
    and exists (select 1 from public.profiles p where p.id=auth.uid() and p.role in ('siswa','mentor')));
drop policy if exists feature_requests_staff_update on public.feature_requests;
create policy feature_requests_staff_update on public.feature_requests for update to authenticated
  using (public.is_admin() or public.is_founder())
  with check (public.is_admin() or public.is_founder());
drop policy if exists feature_votes_read on public.feature_request_votes;
create policy feature_votes_read on public.feature_request_votes for select to authenticated using (true);
drop policy if exists feature_votes_own on public.feature_request_votes;
create policy feature_votes_own on public.feature_request_votes for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id=auth.uid() and p.role in ('siswa','mentor')));

-- P1/P4 alumni: daftar otomatis dari sertifikat kelulusan; Admin hanya
-- melengkapi perkembangan, Founder membaca.
create table if not exists public.alumni_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  status text check (status is null or status in
    ('Kerja','Freelance','Kuliah lanjut','Wirausaha','Belum diketahui')),
  perkembangan text check (perkembangan is null or char_length(perkembangan) <= 2000),
  kontak text check (kontak is null or char_length(kontak) <= 200),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.alumni_profiles enable row level security;
drop policy if exists alumni_admin_all on public.alumni_profiles;
create policy alumni_admin_all on public.alumni_profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists alumni_founder_read on public.alumni_profiles;
create policy alumni_founder_read on public.alumni_profiles for select to authenticated
  using (public.is_founder());

-- P3 kesehatan sistem otomatis (cron per jam: ping situs + storage + error)
create table if not exists public.system_health_checks (
  id uuid primary key default gen_random_uuid(),
  checked_at timestamptz not null default now(),
  site_status text not null default 'memeriksa'
    check (site_status in ('memeriksa','sehat','bermasalah')),
  http_status int,
  response_ms int,
  storage_bytes bigint not null default 0,
  storage_objects bigint not null default 0,
  error_count_24h bigint not null default 0,
  net_request_id bigint,
  detail text
);
alter table public.system_health_checks enable row level security;
drop policy if exists health_staff_read on public.system_health_checks;
create policy health_staff_read on public.system_health_checks for select to authenticated
  using (public.is_admin() or public.is_founder());

create or replace function public.record_system_health()
returns uuid language plpgsql security definer set search_path = public, net as $$
declare
  v_id uuid; v_req bigint; v_bytes bigint; v_objects bigint; v_errors bigint;
begin
  -- Kumpulkan hasil ping sebelumnya dari pg_net.
  update public.system_health_checks h
  set http_status = r.status_code,
      site_status = case when r.status_code between 200 and 399 then 'sehat' else 'bermasalah' end,
      response_ms = case when r.created is not null
        then greatest(0, (extract(epoch from (r.created - h.checked_at)) * 1000)::int) end
  from net._http_response r
  where h.net_request_id = r.id and h.site_status = 'memeriksa';
  update public.system_health_checks
  set site_status = 'bermasalah', detail = 'Ping situs tidak menjawab dalam 15 menit.'
  where site_status = 'memeriksa' and checked_at < now() - interval '15 minutes';

  select coalesce(sum((metadata->>'size')::bigint),0), count(*)
    into v_bytes, v_objects from storage.objects;
  select count(*) into v_errors from public.audit_log
   where created_at > now() - interval '24 hours'
     and (action ilike '%error%' or action ilike '%fail%' or action ilike '%gagal%');
  begin
    v_req := net.http_get(url := 'https://sineverse.online/', timeout_milliseconds := 15000);
  exception when others then v_req := null;
  end;
  insert into public.system_health_checks
    (storage_bytes, storage_objects, error_count_24h, net_request_id,
     site_status, detail)
  values (v_bytes, v_objects, v_errors, v_req,
    case when v_req is null then 'bermasalah' else 'memeriksa' end,
    case when v_req is null then 'Ping situs gagal dimulai.' end)
  returning id into v_id;
  delete from public.system_health_checks where checked_at < now() - interval '90 days';
  return v_id;
end $$;
revoke all on function public.record_system_health() from public, anon, authenticated;

do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'sineverse-system-health-hourly';
exception when others then null; end $$;
select cron.schedule('sineverse-system-health-hourly', '7 * * * *',
  $$select public.record_system_health()$$);
select public.record_system_health();

-- P5 metadata dokumen internal (judul/kategori di tabel, file di storage)
create table if not exists public.internal_documents (
  id uuid primary key default gen_random_uuid(),
  scope text not null check (scope in ('founder','admin')),
  title text not null check (char_length(btrim(title)) between 2 and 200),
  file_name text not null,
  category text,
  sort_order int not null default 999,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (scope, file_name)
);
alter table public.internal_documents enable row level security;
drop policy if exists internal_docs_founder on public.internal_documents;
create policy internal_docs_founder on public.internal_documents for all to authenticated
  using (public.is_founder() and scope = 'founder')
  with check (public.is_founder() and scope = 'founder');
drop policy if exists internal_docs_admin on public.internal_documents;
create policy internal_docs_admin on public.internal_documents for all to authenticated
  using (public.is_admin() and scope = 'admin')
  with check (public.is_admin() and scope = 'admin');

insert into public.internal_documents (scope,title,file_name,sort_order) values
 ('founder','NIB dan Bukti Pendaftaran PSE','01-NIB-dan-Bukti-Pendaftaran-PSE.pdf',1),
 ('founder','Bukti Kepemilikan Domain dan Hosting','02-Bukti-Kepemilikan-Domain-dan-Hosting.pdf',2),
 ('founder','Perjanjian Mentor','03-Perjanjian-Mentor.pdf',3),
 ('founder','MoU Sekolah','04-MoU-Sekolah.pdf',4),
 ('founder','Aturan Data','05-Aturan-Data.pdf',5),
 ('founder','Catatan Pengeluaran Sederhana','06-Catatan-Pengeluaran-Sederhana.pdf',6),
 ('founder','Roadmap Produk Singkat','07-Roadmap-Produk-Singkat.pdf',7),
 ('founder','Perjanjian Developer','08-Perjanjian-Developer.pdf',8),
 ('founder','Hak Cipta SINEVERSE','09-Hak-Cipta-SINEVERSE.pdf',9),
 ('founder','Surat Pernyataan Logo Bermeterai','10-Surat-Pernyataan-Logo-Bermeterai.pdf',10),
 ('admin','Kebijakan Privasi','01-Kebijakan-Privasi.pdf',1),
 ('admin','Syarat dan Ketentuan','02-Syarat-dan-Ketentuan.pdf',2),
 ('admin','Formulir Consent Orang Tua','03-Formulir-Consent-Orang-Tua.pdf',3),
 ('admin','Kurikulum dan Jadwal Kelas','04-Kurikulum-dan-Jadwal-Kelas.pdf',4),
 ('admin','Panduan Platform dan FAQ','05-Panduan-Platform-dan-FAQ.pdf',5),
 ('admin','SOP Onboarding dan Penanganan Komplain','06-SOP-Onboarding-dan-Penanganan-Komplain.pdf',6),
 ('admin','Rekap Progres Siswa','07-Rekap-Progres-Siswa.pdf',7),
 ('admin','Jadwal Backup dan Error Log','08-Jadwal-Backup-dan-Error-Log.pdf',8)
on conflict (scope,file_name) do update set title = excluded.title, sort_order = excluded.sort_order;

-- P4 kemitraan pindah operasional Admin; Founder membaca + menyetujui
-- (status Sepakat/Berjalan hanya Founder lewat trigger di bawah).
drop policy if exists "founder_records_strategis_founder" on public.founder_records;
create policy "founder_records_strategis_founder" on public.founder_records
  for all to authenticated
  using (public.is_founder() and category in ('target','roadmap','keputusan'))
  with check (public.is_founder() and category in ('target','roadmap','keputusan'));
drop policy if exists "founder_records_strategis_admin_read" on public.founder_records;
create policy "founder_records_strategis_admin_read" on public.founder_records
  for select to authenticated
  using (public.is_admin() and category in ('target','roadmap','keputusan'));
drop policy if exists "founder_records_operasional" on public.founder_records;
create policy "founder_records_operasional" on public.founder_records
  for all to authenticated
  using ((public.is_admin() or public.is_founder()) and category in
    ('feedback','survei','nps','testimoni','alumni','permintaan_kelas','usulan_fitur',
     'sumber_trafik','mentor_rating','sistem','akun_flag','kemitraan'))
  with check ((public.is_admin() or public.is_founder()) and category in
    ('feedback','survei','nps','testimoni','alumni','permintaan_kelas','usulan_fitur',
     'sumber_trafik','mentor_rating','sistem','akun_flag','kemitraan'));

create or replace function public.guard_partnership_approval()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or new.category <> 'kemitraan' then return new; end if;
  if new.status in ('Sepakat','Berjalan')
     and (tg_op = 'INSERT' or old.status is distinct from new.status)
     and not public.is_founder() then
    raise exception 'Status kemitraan Sepakat/Berjalan hanya disetujui Founder; Admin mengelola prospek sampai negosiasi.';
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_partnership_approval on public.founder_records;
create trigger trg_guard_partnership_approval
  before insert or update on public.founder_records
  for each row execute function public.guard_partnership_approval();

-- RPC agregat otomatis untuk menu Founder + laporan bulanan
create or replace function public.get_founder_automation()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v jsonb;
begin
  if not (public.is_founder() or public.is_admin()) then
    raise exception 'Hanya Founder dan Admin yang dapat melihat data otomatis ini.';
  end if;
  select jsonb_build_object(
    'sumber_trafik', coalesce((select jsonb_agg(x order by x.jumlah desc) from (
      select coalesce(p.referral_source,'Belum terisi') as sumber,
             count(*)::int as jumlah
      from public.profiles p where p.role in ('siswa','mentor')
      group by 1) x), '[]'::jsonb),
    'sumber_daftar_tunggu', coalesce((select jsonb_agg(x order by x.jumlah desc) from (
      select coalesce(referral_source,'Belum terisi') as sumber, count(*)::int as jumlah
      from public.launch_waitlist group by 1) x), '[]'::jsonb),
    'nps', (select jsonb_build_object(
        'skor', case when count(*) = 0 then null else
          round(100.0 * (count(*) filter (where score >= 9)
                         - count(*) filter (where score <= 6)) / count(*))::int end,
        'responden', count(*)::int,
        'rata_rata', round(avg(score)::numeric, 1),
        'promoter', (count(*) filter (where score >= 9))::int,
        'pasif', (count(*) filter (where score between 7 and 8))::int,
        'detractor', (count(*) filter (where score <= 6))::int)
      from public.satisfaction_surveys
      where period = date_trunc('month', now())::date),
    'nps_lalu', (select jsonb_build_object(
        'skor', case when count(*) = 0 then null else
          round(100.0 * (count(*) filter (where score >= 9)
                         - count(*) filter (where score <= 6)) / count(*))::int end,
        'responden', count(*)::int)
      from public.satisfaction_surveys
      where period = (date_trunc('month', now()) - interval '1 month')::date),
    'mentor_rating', coalesce((select jsonb_agg(x order by x.rating desc nulls last) from (
      select p.name as nama, round(avg(mr.rating)::numeric,1) as rating,
             count(*)::int as responden
      from public.mentor_ratings mr join public.profiles p on p.id = mr.mentor_id
      group by p.name) x), '[]'::jsonb),
    'alumni', coalesce((select jsonb_agg(x order by x.tahun desc, x.nama) from (
      select distinct on (c.user_id)
        c.user_id, coalesce(c.recipient_name_snapshot, p.name) as nama,
        p.school as sekolah, extract(year from c.issued_at)::int as tahun,
        c.issued_at as tanggal_lulus, a.status, a.perkembangan
      from public.certificates c
      join public.profiles p on p.id = c.user_id
      left join public.alumni_profiles a on a.user_id = c.user_id
      where c.type = 'academy' and c.status = 'valid'
      order by c.user_id, c.issued_at desc) x), '[]'::jsonb),
    'akun_flag', coalesce((select jsonb_agg(x order by x.jumlah desc, x.tanggal desc) from (
      select coalesce(p.name,'Akun tidak dikenal') as nama,
             count(*)::int as jumlah,
             (array_agg(mr.reason order by mr.created_at desc))[1] as alasan,
             case when count(*) filter (where mr.status='open') > 0
                  then 'Diawasi' else 'Bersih' end as status,
             max(mr.created_at) as tanggal
      from public.moderation_reports mr
      left join public.profiles p on p.id = mr.target_id
      where mr.target_type = 'user' and mr.target_id is not null
      group by p.name, mr.target_id) x), '[]'::jsonb),
    'permintaan', coalesce((select jsonb_agg(x order by x.jumlah desc, x.tanggal desc) from (
      select fr.id, fr.kind, fr.title as nama, fr.detail, fr.status,
             (1 + (select count(*) from public.feature_request_votes v
                    where v.request_id = fr.id))::int as jumlah,
             p.name as pengusul, fr.created_at as tanggal
      from public.feature_requests fr
      join public.profiles p on p.id = fr.created_by) x), '[]'::jsonb),
    'target_otomatis', jsonb_build_object(
      'total_siswa', (select count(*)::int from public.profiles where role='siswa'),
      'siswa_aktif_30', (select count(distinct user_id)::int from public.lesson_progress
                          where completed_at > now() - interval '30 days'),
      'total_mentor', (select count(*)::int from public.profiles where role='mentor'),
      'total_kelas', (select count(*)::int from public.courses),
      'lulusan', (select count(distinct user_id)::int from public.certificates
                   where type='academy' and status='valid'),
      'sertifikat', (select count(*)::int from public.certificates where status='valid'),
      'daftar_tunggu', (select count(*)::int from public.launch_waitlist)),
    'sistem', jsonb_build_object(
      'uptime_30_hari', (select case when count(*) filter (where site_status in ('sehat','bermasalah')) = 0
          then null else round(100.0 * count(*) filter (where site_status='sehat')
            / count(*) filter (where site_status in ('sehat','bermasalah')), 2) end
        from public.system_health_checks where checked_at > now() - interval '30 days'),
      'terakhir', (select to_jsonb(h) - 'net_request_id' from public.system_health_checks h
                    order by checked_at desc limit 1),
      'riwayat', coalesce((select jsonb_agg(x order by x.checked_at desc) from (
          select checked_at, site_status, http_status, response_ms,
                 storage_bytes, storage_objects, error_count_24h
          from public.system_health_checks order by checked_at desc limit 24) x), '[]'::jsonb))
  ) into v;
  return v;
end $$;
revoke all on function public.get_founder_automation() from public, anon;
grant execute on function public.get_founder_automation() to authenticated;
