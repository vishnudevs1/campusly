import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { collegeIdOf } from "@/lib/college";
import { sql } from "@/lib/db";
import { invalidatePublicSnapshot } from "@/lib/public-snapshot";
import { clientIp, rateLimit, tooMany } from "@/lib/rate-limit";

const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  if (!(await rateLimit(`event-photo:${user.id}`, 10, 60))) return tooMany();
  if (!(await rateLimit(`event-photo-ip:${clientIp(request)}`, 20, 60))) return tooMany();
  const { id } = await context.params;
  const events = await sql<{ id: string; multi_day: boolean }>("select id, multi_day from events where id = $1", [id]);
  if (!events[0]) return NextResponse.json({ error: "Event missing" }, { status: 404 });
  const form = await request.formData();
  const file = form.get("photo");
  if (!(file instanceof File)) return NextResponse.json({ error: "Photo required" }, { status: 400 });
  if (!ALLOWED.has(file.type)) return NextResponse.json({ error: "Use a JPEG, PNG, or WebP photo" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "Photo must be 2 MB or smaller" }, { status: 400 });
  const bytes = Buffer.from(await file.arrayBuffer());
  const uploadId = crypto.randomUUID();
  const photoId = `pho-${crypto.randomUUID()}`;
  const college = collegeIdOf(user);
  const caption = String(form.get("caption") ?? "").trim().slice(0, 140);
  await sql(
    `insert into uploads (id, owner_id, mime, file_name, bytes, size, kind, college_id, status)
     values ($1,$2,$3,$4,$5,$6,'event-photo',$7,'ready')`,
    [uploadId, user.id, file.type, file.name || "photo", bytes, bytes.length, college],
  );
  await sql(
    `insert into event_photos (id, event_id, college_id, author_id, upload_id, caption)
     values ($1,$2,$3,$4,$5,$6)`,
    [photoId, id, college, user.id, uploadId, caption || "Festival photo"],
  );
  invalidatePublicSnapshot();
  return NextResponse.json({ id: photoId });
}
