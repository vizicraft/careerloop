-- CareerLoop User Profile & Resume Completion
alter table public.users
  add column if not exists college text,
  add column if not exists degree text,
  add column if not exists graduation_year integer,
  add column if not exists gender text,
  add column if not exists phone text,
  add column if not exists bio text,
  add column if not exists resume_filename text,
  add column if not exists resume_mime text,
  add column if not exists resume_data text,
  add column if not exists profile_completed boolean not null default false;
