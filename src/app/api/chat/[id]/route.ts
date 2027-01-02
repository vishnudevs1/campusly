import { after } from "next/server";
import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { collegeIdOf } from "@/lib/college";
import { cursorStamp, decodeCursor, encodeCursor, pageLimit } from "@/lib/cursor";
import { sqlAs } from "@/lib/db";
import { drainJobs, enqueue } from "@/lib/jobs";
import { extractUrls } from "@/lib/link-safety";
import { publish } from "@/lib/live";
import { clientIp, rateLimit, tooMany } from "@/lib/rate-limit";
import { loadConversationRoom, type ConversationRoom } from "@/lib/conversation-access";
import { MessageFilter } from "@/lib/message-filter";
import { Slowmode } from "@/lib/slowmode";
import { MessageReceipt } from "@/lib/message-receipt";
import { getSessionUser, readSessionCookie, type CampusUser } from "@/lib/session";

function publishedApp() {
  return (process.env.CURSOR_APP_ID ?? "").trim() !== "";
}

function denyStatus(user: CampusUser | null) {
  return NextResponse.json({ error: user ? "Forbidden" : "Sign in required" }, { status: user ? 403 : 401 });
}

function actorOf(user: CampusUser | null) {
  return user ? { id: user.id, role: user.role || "student" } : null;
}

type ChatMessageRow = {
  id: string;
  author_id: string;
  author_name: string;
  author_initials: string;
  body: string;
  kind: string;
  media_url: string | null;
  upload_id: string | null;
  link_url: string | null;
  link_original: string | null;
  link_state: string | null;
  link_title: string | null;
  link_description: string | null;
  link_image: string | null;
  created_at: string;
  parent_id: string | null;
  pinned_at: string | null;
  reply_to_id: string | null;
  reactions: Array<{ emoji: string; count: number; mine: boolean }>;
  quote: { id: string; body: string; author_name: string } | null;
};

const MESSAGES_SQL = `
select m.id, m.author_id, m.body, m.kind, m.media_url, m.upload_id, m.link_url, m.link_original,
       m.link_state, m.link_title, m.link_description, m.link_image, m.created_at,
       m.parent_id, m.pinned_at, m.reply_to_id,
       u.name as author_name, u.initials as author_initials,
       coalesce((
         select json_agg(json_build_object('emoji', r.emoji, 'count', r.total, 'mine', r.mine) order by r.emoji)
         from (
           select emoji, count(*)::int as total, bool_or(user_id = $5) as mine
           from reactions where message_id = m.id group by emoji
         ) r
       ), '[]'::json) as reactions,
       (select json_build_object('id', q.id, 'body', q.body, 'author_name', qu.name)
          from messages q join users qu on qu.id = q.author_id
         where q.id = m.reply_to_id and q.conversation_id = $1 and q.deleted_at is null and q.hidden = false) as quote
from messages m join users u on u.id = m.author_id
where m.conversation_id = $1
  and m.deleted_at is null
  and m.hidden = false
  and ($2::timestamptz is null or (m.created_at, m.id) < ($2::timestamptz, $3))
  and ($5::text is null or not exists (
    select 1 from user_blocks b where b.blocker_id = $5 and b.blocked_id = m.author_id
  ))
order by m.created_at desc, m.id desc
limit $4`;

async function loadChat(
  id: string,
  user: CampusUser | null,
  cursorAt: string | null,
  cursorId: string,
  limit: number,
  room: ConversationRoom,
) {
  const messages = await sqlAs<ChatMessageRow>(actorOf(user), MESSAGES_SQL, [
    id,
    cursorAt,
    cursorId,
    limit,
    user?.id ?? null,
  ]);
  const ordered = [...messages].reverse();
  const oldest = messages[messages.length - 1];
  const readAt = room.readAt;
  const decorate = (message: ChatMessageRow) => ({
    ...message,
    reactions: Array.isArray(message.reactions) ? message.reactions : [],
    receipt:
      user && message.author_id === user.id
        ? MessageReceipt.fromServer({ persisted: true, readAt, createdAt: message.created_at })
        : null,
    quote: message.reply_to_id ? message.quote ?? null : null,
  });
  return {
    messages: ordered.map(decorate),
    pinned: ordered.filter((message) => message.pinned_at).map(decorate),
    typing: room.typing,
    next: messages.length === limit && oldest ? encodeCursor(cursorStamp(oldest.created_at), oldest.id) : null,
    kind: room.kind ?? "lounge",
    circleId: room.circle_id ?? null,
    canManage: room.canManage,
    slowmodeSeconds: room.slowmodeSeconds,
  };
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const user = publishedApp() || readSessionCookie(request) ? await getSessionUser() : null;
  const room = await loadConversationRoom(id, user);
  if (!room || !room.canRead) return denyStatus(user);
  const url = new URL(request.url);
  const limit = pageLimit(url.searchParams.get("limit"), 40, 60);
  const cursor = decodeCursor(url.searchParams.get("cursor"));
  const body = await loadChat(id, user, cursor?.at ?? null, cursor?.id ?? "", limit, room);
  return NextResponse.json(body);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const { id } = await context.params;
  const room = await loadConversationRoom(id, user);
  if (!room || !room.canRead) return denyStatus(user);
  if (!(await rateLimit(`msg:${user.id}`, 30, 60))) return tooMany();
  if (!(await rateLimit(`msg-ip:${clientIp(request)}`, 80, 60))) return tooMany();
  const payload = ((await request.json().catch(() => ({}))) ?? {}) as {
    body?: string;
    kind?: string;
    mediaUrl?: string;
    uploadId?: string;
    parentId?: string;
    replyToId?: string;
  };
  const kind = payload.kind || "text";
  const body = (payload.body ?? "").trim();
  const actor = { id: user.id, role: user.role || "student" };
  if (room.kind === "announce" && !payload.parentId && !room.canManage) {
    return NextResponse.json({ error: "Only admins and circle owners can post announcements" }, { status: 403 });
  }
  const filtered = await MessageFilter.inspect(body, room.circle_id ?? null);
  if (!filtered.ok) return NextResponse.json({ error: filtered.reason }, { status: 400 });
  const slow = await Slowmode.check(user.id, id, room.circle_id, room.canManage, room.slowmodeSeconds);
  if (!slow.ok) {
    return NextResponse.json(
      { error: `Slowmode is on. Wait ${Math.ceil(slow.waitMs / 1000)}s.`, waitMs: slow.waitMs },
      { status: 429 },
    );
  }
  if (payload.parentId) {
    const parent = await sqlAs<{ id: string; conversation_id: string }>(
      actor,
      "select id, conversation_id from messages where id = $1 and deleted_at is null",
      [payload.parentId],
    );
    if (!parent[0] || parent[0].conversation_id !== id) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 });
    }
  }
  if (payload.replyToId) {
    const quotedMessage = await sqlAs<{ id: string }>(
      actor,
      "select id from messages where id = $1 and conversation_id = $2 and deleted_at is null and hidden = false",
      [payload.replyToId, id],
    );
    if (!quotedMessage[0]) {
      return NextResponse.json({ error: "Quoted message not found" }, { status: 404 });
    }
  }
  let mediaUrl = payload.mediaUrl ?? null;
  if (payload.uploadId) {
    const owned = await sqlAs(
      actor,
      "select 1 from uploads where id = $1 and owner_id = $2 and deleted_at is null",
      [payload.uploadId, user.id],
    );
    if (owned.length === 0 && user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    mediaUrl = `/api/media/${payload.uploadId}?w=960&fmt=webp`;
  }
  if (!body && !mediaUrl) return NextResponse.json({ error: "Empty message" }, { status: 400 });
  const urls = extractUrls(body);
  const messageId = crypto.randomUUID();
  const college = collegeIdOf(user as { college_id?: string });
  await sqlAs(
    actor,
    `insert into messages (
      id, conversation_id, author_id, body, kind, media_url, upload_id,
      link_url, link_original, link_state, college_id, parent_id, reply_to_id
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
    [
      messageId,
      id,
      user.id,
      body,
      kind,
      mediaUrl,
      payload.uploadId ?? null,
      urls[0] ?? null,
      urls[0] ?? null,
      urls[0] ? "checking" : null,
      college,
      payload.parentId ?? null,
      payload.replyToId ?? null,
    ],
  );
  await sqlAs(
    actor,
    `insert into conversation_members (conversation_id, user_id, college_id)
     values ($1, $2, $3) on conflict do nothing`,
    [id, user.id, college],
  );
  if (urls[0]) {
    await enqueue(
      "link-check",
      { messageId, conversationId: id, userId: user.id, createdAt: user.created_at, body },
      college,
    );
    after(() => drainJobs(4));
  }
  publish(id, { type: "message", id: messageId });
  return NextResponse.json({ id: messageId, linkState: urls[0] ? "checking" : null });
}
