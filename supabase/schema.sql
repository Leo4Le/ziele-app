-- Ziele-App: Tabellen, Indizes, RLS-Policies.
-- Einmal im Supabase SQL Editor ausführen. Kann gefahrlos erneut ausgeführt werden.

-- Monatsziele
create table if not exists public.goals (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title        text not null check (length(trim(title)) > 0),
  description  text,
  month        date not null check (extract(day from month) = 1),
  status       text not null default 'open' check (status in ('open', 'done', 'dropped')),
  color        text,
  created_at   timestamptz not null default now(),
  completed_at timestamptz,
  updated_at   timestamptz not null default now()
);

-- Wochen- und Tagesaufgaben
create table if not exists public.tasks (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title          text not null check (length(trim(title)) > 0),
  level          text not null check (level in ('week', 'day')),
  goal_id        uuid references public.goals (id) on delete set null,
  parent_task_id uuid references public.tasks (id) on delete set null,
  planned_week   date check (extract(isodow from planned_week) = 1),
  planned_date   date,
  status         text not null default 'open' check (status in ('open', 'done', 'moved', 'dropped')),
  moved_to_id    uuid references public.tasks (id) on delete set null,
  priority       smallint check (priority between 1 and 3),
  deadline       timestamptz,
  created_at     timestamptz not null default now(),
  completed_at   timestamptz,
  updated_at     timestamptz not null default now(),
  check (level <> 'week' or planned_week is not null),
  check (level <> 'day' or planned_date is not null)
);

create index if not exists goals_user_month_idx on public.goals (user_id, month);
create index if not exists tasks_user_date_idx on public.tasks (user_id, planned_date);
create index if not exists tasks_user_week_idx on public.tasks (user_id, planned_week);
create index if not exists tasks_goal_idx on public.tasks (goal_id);
create index if not exists tasks_parent_idx on public.tasks (parent_task_id);
create index if not exists tasks_moved_to_idx on public.tasks (moved_to_id);

-- updated_at bei jeder Änderung neu setzen (Grundlage für "letzte Änderung gewinnt")
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists goals_set_updated_at on public.goals;
create trigger goals_set_updated_at before update on public.goals
  for each row execute function public.set_updated_at();

drop trigger if exists tasks_set_updated_at on public.tasks;
create trigger tasks_set_updated_at before update on public.tasks
  for each row execute function public.set_updated_at();

-- Row Level Security: jeder sieht und ändert nur eigene Zeilen
alter table public.goals enable row level security;
alter table public.tasks enable row level security;

-- (select auth.uid()) statt auth.uid(): wird pro Abfrage nur einmal ausgewertet
drop policy if exists "goals_select_own" on public.goals;
create policy "goals_select_own" on public.goals for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "goals_insert_own" on public.goals;
create policy "goals_insert_own" on public.goals for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "goals_update_own" on public.goals;
create policy "goals_update_own" on public.goals for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "goals_delete_own" on public.goals;
create policy "goals_delete_own" on public.goals for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "tasks_select_own" on public.tasks;
create policy "tasks_select_own" on public.tasks for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "tasks_insert_own" on public.tasks;
create policy "tasks_insert_own" on public.tasks for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own" on public.tasks for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "tasks_delete_own" on public.tasks;
create policy "tasks_delete_own" on public.tasks for delete to authenticated
  using ((select auth.uid()) = user_id);
