-- Indexes for the read paths the API actually runs.
-- Every statement below serves a specific query in src/app/api or src/lib;
-- the query shapes are covered by tests/unit/query-plans.test.ts.

-- Chat read watermark: `select max(last_read_at) from conversation_members where conversation_id = $1 and user_id <> $2`
create index if not exists conversation_members_read
  on conversation_members (conversation_id, last_read_at desc);

-- Public feed (/api/feed): every row returned is visibility = 'everyone' and visible.
create index if not exists notes_public_feed
  on notes (college_id, created_at desc, id desc)
  where visibility = 'everyone' and deleted_at is null and hidden = false;

-- Public event feeds (/api/events, /api/events/feed) and the home page strip.
create index if not exists events_public_feed
  on events (college_id, starts_at, id)
  where approval_status = 'approved' and deleted_at is null and hidden = false;

-- Public news feeds (/api/news, /api/news/feed).
create index if not exists news_public_feed
  on news (college_id, created_at desc, id desc)
  where approval_status = 'approved' and deleted_at is null and hidden = false;

-- /api/search matches substrings (`ilike '%q%'`), which a btree can never serve.
-- Trigram GIN indexes turn those scans into index lookups.
create extension if not exists pg_trgm;

create index if not exists notes_title_trgm on notes using gin (title gin_trgm_ops);
create index if not exists notes_body_trgm on notes using gin (body gin_trgm_ops);
create index if not exists snippets_title_trgm on snippets using gin (title gin_trgm_ops);
create index if not exists snippets_code_trgm on snippets using gin (code gin_trgm_ops);
create index if not exists events_title_trgm on events using gin (title gin_trgm_ops);
