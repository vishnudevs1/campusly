import { NextResponse } from "next/server";
import { GIF_UPLOAD_MAX_BYTES, MEME_UPLOAD_MAX_BYTES } from "@/brand";
import { isUser, requireApiUser } from "@/lib/api";
import { sql } from "@/lib/db";

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const form = await request.formData();
  const file = form.get("file");
  const kind = String(form.get("kind") ?? "meme");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "File required" }, { status: 400 });
  }
  const cap = kind === "gif" ? GIF_UPLOAD_MAX_BYTES : MEME_UPLOAD_MAX_BYTES;
  if (file.size > cap) {
    return NextResponse.json({ error: `File must be under ${Math.round(cap / 1024 / 1024)} MB` }, { status: 400 });
  }
  if (!file.type.startsWith("image/")) {
    return NextResponse.json({ error: "Images only" }, { status: 400 });
  }
  const id = crypto.randomUUID();
  const bytes = Buffer.from(await file.arrayBuffer());
  await sql(
    `insert into uploads (id, owner_id, mime, file_name, bytes, size, kind)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [id, user.id, file.type, file.name, bytes, file.size, kind],
  );
  return NextResponse.json({ id, url: `/api/files/${id}` });
}
