alter table lost_found_items add column if not exists photo_original_id text;
alter table lost_found_items add column if not exists photo_safe boolean not null default false;
alter table lost_found_items add column if not exists alert_matches boolean not null default false;

drop policy if exists lost_found_select on lost_found_items;
create policy lost_found_select on lost_found_items for select using (
  app_is_admin() or author_id = app_uid() or claimed_by = app_uid()
  or (app_uid() is not null and deleted_at is null and hidden = false and status <> 'archived')
);

create table if not exists planner_alerts (
  id text primary key,
  reminder_id text not null references planner_items(id) on delete cascade,
  remind_before_min int not null,
  unique (reminder_id, remind_before_min)
);

create table if not exists google_calendar_accounts (
  user_id text primary key references users(id),
  refresh_token_enc text not null,
  calendar_id text,
  scope text not null,
  needs_reauth boolean not null default false,
  connected_at timestamptz not null default now()
);

create table if not exists google_calendar_events (
  user_id text not null references users(id),
  source_kind text not null,
  source_id text not null,
  google_event_id text,
  synced_at timestamptz,
  primary key (user_id, source_kind, source_id)
);

create table if not exists calendar_prompts (
  user_id text primary key references users(id),
  dismissed boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists app_secrets (
  name text primary key,
  value text not null,
  created_at timestamptz not null default now()
);

alter table planner_alerts enable row level security;
alter table planner_alerts force row level security;
alter table google_calendar_accounts enable row level security;
alter table google_calendar_accounts force row level security;
alter table google_calendar_events enable row level security;
alter table google_calendar_events force row level security;
alter table calendar_prompts enable row level security;
alter table calendar_prompts force row level security;
alter table app_secrets enable row level security;
alter table app_secrets force row level security;

drop policy if exists planner_alerts_all on planner_alerts;
create policy planner_alerts_all on planner_alerts for all using (
  app_is_admin() or app_uid() is null or exists (
    select 1 from planner_items p where p.id = reminder_id and p.user_id = app_uid()
  )
) with check (true);

drop policy if exists google_calendar_accounts_all on google_calendar_accounts;
create policy google_calendar_accounts_all on google_calendar_accounts for all using (
  app_is_admin() or user_id = app_uid() or app_uid() is null
) with check (
  app_is_admin() or user_id = app_uid() or app_uid() is null
);

drop policy if exists google_calendar_events_all on google_calendar_events;
create policy google_calendar_events_all on google_calendar_events for all using (
  app_is_admin() or user_id = app_uid() or app_uid() is null
) with check (
  app_is_admin() or user_id = app_uid() or app_uid() is null
);

drop policy if exists calendar_prompts_all on calendar_prompts;
create policy calendar_prompts_all on calendar_prompts for all using (
  app_is_admin() or user_id = app_uid() or app_uid() is null
) with check (
  app_is_admin() or user_id = app_uid() or app_uid() is null
);

drop policy if exists app_secrets_admin on app_secrets;
create policy app_secrets_admin on app_secrets for all using (
  app_is_admin() or app_uid() is null
) with check (
  app_is_admin() or app_uid() is null
);

create index if not exists planner_alerts_reminder on planner_alerts (reminder_id);
create index if not exists google_calendar_events_user on google_calendar_events (user_id, source_kind);
