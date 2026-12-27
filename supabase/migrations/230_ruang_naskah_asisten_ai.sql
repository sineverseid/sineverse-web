-- Migrasi 230: Asisten Naskah AI di Ruang Naskah SINEVERSE (27 Des 2026).
-- Riwayat chat terbimbing siswa dengan Asisten Naskah (mode
-- 'ruang-naskah' pada Edge Function sinebot-chat): siswa bertanya bebas
-- seputar naskahnya, chip aksi hanya jalan pintas. Asisten membantu
-- proses (kerangka, arah, ejaan/format, contoh latihan berlabel,
-- struktur, istilah) dan tidak menuliskan adegan/dialog/tugas siswa.
--
-- Transparansi mentor: riwayat ini BUKAN DM bebas. Pemilik naskah bisa
-- membaca riwayatnya sendiri; mentor/admin/founder hanya bisa membaca
-- riwayat naskah yang dibagikan siswa (shared_with_mentor, pola yang
-- sama dengan migrasi 229), supaya bantuan AI yang diterima siswa
-- terbuka dan bisa ditinjau Mentor Sineas.
--
-- Kuota: 30 pesan AI per siswa per hari (Asia/Jakarta) dihitung Edge
-- Function dari baris role='user' tabel ini sejak awal hari WIB.
-- Karena itu riwayat tidak boleh bisa dipalsukan/diubah/dihapus siswa
-- atau mentor: authenticated hanya diberi SELECT; INSERT/UPDATE/DELETE
-- hanya lewat service-role Edge Function (yang melewati RLS setelah
-- memeriksa kepemilikan naskah, consent SMP, dan kuota).

create table if not exists public.screenplay_ai_messages (
  id uuid primary key default gen_random_uuid(),
  screenplay_id uuid not null references public.screenplays(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('user', 'ai')),
  kind text not null default 'chat' check (char_length(kind) <= 30),
  content text not null check (char_length(content) between 1 and 4000),
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Riwayat per naskah (urutan chat) + hitung kuota harian per pemilik.
create index if not exists screenplay_ai_messages_parent_idx
  on public.screenplay_ai_messages(screenplay_id, created_at);
create index if not exists screenplay_ai_messages_owner_idx
  on public.screenplay_ai_messages(owner_id, created_at);

alter table public.screenplay_ai_messages enable row level security;

revoke all on public.screenplay_ai_messages from public, anon;
-- Hanya SELECT untuk authenticated. Tanpa grant insert/update/delete,
-- tidak ada policy tulis yang perlu dibuat: satu-satunya penulis adalah
-- Edge Function sinebot-chat lewat service-role.
grant select on public.screenplay_ai_messages to authenticated;

-- Baca: pemilik riwayat, atau mentor/admin/founder pada naskah yang
-- dibagikan siswa (shared_with_mentor) — pola persis migrasi 229.
drop policy if exists screenplay_ai_messages_select on public.screenplay_ai_messages;
create policy screenplay_ai_messages_select on public.screenplay_ai_messages
  for select to authenticated
  using (
    owner_id = auth.uid()
    or exists (
      select 1 from public.screenplays s
      where s.id = screenplay_id and s.shared_with_mentor
        and (public.is_mentor() or public.is_admin() or public.is_founder())
    )
  );

comment on table public.screenplay_ai_messages is
  'Riwayat Asisten Naskah AI per naskah Ruang Naskah. Ditulis hanya oleh Edge Function sinebot-chat (service-role); authenticated hanya SELECT. Pemilik membaca riwayatnya; mentor/admin/founder hanya pada naskah shared_with_mentor (transparansi). Kuota 30 pesan user/hari WIB dihitung dari tabel ini.';
comment on column public.screenplay_ai_messages.kind is
  'Jenis pesan: chat (bebas) atau chip aksi kerangka/arah/ejaan/latihan/struktur/istilah.';
comment on column public.screenplay_ai_messages.meta is
  'Metadata jawaban AI: {kerangka, provider, cilik_restricted}. Baris user berisi objek kosong.';
