-- Migrasi 233: Perbaikan audit Ruang Naskah (28 Des 2026).
-- Menutup temuan auditor B pada migrasi 229-232 + Edge Function
-- sinebot-chat mode 'ruang-naskah':
--  1) TINGGI  Kuota AI 30/hari tidak lagi dihitung dari riwayat
--             (hapus naskah = reset, streaming panen tanpa kuota,
--             balapan antar-request). Counter atomik terpisah +
--             RPC reserve/refund khusus service-role.
--  2) SEDANG  Pencarian kolaborator: escape wildcard, email hanya
--             persis, admin/founder keluar dari hasil, pemanggil
--             siswa jenjang kosong/SMP ditolak.
--  3) SEDANG  Presence channel private ruang-naskah-<id>: policy RLS
--             realtime.messages (extension='presence' saja) untuk
--             pemilik/kolaborator/mentor terbagi. Frontend WAJIB
--             config.private=true agar policy ini yang bekerja.
--  4) SEDANG  Komentar: trigger anti-impersonasi (author/screenplay
--             tak berubah, isi hanya penulis) + policy update agar
--             kolaborator bisa resolve komentarnya sendiri.
--  5) SEDANG  jsonb berbatas ukuran (pg_column_size) + jumlah array
--             + validasi data-URL gambar storyboard + batas jumlah
--             naskah/versi/kolaborator per pengguna.
--  6) SEDANG  Grant riwayat AI & versi dicabut dari authenticated
--             (default privileges Supabase memberi DML ke tabel baru;
--             RLS saja tidak cukup sebagai satu-satunya pagar).
--  7) SEDANG  Kolaborator tidak bisa mengubah title/author_name;
--             display_name/role_label selalu diisi server dari
--             profiles (kiriman klien diabaikan).
--  8) RENDAH  Mode vs jenjang (SMP/jenjang kosong = Cilik saja),
--             assignment/final_project harus milik/terdaftar,
--             helper tidak bisa dieksekusi anon/public, versi boleh
--             untuk kolaborator edit, daftar kolaborator & draf
--             template tidak lagi terbuka untuk admin/founder.
--
-- CATATAN mentor terbagi (keputusan, bukan kelalaian): shared_with_
-- mentor tetap berarti SEMUA Mentor Sineas boleh membaca naskah yang
-- dibagikan siswa. Pembatasan per-course (courses.mentor_id /
-- course_teachers + enrollments) TIDAK diterapkan: naskah bebas yang
-- dibagikan untuk catatan mentor sering tidak terikat assignment/
-- course, dan mentor sah yang belum ditugaskan ke course siswa akan
-- terkunci. Pembagian ini opt-in oleh siswa sendiri; teks UI harus
-- menyebut "semua Mentor Sineas dapat membaca" secara eksplisit.
-- Tinjau lagi bila pool mentor besar dan penugasan course rapi.
--
-- WAJIB SEBELUM APPLY (koordinator): cek data live tidak melanggar
-- batas jsonb baru, contoh:
--   select max(pg_column_size(elements)), max(pg_column_size(cards)),
--          max(pg_column_size(character_cards)),
--          max(pg_column_size(ideas)),
--          max(pg_column_size(production)),
--          max(pg_column_size(shots)),
--          max(pg_column_size(revisions)) from public.screenplays;
--   select max(pg_column_size(snapshot)) from public.screenplay_versions;
--   select owner_id, count(*) from public.screenplays
--     group by 1 order by 2 desc limit 5;
-- Bila ada yang melewati batas di bawah, naikkan batasnya dulu di
-- file ini — jangan apply membabi buta (add constraint akan gagal
-- dan seluruh transaksi migrasi batal).
-- URUTAN DEPLOY: migrasi ini DULU, baru deploy Edge Function
-- sinebot-chat versi baru (Edge memanggil RPC reserve/refund dan
-- gagal-tertutup bila RPC belum ada).

-- =====================================================================
-- 1) Counter kuota AI harian + RPC reserve/refund atomik
-- =====================================================================
-- Counter TIDAK ikut terhapus saat naskah/riwayat dihapus (tidak ada
-- FK ke screenplays), jadi menghapus naskah tidak me-reset kuota.
-- FK ke profiles cascade: akun dihapus = counter ikut hilang (wajar).
create table if not exists public.screenplay_ai_daily_quota (
  user_id uuid not null references public.profiles(id) on delete cascade,
  tanggal_wib date not null,
  used integer not null default 0 check (used >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, tanggal_wib)
);

alter table public.screenplay_ai_daily_quota enable row level security;

-- Hanya service-role (Edge Function) yang menulis. Pengguna boleh
-- membaca barisnya sendiri (untuk tampilan sisa kuota bila perlu);
-- tidak ada policy insert/update/delete untuk authenticated.
revoke all on public.screenplay_ai_daily_quota from public, anon, authenticated;
grant select on public.screenplay_ai_daily_quota to authenticated;
grant select, insert, update, delete
  on public.screenplay_ai_daily_quota to service_role;

drop policy if exists screenplay_ai_daily_quota_select
  on public.screenplay_ai_daily_quota;
create policy screenplay_ai_daily_quota_select
  on public.screenplay_ai_daily_quota
  for select to authenticated
  using (user_id = auth.uid());

-- Reservasi atomik SEBELUM provider dipanggil. used efektif =
-- greatest(counter, jumlah riwayat user hari ini): riwayat hanya
-- bisa menaikkan hitungan (menutup celah deploy migrasi->Edge dan
-- drift), menghapus riwayat tidak pernah menurunkannya. Baris
-- counter dikunci oleh UPDATE, jadi request bersamaan terserialisasi
-- dan tidak bisa sama-sama lolos di batas 30.
create or replace function public.reserve_screenplay_ai_quota(
  p_user_id uuid,
  p_limit integer
)
-- Nama kolom hasil sengaja beda dari kolom tabel (used/tanggal_wib)
-- supaya tidak ambigu dengan variabel PL/pgSQL.
returns table (allowed boolean, used_count integer, quota_date date)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tanggal date := (now() at time zone 'Asia/Jakarta')::date;
  v_history integer;
  v_used integer;
begin
  if p_user_id is null or p_limit is null or p_limit < 1 then
    raise exception 'reserve_screenplay_ai_quota: argumen tidak valid.';
  end if;

  select count(*)::integer into v_history
  from public.screenplay_ai_messages m
  where m.owner_id = p_user_id
    and m.role = 'user'
    and m.created_at >= (v_tanggal::timestamp at time zone 'Asia/Jakarta');

  insert into public.screenplay_ai_daily_quota as q (user_id, tanggal_wib, used)
  values (p_user_id, v_tanggal, 0)
  on conflict (user_id, tanggal_wib) do nothing;

  update public.screenplay_ai_daily_quota q
  set used = greatest(q.used, v_history) + 1,
      updated_at = now()
  where q.user_id = p_user_id
    and q.tanggal_wib = v_tanggal
    and greatest(q.used, v_history) < p_limit
  returning q.used into v_used;

  if v_used is null then
    -- Kuota habis: samakan counter dengan hitungan efektif supaya
    -- tampilan sisa kuota tidak berbohong, lalu tolak.
    select greatest(q.used, v_history) into v_used
    from public.screenplay_ai_daily_quota q
    where q.user_id = p_user_id and q.tanggal_wib = v_tanggal;
    update public.screenplay_ai_daily_quota q
    set used = v_used, updated_at = now()
    where q.user_id = p_user_id
      and q.tanggal_wib = v_tanggal
      and q.used < v_used;
    return query select false, v_used, v_tanggal;
  end if;

  return query select true, v_used, v_tanggal;
end;
$$;

-- Pengembalian reservasi: HANYA dipanggil Edge bila provider gagal
-- sebelum token/delta pertama. Batal sesudah delta pertama, gagal di
-- tengah stream, dan simpan riwayat gagal TIDAK di-refund (jawaban
-- sudah dihasilkan/dipanen klien). Tanggal dibawa dari hasil reserve
-- supaya refund sesudah tengah malam WIB tetap mengenai hari yang
-- benar.
create or replace function public.refund_screenplay_ai_quota(
  p_user_id uuid,
  p_tanggal_wib date
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_used integer;
begin
  update public.screenplay_ai_daily_quota q
  set used = greatest(q.used - 1, 0),
      updated_at = now()
  where q.user_id = p_user_id
    and q.tanggal_wib = p_tanggal_wib
  returning q.used into v_used;
  return coalesce(v_used, 0);
end;
$$;

revoke all on function public.reserve_screenplay_ai_quota(uuid, integer)
  from public, anon, authenticated;
revoke all on function public.refund_screenplay_ai_quota(uuid, date)
  from public, anon, authenticated;
grant execute on function public.reserve_screenplay_ai_quota(uuid, integer)
  to service_role;
grant execute on function public.refund_screenplay_ai_quota(uuid, date)
  to service_role;

-- Backfill counter hari ini (WIB) dari riwayat yang sudah ada,
-- supaya deploy di tengah hari tidak memberi kuota dobel.
insert into public.screenplay_ai_daily_quota (user_id, tanggal_wib, used)
select m.owner_id,
       (now() at time zone 'Asia/Jakarta')::date,
       count(*)::integer
from public.screenplay_ai_messages m
where m.role = 'user'
  and m.created_at >=
    (((now() at time zone 'Asia/Jakarta')::date)::timestamp
      at time zone 'Asia/Jakarta')
group by m.owner_id
on conflict (user_id, tanggal_wib) do update
  set used = greatest(public.screenplay_ai_daily_quota.used, excluded.used),
      updated_at = now();

comment on table public.screenplay_ai_daily_quota is
  'Counter kuota Asisten Naskah AI per pengguna per hari WIB (audit 233). Ditulis hanya Edge Function sinebot-chat via RPC reserve/refund service-role; menghapus naskah/riwayat tidak me-reset kuota.';

-- =====================================================================
-- 2) Pencarian kolaborator anti-enumerasi
-- =====================================================================
-- Wildcard %/_/\ di-escape (query "%" tidak lagi mengembalikan semua
-- orang), email hanya cocok PERSIS (bukan substring), admin/founder
-- tidak pernah muncul, dan pemanggil harus siswa SMA/SMK atau
-- mentor/admin/founder (SMP + jenjang kosong ditolak = Cilik).
create or replace function public.search_screenplay_collaborators(p_query text)
returns table (id uuid, name text, role text, jenjang text)
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_q text := btrim(coalesce(p_query, ''));
  v_pattern text;
begin
  if auth.uid() is null or char_length(v_q) < 3 or char_length(v_q) > 100 then
    return;
  end if;
  if not exists (
    select 1 from public.profiles caller
    where caller.id = auth.uid()
      and (
        caller.role in ('mentor', 'admin', 'founder')
        or (caller.role = 'siswa' and caller.jenjang in ('sma', 'smk'))
      )
  ) then
    return;
  end if;

  v_pattern := '%'
    || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_')
    || '%';

  return query
    select p.id,
           case when p.role = 'mentor' then 'Mentor Sineas' else p.name end,
           p.role,
           p.jenjang
    from public.profiles p
    where p.id <> auth.uid()
      and (
        (p.role = 'siswa' and p.jenjang in ('sma', 'smk'))
        or p.role = 'mentor'
      )
      and (
        p.name ilike v_pattern escape '\'
        or lower(p.email) = lower(v_q)
      )
    order by p.role, p.name
    limit 10;
end;
$$;

revoke all on function public.search_screenplay_collaborators(text)
  from public, anon;
grant execute on function public.search_screenplay_collaborators(text)
  to authenticated;

-- Gerbang kolaborasi diperketat sejalan: pemilik siswa harus
-- SMA/SMK (jenjang kosong = Cilik, tidak ikut co-writing), undangan
-- hanya siswa SMA/SMK atau mentor (admin/founder tidak diundang
-- sebagai kolaborator; pengawasan mereka lewat shared_with_mentor).
create or replace function public.screenplay_collab_allowed(
  p_screenplay_id uuid,
  p_user_id uuid
)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.screenplays s
    join public.profiles owner_p on owner_p.id = s.owner_id
    join public.profiles invitee on invitee.id = p_user_id
    where s.id = p_screenplay_id
      and s.mode = 'muda'
      and s.owner_id <> p_user_id
      and (owner_p.role <> 'siswa' or owner_p.jenjang in ('sma', 'smk'))
      and (
        (invitee.role = 'siswa' and invitee.jenjang in ('sma', 'smk'))
        or invitee.role = 'mentor'
      )
  );
$$;

revoke all on function public.screenplay_collab_allowed(uuid, uuid)
  from public, anon;
grant execute on function public.screenplay_collab_allowed(uuid, uuid)
  to authenticated;

revoke all on function public.is_screenplay_collaborator(uuid, boolean)
  from public, anon;
grant execute on function public.is_screenplay_collaborator(uuid, boolean)
  to authenticated;

-- =====================================================================
-- 3) Presence channel private ruang-naskah-<screenplay_id>
-- =====================================================================
-- Pola resmi Supabase Realtime Authorization: RLS sudah aktif di
-- realtime.messages (JANGAN alter table ... enable row level
-- security — gagal must-be-owner), policy select = menerima,
-- insert = mengirim/track, realtime.topic() = nama channel,
-- kolom extension membedakan 'presence' vs 'broadcast'. Di sini
-- HANYA presence yang diizinkan (broadcast tidak dipakai Ruang
-- Naskah); postgres_changes tetap diatur RLS tabel screenplays.
-- Batas yang harus diketahui koordinator:
--  * Policy hanya bekerja bila klien membuka channel dengan
--    config: { private: true } (pekerja UI). Channel publik bernama
--    sama tidak menerima presence channel private, tetapi klien
--    lama yang masih publik bisa ditipu presence palsu di channel
--    publiknya sendiri.
--  * Penegakan penuh project-wide butuh mematikan "Allow public
--    access to channels" di Realtime Settings — JANGAN dimatikan
--    sekarang: channel lain (notifikasi, komunitas, project chat)
--    masih publik dan akan ditolak PrivateOnly.
--  * Otorisasi di-cache per koneksi; kolaborator yang dicabut bisa
--    tetap menerima presence sampai JWT-nya berganti/koneksi putus.
create or replace function public.can_access_screenplay_presence(p_topic text)
returns boolean
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null or p_topic is null
     or p_topic !~ '^ruang-naskah-[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    return false;
  end if;
  v_id := substring(p_topic from 14)::uuid;
  return exists (
    select 1
    from public.screenplays s
    where s.id = v_id
      and s.mode = 'muda'
      and (
        s.owner_id = auth.uid()
        or public.is_screenplay_collaborator(s.id)
        or (s.shared_with_mentor
            and (public.is_mentor() or public.is_admin()
                 or public.is_founder()))
      )
  );
end;
$$;

revoke all on function public.can_access_screenplay_presence(text)
  from public, anon;
grant execute on function public.can_access_screenplay_presence(text)
  to authenticated;

do $$
begin
  if exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'realtime' and c.relname = 'messages'
  ) then
    execute 'drop policy if exists ruang_naskah_presence_select '
         || 'on realtime.messages';
    execute $pol$
      create policy ruang_naskah_presence_select
        on realtime.messages
        for select to authenticated
        using (
          realtime.messages.extension = 'presence'
          and public.can_access_screenplay_presence(
            (select realtime.topic()))
        )
    $pol$;
    execute 'drop policy if exists ruang_naskah_presence_insert '
         || 'on realtime.messages';
    execute $pol$
      create policy ruang_naskah_presence_insert
        on realtime.messages
        for insert to authenticated
        with check (
          realtime.messages.extension = 'presence'
          and public.can_access_screenplay_presence(
            (select realtime.topic()))
        )
    $pol$;
  else
    raise notice '233: realtime.messages tidak ada; policy presence dilewati.';
  end if;
end $$;

-- =====================================================================
-- 4) Komentar anti-impersonasi + kolaborator bisa resolve
-- =====================================================================
-- Policy lama: with check tidak memuat penulis/kolaborator, jadi
-- kolaborator tidak bisa menandai komentarnya sendiri selesai.
-- Sekarang using = with check = penulis ATAU kolaborator ATAU
-- pemilik/mentor terbagi; trigger di bawah yang membedakan kolom
-- mana boleh diubah siapa.
drop policy if exists screenplay_comments_update
  on public.screenplay_comments;
create policy screenplay_comments_update
  on public.screenplay_comments
  for update to authenticated
  using (
    author_id = auth.uid()
    or public.is_screenplay_collaborator(screenplay_id)
    or exists (
      select 1 from public.screenplays s
      where s.id = screenplay_id
        and (s.owner_id = auth.uid()
             or (s.shared_with_mentor
                 and (public.is_mentor() or public.is_admin()
                      or public.is_founder())))
    )
  )
  with check (
    author_id = auth.uid()
    or public.is_screenplay_collaborator(screenplay_id)
    or exists (
      select 1 from public.screenplays s
      where s.id = screenplay_id
        and (s.owner_id = auth.uid()
             or (s.shared_with_mentor
                 and (public.is_mentor() or public.is_admin()
                      or public.is_founder())))
    )
  );

create or replace function public.guard_screenplay_comment_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Service-role/postgres (auth.uid() null) dibiarkan untuk perbaikan
  -- data oleh koordinator; pengguna login selalu terikat aturan ini.
  if auth.uid() is null then
    return new;
  end if;
  if new.author_id <> old.author_id
     or new.screenplay_id <> old.screenplay_id
     or new.created_at <> old.created_at
     or new.id <> old.id then
    raise exception 'Penulis dan naskah komentar tidak bisa diubah.';
  end if;
  if (new.body is distinct from old.body
      or new.quote is distinct from old.quote
      or new.element_id is distinct from old.element_id)
     and auth.uid() <> old.author_id then
    raise exception 'Isi komentar hanya bisa diubah penulisnya.';
  end if;
  -- resolved: penulis, pemilik, kolaborator, atau mentor terbagi.
  -- Policy update sudah membatasi pelaku ke himpunan itu; cek ulang
  -- di trigger supaya perubahan policy kelak tidak membuka celah.
  if new.resolved is distinct from old.resolved
     and auth.uid() <> old.author_id
     and not public.is_screenplay_collaborator(old.screenplay_id)
     and not exists (
       select 1 from public.screenplays s
       where s.id = old.screenplay_id
         and (s.owner_id = auth.uid()
              or (s.shared_with_mentor
                  and (public.is_mentor() or public.is_admin()
                       or public.is_founder())))
     ) then
    raise exception 'Komentar ini tidak bisa kamu tandai selesai.';
  end if;
  return new;
end;
$$;

drop trigger if exists screenplay_comments_guard
  on public.screenplay_comments;
create trigger screenplay_comments_guard
  before update on public.screenplay_comments
  for each row execute function public.guard_screenplay_comment_update();

-- =====================================================================
-- 5) Batas ukuran jsonb + jumlah array + gambar storyboard
-- =====================================================================
-- Batas longgar untuk pelajar (naskah film pendek s.d. ±120 halaman
-- teks jauh di bawah 1 MB), tapi menutup penyimpanan blob tak
-- terbatas di baris naskah. shots 4 MB: gambar storyboard maks
-- 400 KB per file di UI = ±533 KB sesudah base64, jadi ±7 gambar
-- penuh (lebih banyak bila gambarnya kecil). revisions 2 MB =
-- snapshot elements+cards berulang (UI menyimpan maks 10).
alter table public.screenplays
  drop constraint if exists screenplays_elements_size,
  drop constraint if exists screenplays_cards_size,
  drop constraint if exists screenplays_character_cards_size,
  drop constraint if exists screenplays_ideas_size,
  drop constraint if exists screenplays_production_size,
  drop constraint if exists screenplays_shots_size,
  drop constraint if exists screenplays_revisions_size;
alter table public.screenplays
  add constraint screenplays_elements_size check (
    pg_column_size(elements) <= 1048576
    and case when jsonb_typeof(elements) = 'array'
             then jsonb_array_length(elements) <= 5000 else false end),
  add constraint screenplays_cards_size check (
    pg_column_size(cards) <= 524288
    and case when jsonb_typeof(cards) = 'array'
             then jsonb_array_length(cards) <= 500 else false end),
  add constraint screenplays_character_cards_size check (
    pg_column_size(character_cards) <= 524288
    and case when jsonb_typeof(character_cards) = 'array'
             then jsonb_array_length(character_cards) <= 200 else false end),
  add constraint screenplays_ideas_size check (
    pg_column_size(ideas) <= 524288
    and case when jsonb_typeof(ideas) = 'array'
             then jsonb_array_length(ideas) <= 500 else false end),
  add constraint screenplays_production_size check (
    pg_column_size(production) <= 524288),
  add constraint screenplays_shots_size check (
    pg_column_size(shots) <= 4194304
    and case when jsonb_typeof(shots) = 'array'
             then jsonb_array_length(shots) <= 300 else false end),
  add constraint screenplays_revisions_size check (
    pg_column_size(revisions) <= 2097152
    and case when jsonb_typeof(revisions) = 'array'
             then jsonb_array_length(revisions) <= 20 else false end);

alter table public.screenplay_versions
  drop constraint if exists screenplay_versions_snapshot_size;
alter table public.screenplay_versions
  add constraint screenplay_versions_snapshot_size check (
    pg_column_size(snapshot) <= 1048576);

alter table public.screenplay_ai_messages
  drop constraint if exists screenplay_ai_messages_meta_size;
alter table public.screenplay_ai_messages
  add constraint screenplay_ai_messages_meta_size check (
    pg_column_size(meta) <= 16384);

-- Validasi isi yang tidak bisa dinyatakan check constraint:
-- data-URL gambar storyboard (raster saja, tanpa SVG; maks ±400 KB
-- biner = 560.000 karakter base64), array bersarang production,
-- dan panjang teks per elemen.
create or replace function public.validate_screenplay_jsonb()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_img text;
  v_key text;
begin
  for v_item in select value from jsonb_array_elements(new.shots) loop
    if jsonb_typeof(v_item) = 'object'
       and v_item ? 'image'
       and v_item -> 'image' <> 'null'::jsonb then
      if jsonb_typeof(v_item -> 'image') <> 'string' then
        raise exception 'Gambar storyboard harus berupa data-URL gambar.';
      end if;
      v_img := v_item ->> 'image';
      if v_img <> '' and (
        char_length(v_img) > 560000
        or v_img !~ '^data:image/(png|jpeg|webp|gif|avif);base64,[A-Za-z0-9+/]+={0,2}$'
      ) then
        raise exception
          'Gambar storyboard harus gambar png/jpeg/webp/gif/avif maksimal 400 KB.';
      end if;
    end if;
  end loop;

  if jsonb_typeof(new.production) = 'object' then
    for v_key in select jsonb_object_keys(new.production) loop
      if jsonb_typeof(new.production -> v_key) = 'array'
         and jsonb_array_length(new.production -> v_key) > 500 then
        raise exception 'Data produksi terlalu banyak (maksimal 500 baris per bagian).';
      end if;
    end loop;
  end if;

  for v_item in select value from jsonb_array_elements(new.elements) loop
    if jsonb_typeof(v_item) = 'object'
       and jsonb_typeof(v_item -> 'text') = 'string'
       and char_length(v_item ->> 'text') > 20000 then
      raise exception 'Satu elemen naskah maksimal 20.000 karakter.';
    end if;
  end loop;

  return new;
end;
$$;

drop trigger if exists screenplays_validate_jsonb on public.screenplays;
create trigger screenplays_validate_jsonb
  before insert or update of shots, production, elements
  on public.screenplays
  for each row execute function public.validate_screenplay_jsonb();

-- Batas jumlah baris: 100 naskah/pengguna, 50 versi/naskah,
-- 20 kolaborator/naskah. Advisory lock per kunci membuat hitungan
-- tidak balapan antar-request bersamaan.
create or replace function public.guard_ruang_naskah_counts()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row jsonb := to_jsonb(new);
begin
  if tg_table_name = 'screenplays' then
    perform pg_advisory_xact_lock(
      hashtext('screenplay-count:' || (v_row ->> 'owner_id')));
    if (select count(*) from public.screenplays
        where owner_id = (v_row ->> 'owner_id')::uuid) >= 100 then
      raise exception 'Batas 100 naskah tercapai. Hapus atau arsipkan naskah lama dulu.';
    end if;
  elsif tg_table_name = 'screenplay_versions' then
    perform pg_advisory_xact_lock(
      hashtext('screenplay-version-count:' || (v_row ->> 'screenplay_id')));
    if (select count(*) from public.screenplay_versions
        where screenplay_id = (v_row ->> 'screenplay_id')::uuid) >= 50 then
      raise exception 'Batas 50 riwayat versi per naskah tercapai. Hapus versi lama dulu.';
    end if;
  elsif tg_table_name = 'screenplay_collaborators' then
    perform pg_advisory_xact_lock(
      hashtext('screenplay-collab-count:' || (v_row ->> 'screenplay_id')));
    if (select count(*) from public.screenplay_collaborators
        where screenplay_id = (v_row ->> 'screenplay_id')::uuid) >= 20 then
      raise exception 'Batas 20 kolaborator per naskah tercapai.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists screenplays_count_guard on public.screenplays;
create trigger screenplays_count_guard
  before insert on public.screenplays
  for each row execute function public.guard_ruang_naskah_counts();
drop trigger if exists screenplay_versions_count_guard
  on public.screenplay_versions;
create trigger screenplay_versions_count_guard
  before insert on public.screenplay_versions
  for each row execute function public.guard_ruang_naskah_counts();
drop trigger if exists screenplay_collaborators_count_guard
  on public.screenplay_collaborators;
create trigger screenplay_collaborators_count_guard
  before insert on public.screenplay_collaborators
  for each row execute function public.guard_ruang_naskah_counts();

-- =====================================================================
-- 6) Grant: riwayat AI & versi tidak bisa ditulis klien
-- =====================================================================
-- Default privileges Supabase memberi DML ke anon/authenticated pada
-- tabel baru; migrasi 229/230 hanya revoke dari public/anon, jadi
-- authenticated kemungkinan masih memegang grant insert/update/
-- delete yang selama ini hanya ditahan RLS. Cabut eksplisit.
-- Default privileges GLOBAL sengaja tidak diubah di sini (bisa
-- mematahkan migrasi fitur lain yang mengandalkannya); setiap tabel
-- Ruang Naskah dirapikan satu per satu di bawah.
revoke insert, update, delete, truncate, references, trigger
  on public.screenplay_ai_messages from public, anon, authenticated;
grant select on public.screenplay_ai_messages to authenticated;

revoke update, truncate, references, trigger
  on public.screenplay_versions from public, anon, authenticated;
grant select, insert, delete on public.screenplay_versions to authenticated;

revoke truncate, references, trigger
  on public.screenplays, public.screenplay_comments,
     public.screenplay_collaborators, public.mentor_screenplay_templates
  from public, anon, authenticated;
grant select, insert, update, delete
  on public.screenplays, public.screenplay_comments,
     public.screenplay_collaborators, public.mentor_screenplay_templates
  to authenticated;

-- Fungsi trigger tidak perlu bisa dieksekusi siapa pun lewat API.
revoke all on function public.ruang_naskah_touch()
  from public, anon, authenticated;
revoke all on function public.guard_screenplay_collaborator_update()
  from public, anon, authenticated;
revoke all on function public.guard_screenplay_comment_update()
  from public, anon, authenticated;
revoke all on function public.validate_screenplay_jsonb()
  from public, anon, authenticated;
revoke all on function public.guard_ruang_naskah_counts()
  from public, anon, authenticated;

-- =====================================================================
-- 7) Kolaborator: title/author_name terkunci, identitas dari server
-- =====================================================================
create or replace function public.guard_screenplay_collaborator_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null then
    if new.id <> old.id
       or new.owner_id <> old.owner_id
       or new.created_at <> old.created_at then
      raise exception 'Identitas naskah tidak bisa diubah.';
    end if;
    if auth.uid() <> old.owner_id then
      if old.mode = 'cilik' or new.mode = 'cilik' then
        raise exception 'Kolaborasi tidak tersedia untuk Sineas Cilik.';
      end if;
      if new.title is distinct from old.title
         or new.author_name is distinct from old.author_name
         or new.template <> old.template
         or new.mode <> old.mode
         or new.shared_with_mentor <> old.shared_with_mentor
         or new.assignment_id is distinct from old.assignment_id
         or new.final_project_id is distinct from old.final_project_id
         or new.archived_at is distinct from old.archived_at then
        raise exception
          'Kolaborator tidak boleh mengubah judul, nama penulis, atau pengaturan pemilik naskah.';
      end if;
    end if;
  end if;
  return new;
end;
$$;

-- display_name/role_label SELALU dari profiles; kiriman klien
-- diabaikan (anti menyamar jadi "Mentor Sineas"/orang lain).
create or replace function public.fill_screenplay_collaborator_identity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_name text;
begin
  if tg_op = 'UPDATE'
     and (new.screenplay_id <> old.screenplay_id
          or new.user_id <> old.user_id
          or new.invited_by <> old.invited_by) then
    raise exception 'Kolaborator tidak bisa dipindah ke naskah atau orang lain.';
  end if;
  select p.role, p.name into v_role, v_name
  from public.profiles p
  where p.id = new.user_id;
  if v_role is null then
    raise exception 'Profil kolaborator tidak ditemukan.';
  end if;
  new.display_name := case
    when v_role = 'mentor' then 'Mentor Sineas'
    when v_role = 'admin' then 'Admin SINEVERSE'
    when v_role = 'founder' then 'Founder'
    else coalesce(nullif(btrim(v_name), ''), 'Siswa SINEVERSE')
  end;
  new.role_label := case v_role
    when 'mentor' then 'Mentor Sineas'
    when 'siswa' then 'Siswa Sineas Muda'
    when 'admin' then 'Admin'
    when 'founder' then 'Founder'
    else v_role
  end;
  return new;
end;
$$;

drop trigger if exists screenplay_collaborators_identity
  on public.screenplay_collaborators;
create trigger screenplay_collaborators_identity
  before insert or update on public.screenplay_collaborators
  for each row execute function public.fill_screenplay_collaborator_identity();

revoke all on function public.fill_screenplay_collaborator_identity()
  from public, anon, authenticated;

-- Rapikan baris lama yang mungkin sudah terisi nama samaran.
update public.screenplay_collaborators c
set display_name = c.display_name
where exists (select 1 from public.profiles p where p.id = c.user_id);

-- Daftar kolaborator tidak lagi terbuka untuk admin/founder secara
-- menyeluruh: hanya pemilik, kolaborator itu sendiri, dan sesama
-- kolaborator naskah yang sama.
drop policy if exists screenplay_collaborators_select
  on public.screenplay_collaborators;
create policy screenplay_collaborators_select
  on public.screenplay_collaborators
  for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_screenplay_collaborator(screenplay_id)
    or exists (
      select 1 from public.screenplays s
      where s.id = screenplay_id and s.owner_id = auth.uid()
    )
  );

-- Draf template mentor hanya pemiliknya; yang terbit untuk semua
-- login. Admin/founder tidak lagi membaca draf orang lain.
drop policy if exists mentor_templates_select
  on public.mentor_screenplay_templates;
create policy mentor_templates_select
  on public.mentor_screenplay_templates
  for select to authenticated
  using (published or mentor_id = auth.uid());

-- =====================================================================
-- 8) Mode vs jenjang + tautan assignment/final_project
-- =====================================================================
-- Siswa SMP dan siswa jenjang kosong hanya boleh mode 'cilik'
-- (jenjang kosong diperlakukan Cilik). Siswa SMA/SMK tetap boleh
-- memakai mode cilik sukarela (tombol Mode Cilik di UI). Validasi
-- mode saat insert dan saat mode diubah; baris lama tidak dikunci
-- dari penyimpanan biasa, tetapi gerbang kolaborasi/AI tetap
-- memperlakukan jenjang kosong sebagai Cilik.
-- assignment_id: siswa harus terdaftar di course penugasan itu
-- (assignments -> lessons -> modules -> enrollments).
-- final_project_id: siswa harus pemilik/anggota proyek itu.
-- Mentor/admin/founder tidak dibatasi tautan (pengelolaan/demo).
create or replace function public.validate_screenplay_owner_links()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_jenjang text;
begin
  select p.role, p.jenjang into v_role, v_jenjang
  from public.profiles p
  where p.id = new.owner_id;

  if v_role = 'siswa'
     and new.mode = 'muda'
     and (v_jenjang is null or v_jenjang = 'smp')
     and (tg_op = 'INSERT' or new.mode is distinct from old.mode) then
    raise exception
      'Mode Sineas Muda hanya untuk siswa SMA/SMK. Naskah ini memakai Mode Sineas Cilik.';
  end if;

  if v_role = 'siswa' and new.assignment_id is not null
     and (tg_op = 'INSERT'
          or new.assignment_id is distinct from old.assignment_id) then
    if not exists (
      select 1
      from public.assignments a
      join public.lessons l on l.id = a.lesson_id
      join public.modules m on m.id = l.module_id
      join public.enrollments e
        on e.course_id = m.course_id and e.user_id = new.owner_id
      where a.id = new.assignment_id
    ) then
      raise exception 'Penugasan itu bukan dari kursus yang kamu ikuti.';
    end if;
  end if;

  if v_role = 'siswa' and new.final_project_id is not null
     and (tg_op = 'INSERT'
          or new.final_project_id is distinct from old.final_project_id) then
    if not exists (
      select 1
      from public.final_projects fp
      where fp.id = new.final_project_id
        and (
          fp.owner_id = new.owner_id
          or exists (
            select 1 from public.final_project_members fm
            where fm.project_id = fp.id and fm.user_id = new.owner_id
          )
        )
    ) then
      raise exception 'Proyek Akhir itu bukan proyekmu.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists screenplays_validate_owner_links
  on public.screenplays;
create trigger screenplays_validate_owner_links
  before insert or update on public.screenplays
  for each row execute function public.validate_screenplay_owner_links();

revoke all on function public.validate_screenplay_owner_links()
  from public, anon, authenticated;

-- =====================================================================
-- 9) Riwayat versi untuk kolaborator (konsisten dengan revisi)
-- =====================================================================
-- Kolaborator (lihat/sunting) membaca versi; kolaborator edit dan
-- pemilik menyimpan versi baru; pemilik naskah membaca/menghapus
-- semua versi naskahnya termasuk buatan kolaborator. Tidak ada
-- policy/grant update: versi bersifat tetap sesudah disimpan.
drop policy if exists screenplay_versions_select
  on public.screenplay_versions;
create policy screenplay_versions_select
  on public.screenplay_versions
  for select to authenticated
  using (
    owner_id = auth.uid()
    or public.is_screenplay_collaborator(screenplay_id)
    or exists (
      select 1 from public.screenplays s
      where s.id = screenplay_id
        and (s.owner_id = auth.uid()
             or (s.shared_with_mentor
                 and (public.is_mentor() or public.is_admin()
                      or public.is_founder())))
    )
  );

drop policy if exists screenplay_versions_insert
  on public.screenplay_versions;
create policy screenplay_versions_insert
  on public.screenplay_versions
  for insert to authenticated
  with check (
    owner_id = auth.uid()
    and exists (
      select 1 from public.screenplays s
      where s.id = screenplay_id
        and (s.owner_id = auth.uid()
             or public.is_screenplay_collaborator(s.id, true))
    )
  );

drop policy if exists screenplay_versions_delete
  on public.screenplay_versions;
create policy screenplay_versions_delete
  on public.screenplay_versions
  for delete to authenticated
  using (
    owner_id = auth.uid()
    or exists (
      select 1 from public.screenplays s
      where s.id = screenplay_id and s.owner_id = auth.uid()
    )
  );

comment on column public.screenplays.shots is
  'Shot list/storyboard per naskah: [{id,scene,number,type,angle,movement,duration,note,image}]. image hanya data-URL raster maks ±400 KB (audit 233); total shots maks 4 MB.';
comment on table public.screenplay_versions is
  'Riwayat versi naskah. Pemilik + kolaborator edit menyimpan; pemilik/kolaborator/mentor terbagi membaca; tidak bisa di-update klien (audit 233).';
