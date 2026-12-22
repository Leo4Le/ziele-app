-- 004: Erfolge/Abzeichen (nach 003 ausführen). Kann gefahrlos erneut ausgeführt werden.
-- Eine Zeile pro verdientem Moment (z. B. 'week-10:2026-12-21'), damit Handy und PC denselben
-- Stand haben und eine Animation nur einmal kommt. Zähler (×n) = Anzahl Zeilen einer Art.

create table if not exists public.achievement_events (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key       text not null check (length(key) between 1 and 100),
  kind      text not null check (length(kind) between 1 and 40),
  value     integer,
  earned_at timestamptz not null default now(),
  unique (user_id, key)
);

create index if not exists achievement_events_user_kind_idx on public.achievement_events (user_id, kind);

alter table public.achievement_events enable row level security;

drop policy if exists "achievement_events_select_own" on public.achievement_events;
create policy "achievement_events_select_own" on public.achievement_events for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "achievement_events_insert_own" on public.achievement_events;
create policy "achievement_events_insert_own" on public.achievement_events for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "achievement_events_delete_own" on public.achievement_events;
create policy "achievement_events_delete_own" on public.achievement_events for delete to authenticated
  using ((select auth.uid()) = user_id);
-- kein Update: ein verdientes Abzeichen ändert sich nicht
