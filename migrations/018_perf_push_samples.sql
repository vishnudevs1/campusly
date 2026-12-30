alter table lost_found_items add column if not exists sample boolean not null default false;

create index if not exists reactions_message on reactions (message_id);
create index if not exists push_subscriptions_user on push_subscriptions (user_id);
create index if not exists events_college_category on events (college_id, category, starts_at, id);
create index if not exists messages_conversation_cursor on messages (conversation_id, created_at desc, id desc);
