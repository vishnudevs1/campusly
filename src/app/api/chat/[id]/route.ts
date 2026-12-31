import { after } from "next/server";
import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { cacheGet, cacheInvalidate, cacheSet, rememberJson } from "@/lib/cache";
import { collegeIdOf } from "@/lib/college";
import { cursorStamp, decodeCursor, encodeCursor, pageLimit } from "@/lib/cursor";
import { sqlAs } from "@/lib/db";
import { drainJobs, enqueue } from "@/lib/jobs";
import { extractUrls } from "@/lib/link-safety";
import { publish } from "@/lib/live";
import { clientIp, rateLimit, tooMany } from "@/lib/rate-limit";
import { canReadConversation } from "@/lib/conversation-access";
import { CircleAccess } from "@/lib/circle-access";
import { MessageFilter } from "@/lib/message-filter";
import { Slowmode } from "@/lib/slowmode";
import { UserBlocks } from "@/lib/user-blocks";
import { MessageReceipt } from "@/lib/message-receipt";
import { getSessionUser, readSessionCookie, type CampusUser } from "@/lib/session";

function publishedApp() {
  return (process.env.CURSOR_APP_ID ?? "").trim() !== "";
}

async function denyConversation(conversationId: string, user: CampusUser | null) {
  if (await canReadConversation(conversationId, user)) return null;
  return NextResponse.json({ error: user ? "Forbidden" : "Sign in required" }, { status: user ? 403 : 401 });
}

function actorOf(user: CampusUser | null) {
  return user ? { id: user.id, role: user.role || "student" } : null;
}

const chatLoads = globalThis as unknown as { chatLoad?: Map<string, Promise<unknown>> };

function chatInflight() {
  chatLoads.chatLoad ??= new Map();
  return chatLoads.chatLoad;
}

async function loadChat(id: string, user: CampusUser | null, cursorAt: string | null, cursorId: string, limit: number) {
  const denied = await denyConversation(id, user);
  if (denied) return { denied };
  const messages = await sqlAs<{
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
  }>(
    actorOf(user),
    `select m.id, m.author_id, m.body, m.kind, m.media_url, m.upload_id, m.link_url, m.link_original,
            m.link_state, m.link_title, m.link_description, m.link_image, m.created_at,
            m.parent_id, m.pinned_at, m.reply_to_id,
            u.name as author_name, u.initials as author_initials
     from messages m join users u on u.id = m.author_id
     where m.conversation_id = $1
       and m.deleted_at is null
       and m.hidden = false
       and ($2::timestamptz is null or (m.created_at, m.id) < ($2::timestamptz, $3))
       and ($5::text[] is null or not (m.author_id = any($5::text[])))
     order by m.created_at desc, m.id desc
     limit $4`,
    [id, cursorAt, cursorId, limit, user ? await UserBlocks.idsFor(user.id) : null],
  );
  const ids = messages.map((message) => message.id);
  const reactions = ids.length
    ? await sqlAs<{ message_id: string; emoji: string; count: number; mine: boolean }>(
        actorOf(user),
        `select message_id, emoji, count(*)::int as count, bool_or(user_id = $2) as mine
         from reactions
         where message_id = any($1::text[])
         group by message_id, emoji`,
        [ids, user?.id ?? ""],
      )
    : [];
  const reactionMap = new Map<string, Array<{ emoji: string; count: number; mine: boolean }>>();
  for (const row of reactions) {
    const list = reactionMap.get(row.message_id) ?? [];
    list.push({ emoji: row.emoji, count: row.count, mine: row.mine });
    reactionMap.set(row.message_id, list);
  }
  const typing = await sqlAs<{ name: string }>(
    actorOf(user),
    `select u.name from typing t join users u on u.id = t.user_id
     where t.conversation_id = $1 and t.until > now() and t.user_id <> $2`,
    [id, user?.id ?? ""],
  );
  const ordered = [...messages].reverse();
  const oldest = messages[messages.length - 1];
  const meta = await CircleAccess.conversationMeta(id);
  const canManage = await CircleAccess.canManage(user, meta?.circle_id);
  const readers = user
    ? await sqlAs<{ last_read_at: string }>(
        actorOf(user),
        `select max(last_read_at) as last_read_at from conversation_members
         where conversation_id = $1 and user_id <> $2`,
        [id, user.id],
      )
    : [];
  const readAt = readers[0]?.last_read_at ?? null;
  const pinned = ordered.filter((message) => message.pinned_at);
  const replyIds = ordered.map((message) => message.reply_to_id).filter((value): value is string => Boolean(value));
  const quoted = replyIds.length
    ? await sqlAs<{ id: string; body: string; author_name: string }>(
        actorOf(user),
        `select m.id, m.body, u.name as author_name
         from messages m join users u on u.id = m.author_id
         where m.id = any($1::text[]) and m.conversation_id = $2 and m.deleted_at is null and m.hidden = false`,
        [replyIds, id],
      )
    : [];
  const quoteMap = new Map(quoted.map((row) => [row.id, row]));
  const body = {
    messages: ordered.map((message) => ({
      ...message,
      reactions: reactionMap.get(message.id) ?? [],
      receipt:
        user && message.author_id === user.id
          ? MessageReceipt.fromServer({ persisted: true, readAt, createdAt: message.created_at })
          : null,
      quote: message.reply_to_id ? quoteMap.get(message.reply_to_id) ?? null : null,
    })),
    pinned: pinned.map((message) => ({ ...message, reactions: reactionMap.get(message.id) ?? [] })),
    typing: typing.map((t) => t.name),
    next: messages.length === limit && oldest ? encodeCursor(cursorStamp(oldest.created_at), oldest.id) : null,
    kind: meta?.kind ?? "lounge",
    circleId: meta?.circle_id ?? null,
    canManage,
    slowmodeSeconds: await Slowmode.secondsForCircle(meta?.circle_id ?? null),
  };
  return body;
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const user = publishedApp() || readSessionCookie(request) ? await getSessionUser() : null;
  const denied = await denyConversation(id, user);
  if (denied) return denied;
  const url = new URL(request.url);
  const limit = pageLimit(url.searchParams.get("limit"), 40, 60);
  const cursor = decodeCursor(url.searchParams.get("cursor"));
  const cacheKey = `chat:${id}:${user?.id ?? "anon"}:${cursor?.id ?? "start"}:${limit}`;
  const cached = cacheGet<unknown>(cacheKey);
  if (cached) {
    if (!user) rememberJson(request, cached, 5000, "private, max-age=0");
    return NextResponse.json(cached);
  }
  const pending =
    chatInflight().get(cacheKey) ?? loadChat(id, user, cursor?.at ?? null, cursor?.id ?? "", limit);
  chatInflight().set(cacheKey, pending);
  try {
    const result = (await pending) as { denied?: NextResponse } & Record<string, unknown>;
    if (result.denied) return result.denied;
    cacheSet(cacheKey, result, 5000);
    if (!user) rememberJson(request, result, 5000, "private, max-age=0");
    return NextResponse.json(result);
  } finally {
    chatInflight().delete(cacheKey);
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const { id } = await context.params;
  const denied = await denyConversation(id, user);
  if (denied) return denied;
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
  const meta = await CircleAccess.conversationMeta(id);
  const canManage = await CircleAccess.canManage(user, meta?.circle_id);
  if (meta?.kind === "announce" && !payload.parentId && !canManage) {
    return NextResponse.json({ error: "Only admins and circle owners can post announcements" }, { status: 403 });
  }
  const filtered = await MessageFilter.inspect(body, meta?.circle_id ?? null);
  if (!filtered.ok) return NextResponse.json({ error: filtered.reason }, { status: 400 });
  const slow = await Slowmode.check(user.id, id, meta?.circle_id ?? null, canManage);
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
  cacheInvalidate(`chat:${id}:`);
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
