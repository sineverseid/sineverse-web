-- ============================================================================
-- 128: Pembagian kewenangan Founder vs Admin (14 Des 2026)
-- ----------------------------------------------------------------------------
-- Audit: AUDIT-PEMBAGIAN-FOUNDER-ADMIN-2026-12-14.md. Prinsip Founder:
-- yang berhubungan dengan Founder ditangani Founder; yang bisa diatasi
-- admin, admin yang menangani. Migrasi 127 (sertifikat mentor KPI oleh
-- Founder, admin memantau) TIDAK dimundurkan.
--
-- P0  Profil Founder terkunci dari admin; angkat/turunkan admin & Founder
--     hanya Founder; persetujuan orang tua hanya orang tua/wali (token
--     tidak pernah diserahkan ke admin).
-- P1  founder_decide ditutup untuk antrean operasional (admin memutuskan,
--     Founder memantau); pengumuman hanya penulisnya (admin boleh
--     menurunkan demi keselamatan, tercatat); cabut/reaktivasi sertifikat
--     kelulusan Founder final (mentor sudah Founder sejak 127).
-- P2  Kursus mentor lahir draf, admin menerbitkan (jenjang baru Founder);
--     RPS global + provider SINEBOT Founder final lewat usulan admin;
--     moderator SMP hanya admin + mentor moderator yang ditunjuk;
--     permintaan hapus data anak tidak bisa "selesai" tanpa checklist
--     eksekusi + persetujuan Founder/DPO.
-- P3  founder_records strategis vs operasional; jalur terbit dokumen
--     legal Founder; status pilot kemitraan sekolah Founder final;
--     penetapan pemenang kompetisi tercatat audit; log_audit hanya aksi
--     yang dikenal; notifikasi film Founder's Pick yang disembunyikan.
--
-- Semua penjaga mengizinkan auth.uid() null (migrasi/service role/Edge
-- Function) seperti pola 115; pengguna ber-login selalu diperiksa.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- P0.1 Profil: Founder tidak bisa diubah/diturunkan/dihapus admin;
--      transisi ke/dari admin/founder hanya Founder.
-- ----------------------------------------------------------------------------

create or replace function public.enforce_role_change_admin_only()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  -- Profil Founder hanya diubah Founder sendiri / Founder lain.
  if old.role = 'founder'
     and auth.uid() <> old.id
     and not public.is_founder() then
    raise exception 'Profil Founder hanya dapat diubah oleh Founder.';
  end if;
  if old.role is distinct from new.role then
    -- Angkat/turunkan admin & Founder: Founder final.
    if (old.role in ('admin', 'founder') or new.role in ('admin', 'founder'))
       and not public.is_founder() then
      raise exception 'Mengangkat atau menurunkan admin/Founder hanya dapat dilakukan Founder.';
    end if;
    -- Siswa <-> mentor: admin (operasional) atau Founder.
    if not public.is_admin() and not public.is_founder() then
      raise exception 'only an admin can change a profile role';
    end if;
  end if;
  return new;
end;
$$;
-- Trigger lama hanya BEFORE UPDATE OF role, sehingga admin masih bisa
-- mengubah nama/foto profil Founder. Pasang ulang untuk semua kolom.
drop trigger if exists profiles_role_change_admin_only on public.profiles;
create trigger profiles_role_change_admin_only
  before update on public.profiles
  for each row execute function public.enforce_role_change_admin_only();

-- Insert profil: tidak ada yang mendaftarkan diri sebagai admin/founder/
-- mentor; admin hanya membuat siswa/mentor, Founder semua peran.
create or replace function public.guard_profile_insert_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_founder() then
    return new;
  end if;
  if public.is_admin() then
    if new.role in ('admin', 'founder') then
      raise exception 'Mengangkat admin/Founder hanya dapat dilakukan Founder.';
    end if;
    return new;
  end if;
  if new.role is distinct from 'siswa' then
    raise exception 'Pendaftaran baru selalu berperan siswa; mentor lewat lamaran yang diverifikasi admin.';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_profile_insert_role on public.profiles;
create trigger trg_guard_profile_insert_role
  before insert on public.profiles
  for each row execute function public.guard_profile_insert_role();

-- Hapus profil: admin hanya siswa; mentor/admin/founder hanya Founder.
-- Founder terakhir tidak bisa dihapus siapa pun lewat aplikasi.
create or replace function public.guard_profile_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return old;
  end if;
  if old.role = 'founder'
     and (select count(*) from public.profiles where role = 'founder') <= 1 then
    raise exception 'Founder terakhir tidak dapat dihapus.';
  end if;
  if old.role <> 'siswa' and not public.is_founder() then
    raise exception 'Menghapus mentor/admin/Founder hanya dapat dilakukan Founder; admin hanya menghapus siswa.';
  end if;
  if old.role = 'siswa' and not public.is_admin() and not public.is_founder() then
    raise exception 'Hanya admin atau Founder yang dapat menghapus profil siswa.';
  end if;
  return old;
end;
$$;
drop trigger if exists trg_guard_profile_delete on public.profiles;
create trigger trg_guard_profile_delete
  before delete on public.profiles
  for each row execute function public.guard_profile_delete();

-- founder_set_role: jangan turunkan Founder terakhir (samakan kode
-- dengan komentar 117).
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
  if v_old = 'founder' and p_role <> 'founder'
     and (select count(*) from public.profiles where role = 'founder') <= 1 then
    raise exception 'Founder terakhir tidak dapat diturunkan.';
  end if;
  update public.profiles set role = p_role where id = p_user;
  insert into public.audit_log (actor_id, action, target_type, target_id, detail)
  values (auth.uid(), 'founder_set_role', 'profiles', p_user,
          jsonb_build_object('dari', v_old, 'ke', p_role));
  return jsonb_build_object('ok', true, 'dari', v_old, 'ke', p_role);
end;
$$;
revoke all on function public.founder_set_role(uuid, text) from public, anon;
grant execute on function public.founder_set_role(uuid, text) to authenticated;

-- ----------------------------------------------------------------------------
-- P0.2 Persetujuan orang tua hanya oleh orang tua/wali.
--      Keputusan hanya lewat decide_parent_consent() (token); RPC itu
--      memasang penanda sesi yang diperiksa trigger. Admin hanya membaca,
--      mengirim ulang email (Edge Function), dan menarik demi keselamatan.
-- ----------------------------------------------------------------------------

create or replace function public.decide_parent_consent(
  p_token text,
  p_decision text
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.parent_consents%rowtype;
begin
  if p_decision not in ('disetujui', 'ditolak') then
    raise exception 'Keputusan harus disetujui atau ditolak.';
  end if;
  select * into v_row
  from public.parent_consents
  where token_hash = public.consent_token_hash(p_token)
  for update;
  if not found then
    raise exception 'Tautan persetujuan tidak ditemukan.';
  end if;
  if v_row.status <> 'menunggu' then
    raise exception 'Persetujuan ini sudah diputuskan sebelumnya.';
  end if;
  if v_row.token_expires_at is null or v_row.token_expires_at <= now() then
    update public.parent_consents
    set status = 'kedaluwarsa', updated_at = now()
    where id = v_row.id;
    raise exception 'Tautan persetujuan sudah kedaluwarsa. Minta tautan baru lewat siswa atau admin.';
  end if;

  perform set_config('app.consent_decision', 'orang_tua', true);
  update public.parent_consents
  set status = p_decision, decided_at = now(), updated_at = now()
  where id = v_row.id;
  perform set_config('app.consent_decision', '', true);
  insert into public.parent_consent_events (consent_id, event)
  values (v_row.id, p_decision);
  return p_decision;
end;
$$;
grant execute on function public.decide_parent_consent(text, text) to anon, authenticated;

create or replace function public.guard_parent_consent_decision()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new; -- service role / Edge Function / migrasi
  end if;
  if coalesce(current_setting('app.consent_decision', true), '') = 'orang_tua' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.status in ('disetujui', 'ditolak') then
      raise exception 'Persetujuan orang tua hanya dapat diputuskan oleh orang tua/wali melalui tautan persetujuan.';
    end if;
  elsif old.status is distinct from new.status
        and new.status in ('disetujui', 'ditolak') then
    raise exception 'Persetujuan orang tua hanya dapat diputuskan oleh orang tua/wali melalui tautan persetujuan.';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_block_founder_parent_consent on public.parent_consents;
drop trigger if exists trg_guard_parent_consent_decision on public.parent_consents;
create trigger trg_guard_parent_consent_decision
  before insert or update on public.parent_consents
  for each row execute function public.guard_parent_consent_decision();

-- Admin tidak lagi menulis tabel persetujuan langsung (baca saja);
-- tarik lewat admin_revoke_parent_consent(), kirim ulang lewat Edge
-- Function send-parent-consent-email (token hanya ke email orang tua).
drop policy if exists "parent_consents_admin_all" on public.parent_consents;

-- Tautan manual ditutup: token tidak pernah diserahkan ke admin.
create or replace function public.admin_rotate_consent_token(p_consent_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  raise exception 'Tautan manual ditutup: token persetujuan hanya dikirim ke email orang tua/wali. Gunakan Kirim Ulang Email.';
end;
$$;
revoke all on function public.admin_rotate_consent_token(uuid) from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- P1.1 Pintu ganda Founder ditutup: antrean operasional diputuskan admin,
--      Founder memantau (dashboard) + eskalasi. Cabang parent_consent
--      yang mati ikut dihapus. Notifikasi antrean baru pergi ke admin
--      (penanggung jawab) dan Founder sebagai pantauan.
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
begin
  if not public.is_founder() then
    raise exception 'Hanya Founder yang dapat mengambil keputusan ini.';
  end if;
  if p_kind = 'parent_consent' then
    raise exception 'Persetujuan orang tua hanya diputuskan orang tua/wali lewat tautan persetujuan; Founder memantau saja.';
  end if;
  raise exception 'Antrean operasional (%) diputuskan admin; Founder memantau dan menerima eskalasi, bukan memutuskan dari antrean ini.', p_kind;
end;
$$;
revoke all on function public.founder_decide(text, uuid, text, text) from public, anon;
grant execute on function public.founder_decide(text, uuid, text, text) to authenticated;

-- Founder tidak lagi mengubah status moderasi / menyembunyikan konten
-- (itu pekerjaan admin + mentor moderator SMP yang ditunjuk).
create or replace function public.guard_moderation_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if old.moderation_status is distinct from new.moderation_status then
    if not public.can_moderate_smp() then
      raise exception 'Status moderasi hanya bisa diubah admin atau mentor moderator SMP yang ditunjuk.';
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

create or replace function public.enforce_hide_permission()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target_type text;
begin
  if auth.uid() is null then
    return new;
  end if;
  if old.is_hidden is distinct from new.is_hidden then
    v_target_type := case tg_table_name
      when 'community_posts' then 'community_post'
      when 'community_post_replies' then 'community_reply'
      else null
    end;
    if not (
      public.is_admin()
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

-- Notifikasi antrean operasional: admin yang bertindak, Founder pantauan.
create or replace function public.notify_operational_queue()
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
    select p.id, 'admin_antrean',
           'Antrean admin: ' || v_label,
           'Ada ' || v_label || ' baru yang menunggu keputusan admin.',
           jsonb_build_object('queue', v_queue, 'item_id', new.id)
    from public.profiles p
    where p.role = 'admin';
    insert into public.notifications (user_id, kind, title, body, data)
    select p.id, 'founder_pantauan',
           'Pantauan Founder: ' || v_label,
           'Ada ' || v_label || ' baru; admin yang memutuskan, Founder memantau.',
           jsonb_build_object('queue', v_queue, 'item_id', new.id)
    from public.profiles p
    where p.role = 'founder';
  exception when others then
    null;
  end;
  return new;
end;
$$;
revoke all on function public.notify_operational_queue() from public, anon, authenticated;

drop trigger if exists trg_notify_founder_mentor_application on public.mentor_applications;
create trigger trg_notify_founder_mentor_application
  after insert on public.mentor_applications
  for each row when (new.status = 'pending')
  execute function public.notify_operational_queue('mentor_application', 'lamaran mentor');
drop trigger if exists trg_notify_founder_course_claim on public.course_claims;
create trigger trg_notify_founder_course_claim
  after insert on public.course_claims
  for each row when (new.status = 'pending')
  execute function public.notify_operational_queue('course_claim', 'klaim mengampu kursus');
drop trigger if exists trg_notify_founder_film on public.films;
create trigger trg_notify_founder_film
  after insert on public.films
  for each row when (coalesce(new.status, '') not in ('published', 'rejected'))
  execute function public.notify_operational_queue('film', 'karya menunggu tayang');
drop trigger if exists trg_notify_founder_community_proposal on public.community_proposals;
create trigger trg_notify_founder_community_proposal
  after insert on public.community_proposals
  for each row when (new.status = 'pending')
  execute function public.notify_operational_queue('community_proposal', 'usulan komunitas');
drop trigger if exists trg_notify_founder_moderation_report on public.moderation_reports;
create trigger trg_notify_founder_moderation_report
  after insert on public.moderation_reports
  for each row when (new.status = 'open')
  execute function public.notify_operational_queue('safety_report', 'laporan keamanan');
drop trigger if exists trg_notify_founder_parent_data_request on public.parent_data_requests;
create trigger trg_notify_founder_parent_data_request
  after insert on public.parent_data_requests
  for each row when (new.status in ('baru', 'diproses'))
  execute function public.notify_operational_queue('parent_data_request', 'permintaan data orang tua');

-- ----------------------------------------------------------------------------
-- P1.2 Pengumuman berbasis penulis. Admin boleh menurunkan (unpublish)
--      pengumuman siapa pun demi keselamatan tanpa mengubah isi, dan
--      tindakan itu tercatat di audit log.
-- ----------------------------------------------------------------------------

drop policy if exists "announcements_admin_all" on public.announcements;
drop policy if exists "announcements_select_admin" on public.announcements;
create policy "announcements_select_admin"
  on public.announcements for select to authenticated
  using (public.is_admin());
drop policy if exists "announcements_update_admin_own" on public.announcements;
create policy "announcements_update_admin_own"
  on public.announcements for update to authenticated
  using (public.is_admin() and created_by = auth.uid())
  with check (public.is_admin() and created_by = auth.uid());
drop policy if exists "announcements_delete_admin_own" on public.announcements;
create policy "announcements_delete_admin_own"
  on public.announcements for delete to authenticated
  using (public.is_admin() and created_by = auth.uid());
-- Jalur keselamatan admin: hanya menurunkan status ke draft (isi dijaga
-- trigger di bawah).
drop policy if exists "announcements_unpublish_admin" on public.announcements;
create policy "announcements_unpublish_admin"
  on public.announcements for update to authenticated
  using (public.is_admin())
  with check (public.is_admin() and status = 'draft');

drop policy if exists "announcements_update_founder" on public.announcements;
create policy "announcements_update_founder"
  on public.announcements for update to authenticated
  using (public.is_founder() and scope = 'platform' and created_by = auth.uid())
  with check (public.is_founder() and scope = 'platform' and created_by = auth.uid());
drop policy if exists "announcements_delete_founder" on public.announcements;
create policy "announcements_delete_founder"
  on public.announcements for delete to authenticated
  using (public.is_founder() and scope = 'platform' and created_by = auth.uid());

create or replace function public.guard_announcement_author()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or old.created_by = auth.uid() then
    return new;
  end if;
  -- Bukan penulis: satu-satunya perubahan yang boleh adalah admin
  -- menurunkan pengumuman (status -> draft) demi keselamatan, tanpa
  -- mengubah judul/isi/target/kursus/jadwal/lampiran/penulis.
  if public.is_admin()
     and new.status = 'draft' and old.status <> 'draft'
     and new.title is not distinct from old.title
     and new.body is not distinct from old.body
     and new.scope is not distinct from old.scope
     and new.target is not distinct from old.target
     and new.course_id is not distinct from old.course_id
     and new.publish_at is not distinct from old.publish_at
     and new.attachment_path is not distinct from old.attachment_path
     and new.attachment_name is not distinct from old.attachment_name
     and new.created_by is not distinct from old.created_by then
    insert into public.audit_log (actor_id, action, target_type, target_id, detail)
    values (auth.uid(), 'announcement.unpublished_by_admin', 'announcements', old.id,
            jsonb_build_object('title', old.title, 'dari_status', old.status));
    return new;
  end if;
  raise exception 'Pengumuman hanya dapat diubah penulisnya; admin hanya boleh menurunkannya demi keselamatan.';
end;
$$;
drop trigger if exists trg_guard_announcement_author on public.announcements;
create trigger trg_guard_announcement_author
  before update on public.announcements
  for each row execute function public.guard_announcement_author();

-- ----------------------------------------------------------------------------
-- P1.3 Cabut/reaktivasi sertifikat mengikuti penerbit: kelulusan (academy)
--      Founder final seperti mentor (127); tipe lain tetap admin/mentor.
-- ----------------------------------------------------------------------------

create or replace function public.revoke_certificate(p_cert_id uuid, p_reason text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_cert record;
begin
  if v_caller is null then
    raise exception 'harus login untuk mencabut sertifikat';
  end if;
  select c.id, c.status, c.type, c.course_id into v_cert
  from public.certificates c where c.id = p_cert_id;
  if not found then raise exception 'sertifikat tidak ditemukan'; end if;
  if v_cert.type in ('mentor', 'academy') then
    if not public.is_founder() then
      raise exception 'sertifikat % hanya dicabut Founder (admin mengajukan dengan alasan, bukan mencabut langsung)',
        case when v_cert.type = 'mentor' then 'mentor' else 'kelulusan' end;
    end if;
    if coalesce(btrim(p_reason), '') = '' then
      raise exception 'alasan pencabutan sertifikat Founder wajib diisi';
    end if;
  elsif not public.is_admin()
     and not (v_cert.type = 'course' and v_cert.course_id is not null
              and public.is_course_teacher(v_cert.course_id)) then
    raise exception 'hanya admin atau mentor pengampu kursus ini yang dapat mencabut sertifikat';
  end if;
  if v_cert.status = 'revoked' then
    raise exception 'sertifikat sudah dicabut';
  end if;
  update public.certificates
  set status = 'revoked', revoked_at = now(),
      revocation_reason = nullif(btrim(p_reason), '')
  where id = p_cert_id;
  perform log_certificate_audit(p_cert_id, 'revoke', v_cert.status, 'revoked', p_reason);
  return 'revoked';
end;
$$;
revoke all on function public.revoke_certificate(uuid, text) from public, anon;
grant execute on function public.revoke_certificate(uuid, text) to authenticated;

create or replace function public.reactivate_certificate(p_cert_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_cert record;
  v_snapshot jsonb;
begin
  if v_caller is null then
    raise exception 'harus login untuk mengaktifkan kembali sertifikat';
  end if;
  select c.id, c.status, c.type, c.user_id, c.course_id, c.exam_id,
         c.event_id, c.competition_id
  into v_cert
  from public.certificates c where c.id = p_cert_id;
  if not found then raise exception 'sertifikat tidak ditemukan'; end if;
  if v_cert.type = 'mentor' then
    raise exception 'sertifikat mentor tidak diaktifkan kembali; Founder menerbitkan ulang dari panel KPI bila KPI masih lolos';
  end if;
  if v_cert.type = 'academy' then
    if not public.is_founder() then
      raise exception 'sertifikat kelulusan hanya diaktifkan kembali oleh Founder';
    end if;
  elsif not public.is_admin() then
    raise exception 'hanya admin yang dapat mengaktifkan kembali sertifikat';
  end if;
  if v_cert.status = 'valid' then
    raise exception 'sertifikat sudah aktif';
  end if;
  if exists (
    select 1 from public.certificates c
    where c.id <> p_cert_id and c.user_id = v_cert.user_id
      and c.type = v_cert.type and c.status = 'valid'
      and case v_cert.type
            when 'course' then c.course_id is not distinct from v_cert.course_id
            when 'mentor' then c.course_id is not distinct from v_cert.course_id
            when 'exam' then c.exam_id is not distinct from v_cert.exam_id
            when 'event' then c.event_id is not distinct from v_cert.event_id
            when 'work' then c.competition_id is not distinct from v_cert.competition_id
            else true
          end
  ) then
    raise exception 'sudah ada sertifikat valid lain untuk objek yang sama; yang lama tidak dapat diaktifkan kembali';
  end if;
  if v_cert.type = 'academy' then
    v_snapshot := public.graduation_transcript_snapshot(v_cert.user_id);
    if coalesce((v_snapshot ->> 'completed')::int, 0)
       < coalesce((v_snapshot ->> 'required')::int, 0) then
      raise exception 'sertifikat kelulusan tidak dapat diaktifkan kembali sebelum seluruh sertifikat kursus valid lagi';
    end if;
  end if;
  update public.certificates
  set status = 'valid', revoked_at = null, revocation_reason = null
  where id = p_cert_id;
  perform log_certificate_audit(p_cert_id, 'reactivate', v_cert.status, 'valid',
    case when v_cert.type = 'academy'
      then 'Sertifikat kelulusan diaktifkan kembali oleh Founder.'
      else 'Sertifikat diaktifkan kembali oleh admin.' end);
  return 'valid';
end;
$$;
revoke all on function public.reactivate_certificate(uuid) from public, anon;
grant execute on function public.reactivate_certificate(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- P2.1 Kursus: mentor menyusun draf, admin menerbitkan. Kursus lama tetap
--      tayang (default true). Jenjang di luar smp/sma/smk = jalur baru,
--      hanya Founder yang menerbitkan.
-- ----------------------------------------------------------------------------

alter table public.courses
  add column if not exists is_published boolean not null default true;
grant select (is_published) on public.courses to anon, authenticated;

create or replace function public.guard_course_publish()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jenjang_baru boolean;
begin
  if auth.uid() is null then
    return new;
  end if;
  v_jenjang_baru := exists (
    select 1 from unnest(coalesce(new.jenjang, array['sma','smk']::text[])) as j
    where j not in ('smp', 'sma', 'smk')
  );
  if tg_op = 'INSERT' then
    if not public.is_admin() and not public.is_founder() then
      new.is_published := false; -- draf mentor tidak pernah langsung tayang
    elsif new.is_published and v_jenjang_baru and not public.is_founder() then
      raise exception 'Kursus jalur/jenjang baru hanya diterbitkan Founder.';
    end if;
    return new;
  end if;
  if old.is_published is distinct from new.is_published then
    if not public.is_admin() and not public.is_founder() then
      raise exception 'Menerbitkan/menurunkan kursus hanya admin (mentor menyusun draf).';
    end if;
    if new.is_published and v_jenjang_baru and not public.is_founder() then
      raise exception 'Kursus jalur/jenjang baru hanya diterbitkan Founder.';
    end if;
    insert into public.audit_log (actor_id, action, target_type, target_id, detail)
    values (auth.uid(),
            case when new.is_published then 'course.published' else 'course.unpublished' end,
            'courses', new.id, jsonb_build_object('title', new.title));
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_course_publish on public.courses;
create trigger trg_guard_course_publish
  before insert or update on public.courses
  for each row execute function public.guard_course_publish();

-- Mentor boleh membuat draf kursusnya sendiri (121 menutup insert mentor
-- sama sekali; kini dibuka khusus draf, trigger memaksa tidak tayang).
drop policy if exists courses_insert_mentor_draft on public.courses;
create policy courses_insert_mentor_draft on public.courses
  for insert to authenticated
  with check (public.is_mentor() and mentor_id = auth.uid() and is_published = false);

-- Mentor hanya menghapus drafnya yang belum tayang dan belum berpeserta.
drop policy if exists courses_delete_mentor on public.courses;
create policy courses_delete_mentor on public.courses
  for delete to authenticated
  using (
    mentor_id = auth.uid() and public.is_mentor()
    and is_published = false
    and not exists (select 1 from public.enrollments e where e.course_id = courses.id)
  );

-- Draf tidak terlihat siswa/mentor lain; pengampu, admin, Founder melihat.
drop policy if exists courses_select_authenticated on public.courses;
create policy courses_select_authenticated on public.courses
  for select to authenticated
  using (
    public.is_admin() or public.is_founder()
    or public.is_course_teacher(id)
    or mentor_id = auth.uid()
    or (
      is_published
      and (
        exists (
          select 1 from public.enrollments e
          where e.course_id = courses.id and e.user_id = auth.uid()
        )
        or (
          public.is_mentor()
          and public.mentor_jenjang_overlap(
            coalesce(jenjang, array['sma', 'smk']::text[])
          )
        )
        or (
          exists (
            select 1 from public.profiles p
            where p.id = auth.uid() and p.role = 'siswa'
          )
          and public.smp_account_active()
          and case
            when public.current_profile_jenjang() is null
              then coalesce(jenjang, array['sma', 'smk']::text[]) && array['sma', 'smk']::text[]
            else coalesce(jenjang, array['sma', 'smk']::text[]) @> array[public.current_profile_jenjang()]
          end
        )
      )
    )
  );

create or replace function public.can_read_course(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() or public.is_founder()
    or public.is_course_teacher(p_course_id)
    or exists (
      select 1 from public.courses c
      where c.id = p_course_id and c.mentor_id = auth.uid()
    )
    or exists (
      select 1 from public.enrollments e
      where e.course_id = p_course_id and e.user_id = auth.uid()
    )
    or exists (
      select 1
      from public.courses c
      join public.profiles p on p.id = auth.uid() and p.role = 'siswa'
      where c.id = p_course_id
        and c.is_published
        and public.smp_account_active()
        and case
          when p.jenjang is null
            then coalesce(c.jenjang, array['sma', 'smk']::text[]) && array['sma', 'smk']::text[]
          else coalesce(c.jenjang, array['sma', 'smk']::text[]) @> array[p.jenjang]
        end
    );
$$;

-- ----------------------------------------------------------------------------
-- P2.2 RPS global Founder final: admin mengusulkan, Founder memutuskan.
--      Update langsung rps hanya Founder (admin membaca/mengusulkan).
-- ----------------------------------------------------------------------------

create table if not exists public.rps_change_proposals (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  title text,
  description text,
  weights jsonb not null,
  passing_grade integer not null,
  note text,
  status text not null default 'menunggu'
    check (status in ('menunggu', 'disetujui', 'ditolak')),
  proposed_by uuid references public.profiles(id) on delete set null,
  decided_by uuid references public.profiles(id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.rps_change_proposals enable row level security;
drop policy if exists "rps_proposals_admin_insert" on public.rps_change_proposals;
create policy "rps_proposals_admin_insert"
  on public.rps_change_proposals for insert to authenticated
  with check (public.is_admin() and proposed_by = auth.uid() and status = 'menunggu');
drop policy if exists "rps_proposals_select_admin_founder" on public.rps_change_proposals;
create policy "rps_proposals_select_admin_founder"
  on public.rps_change_proposals for select to authenticated
  using (public.is_admin() or public.is_founder());

create or replace function public.founder_decide_rps_proposal(
  p_proposal_id uuid,
  p_action text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prop public.rps_change_proposals%rowtype;
begin
  if not public.is_founder() then
    raise exception 'Perubahan RPS global hanya diputuskan Founder.';
  end if;
  if p_action not in ('approve', 'reject') then
    raise exception 'Tindakan harus approve atau reject.';
  end if;
  select * into v_prop from public.rps_change_proposals
  where id = p_proposal_id and status = 'menunggu' for update;
  if not found then
    raise exception 'Usulan RPS tidak ditemukan atau sudah diputuskan.';
  end if;
  if p_action = 'approve' then
    update public.rps
    set title = coalesce(v_prop.title, title),
        description = v_prop.description,
        weights = v_prop.weights,
        passing_grade = v_prop.passing_grade,
        updated_by = auth.uid()
    where code = v_prop.code;
    if not found then
      raise exception 'Baris RPS % tidak ditemukan.', v_prop.code;
    end if;
  end if;
  update public.rps_change_proposals
  set status = case when p_action = 'approve' then 'disetujui' else 'ditolak' end,
      decided_by = auth.uid(), decided_at = now()
  where id = p_proposal_id;
  insert into public.audit_log (actor_id, action, target_type, target_id, detail)
  values (auth.uid(), 'rps.proposal_' || p_action || 'd', 'rps', null,
          jsonb_build_object('code', v_prop.code, 'proposal_id', p_proposal_id,
                             'weights', v_prop.weights,
                             'passing_grade', v_prop.passing_grade));
  return jsonb_build_object('ok', true, 'status',
    case when p_action = 'approve' then 'disetujui' else 'ditolak' end);
end;
$$;
revoke all on function public.founder_decide_rps_proposal(uuid, text) from public, anon;
grant execute on function public.founder_decide_rps_proposal(uuid, text) to authenticated;

-- rps: baca semua login (tetap), tulis hanya Founder.
drop policy if exists "rps_admin_all" on public.rps;
drop policy if exists "rps_founder_write" on public.rps;
create policy "rps_founder_write"
  on public.rps for all to authenticated
  using (public.is_founder()) with check (public.is_founder());

-- ----------------------------------------------------------------------------
-- P2.3 Provider/model SINEBOT Founder final: admin mengusulkan lewat
--      admin_set_setting (kunci provider menjadi usulan, bukan langsung
--      berlaku), Founder memutuskan. Parameter teknis lain tetap admin.
-- ----------------------------------------------------------------------------

create table if not exists public.sinebot_setting_proposals (
  id uuid primary key default gen_random_uuid(),
  key text not null,
  value jsonb not null,
  status text not null default 'menunggu'
    check (status in ('menunggu', 'disetujui', 'ditolak')),
  proposed_by uuid references public.profiles(id) on delete set null,
  decided_by uuid references public.profiles(id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.sinebot_setting_proposals enable row level security;
drop policy if exists "sinebot_proposals_select_admin_founder" on public.sinebot_setting_proposals;
create policy "sinebot_proposals_select_admin_founder"
  on public.sinebot_setting_proposals for select to authenticated
  using (public.is_admin() or public.is_founder());

create or replace function public.founder_decide_setting_proposal(
  p_proposal_id uuid,
  p_action text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prop public.sinebot_setting_proposals%rowtype;
begin
  if not public.is_founder() then
    raise exception 'Provider/model SINEBOT hanya diputuskan Founder.';
  end if;
  if p_action not in ('approve', 'reject') then
    raise exception 'Tindakan harus approve atau reject.';
  end if;
  select * into v_prop from public.sinebot_setting_proposals
  where id = p_proposal_id and status = 'menunggu' for update;
  if not found then
    raise exception 'Usulan pengaturan tidak ditemukan atau sudah diputuskan.';
  end if;
  if p_action = 'approve' then
    insert into public.ai_settings ("key", value, updated_at, updated_by)
    values (v_prop.key, v_prop.value, now(), auth.uid())
    on conflict ("key") do update
      set value = excluded.value, updated_at = now(), updated_by = auth.uid();
  end if;
  update public.sinebot_setting_proposals
  set status = case when p_action = 'approve' then 'disetujui' else 'ditolak' end,
      decided_by = auth.uid(), decided_at = now()
  where id = p_proposal_id;
  insert into public.audit_log (actor_id, action, target_type, target_id, detail)
  values (auth.uid(), 'sinebot_setting.proposal_' || p_action || 'd', 'ai_settings', null,
          jsonb_build_object('key', v_prop.key, 'proposal_id', p_proposal_id));
  return jsonb_build_object('ok', true, 'status',
    case when p_action = 'approve' then 'disetujui' else 'ditolak' end);
end;
$$;
revoke all on function public.founder_decide_setting_proposal(uuid, text) from public, anon;
grant execute on function public.founder_decide_setting_proposal(uuid, text) to authenticated;

-- admin_set_setting: sama seperti 054, kecuali kunci provider/model.
-- Admin -> usulan Founder; Founder -> langsung berlaku.
create or replace function public.admin_set_setting(
  p_key text,
  p_value jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_num numeric;
  v_text text;
  v_key text;
  v_value jsonb;
  v_updated_at timestamptz;
  v_updated_by uuid;
  v_proposal_id uuid;
begin
  if not public.is_admin() and not public.is_founder() then
    raise exception 'only an admin can change SINEBOT settings';
  end if;
  if p_key is null or p_key not in (
    'provider_primary', 'provider_fallbacks', 'provider_timeout_ms',
    'provider_temperature', 'provider_max_tokens', 'rate_limit_messages',
    'rate_limit_window_minutes', 'kb_result_limit', 'prompt_version',
    'quota_exhaustion', 'feature_flags'
  ) then
    raise exception 'unknown setting key: %', p_key;
  end if;
  if p_value is null then
    raise exception 'setting value must not be null';
  end if;

  if p_key = 'provider_primary' then
    if jsonb_typeof(p_value) <> 'object'
       or coalesce(btrim(p_value ->> 'provider'), '') = ''
       or coalesce(btrim(p_value ->> 'model'), '') = '' then
      raise exception 'provider_primary must be an object with non-empty provider and model strings';
    end if;
  elsif p_key = 'provider_fallbacks' then
    if jsonb_typeof(p_value) <> 'array' then
      raise exception 'provider_fallbacks must be an array of provider objects';
    end if;
    if exists (
      select 1
      from jsonb_array_elements(p_value) as e(elem)
      where jsonb_typeof(e.elem) <> 'object'
         or coalesce(btrim(e.elem ->> 'provider'), '') = ''
         or coalesce(btrim(e.elem ->> 'model'), '') = ''
    ) then
      raise exception 'each provider_fallbacks entry must be an object with non-empty provider and model strings';
    end if;
  elsif p_key = 'provider_timeout_ms' then
    if jsonb_typeof(p_value) <> 'number' then
      raise exception 'provider_timeout_ms must be a number';
    end if;
    v_num := (p_value::text)::numeric;
    if v_num <> trunc(v_num) or v_num < 5000 or v_num > 60000 then
      raise exception 'provider_timeout_ms must be an integer between 5000 and 60000';
    end if;
  elsif p_key = 'provider_temperature' then
    if jsonb_typeof(p_value) <> 'number' then
      raise exception 'provider_temperature must be a number';
    end if;
    v_num := (p_value::text)::numeric;
    if v_num < 0 or v_num > 1 then
      raise exception 'provider_temperature must be between 0 and 1';
    end if;
  elsif p_key = 'provider_max_tokens' then
    if jsonb_typeof(p_value) <> 'number' then
      raise exception 'provider_max_tokens must be a number';
    end if;
    v_num := (p_value::text)::numeric;
    if v_num <> trunc(v_num) or v_num < 50 or v_num > 4000 then
      raise exception 'provider_max_tokens must be an integer between 50 and 4000';
    end if;
  elsif p_key = 'rate_limit_messages' then
    if jsonb_typeof(p_value) <> 'number' then
      raise exception 'rate_limit_messages must be a number';
    end if;
    v_num := (p_value::text)::numeric;
    if v_num <> trunc(v_num) or v_num < 1 or v_num > 100 then
      raise exception 'rate_limit_messages must be an integer between 1 and 100';
    end if;
  elsif p_key = 'rate_limit_window_minutes' then
    if jsonb_typeof(p_value) <> 'number' then
      raise exception 'rate_limit_window_minutes must be a number';
    end if;
    v_num := (p_value::text)::numeric;
    if v_num <> trunc(v_num) or v_num < 1 or v_num > 1440 then
      raise exception 'rate_limit_window_minutes must be an integer between 1 and 1440';
    end if;
  elsif p_key = 'kb_result_limit' then
    if jsonb_typeof(p_value) <> 'number' then
      raise exception 'kb_result_limit must be a number';
    end if;
    v_num := (p_value::text)::numeric;
    if v_num <> trunc(v_num) or v_num < 1 or v_num > 10 then
      raise exception 'kb_result_limit must be an integer between 1 and 10';
    end if;
  elsif p_key = 'prompt_version' then
    if jsonb_typeof(p_value) <> 'string' then
      raise exception 'prompt_version must be a string';
    end if;
    v_text := p_value #>> '{}';
    if v_text is null or btrim(v_text) = '' or length(v_text) > 20 then
      raise exception 'prompt_version must be a non-empty string of at most 20 characters';
    end if;
  elsif p_key = 'quota_exhaustion' then
    if jsonb_typeof(p_value) <> 'object'
       or (p_value ->> 'mode') <> 'stop_and_offer_ticket' then
      raise exception 'quota_exhaustion.mode must be stop_and_offer_ticket';
    end if;
  elsif p_key = 'feature_flags' then
    if jsonb_typeof(p_value) <> 'object' then
      raise exception 'feature_flags must be an object of booleans';
    end if;
    if exists (
      select 1
      from jsonb_each(p_value) as f(k, v)
      where jsonb_typeof(f.v) <> 'boolean'
    ) then
      raise exception 'feature_flags values must be boolean';
    end if;
  end if;

  -- Provider/model utama: Founder final. Usulan admin tidak langsung
  -- berlaku; Founder menyetujui dari menu Persetujuan.
  if p_key in ('provider_primary', 'provider_fallbacks')
     and not public.is_founder() then
    insert into public.sinebot_setting_proposals (key, value, proposed_by)
    values (p_key, p_value, auth.uid())
    returning id into v_proposal_id;
    insert into public.notifications (user_id, kind, title, body, data)
    select p.id, 'founder_keputusan',
           'Usulan provider SINEBOT menunggu keputusan Founder',
           'Admin mengusulkan perubahan ' || p_key || '; belum berlaku sebelum Founder menyetujui.',
           jsonb_build_object('queue', 'sinebot_setting', 'item_id', v_proposal_id)
    from public.profiles p where p.role = 'founder';
    perform public.log_audit(
      'sinebot_setting.proposal_created', 'ai_settings', null,
      jsonb_build_object('key', p_key, 'proposal_id', v_proposal_id));
    return jsonb_build_object(
      'key', p_key, 'value', p_value,
      'proposal_id', v_proposal_id, 'status', 'menunggu_persetujuan_founder'
    );
  end if;

  insert into public.ai_settings ("key", value, updated_at, updated_by)
  values (p_key, p_value, now(), auth.uid())
  on conflict ("key") do update
    set value = excluded.value,
        updated_at = now(),
        updated_by = auth.uid()
  returning "key", value, updated_at, updated_by
    into v_key, v_value, v_updated_at, v_updated_by;

  perform public.log_audit(
    'sinebot_settings_changed',
    'ai_settings',
    null,
    jsonb_build_object('key', p_key)
  );

  return jsonb_build_object(
    'key', v_key,
    'value', v_value,
    'updated_at', v_updated_at,
    'updated_by', v_updated_by
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- P2.4 Moderator SMP hanya admin + mentor moderator yang ditunjuk admin
--      (moderation_permissions.can_moderate_smp). Mentor SMP aktif yang
--      sudah ada ditunjuk otomatis supaya antrean tidak kosong moderator.
-- ----------------------------------------------------------------------------

alter table public.moderation_permissions
  add column if not exists can_moderate_smp boolean not null default false;

insert into public.moderation_permissions (mentor_id, can_moderate_smp)
select p.id, true
from public.profiles p
where p.role = 'mentor' and p.jenjang_diampu @> array['smp']::text[]
on conflict (mentor_id) do update set can_moderate_smp = true;

create or replace function public.can_moderate_smp()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.is_admin() or exists (
    select 1
    from public.moderation_permissions mp
    join public.profiles p on p.id = mp.mentor_id
    where mp.mentor_id = auth.uid()
      and mp.can_moderate_smp
      and p.role = 'mentor'
  );
$$;
grant execute on function public.can_moderate_smp() to authenticated;

-- ----------------------------------------------------------------------------
-- P2.5 Permintaan data anak: hapus akun/data hanya "selesai" setelah
--      checklist eksekusi lengkap + persetujuan Founder/DPO. Akses/koreksi
--      tetap admin. FK dilonggarkan supaya permintaan tidak ikut terhapus
--      saat profil anak benar-benar dihapus (bukti eksekusi tetap ada).
-- ----------------------------------------------------------------------------

alter table public.parent_data_requests
  add column if not exists execution_checklist jsonb not null default '{}'::jsonb,
  add column if not exists execution_note text,
  add column if not exists founder_approved_by uuid references public.profiles(id) on delete set null,
  add column if not exists founder_approved_at timestamptz;

alter table public.parent_data_requests
  drop constraint if exists parent_data_requests_status_check;
alter table public.parent_data_requests
  add constraint parent_data_requests_status_check
  check (status in ('baru', 'diproses', 'menunggu_persetujuan_founder', 'selesai', 'ditolak'));

alter table public.parent_data_requests
  alter column student_id drop not null,
  alter column consent_id drop not null;
alter table public.parent_data_requests
  drop constraint if exists parent_data_requests_student_id_fkey;
alter table public.parent_data_requests
  add constraint parent_data_requests_student_id_fkey
  foreign key (student_id) references public.profiles(id) on delete set null;
alter table public.parent_data_requests
  drop constraint if exists parent_data_requests_consent_id_fkey;
alter table public.parent_data_requests
  add constraint parent_data_requests_consent_id_fkey
  foreign key (consent_id) references public.parent_consents(id) on delete set null;

create or replace function public.guard_parent_data_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if new.request_type = 'hapus_akun_data'
     and new.status = 'selesai' and old.status is distinct from 'selesai'
     and coalesce(current_setting('app.data_deletion_approved', true), '') <> '1' then
    raise exception 'Permintaan hapus akun/data hanya dapat ditandai selesai setelah checklist eksekusi lengkap dan disetujui Founder/DPO.';
  end if;
  if new.status = 'menunggu_persetujuan_founder'
     and old.status is distinct from 'menunggu_persetujuan_founder' then
    if new.request_type <> 'hapus_akun_data' then
      raise exception 'Persetujuan Founder hanya untuk permintaan hapus akun/data.';
    end if;
    if not (
      coalesce((new.execution_checklist ->> 'profil_dihapus')::boolean, false)
      and coalesce((new.execution_checklist ->> 'akun_auth_dihapus')::boolean, false)
      and coalesce((new.execution_checklist ->> 'storage_dibersihkan')::boolean, false)
      and coalesce((new.execution_checklist ->> 'sertifikat_ditangani')::boolean, false)
    ) then
      raise exception 'Checklist eksekusi belum lengkap (profil, akun Auth, storage, sertifikat).';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_parent_data_request on public.parent_data_requests;
create trigger trg_guard_parent_data_request
  before update on public.parent_data_requests
  for each row execute function public.guard_parent_data_request();

-- Founder/DPO: daftar hapus data menunggu persetujuan (tanpa nama anak).
create or replace function public.founder_list_data_deletion_requests()
returns table (
  id uuid,
  request_type text,
  status text,
  execution_checklist jsonb,
  execution_note text,
  profil_masih_ada boolean,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select r.id, r.request_type, r.status, r.execution_checklist,
         r.execution_note,
         (r.student_id is not null and exists (
           select 1 from public.profiles p where p.id = r.student_id)),
         r.created_at
  from public.parent_data_requests r
  where public.is_founder()
    and r.request_type = 'hapus_akun_data'
    and r.status = 'menunggu_persetujuan_founder'
  order by r.created_at;
$$;
revoke all on function public.founder_list_data_deletion_requests() from public, anon;
grant execute on function public.founder_list_data_deletion_requests() to authenticated;

create or replace function public.founder_decide_data_deletion(
  p_request_id uuid,
  p_action text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.parent_data_requests%rowtype;
begin
  if not public.is_founder() then
    raise exception 'Penghapusan akun/data anak hanya diputuskan Founder/DPO.';
  end if;
  if p_action not in ('approve', 'reject') then
    raise exception 'Tindakan harus approve atau reject.';
  end if;
  select * into v_req from public.parent_data_requests
  where id = p_request_id
    and request_type = 'hapus_akun_data'
    and status = 'menunggu_persetujuan_founder'
  for update;
  if not found then
    raise exception 'Permintaan tidak ditemukan atau belum diajukan admin dengan checklist lengkap.';
  end if;
  if p_action = 'approve' then
    if not (
      coalesce((v_req.execution_checklist ->> 'profil_dihapus')::boolean, false)
      and coalesce((v_req.execution_checklist ->> 'akun_auth_dihapus')::boolean, false)
      and coalesce((v_req.execution_checklist ->> 'storage_dibersihkan')::boolean, false)
      and coalesce((v_req.execution_checklist ->> 'sertifikat_ditangani')::boolean, false)
    ) then
      raise exception 'Checklist eksekusi belum lengkap.';
    end if;
    if v_req.student_id is not null and exists (
      select 1 from public.profiles p where p.id = v_req.student_id
    ) then
      raise exception 'Profil anak masih ada; eksekusi penghapusan belum terbukti.';
    end if;
    perform set_config('app.data_deletion_approved', '1', true);
    update public.parent_data_requests
    set status = 'selesai',
        founder_approved_by = auth.uid(),
        founder_approved_at = now(),
        handled_at = now()
    where id = p_request_id;
    perform set_config('app.data_deletion_approved', '', true);
  else
    update public.parent_data_requests
    set status = 'diproses', handled_at = now()
    where id = p_request_id;
  end if;
  insert into public.audit_log (actor_id, action, target_type, target_id, detail)
  values (auth.uid(), 'parent_data_request.deletion_' || p_action || 'd',
          'parent_data_requests', p_request_id,
          jsonb_build_object('checklist', v_req.execution_checklist));
  return jsonb_build_object('ok', true, 'status',
    case when p_action = 'approve' then 'selesai' else 'diproses' end);
end;
$$;
revoke all on function public.founder_decide_data_deletion(uuid, text) from public, anon;
grant execute on function public.founder_decide_data_deletion(uuid, text) to authenticated;

-- ----------------------------------------------------------------------------
-- P3.1 founder_records: strategis (Founder memutuskan, admin membaca untuk
--      eksekusi) vs operasional (admin menginput, Founder membaca).
-- ----------------------------------------------------------------------------

drop policy if exists "founder_records_founder_all" on public.founder_records;
drop policy if exists "founder_records_strategis_founder" on public.founder_records;
create policy "founder_records_strategis_founder"
  on public.founder_records for all to authenticated
  using (
    public.is_founder()
    and category in ('target', 'roadmap', 'keputusan', 'kemitraan')
  )
  with check (
    public.is_founder()
    and category in ('target', 'roadmap', 'keputusan', 'kemitraan')
  );
drop policy if exists "founder_records_strategis_admin_read" on public.founder_records;
create policy "founder_records_strategis_admin_read"
  on public.founder_records for select to authenticated
  using (
    public.is_admin()
    and category in ('target', 'roadmap', 'keputusan', 'kemitraan')
  );
drop policy if exists "founder_records_operasional" on public.founder_records;
create policy "founder_records_operasional"
  on public.founder_records for all to authenticated
  using (
    (public.is_admin() or public.is_founder())
    and category in (
      'feedback', 'survei', 'nps', 'testimoni', 'alumni',
      'permintaan_kelas', 'usulan_fitur', 'sumber_trafik',
      'mentor_rating', 'sistem', 'akun_flag'
    )
  )
  with check (
    (public.is_admin() or public.is_founder())
    and category in (
      'feedback', 'survei', 'nps', 'testimoni', 'alumni',
      'permintaan_kelas', 'usulan_fitur', 'sumber_trafik',
      'mentor_rating', 'sistem', 'akun_flag'
    )
  );

-- ----------------------------------------------------------------------------
-- P3.2 Jalur terbit dokumen legal Founder + identitas DPO.
--      Draf (syarat_ketentuan/kebijakan_privasi/hak_cipta) tetap privat;
--      versi terbit (*_terbit) + dpo dibaca publik. Tulis hanya Founder
--      (policy 115/120 yang sudah ada).
-- ----------------------------------------------------------------------------

drop policy if exists "founder_content_select_public" on public.founder_content;
create policy "founder_content_select_public"
  on public.founder_content for select to anon, authenticated
  using (
    key in ('daily_quote', 'syarat_terbit', 'privasi_terbit', 'hak_cipta_terbit', 'dpo')
    or public.is_founder()
  );

-- ----------------------------------------------------------------------------
-- P3.3 Status pilot kemitraan sekolah Founder final.
--      Admin menghubungi/mencatat; transisi ke pilot hanya Founder
--      (atau sudah ada catatan kemitraan Founder). Founder membaca arsip.
-- ----------------------------------------------------------------------------

drop policy if exists "school_partner_interests_select_founder" on public.school_partner_interests;
create policy "school_partner_interests_select_founder"
  on public.school_partner_interests for select to authenticated
  using (public.is_founder());
drop policy if exists "school_partner_interests_update_founder" on public.school_partner_interests;
create policy "school_partner_interests_update_founder"
  on public.school_partner_interests for update to authenticated
  using (public.is_founder()) with check (public.is_founder());

create or replace function public.guard_school_interest_pilot()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if new.status = 'pilot' and old.status is distinct from 'pilot'
     and not public.is_founder() then
    raise exception 'Status pilot kemitraan sekolah hanya dipasang Founder; admin menghubungi dan mencatat tindak lanjut.';
  end if;
  if old.status = 'pilot' and new.status is distinct from 'pilot'
     and not public.is_founder() then
    raise exception 'Status pilot kemitraan sekolah hanya diubah Founder.';
  end if;
  if new.status = 'pilot' and old.status is distinct from 'pilot' then
    insert into public.audit_log (actor_id, action, target_type, target_id, detail)
    values (auth.uid(), 'school_interest.pilot_approved', 'school_partner_interests',
            new.id, jsonb_build_object('school_name', new.school_name));
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_school_interest_pilot on public.school_partner_interests;
create trigger trg_guard_school_interest_pilot
  before update on public.school_partner_interests
  for each row execute function public.guard_school_interest_pilot();

-- ----------------------------------------------------------------------------
-- P3.4 Penetapan pemenang kompetisi tercatat audit (UI admin dari skor).
-- ----------------------------------------------------------------------------

create or replace function public.log_competition_winner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.audit_log (actor_id, action, target_type, target_id, detail)
  values (
    auth.uid(),
    case when tg_op = 'INSERT' then 'competition.winner_set' else 'competition.winner_removed' end,
    'competition_winners',
    coalesce(new.id, old.id),
    jsonb_build_object(
      'competition_id', coalesce(new.competition_id, old.competition_id),
      'submission_id', coalesce(new.submission_id, old.submission_id),
      'rank', coalesce(new.rank, old.rank),
      'category', coalesce(new.category, old.category)
    )
  );
  return coalesce(new, old);
end;
$$;
drop trigger if exists trg_log_competition_winner on public.competition_winners;
create trigger trg_log_competition_winner
  after insert or delete on public.competition_winners
  for each row execute function public.log_competition_winner();

-- ----------------------------------------------------------------------------
-- P3.5 Integritas audit log: log_audit hanya aksi yang dikenal aplikasi.
-- ----------------------------------------------------------------------------

create or replace function public.log_audit(
  p_action text,
  p_target_type text default null,
  p_target_id uuid default null,
  p_detail jsonb default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;
  if p_action is null or p_action not in (
    -- klien (src/)
    'announcement.created', 'announcement.published', 'announcement.updated',
    'announcement.deleted', 'announcement.unpublished_by_admin',
    'certificate.issued',
    'community.avatar_updated', 'community.deleted', 'community.joined',
    'community.left', 'community.mentor_joined', 'community.seeking_mentor',
    'community_proposal.approved',
    'course.mentor_assigned', 'course.published', 'course.unpublished',
    'course.created_draft',
    'course_claim.created', 'course_claim.approved', 'course_claim.rejected',
    'film.approved', 'film.rejected', 'film.resubmitted',
    'final_project.created', 'final_project.deleted',
    'final_project.published', 'final_project.status',
    'project.deleted', 'project.left', 'project.updated',
    'rps.updated', 'rps.proposal_created', 'rps.proposal_approved',
    'rps.proposal_rejected',
    'school.verified', 'school.unverified',
    'school_submission.approved', 'school_submission.rejected',
    'school_interest.pilot_approved',
    'mentor_application.approved', 'mentor_application.rejected',
    'mentor_application.revision_required',
    'user.deleted', 'user.jenjang_changed', 'user.jenjang_diampu_changed',
    'user.role_changed',
    'competition.winner_set', 'competition.winner_removed',
    'competition.winners_set',
    'parent_data_request.deletion_approved', 'parent_data_request.deletion_rejected',
    'sinebot_setting.proposal_created', 'sinebot_setting.proposal_approved',
    'sinebot_setting.proposal_rejected',
    -- server (RPC/trigger lama)
    'content_blocked',
    'sinebot_settings_changed', 'sinebot_kb_status_changed',
    'sinebot_ticket_assigned', 'sinebot_ticket_priority_changed',
    'sinebot_ticket_status_changed', 'sinebot_ticket_viewed',
    'sinebot_conversation_viewed', 'admin_view_private_room'
  ) and p_action not like 'discussion_report.%'
    and p_action not like 'moderation_report.%' then
    raise exception 'aksi audit tidak dikenal: %', p_action;
  end if;
  insert into public.audit_log (actor_id, action, target_type, target_id, detail)
  values (auth.uid(), p_action, p_target_type, p_target_id, p_detail)
  returning id into v_id;
  return v_id;
end;
$$;

-- ----------------------------------------------------------------------------
-- P3.6 Admin menyembunyikan/menghapus film Founder's Pick: kemampuan
--      keselamatan dipertahankan, Founder diberi tahu.
-- ----------------------------------------------------------------------------

create or replace function public.notify_founder_pick_hidden()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  begin
    if exists (select 1 from public.founder_picks fp where fp.film_id = old.id) then
      insert into public.notifications (user_id, kind, title, body, data)
      select p.id, 'founder_pantauan',
             'Film Founder''s Pick ' ||
               case when tg_op = 'DELETE' then 'dihapus' else 'disembunyikan' end,
             'Admin ' || case when tg_op = 'DELETE' then 'menghapus' else 'menyembunyikan' end
               || ' film "' || coalesce(old.title, 'tanpa judul')
               || '" yang sedang menjadi Founder''s Pick (tindakan keselamatan).',
             jsonb_build_object('queue', 'founder_pick', 'item_id', old.id)
      from public.profiles p where p.role = 'founder';
    end if;
  exception when others then
    null;
  end;
  return coalesce(new, old);
end;
$$;
drop trigger if exists trg_notify_founder_pick_hidden on public.films;
create trigger trg_notify_founder_pick_hidden
  after update of is_hidden on public.films
  for each row
  when (new.is_hidden is true and old.is_hidden is not true)
  execute function public.notify_founder_pick_hidden();
drop trigger if exists trg_notify_founder_pick_deleted on public.films;
create trigger trg_notify_founder_pick_deleted
  after delete on public.films
  for each row
  execute function public.notify_founder_pick_hidden();
