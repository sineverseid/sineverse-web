-- ============================================================================
-- 117: Menu Founder lengkap 18 menu (13 Des 2026)
-- ----------------------------------------------------------------------------
-- 1. founder_records: catatan Founder yang belum punya tabel platform
--    (alumni, kemitraan/sponsor, target, roadmap, keputusan strategis,
--    feedback, survei/NPS, testimoni, permintaan kelas, usulan fitur,
--    sumber trafik, rating mentor). Hanya Founder (RLS is_founder()).
--    Tidak ada data contoh/palsu: kosong sampai Founder mengisi.
-- 2. get_founder_overview(): agregat nyata untuk 18 menu Founder
--    (security definer, gerbang is_founder()).
-- 3. founder_set_role(): Tim & Akses — Founder mengubah peran pengguna.
-- 4. Audit log: perubahan founder_records + peran tercatat di audit_log;
--    Founder boleh membaca audit_log.
-- ============================================================================

create table if not exists public.founder_records (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  title text not null,
  status text,
  data jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists founder_records_category_idx
  on public.founder_records (category, created_at desc);

alter table public.founder_records enable row level security;
drop policy if exists "founder_records_founder_all" on public.founder_records;
create policy "founder_records_founder_all"
  on public.founder_records for all to authenticated
  using (public.is_founder()) with check (public.is_founder());

-- Audit perubahan catatan Founder.
create or replace function public.log_founder_record()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.audit_log (actor_id, action, target_type, target_id, detail)
  values (
    auth.uid(),
    'founder_record_' || lower(tg_op),
    'founder_records',
    coalesce(new.id, old.id),
    jsonb_build_object('category', coalesce(new.category, old.category),
                       'title', coalesce(new.title, old.title))
  );
  return coalesce(new, old);
end;
$$;
drop trigger if exists trg_log_founder_record on public.founder_records;
create trigger trg_log_founder_record
  after insert or update or delete on public.founder_records
  for each row execute function public.log_founder_record();

drop policy if exists "audit_log_select_founder" on public.audit_log;
create policy "audit_log_select_founder"
  on public.audit_log for select to authenticated
  using (public.is_founder());

-- Tim & Akses: ubah peran (bukan diri sendiri, bukan menghapus Founder terakhir).
create or replace function public.founder_set_role(p_user uuid, p_role text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_old text;
begin
  if not public.is_founder() then
    raise exception 'Hanya Founder yang dapat mengubah peran.';
  end if;
  if p_role not in ('siswa','mentor','admin','founder') then
    raise exception 'Peran tidak dikenal.';
  end if;
  if p_user = auth.uid() then
    raise exception 'Peran sendiri tidak bisa diubah dari sini.';
  end if;
  select role into v_old from public.profiles where id = p_user;
  if v_old is null then raise exception 'Pengguna tidak ditemukan.'; end if;
  update public.profiles set role = p_role where id = p_user;
  insert into public.audit_log (actor_id, action, target_type, target_id, detail)
  values (auth.uid(), 'founder_set_role', 'profiles', p_user,
          jsonb_build_object('dari', v_old, 'ke', p_role));
  return jsonb_build_object('ok', true, 'dari', v_old, 'ke', p_role);
end;
$$;
revoke all on function public.founder_set_role(uuid, text) from public, anon;
grant execute on function public.founder_set_role(uuid, text) to authenticated;

-- Agregat 18 menu. Aktivitas = progres pelajaran, tugas, diskusi, postingan.
create or replace function public.get_founder_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v jsonb;
begin
  if not public.is_founder() then
    raise exception 'Hanya Founder yang dapat membuka ringkasan ini.';
  end if;

  with aktivitas as (
    select user_id, coalesce(completed_at, started_at) as ts from lesson_progress
    union all select user_id, submitted_at from submissions where coalesce(is_draft,false)=false
    union all select user_id, created_at from discussions
    union all select user_id, created_at from community_posts
    union all select user_id, attempted_at from quiz_attempts
  ), aktif as (
    select
      count(distinct user_id) filter (where ts >= now() - interval '1 day') as d1,
      count(distinct user_id) filter (where ts >= now() - interval '7 days') as d7,
      count(distinct user_id) filter (where ts >= now() - interval '30 days') as d30
    from aktivitas a join profiles p on p.id = a.user_id and p.role='siswa'
  )
  select jsonb_build_object(
    'generated_at', now(),
    'ringkasan', jsonb_build_object(
      'siswa_total', (select count(*) from profiles where role='siswa'),
      'siswa_aktif_7', (select d7 from aktif),
      'siswa_aktif_30', (select d30 from aktif),
      'mentor_total', (select count(*) from profiles where role='mentor'),
      'mentor_aktif_30', (select count(distinct s.user_id) from submissions s
        join profiles p on p.id=s.user_id and p.role='mentor'
        where s.graded_at >= now() - interval '30 days'),
      'kelas_total', (select count(*) from courses),
      'kelas_aktif', (select count(distinct course_id) from enrollments),
      'alert_keamanan', (select count(*) from moderation_reports where status='open'),
      'alert_moderasi', (select count(*) from community_posts where moderation_status='menunggu'),
      'alert_tugas_belum_dinilai', (select count(*) from submissions
        where coalesce(is_draft,false)=false and graded_at is null)
    ),
    'pertumbuhan', jsonb_build_object(
      'pendaftar_7', (select count(*) from profiles where created_at >= now() - interval '7 days'),
      'pendaftar_30', (select count(*) from profiles where created_at >= now() - interval '30 days'),
      'pendaftar_90', (select count(*) from profiles where created_at >= now() - interval '90 days'),
      'siswa_total', (select count(*) from profiles where role='siswa'),
      'siswa_daftar_kelas', (select count(distinct e.user_id) from enrollments e
        join profiles p on p.id=e.user_id and p.role='siswa'),
      'siswa_mulai_belajar', (select count(distinct lp.user_id) from lesson_progress lp
        join profiles p on p.id=lp.user_id and p.role='siswa'),
      'daftar_tunggu', (select count(*) from waitlist),
      'sebaran_provinsi', coalesce((select jsonb_agg(x) from (
        select coalesce(s.province, p.province, 'Belum diisi') as provinsi, count(*) as siswa
        from profiles p left join schools s on s.id=p.school_id
        where p.role='siswa' group by 1 order by count(*) desc, 1 limit 10) x), '[]'::jsonb),
      'sebaran_kabupaten', coalesce((select jsonb_agg(x) from (
        select coalesce(s.regency, p.regency, 'Belum diisi') as kabupaten, count(*) as siswa
        from profiles p left join schools s on s.id=p.school_id
        where p.role='siswa' group by 1 order by count(*) desc, 1 limit 10) x), '[]'::jsonb)
    ),
    'engagement', jsonb_build_object(
      'aktif_1_hari', (select d1 from aktif),
      'aktif_7_hari', (select d7 from aktif),
      'aktif_30_hari', (select d30 from aktif),
      'pendaftaran_kelas', (select count(*) from enrollments),
      'sertifikat_kelas', (select count(*) from certificates where type='course' and status='valid'),
      'pertemuan_selesai', (select count(*) from lesson_progress where status='completed'),
      'tugas_terkumpul', (select count(*) from submissions where coalesce(is_draft,false)=false),
      'berhenti_30_hari', (select count(*) from profiles p where p.role='siswa'
        and exists (select 1 from enrollments e where e.user_id=p.id)
        and not exists (select 1 from lesson_progress lp where lp.user_id=p.id
          and coalesce(lp.completed_at, lp.started_at) >= now() - interval '30 days'))
    ),
    'mentor', jsonb_build_object(
      'daftar', coalesce((select jsonb_agg(x) from (
        select p.id, coalesce(p.name,'Mentor') as nama,
          (select count(distinct ct.course_id) from course_teachers ct where ct.user_id=p.id)
            + (select count(*) from courses c where c.mentor_id=p.id) as kelas,
          (select count(distinct e.user_id) from enrollments e
            where e.course_id in (select course_id from course_teachers where user_id=p.id)
               or e.course_id in (select id from courses where mentor_id=p.id)) as siswa,
          (select count(*) from submissions s where s.graded_at is not null
            and s.assignment_id in (select a.id from assignments a
              join lessons l on l.id=a.lesson_id
              join modules m on m.id=l.module_id
              where m.course_id in (select course_id from course_teachers where user_id=p.id))) as tugas_dinilai,
          (select max(s.graded_at) from submissions s
            join assignments a on a.id=s.assignment_id
            join lessons l on l.id=a.lesson_id
            join modules m on m.id=l.module_id
            where m.course_id in (select course_id from course_teachers where user_id=p.id)) as aktivitas_terakhir
        from profiles p where p.role='mentor'
        order by kelas desc, nama limit 50) x), '[]'::jsonb),
      'pipeline', jsonb_build_object(
        'menunggu', (select count(*) from mentor_applications where status='pending'),
        'disetujui', (select count(*) from mentor_applications where status='approved'),
        'ditolak', (select count(*) from mentor_applications where status='rejected'),
        'revisi', (select count(*) from mentor_applications where status='revision_required')
      )
    ),
    'kelas', jsonb_build_object(
      'daftar', coalesce((select jsonb_agg(x) from (
        select c.id, c.title as judul, c.jenjang,
          (select count(*) from enrollments e where e.course_id=c.id) as peserta,
          (select count(*) from waitlist w where w.course_id=c.id) as daftar_tunggu,
          (select count(*) from certificates cert where cert.course_id=c.id and cert.status='valid') as sertifikat
        from courses c order by peserta desc, judul limit 50) x), '[]'::jsonb)
    ),
    'dampak', jsonb_build_object(
      'lulusan', (select count(distinct user_id) from certificates where type='course' and status='valid'),
      'sertifikat_total', (select count(*) from certificates where status='valid'),
      'sertifikat_per_jenis', coalesce((select jsonb_agg(x) from (
        select type as jenis, count(*) as jumlah from certificates
        where status='valid' group by 1 order by 2 desc) x), '[]'::jsonb),
      'badge_smp', (select count(*) from smp_badge_awards),
      'film_tayang', (select count(*) from films where status='published'),
      'proyek', (select count(*) from projects)
    ),
    'kemitraan', jsonb_build_object(
      'minat_sekolah', coalesce((select jsonb_agg(x) from (
        select school_name as nama, city as kota, status, estimated_students as perkiraan_siswa,
               created_at as tanggal
        from school_partner_interests order by created_at desc limit 30) x), '[]'::jsonb),
      'sekolah_terdaftar', (select count(distinct school_id) from profiles
        where role='siswa' and school_id is not null)
    ),
    'feedback', jsonb_build_object(
      'tiket_per_status', coalesce((select jsonb_agg(x) from (
        select status, count(*) as jumlah from support_tickets group by 1 order by 2 desc) x), '[]'::jsonb),
      'tiket_per_kategori', coalesce((select jsonb_agg(x) from (
        select category as kategori, count(*) as jumlah from support_tickets group by 1 order by 2 desc) x), '[]'::jsonb),
      'tiket_terbaru', coalesce((select jsonb_agg(x) from (
        select category as kategori, subject as subjek, status, priority as prioritas,
               created_at as tanggal
        from support_tickets order by created_at desc limit 20) x), '[]'::jsonb),
      'umpan_balik_ai', (select count(*) from ai_feedback)
    ),
    'komunitas', jsonb_build_object(
      'komunitas', (select count(*) from communities),
      'postingan', (select count(*) from community_posts where coalesce(is_hidden,false)=false),
      'postingan_30_hari', (select count(*) from community_posts
        where created_at >= now() - interval '30 days'),
      'acara', (select count(*) from events),
      'acara_mendatang', (select count(*) from events where starts_at >= now()),
      'pendaftar_acara', (select count(*) from event_registrations),
      'pengumuman_terbit', (select count(*) from announcements where status='published')
    ),
    'sistem', jsonb_build_object(
      'pengguna_total', (select count(*) from profiles),
      'film_total', (select count(*) from films),
      'film_tayang', (select count(*) from films where status='published'),
      'materi_pustaka', (select count(*) from library_items),
      'pelajaran', (select count(*) from lessons),
      'tiket_terbuka', (select count(*) from support_tickets
        where status not in ('resolved','closed','selesai'))
    ),
    'moderasi', jsonb_build_object(
      'laporan_terbuka', (select count(*) from moderation_reports where status='open'),
      'laporan_selesai', (select count(*) from moderation_reports where status='resolved'),
      'laporan_ditolak', (select count(*) from moderation_reports where status='dismissed'),
      'postingan_menunggu', (select count(*) from community_posts where moderation_status='menunggu'),
      'postingan_disembunyikan', (select count(*) from community_posts where coalesce(is_hidden,false)=true),
      'diskusi_menunggu', (select count(*) from discussions where moderation_status='menunggu')
    ),
    'tim', coalesce((select jsonb_agg(x) from (
      select id, coalesce(name,'Pengguna') as nama, role as peran, email, created_at as bergabung
      from profiles where role in ('mentor','admin','founder')
      order by case role when 'founder' then 0 when 'admin' then 1 else 2 end, nama
      limit 100) x), '[]'::jsonb),
    'audit', coalesce((select jsonb_agg(x) from (
      select a.action as aksi, a.target_type as sasaran, a.detail as rincian,
             a.created_at as tanggal, coalesce(p.name,'Sistem') as pelaku
      from audit_log a left join profiles p on p.id=a.actor_id
      order by a.created_at desc limit 50) x), '[]'::jsonb)
  ) into v;
  return v;
end;
$$;
revoke all on function public.get_founder_overview() from public, anon;
grant execute on function public.get_founder_overview() to authenticated;
