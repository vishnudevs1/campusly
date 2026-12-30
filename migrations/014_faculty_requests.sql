create table if not exists faculty_requests (
  id text primary key,
  user_id text not null unique references users(id),
  department text not null,
  designation text not null,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by text
);

create table if not exists faculty_allowlist (
  email text primary key,
  department text,
  designation text,
  created_at timestamptz not null default now()
);

alter table faculty_requests enable row level security;
alter table faculty_requests force row level security;
alter table faculty_allowlist enable row level security;
alter table faculty_allowlist force row level security;

drop policy if exists faculty_requests_all on faculty_requests;
create policy faculty_requests_all on faculty_requests for all using (
  app_is_admin() or user_id = app_uid() or app_uid() is null
) with check (
  app_is_admin() or user_id = app_uid() or app_uid() is null
);

drop policy if exists faculty_allowlist_admin on faculty_allowlist;
create policy faculty_allowlist_admin on faculty_allowlist for all using (
  app_is_admin() or app_uid() is null
) with check (
  app_is_admin() or app_uid() is null
);
