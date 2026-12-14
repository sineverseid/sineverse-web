-- 132 (14 Des 2026) — Coretan Founder tampil di verifikasi publik
-- sertifikat kelulusan.
--
-- Masalah: sertifikat kelulusan yang terbit sebelum Founder menyimpan
-- coretan (mis. SVS-ACD-2026-0002) tidak punya snapshot, dan RPC lama
-- menolak anon, sehingga halaman verifikasi publik hanya menampilkan
-- stempel tanpa tanda tangan.
--
-- Perbaikan: untuk sertifikat kelulusan (type='academy') yang VALID,
-- render memakai snapshot per sertifikat bila ada; bila kosong,
-- memakai coretan Founder tersimpan saat ini. Tabel
-- founder_signatures dan certificate_founder_signatures tetap privat
-- (RLS tanpa policy publik); satu-satunya jalan keluar gambar adalah
-- RPC ini, terikat nomor serial persis sertifikat kelulusan valid —
-- gambar yang sama yang memang tercetak pada sertifikatnya. Sertifikat
-- dicabut/tidak aktif: hanya pemilik atau Founder yang bisa membaca.

create or replace function public.get_graduation_certificate_signature(p_serial text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_cert record;
  v_image text;
begin
  select c.id, c.user_id, c.status
    into v_cert
  from public.certificates c
  where c.serial = upper(btrim(coalesce(p_serial, '')))
    and c.type = 'academy';
  if not found then
    return null;
  end if;

  if v_cert.status <> 'valid'
     and not (v_uid is not null and (v_cert.user_id = v_uid or public.is_founder())) then
    return null;
  end if;

  -- Snapshot saat penerbitan menang; sertifikat lama tanpa snapshot
  -- memakai coretan Founder tersimpan saat ini.
  select s.image_data into v_image
  from public.certificate_founder_signatures s
  where s.certificate_id = v_cert.id;
  if v_image is not null then
    return v_image;
  end if;

  select fs.image_data into v_image
  from public.founder_signatures fs
  join public.profiles p on p.id = fs.founder_id
  where p.role = 'founder'
  order by fs.updated_at desc
  limit 1;
  return v_image;
end;
$$;
revoke all on function public.get_graduation_certificate_signature(text) from public;
grant execute on function public.get_graduation_certificate_signature(text) to anon, authenticated;
