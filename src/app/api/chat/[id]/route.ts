import { after } from "next/server";
import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { collegeIdOf } from "@/lib/college";
import { cursorStamp, decodeCursor, encodeCursor, pageLimit } from "@/lib/cursor";
import { sql } from "@/lib/db";
import { drainJobs, enqueue } from "@/lib/jobs";
import { extractUrls } from "@/lib/link-safety";
import { publish } from "@/lib/live";
import { clientIp, rateLimit, tooMany } from "@/lib/rate-limit";
import { getSessionUser } from "@/lib/session";
import { canViewCircle } from "@/lib/permissions";

async function denyPrivateLounge(conversationId: string, userId: string | undefined) {
  const rows = await sql<{ circle_id: string | null; visibility: string | null }>(
    `select c.circle_id, cir.visibility
     from conversations c
     left join circles cir on cir.id = c.circle_id
     where c.id = $1`,
    [conversationId],
  );
  const room = rows[0];
  if (!room?.circle_id || !room.visibility) return null;
  const member = userId
    ? await sql("select 1 from circle_members where circle_id = $1 and user_id = $2", [room.circle_id, userId])
    : [];
  if (!canViewCircle({ visibility: room.visibility, isMember: member.length > 0 })) {
    return NextResponse.json({ error: "Private circle" }, { status: 403 });
  }
  return null;
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const user = await getSessionUser();
  const denied = await denyPrivateLounge(id, user?.id);
  if (denied) return denied;
  const url = new URL(request.url);
  const limit = pageLimit(url.searchParams.get("limit"), 40, 60);
  const cursor = decodeCursor(url.searchParams.get("cursor"));
  const messages = await sql<{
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
    reactions: Array<{ emoji: string; count: number; mine?: boolean }> | null;
  }>(
    `select m.id, m.author_id, m.body, m.kind, m.media_url, m.upload_id, m.link_url, m.link_original,
            m.link_state, m.link_title, m.link_description, m.link_image, m.created_at, m.edited_at,
            u.name as author_name, u.initials as author_initials,
            coalesce((
              select json_agg(json_build_object('emoji', r.emoji, 'count', r.n, 'mine', r.mine))
              from (
                select emoji, count(*)::int as n, bool_or(user_id = $5) as mine
                from reactions where message_id = m.id group by emoji
              ) r
            ), '[]'::json) as reactions
     from messages m join users u on u.id = m.author_id
     where m.conversation_id = $1
       and m.deleted_at is null
       and m.hidden = false
       and ($2::timestamptz is null or (m.created_at, m.id) < ($2::timestamptz, $3))
     order by m.created_at desc, m.id desc
     limit $4`,
    [id, cursor?.at ?? null, cursor?.id ?? "", limit, user?.id ?? ""],
  );
  const typing = await sql<{ name: string }>(
    `select u.name from typing t join users u on u.id = t.user_id
     where t.conversation_id = $1 and t.until > now() and t.user_id <> $2`,
    [id, user?.id ?? ""],
  );
  const ordered = [...messages].reverse();
  const oldest = messages[messages.length - 1];
  return NextResponse.json({
    messages: ordered.map((message) => ({ ...message, reactions: message.reactions ?? [] })),
    typing: typing.map((t) => t.name),
    next: messages.length === limit && oldest ? encodeCursor(cursorStamp(oldest.created_at), oldest.id) : null,
  });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const { id } = await context.params;
  const denied = await denyPrivateLounge(id, user.id);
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
  await sql(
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
  await sql(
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
