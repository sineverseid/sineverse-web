-- 171: Remediasi temuan Critical/High Full Audit 19 Des 2026.
-- D2-1 bukti karya Muda di server, D2-2 kunci antar-lesson Muda,
-- D2-3 catatan perbaikan mentor wajib, T1 usia<->jenjang (SMA/SMK >=14),
-- T4 purge percakapan SINEBOT lewat retained_until (90 hari),
-- M-2 listing bucket foto publik ditutup untuk anon.
-- Idempotent: aman dijalankan ulang. Video ajar/referensi tidak disentuh,
-- data uji tidak dibersihkan.

begin;

-- ===========================================================================
-- D2-1) Bukti karya Sineas Muda wajib di server (tugas mingguan + praktik
-- akhir yang dinilai): file_url terisi ATAU tautan http(s) di catatan,
-- plus catatan proses >=10 karakter (praktik akhir kini ikut terjaga).
-- ===========================================================================
update public.assignments a
set evidence_kind = 'file_atau_tautan'
from public.lessons l
join public.modules m on m.id = l.module_id
join public.courses c on c.id = m.course_id
where a.lesson_id = l.id
  and a.counts_toward_grade
  and coalesce(a.kind, 'weekly') in ('weekly', 'final_practice')
  and coalesce(c.jenjang, '{}') && array['sma', 'smk']
  and not public.course_is_smp_pure(c.id)
  and a.evidence_kind <> 'file_atau_tautan';

create or replace function public.guard_muda_submission_evidence()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kind text;
  v_counts boolean;
  v_course uuid;
  v_evidence text;
begin
  if auth.uid() is null or coalesce(new.is_draft, false) then
    return new; -- seed/service role + draf, pola 152/157/162/163
  end if;
  select coalesce(a.kind, 'weekly'), a.counts_toward_grade, m.course_id,
         coalesce(a.evidence_kind, 'teks')
    into v_kind, v_counts, v_course, v_evidence
  from public.assignments a
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  where a.id = new.assignment_id;
  if not found or not v_counts
     or v_kind not in ('weekly', 'final_practice')
     or public.course_is_smp_pure(v_course)
     or v_evidence <> 'file_atau_tautan' then
    return new;
  end if;
  if char_length(btrim(coalesce(new.content, ''))) < 10 then
    raise exception 'Catatan proses wajib diisi. Ceritakan cara kamu membuat karya ini (minimal 10 karakter), lalu kirim lagi.';
  end if;
  if btrim(coalesce(new.file_url, '')) = ''
     and coalesce(new.content, '') !~* 'https?://' then
    raise exception 'Belum bisa dikirim. Lampirkan file karya, atau tulis tautan karyamu di catatan proses. Teks saja belum cukup.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_muda_submission_evidence on public.submissions;
create trigger trg_guard_muda_submission_evidence
  before insert or update of content, file_url, is_draft on public.submissions
  for each row execute function public.guard_muda_submission_evidence();

-- ===========================================================================
-- D2-2) Kunci antar-lesson Sineas Muda di server: lesson terbuka setelah
-- tugas mingguan dinilai semua lesson sebelumnya terkumpul bukan draf
-- (pola smp_lesson_unlocked migrasi 163). Lesson tanpa tugas dinilai
-- (mis. Selamat Datang) tidak mengunci. Hanya siswa yang kena kunci
-- berurutan (sineverse_lock_applies 157): mentor pengampu/admin/founder
-- mode pantau dan Sineas Cilik tidak dijaga di sini.
-- ===========================================================================
create or replace function public.muda_lesson_unlocked(p_user uuid, p_lesson uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when not public.sineverse_lock_applies(p_user, p_lesson) then true
    else not exists (
      select 1
      from public.lessons cur
      join public.modules cur_m on cur_m.id = cur.module_id
      join public.modules prev_m on prev_m.course_id = cur_m.course_id
      join public.lessons prev on prev.module_id = prev_m.id
      join public.assignments a on a.lesson_id = prev.id
      where cur.id = p_lesson
        and (prev_m.order_index, prev.order_index, prev.id)
            < (cur_m.order_index, cur.order_index, cur.id)
        and coalesce(a.kind, 'weekly') = 'weekly'
        and a.counts_toward_grade
        and not exists (
          select 1 from public.submissions s
          where s.assignment_id = a.id
            and s.user_id = p_user
            and coalesce(s.is_draft, false) = false
        )
    )
  end;
$$;

grant execute on function public.muda_lesson_unlocked(uuid, uuid) to authenticated;

create or replace function public.guard_muda_lesson_unlocked()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lesson uuid;
begin
  if auth.uid() is null then
    return new;
  end if;
  if tg_table_name = 'submissions' then
    if coalesce(new.is_draft, false) then
      return new;
    end if;
    select a.lesson_id into v_lesson
    from public.assignments a where a.id = new.assignment_id;
  elsif tg_table_name = 'quiz_attempts' then
    select q.lesson_id into v_lesson
    from public.quizzes q where q.id = new.quiz_id;
  elsif tg_table_name = 'questionnaire_responses' then
    select q.lesson_id into v_lesson
    from public.questionnaires q where q.id = new.questionnaire_id;
  elsif tg_table_name = 'lesson_progress' then
    if new.status not in ('in_progress', 'completed') then
      return new;
    end if;
    v_lesson := new.lesson_id;
  else
    v_lesson := new.lesson_id; -- discussions
  end if;
  if v_lesson is not null
     and not public.muda_lesson_unlocked(new.user_id, v_lesson) then
    raise exception 'Pertemuan ini terkunci. Kumpulkan dulu tugas pertemuan sebelumnya.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_muda_progress_171 on public.lesson_progress;
create trigger trg_guard_muda_progress_171
  before insert or update of status on public.lesson_progress
  for each row execute function public.guard_muda_lesson_unlocked();

drop trigger if exists trg_guard_muda_submission_171 on public.submissions;
create trigger trg_guard_muda_submission_171
  before insert on public.submissions
  for each row execute function public.guard_muda_lesson_unlocked();

drop trigger if exists trg_guard_muda_discussion_171 on public.discussions;
create trigger trg_guard_muda_discussion_171
  before insert on public.discussions
  for each row execute function public.guard_muda_lesson_unlocked();

drop trigger if exists trg_guard_muda_quiz_171 on public.quiz_attempts;
create trigger trg_guard_muda_quiz_171
  before insert on public.quiz_attempts
  for each row execute function public.guard_muda_lesson_unlocked();

drop trigger if exists trg_guard_muda_questionnaire_171 on public.questionnaire_responses;
create trigger trg_guard_muda_questionnaire_171
  before insert on public.questionnaire_responses
  for each row execute function public.guard_muda_lesson_unlocked();

-- ===========================================================================
-- D2-3) Catatan perbaikan mentor wajib di server: skor baru/berubah oleh
-- penilai (bukan pemilik submission) wajib feedback >=10 karakter.
-- Koreksi nilai (skor lama sudah ada lalu berubah) dicatat ke audit_log.
-- ===========================================================================
create or replace function public.guard_submission_feedback_171()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or auth.uid() = old.user_id then
    return new;
  end if;
  if new.score is not null
     and (old.score is null or new.score is distinct from old.score)
     and char_length(btrim(coalesce(new.feedback, ''))) < 10 then
    raise exception 'Catatan perbaikan wajib diisi (minimal 10 karakter) sebelum nilai disimpan.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_submission_feedback_171 on public.submissions;
create trigger trg_guard_submission_feedback_171
  before update on public.submissions
  for each row execute function public.guard_submission_feedback_171();

create or replace function public.audit_submission_score_correction_171()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.score is not null and new.score is distinct from old.score then
    insert into public.audit_log (actor_id, action, target_type, target_id, detail)
    values (
      auth.uid(),
      'submission_score_correction',
      'submission',
      new.id,
      jsonb_build_object(
        'assignment_id', new.assignment_id,
        'student_id', new.user_id,
        'old_score', old.score,
        'new_score', new.score
      )
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_audit_submission_score_171 on public.submissions;
create trigger trg_audit_submission_score_171
  after update of score on public.submissions
  for each row execute function public.audit_submission_score_correction_171();

-- ===========================================================================
-- T1) Usia <-> jenjang konsisten di server (lanjutan 165): semua siswa
-- >=12, SMP <18, dan kini SMA/SMK >=14 — anak 12-13 tidak bisa memilih
-- SMA/SMK untuk melewati gerbang persetujuan orang tua Sineas Cilik.
-- Batas atas SMP tetap <18 (siswa SMP yang terlambat sekolah tidak
-- dikunci keluar); jenjang murni self-declared tetap trade-off sadar.
-- ===========================================================================
create or replace function public.enforce_smp_min_age()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from 'siswa' then
    return new;
  end if;
  if tg_op = 'UPDATE'
     and new.role is not distinct from old.role
     and new.birth_date is not distinct from old.birth_date
     and new.jenjang is not distinct from old.jenjang then
    return new;
  end if;
  if new.birth_date is null then
    raise exception 'Tanggal lahir wajib diisi untuk akun siswa.';
  end if;
  if new.birth_date > (current_date - interval '12 years')::date then
    raise exception 'SINEVERSE untuk usia 12 tahun ke atas.';
  end if;
  if new.jenjang = 'smp'
     and new.birth_date <= (current_date - interval '18 years')::date then
    raise exception 'Jalur Sineas Cilik (SMP) untuk usia di bawah 18 tahun. Hubungi admin bila jenjangmu keliru.';
  end if;
  if new.jenjang in ('sma', 'smk')
     and new.birth_date > (current_date - interval '14 years')::date then
    raise exception 'Jalur Sineas Muda (SMA/SMK) untuk usia 14 tahun ke atas. Usia 12-13 tahun daftar lewat Sineas Cilik (SMP) dengan izin orang tua.';
  end if;
  return new;
end;
$$;

-- ===========================================================================
-- T4) Purge percakapan SINEBOT yang lewat retained_until (90 hari):
-- fungsi + cron harian 00:30 WIB (17:30 UTC). Penghapusan akun atas
-- permintaan (30 hari) dan akun tidak aktif 24 bulan tetap prosedur
-- manual tercatat — tidak diotomatiskan tanpa keputusan Founder.
-- ===========================================================================
create or replace function public.purge_expired_ai_conversations()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_n integer;
begin
  delete from public.ai_messages m
  using public.ai_conversations c
  where m.conversation_id = c.id
    and c.retained_until is not null
    and c.retained_until < now();
  delete from public.ai_conversations
  where retained_until is not null and retained_until < now();
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

revoke all on function public.purge_expired_ai_conversations() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'sinebot-retention-purge-daily') then
      perform cron.unschedule('sinebot-retention-purge-daily');
    end if;
    perform cron.schedule(
      'sinebot-retention-purge-daily',
      '30 17 * * *',
      'select public.purge_expired_ai_conversations();'
    );
  end if;
end $$;

-- ===========================================================================
-- M-2) Listing bucket foto publik ditutup: anon tidak bisa lagi
-- mengenumerasi folder UUID/foto pelajar. Akses file langsung lewat URL
-- publik bucket tetap jalan (tidak butuh policy SELECT). Pengguna login
-- hanya bisa me-list folder miliknya sendiri (admin semua).
-- ===========================================================================
drop policy if exists profile_photos_select_public on storage.objects;
create policy profile_photos_select_own on storage.objects
  for select to authenticated
  using (
    bucket_id = 'profile-photos'
    and ((storage.foldername(name))[1] = (auth.uid())::text or public.is_admin())
  );

drop policy if exists community_avatars_select_public on storage.objects;
create policy community_avatars_select_own on storage.objects
  for select to authenticated
  using (
    bucket_id = 'community-avatars'
    and ((storage.foldername(name))[1] = (auth.uid())::text or public.is_admin())
  );

drop policy if exists film_posters_select_public on storage.objects;
create policy film_posters_select_own on storage.objects
  for select to authenticated
  using (
    bucket_id = 'film-posters'
    and ((storage.foldername(name))[1] = (auth.uid())::text or public.is_admin())
  );

commit;
