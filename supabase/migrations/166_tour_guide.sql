-- 166: Tour guide platform siswa & mentor baru (19 Des 2026).
-- tour_completed_at null = akun baru, tour tampil sekali pada login
-- pertama. Akun yang sudah ada di-backfill selesai supaya tidak
-- diganggu tour. Lewati/selesai sama-sama mengisi penanda ini;
-- ulangi tour dari Pusat Bantuan tidak mengubah penanda.
alter table public.profiles
  add column if not exists tour_completed_at timestamptz;

update public.profiles
set tour_completed_at = now()
where tour_completed_at is null;
