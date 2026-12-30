create table users (
  id text primary key,
  email text unique not null,
  name text not null,
  initials text not null,
  college text,
  branch text,
  semester int,
  section text,
  interests text[] not null default '{}',
  onboarded boolean not null default false,
  created_at timestamptz not null default now(),
  identity_sub text unique
);

create table notes (
  id text primary key,
  author_id text not null references users(id),
  title text not null,
  body text not null default '',
  kind text not null default 'note',
  unit text,
  pages int not null default 1,
  file_name text,
  file_id text,
  tags text[] not null default '{}',
  rating numeric(3,1) not null default 0,
  saves int not null default 0,
  likes int not null default 0,
  attached_snippet_id text,
  created_at timestamptz not null default now()
);

create table snippets (
  id text primary key,
  author_id text not null references users(id),
  title text not null,
  language text not null,
  code text not null,
  description text not null default '',
  stars int not null default 0,
  forks int not null default 0,
  linked_note_id text,
  linked_event_id text,
  version int not null default 1,
  created_at timestamptz not null default now()
);

create table snippet_versions (
  id text primary key,
  snippet_id text not null references snippets(id),
  version int not null,
  label text not null,
  created_at timestamptz not null default now()
);

create table news (
  id text primary key,
  author_id text not null references users(id),
  title text not null,
  summary text not null default '',
  url text not null,
  source text not null,
  category text not null,
  featured boolean not null default false,
  upvotes int not null default 0,
  created_at timestamptz not null default now()
);

create table events (
  id text primary key,
  author_id text not null references users(id),
  title text not null,
  description text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz,
  place text not null,
  campus text not null,
  category text not null,
  going int not null default 0,
  attached_snippet_id text,
  created_at timestamptz not null default now()
);

create table circles (
  id text primary key,
  name text not null,
  member_count int not null default 0,
  lounge_id text
);

create table circle_members (
  circle_id text not null references circles(id),
  user_id text not null references users(id),
  primary key (circle_id, user_id)
);

create table conversations (
  id text primary key,
  kind text not null,
  item_kind text,
  item_id text,
  circle_id text,
  title text not null,
  theme text not null default 'default',
  created_at timestamptz not null default now()
);

create table conversation_members (
  conversation_id text not null references conversations(id),
  user_id text not null references users(id),
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table uploads (
  id text primary key,
  owner_id text not null references users(id),
  mime text not null,
  file_name text not null,
  bytes bytea not null,
  size int not null,
  kind text not null,
  created_at timestamptz not null default now()
);

create table messages (
  id text primary key,
  conversation_id text not null references conversations(id),
  author_id text not null references users(id),
  body text not null default '',
  kind text not null default 'text',
  media_url text,
  upload_id text,
  link_url text,
  link_state text,
  link_title text,
  link_description text,
  link_image text,
  line_ref int,
  created_at timestamptz not null default now()
);

create table reactions (
  message_id text not null references messages(id),
  user_id text not null references users(id),
  emoji text not null,
  primary key (message_id, user_id, emoji)
);

create table reports (
  id text primary key,
  reporter_id text not null references users(id),
  target_kind text not null,
  target_id text not null,
  reason text not null,
  created_at timestamptz not null default now()
);

create table rsvps (
  event_id text not null references events(id),
  user_id text not null references users(id),
  status text not null,
  primary key (event_id, user_id)
);

create table note_saves (
  note_id text not null references notes(id),
  user_id text not null references users(id),
  primary key (note_id, user_id)
);

create table note_likes (
  note_id text not null references notes(id),
  user_id text not null references users(id),
  primary key (note_id, user_id)
);

create table snippet_stars (
  snippet_id text not null references snippets(id),
  user_id text not null references users(id),
  primary key (snippet_id, user_id)
);

create table activity (
  id text primary key,
  user_id text not null references users(id),
  kind text not null,
  text text not null,
  href text,
  created_at timestamptz not null default now()
);

create table typing (
  conversation_id text not null,
  user_id text not null,
  until timestamptz not null,
  primary key (conversation_id, user_id)
);

create table link_posts (
  id text primary key,
  user_id text not null references users(id),
  url text not null,
  created_at timestamptz not null default now()
);

create index messages_conversation_created on messages (conversation_id, created_at);
create index notes_created on notes (created_at desc);
create index snippets_created on snippets (created_at desc);
create index events_starts on events (starts_at);
create index link_posts_user_created on link_posts (user_id, created_at);
