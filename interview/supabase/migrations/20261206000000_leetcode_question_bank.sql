-- CareerLoop: Offline LeetCode Company-Wise Question Bank
-- Security model:
--   All three tables have RLS enabled with ZERO policies for `anon` or `authenticated`,
--   plus explicit REVOKE ALL. Only server-side `service_role` (behind rate-limited
--   Next.js API routes) can read them, preventing bulk scraping via the public anon key.

create table if not exists public.lc_problems (
  slug text primary key,
  question_id text,
  title text not null,
  difficulty text not null check (difficulty in ('EASY', 'MEDIUM', 'HARD')),
  category text not null default 'Algorithms',
  acceptance_rate double precision not null default 0,
  max_frequency double precision not null default 0,
  topics text[] not null default '{}',
  companies text[] not null default '{}',
  is_paid_only boolean not null default false,
  has_offline_content boolean not null default false,
  preview text not null default '',
  prompt text not null default '',
  hints text[] not null default '{}',
  example_testcases text not null default '',
  starter_js text not null default '',
  starter_py text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.lc_companies (
  name text primary key,
  total_all integer not null default 0
);

create table if not exists public.lc_company_problems (
  company_name text not null references public.lc_companies(name) on delete cascade,
  time_window text not null check (time_window in ('30d', '3m', '6m', 'older', 'all')),
  problem_slug text not null references public.lc_problems(slug) on delete cascade,
  frequency double precision not null default 0,
  primary key (company_name, time_window, problem_slug)
);

-- Indexes for fast filtered list queries & company/topic lookups
create index if not exists idx_lc_problems_list
  on public.lc_problems (has_offline_content, difficulty, category, max_frequency desc);

create index if not exists idx_lc_problems_topics_gin
  on public.lc_problems using gin (topics);

create index if not exists idx_lc_problems_companies_gin
  on public.lc_problems using gin (companies);

create index if not exists idx_lc_company_problems_lookup
  on public.lc_company_problems (company_name, time_window, frequency desc);

-- Lock down Data API access from public clients
alter table public.lc_problems enable row level security;
alter table public.lc_companies enable row level security;
alter table public.lc_company_problems enable row level security;

revoke all on public.lc_problems, public.lc_companies, public.lc_company_problems from anon, authenticated;
