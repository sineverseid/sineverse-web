-- Migrasi 220: Founder/admin bisa menghapus permanen pesan Dinding
-- Semangat dari Moderasi & Keamanan (perintah Arif 23 Des 2026).
-- Penghapusan hanya lewat RPC security definer dan dicatat sebagai
-- tindakan moderasi. Tombol Laporkan publik dihapus dari tampilan;
-- fungsi laporan lama tidak lagi dipakai antarmuka.

create or replace function public.delete_dinding_semangat(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted int;
begin
  if auth.uid() is null
     or not (public.is_admin() or public.is_founder()) then
    raise exception 'Hanya admin atau Founder yang bisa menghapus pesan Dinding Semangat.';
  end if;

  delete from public.dinding_semangat
  where id = p_id;
  get diagnostics v_deleted = row_count;

  if v_deleted = 0 then
    return false;
  end if;

  insert into public.moderation_actions
    (actor_id, action, target_type, target_id, reason)
  values
    (auth.uid(), 'hapus_konten', 'dinding_semangat', p_id,
     'Pesan Dinding Semangat dihapus permanen dari Moderasi & Keamanan.');

  return true;
end;
$$;

revoke all on function public.delete_dinding_semangat(uuid) from public;
revoke all on function public.delete_dinding_semangat(uuid) from anon;
grant execute on function public.delete_dinding_semangat(uuid) to authenticated;
