-- Migrasi 213 — Perbaikan audit PERAN + KEAMANAN 22 Des 2026.
-- (1) Forum diskusi: mentor pengampu (termasuk co-teacher) + admin +
--     moderator SMP bisa menyembunyikan/menampilkan & menyematkan diskusi
--     pelajaran lewat RPC (moderation_status ditolak/disetujui), termasuk
--     lewat set_content_hidden('discussions', ...) untuk ModerationPage.
--     Ini rem moderasi-setelah-tampil Sineas Cilik.
-- (2) Notif uji Telegram hanya Founder.
-- (4) Data max_attempts quiz Cilik basi -> 1 (pretest & posttest).
-- (8) public_profiles: pemanggil siswa SMP hanya melihat nama depan siswa
--     lain; sekolah/kelas/kota/foto/bio/dll dikosongkan. SELECT anon dicabut.
-- (9) Bucket profile-photos, community-avatars, film-posters jadi privat;
--     baca lewat signed URL dengan policy SELECT yang sempit.
-- (10) Fungsi SECURITY DEFINER tanpa search_path -> search_path=''.
-- (11) EXECUTE fungsi trigger + rate-limit internal dicabut dari
--      anon/authenticated/public (service_role tetap).
-- (12) INSERT anon langsung ai_conversations & school_partner_interests
--      ditutup (tamu SINEBOT lewat Edge Function service_role; formulir
--      minat sekolah sudah ditutup).
-- Catatan keputusan yang TIDAK diubah: keuangan webinar tetap di Admin
-- (menunggu keputusan Founder), header HTTP keamanan tidak bisa dipasang
-- di GitHub Pages (meta di index.html saja).

begin;

-- ---------------------------------------------------------------------
-- (1) Moderasi diskusi pelajaran
-- ---------------------------------------------------------------------
create or replace function public.can_moderate_discussion(p_lesson_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin()
    or exists (
      select 1
      from public.lessons l
      join public.modules m on m.id = l.module_id
      where l.id = p_lesson_id
        and public.is_course_teacher(m.course_id)
    )
    or (public.can_moderate_smp() and public.lesson_is_smp(p_lesson_id));
$$;
revoke execute on function public.can_moderate_discussion(uuid) from public, anon;
grant execute on function public.can_moderate_discussion(uuid) to authenticated;

-- Policy UPDATE moderator: pin/selesai/hide dari UI lama yang meng-update
-- langsung kini benar-benar bekerja untuk pengampu/admin/moderator SMP.
-- (Kolom yang boleh diubah dijaga trigger di bawah.)
drop policy if exists discussions_update_moderator on public.discussions;
create policy discussions_update_moderator
  on public.discussions
  for update
  to authenticated
  using (public.can_moderate_discussion(lesson_id))
  with check (public.can_moderate_discussion(lesson_id));

-- Penjaga kolom: moderator bukan penulis tidak boleh mengubah isi,
-- penulis, pelajaran, atau induk diskusi — hanya flag moderasi.
create or replace function public.guard_discussion_moderator_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null
     and new.user_id is distinct from old.user_id then
    raise exception 'Penulis diskusi tidak bisa diubah.';
  end if;
  if auth.uid() is not null
     and old.user_id is distinct from auth.uid()
     and not public.is_admin() then
    if new.body is distinct from old.body
       or new.lesson_id is distinct from old.lesson_id
       or new.parent_id is distinct from old.parent_id then
      raise exception 'Moderator hanya bisa menyembunyikan, menampilkan, menyematkan, atau menandai selesai diskusi.';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_discussion_moderator_update on public.discussions;
create trigger trg_guard_discussion_moderator_update
  before update on public.discussions
  for each row execute function public.guard_discussion_moderator_update();


-- Catatan tindakan semat/lepas semat diskusi.
alter table public.moderation_actions
  drop constraint if exists moderation_actions_action_check;
alter table public.moderation_actions
  add constraint moderation_actions_action_check
  check (action = any (array[
    'hapus_pesan','sembunyikan','tampilkan_kembali','peringatan','blokir',
    'buka_blokir','setujui_komentar','tolak_komentar','hapus_konten',
    'sematkan','lepas_semat'
  ]));

-- RPC eksplisit untuk UI forum (hide/unhide/pin) + catatan moderasi.
create or replace function public.moderate_discussion(
  p_discussion_id uuid,
  p_action text,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lesson_id uuid;
  v_rows int := 0;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;
  if p_action not in ('sembunyikan', 'tampilkan', 'sematkan', 'lepas_semat') then
    raise exception 'Tindakan moderasi diskusi tidak dikenal.';
  end if;
  select lesson_id into v_lesson_id
    from public.discussions where id = p_discussion_id;
  if v_lesson_id is null then
    raise exception 'Diskusi tidak ditemukan.';
  end if;
  if not public.can_moderate_discussion(v_lesson_id) then
    raise exception 'Hanya mentor pengampu kursus ini, moderator SMP, atau admin yang bisa memoderasi diskusi ini.';
  end if;
  if p_action = 'sembunyikan' then
    update public.discussions
       set moderation_status = 'ditolak',
           moderated_by = auth.uid(),
           moderated_at = now(),
           moderation_note = p_reason
     where id = p_discussion_id;
  elsif p_action = 'tampilkan' then
    update public.discussions
       set moderation_status = 'disetujui',
           moderated_by = auth.uid(),
           moderated_at = now(),
           moderation_note = p_reason
     where id = p_discussion_id;
  elsif p_action = 'sematkan' then
    update public.discussions set is_pinned = true where id = p_discussion_id;
  else
    update public.discussions set is_pinned = false where id = p_discussion_id;
  end if;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    raise exception 'Diskusi tidak ditemukan.';
  end if;
  insert into public.moderation_actions (actor_id, action, target_type, target_id, reason)
  values (
    auth.uid(),
    case p_action
      when 'sembunyikan' then 'sembunyikan'
      when 'tampilkan' then 'tampilkan_kembali'
      when 'sematkan' then 'sematkan'
      else 'lepas_semat'
    end,
    'discussion',
    p_discussion_id,
    p_reason
  );
end;
$$;
revoke execute on function public.moderate_discussion(uuid, text, text) from public, anon;
grant execute on function public.moderate_discussion(uuid, text, text) to authenticated;

-- set_content_hidden: tambah cabang discussions (ModerationPage).
-- Guard diperluas khusus discussions: pengampu/moderator SMP boleh,
-- tabel lain tetap admin / mentor can_hide seperti semula.
create or replace function public.set_content_hidden(
  p_table text,
  p_content_id uuid,
  p_hidden boolean,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = 'public'
as $$
declare
  v_rows int := 0;
  v_target_type text;
  v_lesson_id uuid;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;
  if p_table = 'discussions' then
    select lesson_id into v_lesson_id
      from public.discussions where id = p_content_id;
    if v_lesson_id is null then
      raise exception 'Konten tidak ditemukan.';
    end if;
    if not public.can_moderate_discussion(v_lesson_id) then
      raise exception 'Hanya mentor pengampu kursus ini, moderator SMP, atau admin yang bisa menyembunyikan diskusi ini.';
    end if;
    v_target_type := 'discussion';
    update public.discussions
       set moderation_status = case when p_hidden then 'ditolak' else 'disetujui' end,
           moderated_by = auth.uid(),
           moderated_at = now(),
           moderation_note = p_reason
     where id = p_content_id;
    get diagnostics v_rows = row_count;
  else
    if not (public.is_admin() or public.mentor_hide_allowed()) then
      raise exception 'Hanya admin atau mentor yang diberi wewenang yang bisa menyembunyikan konten.';
    end if;
    if p_table = 'mentor_group_messages' then
      v_target_type := 'mentor_group_message';
      update public.mentor_group_messages set is_hidden = p_hidden where id = p_content_id;
      get diagnostics v_rows = row_count;
    elsif p_table = 'community_posts' then
      v_target_type := 'community_post';
      update public.community_posts set is_hidden = p_hidden where id = p_content_id;
      get diagnostics v_rows = row_count;
    elsif p_table = 'community_post_replies' then
      v_target_type := 'community_reply';
      update public.community_post_replies set is_hidden = p_hidden where id = p_content_id;
      get diagnostics v_rows = row_count;
    elsif p_table = 'project_chat_messages' then
      v_target_type := 'project_chat_message';
      update public.project_chat_messages set is_hidden = p_hidden where id = p_content_id;
      get diagnostics v_rows = row_count;
    elsif p_table = 'announcements' then
      v_target_type := 'announcement';
      update public.announcements set is_hidden = p_hidden where id = p_content_id;
      get diagnostics v_rows = row_count;
    elsif p_table = 'films' then
      v_target_type := 'film';
      update public.films set is_hidden = p_hidden where id = p_content_id;
      get diagnostics v_rows = row_count;
    else
      raise exception 'unknown content table';
    end if;
  end if;
  if v_rows = 0 then
    raise exception 'Konten tidak ditemukan.';
  end if;
  insert into public.moderation_actions (actor_id, action, target_type, target_id, reason)
  values (
    auth.uid(),
    case when p_hidden then 'sembunyikan' else 'tampilkan_kembali' end,
    v_target_type,
    p_content_id,
    p_reason
  );
end;
$$;

-- moderate_smp_content: mentor pengampu kursus SMP juga boleh (sebelumnya
-- hanya admin / can_moderate_smp), supaya tombol Sembunyikan di forum
-- Cilik bekerja untuk pengampu. Guard lama dipertahankan untuk target lain.
-- (Badan fungsi disalin dari definisi live; hanya guard yang dilonggarkan
-- untuk target discussion milik pelajaran yang diampu pemanggil.)
do $$
declare
  v_def text;
  v_old text := $old$  if not public.can_moderate_smp() then
    raise exception 'Hanya admin atau mentor kursus SMP yang bisa memoderasi konten SMP.';
  end if;$old$;
  v_new text := $new$  if not public.can_moderate_smp() then
    -- Migrasi 213: mentor pengampu kursus SMP boleh memoderasi diskusi
    -- pelajaran ampuannya (rem moderasi-setelah-tampil Cilik).
    if not (
      p_target_type = 'discussion'
      and exists (
        select 1 from public.discussions d
        where d.id = p_target_id
          and public.can_moderate_discussion(d.lesson_id)
      )
    ) then
      raise exception 'Hanya admin atau mentor kursus SMP yang bisa memoderasi konten SMP.';
    end if;
  end if;$new$;
begin
  select pg_get_functiondef(oid) into v_def
    from pg_proc
   where pronamespace = 'public'::regnamespace
     and proname = 'moderate_smp_content';
  if v_def is null then
    raise exception 'moderate_smp_content tidak ditemukan';
  end if;
  if position('can_moderate_discussion' in v_def) > 0 then
    return; -- sudah dipatch (idempotent)
  end if;
  if position(v_old in v_def) = 0 then
    raise exception 'guard moderate_smp_content tidak cocok, patch dibatalkan';
  end if;
  execute replace(v_def, v_old, v_new);
end;
$$;


-- Trigger lama guard_moderation_status hanya mengizinkan admin /
-- guardian / moderator SMP; longgarkan untuk mentor pengampu diskusi.
do $$
declare
  v_def text;
  v_old text := $old$    if not (public.is_admin() or public.is_guardian_teacher(v_school_id)
            or public.can_moderate_smp()) then$old$;
  v_new text := $new$    if not (public.is_admin() or public.is_guardian_teacher(v_school_id)
            or public.can_moderate_smp()
            or (case when tg_table_name = 'discussions'
                     then public.can_moderate_discussion(old.lesson_id)
                     else false end)) then$new$;
begin
  select pg_get_functiondef(oid) into v_def
    from pg_proc
   where pronamespace = 'public'::regnamespace
     and proname = 'guard_moderation_status';
  if v_def is null then
    raise exception 'guard_moderation_status tidak ditemukan';
  end if;
  if position('can_moderate_discussion' in v_def) > 0 then
    return;
  end if;
  if position(v_old in v_def) = 0 then
    raise exception 'guard_moderation_status tidak cocok, patch dibatalkan';
  end if;
  execute replace(v_def, v_old, v_new);
end;
$$;

-- ---------------------------------------------------------------------
-- (2) Notif uji Telegram hanya Founder
-- ---------------------------------------------------------------------
create or replace function public.telegram_test_notification()
returns uuid
language plpgsql
security definer
set search_path = 'public'
as $$
begin
  if not public.is_founder() then
    raise exception 'Hanya Founder yang bisa mengirim notifikasi uji Telegram.';
  end if;
  return public.enqueue_telegram_notification('uji',
    'uji:' || gen_random_uuid(), 'Notifikasi Uji',
    '✅ Status: Integrasi Telegram berjalan'
      || E'\n👥 Tujuan: Grup internal Founder, Admin, dan Mentor',
    '/telegram-notifikasi');
end;
$$;
revoke execute on function public.telegram_test_notification() from public, anon;
grant execute on function public.telegram_test_notification() to authenticated;

-- ---------------------------------------------------------------------
-- (4) max_attempts quiz Cilik basi -> 1 (pretest & posttest, aturan 21 Des)
-- ---------------------------------------------------------------------

-- Trigger lama memaksa semua posttest = 2, termasuk Cilik. Aturan:
-- Cilik pretest/posttest 1x, Muda posttest 2x (pretest Muda bebas).
create or replace function public.guard_posttest_max_attempts()
returns trigger
language plpgsql
set search_path = 'public'
as $$
begin
  if new.kind = 'posttest' then
    new.max_attempts := case when public.lesson_is_smp(new.lesson_id) then 1 else 2 end;
  elsif new.kind = 'pretest' and public.lesson_is_smp(new.lesson_id) then
    new.max_attempts := 1;
  end if;
  return new;
end;
$$;

update public.quizzes q
   set max_attempts = 1
  from public.lessons l
  join public.modules m on m.id = l.module_id
  join public.courses c on c.id = m.course_id
 where q.lesson_id = l.id
   and c.jenjang @> array['smp']::text[]
   and q.kind in ('pretest', 'posttest')
   and q.max_attempts is distinct from 1;

-- ---------------------------------------------------------------------
-- (8) public_profiles aman untuk pemanggil SMP + cabut anon
-- ---------------------------------------------------------------------
create or replace view public.public_profiles
with (security_invoker = false) as
select
  p.id,
  case
    when public.is_smp_student(auth.uid()) and p.id <> auth.uid()
         and p.role = 'mentor' then 'Mentor Sineas'
    when public.is_smp_student(auth.uid()) and p.id <> auth.uid()
         and p.role in ('admin', 'founder') then 'Admin'
    when public.is_smp_student(auth.uid()) and p.id <> auth.uid()
         and p.role = 'siswa'
      then split_part(coalesce(nullif(btrim(p.name), ''), 'Sineas Cilik'), ' ', 1)
    else p.name
  end as name,
  p.role,
  case
    when public.is_smp_student(auth.uid()) and p.id <> auth.uid() then null::text
    else p.photo_url
  end as photo_url,
  case when public.is_smp_student(auth.uid()) and p.id <> auth.uid() then null::text else p.city end as city,
  case when public.is_smp_student(auth.uid()) and p.id <> auth.uid() then null::text else p.province end as province,
  case when public.is_smp_student(auth.uid()) and p.id <> auth.uid() then null::text else p.regency end as regency,
  case when public.is_smp_student(auth.uid()) and p.id <> auth.uid() then null::text else p.school end as school,
  case when public.is_smp_student(auth.uid()) and p.id <> auth.uid() then null::uuid else p.school_id end as school_id,
  case when public.is_smp_student(auth.uid()) and p.id <> auth.uid() then null::text else p.bio end as bio,
  case when public.is_smp_student(auth.uid()) and p.id <> auth.uid() then null::text[] else p.skills end as skills,
  case when public.is_smp_student(auth.uid()) and p.id <> auth.uid() then null::text[] else p.interests end as interests,
  case when public.is_smp_student(auth.uid()) and p.id <> auth.uid() then null::text else p.availability end as availability,
  case when public.is_smp_student(auth.uid()) and p.id <> auth.uid() then false else p.is_open_to_crew end as is_open_to_crew,
  case when public.is_smp_student(auth.uid()) and p.id <> auth.uid() then null::text else p.kelas end as kelas,
  case when public.is_smp_student(auth.uid()) and p.id <> auth.uid() then null::text else p.username end as username,
  p.created_at,
  p.jenjang
from public.profiles p
where p.id = auth.uid()
   or public.is_admin()
   or public.is_founder()
   or p.role in ('mentor', 'admin')
   or (p.role = 'siswa' and public.mentor_can_see_student(p.id))
   or (
     p.role = 'siswa'
     and exists (
       select 1 from public.profiles caller
       where caller.id = auth.uid() and caller.role = 'siswa'
     )
     and public.same_student_jenjang_group(auth.uid(), p.id)
   );

revoke all on public.public_profiles from public, anon;
revoke insert, update, delete on public.public_profiles from authenticated;
grant select on public.public_profiles to authenticated;

-- Nama sekolah film publik (Etalase anon) tanpa membuka public_profiles:
-- hanya untuk film published+public, bukan SMP, show_school dicentang.
create or replace function public.get_public_film_school(p_film_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(nullif(btrim(p.school), ''), s.name)
  from public.films f
  join public.profiles p on p.id = f.owner_id
  left join public.schools s on s.id = p.school_id
  where f.id = p_film_id
    and f.status = 'published'
    and f.visibility = 'public'
    and f.show_school
    and coalesce(f.jenjang, '') <> 'smp'
    and coalesce(p.jenjang, '') <> 'smp'
    and not coalesce(f.is_hidden, false);
$$;
revoke execute on function public.get_public_film_school(uuid) from public;
grant execute on function public.get_public_film_school(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------
-- (9) Bucket foto privat + policy SELECT untuk signed URL
-- ---------------------------------------------------------------------
update storage.buckets
   set public = false
 where id in ('profile-photos', 'community-avatars', 'film-posters');

-- Foto profil: pemilik, admin/founder, atau pemanggil non-SMP yang memang
-- boleh melihat profil pemilik (staf, se-jenjang, mentor pengampu SMP/Muda).
-- Siswa SMP tidak bisa menandatangani foto orang lain sama sekali.
drop policy if exists profile_photos_select_own on storage.objects;
drop policy if exists profile_photos_select_signed on storage.objects;
create policy profile_photos_select_signed
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'profile-photos'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
      or public.is_founder()
      or (
        not public.is_smp_student(auth.uid())
        and (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        and exists (
          select 1 from public.profiles owner
          where owner.id = ((storage.foldername(name))[1])::uuid
            and (
              owner.role in ('mentor', 'admin', 'founder')
              or public.same_student_jenjang_group(auth.uid(), owner.id)
              or public.mentor_can_see_student(owner.id)
            )
        )
      )
    )
  );

-- Avatar komunitas: komunitas hanya untuk pengguna login.
drop policy if exists community_avatars_select_own on storage.objects;
drop policy if exists community_avatars_select_signed on storage.objects;
create policy community_avatars_select_signed
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'community-avatars');

-- Poster film: pemilik/admin/founder selalu; publik (anon+login) hanya
-- poster film published+public yang tidak disembunyikan (Etalase).
drop policy if exists film_posters_select_own on storage.objects;
drop policy if exists film_posters_select_signed on storage.objects;
create policy film_posters_select_signed
  on storage.objects
  for select
  to anon, authenticated
  using (
    bucket_id = 'film-posters'
    and (
      (auth.uid() is not null and (storage.foldername(name))[1] = auth.uid()::text)
      or public.is_admin()
      or public.is_founder()
      or exists (
        select 1 from public.films f
        where f.poster_url like '%/film-posters/' || storage.objects.name
          and f.status = 'published'
          and f.visibility = 'public'
          and not coalesce(f.is_hidden, false)
      )
    )
  );

-- ---------------------------------------------------------------------
-- (10) SECURITY DEFINER tanpa search_path -> search_path=''
-- Badan fungsi-fungsi ini sudah mengkualifikasi skema (public./auth.);
-- diverifikasi dengan simulasi rollback sebelum migrasi diterapkan.
-- ---------------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.prosecdef
      and (p.proconfig is null
           or not exists (select 1 from unnest(p.proconfig) c where c like 'search_path%'))
  loop
    execute format('alter function %s set search_path = %L', r.sig, '');
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- (11) EXECUTE fungsi trigger + rate-limit internal dicabut
-- ---------------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.prorettype = 'pg_catalog.trigger'::regtype
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', r.sig);
  end loop;
end;
$$;

revoke execute on function public.check_sinebot_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.check_sinebot_rate_limit(text, integer, integer)
  to service_role;
revoke execute on function public.check_verification_rate_limit(text)
  from public, anon, authenticated;
grant execute on function public.check_verification_rate_limit(text)
  to service_role;

-- ---------------------------------------------------------------------
-- (12) INSERT anon langsung ditutup
-- ---------------------------------------------------------------------
drop policy if exists ai_conversations_insert_own_or_guest on public.ai_conversations;
drop policy if exists ai_conversations_insert_own on public.ai_conversations;
create policy ai_conversations_insert_own
  on public.ai_conversations
  for insert
  to authenticated
  with check (user_id = auth.uid());
revoke insert on public.ai_conversations from anon;

drop policy if exists school_partner_interests_insert_public on public.school_partner_interests;
revoke insert on public.school_partner_interests from anon;
-- authenticated: hanya policy admin_all yang tersisa (admin mencatat manual).

commit;
