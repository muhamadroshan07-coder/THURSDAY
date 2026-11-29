-- THURSDAY private workspace. Run in the dedicated THURSDAY Supabase project only.
create table if not exists public.thursday_workspace (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  record_type text not null check (record_type in ('task','note','message','settings')),
  record_key text not null,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (user_id, record_type, record_key)
);
create index if not exists thursday_workspace_user_updated_idx
  on public.thursday_workspace (user_id, updated_at desc);
alter table public.thursday_workspace enable row level security;
grant select, insert, update, delete on public.thursday_workspace to authenticated;
drop policy if exists "THURSDAY users read own workspace" on public.thursday_workspace;
create policy "THURSDAY users read own workspace" on public.thursday_workspace
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "THURSDAY users create own workspace" on public.thursday_workspace;
create policy "THURSDAY users create own workspace" on public.thursday_workspace
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "THURSDAY users update own workspace" on public.thursday_workspace;
create policy "THURSDAY users update own workspace" on public.thursday_workspace
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop policy if exists "THURSDAY users delete own workspace" on public.thursday_workspace;
create policy "THURSDAY users delete own workspace" on public.thursday_workspace
  for delete to authenticated using ((select auth.uid()) = user_id);
