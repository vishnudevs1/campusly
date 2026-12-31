alter table messages add column if not exists pinned_at timestamptz;
alter table messages add column if not exists pinned_by text;
alter table messages add column if not exists reply_to_id text;
alter table circles add column if not exists slowmode_seconds int not null default 0;

create table if not exists keyword_filters (
  id text primary key,
  pattern text not null,
  circle_id text,
  created_by text,
  created_at timestamptz not null default now()
);

create table if not exists user_blocks (
  blocker_id text not null references users(id),
  blocked_id text not null references users(id),
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

insert into keyword_filters (id, pattern, circle_id, created_by)
values
  ('kw-crypto', 'free crypto', null, 'system'),
  ('kw-exam-leak', 'exam paper leak', null, 'system'),
  ('kw-otp-scam', 'share your otp', null, 'system')
on conflict (id) do nothing;

insert into conversations (id, kind, circle_id, title, theme, college_id)
select 'announce-' || c.id, 'announce', c.id, c.name || ' announcements', coalesce(c.theme, 'default'), coalesce(c.college_id, 'col-vgu')
from circles c
where not exists (
  select 1 from conversations v where v.id = 'announce-' || c.id
);

create index if not exists messages_pinned on messages (conversation_id, pinned_at desc) where pinned_at is not null;
create index if not exists user_blocks_blocked on user_blocks (blocked_id);
