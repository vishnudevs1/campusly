-- The messages policies resolved a moderator through
--   exists (select 1 from conversations c where c.id = messages.conversation_id and app_moderates(c.circle_id))
-- which the planner ran as a one-time scan of every conversation before it could
-- evaluate a single message row (3.5 ms per query at 1k conversations, growing
-- with the number of conversations). Resolving the moderator for the room from
-- its primary key keeps that lookup O(1), and checking the visibility flags
-- first short-circuits the select policy for ordinary visible messages. The
-- write policy keeps its original authorization predicate (the visibility
-- shortcut would let any actor delete or edit a visible message).

create or replace function app_moderates_conversation(room text) returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from conversations c
    join circle_moderators mo on mo.circle_id = c.circle_id and mo.user_id = app_uid()
    where c.id = room
  )
$$;

drop policy if exists messages_select on messages;
create policy messages_select on messages for select using (
  (deleted_at is null and hidden = false)
  or app_is_admin()
  or author_id = app_uid()
  or app_moderates_conversation(messages.conversation_id)
);

drop policy if exists messages_write on messages;
create policy messages_write on messages for all using (
  app_is_admin()
  or author_id = app_uid()
  or app_moderates_conversation(messages.conversation_id)
  or app_uid() is null
) with check (
  app_is_admin() or author_id = app_uid() or app_uid() is null
);
