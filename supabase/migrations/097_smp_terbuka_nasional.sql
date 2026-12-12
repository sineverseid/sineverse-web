-- 097: Jalur SMP menjadi ruang belajar film online NASIONAL terbuka
-- (keputusan Founder 12 Des 2026, opsi 1 dengan tiga penjagaan).
--
-- Perubahan model: dari komunitas tertutup per sekolah + guru
-- pendamping wajib menjadi SATU komunitas nasional pelajar SMP
-- Indonesia, daftar langsung, proyek/pencari kru lintas sekolah.
-- Tiga penjagaan TETAP: (1) persetujuan orang tua wajib sebelum akun
-- SMP aktif (smp_account_active tidak diubah), (2) tanpa DM 1-1
-- (platform tidak punya DM; chat proyek adalah diskusi kelompok dan
-- kini pra-moderasi untuk SMP), (3) pra-moderasi komunitas/diskusi/
-- chat proyek SMP oleh admin/mentor moderator + izin tampil karya
-- orang tua per karya (tidak diubah).
--
-- Komunitas sekolah lama diarsipkan: hanya admin yang bisa mengakses,
-- anggota siswa SMP dipindahkan ke komunitas nasional.

-- ---------------------------------------------------------------------------
-- 1. Komunitas nasional SMP
-- ---------------------------------------------------------------------------

alter table public.communities
  add column if not exists is_smp_national_community boolean not null default false;

create unique index if not exists communities_one_smp_national
  on public.communities (is_smp_national_community)
  where is_smp_national_community;

insert into public.communities (
  name, description, created_by, is_approved,
  school_id, jenjang, is_smp_school_community, is_smp_national_community
)
select
  'Ruang Pelajar SMP Indonesia',
  'Ruang belajar dan berkenalan pelajar SMP dari seluruh Indonesia: berbagi proses, bertanya, dan mencari teman proyek lintas daerah. Diawasi admin dan mentor moderator.',
  null, true, null, 'smp', false, true
where not exists (
  select 1 from public.communities where is_smp_national_community
);

-- ---------------------------------------------------------------------------
-- 2. Moderator SMP = admin / mentor (guru pendamping bukan lagi syarat)
-- ---------------------------------------------------------------------------

create or replace function public.can_moderate_smp()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.is_admin() or public.is_mentor();
$$;

grant execute on function public.can_moderate_smp() to authenticated;

/** Kompatibilitas: pemanggil lama berbasis sekolah kini berarti
 *  moderator SMP nasional (admin/mentor). */
create or replace function public.can_moderate_smp_school(p_school_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.can_moderate_smp();
$$;

/** Akses komunitas:
 *  - Nasional SMP: admin, mentor moderator, siswa SMP yang
 *    persetujuan orang tuanya disetujui.
 *  - Sekolah SMP lama: arsip, admin saja.
 *  - Lainnya: perilaku lama untuk non-SMP; siswa SMP tidak masuk
 *    ruang SMA/SMK, siswa SMA/SMK tidak masuk ruang SMP. */
create or replace function public.can_access_community(p_community_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.communities c
    where c.id = p_community_id
      and (
        public.is_admin()
        or (
          c.is_smp_national_community
          and (
            public.is_mentor()
            or (
              public.is_smp_student()
              and public.has_parent_consent(auth.uid(), 'akun')
            )
          )
        )
        or (
          not c.is_smp_national_community
          and not c.is_smp_school_community
          and not public.is_smp_student()
          and (
            c.is_approved
            or c.created_by = auth.uid()
            or public.is_community_member(c.id)
          )
        )
      )
  );
$$;

-- ---------------------------------------------------------------------------
-- 3. Keanggotaan otomatis: SMP -> komunitas nasional;
--    SMA/SMK/mentor/admin -> ruang resmi siswa (mentor/admin juga
--    anggota komunitas nasional sebagai moderator).
-- ---------------------------------------------------------------------------

create or replace function public.sync_student_community_membership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' or old.role is distinct from new.role
     or old.jenjang is distinct from new.jenjang then
    if new.role = 'siswa' and new.jenjang = 'smp' then
      insert into public.community_members (community_id, user_id)
      select id, new.id from public.communities
      where is_smp_national_community
      on conflict (community_id, user_id) do nothing;
      delete from public.community_members
      where user_id = new.id
        and community_id in (
          select id from public.communities
          where is_student_community or is_smp_school_community
        );
    elsif new.role in ('siswa', 'mentor', 'admin') then
      insert into public.community_members (community_id, user_id)
      select id, new.id from public.communities
      where is_student_community
      on conflict (community_id, user_id) do nothing;
      if new.role in ('mentor', 'admin') then
        insert into public.community_members (community_id, user_id, role)
        select id, new.id, 'mentor' from public.communities
        where is_smp_national_community
        on conflict (community_id, user_id) do nothing;
      else
        delete from public.community_members
        where user_id = new.id
          and community_id in (
            select id from public.communities where is_smp_national_community
          );
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_student_community_membership on public.profiles;
create trigger trg_sync_student_community_membership
  after insert or update of role, jenjang on public.profiles
  for each row execute function public.sync_student_community_membership();

-- Backfill anggota komunitas nasional + bersihkan keanggotaan lama SMP.
insert into public.community_members (community_id, user_id, role)
select c.id, p.id, case when p.role in ('mentor', 'admin') then 'mentor' else 'member' end
from public.communities c
cross join public.profiles p
where c.is_smp_national_community
  and (
    p.role in ('mentor', 'admin')
    or (p.role = 'siswa' and p.jenjang = 'smp'
        and public.has_parent_consent(p.id, 'akun'))
  )
on conflict (community_id, user_id) do nothing;

delete from public.community_members cm
using public.profiles p, public.communities c
where cm.user_id = p.id
  and cm.community_id = c.id
  and p.role = 'siswa' and p.jenjang = 'smp'
  and not c.is_smp_national_community;

delete from public.community_members cm
using public.profiles p, public.communities c
where cm.user_id = p.id
  and cm.community_id = c.id
  and p.role = 'siswa' and coalesce(p.jenjang, '') <> 'smp'
  and (c.is_smp_national_community or c.is_smp_school_community);

-- ---------------------------------------------------------------------------
-- 4. RLS komunitas: moderator = admin/mentor; SMP hanya nasional
-- ---------------------------------------------------------------------------

drop policy if exists "communities_insert_own" on public.communities;
create policy "communities_insert_own"
  on public.communities for insert to authenticated
  with check (
    created_by = auth.uid()
    and not public.is_smp_student()
    and not is_smp_school_community
    and not is_smp_national_community
  );

drop policy if exists "communities_update_creator" on public.communities;
create policy "communities_update_creator"
  on public.communities for update to authenticated
  using (
    created_by = auth.uid()
    and not is_smp_school_community
    and not is_smp_national_community
    and not public.is_smp_student()
  )
  with check (
    created_by = auth.uid()
    and not is_smp_school_community
    and not is_smp_national_community
  );

drop policy if exists "community_members_select_member" on public.community_members;
create policy "community_members_select_member"
  on public.community_members for select to authenticated
  using (
    public.can_access_community(community_id)
    and (
      public.is_community_member(community_id)
      or public.can_moderate_smp()
    )
  );

drop policy if exists "community_members_insert_own" on public.community_members;
create policy "community_members_insert_own"
  on public.community_members for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.can_access_community(community_id)
    and (
      not public.is_smp_student()
      or exists (
        select 1 from public.communities c
        where c.id = community_id and c.is_smp_national_community
      )
    )
  );

drop policy if exists "community_posts_select_member" on public.community_posts;
create policy "community_posts_select_member"
  on public.community_posts for select to authenticated
  using (
    public.can_access_community(community_id)
    and (
      public.can_moderate_smp()
      or user_id = auth.uid()
      or (
        public.is_community_member(community_id)
        and is_hidden is not true
        and moderation_status = 'disetujui'
        and not public.is_user_blocked(user_id)
      )
    )
  );

drop policy if exists "community_posts_insert_member" on public.community_posts;
create policy "community_posts_insert_member"
  on public.community_posts for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.can_access_community(community_id)
    and (
      public.is_community_member(community_id)
      or public.can_moderate_smp()
    )
    and (is_pinned = false or public.is_admin()
      or exists (
        select 1 from public.communities c
        where c.id = community_id and c.created_by = auth.uid()
      ))
    and not public.is_user_blocked(auth.uid())
    and public.smp_account_active()
  );

drop policy if exists "community_post_replies_select_member" on public.community_post_replies;
create policy "community_post_replies_select_member"
  on public.community_post_replies for select to authenticated
  using (
    exists (
      select 1 from public.community_posts p
      where p.id = post_id
        and public.can_access_community(p.community_id)
        and (
          public.can_moderate_smp()
          or community_post_replies.user_id = auth.uid()
          or (
            public.is_community_member(p.community_id)
            and p.is_hidden is not true
            and p.moderation_status = 'disetujui'
            and community_post_replies.is_hidden is not true
            and community_post_replies.moderation_status = 'disetujui'
            and not public.is_user_blocked(community_post_replies.user_id)
          )
        )
    )
  );

drop policy if exists "community_post_replies_insert_member" on public.community_post_replies;
create policy "community_post_replies_insert_member"
  on public.community_post_replies for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.smp_account_active()
    and not public.is_user_blocked(auth.uid())
    and exists (
      select 1 from public.community_posts p
      where p.id = post_id
        and public.can_access_community(p.community_id)
        and (
          p.moderation_status = 'disetujui'
          or p.user_id = auth.uid()
          or public.can_moderate_smp()
        )
        and (
          public.is_community_member(p.community_id)
          or public.can_moderate_smp()
        )
    )
  );

-- Diskusi pelajaran: pra-moderasi SMP tetap; moderator admin/mentor.
drop policy if exists "discussions_select_authenticated" on public.discussions;
create policy "discussions_select_authenticated"
  on public.discussions for select to authenticated
  using (
    moderation_status = 'disetujui'
    or user_id = auth.uid()
    or public.can_moderate_smp()
  );

-- Karya SMP: moderator bisa melihat untuk kurasi/moderasi.
drop policy if exists "films_select_visible" on public.films;
create policy "films_select_visible"
  on public.films for select to authenticated
  using (
    owner_id = auth.uid()
    or public.can_moderate_smp()
    or (
      visibility = 'public' and status = 'published'
      and public.film_public_allowed(id)
    )
  );

-- ---------------------------------------------------------------------------
-- 5. Moderasi: admin/mentor moderator (bukan guru sekolah terkait)
-- ---------------------------------------------------------------------------

create or replace function public.moderate_smp_content(
  p_target_type text,
  p_target_id uuid,
  p_action text,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rows int := 0;
  v_action text;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;
  if p_action not in ('setujui', 'tolak', 'sembunyikan', 'tampilkan', 'hapus') then
    raise exception 'Tindakan moderasi tidak dikenal.';
  end if;
  if not public.can_moderate_smp() then
    raise exception 'Hanya admin atau mentor moderator yang bisa memoderasi konten SMP.';
  end if;

  if p_target_type = 'community_post' then
    if p_action = 'hapus' then
      delete from public.community_posts where id = p_target_id;
    elsif p_action in ('setujui', 'tolak') then
      update public.community_posts
      set moderation_status = case when p_action = 'setujui' then 'disetujui' else 'ditolak' end,
          moderated_by = auth.uid(), moderated_at = now(),
          moderation_note = p_reason,
          is_hidden = case when p_action = 'tolak' then true else is_hidden end
      where id = p_target_id;
    else
      update public.community_posts
      set is_hidden = (p_action = 'sembunyikan')
      where id = p_target_id;
    end if;
  elsif p_target_type = 'community_reply' then
    if p_action = 'hapus' then
      delete from public.community_post_replies where id = p_target_id;
    elsif p_action in ('setujui', 'tolak') then
      update public.community_post_replies
      set moderation_status = case when p_action = 'setujui' then 'disetujui' else 'ditolak' end,
          moderated_by = auth.uid(), moderated_at = now(),
          moderation_note = p_reason,
          is_hidden = case when p_action = 'tolak' then true else is_hidden end
      where id = p_target_id;
    else
      update public.community_post_replies
      set is_hidden = (p_action = 'sembunyikan')
      where id = p_target_id;
    end if;
  elsif p_target_type = 'discussion' then
    if p_action = 'hapus' then
      delete from public.discussions where id = p_target_id;
    elsif p_action in ('setujui', 'tolak') then
      update public.discussions
      set moderation_status = case when p_action = 'setujui' then 'disetujui' else 'ditolak' end,
          moderated_by = auth.uid(), moderated_at = now(),
          moderation_note = p_reason
      where id = p_target_id;
    else
      raise exception 'Diskusi pelajaran hanya bisa disetujui, ditolak, atau dihapus.';
    end if;
  elsif p_target_type = 'project_chat' then
    if p_action = 'hapus' then
      delete from public.project_chat_messages where id = p_target_id;
    elsif p_action in ('setujui', 'tolak') then
      update public.project_chat_messages
      set moderation_status = case when p_action = 'setujui' then 'disetujui' else 'ditolak' end,
          moderated_by = auth.uid(), moderated_at = now(),
          moderation_note = p_reason,
          is_hidden = case when p_action = 'tolak' then true else is_hidden end
      where id = p_target_id;
    else
      update public.project_chat_messages
      set is_hidden = (p_action = 'sembunyikan')
      where id = p_target_id;
    end if;
  elsif p_target_type = 'film' then
    if p_action = 'hapus' then
      delete from public.films where id = p_target_id;
    elsif p_action in ('sembunyikan', 'tampilkan') then
      update public.films
      set is_hidden = (p_action = 'sembunyikan'),
          hidden_by = case when p_action = 'sembunyikan' then auth.uid() else null end,
          hidden_at = case when p_action = 'sembunyikan' then now() else null end
      where id = p_target_id;
    else
      raise exception 'Karya hanya bisa disembunyikan, ditampilkan kembali, atau dihapus.';
    end if;
  else
    raise exception 'Jenis konten tidak dikenal.';
  end if;

  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    raise exception 'Konten tidak ditemukan.';
  end if;

  v_action := case p_action
    when 'setujui' then 'setujui_komentar'
    when 'tolak' then 'tolak_komentar'
    when 'sembunyikan' then 'sembunyikan'
    when 'tampilkan' then 'tampilkan_kembali'
    else 'hapus_konten'
  end;
  insert into public.moderation_actions (actor_id, action, target_type, target_id, reason)
  values (auth.uid(), v_action, p_target_type, p_target_id, p_reason);
end;
$$;

create or replace function public.guard_moderation_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.moderation_status is distinct from new.moderation_status then
    if not public.can_moderate_smp() then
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

-- Laporan SMP: moderator admin/mentor.
drop policy if exists "moderation_reports_guardian_select" on public.moderation_reports;
create policy "moderation_reports_guardian_select"
  on public.moderation_reports for select to authenticated
  using (public.can_moderate_smp());

drop policy if exists "moderation_reports_guardian_update" on public.moderation_reports;
create policy "moderation_reports_guardian_update"
  on public.moderation_reports for update to authenticated
  using (public.can_moderate_smp())
  with check (public.can_moderate_smp());

-- ---------------------------------------------------------------------------
-- 6. Chat proyek kelompok SMP dibuka dengan pra-moderasi.
--    DM 1-1 tidak ada di platform dan tetap tidak dibuat.
-- ---------------------------------------------------------------------------

alter table public.project_chat_messages
  add column if not exists moderation_status text not null default 'disetujui',
  add column if not exists moderated_by uuid,
  add column if not exists moderated_at timestamptz,
  add column if not exists moderation_note text;

create or replace function public.set_smp_project_chat_pending()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_smp_student(new.sender_id) then
    new.moderation_status := 'menunggu';
    new.moderated_by := null;
    new.moderated_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists smp_project_chat_pending_insert on public.project_chat_messages;
create trigger smp_project_chat_pending_insert
  before insert on public.project_chat_messages
  for each row execute function public.set_smp_project_chat_pending();

drop trigger if exists guard_moderation_status_update on public.project_chat_messages;
create trigger guard_moderation_status_update
  before update on public.project_chat_messages
  for each row execute function public.guard_moderation_status();

drop policy if exists "project_chat_messages_select_member" on public.project_chat_messages;
create policy "project_chat_messages_select_member"
  on public.project_chat_messages for select to authenticated
  using (
    public.can_moderate_smp()
    or (
      public.is_project_member(project_id)
      and deleted_at is null
      and is_hidden is not true
      and not public.is_user_blocked(sender_id)
      and (
        moderation_status = 'disetujui'
        or sender_id = auth.uid()
      )
      and public.smp_account_active()
    )
  );

drop policy if exists "project_chat_messages_insert_member" on public.project_chat_messages;
create policy "project_chat_messages_insert_member"
  on public.project_chat_messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and public.is_project_member(project_id)
    and is_pinned = false
    and not public.is_user_blocked(auth.uid())
    and public.smp_account_active()
  );

-- ---------------------------------------------------------------------------
-- 7. Pencari kru + undangan proyek: pisah jenjang siswa.
--    Siswa SMP hanya mengundang/berproyek dengan siswa SMP;
--    siswa SMA/SMK tidak mengundang siswa SMP. Mentor/admin bebas.
-- ---------------------------------------------------------------------------

create or replace view public.public_profiles
with (security_invoker = false) as
select
  id, name, role, photo_url, city, province, regency, school,
  school_id, bio, skills, interests, availability, is_open_to_crew,
  kelas, username, created_at, jenjang
from public.profiles;

revoke all on public.public_profiles from public;
grant select on public.public_profiles to authenticated;
grant select on public.public_profiles to service_role;

create or replace function public.same_student_jenjang_group(
  p_a uuid, p_b uuid
)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select case
    when public.is_smp_student(p_a) or public.is_smp_student(p_b)
      then public.is_smp_student(p_a) and public.is_smp_student(p_b)
    else true
  end;
$$;

grant execute on function public.same_student_jenjang_group(uuid, uuid) to authenticated;

drop policy if exists "project_invites_insert_owner" on public.project_invites;
create policy "project_invites_insert_owner"
  on public.project_invites for insert to authenticated
  with check (
    inviter_id = auth.uid()
    and is_project_owner(project_id)
    and public.smp_account_active()
    and (
      public.can_moderate_smp()
      or public.same_student_jenjang_group(auth.uid(), invitee_id)
    )
  );

-- Proyek terbuka: siswa SMP hanya bergabung proyek milik siswa SMP
-- (dan sebaliknya); undangan yang sah tetap jalan.
drop policy if exists "project_members_insert_owner_or_open" on public.project_members;
create policy "project_members_insert_owner_or_open"
  on public.project_members for insert to authenticated
  with check (
    is_project_owner(project_id)
    or (
      user_id = auth.uid()
      and public.smp_account_active()
      and exists (
        select 1 from public.projects pr
        where pr.id = project_members.project_id
          and pr.access_mode = 'open'
          and (
            public.can_moderate_smp()
            or public.same_student_jenjang_group(auth.uid(), pr.owner_id)
          )
      )
    )
    or (
      user_id = auth.uid()
      and public.smp_account_active()
      and exists (
        select 1 from public.project_invites i
        where i.project_id = project_members.project_id
          and i.invitee_id = auth.uid()
          and i.status = 'pending'
      )
    )
  );

-- ---------------------------------------------------------------------------
-- Verifikasi setelah Run:
--   select id, name, jenjang from communities where is_smp_national_community;
--   select count(*) from community_members cm
--   join communities c on c.id = cm.community_id
--   where c.is_smp_national_community;
--   select policyname, cmd from pg_policies
--   where tablename in ('communities','community_posts',
--     'project_chat_messages','project_invites') order by 1,2;
-- ---------------------------------------------------------------------------
