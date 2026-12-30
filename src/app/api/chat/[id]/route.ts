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
import { getSessionUser, readSessionCookie } from "@/lib/session";
import { canViewCircle } from "@/lib/permissions";

function publishedApp() {
  return (process.env.CURSOR_APP_ID ?? "").trim() !== "";
}

type Actor = { id: string; role: string } | null;

async function denyPrivateLounge(conversationId: string, user: Actor) {
  const rows = await sqlAs<{ circle_id: string | null; visibility: string | null }>(
    user,
    `select c.circle_id, cir.visibility
     from conversations c
     left join circles cir on cir.id = c.circle_id
     where c.id = $1`,
    [conversationId],
  );
  const room = rows[0];
  if (!room?.circle_id || !room.visibility) return null;
  const member = user
    ? await sqlAs(user, "select 1 from circle_members where circle_id = $1 and user_id = $2", [room.circle_id, user.id])
    : [];
  if (!canViewCircle({ visibility: room.visibility, isMember: member.length > 0 })) {
    return NextResponse.json({ error: "Private circle" }, { status: 403 });
  }
  return null;
}

const chatLoads = globalThis as unknown as { chatLoad?: Map<string, Promise<unknown>> };

function chatInflight() {
  chatLoads.chatLoad ??= new Map();
  return chatLoads.chatLoad;
}

async function loadChat(id: string, user: Actor, cursorAt: string | null, cursorId: string, limit: number) {
  const denied = await denyPrivateLounge(id, user);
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
  }>(
    user,
    `select m.id, m.author_id, m.body, m.kind, m.media_url, m.upload_id, m.link_url, m.link_original,
            m.link_state, m.link_title, m.link_description, m.link_image, m.created_at,
            u.name as author_name, u.initials as author_initials
     from messages m join users u on u.id = m.author_id
     where m.conversation_id = $1
       and m.deleted_at is null
       and m.hidden = false
       and ($2::timestamptz is null or (m.created_at, m.id) < ($2::timestamptz, $3))
     order by m.created_at desc, m.id desc
     limit $4`,
    [id, cursorAt, cursorId, limit],
  );
  const ids = messages.map((message) => message.id);
  const reactions = ids.length
    ? await sqlAs<{ message_id: string; emoji: string; count: number; mine: boolean }>(
        user,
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
    user,
    `select u.name from typing t join users u on u.id = t.user_id
     where t.conversation_id = $1 and t.until > now() and t.user_id <> $2`,
    [id, user?.id ?? ""],
  );
  const ordered = [...messages].reverse();
  const oldest = messages[messages.length - 1];
  const body = {
    messages: ordered.map((message) => ({ ...message, reactions: reactionMap.get(message.id) ?? [] })),
    typing: typing.map((t) => t.name),
    next: messages.length === limit && oldest ? encodeCursor(cursorStamp(oldest.created_at), oldest.id) : null,
  };
  return body;
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const session = publishedApp() || readSessionCookie(request) ? await getSessionUser() : null;
  const user = session ? { id: session.id, role: session.role ?? "student" } : null;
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
  const denied = await denyPrivateLounge(id, { id: user.id, role: user.role || "student" });
  if (denied) return denied;
  if (!(await rateLimit(`msg:${user.id}`, 30, 60))) return tooMany();
  if (!(await rateLimit(`msg-ip:${clientIp(request)}`, 80, 60))) return tooMany();
  const payload = (await request.json()) as {
    body?: string;
    kind?: string;
    mediaUrl?: string;
    uploadId?: string;
  };
  const kind = payload.kind || "text";
  const body = (payload.body ?? "").trim();
  let mediaUrl = payload.mediaUrl ?? null;
  if (payload.uploadId) mediaUrl = `/api/media/${payload.uploadId}?w=960&fmt=webp`;
  if (!body && !mediaUrl) return NextResponse.json({ error: "Empty message" }, { status: 400 });
  const urls = extractUrls(body);
  const messageId = crypto.randomUUID();
  const college = collegeIdOf(user as { college_id?: string });
  const actor = { id: user.id, role: user.role || "student" };
  await sqlAs(
    actor,
    `insert into messages (
      id, conversation_id, author_id, body, kind, media_url, upload_id,
      link_url, link_original, link_state, college_id
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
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
