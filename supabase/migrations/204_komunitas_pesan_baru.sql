-- 204: penanda pesan baru komunitas (21 Des 2026, perintah Arif).
-- Angka di menu Komunitas, lonceng, daftar ruang, dan tab dihitung dari
-- postingan + balasan nyata sejak terakhir ruang itu dibuka pengguna.
create table if not exists public.community_reads (
  user_id uuid not null references auth.users(id) on delete cascade,
  community_id uuid not null references public.communities(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (user_id, community_id)
);
alter table public.community_reads enable row level security;
drop policy if exists community_reads_own on public.community_reads;
create policy community_reads_own on public.community_reads
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create or replace function public.community_accessible(p_community_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.communities c
    where c.id = p_community_id and (
      c.created_by = auth.uid()
      or exists (select 1 from public.community_members m
                 where m.community_id = c.id and m.user_id = auth.uid())
      or exists (select 1 from public.profiles p
                 where p.id = auth.uid() and p.role in ('admin','founder'))
      or (coalesce(c.is_smp_national_community,false) and public.can_moderate_smp())
    )
  );
$$;
grant execute on function public.community_accessible(uuid) to authenticated;

create or replace function public.community_unread_counts()
returns table (community_id uuid, unread bigint, pending bigint)
language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() as uid),
  accessible as (
    select c.id, coalesce(c.is_smp_national_community,false) as is_smp
    from public.communities c, me
    where c.is_approved and public.community_accessible(c.id)
  ),
  reads as (
    select a.id, a.is_smp, coalesce(r.last_read_at, 'epoch'::timestamptz) as since
    from accessible a
    left join public.community_reads r
      on r.community_id = a.id and r.user_id = (select uid from me)
  ),
  can_mod as (select public.can_moderate_smp() as v),
  is_admin as (select exists(select 1 from public.profiles p, me where p.id=me.uid and p.role in ('admin','founder')) as v)
  select r.id,
    (select count(*) from public.community_posts p, me
      where p.community_id=r.id and p.created_at>r.since and p.user_id<>me.uid
        and coalesce(p.is_hidden,false)=false
        and coalesce(p.moderation_status,'disetujui')='disetujui')
    +
    (select count(*) from public.community_post_replies rp
      join public.community_posts p on p.id=rp.post_id, me
      where p.community_id=r.id and rp.created_at>r.since and rp.user_id<>me.uid
        and coalesce(rp.is_hidden,false)=false
        and coalesce(rp.moderation_status,'disetujui')='disetujui'),
    case when r.is_smp and ((select v from can_mod) or (select v from is_admin)) then
      (select count(*) from public.community_posts p
        where p.community_id=r.id and p.moderation_status='menunggu')
      +
      (select count(*) from public.community_post_replies rp
        join public.community_posts p on p.id=rp.post_id
        where p.community_id=r.id and rp.moderation_status='menunggu')
    else 0 end
  from reads r;
$$;
grant execute on function public.community_unread_counts() to authenticated;

create or replace function public.community_tab_unread(p_community_id uuid)
returns table (tab text, unread bigint)
language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() as uid),
  since as (
    select coalesce((select last_read_at from public.community_reads
      where user_id=(select uid from me) and community_id=p_community_id),
      'epoch'::timestamptz) as t
  ),
  fresh as (
    select p.* from public.community_posts p, me, since
    where p.community_id=p_community_id and p.created_at>since.t
      and p.user_id<>me.uid and coalesce(p.is_hidden,false)=false
      and coalesce(p.moderation_status,'disetujui')='disetujui'
      and public.community_accessible(p_community_id)
  )
  select 'semua', (select count(*) from fresh)
    + (select count(*) from public.community_post_replies rp
       join public.community_posts p on p.id=rp.post_id, me, since
       where p.community_id=p_community_id and rp.created_at>since.t
         and rp.user_id<>me.uid and coalesce(rp.is_hidden,false)=false
         and coalesce(rp.moderation_status,'disetujui')='disetujui'
         and public.community_accessible(p_community_id))
  union all
  select 'karya', count(*) from fresh
    where category='Sharing Works' or coalesce(attachment_type,'') like 'image/%'
  union all
  select 'tanya', count(*) from fresh
    where coalesce(title,'') like '%?%' or body like '%?%'
  union all
  select 'diskusi', count(*) from fresh
    where not (category='Sharing Works' or coalesce(attachment_type,'') like 'image/%');
$$;
grant execute on function public.community_tab_unread(uuid) to authenticated;

create or replace function public.mark_community_read(p_community_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.community_accessible(p_community_id) then
    return;
  end if;
  insert into public.community_reads(user_id, community_id, last_read_at)
  values (auth.uid(), p_community_id, now())
  on conflict (user_id, community_id)
  do update set last_read_at = excluded.last_read_at;
end;
$$;
grant execute on function public.mark_community_read(uuid) to authenticated;
