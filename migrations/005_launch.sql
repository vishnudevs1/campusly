alter table users add column if not exists role text not null default 'student';
update users set role = 'class_rep' where id = 'u-vishnu';
update users set role = 'admin' where id = 'u-alok';

alter table notes add column if not exists branch text;
alter table notes add column if not exists semester int;
alter table notes add column if not exists subject text;
alter table notes add column if not exists preview_id text;
alter table notes add column if not exists lite_file_id text;

alter table events add column if not exists official boolean not null default true;

create table if not exists sessions (
  id text primary key,
  college_id text not null default 'col-vgu',
  user_id text not null references users(id),
  token_hash text not null unique,
  expires_at timestamptz not null,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists deadlines (
  id text primary key,
  college_id text not null default 'col-vgu',
  author_id text not null references users(id),
  title text not null,
  kind text not null,
  subject text,
  branch text,
  semester int,
  due_at timestamptz not null,
  confirm_count int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists deadline_confirmations (
  deadline_id text not null references deadlines(id),
  user_id text not null references users(id),
  college_id text not null default 'col-vgu',
  created_at timestamptz not null default now(),
  primary key (deadline_id, user_id)
);

create table if not exists deadline_edits (
  id text primary key,
  college_id text not null default 'col-vgu',
  deadline_id text not null references deadlines(id),
  editor_id text not null references users(id),
  before_title text,
  after_title text,
  before_due_at timestamptz,
  after_due_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists deadline_pins (
  user_id text not null references users(id),
  deadline_id text not null references deadlines(id),
  college_id text not null default 'col-vgu',
  created_at timestamptz not null default now(),
  primary key (user_id, deadline_id)
);

create index if not exists sessions_user on sessions (user_id, expires_at);
create index if not exists sessions_expiry on sessions (expires_at);
create index if not exists deadlines_college_due on deadlines (college_id, due_at, id);
create index if not exists deadline_edits_deadline on deadline_edits (deadline_id, created_at desc);
create index if not exists deadline_pins_user on deadline_pins (user_id, deadline_id);
create index if not exists events_college_official on events (college_id, official, starts_at);
create index if not exists notes_college_subject on notes (college_id, branch, semester, subject);

insert into deadlines (id, author_id, title, kind, subject, branch, semester, due_at, confirm_count) values
  ('dl-dsa', 'u-riya', 'DSA Mid-Sem', 'exam', 'DSA', 'CS', 4, '2027-01-02T09:30:00+05:30', 6),
  ('dl-os', 'u-mohit', 'OS Lab assignment 4', 'assignment', 'OS', 'CS', 4, '2027-01-04T23:59:00+05:30', 4),
  ('dl-tt', 'u-karan', 'Updated CS Sem 4 timetable', 'timetable', 'Timetable', 'CS', 4, '2027-01-06T08:00:00+05:30', 3)
on conflict (id) do nothing;

insert into deadline_confirmations (deadline_id, user_id) values
  ('dl-dsa', 'u-riya'), ('dl-dsa', 'u-vishnu'), ('dl-dsa', 'u-mohit'),
  ('dl-os', 'u-mohit'), ('dl-os', 'u-vishnu'),
  ('dl-tt', 'u-karan')
on conflict do nothing;

insert into deadline_pins (user_id, deadline_id) values
  ('u-vishnu', 'dl-dsa')
on conflict do nothing;

insert into deadline_edits (id, deadline_id, editor_id, before_title, after_title, before_due_at, after_due_at) values
  ('de-dsa-1', 'dl-dsa', 'u-nitish', 'DSA Mid-Sem', 'DSA Mid-Sem', '2027-01-03T09:30:00+05:30', '2027-01-02T09:30:00+05:30')
on conflict (id) do nothing;

insert into events (id, author_id, title, description, starts_at, ends_at, place, campus, category, going, official, college_id, created_at) values
  ('evt-study', 'u-riya', 'Unit 3 DP study group', 'Unofficial revision circle before the mid-sem.', '2026-12-31T18:00:00+05:30', '2026-12-31T20:00:00+05:30', 'Library lawn', 'VGU Jaipur', 'Study group', 11, false, 'col-vgu', '2026-12-29T10:00:00Z'),
  ('evt-festside', 'u-mohit', 'Panache side-stage jam', 'Unofficial fest side event, not on the college app.', '2027-01-03T19:00:00+05:30', '2027-01-03T22:00:00+05:30', 'Hostel block C', 'VGU Jaipur', 'Fest side event', 27, false, 'col-vgu', '2026-12-28T10:00:00Z'),
  ('evt-meetup', 'u-alok', 'VGU builders chai meetup', 'Unofficial meetup for anyone shipping this break.', '2027-01-04T17:30:00+05:30', '2027-01-04T19:00:00+05:30', 'Tapri near VGU', 'VGU Jaipur', 'Meetup', 16, false, 'col-vgu', '2026-12-28T12:00:00Z')
on conflict (id) do nothing;

update notes set branch = 'CS', semester = 4, subject = coalesce(unit, 'General') where college_id = 'col-vgu';
