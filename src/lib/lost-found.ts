import sharp from "sharp";
import { sql, sqlAs } from "./db";
import { LOST_CATEGORIES, shouldBlurPhoto } from "./lost-categories";

export { LOST_CATEGORIES, shouldBlurPhoto };

export async function blurPhoto(bytes: Buffer) {
  return sharp(bytes).rotate().blur(18).jpeg({ quality: 70 }).toBuffer();
}

export async function storeLostFoundPhoto(input: {
  ownerId: string;
  category: string;
  fileName: string;
  mime: string;
  bytes: Buffer;
}) {
  const originalId = crypto.randomUUID();
  await sql(
    `insert into uploads (id, owner_id, mime, file_name, bytes, size, kind)
     values ($1, $2, $3, $4, $5, $6, 'lost-found-original')`,
    [originalId, input.ownerId, input.mime, input.fileName, input.bytes, input.bytes.length],
  );
  if (!shouldBlurPhoto(input.category)) {
    return { photoId: originalId, originalId, blurred: false };
  }
  const blurred = await blurPhoto(input.bytes);
  const photoId = crypto.randomUUID();
  await sql(
    `insert into uploads (id, owner_id, mime, file_name, bytes, size, kind)
     values ($1, $2, 'image/jpeg', $3, $4, $5, 'lost-found')`,
    [photoId, input.ownerId, `blurred-${input.fileName.replace(/\.\w+$/, "")}.jpg`, blurred, blurred.length],
  );
  return { photoId, originalId, blurred: true };
}

export async function deleteOriginalPhoto(originalId: string | null) {
  if (!originalId) return;
  await sqlAs(
    { id: "system", role: "admin" },
    "update uploads set bytes = $2, size = 0, deleted_at = now() where id = $1 and kind = 'lost-found-original'",
    [originalId, Buffer.alloc(0)],
  );
}

export async function archiveExpiredLostFound(now = new Date()) {
  const cutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const rows = await sqlAs<{ id: string; photo_original_id: string | null }>(
    { id: "system", role: "admin" },
    `update lost_found_items
     set status = 'archived', archived_at = $1
     where status in ('open', 'claimed', 'returned') and created_at <= $2
     returning id, photo_original_id`,
    [now.toISOString(), cutoff],
  );
  for (const row of rows) await deleteOriginalPhoto(row.photo_original_id);
  return rows.length;
}

export async function notifyLostMatches(item: {
  id: string;
  kind: string;
  category: string;
  place: string;
  author_id: string;
}) {
  if (item.kind !== "found") return 0;
  const watchers = await sqlAs<{ user_id: string }>(
    { id: "system", role: "admin" },
    `select distinct author_id as user_id from lost_found_items
     where kind = 'lost' and status = 'open' and category = $1
       and lower(place) = lower($2) and author_id <> $3
     union
     select user_id from lost_found_alerts
     where category = $1 and lower(place) = lower($2) and user_id <> $3`,
    [item.category, item.place, item.author_id],
  );
  for (const watcher of watchers) {
    await sqlAs(
      { id: "system", role: "admin" },
      `insert into activity (id, user_id, kind, text, href, college_id)
       values ($1, $2, 'lost-found', $3, $4, 'col-vgu')`,
      [
        crypto.randomUUID(),
        watcher.user_id,
        `A found ${item.category} was posted near ${item.place}`,
        `/lost-found/${item.id}`,
      ],
    );
  }
  return watchers.length;
}

export async function openClaimDm(
  claimerId: string,
  finderId: string,
  itemLabel: string,
  description: string,
  question?: string | null,
) {
  const existing = await sql<{ id: string }>(
    `select c.id from conversations c
     join conversation_members a on a.conversation_id = c.id and a.user_id = $1
     join conversation_members b on b.conversation_id = c.id and b.user_id = $2
     where c.kind = 'dm'`,
    [claimerId, finderId],
  );
  let conversationId = existing[0]?.id;
  if (!conversationId) {
    conversationId = `dm-${crypto.randomUUID()}`;
    await sql(`insert into conversations (id, kind, title) values ($1, 'dm', $2)`, [
      conversationId,
      "Lost & Found claim",
    ]);
    await sql(`insert into conversation_members (conversation_id, user_id) values ($1, $2), ($1, $3)`, [
      conversationId,
      claimerId,
      finderId,
    ]);
  }
  const body = [
    `This is mine: ${itemLabel}.`,
    description.trim() || "I can describe it here in DM.",
    question ? `Verification question: ${question}` : "",
  ]
    .filter(Boolean)
    .join(" ");
  await sql(
    `insert into messages (id, conversation_id, author_id, body, kind, college_id)
     values ($1, $2, $3, $4, 'text', 'col-vgu')`,
    [crypto.randomUUID(), conversationId, claimerId, body],
  );
  return conversationId;
}
