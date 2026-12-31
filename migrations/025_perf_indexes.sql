create index if not exists notes_list_visible
  on notes (college_id, deleted_at, hidden, created_at desc, id desc);

create index if not exists notes_everyone_created
  on notes (visibility, deleted_at, hidden, created_at desc, id desc);

create index if not exists snippets_visible_created
  on snippets (visibility, deleted_at, hidden, created_at desc, id desc);

create index if not exists events_visible_starts
  on events (approval_status, deleted_at, hidden, starts_at, id);

create index if not exists note_likes_user_note
  on note_likes (user_id, note_id);

create index if not exists note_saves_user_note
  on note_saves (user_id, note_id);

create index if not exists conversations_kind_title
  on conversations (kind, title);
