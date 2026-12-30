import { after, NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { cacheInvalidate } from "@/lib/cache";
import { collegeIdOf } from "@/lib/college";
import { sql } from "@/lib/db";
import { drainJobs } from "@/lib/jobs";
import { checkLinksForUser } from "@/lib/link-safety";
import { clientIp, rateLimit, tooMany } from "@/lib/rate-limit";

export async function GET() {
  const rows = await sql(
    `select id, title, source, created_at from news where college_id = 'col-vgu' order by created_at desc, id desc limit 20`,
  );
  return NextResponse.json({ items: rows }, { headers: { "cache-control": "public, s-maxage=30, stale-while-revalidate=120" } });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  if (!(await rateLimit(`news:${user.id}`, 8, 60))) return tooMany();
  if (!(await rateLimit(`link:${user.id}`, 20, 60))) return tooMany();
  if (!(await rateLimit(`news-ip:${clientIp(request)}`, 20, 60))) return tooMany();
  const body = (await request.json()) as { title?: string; url?: string; summary?: string; category?: string };
  const title = (body.title ?? "").trim();
  const url = (body.url ?? "").trim();
  if (!title || !url) return NextResponse.json({ error: "Title and URL required" }, { status: 400 });
  const checks = await checkLinksForUser(user.id, new Date(user.created_at), url);
  const check = checks[0];
  if (!check || check.verdict === "blocked") {
    return NextResponse.json({ error: "Link removed: flagged as spam" }, { status: 400 });
  }
  const college = collegeIdOf(user as { college_id?: string });
  const id = `news-${crypto.randomUUID()}`;
  let source = "link";
  try {
    source = new URL(check.expandedUrl).hostname.replace(/^www\./, "");
  } catch {
    source = "link";
  }
  await sql(
    `insert into news (id, author_id, title, summary, url, source, category, college_id)
     values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [id, user.id, title, check.preview?.description || body.summary || "", check.expandedUrl, source, body.category || "Campus", college],
  );
  await sql(
    `insert into conversations (id, kind, item_kind, item_id, title, college_id) values ($1, 'thread', 'news', $2, $3, $4)`,
    [`thread-${id}`, id, title, college],
  );
  cacheInvalidate("news:");
  after(() => drainJobs(2));
  return NextResponse.json({ id, linkState: check.verdict });
}
