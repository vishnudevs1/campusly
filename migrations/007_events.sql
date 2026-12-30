alter table events add column if not exists source_url text;
alter table events add column if not exists host text;
alter table events add column if not exists multi_day boolean not null default false;

create table if not exists event_days (
  id text primary key,
  event_id text not null references events(id) on delete cascade,
  college_id text not null default 'col-vgu',
  day_date date not null,
  label text not null,
  summary text not null default '',
  sort_order int not null default 0
);

create table if not exists event_slots (
  id text primary key,
  event_id text not null references events(id) on delete cascade,
  day_id text not null references event_days(id) on delete cascade,
  college_id text not null default 'col-vgu',
  time_label text not null,
  title text not null,
  venue text not null default '',
  detail text not null default '',
  sort_order int not null default 0
);

create table if not exists event_venues (
  id text primary key,
  event_id text not null references events(id) on delete cascade,
  college_id text not null default 'col-vgu',
  name text not null,
  detail text not null default '',
  sort_order int not null default 0
);

create table if not exists event_photos (
  id text primary key,
  event_id text not null references events(id) on delete cascade,
  college_id text not null default 'col-vgu',
  author_id text references users(id),
  upload_id text,
  image_url text,
  caption text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists event_days_event on event_days (event_id, sort_order, day_date);
create index if not exists event_slots_day on event_slots (day_id, sort_order);
create index if not exists event_venues_event on event_venues (event_id, sort_order);
create index if not exists event_photos_event on event_photos (event_id, created_at desc);
