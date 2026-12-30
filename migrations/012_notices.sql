alter table news add column if not exists official_notice boolean not null default false;
alter table news add column if not exists notice_origin text;
alter table news add column if not exists notice_id text;
alter table news add column if not exists file_id text;
alter table news add column if not exists deadline_id text;

create table if not exists notices (
  id text primary key,
  college_id text not null default 'col-vgu',
  author_id text not null references users(id),
  origin text not null,
  source_id text,
  source_url text,
  file_id text,
  raw_text text not null default '',
  title text not null default '',
  summary text not null default '',
  department text,
  audience text,
  dates jsonb not null default '[]'::jsonb,
  deadline timestamptz,
  category text not null default 'general',
  confidence jsonb not null default '{}'::jsonb,
  low_confidence text[] not null default '{}',
  content_hash text not null,
  simhash text not null,
  status text not null default 'draft',
  news_id text,
  deadline_id text,
  dates_confirmed boolean not null default false,
  reject_reason text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by text
);

create table if not exists notice_source_state (
  source_id text primary key,
  etag text,
  last_modified text,
  last_polled_at timestamptz,
  last_status int
);

create index if not exists notices_status on notices (status, created_at desc);
create index if not exists notices_hash on notices (content_hash);
create unique index if not exists notices_dedupe on notices (content_hash);

alter table notices enable row level security;
alter table notices force row level security;
alter table notice_source_state enable row level security;
alter table notice_source_state force row level security;

drop policy if exists notices_select on notices;
create policy notices_select on notices for select using (
  app_is_admin() or author_id = app_uid() or status = 'published' or app_uid() is null
);
drop policy if exists notices_write on notices;
create policy notices_write on notices for all using (
  app_is_admin() or author_id = app_uid() or app_uid() is null
) with check (
  app_is_admin() or author_id = app_uid() or app_uid() is null
);
drop policy if exists notice_source_state_all on notice_source_state;
create policy notice_source_state_all on notice_source_state for all using (
  app_is_admin() or app_uid() is null
) with check (
  app_is_admin() or app_uid() is null
);
