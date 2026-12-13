-- ============================================================================
-- 116: Tren pendaftaran per jenjang (13 Des 2026)
-- ----------------------------------------------------------------------------
-- get_founder_dashboard(): sama persis dengan 115, kecuali tren_pendaftaran
-- kini memecah siswa per jenjang (smp/sma/smk/siswa_lain) agar grafik
-- Dashboard Founder menampilkan garis SMP/SMA/SMK + mentor terpisah.
-- Gerbang is_founder() tidak berubah.
-- ============================================================================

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
      'siswa_lain', (select count(*) from profiles where role='siswa' and jenjang is null),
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
      'sertifikat', (select count(*) from certificates where coalesce(status,'') <> 'revoked')
    ),
    'karya', jsonb_build_object(
      'film', (select count(*) from films),
      'film_tayang', (select count(*) from films where status='published'),
      'film_menunggu', (select count(*) from films where coalesce(status,'') not in ('published','rejected')),
      'proyek', (select count(*) from projects),
      'komunitas', (select count(*) from communities),
      'postingan_komunitas', (select count(*) from community_posts where coalesce(is_hidden,false)=false),
      'postingan_menunggu_moderasi', (select count(*) from community_posts where moderation_status='menunggu')
    ),
    'mentor', jsonb_build_object(
      'mengampu_kursus', (select count(distinct user_id) from course_teachers),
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
      'karya_menunggu', (select count(*) from films where coalesce(status,'') not in ('published','rejected')),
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
          where coalesce(f.status,'') not in ('published','rejected')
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
      'film_tayang', (select jsonb_build_object('baru', count(*) filter (where created_at >= now() - interval '7 days'),
        'persen', case when count(*) filter (where created_at < now() - interval '7 days') > 0
          then round(count(*) filter (where created_at >= now() - interval '7 days') * 100.0
                     / count(*) filter (where created_at < now() - interval '7 days')) end)
        from films where status='published'),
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
        'persen', case when count(*) filter (where requested_at < now() - interval '7 days') > 0
          then round(count(*) filter (where requested_at >= now() - interval '7 days') * 100.0
                     / count(*) filter (where requested_at < now() - interval '7 days')) end)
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
