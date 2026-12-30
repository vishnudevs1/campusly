alter table notices add column if not exists date_start date;
alter table notices add column if not exists date_end date;
alter table notices add column if not exists date_precision text not null default 'day';
alter table notices add column if not exists tentative boolean not null default false;
alter table notices add column if not exists approx_label text;
alter table notices add column if not exists calendar_label text;
alter table notices add column if not exists group_key text;
alter table notices add column if not exists important boolean not null default false;
alter table notices add column if not exists form_url text;

drop policy if exists notices_select on notices;
create policy notices_select on notices for select using (
  app_is_admin() or author_id = app_uid() or status = 'published' or app_uid() is null
  or app_role() in ('admin', 'faculty', 'class_rep', 'moderator')
);

alter table planner_items add column if not exists status text not null default 'active';
alter table planner_items add column if not exists book_title text;
alter table planner_items add column if not exists library_name text;
alter table planner_items add column if not exists issued_at timestamptz;
alter table planner_items add column if not exists all_day boolean not null default false;
alter table planner_items add column if not exists ends_at timestamptz;
alter table planner_items add column if not exists date_precision text not null default 'time';
alter table planner_items add column if not exists tentative boolean not null default false;
alter table planner_items add column if not exists approx_label text;

create table if not exists library_alert_sends (
  item_id text not null references planner_items(id) on delete cascade,
  fire_at timestamptz not null,
  kind text not null,
  primary key (item_id, fire_at, kind)
);

create table if not exists form_tasks (
  id text primary key,
  college_id text not null default 'col-vgu',
  author_id text not null references users(id),
  title text not null,
  url text not null,
  deadline timestamptz not null,
  note text not null default '',
  audience text not null default 'everyone',
  branch text,
  semester int,
  section text,
  circle_id text,
  personal boolean not null default false,
  trusted boolean not null default false,
  status text not null default 'open',
  nudged_at timestamptz,
  notice_id text,
  created_at timestamptz not null default now()
);

create table if not exists form_recipients (
  form_id text not null references form_tasks(id) on delete cascade,
  user_id text not null references users(id),
  primary key (form_id, user_id)
);

create table if not exists form_marks (
  form_id text not null references form_tasks(id) on delete cascade,
  user_id text not null references users(id),
  marked_at timestamptz not null default now(),
  primary key (form_id, user_id)
);

create table if not exists form_reminder_sends (
  form_id text not null references form_tasks(id) on delete cascade,
  user_id text not null references users(id),
  kind text not null,
  fire_at timestamptz not null,
  primary key (form_id, user_id, kind)
);

create index if not exists form_tasks_deadline on form_tasks (deadline, status);
create index if not exists planner_library on planner_items (user_id, kind, status);

alter table form_tasks enable row level security;
alter table form_tasks force row level security;
alter table form_recipients enable row level security;
alter table form_recipients force row level security;
alter table form_marks enable row level security;
alter table form_marks force row level security;
alter table form_reminder_sends enable row level security;
alter table form_reminder_sends force row level security;
alter table library_alert_sends enable row level security;
alter table library_alert_sends force row level security;

drop policy if exists form_tasks_all on form_tasks;
create policy form_tasks_all on form_tasks for all using (
  app_is_admin() or author_id = app_uid() or app_uid() is null
  or exists (select 1 from form_recipients r where r.form_id = id and r.user_id = app_uid())
  or (personal = false and audience = 'everyone' and app_uid() is not null)
) with check (app_is_admin() or author_id = app_uid() or app_uid() is null);

drop policy if exists form_recipients_all on form_recipients;
create policy form_recipients_all on form_recipients for all using (
  app_is_admin() or user_id = app_uid() or app_uid() is null
) with check (true);

drop policy if exists form_marks_select on form_marks;
create policy form_marks_select on form_marks for select using (
  app_is_admin() or user_id = app_uid() or app_uid() is null
);
drop policy if exists form_marks_write on form_marks;
create policy form_marks_write on form_marks for all using (
  app_is_admin() or user_id = app_uid() or app_uid() is null
) with check (app_is_admin() or user_id = app_uid() or app_uid() is null);

drop policy if exists form_reminder_sends_all on form_reminder_sends;
create policy form_reminder_sends_all on form_reminder_sends for all using (
  app_is_admin() or user_id = app_uid() or app_uid() is null
) with check (true);

drop policy if exists library_alert_sends_all on library_alert_sends;
create policy library_alert_sends_all on library_alert_sends for all using (
  app_is_admin() or app_uid() is null or exists (
    select 1 from planner_items p where p.id = item_id and p.user_id = app_uid()
  )
) with check (true);
