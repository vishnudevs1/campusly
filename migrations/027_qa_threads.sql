alter table messages add column if not exists parent_id text references messages(id);
alter table messages add column if not exists verified_at timestamptz;
alter table messages add column if not exists verified_by text;
alter table messages add column if not exists duplicate_of text;

create index if not exists messages_parent on messages (parent_id, created_at);
create index if not exists messages_qa_roots on messages (conversation_id, created_at) where parent_id is null;

update messages set kind = 'question' where id = 'msg-1' and conversation_id = 'thread-note-dp';

insert into conversations (id, kind, item_kind, item_id, title, theme, college_id)
select 'thread-' || n.id, 'thread', 'note', n.id, n.title, 'default', coalesce(n.college_id, 'col-vgu')
from notes n
where n.deleted_at is null
  and not exists (
    select 1 from conversations c where c.item_kind = 'note' and c.item_id = n.id
  );
