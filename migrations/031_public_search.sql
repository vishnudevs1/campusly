-- /api/search matches substrings (`ilike '%q%'`) across notes, snippets and events.
-- Under the row-level-security policies on those tables LIKE/ILIKE is not a
-- leakproof operator, so PostgreSQL refuses to use a trigram index for it and
-- every search degenerates into a full scan of the corpus (measured 640 ms on
-- 150k notes, growing linearly). Public rows get their own small RLS-free
-- projection that triggers keep in sync; only rows that are already visible to
-- everyone ever enter it.

create table if not exists public_search (
  kind text not null,
  id text not null,
  college_id text not null default 'col-vgu',
  title text not null,
  body text not null default '',
  language text,
  place text,
  created_at timestamptz not null,
  starts_at timestamptz,
  primary key (kind, id)
);

create index if not exists public_search_title_trgm on public_search using gin (title gin_trgm_ops);
create index if not exists public_search_body_trgm on public_search using gin (body gin_trgm_ops);
create index if not exists public_search_recent on public_search (kind, created_at desc, id desc);
create index if not exists public_search_upcoming on public_search (kind, starts_at, id);

create or replace function public_search_sync(
  p_kind text,
  p_id text,
  p_visible boolean,
  p_title text,
  p_body text,
  p_language text,
  p_place text,
  p_created_at timestamptz,
  p_starts_at timestamptz,
  p_college text
) returns void language plpgsql as $$
begin
  if p_visible then
    insert into public_search (kind, id, college_id, title, body, language, place, created_at, starts_at)
    values (p_kind, p_id, coalesce(p_college, 'col-vgu'), coalesce(p_title, ''), coalesce(p_body, ''), p_language, p_place, p_created_at, p_starts_at)
    on conflict (kind, id) do update set
      college_id = excluded.college_id,
      title = excluded.title,
      body = excluded.body,
      language = excluded.language,
      place = excluded.place,
      created_at = excluded.created_at,
      starts_at = excluded.starts_at;
  else
    delete from public_search where kind = p_kind and id = p_id;
  end if;
end $$;

create or replace function public_search_notes_trg() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    delete from public_search where kind = 'note' and id = old.id;
    return old;
  end if;
  perform public_search_sync(
    'note', new.id,
    new.visibility = 'everyone' and new.deleted_at is null and new.hidden = false,
    new.title, new.body, null, null, new.created_at, null, new.college_id
  );
  return new;
end $$;

drop trigger if exists notes_public_search on notes;
create trigger notes_public_search
  after insert or update of title, body, visibility, deleted_at, hidden on notes
  for each row execute function public_search_notes_trg();
drop trigger if exists notes_public_search_delete on notes;
create trigger notes_public_search_delete
  after delete on notes
  for each row execute function public_search_notes_trg();

create or replace function public_search_snippets_trg() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    delete from public_search where kind = 'snippet' and id = old.id;
    return old;
  end if;
  perform public_search_sync(
    'snippet', new.id,
    new.visibility = 'everyone' and new.deleted_at is null and new.hidden = false,
    new.title, new.code, new.language, null, new.created_at, null, new.college_id
  );
  return new;
end $$;

drop trigger if exists snippets_public_search on snippets;
create trigger snippets_public_search
  after insert or update of title, code, language, visibility, deleted_at, hidden on snippets
  for each row execute function public_search_snippets_trg();
drop trigger if exists snippets_public_search_delete on snippets;
create trigger snippets_public_search_delete
  after delete on snippets
  for each row execute function public_search_snippets_trg();

create or replace function public_search_events_trg() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    delete from public_search where kind = 'event' and id = old.id;
    return old;
  end if;
  perform public_search_sync(
    'event', new.id,
    new.approval_status = 'approved' and new.deleted_at is null and new.hidden = false,
    new.title, '', null, new.place, new.created_at, new.starts_at, new.college_id
  );
  return new;
end $$;

drop trigger if exists events_public_search on events;
create trigger events_public_search
  after insert or update of title, place, approval_status, deleted_at, hidden, starts_at on events
  for each row execute function public_search_events_trg();
drop trigger if exists events_public_search_delete on events;
create trigger events_public_search_delete
  after delete on events
  for each row execute function public_search_events_trg();

insert into public_search (kind, id, college_id, title, body, language, place, created_at, starts_at)
select 'note', id, college_id, title, body, null, null, created_at, null
from notes where visibility = 'everyone' and deleted_at is null and hidden = false
on conflict (kind, id) do update set
  title = excluded.title, body = excluded.body, created_at = excluded.created_at;

insert into public_search (kind, id, college_id, title, body, language, place, created_at, starts_at)
select 'snippet', id, college_id, title, code, language, null, created_at, null
from snippets where visibility = 'everyone' and deleted_at is null and hidden = false
on conflict (kind, id) do update set
  title = excluded.title, body = excluded.body, language = excluded.language, created_at = excluded.created_at;

insert into public_search (kind, id, college_id, title, body, language, place, created_at, starts_at)
select 'event', id, college_id, title, '', null, place, created_at, starts_at
from events where approval_status = 'approved' and deleted_at is null and hidden = false
on conflict (kind, id) do update set
  title = excluded.title, place = excluded.place, starts_at = excluded.starts_at;
