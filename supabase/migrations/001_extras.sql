-- 001: Datenbank-Erweiterungen für die Extras (nach supabase/schema.sql ausführen).
-- Kategorien/Tags, wiederkehrende Aufgaben, Wochen-Review, Unteraufgaben, Notizen, Zeitschätzung.
-- Kann gefahrlos erneut ausgeführt werden.

-- Kategorien/Tags mit Farbe
create table if not exists public.tags (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (length(trim(name)) > 0),
  color      text not null default '#2563eb' check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists tags_user_name_idx on public.tags (user_id, lower(name));

-- Wiederkehrende Aufgaben: Vorlage, aus der die App die einzelnen Aufgaben erzeugt
create table if not exists public.recurring_tasks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title      text not null check (length(trim(title)) > 0),
  level      text not null default 'day' check (level in ('week', 'day')),
  -- bei level = 'day': ISO-Wochentage 1 = Mo … 7 = So; leer = jeden Tag
  weekdays   smallint[] not null default '{}' check (weekdays <@ array[1,2,3,4,5,6,7]::smallint[]),
  goal_id    uuid references public.goals (id) on delete set null,
  tag_ids    uuid[] not null default '{}',
  start_date date not null default current_date,
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Wochen-Review (eine Notiz pro Woche)
create table if not exists public.week_reviews (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  week       date not null check (extract(isodow from week) = 1),
  went_well  text,
  improve    text,
  next_focus text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, week)
);

-- Neue Felder an Aufgaben
alter table public.tasks add column if not exists tag_ids uuid[] not null default '{}';
alter table public.tasks add column if not exists notes text;
-- Unteraufgaben als Checkliste: [{ "id": "...", "title": "...", "done": false }]
alter table public.tasks add column if not exists checklist jsonb not null default '[]'
  check (jsonb_typeof(checklist) = 'array');
alter table public.tasks add column if not exists estimate_minutes smallint check (estimate_minutes > 0);
alter table public.tasks add column if not exists recurring_id uuid;

-- Eine Aufgabe darf nur auf eine Wiederholung DESSELBEN Kontos verweisen (zusammengesetzter Fremdschlüssel).
alter table public.recurring_tasks drop constraint if exists recurring_tasks_id_user_key;
alter table public.recurring_tasks add constraint recurring_tasks_id_user_key unique (id, user_id);
alter table public.tasks drop constraint if exists tasks_recurring_owner_fk;
alter table public.tasks add constraint tasks_recurring_owner_fk foreign key (recurring_id, user_id)
  references public.recurring_tasks (id, user_id) on delete set null (recurring_id);

-- Jede Wiederholung höchstens einmal pro Tag bzw. Woche (auch wenn zwei Geräte gleichzeitig erzeugen).
-- drop + create, damit ein erneutes Ausführen immer die aktuelle Definition hat.
drop index if exists public.tasks_recurring_day_idx;
create unique index tasks_recurring_day_idx on public.tasks (user_id, recurring_id, planned_date)
  where recurring_id is not null and level = 'day';
drop index if exists public.tasks_recurring_week_idx;
create unique index tasks_recurring_week_idx on public.tasks (user_id, recurring_id, planned_week)
  where recurring_id is not null and level = 'week';

-- updated_at-Trigger (Funktion aus schema.sql)
drop trigger if exists tags_set_updated_at on public.tags;
create trigger tags_set_updated_at before update on public.tags
  for each row execute function public.set_updated_at();
drop trigger if exists recurring_tasks_set_updated_at on public.recurring_tasks;
create trigger recurring_tasks_set_updated_at before update on public.recurring_tasks
  for each row execute function public.set_updated_at();
drop trigger if exists week_reviews_set_updated_at on public.week_reviews;
create trigger week_reviews_set_updated_at before update on public.week_reviews
  for each row execute function public.set_updated_at();

-- RLS: nur eigene Zeilen
alter table public.tags enable row level security;
alter table public.recurring_tasks enable row level security;
alter table public.week_reviews enable row level security;

do $$
declare t text;
begin
  foreach t in array array['tags', 'recurring_tasks', 'week_reviews'] loop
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
