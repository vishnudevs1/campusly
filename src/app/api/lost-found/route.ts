import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { sql, sqlAs } from "@/lib/db";
import { lostFoundEnabled } from "@/lib/flags";
import { LOST_CATEGORIES, notifyLostMatches, storeLostFoundPhoto } from "@/lib/lost-found";
import { clientIp, rateLimit, tooMany } from "@/lib/rate-limit";

export async function GET(request: Request) {
  if (!lostFoundEnabled()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const url = new URL(request.url);
  const category = url.searchParams.get("category") || "";
  const kind = url.searchParams.get("kind") || "";
  const rows = await sql(
    `select i.*, u.name as author, u.role as author_role
     from lost_found_items i join users u on u.id = i.author_id
     where i.deleted_at is null and i.hidden = false and i.status <> 'archived'
       and ($1 = '' or i.category = $1)
       and ($2 = '' or i.kind = $2)
     order by i.created_at desc
     limit 40`,
    [category, kind],
  );
  return NextResponse.json({ items: rows });
}

export async function POST(request: Request) {
  if (!lostFoundEnabled()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  if (!(await rateLimit(`lost:${user.id}`, 12, 60))) return tooMany();
  if (!(await rateLimit(`lost-ip:${clientIp(request)}`, 24, 60))) return tooMany();
  const form = await request.formData();
  const kind = String(form.get("kind") || "");
  const item = String(form.get("item") || "").trim();
  const category = String(form.get("category") || "");
  const place = String(form.get("place") || "").trim();
  const collectAt = String(form.get("collectAt") || "").trim();
  const happenedAt = String(form.get("happenedAt") || new Date().toISOString());
  const photoSafe = String(form.get("photoSafe") || "") === "on" || String(form.get("photoSafe") || "") === "true";
  const question = String(form.get("question") || "").trim();
  const alertMatches = String(form.get("alertMatches") || "") === "on" || String(form.get("alertMatches") || "") === "true";
  if (kind !== "lost" && kind !== "found") return NextResponse.json({ error: "Choose Lost or Found" }, { status: 400 });
  if (!item || !place || !collectAt) {
    return NextResponse.json({ error: "Item, place, and where to collect are required" }, { status: 400 });
  }
  if (!(LOST_CATEGORIES as readonly string[]).includes(category)) {
    return NextResponse.json({ error: "Unknown category" }, { status: 400 });
  }
  const file = form.get("photo");
  if (file instanceof File && file.size > 0 && !photoSafe) {
    return NextResponse.json({ error: "Confirm the photo doesn't show the contents or ID details" }, { status: 400 });
  }
  let photoId: string | null = null;
  let originalId: string | null = null;
  let blurred = false;
  if (file instanceof File && file.size > 0) {
    if (file.size > 8 * 1024 * 1024) return NextResponse.json({ error: "Photo must be under 8 MB" }, { status: 400 });
    if (!file.type.startsWith("image/")) return NextResponse.json({ error: "Images only" }, { status: 400 });
    const stored = await storeLostFoundPhoto({
      ownerId: user.id,
      category,
      fileName: file.name,
      mime: file.type,
      bytes: Buffer.from(await file.arrayBuffer()),
    });
    photoId = stored.photoId;
    originalId = stored.originalId;
    blurred = stored.blurred;
  }
  const id = `lf-${crypto.randomUUID()}`;
  await sql(
    `insert into lost_found_items
      (id, author_id, kind, item, category, place, happened_at, collect_at, photo_id, photo_original_id, photo_blurred, photo_safe, verification_question, alert_matches)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
    [
      id,
      user.id,
      kind,
      item,
      category,
      place,
      happenedAt,
      collectAt,
      photoId,
      originalId,
      blurred,
      photoSafe,
      question || null,
      alertMatches,
    ],
  );
  if (kind === "lost" && alertMatches) {
    await sqlAs(
      { id: "system", role: "admin" },
      `insert into lost_found_alerts (user_id, category, place) values ($1, $2, $3) on conflict do nothing`,
      [user.id, category, place],
    );
  }
  await notifyLostMatches({ id, kind, category, place, author_id: user.id });
  return NextResponse.json({ id, photoBlurred: blurred });
}
