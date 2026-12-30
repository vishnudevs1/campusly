create table if not exists lost_found_items (
  id text primary key,
  college_id text not null default 'col-vgu',
  author_id text not null references users(id),
  kind text not null,
  item text not null,
  category text not null,
  place text not null,
  happened_at timestamptz not null,
  collect_at text not null,
  photo_id text,
  photo_blurred boolean not null default false,
  verification_question text,
  status text not null default 'open',
  claimed_by text,
  hidden boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  archived_at timestamptz
);

create table if not exists lost_found_alerts (
  user_id text not null references users(id),
  category text not null,
  place text not null,
  primary key (user_id, category, place)
);

create table if not exists planner_items (
  id text primary key,
  user_id text not null references users(id),
  title text not null,
  kind text not null,
  starts_at timestamptz not null,
  repeat text not null default 'none',
  notes text not null default '',
  remind_before_min int not null default 60,
  source_kind text,
  source_id text,
  timezone text not null default 'Asia/Kolkata',
  snoozed_until timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists planner_sends (
  reminder_id text not null references planner_items(id) on delete cascade,
  fire_at timestamptz not null,
  channel text not null,
  created_at timestamptz not null default now(),
  primary key (reminder_id, fire_at, channel)
);

create table if not exists push_subscriptions (
  id text primary key,
  user_id text not null references users(id),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create table if not exists calendar_feeds (
  user_id text primary key references users(id),
  token text not null unique,
  revoked boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists lost_found_status on lost_found_items (status, created_at desc);
create index if not exists planner_user_time on planner_items (user_id, starts_at);

alter table lost_found_items enable row level security;
alter table lost_found_items force row level security;
alter table planner_items enable row level security;
alter table planner_items force row level security;
alter table planner_sends enable row level security;
alter table planner_sends force row level security;
alter table calendar_feeds enable row level security;
alter table calendar_feeds force row level security;
alter table push_subscriptions enable row level security;
alter table push_subscriptions force row level security;

drop policy if exists lost_found_select on lost_found_items;
create policy lost_found_select on lost_found_items for select using (
  app_is_admin() or author_id = app_uid() or claimed_by = app_uid()
  or (deleted_at is null and hidden = false and status <> 'archived')
  or app_uid() is null
);
drop policy if exists lost_found_write on lost_found_items;
create policy lost_found_write on lost_found_items for all using (
  app_is_admin() or author_id = app_uid() or claimed_by = app_uid() or app_uid() is null
) with check (
  app_is_admin() or author_id = app_uid() or app_uid() is null
);

drop policy if exists planner_items_all on planner_items;
create policy planner_items_all on planner_items for all using (
  app_is_admin() or user_id = app_uid() or app_uid() is null
) with check (
  app_is_admin() or user_id = app_uid() or app_uid() is null
);
drop policy if exists planner_sends_all on planner_sends;
create policy planner_sends_all on planner_sends for all using (
  app_is_admin() or app_uid() is null or exists (
    select 1 from planner_items p where p.id = reminder_id and p.user_id = app_uid()
  )
) with check (true);
drop policy if exists calendar_feeds_all on calendar_feeds;
create policy calendar_feeds_all on calendar_feeds for all using (
  app_is_admin() or user_id = app_uid() or app_uid() is null
) with check (
  app_is_admin() or user_id = app_uid() or app_uid() is null
);
drop policy if exists push_subscriptions_all on push_subscriptions;
create policy push_subscriptions_all on push_subscriptions for all using (
  app_is_admin() or user_id = app_uid() or app_uid() is null
) with check (
  app_is_admin() or user_id = app_uid() or app_uid() is null
);
