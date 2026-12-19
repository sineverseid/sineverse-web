-- 151: Hapus pilihan fokus Kamera/Editing/Naskah seluruhnya
-- (19 Des 2026, perintah Founder: course tetap berurutan seperti awal).
-- Proyek kecil mingguan dan catatan perbaikan wajib dari migrasi 150 tetap.

drop trigger if exists trg_guard_focus_area on public.profiles;
drop function if exists public.choose_focus_area(text);
drop function if exists public.guard_focus_area();
drop function if exists public.has_passed_dasar(uuid);
alter table public.profiles drop column if exists focus_area;
alter table public.profiles drop column if exists focus_chosen_at;
