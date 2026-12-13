-- 119: Founder hanya memantau (13 Des 2026).
-- Founder tidak boleh mengikuti kursus / aksi peserta lain:
-- enroll, daftar tunggu, progres, tugas, kuis, ujian, kuesioner,
-- gabung komunitas/proyek/klub/sekolah, posting sebagai peserta,
-- kirim karya, daftar acara, booking jam kantor, lamaran mentor, dll.
-- Pratinjau kursus & pelajaran tetap boleh (can_read_course).
-- Keputusan Founder (founder_decide) tetap jalan: trigger hanya
-- menolak bila baris peserta itu milik Founder sendiri, bukan bila
-- Founder menyetujui baris milik orang lain.

create or replace function public.can_read_course(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() or public.is_founder() or public.is_mentor() or exists (
    select 1 from public.courses c
    where c.id = p_course_id
      and (
        exists (
          select 1 from public.enrollments e
          where e.course_id = c.id and e.user_id = auth.uid()
        )
        or (
          public.smp_account_active()
          and case
            when public.current_profile_jenjang() is null
              then c.jenjang && array['sma', 'smk']
            else c.jenjang @> array[public.current_profile_jenjang()]
          end
        )
      )
  );
$$;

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
    'uploaded_by', 'submitted_by', 'requester_id', 'invitee_id'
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
    'enrollments', 'waitlist', 'lesson_progress', 'submissions',
    'submission_files', 'quiz_attempts', 'exam_attempts',
    'questionnaire_responses', 'community_members', 'community_posts',
    'community_post_replies', 'community_post_reactions',
    'community_proposals', 'projects', 'project_members',
    'project_join_requests', 'project_chat_messages',
    'project_chat_reactions', 'project_tasks', 'project_updates',
    'project_files', 'project_milestones', 'club_members',
    'school_members', 'event_registrations', 'office_hour_bookings',
    'films', 'film_reviews', 'final_projects', 'final_project_members',
    'final_project_tasks', 'final_project_files',
    'competition_submissions', 'discussions', 'discussion_reactions',
    'library_bookmarks', 'portfolio_items', 'mentor_applications',
    'course_claims', 'certificates', 'smp_badge_awards',
    'recommendations_dismissed'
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
