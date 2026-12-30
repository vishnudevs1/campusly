alter table users add column if not exists banned_until timestamptz;
alter table users add column if not exists banned_permanent boolean not null default false;
alter table users add column if not exists ban_reason text;
alter table users add column if not exists class_circle_id text;

update users set class_circle_id = 'cir-cs4b' where id = 'u-vishnu' and role = 'class_rep';

alter table notes add column if not exists edited_at timestamptz;
alter table notes add column if not exists deleted_at timestamptz;
alter table notes add column if not exists deleted_by text;
alter table notes add column if not exists hidden boolean not null default false;
alter table notes add column if not exists purge_after timestamptz;
alter table notes add column if not exists circle_id text;

alter table snippets add column if not exists edited_at timestamptz;
alter table snippets add column if not exists deleted_at timestamptz;
alter table snippets add column if not exists deleted_by text;
alter table snippets add column if not exists hidden boolean not null default false;
alter table snippets add column if not exists purge_after timestamptz;
alter table snippets add column if not exists circle_id text;

alter table news add column if not exists edited_at timestamptz;
alter table news add column if not exists deleted_at timestamptz;
alter table news add column if not exists deleted_by text;
alter table news add column if not exists hidden boolean not null default false;
alter table news add column if not exists purge_after timestamptz;
alter table news add column if not exists circle_id text;

alter table events add column if not exists edited_at timestamptz;
alter table events add column if not exists deleted_at timestamptz;
alter table events add column if not exists deleted_by text;
alter table events add column if not exists hidden boolean not null default false;
alter table events add column if not exists purge_after timestamptz;
alter table events add column if not exists circle_id text;

alter table messages add column if not exists edited_at timestamptz;
alter table messages add column if not exists deleted_at timestamptz;
alter table messages add column if not exists deleted_by text;
alter table messages add column if not exists hidden boolean not null default false;
alter table messages add column if not exists purge_after timestamptz;

alter table uploads add column if not exists deleted_at timestamptz;
alter table uploads add column if not exists deleted_by text;
alter table uploads add column if not exists purge_after timestamptz;

alter table reports add column if not exists category text;
alter table reports add column if not exists acknowledged_at timestamptz;
alter table reports add column if not exists resolved_at timestamptz;
alter table reports add column if not exists ticket_id text;
alter table reports add column if not exists priority boolean not null default false;
alter table reports add column if not exists status text not null default 'open';
alter table reports add column if not exists ack_message text;

create table if not exists circle_moderators (
  circle_id text not null references circles(id),
  user_id text not null references users(id),
  promoted_by text,
  created_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);

create table if not exists circle_mutes (
  circle_id text not null references circles(id),
  user_id text not null references users(id),
  until timestamptz,
  reason text not null,
  muted_by text not null,
  created_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);

create table if not exists audit_log (
  id text primary key,
  actor_id text not null,
  action text not null,
  target_kind text,
  target_id text,
  reason text not null,
  meta jsonb,
  created_at timestamptz not null default now()
);

create index if not exists reports_queue on reports (priority desc, created_at asc);
create index if not exists audit_log_created on audit_log (created_at desc);
create index if not exists notes_visible on notes (college_id, deleted_at, hidden);
create index if not exists messages_visible on messages (conversation_id, deleted_at);

create or replace function app_uid() returns text
language sql stable as $$
  select nullif(current_setting('app.user_id', true), '')
$$;

create or replace function app_role() returns text
language sql stable as $$
  select coalesce(nullif(current_setting('app.role', true), ''), '')
$$;

create or replace function app_is_admin() returns boolean
language sql stable as $$
  select app_role() = 'admin' or app_uid() = 'system'
$$;

create or replace function app_moderates(circle text) returns boolean
language sql stable as $$
  select circle is not null and exists (
    select 1 from circle_moderators m
    where m.circle_id = circle and m.user_id = app_uid()
  )
$$;

alter table notes enable row level security;
alter table notes force row level security;
alter table snippets enable row level security;
alter table snippets force row level security;
alter table news enable row level security;
alter table news force row level security;
alter table events enable row level security;
alter table events force row level security;
alter table messages enable row level security;
alter table messages force row level security;
alter table uploads enable row level security;
alter table uploads force row level security;

drop policy if exists notes_select on notes;
create policy notes_select on notes for select using (
  app_is_admin()
  or author_id = app_uid()
  or app_moderates(circle_id)
  or (deleted_at is null and hidden = false)
);
drop policy if exists notes_write on notes;
create policy notes_write on notes for all using (
  app_is_admin() or author_id = app_uid() or app_moderates(circle_id) or app_uid() is null
) with check (
  app_is_admin() or author_id = app_uid() or app_uid() is null
);

drop policy if exists snippets_select on snippets;
create policy snippets_select on snippets for select using (
  app_is_admin()
  or author_id = app_uid()
  or app_moderates(circle_id)
  or (deleted_at is null and hidden = false)
);
drop policy if exists snippets_write on snippets;
create policy snippets_write on snippets for all using (
  app_is_admin() or author_id = app_uid() or app_moderates(circle_id) or app_uid() is null
) with check (
  app_is_admin() or author_id = app_uid() or app_uid() is null
);

drop policy if exists news_select on news;
create policy news_select on news for select using (
  app_is_admin()
  or author_id = app_uid()
  or app_moderates(circle_id)
  or (deleted_at is null and hidden = false)
);
drop policy if exists news_write on news;
create policy news_write on news for all using (
  app_is_admin() or author_id = app_uid() or app_moderates(circle_id) or app_uid() is null
) with check (
  app_is_admin() or author_id = app_uid() or app_uid() is null
);

drop policy if exists events_select on events;
create policy events_select on events for select using (
  app_is_admin()
  or author_id = app_uid()
  or app_moderates(circle_id)
  or (deleted_at is null and hidden = false)
);
drop policy if exists events_write on events;
create policy events_write on events for all using (
  app_is_admin() or author_id = app_uid() or app_moderates(circle_id) or app_uid() is null
) with check (
  app_is_admin() or author_id = app_uid() or app_uid() is null
);

drop policy if exists messages_select on messages;
create policy messages_select on messages for select using (
  app_is_admin()
  or author_id = app_uid()
  or exists (
    select 1 from conversations c
    where c.id = messages.conversation_id and app_moderates(c.circle_id)
  )
  or (deleted_at is null and hidden = false)
);
drop policy if exists messages_write on messages;
create policy messages_write on messages for all using (
  app_is_admin()
  or author_id = app_uid()
  or exists (
    select 1 from conversations c
    where c.id = messages.conversation_id and app_moderates(c.circle_id)
  )
  or app_uid() is null
) with check (
  app_is_admin() or author_id = app_uid() or app_uid() is null
);

drop policy if exists uploads_select on uploads;
create policy uploads_select on uploads for select using (
  app_is_admin() or owner_id = app_uid() or deleted_at is null
);
drop policy if exists uploads_write on uploads;
create policy uploads_write on uploads for all using (
  app_is_admin() or owner_id = app_uid() or app_uid() is null
) with check (
  app_is_admin() or owner_id = app_uid() or app_uid() is null
);
