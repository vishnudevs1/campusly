import { NextResponse } from "next/server";
import { GIF_UPLOAD_MAX_BYTES, MEME_UPLOAD_MAX_BYTES, NOTE_UPLOAD_MAX_BYTES } from "@/brand";
import { isUser, requireApiUser } from "@/lib/api";
import { collegeIdOf } from "@/lib/college";
import { sql } from "@/lib/db";
import { clientIp, rateLimit, tooMany } from "@/lib/rate-limit";
import { objectStoreConfigured, signUpload } from "@/lib/storage";

const CAP: Record<string, number> = {
  gif: GIF_UPLOAD_MAX_BYTES,
  meme: MEME_UPLOAD_MAX_BYTES,
  note: NOTE_UPLOAD_MAX_BYTES,
};

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  if (!(await rateLimit(`upload:${user.id}`, 20, 60))) return tooMany();
  if (!(await rateLimit(`upload-ip:${clientIp(request)}`, 40, 60))) return tooMany();
  const body = (await request.json()) as { kind?: string; mime?: string; name?: string; size?: number };
  const kind = body.kind || "meme";
  const size = Number(body.size ?? 0);
  const cap = CAP[kind] ?? MEME_UPLOAD_MAX_BYTES;
  const mime = body.mime ?? "";
  const image = mime === "image/gif" || mime === "image/png" || mime === "image/jpeg" || mime === "image/webp";
  const noteOk = image || mime === "application/pdf" || mime === "text/markdown" || mime === "text/plain";
  if (kind === "gif" && mime !== "image/gif") {
    return NextResponse.json({ error: "GIF uploads must be image/gif" }, { status: 400 });
  }
  if (kind === "note" ? !noteOk : !image) {
    return NextResponse.json({ error: "Unsupported file type" }, { status: 400 });
  }
  if (!mime || size <= 0 || size > cap) {
    return NextResponse.json({ error: `File must be under ${Math.round(cap / 1024 / 1024)} MB` }, { status: 400 });
  }
  const id = crypto.randomUUID();
  const expires = Date.now() + 5 * 60 * 1000;
  const token = await signUpload(id, expires);
  await sql(
    `insert into upload_tickets (id, college_id, owner_id, kind, mime, file_name, size, token_hash, expires_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,to_timestamp($9 / 1000.0))`,
    [id, collegeIdOf(user as { college_id?: string }), user.id, kind, body.mime, body.name || "upload", size, token, expires],
  );
  const uploadUrl = objectStoreConfigured()
    ? `/api/uploads/direct/${id}?expires=${expires}&token=${token}`
    : `/api/uploads/direct/${id}?expires=${expires}&token=${token}`;
  return NextResponse.json({
    id,
    uploadUrl,
    method: "PUT",
    direct: objectStoreConfigured(),
    publicUrl: `/api/media/${id}?w=960&fmt=webp`,
  });
}
