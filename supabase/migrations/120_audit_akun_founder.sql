-- ============================================================================
-- 120: Audit akun Founder (13 Des 2026 sore)
-- ----------------------------------------------------------------------------
-- 1. Blokir aksi peserta Founder diperluas ke tabel/kunci yang terlewat
--    migrasi 119 (komunitas, guru kursus, juri/skor kompetisi, laporan
--    diskusi/moderasi, ulasan proyek akhir, grup mentor, jam kantor,
--    undangan proyek, pengajuan sekolah, catatan badge mentor, tiket
--    bantuan, blokir pengguna, feedback AI, klub, kelas daring,
--    pengumuman kursus, diskusi admin, persetujuan/data orang tua,
--    kursus yang dimentori Founder, acara/kompetisi buatan Founder).
-- 2. Persetujuan orang tua TIDAK boleh diputuskan Founder (hanya
--    orang tua/wali lewat tautan token).
-- 3. Draf dokumen Founder (syarat/privasi/hak cipta) tidak lagi bisa
--    dibaca publik lewat API; hanya badge_notes + daily_quote publik.
-- 4. Pengumuman Founder dibatasi scope platform.
-- 5. Founder boleh membaca semua film (pratinjau karya menunggu tayang
--    sebelum memutuskan); Pilihan Founder hanya film tayang publik.
-- 6. Koreksi angka RPC dashboard/overview/laporan bulanan: film tayang
--    = published+public+tidak disembunyikan, karya menunggu = draft
--    publik, postingan tampil = disetujui, sertifikat valid, mentor
--    mengampu = course_teachers UNION courses.mentor_id (tanpa dobel),
--    mentor aktif dari penilaian di kelas ampuan, peserta = siswa,
--    pendaftar pertumbuhan = siswa+mentor, sebaran kode wilayah
--    diterjemahkan ke nama, sekolah baru = siswa pertama 30 hari,
--    berhenti 30 hari hanya yang daftar kelas >30 hari lalu, rating
--    mentor aman dari teks non-angka.
-- ============================================================================

create or replace function public.block_founder_participant_action()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row jsonb := to_jsonb(new);
  v_key text;
begin
  if auth.uid() is null or not public.is_founder() then
    return new;
  end if;
  foreach v_key in array array[
    'user_id', 'owner_id', 'mentor_id', 'proposer_id', 'author_id',
    'sender_id', 'student_id', 'created_by', 'applicant_id', 'member_id',
    'uploaded_by', 'submitted_by', 'requester_id', 'invitee_id',
    'inviter_id', 'reporter_id', 'judge_id', 'reviewer_id',
    'blocker_id', 'blocked_id'
  ] loop
    if v_row ? v_key and (v_row ->> v_key) = auth.uid()::text then
      raise exception 'Founder hanya memantau dan tidak dapat mengikuti kursus atau aksi peserta.';
    end if;
  end loop;
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'communities', 'course_teachers', 'competition_judges',
    'competition_scores', 'discussion_reports', 'moderation_reports',
    'final_project_reviews', 'mentor_group_members',
    'mentor_group_messages', 'mentor_group_reactions', 'office_hours',
    'project_invites', 'school_submissions', 'smp_badge_mentor_notes',
    'support_tickets', 'support_ticket_messages', 'user_blocks',
    'ai_feedback', 'club_activities', 'film_clubs', 'live_classes',
    'course_announcements', 'admin_discussions',
    'admin_discussion_replies', 'parent_consents',
    'parent_data_requests', 'courses', 'events', 'competitions'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists trg_block_founder_participant on public.%I', t);
      execute format(
        'create trigger trg_block_founder_participant '
        'before insert or update on public.%I '
        'for each row execute function public.block_founder_participant_action()',
        t
      );
    end if;
  end loop;
end;
$$;

-- Persetujuan orang tua hanya diputuskan orang tua/wali.
create or replace function public.block_founder_parent_consent_decision()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_founder()
     and old.status is distinct from new.status
     and new.status in ('disetujui', 'ditolak') then
    raise exception 'Persetujuan orang tua hanya dapat diputuskan oleh orang tua/wali melalui tautan persetujuan.';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_block_founder_parent_consent on public.parent_consents;
create trigger trg_block_founder_parent_consent
  before update on public.parent_consents
  for each row execute function public.block_founder_parent_consent_decision();

-- Draf dokumen Founder tidak publik.
drop policy if exists "founder_content_select_public" on public.founder_content;
create policy "founder_content_select_public"
  on public.founder_content for select to anon, authenticated
  using (key in ('badge_notes', 'daily_quote') or public.is_founder());
-- Policy di atas dievaluasi juga untuk anon: is_founder() harus bisa
-- dieksekusi anon (mengembalikan false, aman).
grant execute on function public.is_founder() to anon;

-- Pengumuman Founder hanya scope platform.
drop policy if exists "announcements_insert_founder" on public.announcements;
create policy "announcements_insert_founder"
  on public.announcements for insert to authenticated
  with check (
    public.is_founder()
    and created_by = auth.uid()
    and scope = 'platform'
    and not public.is_user_blocked(auth.uid())
  );
drop policy if exists "announcements_update_founder" on public.announcements;
create policy "announcements_update_founder"
  on public.announcements for update to authenticated
  using (public.is_founder() and scope = 'platform')
  with check (public.is_founder() and scope = 'platform');
drop policy if exists "announcements_delete_founder" on public.announcements;
create policy "announcements_delete_founder"
  on public.announcements for delete to authenticated
  using (public.is_founder() and scope = 'platform');

-- Pratinjau karya menunggu tayang + Pilihan Founder hanya film tayang.
drop policy if exists "films_select_founder" on public.films;
create policy "films_select_founder"
  on public.films for select to authenticated
  using (public.is_founder());
drop policy if exists "founder_picks_insert_founder" on public.founder_picks;
create policy "founder_picks_insert_founder"
  on public.founder_picks for insert to authenticated
  with check (
    public.is_founder() and picked_by = auth.uid()
    and exists (select 1 from public.films f where f.id = film_id
                and f.status = 'published' and f.visibility = 'public'
                and coalesce(f.is_hidden, false) = false)
  );
drop policy if exists "founder_picks_update_founder" on public.founder_picks;
create policy "founder_picks_update_founder"
  on public.founder_picks for update to authenticated
  using (public.is_founder())
  with check (
    public.is_founder() and picked_by = auth.uid()
    and exists (select 1 from public.films f where f.id = film_id
                and f.status = 'published' and f.visibility = 'public'
                and coalesce(f.is_hidden, false) = false)
  );

create or replace function public.get_founder_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v jsonb;
begin
  if not public.is_founder() then
    raise exception 'Hanya Founder yang dapat membuka ringkasan ini.';
  end if;

  select jsonb_build_object(
    'generated_at', now(),
    'pengguna', jsonb_build_object(
      'siswa_smp', (select count(*) from profiles where role='siswa' and jenjang='smp'),
      'siswa_sma', (select count(*) from profiles where role='siswa' and jenjang='sma'),
      'siswa_smk', (select count(*) from profiles where role='siswa' and jenjang='smk'),
      'siswa_lain', (select count(*) from profiles where role='siswa' and (jenjang is null or jenjang not in ('smp','sma','smk'))),
      'mentor', (select count(*) from profiles where role='mentor'),
      'admin', (select count(*) from profiles where role='admin'),
      'baru_7_hari', (select count(*) from profiles where created_at >= now() - interval '7 days'),
      'baru_30_hari', (select count(*) from profiles where created_at >= now() - interval '30 days'),
      'siswa_baru_7_hari', (select count(*) from profiles where role='siswa' and created_at >= now() - interval '7 days')
    ),
    'persetujuan_orang_tua', jsonb_build_object(
      'menunggu', (select count(*) from parent_consents where status not in ('disetujui','ditolak','dicabut') and revoked_at is null),
      'disetujui', (select count(*) from parent_consents where status='disetujui'),
      'permintaan_data_menunggu', (select count(*) from parent_data_requests where status not in ('selesai','ditolak','done','rejected'))
    ),
    'belajar', jsonb_build_object(
      'kursus', (select count(*) from courses),
      'kursus_smp', (select count(*) from courses where 'smp' = any(jenjang)),
      'kursus_sma', (select count(*) from courses where 'sma' = any(jenjang)),
      'kursus_smk', (select count(*) from courses where 'smk' = any(jenjang)),
      'pendaftaran_kursus', (select count(*) from enrollments),
      'pertemuan_selesai', (select count(*) from lesson_progress where status='completed'),
      'tugas_terkumpul', (select count(*) from submissions where coalesce(is_draft,false)=false),
      'tugas_dinilai', (select count(*) from submissions where graded_at is not null),
      'tugas_menunggu_nilai', (select count(*) from submissions where coalesce(is_draft,false)=false and graded_at is null),
      'badge_smp', (select count(*) from smp_badge_awards),
      'sertifikat', (select count(*) from certificates where status='valid')
    ),
    'karya', jsonb_build_object(
      'film', (select count(*) from films),
      'film_tayang', (select count(*) from films where status='published' and visibility='public' and coalesce(is_hidden,false)=false),
      'film_menunggu', (select count(*) from films where status='draft' and visibility='public'),
      'proyek', (select count(*) from projects),
      'komunitas', (select count(*) from communities),
      'postingan_komunitas', (select count(*) from community_posts where coalesce(is_hidden,false)=false and moderation_status='disetujui'),
      'postingan_menunggu_moderasi', (select count(*) from community_posts where moderation_status='menunggu')
    ),
    'mentor', jsonb_build_object(
      'mengampu_kursus', (select count(distinct user_id) from (select user_id from course_teachers union select mentor_id from courses where mentor_id is not null) mk join profiles p on p.id=mk.user_id and p.role='mentor'),
      'klaim_disetujui', (select count(*) from course_claims where status='approved'),
      'lamaran_menunggu', (select count(*) from mentor_applications where status='pending')
    ),
    'keamanan', jsonb_build_object(
      'laporan_terbuka', (select count(*) from moderation_reports where status='open'),
      'laporan_selesai', (select count(*) from moderation_reports where status='resolved'),
      'postingan_ditahan', (select count(*) from community_posts where moderation_status='menunggu' or coalesce(is_hidden,false)=true)
    ),
    'keputusan', jsonb_build_object(
      'lamaran_mentor', (select count(*) from mentor_applications where status='pending'),
      'klaim_kursus', (select count(*) from course_claims where status='pending'),
      'karya_menunggu', (select count(*) from films where status='draft' and visibility='public'),
      'usulan_komunitas', (select count(*) from community_proposals where status='pending'),
      'persetujuan_orang_tua', (select count(*) from parent_consents where status not in ('disetujui','ditolak','dicabut') and revoked_at is null),
      'permintaan_data_orang_tua', (select count(*) from parent_data_requests where status not in ('selesai','ditolak','done','rejected'))
    ),
    'antrean', jsonb_build_object(
      'lamaran_mentor', coalesce((
        select jsonb_agg(x) from (
          select ma.id as id, coalesce(p.name, 'Pelamar mentor') as nama,
                 nullif(left(array_to_string(coalesce(ma.expertise,'{}'), ', '), 80), '') as keahlian,
                 ma.created_at as tanggal, ma.status
          from mentor_applications ma
          left join profiles p on p.id = ma.user_id
          where ma.status = 'pending'
          order by ma.created_at limit 20
        ) x
      ), '[]'::jsonb),
      'klaim_kursus', coalesce((
        select jsonb_agg(x) from (
          select cc.id as id, coalesce(p.name, 'Mentor') as nama, c.title as kursus,
                 cc.created_at as tanggal, cc.status
          from course_claims cc
          left join profiles p on p.id = cc.mentor_id
          left join courses c on c.id = cc.course_id
          where cc.status = 'pending'
          order by cc.created_at limit 20
        ) x
      ), '[]'::jsonb),
      'karya_menunggu', coalesce((
        select jsonb_agg(x) from (
          select f.id as id, f.title as judul, f.jenjang, f.created_at as tanggal,
                 coalesce(f.status, 'menunggu') as status
          from films f
          where f.status='draft' and f.visibility='public'
          order by f.created_at limit 20
        ) x
      ), '[]'::jsonb),
      'usulan_komunitas', coalesce((
        select jsonb_agg(x) from (
          select cp.id as id, cp.name as nama, cp.created_at as tanggal, cp.status
          from community_proposals cp
          where cp.status = 'pending'
          order by cp.created_at limit 20
        ) x
      ), '[]'::jsonb),
      'permintaan_data_orang_tua', coalesce((
        select jsonb_agg(x) from (
          select r.id as id, r.request_type as jenis, r.created_at as tanggal, r.status
          from parent_data_requests r
          where r.status not in ('selesai','ditolak','done','rejected')
          order by r.created_at limit 20
        ) x
      ), '[]'::jsonb),
      'persetujuan_orang_tua', coalesce((
        select jsonb_agg(x) from (
          select pc.id as id, pc.scope as jenis, pc.requested_at as tanggal, pc.status
          from parent_consents pc
          where pc.status not in ('disetujui','ditolak','dicabut')
            and pc.revoked_at is null
          order by pc.requested_at limit 20
        ) x
      ), '[]'::jsonb),
      'postingan_moderasi', coalesce((
        select jsonb_agg(x) from (
          select cp.id as id, coalesce(cm.name, 'Komunitas') as komunitas,
                 1 as jumlah, cp.created_at as tanggal,
                 cp.moderation_status as status
          from community_posts cp
          left join communities cm on cm.id = cp.community_id
          where cp.moderation_status = 'menunggu'
          order by cp.created_at limit 20
        ) x
      ), '[]'::jsonb),
      'laporan_keamanan', coalesce((
        select jsonb_agg(x) from (
          select mr.id as id, mr.target_type as jenis, mr.created_at as tanggal, mr.status
          from moderation_reports mr
          where mr.status = 'open'
          order by mr.created_at limit 20
        ) x
      ), '[]'::jsonb)
    ),
    'sekolah_terbanyak', coalesce((
      select jsonb_agg(x) from (
        select coalesce(s.name, p.school, 'Sekolah belum diisi') as nama,
               coalesce(s.jenjang, p.jenjang) as jenjang,
               coalesce(s.province, p.province) as provinsi,
               coalesce(s.regency, p.regency) as kabupaten,
               count(distinct p.id) as siswa,
               count(distinct p.id) filter (where p.jenjang='smp') as siswa_smp,
               count(distinct p.id) filter (where p.jenjang='sma') as siswa_sma,
               count(distinct p.id) filter (where p.jenjang='smk') as siswa_smk,
               count(distinct p.id) filter (where p.jenjang is null) as siswa_lain,
               count(distinct e.id) as pendaftaran_kursus,
               count(distinct b.id) as badge_smp,
               count(distinct cert.id) as sertifikat
        from profiles p
        left join schools s on s.id = p.school_id
        left join enrollments e on e.user_id = p.id
        left join smp_badge_awards b on b.student_id = p.id
        left join certificates cert on cert.user_id = p.id
          and coalesce(cert.status,'') <> 'revoked'
        where p.role='siswa' and (p.school_id is not null or p.school is not null)
        group by 1,2,3,4
        order by count(distinct p.id) desc, 1
        limit 10
      ) x
    ), '[]'::jsonb),
    'sebaran_provinsi', coalesce((
      select jsonb_agg(x) from (
        select coalesce(s.province, p.province, 'Belum diisi') as provinsi, count(*) as siswa,
               count(distinct coalesce(s.name, p.school)) as sekolah
        from profiles p left join schools s on s.id = p.school_id
        where p.role='siswa'
        group by 1 order by count(*) desc, 1 limit 10
      ) x
    ), '[]'::jsonb),
    'sebaran_kabupaten', coalesce((
      select jsonb_agg(x) from (
        select coalesce(s.regency, p.regency, 'Belum diisi') as kabupaten,
               coalesce(s.province, p.province) as provinsi, count(*) as siswa,
               count(distinct coalesce(s.name, p.school)) as sekolah
        from profiles p left join schools s on s.id = p.school_id
        where p.role='siswa'
        group by 1,2 order by count(*) desc, 1 limit 10
      ) x
    ), '[]'::jsonb),
    'sekolah_baru', coalesce((
      select jsonb_agg(x) from (
        select coalesce(s.name, p.school, 'Sekolah belum diisi') as nama,
               coalesce(s.jenjang, p.jenjang) as jenjang,
               coalesce(s.province, p.province) as provinsi,
               coalesce(s.regency, p.regency) as kabupaten,
               count(distinct p.id) as siswa,
               count(distinct p.id) filter (where p.jenjang='smp') as siswa_smp,
               count(distinct p.id) filter (where p.jenjang='sma') as siswa_sma,
               count(distinct p.id) filter (where p.jenjang='smk') as siswa_smk,
               count(distinct p.id) filter (where p.jenjang is null) as siswa_lain,
               count(distinct e.id) as pendaftaran_kursus,
               count(distinct b.id) as badge_smp,
               count(distinct cert.id) as sertifikat,
               max(p.created_at) as siswa_terbaru
        from profiles p left join schools s on s.id = p.school_id
        left join enrollments e on e.user_id = p.id
        left join smp_badge_awards b on b.student_id = p.id
        left join certificates cert on cert.user_id = p.id
          and coalesce(cert.status,'') <> 'revoked'
        where p.role='siswa' and p.created_at >= now() - interval '30 days'
          and (p.school_id is not null or p.school is not null)
          and not exists (select 1 from profiles p0 where p0.role='siswa'
            and p0.created_at < now() - interval '30 days'
            and coalesce(p0.school_id::text, lower(p0.school)) = coalesce(p.school_id::text, lower(p.school)))
        group by 1,2,3,4
        order by max(p.created_at) desc
        limit 10
      ) x
    ), '[]'::jsonb),
    'kursus_teraktif', coalesce((
      select jsonb_agg(x) from (
        select c.id as id, c.title as nama, c.jenjang[1] as jenjang, c.jenjang as jenjangs,
               count(distinct e.user_id) as peserta,
               count(distinct sub.id) as tugas_terkumpul
        from courses c
        left join enrollments e on e.course_id = c.id
        left join lessons l on l.module_id in (select id from modules where course_id = c.id)
        left join assignments a on a.lesson_id = l.id
        left join submissions sub on sub.assignment_id = a.id and coalesce(sub.is_draft,false)=false
        group by c.id, c.title, c.jenjang
        order by count(distinct e.user_id) desc, count(distinct sub.id) desc, c.title
        limit 10
      ) x
    ), '[]'::jsonb),
    'delta', jsonb_build_object(
      'siswa', (select jsonb_build_object('baru', count(*) filter (where created_at >= now() - interval '7 days'),
        'persen', case when count(*) filter (where created_at < now() - interval '7 days') > 0
          then round(count(*) filter (where created_at >= now() - interval '7 days') * 100.0
                     / count(*) filter (where created_at < now() - interval '7 days')) end)
        from profiles where role='siswa'),
      'mentor', (select jsonb_build_object('baru', count(*) filter (where created_at >= now() - interval '7 days'),
        'persen', case when count(*) filter (where created_at < now() - interval '7 days') > 0
          then round(count(*) filter (where created_at >= now() - interval '7 days') * 100.0
                     / count(*) filter (where created_at < now() - interval '7 days')) end)
        from profiles where role='mentor'),
      'kursus', (select jsonb_build_object('baru', count(*) filter (where created_at >= now() - interval '7 days'),
        'persen', case when count(*) filter (where created_at < now() - interval '7 days') > 0
          then round(count(*) filter (where created_at >= now() - interval '7 days') * 100.0
                     / count(*) filter (where created_at < now() - interval '7 days')) end)
        from courses),
      'film_tayang', (select jsonb_build_object('baru', count(*) filter (where coalesce(reviewed_at, created_at) >= now() - interval '7 days'),
        'persen', case when count(*) filter (where coalesce(reviewed_at, created_at) < now() - interval '7 days') > 0
          then round(count(*) filter (where coalesce(reviewed_at, created_at) >= now() - interval '7 days') * 100.0
                     / count(*) filter (where coalesce(reviewed_at, created_at) < now() - interval '7 days')) end)
        from films where status='published' and visibility='public' and coalesce(is_hidden,false)=false),
      'pengguna_baru', (select jsonb_build_object(
        'baru', count(*) filter (where created_at >= now() - interval '7 days'),
        'periode_lalu', count(*) filter (where created_at >= now() - interval '14 days' and created_at < now() - interval '7 days'),
        'selisih', count(*) filter (where created_at >= now() - interval '7 days')
                 - count(*) filter (where created_at >= now() - interval '14 days' and created_at < now() - interval '7 days'),
        'persen', case when count(*) filter (where created_at >= now() - interval '14 days' and created_at < now() - interval '7 days') > 0
          then round((count(*) filter (where created_at >= now() - interval '7 days')
                 - count(*) filter (where created_at >= now() - interval '14 days' and created_at < now() - interval '7 days')) * 100.0
                 / count(*) filter (where created_at >= now() - interval '14 days' and created_at < now() - interval '7 days')) end)
        from profiles),
      'persetujuan', (select jsonb_build_object(
        'baru', count(*) filter (where requested_at >= now() - interval '7 days'),
        'persen', null)
        from parent_consents
        where status not in ('disetujui','ditolak','dicabut') and revoked_at is null)
    ),
    'tren_pendaftaran', coalesce((
      select jsonb_agg(x order by x.tanggal) from (
        select d::date as tanggal,
               count(p.id) as jumlah,
               count(p.id) filter (where p.role='siswa') as siswa,
               count(p.id) filter (where p.role='siswa' and p.jenjang='smp') as smp,
               count(p.id) filter (where p.role='siswa' and p.jenjang='sma') as sma,
               count(p.id) filter (where p.role='siswa' and p.jenjang='smk') as smk,
               count(p.id) filter (where p.role='siswa' and (p.jenjang is null or p.jenjang not in ('smp','sma','smk'))) as siswa_lain,
               count(p.id) filter (where p.role='mentor') as mentor
        from generate_series(
               (now() at time zone 'Asia/Jakarta')::date - interval '29 days',
               (now() at time zone 'Asia/Jakarta')::date,
               interval '1 day') d
        left join profiles p
          on (p.created_at at time zone 'Asia/Jakarta')::date = d::date
        group by d
      ) x
    ), '[]'::jsonb)
  ) into v;
  return v;
end;
$$;

revoke all on function public.get_founder_dashboard() from public, anon;
grant execute on function public.get_founder_dashboard() to authenticated;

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
      'mentor_aktif_30', (select count(distinct ma.user_id) from (
          select mk.user_id, s.graded_at as ts from submissions s
            join assignments a on a.id=s.assignment_id join lessons l on l.id=a.lesson_id
            join modules m on m.id=l.module_id
            join (select user_id, course_id from course_teachers
                  union select mentor_id, id from courses where mentor_id is not null) mk
              on mk.course_id=m.course_id
            where s.graded_at is not null
          union all select user_id, created_at from discussions
          union all select user_id, created_at from community_posts) ma
        join profiles p on p.id=ma.user_id and p.role='mentor'
        where ma.ts >= now() - interval '30 days'),
      'kelas_total', (select count(*) from courses),
      'kelas_aktif', (select count(distinct course_id) from enrollments),
      'alert_keamanan', (select count(*) from moderation_reports where status='open'),
      'alert_moderasi', (select count(*) from community_posts where moderation_status='menunggu'),
      'alert_tugas_belum_dinilai', (select count(*) from submissions
        where coalesce(is_draft,false)=false and graded_at is null)
    ),
    'pertumbuhan', jsonb_build_object(
      'pendaftar_7', (select count(*) from profiles where role in ('siswa','mentor') and created_at >= now() - interval '7 days'),
      'pendaftar_30', (select count(*) from profiles where role in ('siswa','mentor') and created_at >= now() - interval '30 days'),
      'pendaftar_90', (select count(*) from profiles where role in ('siswa','mentor') and created_at >= now() - interval '90 days'),
      'siswa_total', (select count(*) from profiles where role='siswa'),
      'siswa_daftar_kelas', (select count(distinct e.user_id) from enrollments e
        join profiles p on p.id=e.user_id and p.role='siswa'),
      'siswa_mulai_belajar', (select count(distinct lp.user_id) from lesson_progress lp
        join profiles p on p.id=lp.user_id and p.role='siswa'),
      'daftar_tunggu', (select count(*) from waitlist),
      'sebaran_provinsi', coalesce((select jsonb_agg(x) from (
        select coalesce(rp.name, s.province, p.province, 'Belum diisi') as provinsi, count(*) as siswa
        from profiles p left join schools s on s.id=p.school_id
        left join ref_provinces rp on rp.code = coalesce(s.province, p.province)
        where p.role='siswa' group by 1 order by count(*) desc, 1 limit 10) x), '[]'::jsonb),
      'sebaran_kabupaten', coalesce((select jsonb_agg(x) from (
        select coalesce(rr.name, s.regency, p.regency, 'Belum diisi') as kabupaten, count(*) as siswa
        from profiles p left join schools s on s.id=p.school_id
        left join ref_regencies rr on rr.code = coalesce(s.regency, p.regency)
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
        and exists (select 1 from enrollments e where e.user_id=p.id and e.enrolled_at < now() - interval '30 days')
        and not exists (select 1 from lesson_progress lp where lp.user_id=p.id
          and coalesce(lp.completed_at, lp.started_at) >= now() - interval '30 days'))
    ),
    'mentor', jsonb_build_object(
      'daftar', coalesce((select jsonb_agg(x) from (
        select p.id, coalesce(p.name,'Mentor') as nama,
          (select count(distinct mk.course_id) from (select course_id from course_teachers where user_id=p.id
              union select id from courses where mentor_id=p.id) mk) as kelas,
          (select count(distinct e.user_id) from enrollments e
            join profiles sp on sp.id=e.user_id and sp.role='siswa'
            where e.course_id in (select course_id from course_teachers where user_id=p.id)
               or e.course_id in (select id from courses where mentor_id=p.id)) as siswa,
          (select count(*) from submissions s where s.graded_at is not null
            and s.assignment_id in (select a.id from assignments a
              join lessons l on l.id=a.lesson_id
              join modules m on m.id=l.module_id
              where m.course_id in (select course_id from course_teachers where user_id=p.id)
                 or m.course_id in (select id from courses where mentor_id=p.id))) as tugas_dinilai,
          (select max(s.graded_at) from submissions s
            join assignments a on a.id=s.assignment_id
            join lessons l on l.id=a.lesson_id
            join modules m on m.id=l.module_id
            where m.course_id in (select course_id from course_teachers where user_id=p.id)
               or m.course_id in (select id from courses where mentor_id=p.id)) as aktivitas_terakhir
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
          (select count(*) from enrollments e join profiles sp on sp.id=e.user_id and sp.role='siswa' where e.course_id=c.id) as peserta,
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
      'film_tayang', (select count(*) from films where status='published' and visibility='public' and coalesce(is_hidden,false)=false),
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
      'postingan', (select count(*) from community_posts where coalesce(is_hidden,false)=false and moderation_status='disetujui'),
      'postingan_30_hari', (select count(*) from community_posts
        where created_at >= now() - interval '30 days'
          and coalesce(is_hidden,false)=false and moderation_status='disetujui'),
      'acara', (select count(*) from events),
      'acara_mendatang', (select count(*) from events where starts_at >= now()),
      'pendaftar_acara', (select count(*) from event_registrations),
      'pengumuman_terbit', (select count(*) from announcements where status='published' and coalesce(publish_at, created_at) <= now() and coalesce(is_hidden,false)=false)
    ),
    'sistem', jsonb_build_object(
      'pengguna_total', (select count(*) from profiles),
      'film_total', (select count(*) from films),
      'film_tayang', (select count(*) from films where status='published' and visibility='public' and coalesce(is_hidden,false)=false),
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

create or replace function public.get_founder_monthly_report(p_month date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_bulan date := date_trunc('month', coalesce(p_month, (now() at time zone 'Asia/Jakarta')::date))::date;
  v_awal timestamptz := (v_bulan::timestamp at time zone 'Asia/Jakarta');
  v_akhir timestamptz := ((v_bulan + interval '1 month')::timestamp at time zone 'Asia/Jakarta');
  v_lalu_awal timestamptz := ((v_bulan - interval '1 month')::timestamp at time zone 'Asia/Jakarta');
  v jsonb;
begin
  if not public.is_founder() then
    raise exception 'Hanya Founder yang dapat membuka laporan bulanan ini.';
  end if;

  with aktivitas as (
    select user_id, coalesce(completed_at, started_at) as ts from lesson_progress
    union all select user_id, submitted_at from submissions where coalesce(is_draft, false) = false
    union all select user_id, created_at from discussions
    union all select user_id, created_at from community_posts
    union all select user_id, attempted_at from quiz_attempts
  ),
  mentor_kelas as (
    select user_id, course_id from course_teachers
    union select mentor_id, id from courses where mentor_id is not null
  ),
  mentor_aktivitas as (
    select mk.user_id, s.graded_at as ts
    from submissions s
    join assignments a on a.id = s.assignment_id
    join lessons l on l.id = a.lesson_id
    join modules m on m.id = l.module_id
    join mentor_kelas mk on mk.course_id = m.course_id
    where s.graded_at is not null
    union all select user_id, created_at from discussions
    union all select user_id, created_at from community_posts
  ),
  bulan as (
    select (v_bulan - (i || ' months')::interval)::date as b,
           ((v_bulan - (i || ' months')::interval)::timestamp at time zone 'Asia/Jakarta') as awal,
           ((v_bulan - (i || ' months')::interval + interval '1 month')::timestamp at time zone 'Asia/Jakarta') as akhir
    from generate_series(5, 0, -1) as i
  ),
  per_bulan as (
    select b.b,
      (select count(*) from profiles p where p.role = 'siswa' and p.created_at < b.akhir) as total_siswa,
      (select count(distinct a.user_id) from aktivitas a
         join profiles p on p.id = a.user_id and p.role = 'siswa'
         where a.ts >= b.awal and a.ts < b.akhir) as siswa_aktif,
      (select count(*) from profiles p where p.role = 'siswa'
         and p.created_at >= b.awal and p.created_at < b.akhir) as pendaftar_baru
    from bulan b
  ),
  kpi as (
    select
      -- bulan ini
      (select total_siswa from per_bulan order by b desc limit 1) as total_ini,
      (select siswa_aktif from per_bulan order by b desc limit 1) as aktif_ini,
      (select pendaftar_baru from per_bulan order by b desc limit 1) as daftar_ini,
      -- bulan lalu
      (select count(*) from profiles p where p.role = 'siswa' and p.created_at < v_awal) as total_lalu,
      (select count(distinct a.user_id) from aktivitas a
         join profiles p on p.id = a.user_id and p.role = 'siswa'
         where a.ts >= v_lalu_awal and a.ts < v_awal) as aktif_lalu,
      (select count(*) from profiles p where p.role = 'siswa'
         and p.created_at >= v_lalu_awal and p.created_at < v_awal) as daftar_lalu,
      -- mentor & kelas
      (select count(distinct ma.user_id) from mentor_aktivitas ma
         join profiles p on p.id = ma.user_id and p.role = 'mentor'
         where ma.ts >= v_awal and ma.ts < v_akhir) as mentor_aktif_ini,
      (select count(distinct ma.user_id) from mentor_aktivitas ma
         join profiles p on p.id = ma.user_id and p.role = 'mentor'
         where ma.ts >= v_lalu_awal and ma.ts < v_awal) as mentor_aktif_lalu,
      (select count(*) from profiles p where p.role = 'mentor'
         and p.created_at >= v_awal and p.created_at < v_akhir) as mentor_baru_ini,
      (select count(distinct course_id) from enrollments where enrolled_at < v_akhir) as kelas_aktif_ini,
      (select count(distinct course_id) from enrollments where enrolled_at < v_awal) as kelas_aktif_lalu,
      (select count(*) from courses where created_at >= v_awal and created_at < v_akhir) as kelas_baru_ini,
      -- daftar lalu mulai belajar
      (select count(*) from profiles p where p.role = 'siswa'
         and p.created_at >= v_awal and p.created_at < v_akhir
         and exists (select 1 from lesson_progress lp where lp.user_id = p.id
                     and coalesce(lp.started_at, lp.completed_at) < v_akhir)) as mulai_ini,
      (select count(*) from profiles p where p.role = 'siswa'
         and p.created_at >= v_lalu_awal and p.created_at < v_awal
         and exists (select 1 from lesson_progress lp where lp.user_id = p.id
                     and coalesce(lp.started_at, lp.completed_at) < v_awal)) as mulai_lalu,
      -- completion kumulatif
      (select count(*) from certificates where type = 'course' and status = 'valid' and issued_at < v_akhir) as cert_kelas_ini,
      (select count(*) from enrollments where enrolled_at < v_akhir) as enroll_ini,
      (select count(*) from certificates where type = 'course' and status = 'valid' and issued_at < v_awal) as cert_kelas_lalu,
      (select count(*) from enrollments where enrolled_at < v_awal) as enroll_lalu,
      -- berhenti di tengah jalan
      (select count(*) from profiles p where p.role = 'siswa' and p.created_at < v_akhir
         and exists (select 1 from enrollments e where e.user_id = p.id and e.enrolled_at < v_akhir)
         and not exists (select 1 from certificates c where c.user_id = p.id
                         and c.type = 'course' and c.status = 'valid' and c.issued_at < v_akhir)) as berhenti_basis_ini,
      (select count(*) from profiles p where p.role = 'siswa' and p.created_at < v_akhir
         and exists (select 1 from enrollments e where e.user_id = p.id and e.enrolled_at < v_akhir)
         and not exists (select 1 from certificates c where c.user_id = p.id
                         and c.type = 'course' and c.status = 'valid' and c.issued_at < v_akhir)
         and not exists (select 1 from aktivitas a where a.user_id = p.id
                         and a.ts >= v_awal and a.ts < v_akhir)) as berhenti_ini,
      (select count(*) from profiles p where p.role = 'siswa' and p.created_at < v_awal
         and exists (select 1 from enrollments e where e.user_id = p.id and e.enrolled_at < v_awal)
         and not exists (select 1 from certificates c where c.user_id = p.id
                         and c.type = 'course' and c.status = 'valid' and c.issued_at < v_awal)) as berhenti_basis_lalu,
      (select count(*) from profiles p where p.role = 'siswa' and p.created_at < v_awal
         and exists (select 1 from enrollments e where e.user_id = p.id and e.enrolled_at < v_awal)
         and not exists (select 1 from certificates c where c.user_id = p.id
                         and c.type = 'course' and c.status = 'valid' and c.issued_at < v_awal)
         and not exists (select 1 from aktivitas a where a.user_id = p.id
                         and a.ts >= v_lalu_awal and a.ts < v_awal)) as berhenti_lalu
  )
  select jsonb_build_object(
    'generated_at', now(),
    'periode', jsonb_build_object(
      'bulan', v_bulan,
      'bulan_lalu', (v_bulan - interval '1 month')::date,
      'bulan_depan', (v_bulan + interval '1 month')::date,
      'hari_terakhir', extract(day from (v_bulan + interval '1 month' - interval '1 day'))::int
    ),
    'kpi', (select jsonb_build_object(
      'ini', jsonb_build_object(
        'total_siswa', total_ini, 'siswa_aktif', aktif_ini,
        'mentor_aktif', mentor_aktif_ini, 'mentor_baru', mentor_baru_ini,
        'kelas_aktif', kelas_aktif_ini, 'kelas_baru', kelas_baru_ini,
        'pendaftar_baru', daftar_ini, 'mulai_belajar', mulai_ini),
      'lalu', jsonb_build_object(
        'total_siswa', total_lalu, 'siswa_aktif', aktif_lalu,
        'mentor_aktif', mentor_aktif_lalu,
        'kelas_aktif', kelas_aktif_lalu,
        'pendaftar_baru', daftar_lalu, 'mulai_belajar', mulai_lalu)
    ) from kpi),
    'tren', coalesce((select jsonb_agg(jsonb_build_object(
        'bulan', b, 'total_siswa', total_siswa,
        'siswa_aktif', siswa_aktif, 'pendaftar_baru', pendaftar_baru) order by b)
      from per_bulan), '[]'::jsonb),
    'engagement', (select jsonb_build_object(
      'mau_ini', aktif_ini, 'mau_lalu', aktif_lalu,
      'completion_ini', case when enroll_ini > 0 then round(cert_kelas_ini::numeric / enroll_ini, 4) end,
      'completion_lalu', case when enroll_lalu > 0 then round(cert_kelas_lalu::numeric / enroll_lalu, 4) end,
      'berhenti_ini', case when berhenti_basis_ini > 0 then round(berhenti_ini::numeric / berhenti_basis_ini, 4) end,
      'berhenti_lalu', case when berhenti_basis_lalu > 0 then round(berhenti_lalu::numeric / berhenti_basis_lalu, 4) end,
      'berhenti_basis_ini', berhenti_basis_ini,
      'berhenti_basis_lalu', berhenti_basis_lalu
    ) from kpi),
    'mentor', coalesce((select jsonb_agg(x) from (
      select coalesce(p.name, 'Mentor') as nama,
        coalesce(nullif(array_to_string(coalesce(p.skills, '{}'), ', '), ''),
          (select string_agg(distinct c.category, ', ') from courses c
             join mentor_kelas mk on mk.course_id = c.id and mk.user_id = p.id
             where c.category is not null)) as bidang,
        (select count(distinct mk.course_id) from mentor_kelas mk where mk.user_id = p.id) as kelas,
        (select count(distinct e.user_id) from enrollments e
           join profiles sp on sp.id = e.user_id and sp.role = 'siswa'
           join mentor_kelas mk on mk.course_id = e.course_id and mk.user_id = p.id) as siswa,
        (select case when fr.data->>'rating' ~ '^[0-9]+([.,][0-9]+)?$' then replace(fr.data->>'rating', ',', '.')::numeric end from founder_records fr
           where fr.category = 'mentor_rating' and lower(fr.title) = lower(coalesce(p.name, ''))
           order by fr.created_at desc limit 1) as rating,
        (select max(ma.ts) from mentor_aktivitas ma where ma.user_id = p.id and ma.ts < v_akhir) as aktivitas_terakhir,
        case when (select max(ma.ts) from mentor_aktivitas ma where ma.user_id = p.id and ma.ts < v_akhir) is null
          then null
          else greatest(0, floor(extract(epoch from
            (least(v_akhir, now()) - (select max(ma.ts) from mentor_aktivitas ma
               where ma.user_id = p.id and ma.ts < v_akhir))) / 86400)::int)
        end as hari_tidak_aktif
      from profiles p where p.role = 'mentor' and p.created_at < v_akhir
      order by siswa desc, nama limit 50) x), '[]'::jsonb),
    'kelas', coalesce((select jsonb_agg(x) from (
      select c.title as judul, c.jenjang, c.category as kategori,
        (select count(*) from enrollments e join profiles sp on sp.id = e.user_id and sp.role = 'siswa' where e.course_id = c.id and e.enrolled_at < v_akhir) as peserta,
        (select count(*) from certificates cert where cert.course_id = c.id
           and cert.type = 'course' and cert.status = 'valid' and cert.issued_at < v_akhir) as sertifikat,
        case when (select count(*) from enrollments e join profiles sp on sp.id = e.user_id and sp.role = 'siswa' where e.course_id = c.id and e.enrolled_at < v_akhir) > 0
          then round((select count(*) from certificates cert where cert.course_id = c.id
                        and cert.type = 'course' and cert.status = 'valid' and cert.issued_at < v_akhir)::numeric
                     / (select count(*) from enrollments e join profiles sp on sp.id = e.user_id and sp.role = 'siswa' where e.course_id = c.id and e.enrolled_at < v_akhir), 4)
        end as completion
      from courses c where c.created_at < v_akhir
      order by peserta desc, judul limit 50) x), '[]'::jsonb),
    'dampak', jsonb_build_object(
      'lulusan_ini', (select count(distinct user_id) from certificates
        where type = 'course' and status = 'valid' and issued_at >= v_awal and issued_at < v_akhir),
      'lulusan_total', (select count(distinct user_id) from certificates
        where type = 'course' and status = 'valid' and issued_at < v_akhir),
      'sertifikat_ini', (select count(*) from certificates
        where status = 'valid' and issued_at >= v_awal and issued_at < v_akhir),
      'sertifikat_total', (select count(*) from certificates
        where status = 'valid' and issued_at < v_akhir),
      'testimoni_ini', (select count(*) from founder_records
        where category = 'testimoni' and created_at >= v_awal and created_at < v_akhir),
      'testimoni_total', (select count(*) from founder_records
        where category = 'testimoni' and created_at < v_akhir)
    ),
    'sistem', jsonb_build_object(
      'tiket_terbuka', (select count(*) from support_tickets
        where status not in ('resolved', 'closed', 'selesai')),
      'tiket_baru', (select count(*) from support_tickets
        where created_at >= v_awal and created_at < v_akhir),
      'tiket_selesai', (select count(*) from support_tickets
        where resolved_at >= v_awal and resolved_at < v_akhir),
      'laporan_terbuka', (select count(*) from moderation_reports where status = 'open'),
      'laporan_baru', (select count(*) from moderation_reports
        where created_at >= v_awal and created_at < v_akhir),
      'postingan_menunggu', (select count(*) from community_posts where moderation_status = 'menunggu')
    ),
    'antrean', jsonb_build_object(
      'lamaran_mentor', (select count(*) from mentor_applications where status = 'pending'),
      'klaim_kursus', (select count(*) from course_claims where status = 'pending'),
      'karya_menunggu', (select count(*) from films where status = 'draft' and visibility = 'public'),
      'usulan_komunitas', (select count(*) from community_proposals where status = 'pending'),
      'postingan_moderasi', (select count(*) from community_posts where moderation_status = 'menunggu'),
      'laporan_keamanan', (select count(*) from moderation_reports where status = 'open'),
      'persetujuan_orang_tua', (select count(*) from parent_consents
        where status not in ('disetujui', 'ditolak', 'dicabut') and revoked_at is null),
      'permintaan_data_orang_tua', (select count(*) from parent_data_requests
        where status not in ('selesai', 'ditolak', 'done', 'rejected'))
    ),
    'records', jsonb_build_object(
      'sumber_trafik', coalesce((select jsonb_agg(x) from (
        select title, status, data, created_at from founder_records
        where category = 'sumber_trafik' order by created_at desc limit 50) x), '[]'::jsonb),
      'nps', coalesce((select jsonb_agg(x) from (
        select title, status, data, created_at from founder_records
        where category = 'nps' order by created_at desc limit 20) x), '[]'::jsonb),
      'permintaan_kelas', coalesce((select jsonb_agg(x) from (
        select title, status, data, created_at from founder_records
        where category = 'permintaan_kelas' order by created_at desc limit 50) x), '[]'::jsonb),
      'sistem', coalesce((select jsonb_agg(x) from (
        select title, status, data, created_at from founder_records
        where category = 'sistem' order by created_at desc limit 10) x), '[]'::jsonb),
      'keputusan', coalesce((select jsonb_agg(x) from (
        select title, status, data, created_at from founder_records
        where category = 'keputusan' and coalesce(status, 'Berlaku') = 'Berlaku'
        order by created_at desc limit 50) x), '[]'::jsonb),
      'target', coalesce((select jsonb_agg(x) from (
        select title, status, data, created_at from founder_records
        where category = 'target' order by created_at desc limit 50) x), '[]'::jsonb)
    )
  ) into v;
  return v;
end;
$$;
revoke all on function public.get_founder_monthly_report(date) from public, anon;
grant execute on function public.get_founder_monthly_report(date) to authenticated;
