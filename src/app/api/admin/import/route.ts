import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { canBulkImport } from "@/lib/admin";
import { collegeIdOf } from "@/lib/college";
import { sql } from "@/lib/db";
import { buildNotePdf } from "@/lib/pdf";
import { storePreview } from "@/lib/preview";
import { clientIp, rateLimit, tooMany } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  if (!canBulkImport(user)) return NextResponse.json({ error: "Class rep or admin only" }, { status: 403 });
  if (!(await rateLimit(`admin:${user.id}`, 10, 60))) return tooMany();
  if (!(await rateLimit(`admin-ip:${clientIp(request)}`, 20, 60))) return tooMany();
  const college = collegeIdOf(user);
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const body = (await request.json()) as {
      events?: Array<{ title: string; startsAt: string; place?: string; category?: string; official?: boolean }>;
    };
    const created: string[] = [];
    for (const event of body.events ?? []) {
      if (!event.title || !event.startsAt) continue;
      const id = `evt-${crypto.randomUUID()}`;
      await sql(
        `insert into events (id, author_id, title, description, starts_at, place, campus, category, official, college_id)
         values ($1,$2,$3,'Imported for launch',$4,$5,$6,$7,$8,$9)`,
        [id, user.id, event.title, event.startsAt, event.place || "VGU Jaipur", user.college || "VGU Jaipur", event.category || "Meetup", event.official === true, college],
      );
      created.push(id);
    }
    return NextResponse.json({ created });
  }
  const form = await request.formData();
  const branch = String(form.get("branch") || "CS");
  const semester = Number(form.get("semester") || 4);
  const subject = String(form.get("subject") || "General");
  const kind = String(form.get("kind") || "note");
  const files = form.getAll("files").filter((item): item is File => item instanceof File);
  const created: string[] = [];
  for (const file of files.slice(0, 20)) {
    if (file.size > 8 * 1024 * 1024) continue;
    const bytes = Buffer.from(await file.arrayBuffer());
    const uploadId = crypto.randomUUID();
    await sql(
      `insert into uploads (id, owner_id, mime, file_name, bytes, size, kind, college_id, status)
       values ($1,$2,$3,$4,$5,$6,'note',$7,'ready')`,
      [uploadId, user.id, file.type || "application/pdf", file.name, bytes, bytes.length, college],
    );
    const title = file.name.replace(/\.[^.]+$/, "");
    const previewId = await storePreview(user.id, title, `${subject} ${kind}`, college);
    const id = `note-${crypto.randomUUID()}`;
    await sql(
      `insert into notes (id, author_id, title, body, kind, unit, pages, file_name, file_id, tags, college_id, branch, semester, subject, preview_id, lite_file_id)
       values ($1,$2,$3,$4,$5,$6,1,$7,$8,$9,$10,$11,$12,$13,$14,$14)`,
      [id, user.id, title, `${subject} import`, kind, subject, file.name, uploadId, [subject], college, branch, semester, subject, previewId],
    );
    created.push(id);
  }
  if (created.length === 0 && files.length === 0) {
    const pdf = buildNotePdf("Launch placeholder", "No files");
    void pdf;
  }
  return NextResponse.json({ created });
}
