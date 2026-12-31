import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { cacheGet, cacheInvalidate, cacheSet, PUBLIC_CACHE } from "@/lib/cache";
import { collegeIdOf } from "@/lib/college";
import { canApproveContent } from "@/lib/content-approval";
import { sql, sqlAs } from "@/lib/db";
import { clientIp, rateLimit, tooMany } from "@/lib/rate-limit";

const inflight = globalThis as unknown as { eventsListLoad?: Map<string, Promise<unknown>> };

function loads() {
  inflight.eventsListLoad ??= new Map();
  return inflight.eventsListLoad;
}

async function loadEvents(college: string) {
  const rows = await sqlAs(
    null,
    `select id, title, starts_at, place, going, official from events
     where college_id = $1 and approval_status = 'approved' and deleted_at is null and hidden = false
     order by starts_at asc, id asc limit 20`,
    [college],
  );
  return { items: rows };
}

export async function GET(request: Request) {
  const college = new URL(request.url).searchParams.get("college") || "col-vgu";
  const key = `events:list:${college}`;
  const cached = cacheGet<unknown>(key);
  if (cached) return NextResponse.json(cached, { headers: { "cache-control": PUBLIC_CACHE } });
  const pending = loads().get(key) ?? loadEvents(college);
  loads().set(key, pending);
  try {
    const body = await pending;
    cacheSet(key, body, 120_000);
    return NextResponse.json(body, { headers: { "cache-control": PUBLIC_CACHE } });
  } finally {
    loads().delete(key);
  }
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  if (!(await rateLimit(`event:${user.id}`, 10, 60))) return tooMany();
  if (!(await rateLimit(`event-ip:${clientIp(request)}`, 30, 60))) return tooMany();
  const body = (await request.json()) as {
    title?: string;
    description?: string;
    startsAt?: string;
    place?: string;
    campus?: string;
    category?: string;
    attachedSnippetId?: string;
    action?: string;
    eventId?: string;
    id?: string;
    status?: string;
  };
  const college = collegeIdOf(user as { college_id?: string });
  if ((body.action === "approve" || body.action === "reject") && body.id) {
    if (!(await canApproveContent(user))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const approvalStatus = body.action === "approve" ? "approved" : "rejected";
    const updated = await sqlAs<{ id: string }>(
      { id: user.id, role: "admin" },
      "update events set approval_status = $2 where id = $1 and deleted_at is null returning id",
      [body.id, approvalStatus],
    );
    if (!updated.length) return NextResponse.json({ error: "Event not found" }, { status: 404 });
    cacheInvalidate("events:");
    revalidatePath("/events");
    return NextResponse.json({ ok: true, approvalStatus });
  }
  if (body.action === "rsvp" && body.eventId) {
    const status = body.status || "going";
    const inserted = await sql<{ event_id: string }>(
      `insert into rsvps (event_id, user_id, status, college_id) values ($1, $2, $3, $4)
       on conflict (event_id, user_id) do update set status = excluded.status
       returning event_id`,
      [body.eventId, user.id, status, college],
    );
    await sql(
      `update events set going = (select count(*) from rsvps where event_id = $1 and status = 'going') where id = $1`,
      [body.eventId],
    );
    cacheInvalidate("events:");
    const { enqueueCalendarSync } = await import("@/lib/google-calendar");
    await enqueueCalendarSync(user.id, "event", body.eventId, status === "going" ? "upsert" : "delete");
    return NextResponse.json({ ok: true, first: inserted.length > 0 });
  }
  const title = (body.title ?? "").trim();
  if (!title || !body.startsAt) {
    return NextResponse.json({ error: "Title and time required" }, { status: 400 });
  }
  const id = `evt-${crypto.randomUUID()}`;
  const approvalStatus = (await canApproveContent(user)) ? "approved" : "pending";
  await sql(
    `insert into events (id, author_id, title, description, starts_at, place, campus, category, college_id, attached_snippet_id, official, approval_status)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, false, $11)`,
    [id, user.id, title, body.description ?? "", body.startsAt, body.place || "Campus", body.campus || user.college || "VGU Jaipur", body.category || "Tech", college, body.attachedSnippetId || null, approvalStatus],
  );
  await sql(
    `insert into conversations (id, kind, item_kind, item_id, title, college_id) values ($1, 'thread', 'event', $2, $3, $4)`,
    [`thread-${id}`, id, title, college],
  );
  cacheInvalidate("events:");
  revalidatePath("/events");
  return NextResponse.json({ id, approvalStatus });
}
