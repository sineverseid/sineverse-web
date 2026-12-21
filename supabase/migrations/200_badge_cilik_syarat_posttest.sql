-- Migrasi 200: syarat badge Sineas Cilik disamakan di server.
-- Audit 21 Des 2026 menemukan sync_smp_badge_awards (migrasi 111)
-- hanya menghitung tugas terkumpul, padahal syarat badge modul yang
-- tampil ke siswa (dan keputusan Arif 21 Des) adalah: semua tugas
-- modul terkumpul DAN Posttest tiap pertemuan modul dikerjakan.
-- Akibatnya award resmi + email orang tua + perayaan bisa terbit
-- sebelum Posttest selesai. Migrasi ini:
--   1. badge modul mensyaratkan Posttest (cilik_quiz_scores
--      kind='akhir') tiap pertemuan modul itu;
--   2. draf tugas (is_draft) tidak dihitung terkumpul;
--   3. tanggal diraih = waktu syarat terakhir terpenuhi.
-- Badge Film Pertamaku Selesai tetap: film akhir (final_practice)
-- terkumpul bukan draf. Rubrik mentor, Pretest, dan forum bukan
-- syarat badge. Award lama tidak dicabut.

create or replace function public.sync_smp_badge_awards(p_course_id uuid)
returns table (
  badge_key text,
  earned_at timestamptz,
  celebrated_at timestamptz,
  is_new boolean
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_student uuid := auth.uid();
  v_course_title text;
  v_guardian_email text;
  r record;
  v_award_id uuid;
  v_log_id uuid;
  v_label text;
begin
  if v_student is null then
    raise exception 'Harus masuk dulu.';
  end if;

  select c.title into v_course_title
  from public.courses c
  where c.id = p_course_id and 'smp' = any(c.jenjang);
  if v_course_title is null then
    raise exception 'Kursus SMP tidak ditemukan.';
  end if;

  if not exists (
    select 1 from public.enrollments e
    where e.course_id = p_course_id and e.user_id = v_student
  ) then
    raise exception 'Kamu belum terdaftar di kursus ini.';
  end if;

  select pc.guardian_email into v_guardian_email
  from public.parent_consents pc
  where pc.student_id = v_student
    and pc.scope = 'akun'
    and pc.status = 'disetujui'
  order by pc.decided_at desc nulls last
  limit 1;

  for r in
    with module_badges as (
      select
        case m.order_index
          when 1 then 'mata-film'
          when 2 then 'penulis-cerita'
          when 3 then 'juru-kamera-hp'
          when 4 then 'penyunting-hebat'
          when 5 then 'pembuat-film'
        end as bkey,
        count(distinct a.id) as total,
        count(distinct a.id) filter (where s.id is not null) as done,
        count(distinct l.id) as quiz_total,
        count(distinct l.id) filter (where q.lesson_id is not null) as quiz_done,
        greatest(max(s.submitted_at), max(q.updated_at)) as last_done
      from public.modules m
      join public.lessons l on l.module_id = m.id
      left join public.assignments a on a.lesson_id = l.id
      left join public.submissions s
        on s.assignment_id = a.id and s.user_id = v_student
        and coalesce(s.is_draft, false) = false
      left join public.cilik_quiz_scores q
        on q.lesson_id = l.id and q.user_id = v_student and q.kind = 'akhir'
      where m.course_id = p_course_id
        and m.order_index between 1 and 5
      group by m.order_index
    ),
    final_badge as (
      select
        'film-pertamaku-selesai' as bkey,
        count(distinct a.id) as total,
        count(distinct a.id) filter (where s.id is not null) as done,
        0 as quiz_total,
        0 as quiz_done,
        max(s.submitted_at) as last_done
      from public.assignments a
      join public.lessons l on l.id = a.lesson_id
      join public.modules m on m.id = l.module_id
      left join public.submissions s
        on s.assignment_id = a.id and s.user_id = v_student
        and coalesce(s.is_draft, false) = false
      where m.course_id = p_course_id
        and a.kind = 'final_practice'
    )
    select bkey, last_done
    from (
      select * from module_badges
      union all
      select * from final_badge
    ) all_badges
    where bkey is not null and total > 0 and done >= total
      and quiz_done >= quiz_total
  loop
    insert into public.smp_badge_awards (student_id, course_id, badge_key, earned_at)
    values (v_student, p_course_id, r.bkey, coalesce(r.last_done, now()))
    on conflict (student_id, course_id, badge_key) do nothing
    returning id into v_award_id;

    if v_award_id is not null then
      v_label := case r.bkey
        when 'mata-film' then 'Mata Film'
        when 'penulis-cerita' then 'Penulis Cerita'
        when 'juru-kamera-hp' then 'Juru Kamera HP'
        when 'penyunting-hebat' then 'Penyunting Hebat'
        when 'pembuat-film' then 'Pembuat Film'
        when 'film-pertamaku-selesai' then 'Film Pertamaku Selesai'
        else r.bkey
      end;

      if v_guardian_email is null or btrim(v_guardian_email) = '' then
        update public.smp_badge_awards
        set parent_email_status = 'tanpa_email'
        where id = v_award_id;
      else
        insert into public.email_logs (
          user_id, event, template_key, recipient_email, status, metadata
        ) values (
          v_student,
          'smp_badge_' || r.bkey || '_' || p_course_id::text,
          'smp_badge_parent',
          lower(btrim(v_guardian_email)),
          'queued',
          jsonb_build_object(
            'award_id', v_award_id,
            'badge_key', r.bkey,
            'badge_label', v_label,
            'course_title', v_course_title
          )
        )
        on conflict (user_id, event) do nothing
        returning id into v_log_id;

        if v_log_id is not null then
          update public.smp_badge_awards
          set parent_email_status = 'terantre'
          where id = v_award_id;
          perform public.notify_badge_parent_email_queued(v_log_id);
        end if;
      end if;
    end if;
    v_award_id := null;
    v_log_id := null;
  end loop;

  return query
    select a.badge_key, a.earned_at, a.celebrated_at,
           (a.celebrated_at is null) as is_new
    from public.smp_badge_awards a
    where a.student_id = v_student and a.course_id = p_course_id
    order by a.earned_at;
end;
$$;

revoke all on function public.sync_smp_badge_awards(uuid) from public, anon;
grant execute on function public.sync_smp_badge_awards(uuid) to authenticated;
