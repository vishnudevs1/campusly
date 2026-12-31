import { sql } from "./db";

export type UnreadCounts = { chat: number; activity: number };

export async function unreadCounts(userId: string): Promise<UnreadCounts> {
  const chat = await sql<{ count: string }>(
    `select count(*)::text as count
     from messages m
     join conversation_members cm on cm.conversation_id = m.conversation_id
     where cm.user_id = $1
       and m.author_id <> $1
       and m.created_at > cm.last_read_at`,
    [userId],
  );
  const activity = await sql<{ count: string }>(
    "select count(*)::text as count from activity where user_id = $1 and unread = true",
    [userId],
  );
  return {
    chat: Number(chat[0]?.count ?? 0),
    activity: Number(activity[0]?.count ?? 0),
  };
}

export type ConversationPreview = {
  id: string;
  title: string;
  last_body: string | null;
  last_at: string | null;
  unread: number;
};

export async function conversationPreviews(userId: string, kind: "lounge" | "dm"): Promise<ConversationPreview[]> {
  if (kind === "dm") {
    return sql<ConversationPreview>(
      `select c.id, c.title,
              last.body as last_body,
              last.created_at as last_at,
              coalesce(unread.count, 0)::int as unread
       from conversations c
       join conversation_members m on m.conversation_id = c.id
       left join lateral (
         select body, created_at from messages
         where conversation_id = c.id
         order by created_at desc limit 1
       ) last on true
       left join lateral (
         select count(*)::int as count from messages
         where conversation_id = c.id and author_id <> $1 and created_at > m.last_read_at
       ) unread on true
       where c.kind = 'dm' and m.user_id = $1
       order by last.created_at desc nulls last, c.title`,
      [userId],
    );
  }
  return sql<ConversationPreview>(
    `select c.id, c.title,
            last.body as last_body,
            last.created_at as last_at,
            coalesce(unread.count, 0)::int as unread
     from conversations c
     left join conversation_members m on m.conversation_id = c.id and m.user_id = $1
     left join lateral (
       select body, created_at from messages
       where conversation_id = c.id
       order by created_at desc limit 1
     ) last on true
     left join lateral (
       select count(*)::int as count from messages
       where conversation_id = c.id
         and author_id <> $1
         and created_at > coalesce(m.last_read_at, 'epoch'::timestamptz)
     ) unread on true
     where c.kind = 'lounge'
       and (
         c.circle_id is null
         or exists (select 1 from circles ci where ci.id = c.circle_id and ci.visibility = 'public')
         or exists (
           select 1 from circle_members cm
           where cm.circle_id = c.circle_id and cm.user_id = $1
         )
       )
     order by last.created_at desc nulls last, c.title`,
    [userId],
  );
}
