-- CareerLoop Main App Schema (Migrated from SQLite to Supabase Postgres)
-- Security: RLS enabled with REVOKE ALL from anon & authenticated; accessed
-- exclusively via server-side `service_role` in the Express API.

create table if not exists public.users (
  id text primary key,
  name text not null,
  email text not null unique,
  password_hash text not null,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_users_email on public.users (email);

create table if not exists public.jobs (
  id text primary key,
  title text not null,
  company text not null,
  location text not null,
  type text not null check (type in ('job', 'internship')),
  work_mode text not null default 'onsite' check (work_mode in ('onsite', 'remote', 'hybrid')),
  description text not null,
  apply_url text not null,
  tags text not null default '[]',
  is_active integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_jobs_active_type on public.jobs (is_active, type, created_at desc);

create table if not exists public.events (
  id text primary key,
  title text not null,
  organizer text not null,
  location text not null,
  mode text not null default 'online' check (mode in ('online', 'offline', 'hybrid')),
  starts_at text not null,
  ends_at text,
  description text not null,
  registration_url text not null,
  tags text not null default '[]',
  is_active integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_events_active_start on public.events (is_active, starts_at desc);

create table if not exists public.saved_jobs (
  user_id text not null references public.users (id) on delete cascade,
  job_id text not null references public.jobs (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, job_id)
);

create table if not exists public.saved_events (
  user_id text not null references public.users (id) on delete cascade,
  event_id text not null references public.events (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, event_id)
);

create table if not exists public.audit_log (
  id text primary key,
  user_id text,
  action text not null,
  meta text not null default '{}',
  ip text,
  created_at timestamptz not null default now()
);

create table if not exists public.contact_messages (
  id text primary key,
  name text not null,
  email text not null,
  message text not null,
  created_at timestamptz not null default now()
);

alter table public.users enable row level security;
alter table public.jobs enable row level security;
alter table public.events enable row level security;
alter table public.saved_jobs enable row level security;
alter table public.saved_events enable row level security;
alter table public.audit_log enable row level security;
alter table public.contact_messages enable row level security;

revoke all on public.users, public.jobs, public.events, public.saved_jobs, public.saved_events, public.audit_log, public.contact_messages from anon, authenticated;
