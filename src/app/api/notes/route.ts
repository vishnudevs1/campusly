import { revalidatePath } from "next/cache";
import { after, NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { parseAudience, saveNoteAudience } from "@/lib/audience";
import { cacheInvalidate } from "@/lib/cache";
import { collegeIdOf } from "@/lib/college";
import { sql } from "@/lib/db";
import { drainJobs } from "@/lib/jobs";
import { buildNotePdf } from "@/lib/pdf";
import { invalidatePublicSnapshot } from "@/lib/public-snapshot";
import { storePreview } from "@/lib/preview";
import { clientIp, rateLimit, tooMany } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  if (!(await rateLimit(`note:${user.id}`, 10, 60))) return tooMany();
  if (!(await rateLimit(`note-ip:${clientIp(request)}`, 30, 60))) return tooMany();
  const form = await request.formData();
  const title = String(form.get("title") ?? "").trim();
  const body = String(form.get("body") ?? "").trim();
  const kind = String(form.get("kind") ?? "note");
  const unit = String(form.get("unit") ?? "");
  const uploadId = String(form.get("uploadId") ?? "");
  const attachedSnippetId = String(form.get("attachedSnippetId") ?? "") || null;
  const branch = String(form.get("branch") ?? user.branch ?? "CS");
  const semester = Number(String(form.get("semester") ?? user.semester ?? 4).replace(/\D/g, "")) || 4;
  const subject = String(form.get("subject") ?? unit ?? "General");
  const audience = parseAudience({
    visibility: String(form.get("visibility") ?? "circle"),
    recipientIds: String(form.get("recipientIds") ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
    batches: String(form.get("batches") ?? "")
      .split("|")
      .map((value) => value.trim())
      .filter(Boolean),
    groupIds: String(form.get("groupIds") ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
  });
  if (!title) return NextResponse.json({ error: "Title required" }, { status: 400 });
  const college = collegeIdOf(user as { college_id?: string });
  const id = `note-${crypto.randomUUID()}`;
  let fileId: string | null = uploadId || null;
  let fileName: string | null = null;
  if (fileId) {
    const owned = await sql<{ file_name: string }>(
      "select file_name from uploads where id = $1 and owner_id = $2",
      [fileId, user.id],
    );
    if (!owned[0]) return NextResponse.json({ error: "Upload missing" }, { status: 400 });
    fileName = owned[0].file_name;
  }
  if (!fileId) {
    fileId = crypto.randomUUID();
    const pdf = buildNotePdf(title, body || title);
    fileName = `${title.slice(0, 40)}.pdf`;
    await sql(
      `insert into uploads (id, owner_id, mime, file_name, bytes, size, kind, college_id, status)
       values ($1,$2,'application/pdf',$3,$4,$5,'note',$6,'ready')`,
      [fileId, user.id, fileName, pdf, pdf.length, college],
    );
  }
  const previewId = await storePreview(user.id, title, body || title, college);
  await sql(
    `insert into notes (id, author_id, title, body, kind, unit, pages, file_name, file_id, tags, college_id, attached_snippet_id, branch, semester, subject, preview_id, lite_file_id)
     values ($1, $2, $3, $4, $5, $6, 1, $7, $8, $9, $10, $11, $12, $13, $14, $15, $15)`,
    [id, user.id, title, body, kind, unit, fileName, fileId, [unit || "Notes"], college, attachedSnippetId, branch, semester, subject, previewId],
  );
  await sql(
    `insert into conversations (id, kind, item_kind, item_id, title, college_id) values ($1, 'thread', 'note', $2, $3, $4)`,
    [`thread-${id}`, id, title, college],
  );
  await saveNoteAudience(id, user, audience);
  cacheInvalidate("feed:");
  invalidatePublicSnapshot();
  revalidatePath("/notes");
  revalidatePath("/home");
  revalidatePath(`/notes/${id}`);
  after(() => drainJobs(2));
  return NextResponse.json({ id });
}
