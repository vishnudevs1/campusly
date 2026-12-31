alter table messages add column if not exists reply_to_id text;

create index if not exists messages_reply_to on messages (reply_to_id) where reply_to_id is not null;
