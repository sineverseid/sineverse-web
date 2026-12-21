-- Migrasi 198: pantauan forum pertemuan Sineas Cilik (keputusan Arif
-- 21 Des 2026). Tanggapan forum pertemuan langsung tampil (migrasi 196),
-- moderasi setelah tampil: setiap tanggapan/balasan siswa SMP baru masuk
-- notifikasi internal Telegram mentor/admin supaya terpantau dan bisa
-- disembunyikan bila melanggar. Privasi: tanpa nama/sekolah anak, isi
-- tanggapan tidak dikirim (hanya pertemuan + ada lampiran atau tidak).
-- Event memakai 'laporan' yang sudah ada di pengaturan + Edge Function.

create or replace function public.tg_telegram_cilik_forum() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_jenjang text; v_lesson text; v_order int;
begin
  select jenjang into v_jenjang from public.profiles where id = new.user_id;
  if coalesce(v_jenjang, '') <> 'smp' then
    return new;
  end if;
  select l.title, l.order_index into v_lesson, v_order
    from public.lessons l where l.id = new.lesson_id;
  perform public.enqueue_telegram_notification('laporan',
    'forum_cilik:' || new.id, 'Forum Sineas Cilik: Tanggapan Baru',
    '👤 Dari: Siswa Sineas Cilik (SMP)'
      || E'\n🎞 Pertemuan: ' || coalesce(v_order::text || ' — ', '') || coalesce(v_lesson, '-')
      || E'\n💬 Jenis: ' || case when new.parent_id is null then 'Tanggapan' else 'Balasan' end
      || E'\n👁 Status: Langsung tampil, menunggu pantauan mentor'
      || E'\n⚡ Pantau: sembunyikan bila melanggar aturan',
    '/admin/moderasi');
  return new;
end $$;

drop trigger if exists trg_telegram_cilik_forum on public.discussions;
create trigger trg_telegram_cilik_forum after insert on public.discussions
  for each row execute function public.tg_telegram_cilik_forum();
