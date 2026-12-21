-- 189: Dua jalur film Proyek Akhir kelulusan Sineas Muda
-- (21 Des 2026, saran Arif: "mereka bisa masukin proyek film yg
-- mereka buat sendiri dirumah secara mandiri, ataupun karya yg
-- memang mereka buat dengan tema sekolah atau teman eskul nya
-- dengan bukti nama mereka ada di credit title").
--
-- Jalur A 'mandiri_rumah': film dibuat sendiri di rumah secara
-- mandiri, cukup kamera HP, subjek bebas; keterangan singkat
-- proses mandiri wajib saat pengumpulan.
-- Jalur B 'karya_sudah_dibuat': karya yang memang sudah dibuat
-- (mis. tema sekolah / bersama teman ekskul); bukti credit title
-- (screenshot yang memuat nama siswa) wajib saat pengumpulan,
-- supaya penilai bisa memverifikasi nama siswa benar ada di credit.
-- Jalur B pilihan karya lama, bukan kewajiban; tidak ada syarat
-- kamera profesional/teman/lokasi.
--
-- Gerbang 10 kursus (185) tetap berlaku. Data lama tetap terbaca
-- (kolom baru nullable). Validasi pengumpulan ditegakkan server:
-- transisi ke 'submitted' ditolak bila jalur/tautan film kosong,
-- jalur A tanpa keterangan proses, atau jalur B tanpa bukti
-- credit title.

begin;

alter table public.final_projects
  add column if not exists submission_path text
    check (submission_path in ('mandiri_rumah', 'karya_sudah_dibuat')),
  add column if not exists film_url text,
  add column if not exists process_note text,
  add column if not exists credit_proof_path text,
  add column if not exists credit_proof_name text,
  add column if not exists credit_timestamp text;

comment on column public.final_projects.submission_path is
  'Jalur film kelulusan: mandiri_rumah (dibuat sendiri di rumah) atau karya_sudah_dibuat (karya lama, wajib bukti credit title).';
comment on column public.final_projects.credit_proof_path is
  'Path screenshot credit title di bucket privat project-files (jalur karya_sudah_dibuat).';

create or replace function public.guard_final_project_submit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new; -- seed/service role
  end if;
  if new.status = 'submitted' and coalesce(old.status, '') <> 'submitted' then
    if new.submission_path is null then
      raise exception 'Pilih jalur film kelulusan dulu: mandiri di rumah atau karya yang sudah dibuat.';
    end if;
    if coalesce(trim(new.film_url), '') = '' then
      raise exception 'Isi tautan film kelulusan dulu sebelum mengirim untuk dinilai.';
    end if;
    if new.submission_path = 'mandiri_rumah'
       and coalesce(trim(new.process_note), '') = '' then
      raise exception 'Tulis keterangan singkat proses pembuatan film mandirimu di rumah.';
    end if;
    if new.submission_path = 'karya_sudah_dibuat'
       and coalesce(trim(new.credit_proof_path), '') = '' then
      raise exception 'Unggah bukti credit title yang memuat namamu untuk jalur karya yang sudah dibuat.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_final_project_submit on public.final_projects;
create trigger trg_guard_final_project_submit
  before update on public.final_projects
  for each row execute function public.guard_final_project_submit();

-- Penilai Founder harus bisa membuka bukti credit title (bucket
-- privat project-files). Kebijakan lama hanya anggota/mentor/admin.
drop policy if exists "project_files_select_founder" on storage.objects;
create policy "project_files_select_founder" on storage.objects
for select to authenticated
using (
  bucket_id = 'project-files'
  and public.is_founder()
);

commit;
