create table if not exists moderator_whitelist (
  email text primary key,
  added_by text,
  created_at timestamptz not null default now()
);
