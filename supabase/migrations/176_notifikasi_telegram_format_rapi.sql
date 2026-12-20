-- Migrasi 176: format notifikasi Telegram rapi + detail (Arif: contoh
-- migrasi 175 "kurang rapih kurang detail"). Trigger kini menulis message
-- sebagai baris-baris terstruktur "ikon Label: nilai"; Edge Function
-- telegram-notify menambahkan header, garis pemisah, waktu WIB, baris
-- Tindakan, dan tombol spesifik per event. Privasi tetap: Cilik tanpa
-- nama/sekolah, tanpa email/telepon/tanggal lahir siapa pun.

-- Label siswa + keterangan jenjang aman.
create or replace function public.telegram_student_detail(p_user uuid)
returns text language plpgsql stable security definer set search_path = public as $$
declare v_name text; v_jenjang text;
begin
  select name, jenjang into v_name, v_jenjang from public.profiles where id = p_user;
  if v_jenjang = 'smp' then return 'Siswa Sineas Cilik (SMP)'; end if;
  return coalesce(nullif(split_part(btrim(coalesce(v_name,'')), ' ', 1), ''), 'Siswa')
    || ' (Sineas Muda' ||
    case v_jenjang when 'sma' then ', SMA' when 'smk' then ', SMK' else '' end || ')';
end $$;

create or replace function public.tg_telegram_profile() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_msg text;
begin
  if new.role in ('siswa','mentor') then
    v_msg := '👤 Nama: ' || public.telegram_student_detail(new.id)
      || E'\n🎭 Peran: ' || case when new.role='mentor' then 'Mentor Sineas' else 'Siswa' end
      || E'\n🏫 Jenjang: ' || case new.jenjang
           when 'smp' then 'SMP — Sineas Cilik'
           when 'sma' then 'SMA — Sineas Muda'
           when 'smk' then 'SMK — Sineas Muda'
           else 'Belum ditandai' end;
    -- Sekolah hanya untuk Muda/Mentor, tidak pernah untuk Cilik.
    if coalesce(new.jenjang,'') <> 'smp' and nullif(btrim(coalesce(new.school,'')),'') is not null then
      v_msg := v_msg || E'\n🏫 Sekolah: ' || left(btrim(new.school), 80);
    end if;
    if nullif(btrim(coalesce(new.city,'')),'') is not null and coalesce(new.jenjang,'') <> 'smp' then
      v_msg := v_msg || E'\n📍 Kota: ' || left(btrim(new.city), 60);
    end if;
    perform public.enqueue_telegram_notification('pendaftaran',
      'pendaftaran:' || new.id, 'Pendaftaran Baru', v_msg, '/admin/pengguna');
  end if;
  return new;
end $$;

create or replace function public.tg_telegram_waitlist() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_total bigint; v_jalur bigint;
begin
  select count(*) into v_total from public.launch_waitlist;
  select count(*) into v_jalur from public.launch_waitlist where interest = new.interest;
  perform public.enqueue_telegram_notification('daftar_tunggu',
    'daftar_tunggu:' || new.id, 'Daftar Tunggu Masuk',
    '🎯 Jalur minat: ' || case new.interest
        when 'sineas_cilik' then 'Sineas Cilik (SMP)'
        when 'sineas_muda' then 'Sineas Muda (SMA/SMK)'
        else 'Mentor Sineas' end
      || E'\n👥 Total jalur ini: ' || v_jalur || ' orang'
      || E'\n📊 Total daftar tunggu: ' || v_total || ' orang'
      || E'\n🚀 Launching: 1 Januari 2027',
    '/admin/pengaturan');
  return new;
end $$;

create or replace function public.tg_telegram_ticket() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_role text;
begin
  select role into v_role from public.profiles where id = new.user_id;
  perform public.enqueue_telegram_notification('tiket',
    'tiket:' || new.id, 'Tiket Bantuan Masuk',
    '📌 Judul: ' || left(new.subject, 120)
      || E'\n🗂 Kategori: ' || initcap(new.category)
      || E'\n🔥 Prioritas: ' || case new.priority
           when 'low' then 'Rendah' when 'medium' then 'Sedang'
           when 'high' then 'Tinggi' when 'critical' then 'Kritis'
           else initcap(new.priority) end
      || E'\n👤 Dari: ' || public.telegram_student_detail(new.user_id)
      || ' — ' || coalesce(initcap(v_role), 'Pengguna')
      || E'\n📄 Isi singkat: ' || left(regexp_replace(new.description, '\s+', ' ', 'g'), 140),
    '/admin/tiket');
  return new;
end $$;

create or replace function public.tg_telegram_report() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.enqueue_telegram_notification('laporan',
    'laporan:' || new.id, 'Laporan Moderasi Masuk',
    '🎯 Jenis target: ' || initcap(replace(new.target_type, '_', ' '))
      || E'\n📄 Alasan: ' || coalesce(nullif(left(regexp_replace(coalesce(new.reason,''), '\s+', ' ', 'g'), 160), ''), 'Tidak ditulis pelapor')
      || E'\n👤 Pelapor: ' || public.telegram_student_detail(new.reporter_id)
      || E'\n⏳ Status: Menunggu ditinjau',
    '/admin/moderasi');
  return new;
end $$;

create or replace function public.tg_telegram_submission() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_course text; v_lesson text; v_task text; v_order int;
begin
  select c.title, l.title, a.title, l.order_index
    into v_course, v_lesson, v_task, v_order
    from public.assignments a
    join public.lessons l on l.id = a.lesson_id
    join public.modules m on m.id = l.module_id
    join public.courses c on c.id = m.course_id
   where a.id = new.assignment_id;
  perform public.enqueue_telegram_notification('tugas',
    'tugas:' || new.id, 'Tugas Terkumpul',
    '👤 Siswa: ' || public.telegram_student_detail(new.user_id)
      || E'\n📚 Kursus: ' || coalesce(v_course, '-')
      || E'\n🎞 Pertemuan: ' || coalesce(v_order::text || ' — ', '') || coalesce(v_lesson, '-')
      || E'\n📝 Tugas: ' || coalesce(v_task, '-')
      || E'\n📎 Pengumpulan: ' || case
           when nullif(btrim(coalesce(new.file_url,'')),'') is not null
             and new.file_url ~* '^https?://' then 'Tautan karya'
           when nullif(btrim(coalesce(new.file_url,'')),'') is not null then 'File karya'
           else 'Teks/catatan' end,
    '/mentor/penilaian');
  return new;
end $$;

create or replace function public.tg_telegram_certificate() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_course text;
begin
  select title into v_course from public.courses where id = new.course_id;
  perform public.enqueue_telegram_notification('sertifikat',
    'sertifikat:' || new.id, 'Sertifikat Terbit',
    '👤 Siswa: ' || public.telegram_student_detail(new.user_id)
      || E'\n📚 Kursus: ' || coalesce(v_course, 'Kursus SINEVERSE')
      || case when new.score is not null
           then E'\n🎯 Nilai akhir: ' || new.score else '' end
      || E'\n🏅 Nomor sertifikat: ' || new.serial,
    '/admin');
  return new;
end $$;

create or replace function public.tg_telegram_review() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_course text;
begin
  select title into v_course from public.courses where id = new.course_id;
  perform public.enqueue_telegram_notification('ulasan',
    'ulasan:' || new.id, 'Ulasan Kursus Masuk',
    '👤 Siswa: ' || public.telegram_student_detail(new.user_id)
      || E'\n📚 Kursus: ' || coalesce(v_course, 'Kursus SINEVERSE')
      || E'\n⭐ Bintang: ' || repeat('★', new.rating) || repeat('☆', 5 - new.rating)
         || ' (' || new.rating || '/5)'
      || E'\n💬 Ulasan: "' || left(regexp_replace(new.review, '\s+', ' ', 'g'), 140) || '"',
    '/admin/ulasan');
  return new;
end $$;

create or replace function public.telegram_test_notification()
returns uuid language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_admin() or public.is_founder()) then
    raise exception 'Hanya Founder/Admin';
  end if;
  return public.enqueue_telegram_notification('uji',
    'uji:' || gen_random_uuid(), 'Notifikasi Uji',
    '✅ Status: Integrasi Telegram berjalan'
      || E'\n👥 Tujuan: Grup internal Founder, Admin, dan Mentor',
    '/telegram-notifikasi');
end $$;
