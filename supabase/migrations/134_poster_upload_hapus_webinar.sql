-- 134: upload poster webinar langsung + hapus webinar (15 Des 2026).
-- Poster diunggah admin dari perangkat ke bucket webinar-posters.
-- Aplikasi mengompres/mengecilkan gambar di browser sebelum unggah,
-- jadi tidak ada batas MB yang menolak pilihan admin di UI/server aplikasi.
-- Bucket publik untuk tampil di halaman webinar; tulis/hapus hanya admin.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'webinar-posters', 'webinar-posters', true, null,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
)
on conflict (id) do update set
  public = true,
  file_size_limit = null,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "webinar_posters_select_public" on storage.objects;
create policy "webinar_posters_select_public" on storage.objects
for select to anon, authenticated
using (bucket_id = 'webinar-posters');

drop policy if exists "webinar_posters_insert_admin" on storage.objects;
create policy "webinar_posters_insert_admin" on storage.objects
for insert to authenticated
with check (bucket_id = 'webinar-posters' and public.is_admin());

drop policy if exists "webinar_posters_update_admin" on storage.objects;
create policy "webinar_posters_update_admin" on storage.objects
for update to authenticated
using (bucket_id = 'webinar-posters' and public.is_admin())
with check (bucket_id = 'webinar-posters' and public.is_admin());

drop policy if exists "webinar_posters_delete_admin" on storage.objects;
create policy "webinar_posters_delete_admin" on storage.objects
for delete to authenticated
using (bucket_id = 'webinar-posters' and public.is_admin());

-- Hapus webinar hanya admin. Webinar yang sudah mempunyai peserta
-- terkonfirmasi atau sertifikat terkait tidak boleh dihapus permanen
-- supaya riwayat pembayaran/sertifikat tidak hilang; gunakan status
-- Dibatalkan. Pendaftar menunggu/ditolak ikut terhapus bersama webinar.
create or replace function public.admin_delete_webinar(p_webinar_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_title text;
  v_confirmed int;
  v_certificates int;
  v_registrants int;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat menghapus webinar.';
  end if;

  select title into v_title
  from public.webinars
  where id = p_webinar_id
  for update;
  if not found then
    raise exception 'Webinar tidak ditemukan.';
  end if;

  select
    count(*) filter (where payment_status = 'terkonfirmasi'),
    count(*) filter (where certificate_serial is not null),
    count(*)
  into v_confirmed, v_certificates, v_registrants
  from public.webinar_registrations
  where webinar_id = p_webinar_id;

  if v_confirmed > 0 or v_certificates > 0 then
    raise exception
      'Webinar tidak dapat dihapus karena sudah ada % peserta terkonfirmasi dan % sertifikat terkait. Ubah statusnya menjadi Dibatalkan agar riwayat tetap tersimpan.',
      v_confirmed, v_certificates;
  end if;

  delete from public.webinars where id = p_webinar_id;

  return jsonb_build_object(
    'deleted', true,
    'title', v_title,
    'registrants_deleted', v_registrants
  );
end;
$$;
revoke all on function public.admin_delete_webinar(uuid) from public, anon;
grant execute on function public.admin_delete_webinar(uuid) to authenticated;
