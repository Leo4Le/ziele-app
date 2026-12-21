-- 003: Zeitplan für Push (erst NACH dem Hochladen der Edge Function send-push ausführen, siehe ICH-MUSS.md).
-- Ruft alle 5 Minuten die Edge Function auf. Das gemeinsame Geheimnis liegt im Supabase Vault
-- (Name 'push_cron_secret'), nicht in dieser Datei.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Vorhandene Jobs gleichen Namens ersetzen (Datei darf mehrfach laufen)
select cron.unschedule(jobname) from cron.job where jobname in ('send-push', 'prune-push-log');

select cron.schedule(
  'send-push',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://aauegkkpuledoqmjyzoq.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  $$
);

select cron.schedule('prune-push-log', '17 3 * * *', $$ select public.prune_push_log(); $$);
