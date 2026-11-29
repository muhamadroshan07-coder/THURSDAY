-- THURSDAY's dedicated Supabase schema.
-- All data is user-owned; the browser uses Supabase anonymous Auth, whose
-- sessions use the authenticated Postgres role and are protected by auth.uid().

create table if not exists public.thursday_workspace (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  record_type text not null check (record_type in ('task', 'note', 'message', 'memory')),
  record_key text not null,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, record_type, record_key)
);

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  start_at timestamptz not null,
  end_at timestamptz not null,
  all_day boolean not null default false,
  category text not null default 'personal'
    check (category in ('personal', 'study', 'work', 'project', 'block')),
  reminder_minutes integer not null default 0
    check (reminder_minutes between 0 and 10080),
  notes text not null default '' check (char_length(notes) <= 1200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint calendar_events_valid_interval check (end_at > start_at)
);

create index if not exists calendar_events_user_start_idx
  on public.calendar_events (user_id, start_at);

create table if not exists public.calendar_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  event_id uuid not null references public.calendar_events(id) on delete cascade,
  remind_at timestamptz not null,
  sent_at timestamptz,
  delivery_status text not null default 'pending'
    check (delivery_status in ('pending', 'sent', 'cancelled', 'failed')),
  created_at timestamptz not null default now(),
  unique (event_id, remind_at)
);

create index if not exists calendar_reminders_due_idx
  on public.calendar_reminders (remind_at)
  where delivery_status = 'pending';

create table if not exists public.thursday_profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  display_name text not null default 'THURSDAY User' check (char_length(display_name) <= 80),
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Every exposed table has RLS enabled. Anonymous Auth sessions receive the
-- authenticated DB role, but each row is still scoped to that session's UUID.
alter table public.thursday_workspace enable row level security;
alter table public.calendar_events enable row level security;
alter table public.calendar_reminders enable row level security;
alter table public.thursday_profiles enable row level security;

drop policy if exists "Owners manage workspace records" on public.thursday_workspace;
create policy "Owners manage workspace records"
  on public.thursday_workspace for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Owners manage calendar events" on public.calendar_events;
create policy "Owners manage calendar events"
  on public.calendar_events for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Owners manage calendar reminders" on public.calendar_reminders;
create policy "Owners manage calendar reminders"
  on public.calendar_reminders for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Owners manage profile" on public.thursday_profiles;
create policy "Owners manage profile"
  on public.thursday_profiles for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- The Data API is deliberately opt-in for authenticated users, never public anon.
revoke all on table public.thursday_workspace from anon;
revoke all on table public.calendar_events from anon;
revoke all on table public.calendar_reminders from anon;
revoke all on table public.thursday_profiles from anon;

grant select, insert, update, delete on table public.thursday_workspace to authenticated;
grant select, insert, update, delete on table public.calendar_events to authenticated;
grant select, insert, update, delete on table public.calendar_reminders to authenticated;
grant select, insert, update, delete on table public.thursday_profiles to authenticated;
