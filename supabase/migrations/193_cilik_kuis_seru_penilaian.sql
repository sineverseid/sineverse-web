-- 193: Sineas Cilik — Kuis Seru masuk penilaian (keputusan Arif
-- 21 Des 2026: "Kalo bisa masuk penilaian juga").
--
-- Cara hitung versi anak, sederhana dan tanpa tekanan:
--   * Tiap pertemuan Kuis Seru 3 soal. Skor yang tercatat adalah
--     BINTANG TERBAIK siswa di pertemuan itu (0–3), bukan persen,
--     bukan peringkat antar siswa. Boleh mengulang, bintang terbaik
--     yang dipakai, jadi tidak ada hukuman untuk mencoba lagi.
--   * Skor tampil untuk siswa sendiri dan untuk mentor/admin/founder.
--   * Badge modul mensyaratkan tugas modul terkumpul DAN Kuis Seru
--     tiap pertemuan modul sudah dikerjakan (baris skor ada).
-- Forum diskusi pertemuan Cilik memakai tabel discussions yang sudah
-- ada: trigger pra-moderasi SMP (091) membuat tanggapan anak
-- 'menunggu', RLS (107) hanya menampilkan yang 'disetujui' ke siswa
-- lain, antrean moderasi ada di panel keamanan SMP. Migrasi ini
-- tidak mengubah aturan itu.

create table if not exists public.cilik_quiz_scores (
  user_id uuid not null references public.profiles (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  -- Bintang terbaik (jumlah jawaban benar terbaik), total soal kuis.
  best_score int not null check (best_score >= 0),
  total int not null check (total > 0),
  attempts int not null default 1 check (attempts > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id),
  check (best_score <= total)
);

alter table public.cilik_quiz_scores enable row level security;

-- Baca: pemilik skor, mentor, admin, founder. Bukan siswa lain.
drop policy if exists "cilik_quiz_scores_select" on public.cilik_quiz_scores;
create policy "cilik_quiz_scores_select"
  on public.cilik_quiz_scores for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_mentor()
    or public.is_admin()
    or public.is_founder()
  );

-- Tulis hanya lewat RPC di bawah (tidak ada policy insert/update
-- langsung), supaya skor tidak bisa diisi sembarangan dari klien.

create or replace function public.record_cilik_quiz_score(
  p_lesson_id uuid,
  p_score int,
  p_total int
)
returns table (best_score int, total int, attempts int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Harus masuk dulu.';
  end if;
  if not public.is_smp_student(v_uid) then
    raise exception 'Kuis Seru hanya untuk siswa Sineas Cilik.';
  end if;
  if p_total is null or p_total <= 0 or p_total > 20
     or p_score is null or p_score < 0 or p_score > p_total then
    raise exception 'Skor kuis tidak valid.';
  end if;
  if not public.can_read_lesson(p_lesson_id) then
    raise exception 'Pertemuan ini tidak bisa kamu buka.';
  end if;

  insert into public.cilik_quiz_scores as s
    (user_id, lesson_id, best_score, total, attempts)
  values (v_uid, p_lesson_id, p_score, p_total, 1)
  on conflict (user_id, lesson_id) do update
    set best_score = greatest(s.best_score, excluded.best_score),
        total = excluded.total,
        attempts = s.attempts + 1,
        updated_at = now();

  return query
    select s.best_score, s.total, s.attempts
    from public.cilik_quiz_scores s
    where s.user_id = v_uid and s.lesson_id = p_lesson_id;
end;
$$;

grant execute on function public.record_cilik_quiz_score(uuid, int, int)
  to authenticated;
