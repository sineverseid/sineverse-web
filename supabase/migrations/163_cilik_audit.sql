-- 163: Audit Sineas Cilik (19 Des 2026) — penegakan server model
-- film solo tanpa DM. Frontend pasangan migrasi ini menutup menu/rute
-- yang sama; migrasi ini yang menegakkan di server:
-- 1. Pencari Kru / proyek kelompok / chat proyek tertutup untuk siswa
--    SMP (policy RESTRICTIVE + is_open_to_crew dipaksa false).
-- 2. Persetujuan orang tua tidak bisa dilewati lewat enrollment lama:
--    cabang enrollment di can_read_course + policy courses kini juga
--    mensyaratkan smp_account_active(). Anak tidak bisa menyetujui
--    dirinya: email wali != email akun siswa, dan decide/revoke
--    ditolak bila pemanggil adalah siswa itu sendiri.
-- 3. Kunci berurutan 12 pertemuan ditegakkan server (trigger
--    submissions + lesson_progress + discussions): pertemuan hanya
--    terbuka setelah tugas SEMUA pertemuan sebelumnya terkumpul
--    (bukan draf). Sekalian gerbang consent pada submissions.
-- 4. Ulasan/rating bintang dewasa pada karya anak dihapus +
--    ditolak server; rating mentor oleh siswa SMP ditolak + dihapus.
-- 5. Tugas foto/video Sineas Cilik tidak bisa teks saja
--    (assignments.evidence_kind + trigger submissions).
-- 6. SINEBOT KB tersaring jenjang (audience_jenjang + RLS +
--    search_sinebot_kb p_jenjang).
-- 7. Benda Wajib punya sumber data: tabel smp_benda_wajib
--    (diumumkan admin/mentor pengampu, dibaca siswa terdaftar yang
--    izinnya aktif). Tidak ada benda karangan yang di-seed.
--
-- Idempotent sebisa mungkin: create or replace / drop policy if
-- exists / add column if not exists. Insert tanpa sesi (auth.uid()
-- null, seed/service role) pada trigger belajar dilewati, pola yang
-- sama dengan migrasi 152/157.

begin;

-- ---------------------------------------------------------------------------
-- 0. Helper
-- ---------------------------------------------------------------------------

-- Kursus Sineas Cilik murni (cermin isSmpCourse frontend).
create or replace function public.course_is_smp_pure(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.courses c
    where c.id = p_course_id
      and coalesce(c.jenjang, '{}'::text[]) @> array['smp']::text[]
      and not (coalesce(c.jenjang, '{}'::text[]) && array['sma', 'smk']::text[])
  );
$$;

-- Pertemuan SMP ini sudah terbuka untuk siswa ini? Terbuka bila bukan
-- kursus SMP murni, atau tugas semua pertemuan sebelumnya (urutan
-- modul lalu pertemuan) sudah terkumpul bukan draf. Pertemuan tanpa
-- tugas tidak mengunci.
create or replace function public.smp_lesson_unlocked(p_user uuid, p_lesson uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when not exists (
      select 1
      from public.lessons l
      join public.modules m on m.id = l.module_id
      where l.id = p_lesson and public.course_is_smp_pure(m.course_id)
    ) then true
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
        and not exists (
          select 1 from public.submissions s
          where s.assignment_id = a.id
            and s.user_id = p_user
            and coalesce(s.is_draft, false) = false
        )
    )
  end;
$$;

grant execute on function public.course_is_smp_pure(uuid) to authenticated;
grant execute on function public.smp_lesson_unlocked(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 1. Consent: anak tidak menyetujui dirinya + enrollment bukan jalan pintas
-- ---------------------------------------------------------------------------

-- request_parent_consent: sama seperti migrasi 091, ditambah penolakan
-- email wali yang sama dengan email akun siswa (profil maupun auth)
-- dan nomor HP wali yang sama dengan nomor HP siswa.
create or replace function public.request_parent_consent(
  p_student_id uuid,
  p_scope text,
  p_guardian_name text,
  p_guardian_relation text,
  p_guardian_email text,
  p_guardian_phone text default null,
  p_film_id uuid default null,
  p_all_children_consented boolean default false,
  p_policy_version text default '2026-12-12'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_status text;
  v_student_email text;
  v_student_phone text;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;
  if auth.uid() <> p_student_id and not public.is_admin() then
    raise exception 'Hanya siswa pemilik akun atau admin yang bisa meminta persetujuan.';
  end if;
  if p_scope not in ('akun', 'tampil_publik') then
    raise exception 'Cakupan persetujuan tidak dikenal.';
  end if;
  if btrim(coalesce(p_guardian_name, '')) = ''
     or btrim(coalesce(p_guardian_relation, '')) = ''
     or position('@' in coalesce(p_guardian_email, '')) = 0 then
    raise exception 'Nama, hubungan, dan email orang tua/wali wajib diisi dengan benar.';
  end if;

  select lower(btrim(coalesce(p.email, ''))), p.phone
    into v_student_email, v_student_phone
  from public.profiles p where p.id = p_student_id;
  if lower(btrim(p_guardian_email)) = v_student_email
     or exists (
       select 1 from auth.users u
       where u.id = p_student_id
         and lower(btrim(coalesce(u.email, ''))) = lower(btrim(p_guardian_email))
     ) then
    raise exception 'Email orang tua/wali harus berbeda dari email akun siswa. Persetujuan tidak boleh diberikan oleh siswa sendiri.';
  end if;
  if nullif(btrim(coalesce(p_guardian_phone, '')), '') is not null
     and nullif(btrim(coalesce(v_student_phone, '')), '') is not null
     and regexp_replace(p_guardian_phone, '\D', '', 'g')
         = regexp_replace(v_student_phone, '\D', '', 'g') then
    raise exception 'Nomor HP orang tua/wali harus berbeda dari nomor HP siswa.';
  end if;

  if p_scope = 'tampil_publik' then
    if p_film_id is null or not p_all_children_consented then
      raise exception 'Izin tampil publik butuh karya dan pernyataan semua anak yang muncul sudah berizin.';
    end if;
    if not exists (
      select 1 from public.films
      where id = p_film_id and owner_id = p_student_id
    ) then
      raise exception 'Karya tidak ditemukan atau bukan milik siswa ini.';
    end if;
  end if;

  select id, status into v_id, v_status
  from public.parent_consents
  where student_id = p_student_id
    and scope = p_scope
    and (p_scope = 'akun' or film_id = p_film_id)
    and status in ('menunggu', 'disetujui')
  order by requested_at desc
  limit 1;

  if v_id is not null and v_status = 'disetujui' then
    return v_id;
  end if;

  if v_id is null then
    insert into public.parent_consents (
      student_id, film_id, scope, guardian_name, guardian_relation,
      guardian_email, guardian_phone, policy_version,
      all_children_consented, student_opt_in_at, created_by
    ) values (
      p_student_id, p_film_id, p_scope, btrim(p_guardian_name),
      btrim(p_guardian_relation), lower(btrim(p_guardian_email)),
      nullif(btrim(coalesce(p_guardian_phone, '')), ''),
      coalesce(nullif(btrim(coalesce(p_policy_version, '')), ''), '2026-12-12'),
      p_all_children_consented, now(), auth.uid()
    )
    returning id into v_id;
  else
    update public.parent_consents
    set guardian_name = btrim(p_guardian_name),
        guardian_relation = btrim(p_guardian_relation),
        guardian_email = lower(btrim(p_guardian_email)),
        guardian_phone = nullif(btrim(coalesce(p_guardian_phone, '')), ''),
        policy_version = coalesce(nullif(btrim(coalesce(p_policy_version, '')), ''), policy_version),
        all_children_consented = p_all_children_consented,
        student_opt_in_at = now(),
        requested_at = now(),
        email_status = 'belum_dikirim',
        email_error = null,
        updated_at = now()
    where id = v_id;
  end if;

  insert into public.parent_consent_events (consent_id, event, actor_id)
  values (v_id, 'diminta', auth.uid());
  return v_id;
end;
$$;

grant execute on function public.request_parent_consent(uuid, text, text, text, text, text, uuid, boolean, text)
  to authenticated;

-- decide_parent_consent: sama seperti migrasi 128, ditambah penolakan
-- bila pemanggil login sebagai siswa pemilik consent itu sendiri, dan
-- penolakan baris lama yang email walinya sama dengan email siswa.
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
  if auth.uid() is not null and auth.uid() = v_row.student_id then
    raise exception 'Persetujuan hanya boleh diputuskan orang tua/wali, bukan siswa sendiri. Minta orang tua/walimu membuka tautan ini.';
  end if;
  if exists (
    select 1 from public.profiles p
    where p.id = v_row.student_id
      and lower(btrim(coalesce(p.email, ''))) = lower(btrim(v_row.guardian_email))
  ) or exists (
    select 1 from auth.users u
    where u.id = v_row.student_id
      and lower(btrim(coalesce(u.email, ''))) = lower(btrim(v_row.guardian_email))
  ) then
    raise exception 'Email orang tua/wali sama dengan email akun siswa. Minta persetujuan baru dengan email orang tua/wali yang berbeda.';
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

-- revoke lewat tautan: siswa pemilik tidak memakai tautan orang tua.
create or replace function public.revoke_parent_consent_by_token(p_token text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.parent_consents%rowtype;
begin
  select * into v_row
  from public.parent_consents
  where token_hash = public.consent_token_hash(p_token)
  for update;
  if not found then
    raise exception 'Tautan persetujuan tidak ditemukan.';
  end if;
  if auth.uid() is not null and auth.uid() = v_row.student_id then
    raise exception 'Tautan ini hanya untuk orang tua/wali.';
  end if;
  if v_row.manage_expires_at is null or v_row.manage_expires_at <= now() then
    raise exception 'Tautan pengelolaan persetujuan sudah kedaluwarsa. Hubungi pengelola SINEVERSE.';
  end if;
  if v_row.status = 'dicabut' then
    return 'dicabut';
  end if;
  update public.parent_consents
  set status = 'dicabut', revoked_at = now(), updated_at = now()
  where id = v_row.id;
  insert into public.parent_consent_events (consent_id, event)
  values (v_row.id, 'dicabut_orang_tua');
  return 'dicabut';
end;
$$;

grant execute on function public.revoke_parent_consent_by_token(text) to anon, authenticated;

-- Enrollment lama bukan jalan pintas consent: cabang enrollment di
-- can_read_course (versi migrasi 128) + policy courses kini juga
-- mensyaratkan smp_account_active() — true untuk bukan SMP, jadi
-- alur Sineas Muda/mentor/admin tidak berubah. Consent dicabut =
-- isi kursus tertutup lagi walau baris enrollment masih ada.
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
    or (
      public.smp_account_active()
      and exists (
        select 1 from public.enrollments e
        where e.course_id = p_course_id and e.user_id = auth.uid()
      )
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
        (
          public.smp_account_active()
          and exists (
            select 1 from public.enrollments e
            where e.course_id = courses.id and e.user_id = auth.uid()
          )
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

-- ---------------------------------------------------------------------------
-- 2. Bukti tugas Sineas Cilik + kunci 12 pertemuan + gerbang consent
-- ---------------------------------------------------------------------------

alter table public.assignments
  add column if not exists evidence_kind text not null default 'teks'
  check (evidence_kind in ('teks', 'foto', 'video', 'foto_atau_video', 'file_atau_tautan'));

comment on column public.assignments.evidence_kind is
  'Bukti yang wajib dikumpulkan (migrasi 163). Tugas foto/video Sineas Cilik tidak bisa dikumpulkan teks saja; ditegakkan trigger guard_smp_submission.';

-- Penanda sesuai perintah tugas kurikulum Sineas Cilik yang sudah ada
-- (migrasi 092 + 137): foto P1/P4/P5, foto-atau-video P6/P11,
-- video P7/P8/P9, film file-atau-tautan P12. P2 (foto/tulisan),
-- P3 (ide), P10 (rencana) tetap teks.
update public.assignments set evidence_kind = 'foto'
where id in (
  '43000000-0000-4000-8000-000000000b01',
  '43000000-0000-4000-8000-000000000b04',
  '43000000-0000-4000-8000-000000000b05'
);
update public.assignments set evidence_kind = 'foto_atau_video'
where id in (
  '43000000-0000-4000-8000-000000000b06',
  '43000000-0000-4000-8000-000000000b11'
);
update public.assignments set evidence_kind = 'video'
where id in (
  '43000000-0000-4000-8000-000000000b07',
  '43000000-0000-4000-8000-000000000b08',
  '43000000-0000-4000-8000-000000000b09'
);
update public.assignments set evidence_kind = 'file_atau_tautan'
where id = '44000000-0000-4000-8000-000000000b12';

-- Satu trigger submissions untuk jalur Sineas Cilik: consent aktif,
-- pertemuan terbuka (kunci kumulatif), bukti foto/video. Hanya
-- berlaku bila pengumpul siswa SMP pada kursus SMP murni; pengiriman
-- Sineas Muda tidak disentuh. Draf (is_draft) tidak dijaga bukti/
-- kunci — draf bukan pengumpulan; gerbang berlaku saat terkumpul.
create or replace function public.guard_smp_submission()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lesson uuid;
  v_course uuid;
  v_kind text;
  v_url text := coalesce(new.file_url, '');
begin
  if auth.uid() is null or coalesce(new.is_draft, false) then
    return new;
  end if;
  select a.lesson_id, m.course_id, coalesce(a.evidence_kind, 'teks')
    into v_lesson, v_course, v_kind
  from public.assignments a
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  where a.id = new.assignment_id;
  if not found or not public.course_is_smp_pure(v_course) then
    return new;
  end if;
  if not public.is_smp_student(new.user_id) then
    return new;
  end if;
  if not public.has_parent_consent(new.user_id, 'akun') then
    raise exception 'Akun Sineas Cilik aktif setelah izin orang tua/wali disetujui.';
  end if;
  if not public.smp_lesson_unlocked(new.user_id, v_lesson) then
    raise exception 'Pertemuan ini terkunci. Kumpulkan dulu tugas pertemuan sebelumnya.';
  end if;
  if v_kind = 'foto'
     and v_url !~* '\.(jpe?g|png|webp|heic|heif)(\?.*)?$' then
    raise exception 'Tugas ini meminta foto. Lampirkan file fotonya, teks saja belum cukup.';
  end if;
  if v_kind = 'video'
     and v_url !~* '\.(mp4|mov|webm|m4v|3gp)(\?.*)?$' then
    raise exception 'Tugas ini meminta video. Lampirkan file videonya, teks saja belum cukup.';
  end if;
  if v_kind = 'foto_atau_video'
     and v_url !~* '\.(jpe?g|png|webp|heic|heif|mp4|mov|webm|m4v|3gp)(\?.*)?$' then
    raise exception 'Tugas ini meminta foto atau klip video. Lampirkan filenya, teks saja belum cukup.';
  end if;
  if v_kind = 'file_atau_tautan'
     and btrim(v_url) = ''
     and coalesce(new.content, '') !~* 'https?://' then
    raise exception 'Lampirkan file filmmu atau tulis tautan filmnya. Teks saja belum cukup.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_smp_submission on public.submissions;
create trigger trg_guard_smp_submission
  before insert on public.submissions
  for each row execute function public.guard_smp_submission();

-- Menandai materi mulai/selesai juga mengikuti kunci + consent untuk
-- siswa SMP (jalan pintas tautan langsung tidak membuka pertemuan).
create or replace function public.guard_smp_lesson_progress()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if public.is_smp_student(new.user_id)
     and public.lesson_is_smp(new.lesson_id) then
    if not public.has_parent_consent(new.user_id, 'akun') then
      raise exception 'Akun Sineas Cilik aktif setelah izin orang tua/wali disetujui.';
    end if;
    if not public.smp_lesson_unlocked(new.user_id, new.lesson_id) then
      raise exception 'Pertemuan ini terkunci. Kumpulkan dulu tugas pertemuan sebelumnya.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_smp_lesson_progress on public.lesson_progress;
create trigger trg_guard_smp_lesson_progress
  before insert or update of status on public.lesson_progress
  for each row execute function public.guard_smp_lesson_progress();

-- Diskusi pertemuan SMP mengikuti kunci yang sama.
create or replace function public.guard_smp_discussion()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if public.is_smp_student(new.user_id)
     and public.lesson_is_smp(new.lesson_id)
     and not public.smp_lesson_unlocked(new.user_id, new.lesson_id) then
    raise exception 'Pertemuan ini terkunci. Kumpulkan dulu tugas pertemuan sebelumnya.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_smp_discussion on public.discussions;
create trigger trg_guard_smp_discussion
  before insert on public.discussions
  for each row execute function public.guard_smp_discussion();

-- ---------------------------------------------------------------------------
-- 3. Pencari Kru / proyek kelompok / chat proyek tertutup untuk SMP
--    Policy RESTRICTIVE: di-AND-kan dengan policy permisif yang ada,
--    jadi tidak ada jalur insert/update/select lama yang lolos.
--    Admin/mentor moderator tetap bisa MEMBACA untuk pengawasan;
--    tidak ada yang bisa membuat/mengundang/memasukkan siswa SMP.
-- ---------------------------------------------------------------------------

update public.profiles
set is_open_to_crew = false
where role = 'siswa' and jenjang = 'smp' and is_open_to_crew;

create or replace function public.guard_smp_open_to_crew()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role = 'siswa' and new.jenjang = 'smp' then
    new.is_open_to_crew := false;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_smp_open_to_crew on public.profiles;
create trigger trg_guard_smp_open_to_crew
  before insert or update of is_open_to_crew, jenjang, role on public.profiles
  for each row execute function public.guard_smp_open_to_crew();

-- Proyek kelompok
drop policy if exists projects_no_smp_write on public.projects;
create policy projects_no_smp_write on public.projects
  as restrictive for insert to authenticated
  with check (
    not public.is_smp_student()
    and not public.is_smp_student(owner_id)
  );
drop policy if exists projects_no_smp_update on public.projects;
create policy projects_no_smp_update on public.projects
  as restrictive for update to authenticated
  using (not public.is_smp_student())
  with check (not public.is_smp_student(owner_id));
drop policy if exists projects_no_smp_select on public.projects;
create policy projects_no_smp_select on public.projects
  as restrictive for select to authenticated
  using (
    not public.is_smp_student()
    or public.is_admin()
    or public.can_moderate_smp()
  );

-- Anggota proyek: siswa SMP tidak bisa dimasukkan siapa pun.
drop policy if exists project_members_no_smp_write on public.project_members;
create policy project_members_no_smp_write on public.project_members
  as restrictive for insert to authenticated
  with check (
    not public.is_smp_student()
    and not public.is_smp_student(user_id)
  );
drop policy if exists project_members_no_smp_select on public.project_members;
create policy project_members_no_smp_select on public.project_members
  as restrictive for select to authenticated
  using (
    not public.is_smp_student()
    or public.is_admin()
    or public.can_moderate_smp()
  );

-- Undangan + permintaan gabung
drop policy if exists project_invites_no_smp_write on public.project_invites;
create policy project_invites_no_smp_write on public.project_invites
  as restrictive for insert to authenticated
  with check (
    not public.is_smp_student()
    and not public.is_smp_student(invitee_id)
    and not public.is_smp_student(inviter_id)
  );
drop policy if exists project_invites_no_smp_select on public.project_invites;
create policy project_invites_no_smp_select on public.project_invites
  as restrictive for select to authenticated
  using (
    not public.is_smp_student()
    or public.is_admin()
    or public.can_moderate_smp()
  );
drop policy if exists project_join_requests_no_smp_write on public.project_join_requests;
create policy project_join_requests_no_smp_write on public.project_join_requests
  as restrictive for insert to authenticated
  with check (
    not public.is_smp_student()
    and not public.is_smp_student(user_id)
  );

-- Chat proyek (pesan, reaksi, tanda baca): tanpa DM/chat kelompok
-- untuk anak; moderator tetap membaca untuk pengawasan.
drop policy if exists project_chat_no_smp_write on public.project_chat_messages;
create policy project_chat_no_smp_write on public.project_chat_messages
  as restrictive for insert to authenticated
  with check (
    not public.is_smp_student()
    and not public.is_smp_student(sender_id)
  );
drop policy if exists project_chat_no_smp_select on public.project_chat_messages;
create policy project_chat_no_smp_select on public.project_chat_messages
  as restrictive for select to authenticated
  using (
    not public.is_smp_student()
    or public.is_admin()
    or public.can_moderate_smp()
  );
drop policy if exists project_chat_reactions_no_smp_write on public.project_chat_reactions;
create policy project_chat_reactions_no_smp_write on public.project_chat_reactions
  as restrictive for insert to authenticated
  with check (
    not public.is_smp_student()
    and not public.is_smp_student(user_id)
  );
drop policy if exists project_chat_reads_no_smp_write on public.project_chat_reads;
create policy project_chat_reads_no_smp_write on public.project_chat_reads
  as restrictive for insert to authenticated
  with check (
    not public.is_smp_student()
    and not public.is_smp_student(user_id)
  );
drop policy if exists project_chat_reads_no_smp_update on public.project_chat_reads;
create policy project_chat_reads_no_smp_update on public.project_chat_reads
  as restrictive for update to authenticated
  using (not public.is_smp_student())
  with check (not public.is_smp_student(user_id));

-- Artefak proyek kelompok lain (milestone/tugas/file/update)
drop policy if exists project_milestones_no_smp_write on public.project_milestones;
create policy project_milestones_no_smp_write on public.project_milestones
  as restrictive for insert to authenticated
  with check (not public.is_smp_student());
drop policy if exists project_tasks_no_smp_write on public.project_tasks;
create policy project_tasks_no_smp_write on public.project_tasks
  as restrictive for insert to authenticated
  with check (
    not public.is_smp_student()
    and (assignee_id is null or not public.is_smp_student(assignee_id))
  );
drop policy if exists project_files_no_smp_write on public.project_files;
create policy project_files_no_smp_write on public.project_files
  as restrictive for insert to authenticated
  with check (not public.is_smp_student());
drop policy if exists project_updates_no_smp_write on public.project_updates;
create policy project_updates_no_smp_write on public.project_updates
  as restrictive for insert to authenticated
  with check (
    not public.is_smp_student()
    and not public.is_smp_student(user_id)
  );

-- ---------------------------------------------------------------------------
-- 4. Ulasan/rating bintang pada karya anak + rating mentor oleh anak
-- ---------------------------------------------------------------------------

-- Hapus ulasan yang sudah terlanjur ada pada karya Sineas Cilik.
delete from public.film_reviews r
using public.films f
where f.id = r.film_id
  and (f.jenjang = 'smp' or public.is_smp_student(f.owner_id));

drop policy if exists film_reviews_no_smp_film_insert on public.film_reviews;
create policy film_reviews_no_smp_film_insert on public.film_reviews
  as restrictive for insert to authenticated
  with check (
    not public.is_smp_student()
    and not exists (
      select 1 from public.films f
      where f.id = film_reviews.film_id
        and (f.jenjang = 'smp' or public.is_smp_student(f.owner_id))
    )
  );
drop policy if exists film_reviews_no_smp_film_select on public.film_reviews;
create policy film_reviews_no_smp_film_select on public.film_reviews
  as restrictive for select to authenticated
  using (
    public.is_admin()
    or not exists (
      select 1 from public.films f
      where f.id = film_reviews.film_id
        and (f.jenjang = 'smp' or public.is_smp_student(f.owner_id))
    )
  );

-- Rating bintang mentor: bukan untuk Sineas Cilik (nama + rating
-- mentor tidak tampil ke anak). Rating lama dari siswa SMP dihapus
-- supaya tidak ikut KPI mentor.
delete from public.mentor_ratings mr
where public.is_smp_student(mr.student_id);

drop policy if exists mentor_ratings_no_smp_insert on public.mentor_ratings;
create policy mentor_ratings_no_smp_insert on public.mentor_ratings
  as restrictive for insert to authenticated
  with check (
    not public.is_smp_student()
    and not public.is_smp_student(student_id)
  );
drop policy if exists mentor_ratings_no_smp_update on public.mentor_ratings;
create policy mentor_ratings_no_smp_update on public.mentor_ratings
  as restrictive for update to authenticated
  using (not public.is_smp_student())
  with check (not public.is_smp_student(student_id));

-- ---------------------------------------------------------------------------
-- 5. SINEBOT KB tersaring jenjang
-- ---------------------------------------------------------------------------

-- Default {sma,smk}: artikel baru yang belum ditandai jenjangnya tidak
-- bocor ke anak. Artikel Sineas Cilik wajib ditandai {smp}; artikel
-- umum aman ditandai {smp,sma,smk}.
alter table public.ai_knowledge_base
  add column if not exists audience_jenjang text[]
  not null default array['sma', 'smk']::text[];
alter table public.ai_faq
  add column if not exists audience_jenjang text[]
  not null default array['sma', 'smk']::text[];

update public.ai_knowledge_base
set audience_jenjang = array['smp']::text[]
where title like 'SMP:%' or category = 'Jalur SMP';

update public.ai_knowledge_base
set audience_jenjang = array['smp', 'sma', 'smk']::text[]
where title in (
  'Cara Masuk ke SINEVERSE dan Mengatasi Kendala Login',
  'Cara Mendaftar Akun SINEVERSE'
);

update public.ai_faq
set audience_jenjang = array['smp']::text[]
where question like 'SMP:%';

update public.ai_faq
set audience_jenjang = array['smp', 'sma', 'smk']::text[]
where question in (
  'Apakah SINEVERSE gratis?',
  'Saya lupa password. Bagaimana cara masuk lagi?',
  'Bagaimana cara menghubungi admin?'
);

-- Bolehkan pemanggil membaca baris KB ber-audience_jenjang ini?
-- Hanya siswa yang disaring jenjang; tamu/mentor/admin/founder
-- mengikuti audience_roles seperti sebelumnya.
create or replace function public.kb_jenjang_allowed(p_audience_jenjang text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when public.is_smp_student()
      then coalesce(p_audience_jenjang, '{}'::text[]) @> array['smp']::text[]
    when exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'siswa'
    )
      then coalesce(p_audience_jenjang, '{}'::text[]) && array['sma', 'smk']::text[]
    else true
  end;
$$;

grant execute on function public.kb_jenjang_allowed(text[]) to anon, authenticated;

drop policy if exists "ai_knowledge_base_select_published" on public.ai_knowledge_base;
create policy "ai_knowledge_base_select_published"
  on public.ai_knowledge_base for select to anon, authenticated
  using (
    status = 'published'
    and (
      public.is_admin()
      or (
        audience_roles @> array[public.current_audience_role()]
        and public.kb_jenjang_allowed(audience_jenjang)
      )
    )
  );

drop policy if exists "ai_faq_select_published" on public.ai_faq;
create policy "ai_faq_select_published"
  on public.ai_faq for select to anon, authenticated
  using (
    status = 'published'
    and (
      public.is_admin()
      or (
        audience_roles @> array[public.current_audience_role()]
        and public.kb_jenjang_allowed(audience_jenjang)
      )
    )
  );

-- search_sinebot_kb + p_jenjang. Jenjang efektif: profil pemanggil
-- bila ada sesi (tidak bisa dipalsukan klien); p_jenjang hanya untuk
-- pemanggil service-role Edge Function sinebot-chat yang sudah
-- membaca jenjang dari profiles. Isi retrieval sama seperti
-- migrasi 050, ditambah saringan jenjang untuk role siswa.
drop function if exists public.search_sinebot_kb(text, text, int);

create or replace function public.search_sinebot_kb(
  p_query text,
  p_role text,
  p_limit int default 5,
  p_jenjang text default null
)
returns table (
  id uuid, kind text, title text, category text, content text, rank real
)
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_q text;
  v_and tsquery;
  v_or tsquery;
  v_jenjang text;
begin
  if p_role is null or p_role not in ('guest', 'siswa', 'mentor', 'admin') then
    raise exception 'role must be guest, siswa, mentor, or admin';
  end if;
  if p_limit is null then
    p_limit := 5;
  end if;
  if p_limit < 1 then
    raise exception 'limit must be at least 1';
  end if;

  v_jenjang := coalesce(
    (select p.jenjang from public.profiles p where p.id = auth.uid()),
    case when p_jenjang in ('smp', 'sma', 'smk') then p_jenjang else null end
  );

  v_q := btrim(coalesce(p_query, ''));
  if v_q = '' then
    return;
  end if;

  v_q := regexp_replace(v_q, '\mkelas\M', 'course', 'gi');
  v_q := regexp_replace(v_q, '\mikut\M', 'mengikuti', 'gi');
  v_q := regexp_replace(v_q, '\mgabung\M', 'bergabung', 'gi');
  v_q := regexp_replace(v_q, '\mdaftar\M', 'mendaftar', 'gi');
  v_q := regexp_replace(v_q, '\mmasuk\M', 'login', 'gi');
  v_q := regexp_replace(v_q, '\mbuat\M', 'membuat', 'gi');

  v_and := plainto_tsquery('simple', v_q);
  if v_and::text = '' then
    return;
  end if;
  v_or := to_tsquery('simple', replace(v_and::text, ' & ', ' | '));

  return query
    select s.id, s.kind, s.title, s.category, s.content, s.rank
    from (
      select k.id, 'article'::text as kind, k.title, k.category, k.content,
             ts_rank(k.search_vector, v_and) as rank,
             (v_and @@ k.search_vector) as and_match
      from public.ai_knowledge_base k
      where k.status = 'published'
        and p_role = any (k.audience_roles)
        and (
          p_role <> 'siswa'
          or case
            when v_jenjang = 'smp'
              then coalesce(k.audience_jenjang, '{}'::text[]) @> array['smp']::text[]
            else coalesce(k.audience_jenjang, '{}'::text[]) && array['sma', 'smk']::text[]
          end
        )
        and (v_and @@ k.search_vector or v_or @@ k.search_vector)
      union all
      select f.id, 'faq'::text as kind, f.question as title, f.category, f.answer as content,
             ts_rank(f.search_vector, v_and) as rank,
             (v_and @@ f.search_vector) as and_match
      from public.ai_faq f
      where f.status = 'published'
        and p_role = any (f.audience_roles)
        and (
          p_role <> 'siswa'
          or case
            when v_jenjang = 'smp'
              then coalesce(f.audience_jenjang, '{}'::text[]) @> array['smp']::text[]
            else coalesce(f.audience_jenjang, '{}'::text[]) && array['sma', 'smk']::text[]
          end
        )
        and (v_and @@ f.search_vector or v_or @@ f.search_vector)
    ) s
    order by s.and_match desc, s.rank desc
    limit p_limit;
end;
$$;

comment on function public.search_sinebot_kb(text, text, int, text) is
  'FTS retrieval KB + FAQ, filtered by audience_roles and audience_jenjang (migrasi 163): siswa SMP hanya artikel jenjang SMP + umum aman.';

grant execute on function public.search_sinebot_kb(text, text, int, text)
  to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. Benda Wajib: sumber data jujur (tanpa seed karangan)
-- ---------------------------------------------------------------------------

create table if not exists public.smp_benda_wajib (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  benda text not null check (char_length(btrim(benda)) >= 2),
  catatan text,
  announced_by uuid references public.profiles (id) on delete set null,
  announced_at timestamptz not null default now(),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.smp_benda_wajib is
  'Benda Wajib angkatan Sineas Cilik per kursus (migrasi 163). Diumumkan admin/mentor pengampu; satu baris aktif per kursus. Kosong = belum diumumkan.';

create unique index if not exists smp_benda_wajib_one_active_per_course
  on public.smp_benda_wajib (course_id)
  where is_active;

alter table public.smp_benda_wajib enable row level security;

drop policy if exists smp_benda_wajib_select on public.smp_benda_wajib;
create policy smp_benda_wajib_select on public.smp_benda_wajib
  for select to authenticated
  using (
    public.is_admin()
    or public.is_founder()
    or public.is_course_teacher(course_id)
    or (
      public.is_smp_student()
      and public.smp_account_active()
      and exists (
        select 1 from public.enrollments e
        where e.course_id = smp_benda_wajib.course_id
          and e.user_id = auth.uid()
      )
    )
  );

drop policy if exists smp_benda_wajib_insert on public.smp_benda_wajib;
create policy smp_benda_wajib_insert on public.smp_benda_wajib
  for insert to authenticated
  with check (
    announced_by = auth.uid()
    and public.course_is_smp_pure(course_id)
    and (public.is_admin() or public.is_course_teacher(course_id))
  );

drop policy if exists smp_benda_wajib_update on public.smp_benda_wajib;
create policy smp_benda_wajib_update on public.smp_benda_wajib
  for update to authenticated
  using (public.is_admin() or public.is_course_teacher(course_id))
  with check (public.is_admin() or public.is_course_teacher(course_id));

drop policy if exists smp_benda_wajib_delete on public.smp_benda_wajib;
create policy smp_benda_wajib_delete on public.smp_benda_wajib
  for delete to authenticated
  using (public.is_admin() or public.is_course_teacher(course_id));

commit;

-- ---------------------------------------------------------------------------
-- Verifikasi setelah Run (jalankan terpisah, jangan ikut ter-apply):
--
--   select tgname from pg_trigger
--   where tgname in ('trg_guard_smp_submission',
--     'trg_guard_smp_lesson_progress', 'trg_guard_smp_discussion',
--     'trg_guard_smp_open_to_crew');
--   -- harapan: 4 baris
--
--   select policyname, permissive, cmd from pg_policies
--   where policyname like '%_no_smp_%' order by tablename, policyname;
--   -- harapan: semua RESTRICTIVE
--
--   select evidence_kind, count(*) from public.assignments a
--   join public.lessons l on l.id = a.lesson_id
--   join public.modules m on m.id = l.module_id
--   where public.course_is_smp_pure(m.course_id)
--   group by evidence_kind order by evidence_kind;
--   -- harapan: foto 3, foto_atau_video 2, video 3,
--   --           file_atau_tautan 1, teks 3
--
--   select audience_jenjang::text, count(*) from public.ai_knowledge_base
--   group by 1 order by 1;
--   -- harapan: {smp} = artikel SMP, {smp,sma,smk} = 2 umum aman,
--   --           sisanya {sma,smk}
--
--   select count(*) from public.film_reviews r
--   join public.films f on f.id = r.film_id
--   where f.jenjang = 'smp' or public.is_smp_student(f.owner_id);
--   -- harapan: 0
--
--   select count(*) from public.smp_benda_wajib;
--   -- harapan: 0 sebelum admin/mentor mengumumkan (jujur, bukan karangan)
-- ---------------------------------------------------------------------------
