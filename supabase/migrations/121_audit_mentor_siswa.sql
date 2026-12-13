-- 121: Audit mentor + siswa 13 Des 2026 (malam).
-- Moderator SMP hanya admin + mentor pengampu kursus SMP; materi,
-- profil, diskusi, dan komunitas dibatasi per jenjang; nilai tidak
-- bisa diisi sendiri; pindah masuk SMP hanya admin; catatan badge
-- hanya setelah badge diraih. Pembagian kursus Mentor Uji (8-2)
-- TIDAK diputuskan di sini — itu keputusan pemilik.

-- ---------------------------------------------------------------------
-- Helper jenjang / moderator
-- ---------------------------------------------------------------------

create or replace function public.is_smp_course_teacher(
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = p_user_id and p.role = 'mentor'
  ) and exists (
    select 1
    from public.courses c
    where c.jenjang @> array['smp']::text[]
      and (
        c.mentor_id = p_user_id
        or exists (
          select 1 from public.course_teachers ct
          where ct.course_id = c.id and ct.user_id = p_user_id
        )
      )
  );
$$;

create or replace function public.can_moderate_smp()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() or public.is_smp_course_teacher(auth.uid());
$$;

create or replace function public.mentor_jenjang_overlap(p_jenjang text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role = 'mentor'
      and coalesce(p.jenjang_diampu, array[]::text[]) && p_jenjang
  );
$$;

create or replace function public.mentor_teaches_jenjang(p_jenjang text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.courses c
    where coalesce(c.jenjang, array['sma', 'smk']::text[]) && p_jenjang
      and (
        c.mentor_id = auth.uid()
        or exists (
          select 1 from public.course_teachers ct
          where ct.course_id = c.id and ct.user_id = auth.uid()
        )
      )
  );
$$;

create or replace function public.is_sma_smk_mentor()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_mentor() and (
    public.mentor_jenjang_overlap(array['sma', 'smk']::text[])
    or public.mentor_teaches_jenjang(array['sma', 'smk']::text[])
  );
$$;

create or replace function public.lesson_is_smp(p_lesson_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.lessons l
    join public.modules m on m.id = l.module_id
    join public.courses c on c.id = m.course_id
    where l.id = p_lesson_id and c.jenjang @> array['smp']::text[]
  );
$$;

create or replace function public.community_is_smp(p_community_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.communities c
    where c.id = p_community_id
      and (c.is_smp_national_community or c.is_smp_school_community or c.jenjang = 'smp')
  );
$$;

create or replace function public.project_is_smp(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.projects pr
    where pr.id = p_project_id and public.is_smp_student(pr.owner_id)
  );
$$;

create or replace function public.mentor_can_see_student(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_mentor() and exists (
    select 1 from public.profiles t
    where t.id = p_student_id
      and t.role = 'siswa'
      and (
        (t.jenjang = 'smp' and public.can_moderate_smp())
        or (
          coalesce(t.jenjang, 'sma') in ('sma', 'smk')
          and public.is_sma_smk_mentor()
        )
      )
  );
$$;

grant execute on function public.is_smp_course_teacher(uuid) to authenticated;
grant execute on function public.can_moderate_smp() to authenticated;
grant execute on function public.mentor_can_see_student(uuid) to authenticated;

-- Akses isi kursus: admin/founder memantau, mentor hanya kursus yang
-- diampu, siswa kursus jenjangnya / yang sudah diambil. Katalog dasar
-- mentor diatur terpisah di policy courses (tanpa isi pelajaran).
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
      select 1 from public.enrollments e
      where e.course_id = p_course_id and e.user_id = auth.uid()
    )
    or exists (
      select 1
      from public.courses c
      join public.profiles p on p.id = auth.uid() and p.role = 'siswa'
      where c.id = p_course_id
        and public.smp_account_active()
        and case
          when p.jenjang is null
            then coalesce(c.jenjang, array['sma', 'smk']::text[]) && array['sma', 'smk']::text[]
          else coalesce(c.jenjang, array['sma', 'smk']::text[]) @> array[p.jenjang]
        end
    );
$$;

create or replace function public.can_access_community(p_community_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.communities c
    where c.id = p_community_id
      and (
        public.is_admin()
        or (
          (c.is_smp_national_community or c.is_smp_school_community or c.jenjang = 'smp')
          and (
            public.can_moderate_smp()
            or (
              public.is_smp_student()
              and public.has_parent_consent(auth.uid(), 'akun')
            )
          )
        )
        or (
          not c.is_smp_national_community
          and not c.is_smp_school_community
          and coalesce(c.jenjang, '') <> 'smp'
          and not public.is_smp_student()
          and not (public.is_mentor() and not public.is_sma_smk_mentor())
          and (
            c.is_approved
            or c.created_by = auth.uid()
            or public.is_community_member(c.id)
          )
        )
      )
  );
$$;

-- ---------------------------------------------------------------------
-- Kursus / modul / pelajaran
-- ---------------------------------------------------------------------

drop policy if exists courses_select_authenticated on public.courses;
create policy courses_select_authenticated on public.courses
  for select to authenticated
  using (
    public.is_admin() or public.is_founder()
    or public.is_course_teacher(id)
    or exists (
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
  );

-- Membuat kursus hanya admin (courses_admin_all).
drop policy if exists courses_insert_mentor on public.courses;

drop policy if exists modules_select_authenticated on public.modules;
create policy modules_select_authenticated on public.modules
  for select to authenticated
  using (public.can_read_course(course_id));

drop policy if exists lessons_select_authenticated on public.lessons;
create policy lessons_select_authenticated on public.lessons
  for select to authenticated
  using (
    exists (
      select 1 from public.modules m
      where m.id = lessons.module_id and public.can_read_course(m.course_id)
    )
  );

-- Kode akses kursus tidak boleh terbaca client; cek lewat RPC.
-- Cabut hak baca tabel lalu beri lagi per kolom tanpa enrollment_key:
-- revoke per kolom saja tidak cukup selama grant SELECT tabel masih ada.
revoke select on public.courses from anon, authenticated;
grant select (
  id, title, description, category, level, mentor_id, cover_url,
  created_at, passing_grade, access_mode, jenjang
) on public.courses to anon, authenticated;

create or replace function public.course_has_enrollment_key(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.courses c
    where c.id = p_course_id
      and c.enrollment_key is not null
      and btrim(c.enrollment_key) <> ''
  );
$$;

create or replace function public.verify_course_enrollment_key(
  p_course_id uuid,
  p_key text
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.courses c
    where c.id = p_course_id
      and c.enrollment_key is not null
      and lower(btrim(c.enrollment_key)) = lower(btrim(coalesce(p_key, '')))
  );
$$;

revoke execute on function public.course_has_enrollment_key(uuid) from public;
revoke execute on function public.verify_course_enrollment_key(uuid, text) from public;
grant execute on function public.course_has_enrollment_key(uuid) to authenticated;
grant execute on function public.verify_course_enrollment_key(uuid, text) to authenticated;

-- ---------------------------------------------------------------------
-- Diskusi / komunitas / chat proyek / proyek / karya
-- ---------------------------------------------------------------------

drop policy if exists discussions_select_authenticated on public.discussions;
create policy discussions_select_authenticated on public.discussions
  for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_admin()
    or (public.can_moderate_smp() and public.lesson_is_smp(lesson_id))
    or (
      moderation_status = 'disetujui'
      and public.can_read_lesson(lesson_id)
    )
    or (
      public.is_course_teacher((
        select m.course_id from public.lessons l
        join public.modules m on m.id = l.module_id
        where l.id = discussions.lesson_id
      ))
    )
  );

drop policy if exists discussions_insert_own on public.discussions;
create policy discussions_insert_own on public.discussions
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and not public.is_admin()
    and public.smp_account_active()
    and public.can_read_lesson(lesson_id)
  );

drop policy if exists discussion_attachments_select_authenticated on public.discussion_attachments;
create policy discussion_attachments_select_authenticated on public.discussion_attachments
  for select to authenticated
  using (
    exists (
      select 1 from public.discussions d
      where d.id = discussion_attachments.discussion_id
        and (
          d.user_id = auth.uid()
          or public.is_admin()
          or (public.can_moderate_smp() and public.lesson_is_smp(d.lesson_id))
          or (d.moderation_status = 'disetujui' and public.can_read_lesson(d.lesson_id))
        )
    )
  );

drop policy if exists discussion_reactions_select_authenticated on public.discussion_reactions;
create policy discussion_reactions_select_authenticated on public.discussion_reactions
  for select to authenticated
  using (
    exists (
      select 1 from public.discussions d
      where d.id = discussion_reactions.discussion_id
        and (
          d.user_id = auth.uid()
          or public.is_admin()
          or (public.can_moderate_smp() and public.lesson_is_smp(d.lesson_id))
          or (d.moderation_status = 'disetujui' and public.can_read_lesson(d.lesson_id))
        )
    )
  );

drop policy if exists community_posts_select_member on public.community_posts;
create policy community_posts_select_member on public.community_posts
  for select to authenticated
  using (
    public.can_access_community(community_id)
    and (
      (public.can_moderate_smp() and public.community_is_smp(community_id))
      or user_id = auth.uid()
      or (
        public.is_community_member(community_id)
        and is_hidden is not true
        and moderation_status = 'disetujui'
        and not public.is_user_blocked(user_id)
      )
    )
  );

drop policy if exists community_posts_insert_member on public.community_posts;
create policy community_posts_insert_member on public.community_posts
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.can_access_community(community_id)
    and (
      public.is_community_member(community_id)
      or (public.can_moderate_smp() and public.community_is_smp(community_id))
    )
    and (
      is_pinned = false
      or public.is_admin()
      or exists (
        select 1 from public.communities c
        where c.id = community_posts.community_id and c.created_by = auth.uid()
      )
    )
    and not public.is_user_blocked(auth.uid())
    and public.smp_account_active()
  );

drop policy if exists community_post_replies_select_member on public.community_post_replies;
create policy community_post_replies_select_member on public.community_post_replies
  for select to authenticated
  using (
    exists (
      select 1 from public.community_posts p
      where p.id = community_post_replies.post_id
        and public.can_access_community(p.community_id)
        and (
          (public.can_moderate_smp() and public.community_is_smp(p.community_id))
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

drop policy if exists community_post_replies_insert_member on public.community_post_replies;
create policy community_post_replies_insert_member on public.community_post_replies
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.smp_account_active()
    and not public.is_user_blocked(auth.uid())
    and exists (
      select 1 from public.community_posts p
      where p.id = community_post_replies.post_id
        and public.can_access_community(p.community_id)
        and (
          p.moderation_status = 'disetujui'
          or p.user_id = auth.uid()
          or (public.can_moderate_smp() and public.community_is_smp(p.community_id))
        )
        and (
          public.is_community_member(p.community_id)
          or (public.can_moderate_smp() and public.community_is_smp(p.community_id))
        )
    )
  );

drop policy if exists community_members_select_member on public.community_members;
create policy community_members_select_member on public.community_members
  for select to authenticated
  using (
    public.can_access_community(community_id)
    and (
      public.is_community_member(community_id)
      or (public.can_moderate_smp() and public.community_is_smp(community_id))
    )
  );

drop policy if exists project_chat_messages_select_member on public.project_chat_messages;
create policy project_chat_messages_select_member on public.project_chat_messages
  for select to authenticated
  using (
    (public.can_moderate_smp() and public.project_is_smp(project_id))
    or (
      public.is_project_member(project_id)
      and deleted_at is null
      and is_hidden is not true
      and not public.is_user_blocked(sender_id)
      and (moderation_status = 'disetujui' or sender_id = auth.uid())
      and public.smp_account_active()
    )
  );

drop policy if exists projects_select_visible on public.projects;
create policy projects_select_visible on public.projects
  for select to authenticated
  using (
    owner_id = auth.uid()
    or public.is_project_member(id)
    or exists (
      select 1 from public.project_invites
      where project_invites.project_id = projects.id
        and project_invites.invitee_id = auth.uid()
        and project_invites.status = 'pending'
    )
    or (
      access_mode in ('open', 'approval')
      and (
        public.is_admin()
        or (public.can_moderate_smp() and public.is_smp_student(owner_id))
        or public.mentor_can_see_student(owner_id)
        or (
          exists (
            select 1 from public.profiles caller
            where caller.id = auth.uid() and caller.role = 'siswa'
          )
          and public.same_student_jenjang_group(auth.uid(), owner_id)
        )
      )
    )
  );

drop policy if exists films_select_visible on public.films;
create policy films_select_visible on public.films
  for select to authenticated
  using (
    owner_id = auth.uid()
    or public.is_admin()
    or (public.can_moderate_smp() and public.is_smp_student(owner_id))
    or public.mentor_can_see_student(owner_id)
    or (
      visibility = 'public'
      and status = 'published'
      and public.film_public_allowed(id)
    )
  );

-- Moderasi SMP: target wajib konten SMP, siapa pun moderatornya.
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
  v_is_smp boolean;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;
  if p_action not in ('setujui', 'tolak', 'sembunyikan', 'tampilkan', 'hapus') then
    raise exception 'Tindakan moderasi tidak dikenal.';
  end if;
  if not public.can_moderate_smp() then
    raise exception 'Hanya admin atau mentor kursus SMP yang bisa memoderasi konten SMP.';
  end if;

  if p_target_type = 'community_post' then
    select public.community_is_smp(community_id) or public.is_smp_student(user_id)
      into v_is_smp from public.community_posts where id = p_target_id;
  elsif p_target_type = 'community_reply' then
    select public.community_is_smp(p.community_id) or public.is_smp_student(r.user_id)
      into v_is_smp
      from public.community_post_replies r
      join public.community_posts p on p.id = r.post_id
      where r.id = p_target_id;
  elsif p_target_type = 'discussion' then
    select public.lesson_is_smp(lesson_id) or public.is_smp_student(user_id)
      into v_is_smp from public.discussions where id = p_target_id;
  elsif p_target_type = 'project_chat' then
    select public.project_is_smp(project_id) or public.is_smp_student(sender_id)
      into v_is_smp from public.project_chat_messages where id = p_target_id;
  elsif p_target_type = 'film' then
    select public.is_smp_student(owner_id)
      into v_is_smp from public.films where id = p_target_id;
  else
    raise exception 'Jenis konten tidak dikenal.';
  end if;

  if v_is_smp is null then
    raise exception 'Konten tidak ditemukan.';
  end if;
  if not v_is_smp then
    raise exception 'Konten ini bukan konten SMP, jadi tidak bisa dimoderasi lewat jalur SMP.';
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

grant execute on function public.moderate_smp_content(text, uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- Profil: jenjang_diampu hanya admin; masuk/keluar SMP hanya admin
-- ---------------------------------------------------------------------

create or replace function public.enforce_smp_jenjang_change_admin_only()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if old.jenjang = 'smp' and new.jenjang is distinct from old.jenjang then
      raise exception 'Jenjang SMP hanya bisa diubah oleh admin.';
    end if;
    if new.jenjang = 'smp' and old.jenjang is distinct from 'smp' then
      raise exception 'Pindah ke jenjang SMP hanya bisa dilakukan oleh admin.';
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.enforce_jenjang_diampu_admin_only()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.jenjang_diampu is distinct from old.jenjang_diampu
     and auth.uid() is not null
     and not public.is_admin() then
    raise exception 'Jenjang yang diampu hanya bisa diubah oleh admin.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_jenjang_diampu_admin_only on public.profiles;
create trigger trg_jenjang_diampu_admin_only
  before update on public.profiles
  for each row execute function public.enforce_jenjang_diampu_admin_only();

-- Profil publik: siswa SMP hanya mentor SMP/admin (+ sesama SMP),
-- siswa SMA/SMK hanya mentor SMA/SMK/admin (+ sesama siswa non-SMP).
create or replace view public.public_profiles as
select
  id, name, role, photo_url, city, province, regency, school,
  school_id, bio, skills, interests, availability, is_open_to_crew,
  kelas, username, created_at, jenjang
from public.profiles
where
  id = auth.uid()
  or public.is_admin()
  or public.is_founder()
  or role in ('mentor', 'admin')
  or (role = 'siswa' and public.mentor_can_see_student(id))
  or (
    role = 'siswa'
    and exists (
      select 1 from public.profiles caller
      where caller.id = auth.uid() and caller.role = 'siswa'
    )
    and public.same_student_jenjang_group(auth.uid(), id)
  );

-- ---------------------------------------------------------------------
-- Klaim kursus, jam konsultasi, pendaftaran kursus
-- ---------------------------------------------------------------------

drop policy if exists course_claims_insert_mentor on public.course_claims;
create policy course_claims_insert_mentor on public.course_claims
  for insert to authenticated
  with check (
    mentor_id = auth.uid()
    and public.is_mentor()
    and exists (
      select 1 from public.courses c
      where c.id = course_claims.course_id
        and public.mentor_jenjang_overlap(
          coalesce(c.jenjang, array['sma', 'smk']::text[])
        )
    )
  );

drop policy if exists course_claims_update_own_rejected on public.course_claims;
create policy course_claims_update_own_rejected on public.course_claims
  for update to authenticated
  using (mentor_id = auth.uid() and status = 'rejected')
  with check (
    mentor_id = auth.uid()
    and status = 'pending'
    and exists (
      select 1 from public.courses c
      where c.id = course_claims.course_id
        and public.mentor_jenjang_overlap(
          coalesce(c.jenjang, array['sma', 'smk']::text[])
        )
    )
  );

drop policy if exists office_hours_insert_mentor on public.office_hours;
create policy office_hours_insert_mentor on public.office_hours
  for insert to authenticated
  with check (mentor_id = auth.uid() and public.is_sma_smk_mentor());

drop policy if exists office_hours_update_mentor on public.office_hours;
create policy office_hours_update_mentor on public.office_hours
  for update to authenticated
  using (mentor_id = auth.uid() and public.is_sma_smk_mentor())
  with check (mentor_id = auth.uid() and public.is_sma_smk_mentor());

drop policy if exists enrollments_insert_own on public.enrollments;
create policy enrollments_insert_own on public.enrollments
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and not public.is_admin()
    and public.smp_account_active()
    and exists (
      select 1 from public.courses c
      where c.id = enrollments.course_id
        and case
          when public.is_mentor() then
            not (coalesce(c.jenjang, array['sma', 'smk']::text[]) @> array['smp']::text[])
            and c.mentor_id is distinct from auth.uid()
            and not exists (
              select 1 from public.course_teachers ct
              where ct.course_id = c.id and ct.user_id = auth.uid()
            )
          else
            case
              when public.current_profile_jenjang() is null
                then coalesce(c.jenjang, array['sma', 'smk']::text[]) && array['sma', 'smk']::text[]
              else coalesce(c.jenjang, array['sma', 'smk']::text[]) @> array[public.current_profile_jenjang()]
            end
        end
    )
  );

-- Mentor tidak pernah terdaftar sebagai peserta kursus SMP / kursusnya
-- sendiri, siapa pun yang memasukkan barisnya.
create or replace function public.guard_mentor_enrollment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1 from public.profiles p
    where p.id = new.user_id and p.role = 'mentor'
  ) and exists (
    select 1 from public.courses c
    where c.id = new.course_id
      and (
        coalesce(c.jenjang, array['sma', 'smk']::text[]) @> array['smp']::text[]
        or c.mentor_id = new.user_id
        or exists (
          select 1 from public.course_teachers ct
          where ct.course_id = c.id and ct.user_id = new.user_id
        )
      )
  ) then
    raise exception 'Mentor tidak dapat mengambil kursus SMP atau kursus yang diampunya sendiri.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_mentor_enrollment on public.enrollments;
create trigger trg_guard_mentor_enrollment
  before insert on public.enrollments
  for each row execute function public.guard_mentor_enrollment();

-- ---------------------------------------------------------------------
-- Nilai tidak bisa diisi sendiri
-- ---------------------------------------------------------------------

create or replace function public.guard_submission_insert_score()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Pengumpulan selalu milik pengirimnya (policy insert own); nilai,
  -- umpan balik, dan waktu penilaian hanya diisi mentor/admin sesudahnya.
  if auth.uid() is not null and new.user_id = auth.uid() then
    new.score := null;
    new.feedback := null;
    new.graded_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_submission_insert_score on public.submissions;
create trigger trg_guard_submission_insert_score
  before insert on public.submissions
  for each row execute function public.guard_submission_insert_score();

create or replace function public.guard_submission_self_grading()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null
     and old.user_id = auth.uid()
     and (
       new.score is distinct from old.score
       or new.feedback is distinct from old.feedback
       or new.graded_at is distinct from old.graded_at
     ) then
    raise exception 'Kamu tidak dapat menilai pengumpulanmu sendiri.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_submission_self_grading on public.submissions;
create trigger trg_guard_submission_self_grading
  before update on public.submissions
  for each row execute function public.guard_submission_self_grading();

-- Insert langsung quiz/exam (bukan RPC penilaian SECURITY DEFINER)
-- dipaksa tanpa nilai; fallback UI score null tetap jalan.
-- PENTING: fungsi guard harus SECURITY INVOKER supaya current_user
-- adalah peran pemanggil (authenticated untuk insert langsung,
-- pemilik fungsi untuk insert dari RPC SECURITY DEFINER).
create or replace function public.guard_quiz_attempt_insert_score()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.score := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_quiz_attempt_insert_score on public.quiz_attempts;
create trigger trg_guard_quiz_attempt_insert_score
  before insert on public.quiz_attempts
  for each row execute function public.guard_quiz_attempt_insert_score();

create or replace function public.guard_exam_attempt_insert_score()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.score := null;
    new.passed := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_exam_attempt_insert_score on public.exam_attempts;
create trigger trg_guard_exam_attempt_insert_score
  before insert on public.exam_attempts
  for each row execute function public.guard_exam_attempt_insert_score();

-- questionnaire_responses tidak punya kolom nilai — tidak ada yang
-- bisa diisi sendiri di sana.

-- Sertifikat: penerima tidak boleh sama dengan penerbit, di semua RPC.
do $$
declare
  r record;
  v_def text;
  v_recipient text;
begin
  for r in
    select p.oid, p.proname
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'issue\_%certificate'
  loop
    v_recipient := case r.proname
      when 'issue_mentor_certificate' then 'p_mentor_id'
      when 'issue_work_certificate' then 'p_winner_id'
      else 'p_user_id'
    end;
    v_def := pg_get_functiondef(r.oid);
    if position('tidak dapat menerbitkan sertifikat untuk diri sendiri' in v_def) = 0 then
      v_def := replace(
        v_def,
        'begin' || chr(10) || '  if v_caller is null then',
        'begin' || chr(10)
          || '  if ' || v_recipient || ' = v_caller then' || chr(10)
          || '    raise exception ''Kamu tidak dapat menerbitkan sertifikat untuk diri sendiri.'';' || chr(10)
          || '  end if;' || chr(10)
          || '  if v_caller is null then'
      );
      if position('tidak dapat menerbitkan sertifikat untuk diri sendiri' in v_def) = 0 then
        raise exception 'anchor patch sertifikat tidak ditemukan: %', r.proname;
      end if;
      execute v_def;
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- Progres pelajaran lintas jenjang
-- ---------------------------------------------------------------------

drop policy if exists lesson_progress_insert_own on public.lesson_progress;
create policy lesson_progress_insert_own on public.lesson_progress
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and not public.is_admin()
    and public.can_read_lesson(lesson_id)
  );

drop policy if exists lesson_progress_update_own on public.lesson_progress;
create policy lesson_progress_update_own on public.lesson_progress
  for update to authenticated
  using (user_id = auth.uid() and not public.is_admin())
  with check (
    user_id = auth.uid()
    and not public.is_admin()
    and public.can_read_lesson(lesson_id)
  );

-- ---------------------------------------------------------------------
-- Catatan badge hanya setelah badge diraih
-- ---------------------------------------------------------------------

drop policy if exists smp_badge_mentor_notes_select on public.smp_badge_mentor_notes;
create policy smp_badge_mentor_notes_select on public.smp_badge_mentor_notes
  for select to authenticated
  using (
    (
      (student_id = auth.uid() or public.is_admin() or public.is_course_teacher(course_id))
      and exists (
        select 1 from public.smp_badge_awards a
        where a.student_id = smp_badge_mentor_notes.student_id
          and a.course_id = smp_badge_mentor_notes.course_id
          and a.badge_key = smp_badge_mentor_notes.badge_key
      )
    )
  );

drop policy if exists smp_badge_mentor_notes_insert on public.smp_badge_mentor_notes;
create policy smp_badge_mentor_notes_insert on public.smp_badge_mentor_notes
  for insert to authenticated
  with check (
    mentor_id = auth.uid()
    and (public.is_admin() or public.is_course_teacher(course_id))
    and exists (
      select 1 from public.smp_badge_awards a
      where a.student_id = smp_badge_mentor_notes.student_id
        and a.course_id = smp_badge_mentor_notes.course_id
        and a.badge_key = smp_badge_mentor_notes.badge_key
    )
  );

drop policy if exists smp_badge_mentor_notes_update on public.smp_badge_mentor_notes;
create policy smp_badge_mentor_notes_update on public.smp_badge_mentor_notes
  for update to authenticated
  using (public.is_admin() or public.is_course_teacher(course_id))
  with check (
    mentor_id = auth.uid()
    and (public.is_admin() or public.is_course_teacher(course_id))
    and exists (
      select 1 from public.smp_badge_awards a
      where a.student_id = smp_badge_mentor_notes.student_id
        and a.course_id = smp_badge_mentor_notes.course_id
        and a.badge_key = smp_badge_mentor_notes.badge_key
    )
  );

-- Catatan Founder per badge: baris badge_notes tidak lagi publik.
-- Quote harian tetap publik; catatan badge dibaca per badge lewat RPC
-- yang memeriksa award siswa itu.
drop policy if exists founder_content_select_public on public.founder_content;
create policy founder_content_select_public on public.founder_content
  for select to anon, authenticated
  using (key = 'daily_quote' or public.is_founder());

create or replace function public.get_founder_badge_note(p_badge_key text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when public.is_founder() or exists (
      select 1 from public.smp_badge_awards a
      where a.student_id = auth.uid() and a.badge_key = p_badge_key
    )
    then (
      select nullif(btrim(value ->> p_badge_key), '')
      from public.founder_content where key = 'badge_notes'
    )
    else null
  end;
$$;

revoke execute on function public.get_founder_badge_note(text) from public;
grant execute on function public.get_founder_badge_note(text) to authenticated;

-- ---------------------------------------------------------------------
-- Data mentor + KB mentor
-- ---------------------------------------------------------------------

update public.profiles
set jenjang_diampu = array['sma', 'smk']::text[],
    username = coalesce(nullif(btrim(username), ''), 'mentor-uji')
where role = 'mentor' and name = 'Mentor Uji';

update public.profiles
set jenjang_diampu = array['smp']::text[]
where role = 'mentor' and name = 'Mentor Dev';

insert into public.ai_knowledge_base
  (title, category, content, status, audience_roles, version, published_at, updated_at)
values
  (
    'Mentor: Menilai Tugas dan Memberi Umpan Balik',
    'Mentor',
    'Buka menu Penilaian untuk melihat antrean pengumpulan dari kursus yang kamu ampu, dari yang paling lama menunggu. Untuk kursus SMA/SMK, isi skor sesuai nilai maksimum tugas dan tulis umpan balik yang jelas: apa yang sudah bagus dan apa yang perlu diperbaiki. Untuk kursus SMP, penilaian memakai rubrik empat tingkat (Perlu Latihan Lagi, Sudah Bisa, Bagus, Luar Biasa) — pilih tingkatnya, bukan angka persentase, dan siswa menerima label rubrik itu. Bila pengumpulan belum layak dinilai, pakai Minta Revisi dengan umpan balik tertulis; pengumpulan tetap di antrean sampai siswa mengirim ulang dan kamu menilainya. Kamu tidak dapat menilai pengumpulanmu sendiri.',
    'published', array['mentor', 'admin']::text[], 1, now(), now()
  ),
  (
    'Mentor: Menerbitkan Sertifikat Kursus',
    'Mentor',
    'Buka Ruang Kerja Mentor lalu pilih Terbitkan Sertifikat (juga ada di Beranda mentor). Pilih kursus yang kamu ampu — sebagai mentor utama maupun mentor pendamping. Daftar menampilkan siswa terdaftar beserta komponen nilainya; tombol Terbitkan hanya muncul untuk siswa yang sudah lulus, dan nilai akhir dicek ulang di server sebelum sertifikat terbit. Untuk kursus SMP, sertifikat penyelesaian diterbitkan setelah siswa mengumpulkan tugas-tugasnya, termasuk proyek akhir. Kamu tidak dapat menerbitkan sertifikat untuk dirimu sendiri; bila kursus yang kamu ampu tidak muncul, hubungi admin.',
    'published', array['mentor', 'admin']::text[], 1, now(), now()
  ),
  (
    'Mentor SMP: Moderasi Konten Pelajar SMP',
    'Mentor',
    'Moderator SMP adalah admin dan mentor yang mengampu kursus SMP. Tab Moderator SMP di Ruang Kerja hanya tampil untuk moderator SMP. Komentar siswa SMP di diskusi pelajaran, komunitas Ruang Pelajar SMP Indonesia, dan chat proyek masuk antrean pra-moderasi dulu: setujui agar tampil, tolak untuk menyembunyikannya, atau hapus bila melanggar. Laporan terbuka juga ditangani dari halaman yang sama. Moderasi lewat jalur SMP hanya berlaku untuk konten SMP. Persetujuan orang tua/wali tetap wajib dan tidak digantikan oleh moderasi.',
    'published', array['mentor', 'admin']::text[], 1, now(), now()
  ),
  (
    'Mentor SMP: Catatan Badge untuk Siswa',
    'Mentor',
    'Siswa SMP meraih badge setelah mengumpulkan semua tugas dalam satu modul, ditambah badge penyelesaian di akhir kursus. Setelah badge diraih, kamu bisa menulis catatan penyemangat untuk siswa itu dari halaman Siswa Saya, bagian Catatan Badge untuk Siswa SMP: pilih siswa, pilih badge yang sudah ia raih, lalu tulis pesannya. Catatan tampil di detail badge siswa saat ia mengetuk badge-nya. Catatan hanya bisa ditulis dan dibaca setelah badge diraih, jadi badge yang masih terkunci belum bisa diberi catatan.',
    'published', array['mentor', 'admin']::text[], 1, now(), now()
  )
on conflict (title) do update
set category = excluded.category,
    content = excluded.content,
    status = 'published',
    audience_roles = excluded.audience_roles,
    published_at = coalesce(public.ai_knowledge_base.published_at, now()),
    updated_at = now();
