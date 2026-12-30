create table if not exists colleges (
  id text primary key,
  name text not null,
  city text not null,
  created_at timestamptz not null default now()
);

insert into colleges (id, name, city) values
  ('col-vgu', 'VGU Jaipur', 'Jaipur')
on conflict (id) do nothing;

alter table users add column if not exists college_id text not null default 'col-vgu';
alter table notes add column if not exists college_id text not null default 'col-vgu';
alter table snippets add column if not exists college_id text not null default 'col-vgu';
alter table news add column if not exists college_id text not null default 'col-vgu';
alter table events add column if not exists college_id text not null default 'col-vgu';
alter table circles add column if not exists college_id text not null default 'col-vgu';
alter table circles add column if not exists theme text not null default 'chai-sunset';
alter table conversations add column if not exists college_id text not null default 'col-vgu';
alter table messages add column if not exists college_id text not null default 'col-vgu';
alter table messages add column if not exists link_original text;
alter table uploads add column if not exists college_id text not null default 'col-vgu';
alter table uploads add column if not exists storage_key text;
alter table uploads add column if not exists status text not null default 'ready';
alter table uploads alter column bytes drop not null;
alter table reports add column if not exists college_id text not null default 'col-vgu';
alter table activity add column if not exists college_id text not null default 'col-vgu';
alter table rsvps add column if not exists college_id text not null default 'col-vgu';
alter table note_saves add column if not exists college_id text not null default 'col-vgu';
alter table note_likes add column if not exists college_id text not null default 'col-vgu';
alter table snippet_stars add column if not exists college_id text not null default 'col-vgu';
alter table reactions add column if not exists college_id text not null default 'col-vgu';
alter table link_posts add column if not exists college_id text not null default 'col-vgu';
alter table circle_members add column if not exists college_id text not null default 'col-vgu';
alter table conversation_members add column if not exists college_id text not null default 'col-vgu';

create table if not exists jobs (
  id text primary key,
  college_id text not null default 'col-vgu',
  kind text not null,
  payload jsonb not null,
  status text not null default 'queued',
  attempts int not null default 0,
  run_after timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now()
);

create table if not exists rate_buckets (
  key text primary key,
  college_id text not null default 'col-vgu',
  count int not null,
  reset_at timestamptz not null
);

create table if not exists upload_tickets (
  id text primary key,
  college_id text not null default 'col-vgu',
  owner_id text not null references users(id),
  kind text not null,
  mime text not null,
  file_name text not null,
  size int not null,
  token_hash text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists users_college on users (college_id, id);
create index if not exists notes_college_created on notes (college_id, created_at desc, id desc);
create index if not exists notes_college_unit on notes (college_id, unit, created_at desc);
create index if not exists snippets_college_created on snippets (college_id, created_at desc, id desc);
create index if not exists snippets_college_lang on snippets (college_id, language, created_at desc);
create index if not exists news_college_created on news (college_id, created_at desc, id desc);
create index if not exists news_college_category on news (college_id, category, created_at desc);
create index if not exists events_college_starts on events (college_id, starts_at, id);
create index if not exists circles_college on circles (college_id, member_count desc);
create index if not exists conversations_college on conversations (college_id, kind);
create index if not exists conversations_item on conversations (item_kind, item_id);
create index if not exists messages_college_convo on messages (college_id, conversation_id, created_at desc, id desc);
create index if not exists activity_user_created on activity (user_id, created_at desc, id desc);
create index if not exists jobs_status_run on jobs (status, run_after);
create index if not exists uploads_owner on uploads (owner_id, created_at desc);
create index if not exists circle_members_user on circle_members (user_id, circle_id);
create index if not exists conversation_members_user on conversation_members (user_id, conversation_id);
create index if not exists rsvps_user on rsvps (user_id, event_id);

update conversations set theme = 'chai-sunset' where id = 'lounge-build';
update circles set theme = 'chai-sunset' where id = 'cir-build';
update circles set theme = 'neon-night' where id = 'cir-vidhi';
update circles set theme = 'mango' where id = 'cir-place';
update circles set theme = 'pastel' where id = 'cir-cs4b';
update circles set theme = 'retro-pixel' where id = 'cir-dev3';
