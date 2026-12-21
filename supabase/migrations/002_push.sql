-- 002: Push-Benachrichtigungen (nach 001 ausführen). Kann gefahrlos erneut ausgeführt werden.
-- Den Zeitplan (pg_cron) legt 003_push_cron.sql an – erst nachdem die Edge Function hochgeladen ist.

-- Einstellungen: eine Zeile pro Nutzer
create table if not exists public.notification_settings (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  timezone              text not null default 'Europe/Berlin',
  morning_enabled       boolean not null default true,
  morning_time          time not null default '07:30',
  evening_enabled       boolean not null default true,
  evening_time          time not null default '20:00',
  deadline_enabled      boolean not null default true,
  deadline_hours_before smallint not null default 2 check (deadline_hours_before between 1 and 48),
  sunday_review_enabled boolean not null default true,
  sunday_review_time    time not null default '18:00',
  monthly_recap_enabled boolean not null default true,
  streak_warning_enabled boolean not null default true,
  streak_warning_time   time not null default '21:00',
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- Ein Eintrag pro Gerät/Browser, der Push erlaubt hat
create table if not exists public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- nur bekannte Push-Dienste (Chrome/Android, Firefox, Safari, Edge); die Edge Function prüft das zusätzlich
  endpoint   text not null unique check (
    endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/'
  ),
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Was schon verschickt wurde (z. B. 'morning:2026-12-21'), damit nichts doppelt kommt.
-- Nur die Edge Function (Service-Rolle) schreibt hier; für die App unsichtbar.
create table if not exists public.push_log (
  user_id uuid not null references auth.users (id) on delete cascade,
  key     text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, key)
);

drop trigger if exists notification_settings_set_updated_at on public.notification_settings;
create trigger notification_settings_set_updated_at before update on public.notification_settings
  for each row execute function public.set_updated_at();
drop trigger if exists push_subscriptions_set_updated_at on public.push_subscriptions;
create trigger push_subscriptions_set_updated_at before update on public.push_subscriptions
  for each row execute function public.set_updated_at();

alter table public.notification_settings enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.push_log enable row level security; -- keine Policies: nur Service-Rolle

do $$
declare t text;
begin
  foreach t in array array['notification_settings', 'push_subscriptions'] loop
    execute format('drop policy if exists %I on public.%I', t || '_select_own', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t || '_select_own', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert_own', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t || '_insert_own', t);
    execute format('drop policy if exists %I on public.%I', t || '_update_own', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t || '_update_own', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete_own', t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t || '_delete_own', t);
  end loop;
end $$;

-- Alte Log-Einträge aufräumen (älter als 60 Tage) – läuft mit dem Zeitplan aus 003.
create or replace function public.prune_push_log() returns void
language sql security definer set search_path = '' as $$
  delete from public.push_log where sent_at < now() - interval '60 days';
$$;
revoke all on function public.prune_push_log() from public, anon, authenticated;
