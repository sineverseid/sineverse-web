-- 190: target pengumuman "Semua" (siswa + mentor) eksplisit.
-- Perintah Arif 21 Des 2026: pengumuman tampil juga di beranda Mentor;
-- Admin/Founder memilih target saat membuat: Semua, Hanya Siswa,
-- atau Hanya Mentor (peserta/mentor kursus tertentu tetap ada).
-- Sebelumnya "semua" hanya tersirat lewat target NULL (baris lama);
-- kini target 'all' eksplisit supaya pilihan di formulir jelas dan
-- penargetan ditegakkan server (RLS + trigger notifikasi).

-- 1. Izinkan nilai target baru.
alter table public.announcements
  drop constraint if exists announcements_target_check;
alter table public.announcements
  add constraint announcements_target_check
  check (target in ('all', 'all_students', 'all_mentors', 'course_students', 'course_mentors'));

alter table public.announcements
  drop constraint if exists announcements_target_course_chk;
alter table public.announcements
  add constraint announcements_target_course_chk
  check (
    target is null
    or (target in ('all', 'all_students', 'all_mentors') and course_id is null)
    or (target in ('course_students', 'course_mentors') and course_id is not null)
  );

-- 2. Visibilitas: 'all' terlihat siswa dan mentor (admin/founder lewat
--    is_admin() untuk mode pantau pengelola di menu Pengumuman).
create or replace function public.announcement_visible(
  p_target text,
  p_scope text,
  p_course_id uuid
)
returns boolean
language sql
security definer
stable
as $$
  select
    public.is_admin()
    or (
      p_target is null and (
        p_scope = 'platform'
        or (p_scope = 'course' and p_course_id is not null and public.is_course_participant(p_course_id))
      )
    )
    or (p_target = 'all' and exists (
      select 1 from public.profiles where id = auth.uid() and role in ('siswa', 'mentor')
    ))
    or (p_target = 'all_students' and exists (
      select 1 from public.profiles where id = auth.uid() and role = 'siswa'
    ))
    or (p_target = 'all_mentors' and exists (
      select 1 from public.profiles where id = auth.uid() and role = 'mentor'
    ))
    or (p_target = 'course_students' and p_course_id is not null and exists (
      select 1 from public.enrollments where course_id = p_course_id and user_id = auth.uid()
    ))
    or (p_target = 'course_mentors' and p_course_id is not null and public.is_course_teacher(p_course_id));
$$;

grant execute on function public.announcement_visible(text, text, uuid) to authenticated;

-- 3. Notifikasi terbit: penerima 'all' = semua siswa + semua mentor.
--    Badan fungsi sama dengan 067, hanya cabang penerima ditambah 'all'.
create or replace function public.notify_announcement_published()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_title text;
  v_body text;
  v_data jsonb;
begin
  if NEW.status <> 'published' then
    return NEW;
  end if;
  if TG_OP = 'UPDATE' and OLD.status = 'published' then
    return NEW;
  end if;
  if NEW.publish_at is not null and NEW.publish_at > now() then
    return NEW;
  end if;

  v_title := 'Pengumuman: ' || NEW.title;
  v_body := left(coalesce(NEW.body, ''), 200);
  v_data := jsonb_build_object('announcement_id', NEW.id);

  for r in
    select p.id as user_id
    from public.profiles p
    left join public.notification_prefs np on np.user_id = p.id
    where p.id <> coalesce(NEW.created_by, '00000000-0000-0000-0000-000000000000'::uuid)
      and (
        (NEW.target is null and NEW.scope = 'platform' and p.role in ('siswa', 'mentor'))
        or (NEW.target is null and NEW.scope = 'course' and NEW.course_id is not null and exists (
          select 1 from public.enrollments e where e.course_id = NEW.course_id and e.user_id = p.id
        ))
        or (NEW.target = 'all' and p.role in ('siswa', 'mentor'))
        or (NEW.target = 'all_students' and p.role = 'siswa')
        or (NEW.target = 'all_mentors' and p.role = 'mentor')
        or (NEW.target = 'course_students' and NEW.course_id is not null and exists (
          select 1 from public.enrollments e where e.course_id = NEW.course_id and e.user_id = p.id
        ))
        or (NEW.target = 'course_mentors' and NEW.course_id is not null and (
          exists (select 1 from public.courses c where c.id = NEW.course_id and c.mentor_id = p.id)
          or exists (select 1 from public.course_teachers ct where ct.course_id = NEW.course_id and ct.user_id = p.id)
        ))
      )
      and (np.id is null or np.in_app is not false)
      and (
        np.id is null
        or np.categories is null
        or (jsonb_typeof(np.categories) = 'object' and (np.categories ->> 'pengumuman') is distinct from 'false')
        or (jsonb_typeof(np.categories) = 'array' and np.categories @> '"pengumuman"'::jsonb)
      )
  loop
    if not exists (
      select 1 from public.notifications n
      where n.user_id = r.user_id
        and n.kind = 'announcement_published'
        and n.data ->> 'announcement_id' = NEW.id::text
    ) then
      insert into public.notifications (user_id, kind, title, body, data)
      values (r.user_id, 'announcement_published', v_title, v_body, v_data);
    end if;
  end loop;

  return NEW;
end;
$$;
