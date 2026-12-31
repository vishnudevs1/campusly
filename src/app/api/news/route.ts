import { revalidatePath } from "next/cache";
import { after, NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { cacheInvalidate } from "@/lib/cache";
import { collegeIdOf } from "@/lib/college";
import { canApproveContent } from "@/lib/content-approval";
import { sql, sqlAs } from "@/lib/db";
import { drainJobs } from "@/lib/jobs";
import { checkLinksForUser } from "@/lib/link-safety";
import { clientIp, rateLimit, tooMany } from "@/lib/rate-limit";

export async function GET() {
  const rows = await sql(
    `select id, title, source, created_at from news
     where college_id = 'col-vgu' and approval_status = 'approved' and deleted_at is null and hidden = false
     order by created_at desc, id desc limit 20`,
  );
  return NextResponse.json({ items: rows }, { headers: { "cache-control": "public, s-maxage=30, stale-while-revalidate=120" } });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  if (!(await rateLimit(`news:${user.id}`, 8, 60))) return tooMany();
  if (!(await rateLimit(`link:${user.id}`, 20, 60))) return tooMany();
  if (!(await rateLimit(`news-ip:${clientIp(request)}`, 20, 60))) return tooMany();
  const body = (await request.json()) as {
    action?: string;
    id?: string;
    title?: string;
    url?: string;
    summary?: string;
    category?: string;
  };
  if ((body.action === "approve" || body.action === "reject") && body.id) {
    if (!(await canApproveContent(user))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const approvalStatus = body.action === "approve" ? "approved" : "rejected";
    const updated = await sqlAs<{ id: string }>(
      { id: user.id, role: "admin" },
      "update news set approval_status = $2 where id = $1 and deleted_at is null returning id",
      [body.id, approvalStatus],
    );
    if (!updated.length) return NextResponse.json({ error: "News item not found" }, { status: 404 });
    cacheInvalidate("news:");
    revalidatePath("/news");
    return NextResponse.json({ ok: true, approvalStatus });
  }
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
  const approvalStatus = (await canApproveContent(user)) ? "approved" : "pending";
  await sql(
    `insert into news (id, author_id, title, summary, url, source, category, college_id, approval_status)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [id, user.id, title, check.preview?.description || body.summary || "", check.expandedUrl, source, body.category || "Campus", college, approvalStatus],
  );
  await sql(
    `insert into conversations (id, kind, item_kind, item_id, title, college_id) values ($1, 'thread', 'news', $2, $3, $4)`,
    [`thread-${id}`, id, title, college],
  );
  cacheInvalidate("news:");
  revalidatePath("/news");
  after(() => drainJobs(2));
  return NextResponse.json({ id, linkState: check.verdict, approvalStatus });
}
