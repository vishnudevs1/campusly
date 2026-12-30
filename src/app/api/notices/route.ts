import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { sqlAs } from "@/lib/db";
import { noticeBotEnabled, noticeEmailIngestEnabled } from "@/lib/flags";
import { canReviewNotices, createNoticeDraft, noticeBadge } from "@/lib/notices";
import { ocrBytes } from "@/lib/notice-extract";

export async function GET(request: Request) {
  if (!noticeBotEnabled()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const url = new URL(request.url);
  const queue = url.searchParams.get("queue") === "1";
  if (queue && !(await canReviewNotices(user))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const rows = await sqlAs<{
    id: string;
    title: string;
    summary: string;
    status: string;
    origin: string;
    category: string;
    deadline: string | null;
    group_key: string | null;
    calendar_label: string | null;
    important: boolean;
    date_start: string | null;
    date_end: string | null;
    approx_label: string | null;
    low_confidence: string[];
    author_role: string | null;
  }>(
    { id: user.id, role: user.role || "student" },
    queue
      ? `select n.*, u.role as author_role from notices n left join users u on u.id = n.author_id
         where n.status = 'draft' order by n.group_key nulls last, n.important desc, n.date_start nulls last, n.created_at desc`
      : `select n.*, u.role as author_role from notices n left join users u on u.id = n.author_id
         where n.status = 'published' order by n.created_at desc limit 40`,
  );
  return NextResponse.json({
    items: rows.map((row) => ({ ...row, badge: noticeBadge(row.origin, row.author_role) })),
    emailIngest: noticeEmailIngestEnabled(),
  });
}

export async function POST(request: Request) {
  if (!noticeBotEnabled()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const contentType = request.headers.get("content-type") || "";
  let text = "";
  let sourceUrl = "";
  let fileId: string | null = null;
  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    text = String(form.get("text") || "");
    sourceUrl = String(form.get("url") || "");
    const file = form.get("file");
    if (file instanceof File) {
      const bytes = Buffer.from(await file.arrayBuffer());
      fileId = crypto.randomUUID();
      await sqlAs(
        { id: "system", role: "admin" },
        `insert into uploads (id, owner_id, mime, file_name, bytes, size, kind)
         values ($1,$2,$3,$4,$5,$6,'notice')`,
        [fileId, user.id, file.type || "application/octet-stream", file.name, bytes, bytes.length],
      );
      text = `${text}\n${await ocrBytes(bytes, file.type || "image/jpeg")}`.trim();
    }
  } else {
    const body = (await request.json()) as { text?: string; url?: string };
    text = (body.text ?? "").trim();
    sourceUrl = (body.url ?? "").trim();
  }
  if (!text && !sourceUrl) return NextResponse.json({ error: "Paste a notice, link, or photo" }, { status: 400 });
  const draft = await createNoticeDraft({
    author: user,
    origin: user.role === "faculty" || user.role === "admin" ? "faculty" : "student",
    sourceUrl,
    fileId,
    text: text || sourceUrl,
  });
  return NextResponse.json(draft);
}
