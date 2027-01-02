alter table events add column if not exists ingest_source text;
alter table events add column if not exists ingest_key text;
alter table events add column if not exists ingest_meta jsonb not null default '{}'::jsonb;

create unique index if not exists events_ingest_key on events (ingest_key) where ingest_key is not null;
create index if not exists events_ingest_pending on events (college_id, approval_status) where ingest_source is not null;
