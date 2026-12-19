-- 152: Kunci urutan materi -> proyek kecil (19 Des 2026).
-- Audit urutan proyek menemukan celah: kartu Tugas memang terkunci
-- sampai materi dibuka, tetapi tautan tugas langsung (/tugas/:id) dan
-- insert submissions di server belum memeriksa materi sudah dibuka.
-- Siswa yang tahu tautan tugas bisa mengumpulkan proyek kecil sebelum
-- belajar materi. Migrasi ini menutup celah di server; tampilan
-- AssignmentPage dikunci dengan syarat yang sama.
--
-- Syaratnya materi SUDAH DIBUKA (lesson_progress in_progress/completed),
-- bukan ditandai selesai: tombol selesai pelajaran baru aktif setelah
-- semua langkah termasuk tugas beres, jadi syarat completed akan
-- mengunci siswa selamanya.
--
-- Ruang lingkup sesuai audit: hanya tugas mingguan (kind weekly)
-- Sineas Muda. Tugas SMP (course jenjang smp saja) dan praktik akhir
-- (kind final) tidak diubah. Admin/mentor mode pantau memang tidak
-- mengumpulkan (RLS submissions_insert_own menolak admin).
-- Insert tanpa sesi pengguna (auth.uid() null, mis. seed lewat SQL
-- Editor / service role) dilewati: jalur siswa selalu punya auth.uid()
-- dan RLS mewajibkan user_id = auth.uid(), jadi tidak ada jalan pintas
-- dari sisi siswa.

create or replace function public.guard_submission_materi_dibuka()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_lesson_id uuid;
  v_kind text;
  v_jenjang text[];
  v_smp boolean;
begin
  if auth.uid() is null then
    return new;
  end if;

  select a.lesson_id, coalesce(a.kind, 'weekly'), c.jenjang
    into v_lesson_id, v_kind, v_jenjang
  from public.assignments a
  join public.lessons l on l.id = a.lesson_id
  join public.modules m on m.id = l.module_id
  join public.courses c on c.id = m.course_id
  where a.id = new.assignment_id;

  if not found or v_kind <> 'weekly' then
    return new;
  end if;

  -- Sama seperti isSmpCourse di frontend: SMP bila jenjang memuat
  -- 'smp' dan tidak memuat 'sma'/'smk'.
  v_smp := coalesce(v_jenjang, '{}') @> array['smp']
       and not (coalesce(v_jenjang, '{}') && array['sma', 'smk']);
  if v_smp then
    return new;
  end if;

  if not exists (
    select 1 from public.lesson_progress lp
    where lp.user_id = new.user_id
      and lp.lesson_id = v_lesson_id
      and lp.status in ('in_progress', 'completed')
  ) then
    raise exception 'Belajar materinya dulu, lalu proyek kecil ini terbuka.';
  end if;

  return new;
end $$;

drop trigger if exists trg_guard_submission_materi_dibuka on public.submissions;
create trigger trg_guard_submission_materi_dibuka
  before insert on public.submissions
  for each row execute function public.guard_submission_materi_dibuka();
