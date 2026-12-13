-- Migrasi 110: antrean welcome tidak macet lagi (temuan audit 13 Des 2026).
-- Akar masalah: notify_welcome_email_queued membaca GUC
-- app.settings.welcome_email_url/queue_secret yang kosong (Management API
-- menolak alter database), jadi baris 'queued' tidak pernah diproses
-- kecuali fallback client. Perbaikan pola migrasi 105: rahasia bersama
-- di Vault ('welcome_queue_secret', sama dengan secret fungsi
-- QUEUE_SECRET; nilai tidak ada di file ini) + URL fungsi tetap.
-- Ditambah jaring pengaman pg_cron tiap 5 menit memproses baris
-- queued/retrying yang tertinggal (attempts < 5).

create extension if not exists pg_net;
create extension if not exists pg_cron;

create or replace function public.notify_welcome_email_queued(p_log_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_secret text;
begin
  if p_log_id is null then
    return;
  end if;
  select decrypted_secret into v_secret
  from vault.decrypted_secrets
  where name = 'welcome_queue_secret'
  limit 1;
  if v_secret is null or v_secret = '' then
    return;
  end if;
  begin
    perform net.http_post(
      url := 'https://twdnlfzorenqitiixher.supabase.co/functions/v1/send-welcome-email',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        -- Gerbang fungsi (verify_jwt) menolak tanpa header ini; kunci
        -- publishable bersifat publik (sama seperti di frontend).
        'apikey', 'sb_publishable_T-qiCuXK5MTb5aiAbZdchg_QwRwA2tf',
        'Authorization', 'Bearer sb_publishable_T-qiCuXK5MTb5aiAbZdchg_QwRwA2tf',
        'x-queue-secret', v_secret
      ),
      body := jsonb_build_object('mode', 'queue', 'log_id', p_log_id),
      timeout_milliseconds := 15000
    );
  exception when others then
    null;
  end;
end;
$$;

-- Pemroses berkala: kirim ulang baris tertinggal (mis. pg_net gagal
-- sesaat). Baris baru (< 2 menit) dilewati agar tidak balapan dengan
-- pemanggilan trigger langsung; fungsi sendiri idempotent.
create or replace function public.process_queued_welcome_emails()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_count int := 0;
begin
  for r in
    select id from public.email_logs
    where status in ('queued', 'retrying')
      and attempts < 5
      and created_at < now() - interval '2 minutes'
    order by created_at
    limit 20
  loop
    perform public.notify_welcome_email_queued(r.id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke all on function public.process_queued_welcome_emails() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job
where jobname = 'welcome-email-queue-5min';

select cron.schedule(
  'welcome-email-queue-5min',
  '*/5 * * * *',
  $$select public.process_queued_welcome_emails()$$
);
