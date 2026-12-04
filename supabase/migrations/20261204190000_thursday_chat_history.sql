-- Private THURSDAY chat history. Messages are accessed through the password-verified Edge Function only.
create table if not exists public.thursday_chat_sessions (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'THURSDAY conversation' check (char_length(title) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists thursday_chat_sessions_owner_updated_idx
  on public.thursday_chat_sessions (user_id, updated_at desc);

create table if not exists public.thursday_chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.thursday_chat_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null check (char_length(content) between 1 and 12000),
  created_at timestamptz not null default now()
);

create index if not exists thursday_chat_messages_owner_session_idx
  on public.thursday_chat_messages (user_id, session_id, created_at asc);

alter table public.thursday_chat_sessions enable row level security;
alter table public.thursday_chat_messages enable row level security;

-- Do not expose private history to browser roles. The Edge Function uses the service role
-- only after verifying the Supabase user and the password-backed THURSDAY private session.
revoke all on public.thursday_chat_sessions from anon, authenticated;
revoke all on public.thursday_chat_messages from anon, authenticated;
grant select, insert, update, delete on public.thursday_chat_sessions to service_role;
grant select, insert, update, delete on public.thursday_chat_messages to service_role;
