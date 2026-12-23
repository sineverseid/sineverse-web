-- 217: Perbaikan moderasi Komunitas (23 Des 2026).
-- Penyebab error "Gagal menyimpan perubahan" saat klik Tampilkan pada
-- antrean Menunggu diperiksa: patch migrasi 213 menyisipkan
-- old.lesson_id ke dalam satu ekspresi IF guard_moderation_status.
-- Tabel community_posts dan community_post_replies tidak punya kolom
-- lesson_id, jadi setiap perubahan moderation_status di kedua tabel
-- itu gagal 42703 (record "old" has no field "lesson_id"), untuk
-- admin sekalipun. Cabang diskusi sekarang dipisah supaya
-- old.lesson_id hanya dievaluasi pada trigger discussions.
-- Sekalian memulihkan izin Founder (migrasi 115) yang tertimpa
-- definisi guard migrasi 196, dan Founder dimasukkan ke
-- can_moderate_smp supaya RPC moderate_smp_content bisa dipakai
-- akun Founder.

create or replace function public.can_moderate_smp()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.is_admin() or public.is_founder() or exists (
    select 1
    from public.moderation_permissions mp
    join public.profiles p on p.id = mp.mentor_id
    where mp.mentor_id = auth.uid()
      and mp.can_moderate_smp
      and p.role = 'mentor'
  );
$$;
grant execute on function public.can_moderate_smp() to authenticated;

create or replace function public.guard_moderation_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_school_id uuid;
  v_target_type text;
  v_allowed boolean;
begin
  v_target_type := case tg_table_name
    when 'community_posts' then 'community_post'
    when 'community_post_replies' then 'community_reply'
    else 'discussion'
  end;
  if old.moderation_status is distinct from new.moderation_status then
    v_school_id := public.smp_content_school_id(v_target_type, old.id);
    v_allowed := public.is_admin()
      or public.is_founder()
      or public.is_guardian_teacher(v_school_id)
      or public.can_moderate_smp();
    if not v_allowed and tg_table_name = 'discussions' then
      v_allowed := public.can_moderate_discussion(old.lesson_id);
    end if;
    if not v_allowed then
      raise exception 'Status moderasi hanya bisa diubah mentor atau admin.';
    end if;
  elsif tg_table_name <> 'discussions'
        and public.is_smp_student(new.user_id)
        and old.body is distinct from new.body
        and auth.uid() = new.user_id then
    new.moderation_status := 'menunggu';
    new.moderated_by := null;
    new.moderated_at := null;
  end if;
  return new;
end;
$$;
