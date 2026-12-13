-- ============================================================================
-- 115: Fitur Founder (13 Des 2026)
-- ----------------------------------------------------------------------------
-- 1. founder_decide(): keputusan Founder atas 8 jenis antrean, meniru efek
--    samping alur admin yang sudah ada (trigger promosi mentor 008/044,
--    trigger penetapan mentor klaim 022, pembuatan komunitas + anggota
--    pengusul seperti AdminPage/CommunitiesPage, moderasi SMP 091/097).
-- 2. get_founder_dashboard(): sama persis dengan 114, ditambah `id` di tiap
--    item antrean (+ koreksi status moderasi, lihat catatan di bawah).
-- 3. founder_content: konten publik yang diatur Founder (catatan badge SMP,
--    quote harian, Ruang Founder). Baca publik, tulis hanya Founder.
-- 4. founder_picks: pilihan karya Founder. Baca publik, tulis Founder.
-- 5. Pengumuman: Founder boleh membuat/membaca/mengubah/menghapus
--    pengumuman platform (mekanisme announcements 003/067/070 yang sama).
-- 6. Notifikasi in-app ke profil Founder saat antrean baru masuk.
-- 7. get_founder_report(): ringkasan untuk ekspor CSV/PDF di klien.
--
-- Catatan status yang DIVERIFIKASI dari migrasi/kode (bukan tebakan):
--   * mentor_applications: pending/approved/rejected/revision_required (027)
--   * course_claims: pending/approved/rejected (008); tanpa decided_at
--   * films: draft/published/rejected (006/011) — "menunggu" = draft;
--     karya SMP yang disetujui tetap terikat izin tampil orang tua
--     (trigger guard_smp_film_public 091) dan keputusan akan ditolak
--     server bila izin itu belum ada.
--   * community_proposals: pending/approved/rejected (004)
--   * community_posts.moderation_status: menunggu/disetujui/ditolak
--     (091/097) — BUKAN 'pending'. Dashboard 112–114 memakai 'pending'
--     sehingga hitungan/antrean moderasi selalu 0/kosong; 115
--     memperbaikinya ke 'menunggu' (satu-satunya perubahan selain id).
--   * moderation_reports: open/resolved/dismissed (008)
--   * parent_consents: menunggu/disetujui/ditolak/dicabut/kedaluwarsa (091)
--   * parent_data_requests: baru/diproses/selesai/ditolak (103)
--   * notifications: user_id, kind (teks bebas, tanpa check), title, body,
--     data jsonb, is_read, created_at (008). Tidak ada kolom `type`.
--   * announcements: scope platform/course, target null/all_students/
--     all_mentors/course_students/course_mentors (null+platform = semua
--     pengguna, perilaku lama 003), status draft/scheduled/published (067).
--
-- Penjaga trigger yang diperluas ke Founder (tanpa ini keputusan Founder
-- pasti gagal di tengah jalan): enforce_role_change_admin_only (112 —
-- promosi mentor mengubah profiles.role), guard_moderation_status (097),
-- enforce_hide_permission (091). Founder adalah peran tertinggi; RLS tabel
-- tetap membatasi tulis langsung, jadi perluasan ini hanya membuka jalur
-- RPC security-definer + trigger efek sampingnya.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. Penjaga trigger: izinkan Founder
-- ----------------------------------------------------------------------------

create or replace function public.enforce_role_change_admin_only()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.role is distinct from new.role
     and auth.uid() is not null
     and not public.is_admin()
     and not public.is_founder() then
    raise exception 'only an admin can change a profile role';
  end if;
  return new;
end;
$$;

-- Sama seperti 097, ditambah Founder.
create or replace function public.guard_moderation_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.moderation_status is distinct from new.moderation_status then
    if not public.can_moderate_smp() and not public.is_founder() then
      raise exception 'Status moderasi hanya bisa diubah admin atau mentor moderator.';
    end if;
  elsif tg_table_name in ('community_posts', 'community_post_replies', 'discussions')
        and public.is_smp_student(new.user_id)
        and old.body is distinct from new.body
        and auth.uid() = new.user_id then
    new.moderation_status := 'menunggu';
    new.moderated_by := null;
    new.moderated_at := null;
  end if;
  return new;
end;
$$;

-- Sama seperti 091, ditambah Founder.
create or replace function public.enforce_hide_permission()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target_type text;
begin
  if old.is_hidden is distinct from new.is_hidden then
    v_target_type := case tg_table_name
      when 'community_posts' then 'community_post'
      when 'community_post_replies' then 'community_reply'
      else null
    end;
    if not (
      public.is_admin()
      or public.is_founder()
      or public.mentor_hide_allowed()
      or (
        v_target_type is not null
        and public.is_guardian_teacher(
          public.smp_content_school_id(v_target_type, old.id)
        )
      )
    ) then
      raise exception 'Hanya admin atau mentor yang diberi wewenang yang bisa menyembunyikan konten.';
    end if;
    if new.is_hidden then
      new.hidden_by := coalesce(new.hidden_by, auth.uid());
      new.hidden_at := coalesce(new.hidden_at, now());
    else
      new.hidden_by := null;
      new.hidden_at := null;
    end if;
  end if;
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. founder_decide(p_kind, p_id, p_action, p_note)
--    p_action: 'approve' | 'reject'. Hanya baris yang masih menunggu yang
--    bisa diputuskan; keputusan kedua atas baris yang sama ditolak.
--    Mengembalikan {ok, kind, id, status} (+ community_id untuk usulan).
-- ----------------------------------------------------------------------------

create or replace function public.founder_decide(
  p_kind text,
  p_id uuid,
  p_action text,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_extra jsonb := '{}'::jsonb;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_prop record;
  v_community_id uuid;
begin
  if not public.is_founder() then
    raise exception 'Hanya Founder yang dapat mengambil keputusan ini.';
  end if;
  if p_action not in ('approve', 'reject') then
    raise exception 'Tindakan harus approve atau reject.';
  end if;
  if p_id is null then
    raise exception 'Item antrean tidak ditemukan.';
  end if;

  if p_kind = 'mentor_application' then
    -- Efek samping persetujuan (peran mentor + afiliasi + email selamat
    -- datang) dijalankan trigger 008/044/069, sama seperti alur admin.
    update public.mentor_applications
    set status = case when p_action = 'approve' then 'approved' else 'rejected' end,
        decision_note = v_note,
        decided_by = auth.uid(),
        decided_at = now()
    where id = p_id and status = 'pending'
    returning status into v_status;

  elsif p_kind = 'course_claim' then
    if p_action = 'approve' then
      -- Syarat yang sama dengan AdminPage (P74): jangan tandai disetujui
      -- tanpa penetapan — kursus harus masih tanpa mentor dan pengaju
      -- harus benar-benar ber-peran mentor.
      if exists (
        select 1 from public.course_claims cc
        join public.courses c on c.id = cc.course_id
        where cc.id = p_id and cc.status = 'pending' and c.mentor_id is not null
      ) then
        raise exception 'Klaim ini tidak bisa disetujui: kursus sudah memiliki mentor.';
      end if;
      if exists (
        select 1 from public.course_claims cc
        join public.profiles p on p.id = cc.mentor_id
        where cc.id = p_id and cc.status = 'pending' and p.role <> 'mentor'
      ) then
        raise exception 'Klaim ini tidak bisa disetujui: pengaju bukan mentor.';
      end if;
    end if;
    -- Penetapan courses.mentor_id, penolakan klaim pending lain, dan
    -- notifikasi mentor + waitlist dijalankan trigger 022.
    update public.course_claims
    set status = case when p_action = 'approve' then 'approved' else 'rejected' end,
        decided_by = auth.uid(),
        decision_note = case when p_action = 'approve' then null else v_note end
    where id = p_id and status = 'pending'
    returning status into v_status;

  elsif p_kind = 'film' then
    -- Meniru penilaian Etalase (ShowcasePage): approve -> published +
    -- review_note 'Disetujui'; reject -> rejected + alasan. Karya SMP
    -- tetap dijaga trigger izin tampil orang tua (091).
    update public.films
    set status = case when p_action = 'approve' then 'published' else 'rejected' end,
        review_note = coalesce(
          v_note,
          case when p_action = 'approve' then 'Disetujui' else 'Ditolak oleh Founder.' end
        ),
        reviewed_by = auth.uid(),
        reviewed_at = now()
    where id = p_id and coalesce(status, '') not in ('published', 'rejected')
    returning status into v_status;

  elsif p_kind = 'community_proposal' then
    update public.community_proposals
    set status = case when p_action = 'approve' then 'approved' else 'rejected' end,
        decided_by = auth.uid()
    where id = p_id and status = 'pending'
    returning status, name, description, proposer_id, cover_url into v_prop;
    v_status := v_prop.status;
    if v_status = 'approved' then
      -- Sama seperti alur admin: buat komunitas + pengusul jadi anggota,
      -- dalam transaksi yang sama (gagal = keputusan ikut batal).
      insert into public.communities (name, description, created_by, is_approved, cover_url)
      values (v_prop.name, v_prop.description, v_prop.proposer_id, true, v_prop.cover_url)
      returning id into v_community_id;
      insert into public.community_members (community_id, user_id, role)
      values (v_community_id, v_prop.proposer_id, 'member')
      on conflict (community_id, user_id) do nothing;
      v_extra := jsonb_build_object('community_id', v_community_id);
    end if;

  elsif p_kind = 'moderation_post' then
    -- Pra-moderasi SMP (091/097): approve -> disetujui + tampil;
    -- reject -> ditolak + disembunyikan. Dicatat ke moderation_actions
    -- seperti moderate_smp_content().
    update public.community_posts
    set moderation_status = case when p_action = 'approve' then 'disetujui' else 'ditolak' end,
        moderated_by = auth.uid(),
        moderated_at = now(),
        moderation_note = v_note,
        is_hidden = (p_action = 'reject')
    where id = p_id and moderation_status = 'menunggu'
    returning moderation_status into v_status;
    if v_status is not null then
      insert into public.moderation_actions (actor_id, action, target_type, target_id, reason)
      values (
        auth.uid(),
        case when p_action = 'approve' then 'setujui_komentar' else 'tolak_komentar' end,
        'community_post', p_id, v_note
      );
    end if;

  elsif p_kind = 'safety_report' then
    update public.moderation_reports
    set status = case when p_action = 'approve' then 'resolved' else 'dismissed' end,
        resolved_by = auth.uid(),
        resolved_at = now()
    where id = p_id and status = 'open'
    returning status into v_status;

  elsif p_kind = 'parent_consent' then
    -- Keputusan manual Founder atas persetujuan yang masih menunggu
    -- (jalur normal tetap keputusan orang tua lewat tautan token 091).
    -- Dicatat ke parent_consent_events dengan aktor Founder.
    update public.parent_consents
    set status = case when p_action = 'approve' then 'disetujui' else 'ditolak' end,
        decided_at = now(),
        decision_note = v_note,
        updated_at = now()
    where id = p_id and status = 'menunggu' and revoked_at is null
    returning status into v_status;
    if v_status is not null then
      insert into public.parent_consent_events (consent_id, event, actor_id, note)
      values (p_id, v_status, auth.uid(), v_note);
    end if;

  elsif p_kind = 'parent_data_request' then
    update public.parent_data_requests
    set status = case when p_action = 'approve' then 'selesai' else 'ditolak' end,
        handled_by = auth.uid(),
        handled_at = now()
    where id = p_id and status in ('baru', 'diproses')
    returning status into v_status;

  else
    raise exception 'Jenis antrean tidak dikenal: %', p_kind;
  end if;

  if v_status is null then
    raise exception 'Item ini tidak ditemukan atau sudah diputuskan sebelumnya.';
  end if;

  perform public.log_audit(
    'founder_decide.' || p_kind || '.' || p_action,
    p_kind,
    p_id,
    jsonb_build_object('status', v_status) || v_extra
  );

  return jsonb_build_object(
    'ok', true, 'kind', p_kind, 'id', p_id, 'status', v_status
  ) || v_extra;
end;
$$;

revoke all on function public.founder_decide(text, uuid, text, text) from public, anon;
grant execute on function public.founder_decide(text, uuid, text, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 2. get_founder_dashboard(): sama persis dengan 114, ditambah `id` di tiap
--    item antrean (postingan_moderasi kini per postingan, bukan agregat per
--    komunitas, supaya bisa diputuskan satu-satu; isi postingan tetap tidak
--    ditampilkan) dan koreksi moderation_status 'pending' -> 'menunggu'.
-- ----------------------------------------------------------------------------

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

-- ----------------------------------------------------------------------------
-- 3. founder_content — konten publik yang diatur Founder
--    key: 'badge_notes' {<badgeKey>: teks}, 'daily_quote' {text, author},
--    'ruang_founder' {title, body, photo_url?}.
--    Baca: publik (anon + authenticated). Tulis: hanya Founder.
-- ----------------------------------------------------------------------------

create table if not exists public.founder_content (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);

alter table public.founder_content enable row level security;

drop policy if exists "founder_content_select_public" on public.founder_content;
create policy "founder_content_select_public"
  on public.founder_content for select to anon, authenticated
  using (true);

drop policy if exists "founder_content_insert_founder" on public.founder_content;
create policy "founder_content_insert_founder"
  on public.founder_content for insert to authenticated
  with check (public.is_founder() and updated_by = auth.uid());

drop policy if exists "founder_content_update_founder" on public.founder_content;
create policy "founder_content_update_founder"
  on public.founder_content for update to authenticated
  using (public.is_founder())
  with check (public.is_founder() and updated_by = auth.uid());

drop policy if exists "founder_content_delete_founder" on public.founder_content;
create policy "founder_content_delete_founder"
  on public.founder_content for delete to authenticated
  using (public.is_founder());

-- Seed (tidak menimpa yang sudah diatur Founder bila migrasi dijalankan ulang).
insert into public.founder_content (key, value) values
  ('badge_notes', jsonb_build_object(
    'mata-film', 'Selamat, kamu sudah menyelesaikan langkah pertama. Sebelum memegang kamera, seorang sineas belajar melihat: cahaya, gerak, dan cerita kecil di sekitarnya. Kamu sudah membuktikan bisa melakukannya. Simpan badge ini sebagai pengingat bahwa perjalanan besarmu dimulai dari mata yang mau mengamati.',
    'penulis-cerita', 'Selamat, kamu sudah berani menulis ceritamu sendiri. Setiap film yang baik lahir dari cerita yang jujur, dan kamu sudah membuktikan punya cerita yang layak diceritakan. Terus menulis, terus berimajinasi, karena kata-katamu hari ini adalah film besarmu nanti. Kami bangga membaca langkah pertamamu sebagai penulis.',
    'juru-kamera-hp', 'Selamat, HP di tanganmu sekarang bukan sekadar alat komunikasi, tapi kamera film. Kamu sudah belajar membuat gambar yang stabil, jelas, dan bercerita. Ingat selalu, alat terbaik adalah alat yang kamu punya dan kamu kuasai. Terus merekam dunia di sekitarmu dengan mata seorang sineas.',
    'penyunting-hebat', 'Selamat, kamu sudah belajar seni menyusun cerita di meja editing. Memotong, merangkai, dan memberi musik yang tepat adalah pekerjaan yang tidak terlihat, tapi sangat menentukan rasa sebuah film. Kesabaranmu di tahap ini adalah tanda kamu serius berkarya. Terus asah kepekaanmu, adegan demi adegan.',
    'pembuat-film', 'Selamat, kamu sudah melewati proses produksi film pendek bersama kelompokmu. Merencanakan, syuting, dan bekerja sama di lapangan adalah pengalaman yang tidak bisa digantikan teori apa pun. Kamu sudah merasakan sendiri bagaimana sebuah film benar-benar dibuat. Simpan pengalaman ini, dan bersiaplah untuk karya berikutnya.',
    'film-pertamaku-selesai', 'Hari ini kamu bukan lagi penonton, kamu pembuat film. Film pertamamu mungkin sederhana, tapi keberanian menyelesaikannya adalah hal yang tidak semua orang punya. Terus berkarya, terus belajar, dan jangan pernah berhenti bercerita. SINEVERSE bangga padamu.'
  )),
  ('daily_quote', jsonb_build_object(
    'text', 'Film pertamamu tidak harus sempurna. Yang penting kamu berani menyelesaikannya, lalu berani membuat yang berikutnya.',
    'author', 'Arif Hidayat, Founder SINEVERSE'
  )),
  ('ruang_founder', jsonb_build_object(
    'title', 'Ruang Founder',
    'body', 'SINEVERSE lahir dari keyakinan sederhana: pelajar Indonesia bisa belajar membuat film secara gratis, dari mana pun mereka berada.' || E'\n\n' ||
            'Di sini kamu belajar, berkarya, dan berkolaborasi dengan pembuat film muda dari seluruh Indonesia. Mulai dari kursus pertamamu, lalu tunjukkan karyamu di Etalase.'
  ))
on conflict (key) do nothing;

-- ----------------------------------------------------------------------------
-- 4. founder_picks — pilihan karya Founder (Etalase)
--    Baca publik, tulis hanya Founder.
-- ----------------------------------------------------------------------------

create table if not exists public.founder_picks (
  film_id uuid primary key references public.films (id) on delete cascade,
  note text,
  picked_at timestamptz not null default now(),
  picked_by uuid references public.profiles (id) on delete set null
);

alter table public.founder_picks enable row level security;

drop policy if exists "founder_picks_select_public" on public.founder_picks;
create policy "founder_picks_select_public"
  on public.founder_picks for select to anon, authenticated
  using (true);

drop policy if exists "founder_picks_insert_founder" on public.founder_picks;
create policy "founder_picks_insert_founder"
  on public.founder_picks for insert to authenticated
  with check (public.is_founder() and picked_by = auth.uid());

drop policy if exists "founder_picks_update_founder" on public.founder_picks;
create policy "founder_picks_update_founder"
  on public.founder_picks for update to authenticated
  using (public.is_founder())
  with check (public.is_founder() and picked_by = auth.uid());

drop policy if exists "founder_picks_delete_founder" on public.founder_picks;
create policy "founder_picks_delete_founder"
  on public.founder_picks for delete to authenticated
  using (public.is_founder());

-- ----------------------------------------------------------------------------
-- 5. Pengumuman Founder — mekanisme announcements yang sama (003/067/070).
--    Kebijakan lama hanya mengizinkan admin menulis dan membaca semua;
--    Founder kini setara untuk pengumuman platform. Target 'semua' memakai
--    target null + scope 'platform' (perilaku lama 003: terlihat semua
--    pengguna login, notifikasi ke semua siswa + mentor). Pengumuman
--    terbit tetap memicu trigger notifikasi 067 dan filter konten 070.
-- ----------------------------------------------------------------------------

drop policy if exists "announcements_insert_founder" on public.announcements;
create policy "announcements_insert_founder"
  on public.announcements for insert to authenticated
  with check (
    public.is_founder()
    and created_by = auth.uid()
    and not public.is_user_blocked(auth.uid())
  );

drop policy if exists "announcements_select_founder" on public.announcements;
create policy "announcements_select_founder"
  on public.announcements for select to authenticated
  using (public.is_founder());

drop policy if exists "announcements_update_founder" on public.announcements;
create policy "announcements_update_founder"
  on public.announcements for update to authenticated
  using (public.is_founder())
  with check (public.is_founder());

drop policy if exists "announcements_delete_founder" on public.announcements;
create policy "announcements_delete_founder"
  on public.announcements for delete to authenticated
  using (public.is_founder());

-- ----------------------------------------------------------------------------
-- 6. Notifikasi antrean baru ke profil Founder.
--    notifications.kind teks bebas (008): dipakai 'founder_antrean' dengan
--    data {queue, item_id}. Isi notifikasi hanya jenis antrean — tanpa
--    nama anak/orang tua, tanpa isi laporan/postingan. Kegagalan
--    notifikasi tidak boleh menggagalkan insert utama (exception handler).
-- ----------------------------------------------------------------------------

create or replace function public.notify_founder_queue()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_queue text := tg_argv[0];
  v_label text := tg_argv[1];
begin
  begin
    insert into public.notifications (user_id, kind, title, body, data)
    select p.id, 'founder_antrean',
           'Antrean Founder: ' || v_label,
           'Ada ' || v_label || ' baru yang menunggu keputusan Founder.',
           jsonb_build_object('queue', v_queue, 'item_id', new.id)
    from public.profiles p
    where p.role = 'founder';
  exception when others then
    null;
  end;
  return new;
end;
$$;

revoke all on function public.notify_founder_queue() from public, anon, authenticated;

drop trigger if exists trg_notify_founder_mentor_application on public.mentor_applications;
create trigger trg_notify_founder_mentor_application
  after insert on public.mentor_applications
  for each row
  when (new.status = 'pending')
  execute function public.notify_founder_queue('mentor_application', 'lamaran mentor');

drop trigger if exists trg_notify_founder_course_claim on public.course_claims;
create trigger trg_notify_founder_course_claim
  after insert on public.course_claims
  for each row
  when (new.status = 'pending')
  execute function public.notify_founder_queue('course_claim', 'klaim mengampu kursus');

-- Karya menunggu tayang = status draft (006/011). Film SMP yang baru
-- disimpan privat juga draft; notifikasi hanya menyebut jenis antrean.
drop trigger if exists trg_notify_founder_film on public.films;
create trigger trg_notify_founder_film
  after insert on public.films
  for each row
  when (coalesce(new.status, '') not in ('published', 'rejected'))
  execute function public.notify_founder_queue('film', 'karya menunggu tayang');

drop trigger if exists trg_notify_founder_community_proposal on public.community_proposals;
create trigger trg_notify_founder_community_proposal
  after insert on public.community_proposals
  for each row
  when (new.status = 'pending')
  execute function public.notify_founder_queue('community_proposal', 'usulan komunitas');

drop trigger if exists trg_notify_founder_moderation_report on public.moderation_reports;
create trigger trg_notify_founder_moderation_report
  after insert on public.moderation_reports
  for each row
  when (new.status = 'open')
  execute function public.notify_founder_queue('safety_report', 'laporan keamanan');

drop trigger if exists trg_notify_founder_parent_data_request on public.parent_data_requests;
create trigger trg_notify_founder_parent_data_request
  after insert on public.parent_data_requests
  for each row
  when (new.status in ('baru', 'diproses'))
  execute function public.notify_founder_queue('parent_data_request', 'permintaan data orang tua');

-- ----------------------------------------------------------------------------
-- 7. get_founder_report() — ringkasan untuk ekspor CSV/PDF di klien.
--    Isinya subset dashboard (tanpa antrean per item) + generated_at,
--    supaya berkas laporan tetap agregat dan aman dibagikan.
-- ----------------------------------------------------------------------------

create or replace function public.get_founder_report()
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
    raise exception 'Hanya Founder yang dapat membuka laporan ini.';
  end if;
  v := public.get_founder_dashboard();
  return jsonb_build_object(
    'generated_at', v -> 'generated_at',
    'pengguna', v -> 'pengguna',
    'persetujuan_orang_tua', v -> 'persetujuan_orang_tua',
    'belajar', v -> 'belajar',
    'karya', v -> 'karya',
    'mentor', v -> 'mentor',
    'keamanan', v -> 'keamanan',
    'keputusan', v -> 'keputusan',
    'sekolah_terbanyak', v -> 'sekolah_terbanyak',
    'sebaran_provinsi', v -> 'sebaran_provinsi',
    'sebaran_kabupaten', v -> 'sebaran_kabupaten',
    'kursus_teraktif', v -> 'kursus_teraktif',
    'delta', v -> 'delta',
    'tren_pendaftaran', v -> 'tren_pendaftaran'
  );
end;
$$;

revoke all on function public.get_founder_report() from public, anon;
grant execute on function public.get_founder_report() to authenticated;
