-- 123 (14 Des 2026) — Sertifikat kelulusan Sineas Muda: pengajuan OTOMATIS
-- ke Founder begitu siswa memegang sertifikat kursus valid untuk seluruh
-- kursus SMA/SMK. Siswa tidak mengajukan manual dan tidak bisa langsung
-- mengunduh; Founder mereview nilai (transkrip gradebook) lalu
-- menandatangani digital, barulah sertifikat academy terbit resmi.
-- Admin tidak bisa menerbitkan academy melewati Founder.
-- Estimasi yang ditampilkan ke siswa: terbit 2-3 hari.

alter table public.certificates
  add column if not exists graduation_transcript jsonb,
  add column if not exists final_average numeric(5,2),
  add column if not exists founder_signed_by uuid references public.profiles(id) on delete set null,
  add column if not exists founder_signed_at timestamptz;

create table if not exists public.graduation_certificate_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  transcript_snapshot jsonb not null default '{}'::jsonb,
  final_average numeric(5,2),
  requested_at timestamptz not null default now(),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  rejection_reason text,
  certificate_id uuid references public.certificates(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists graduation_requests_one_pending
  on public.graduation_certificate_requests(user_id) where status = 'pending';
create index if not exists graduation_requests_status_idx
  on public.graduation_certificate_requests(status, requested_at);

alter table public.graduation_certificate_requests enable row level security;

drop policy if exists "graduation_requests_select_own_founder_admin" on public.graduation_certificate_requests;
create policy "graduation_requests_select_own_founder_admin"
  on public.graduation_certificate_requests for select to authenticated
  using (user_id = auth.uid() or public.is_founder() or public.is_admin());
-- Tanpa policy insert/update/delete: semua tulis lewat RPC security definer.

-- Nilai akhir gradebook satu kursus (rumus sama dengan
-- issue_course_certificate migrasi 036). null bila belum ada komponen nilai.
create or replace function public.course_final_grade(p_course_id uuid, p_user_id uuid)
returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare
  v_weights jsonb;
  v_w_pretest numeric := 5;
  v_w_posttest numeric := 15;
  v_w_weekly numeric := 30;
  v_w_final numeric := 40;
  v_w_discussion numeric := 10;
  v_pretest numeric;
  v_posttest numeric;
  v_weekly numeric;
  v_final_practice numeric;
  v_discussion numeric;
  v_post_count int := 0;
  v_distinct_lessons int := 0;
  v_final numeric := 0;
  v_weight_sum numeric := 0;
begin
  select r.weights into v_weights from public.rps r where r.code = 'SVS-SEM1' limit 1;
  if v_weights is not null then
    v_w_pretest := coalesce((v_weights ->> 'pretest')::numeric, 5);
    v_w_posttest := coalesce((v_weights ->> 'posttest')::numeric, 15);
    v_w_weekly := coalesce((v_weights ->> 'tugas_mingguan')::numeric, 30);
    v_w_final := coalesce((v_weights ->> 'tugas_akhir')::numeric, 40);
    v_w_discussion := coalesce((v_weights ->> 'diskusi')::numeric, 10);
  end if;

  select avg(b.best_score) into v_pretest
  from (
    select a.quiz_id, max(a.score) as best_score
    from public.quiz_attempts a
    join public.quizzes q on q.id = a.quiz_id
    join public.lessons l on l.id = q.lesson_id
    join public.modules m on m.id = l.module_id
    where m.course_id = p_course_id and q.kind = 'pretest'
      and a.user_id = p_user_id and a.score is not null
    group by a.quiz_id
  ) b;

  select avg(b.best_score) into v_posttest
  from (
    select a.quiz_id, max(a.score) as best_score
    from public.quiz_attempts a
    join public.quizzes q on q.id = a.quiz_id
    join public.lessons l on l.id = q.lesson_id
    join public.modules m on m.id = l.module_id
    where m.course_id = p_course_id and q.kind = 'posttest'
      and a.user_id = p_user_id and a.score is not null
    group by a.quiz_id
  ) b;

  select avg(s.score) into v_weekly
  from public.submissions s
  join public.assignments a on a.id = s.assignment_id
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course_id and coalesce(a.kind, 'weekly') = 'weekly'
    and s.user_id = p_user_id and s.score is not null;

  select avg(s.score) into v_final_practice
  from public.submissions s
  join public.assignments a on a.id = s.assignment_id
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course_id and a.kind = 'final_practice'
    and s.user_id = p_user_id and s.score is not null;

  select count(*), count(distinct d.lesson_id) into v_post_count, v_distinct_lessons
  from public.discussions d
  join public.lessons l on l.id = d.lesson_id
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course_id and d.user_id = p_user_id;
  if v_post_count > 0 then
    v_discussion := least(100, v_distinct_lessons * 10 + v_post_count * 2);
  end if;

  if v_pretest is not null then v_final := v_final + v_pretest * v_w_pretest; v_weight_sum := v_weight_sum + v_w_pretest; end if;
  if v_posttest is not null then v_final := v_final + v_posttest * v_w_posttest; v_weight_sum := v_weight_sum + v_w_posttest; end if;
  if v_weekly is not null then v_final := v_final + v_weekly * v_w_weekly; v_weight_sum := v_weight_sum + v_w_weekly; end if;
  if v_final_practice is not null then v_final := v_final + v_final_practice * v_w_final; v_weight_sum := v_weight_sum + v_w_final; end if;
  if v_discussion is not null then v_final := v_final + v_discussion * v_w_discussion; v_weight_sum := v_weight_sum + v_w_discussion; end if;
  if v_weight_sum = 0 then return null; end if;
  return round(v_final / v_weight_sum, 1);
end;
$$;
revoke all on function public.course_final_grade(uuid, uuid) from public, anon, authenticated;

-- Snapshot transkrip kelulusan: seluruh kursus SMA/SMK, mentor utama,
-- nilai gradebook (skor sertifikat kursus bila ada, selain itu hitungan
-- gradebook saat ini; null tampil jujur sebagai —), status.
create or replace function public.graduation_transcript_snapshot(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rows jsonb;
  v_required int;
  v_completed int;
  v_average numeric;
begin
  with ordered as (
    select c.id, c.title, c.mentor_id,
      case c.title
        when 'Dasar Sinematografi' then 1
        when 'Penulisan Skenario' then 2
        when 'Akting untuk Kamera' then 3
        when 'Editing Film' then 4
        when 'Film Dokumenter' then 5
        when 'Mengenal Jobdesk Crew Film' then 6
        when 'Pembuatan Storyboard' then 7
        when 'Penyutradaraan' then 8
        when 'Produksi & Manajemen Film' then 9
        when 'Tata Suara & Musik Film' then 10
        else 99
      end as sort_order
    from public.courses c
    where c.jenjang && array['sma','smk']::text[]
  ),
  per_course as (
    select o.sort_order, o.title,
      coalesce(mp.name, 'Mentor Sineas') as mentor,
      cert.serial as certificate_serial,
      case when cert.id is null then null
           else coalesce(cert.score::numeric, public.course_final_grade(o.id, p_user_id))
      end as grade,
      case when cert.id is null then 'Not completed' else 'Passed' end as status
    from ordered o
    left join public.profiles mp on mp.id = o.mentor_id
    left join lateral (
      select cc.id, cc.serial, cc.score
      from public.certificates cc
      where cc.user_id = p_user_id and cc.course_id = o.id
        and cc.type = 'course' and cc.status = 'valid'
      order by cc.issued_at desc
      limit 1
    ) cert on true
  )
  select
    coalesce(jsonb_agg(jsonb_build_object(
      'course', title,
      'mentor', mentor,
      'grade', grade,
      'status', status,
      'certificate_serial', certificate_serial
    ) order by sort_order, title), '[]'::jsonb),
    count(*),
    count(*) filter (where status = 'Passed'),
    round(avg(grade) filter (where grade is not null), 1)
  into v_rows, v_required, v_completed, v_average
  from per_course;

  return jsonb_build_object(
    'rows', v_rows,
    'required', v_required,
    'completed', v_completed,
    'final_average', v_average,
    'distinction', coalesce(v_average >= 90, false),
    'generated_at', now()
  );
end;
$$;
revoke all on function public.graduation_transcript_snapshot(uuid) from public, anon, authenticated;

-- Buat pengajuan otomatis bila syarat terpenuhi. Idempotent.
create or replace function public.ensure_graduation_request(p_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_snapshot jsonb;
  v_request_id uuid;
  v_name text;
begin
  if p_user_id is null then return null; end if;
  -- Sudah punya sertifikat kelulusan valid: tidak perlu pengajuan.
  if exists (
    select 1 from public.certificates
    where user_id = p_user_id and type = 'academy' and status = 'valid'
  ) then return null; end if;
  -- Sudah ada pengajuan menunggu.
  select id into v_request_id
  from public.graduation_certificate_requests
  where user_id = p_user_id and status = 'pending'
  limit 1;
  if found then return v_request_id; end if;
  -- Pernah ditolak dan belum ada sertifikat kursus baru sejak penolakan:
  -- jangan ajukan ulang otomatis tanpa perubahan.
  if exists (
    select 1 from public.graduation_certificate_requests r
    where r.user_id = p_user_id and r.status = 'rejected'
      and not exists (
        select 1 from public.certificates c
        where c.user_id = p_user_id and c.type = 'course' and c.status = 'valid'
          and c.issued_at > coalesce(r.reviewed_at, r.requested_at)
      )
  ) then return null; end if;

  v_snapshot := public.graduation_transcript_snapshot(p_user_id);
  if coalesce((v_snapshot ->> 'required')::int, 0) = 0
     or coalesce((v_snapshot ->> 'completed')::int, 0) < (v_snapshot ->> 'required')::int then
    return null;
  end if;

  insert into public.graduation_certificate_requests
    (user_id, status, transcript_snapshot, final_average)
  values
    (p_user_id, 'pending', v_snapshot, nullif(v_snapshot ->> 'final_average', '')::numeric)
  on conflict do nothing
  returning id into v_request_id;
  if v_request_id is null then
    select id into v_request_id
    from public.graduation_certificate_requests
    where user_id = p_user_id and status = 'pending'
    limit 1;
    return v_request_id;
  end if;

  select name into v_name from public.profiles where id = p_user_id;
  begin
    insert into public.notifications (user_id, kind, title, body, data)
    select p.id, 'founder_antrean',
      'Antrean Founder: pengajuan sertifikat kelulusan',
      coalesce(v_name, 'Seorang siswa') || ' memenuhi syarat 10 kursus. Review nilai dan tanda tangani sertifikat kelulusannya.',
      jsonb_build_object('queue', 'graduation_certificate', 'item_id', v_request_id, 'link', '/founder/menu/persetujuan')
    from public.profiles p
    where p.role = 'founder';
  exception when others then
    null;
  end;
  return v_request_id;
end;
$$;
revoke all on function public.ensure_graduation_request(uuid) from public, anon, authenticated;

-- Pemicu otomatis: sertifikat kursus valid baru / status berubah.
create or replace function public.trg_ensure_graduation_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  begin
    perform public.ensure_graduation_request(new.user_id);
  exception when others then
    null;
  end;
  return new;
end;
$$;
revoke all on function public.trg_ensure_graduation_request() from public, anon, authenticated;

drop trigger if exists trg_graduation_request_on_certificate on public.certificates;
create trigger trg_graduation_request_on_certificate
  after insert or update of status, type, course_id on public.certificates
  for each row
  execute function public.trg_ensure_graduation_request();

-- Status kelulusan siswa yang login (sekalian deteksi pertama untuk siswa
-- yang sudah memenuhi syarat sebelum fitur ini ada).
create or replace function public.get_my_graduation_status()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_snapshot jsonb;
  v_request record;
  v_serial text;
begin
  if v_uid is null then raise exception 'harus login'; end if;
  perform public.ensure_graduation_request(v_uid);
  v_snapshot := public.graduation_transcript_snapshot(v_uid);
  select r.status, r.requested_at, r.reviewed_at, r.rejection_reason, r.final_average
    into v_request
  from public.graduation_certificate_requests r
  where r.user_id = v_uid
  order by r.requested_at desc
  limit 1;
  select serial into v_serial
  from public.certificates
  where user_id = v_uid and type = 'academy' and status = 'valid'
  order by issued_at desc
  limit 1;
  return jsonb_build_object(
    'completed', coalesce((v_snapshot ->> 'completed')::int, 0),
    'required', coalesce((v_snapshot ->> 'required')::int, 0),
    'final_average', nullif(v_snapshot ->> 'final_average', '')::numeric,
    'request_status', v_request.status,
    'requested_at', v_request.requested_at,
    'reviewed_at', v_request.reviewed_at,
    'rejection_reason', v_request.rejection_reason,
    'academy_serial', v_serial,
    'estimate_days', '2-3'
  );
end;
$$;
revoke all on function public.get_my_graduation_status() from public, anon;
grant execute on function public.get_my_graduation_status() to authenticated;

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

-- Jalur lama ditutup: admin tidak menerbitkan academy langsung.
create or replace function public.issue_academy_certificate(p_user_id uuid)
returns table (serial text, already_issued boolean)
language plpgsql
security definer
set search_path = public
as $$
begin
  raise exception 'Sertifikat kelulusan tidak diterbitkan langsung. Pengajuan otomatis masuk antrean Founder untuk review nilai dan tanda tangan digital.';
end;
$$;
grant execute on function public.issue_academy_certificate(uuid) to authenticated;

-- Backfill: siswa yang sudah memenuhi syarat sebelum fitur ini langsung
-- terajukan otomatis ke Founder.
do $$
declare
  r record;
begin
  for r in
    select distinct c.user_id
    from public.certificates c
    where c.type = 'course' and c.status = 'valid'
  loop
    perform public.ensure_graduation_request(r.user_id);
  end loop;
end;
$$;

-- SINEBOT: alur kelulusan baru.
insert into public.ai_knowledge_base
  (title, category, content, status, audience_roles, version, published_at, updated_at)
values
  (
    'Sertifikat Kelulusan Sineas Muda',
    'Sertifikat',
    'Sertifikat kelulusan Sineas Muda tidak terbit otomatis seperti sertifikat per kursus dan tidak perlu diajukan manual. Begitu kamu memegang sertifikat kursus untuk seluruh 10 kursus SMA/SMK, pengajuan sertifikat kelulusan otomatis masuk ke Founder untuk review nilai dan tanda tangan digital. Statusnya terlihat di halaman Sertifikat Saya: sedang direview Founder, dengan estimasi sertifikat terbit 2-3 hari. Setelah disetujui kamu menerima notifikasi dan bisa mengunduh PDF dua halaman: halaman depan sertifikat kelulusan dan halaman belakang transkrip nilai 10 kursus beserta mentor dan rata-rata akhir. Admin tidak menerbitkan sertifikat kelulusan melewati Founder.',
    'published', array['siswa','mentor','admin','founder']::text[], 1, now(), now()
  )
on conflict (title) do update
set category = excluded.category,
    content = excluded.content,
    status = 'published',
    audience_roles = excluded.audience_roles,
    published_at = coalesce(public.ai_knowledge_base.published_at, now()),
    updated_at = now();
