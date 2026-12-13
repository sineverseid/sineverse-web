-- ============================================================================
-- 118: Laporan Bulanan Founder 9 bagian (13 Des 2026)
-- ----------------------------------------------------------------------------
-- get_founder_monthly_report(p_month date): agregat nyata satu bulan
-- (default bulan berjalan, zona Asia/Jakarta) + bulan sebelumnya + tren
-- 6 bulan, meniru contoh Laporan Bulanan Founder (9 bagian).
-- Gerbang is_founder(). Catatan yang belum punya tabel platform dibaca
-- dari founder_records (sumber_trafik, nps, permintaan_kelas, sistem,
-- keputusan, target, testimoni, mentor_rating) — kosong berarti kosong,
-- tidak ada angka contoh/palsu.
--
-- Definisi:
-- - Siswa aktif/MAU: aktivitas (progres pelajaran, tugas, diskusi,
--   postingan komunitas, kuis) di dalam bulan.
-- - Mentor aktif: menilai tugas di kelas yang diampu / diskusi /
--   postingan di dalam bulan.
-- - Kelas aktif: kelas yang sudah punya peserta terdaftar s.d. akhir bulan.
-- - Completion rate: sertifikat kelas valid terbit s.d. akhir bulan /
--   pendaftaran kelas s.d. akhir bulan (kumulatif, bisa dibandingkan).
-- - Berhenti di tengah jalan: siswa terdaftar kelas & belum bersertifikat
--   kelas, tanpa aktivitas apa pun di bulan itu / total basis yang sama.
-- - Daftar lalu mulai belajar: pendaftar baru bulan itu yang sudah punya
--   progres pelajaran s.d. akhir bulan.
-- ============================================================================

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
           join mentor_kelas mk on mk.course_id = e.course_id and mk.user_id = p.id) as siswa,
        (select nullif(fr.data->>'rating', '')::numeric from founder_records fr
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
        (select count(*) from enrollments e where e.course_id = c.id and e.enrolled_at < v_akhir) as peserta,
        (select count(*) from certificates cert where cert.course_id = c.id
           and cert.type = 'course' and cert.status = 'valid' and cert.issued_at < v_akhir) as sertifikat,
        case when (select count(*) from enrollments e where e.course_id = c.id and e.enrolled_at < v_akhir) > 0
          then round((select count(*) from certificates cert where cert.course_id = c.id
                        and cert.type = 'course' and cert.status = 'valid' and cert.issued_at < v_akhir)::numeric
                     / (select count(*) from enrollments e where e.course_id = c.id and e.enrolled_at < v_akhir), 4)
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
      'karya_menunggu', (select count(*) from films where coalesce(status, '') not in ('published', 'rejected')),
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
