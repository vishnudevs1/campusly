alter table notes add column if not exists visibility text not null default 'circle';
alter table notes add column if not exists audience_label text;
alter table snippets add column if not exists visibility text not null default 'circle';
alter table snippets add column if not exists audience_label text;

update notes set visibility = 'everyone', audience_label = 'Everyone at VGU' where audience_label is null;
update snippets set visibility = 'everyone', audience_label = 'Everyone at VGU' where audience_label is null;
update notes set circle_id = 'cir-cs4b' where circle_id is null;
update snippets set circle_id = 'cir-build' where circle_id is null;

create table if not exists note_recipients (
  note_id text not null references notes(id) on delete cascade,
  user_id text not null references users(id),
  source text not null default 'person',
  created_at timestamptz not null default now(),
  primary key (note_id, user_id)
);

create table if not exists snippet_recipients (
  snippet_id text not null references snippets(id) on delete cascade,
  user_id text not null references users(id),
  source text not null default 'person',
  created_at timestamptz not null default now(),
  primary key (snippet_id, user_id)
);

create table if not exists share_groups (
  id text primary key,
  owner_id text not null references users(id),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists share_group_members (
  group_id text not null references share_groups(id) on delete cascade,
  user_id text not null references users(id),
  primary key (group_id, user_id)
);

create index if not exists note_recipients_user on note_recipients (user_id, note_id);
create index if not exists snippet_recipients_user on snippet_recipients (user_id, snippet_id);
create index if not exists notes_visibility on notes (visibility, college_id);
create index if not exists snippets_visibility on snippets (visibility, college_id);

create or replace function app_in_circle(circle text) returns boolean
language sql stable as $$
  select circle is not null and app_uid() is not null and exists (
    select 1 from circle_members m where m.circle_id = circle and m.user_id = app_uid()
  )
$$;

create or replace function app_note_recipient(note text) returns boolean
language sql stable as $$
  select app_uid() is not null and exists (
    select 1 from note_recipients r where r.note_id = note and r.user_id = app_uid()
  )
$$;

create or replace function app_snippet_recipient(snippet text) returns boolean
language sql stable as $$
  select app_uid() is not null and exists (
    select 1 from snippet_recipients r where r.snippet_id = snippet and r.user_id = app_uid()
  )
$$;

create or replace function app_can_see_note(n notes) returns boolean
language sql stable as $$
  select app_is_admin()
    or n.author_id = app_uid()
    or app_moderates(n.circle_id)
    or (
      n.deleted_at is null and n.hidden = false and (
        n.visibility = 'everyone'
        or (n.visibility = 'circle' and app_in_circle(n.circle_id))
        or (n.visibility = 'specific' and app_note_recipient(n.id))
      )
    )
$$;

create or replace function app_can_see_snippet(s snippets) returns boolean
language sql stable as $$
  select app_is_admin()
    or s.author_id = app_uid()
    or app_moderates(s.circle_id)
    or (
      s.deleted_at is null and s.hidden = false and (
        s.visibility = 'everyone'
        or (s.visibility = 'circle' and app_in_circle(s.circle_id))
        or (s.visibility = 'specific' and app_snippet_recipient(s.id))
      )
    )
$$;

alter table note_recipients enable row level security;
alter table note_recipients force row level security;
alter table snippet_recipients enable row level security;
alter table snippet_recipients force row level security;
alter table share_groups enable row level security;
alter table share_groups force row level security;
alter table share_group_members enable row level security;
alter table share_group_members force row level security;

drop policy if exists note_recipients_select on note_recipients;
create policy note_recipients_select on note_recipients for select using (
  app_is_admin()
  or user_id = app_uid()
  or exists (select 1 from notes n where n.id = note_id and (n.author_id = app_uid() or app_moderates(n.circle_id)))
  or app_uid() is null
);
drop policy if exists note_recipients_write on note_recipients;
create policy note_recipients_write on note_recipients for all using (
  app_is_admin()
  or exists (select 1 from notes n where n.id = note_id and n.author_id = app_uid())
  or app_uid() is null
) with check (
  app_is_admin()
  or exists (select 1 from notes n where n.id = note_id and n.author_id = app_uid())
  or app_uid() is null
);

drop policy if exists snippet_recipients_select on snippet_recipients;
create policy snippet_recipients_select on snippet_recipients for select using (
  app_is_admin()
  or user_id = app_uid()
  or exists (select 1 from snippets s where s.id = snippet_id and (s.author_id = app_uid() or app_moderates(s.circle_id)))
  or app_uid() is null
);
drop policy if exists snippet_recipients_write on snippet_recipients;
create policy snippet_recipients_write on snippet_recipients for all using (
  app_is_admin()
  or exists (select 1 from snippets s where s.id = snippet_id and s.author_id = app_uid())
  or app_uid() is null
) with check (
  app_is_admin()
  or exists (select 1 from snippets s where s.id = snippet_id and s.author_id = app_uid())
  or app_uid() is null
);

drop policy if exists share_groups_all on share_groups;
create policy share_groups_all on share_groups for all using (
  app_is_admin() or owner_id = app_uid() or app_uid() is null
) with check (
  app_is_admin() or owner_id = app_uid() or app_uid() is null
);
drop policy if exists share_group_members_all on share_group_members;
create policy share_group_members_all on share_group_members for all using (
  app_is_admin()
  or exists (select 1 from share_groups g where g.id = group_id and g.owner_id = app_uid())
  or app_uid() is null
) with check (
  app_is_admin()
  or exists (select 1 from share_groups g where g.id = group_id and g.owner_id = app_uid())
  or app_uid() is null
);

drop policy if exists notes_select on notes;
create policy notes_select on notes for select using (app_can_see_note(notes));
drop policy if exists snippets_select on snippets;
create policy snippets_select on snippets for select using (app_can_see_snippet(snippets));

drop policy if exists uploads_select on uploads;
create policy uploads_select on uploads for select using (
  app_is_admin()
  or owner_id = app_uid()
  or (
    deleted_at is null and not exists (
      select 1 from notes n
      where (n.file_id = uploads.id or n.preview_id = uploads.id or n.lite_file_id = uploads.id)
        and n.visibility <> 'everyone'
        and not app_can_see_note(n)
    )
  )
);
