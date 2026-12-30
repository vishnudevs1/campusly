import { createHmac, timingSafeEqual } from "node:crypto";
import { sql, sqlAs } from "./db";
import type { CampusUser } from "./session";

export const VISIBILITIES = ["just_me", "specific", "circle", "everyone"] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export type AudienceInput = {
  visibility?: string;
  recipientIds?: string[];
  batches?: string[];
  groupIds?: string[];
};

const secret = () => process.env.UPLOAD_SIGNING_KEY || "campusly-local-upload";

export function isVisibility(value: string): value is Visibility {
  return (VISIBILITIES as readonly string[]).includes(value);
}

export function parseAudience(input: AudienceInput): {
  visibility: Visibility;
  recipientIds: string[];
  batches: string[];
  groupIds: string[];
} {
  const visibility = isVisibility(input.visibility ?? "") ? (input.visibility as Visibility) : "circle";
  return {
    visibility,
    recipientIds: [...new Set((input.recipientIds ?? []).filter(Boolean))],
    batches: [...new Set((input.batches ?? []).filter(Boolean))],
    groupIds: [...new Set((input.groupIds ?? []).filter(Boolean))],
  };
}

export function batchLabel(user: { branch?: string | null; semester?: number | null; section?: string | null }) {
  return `${user.branch || "CS"} Sem ${user.semester ?? 4} Sec ${user.section || "B"}`;
}

export async function resolveCircleId(user: CampusUser): Promise<string> {
  if (user.class_circle_id) return user.class_circle_id;
  const rows = await sql<{ circle_id: string }>(
    "select circle_id from circle_members where user_id = $1 order by circle_id asc limit 1",
    [user.id],
  );
  return rows[0]?.circle_id || "cir-cs4b";
}

export async function expandRecipients(
  ownerId: string,
  input: { recipientIds: string[]; batches: string[]; groupIds: string[] },
) {
  const ids = new Set(input.recipientIds.filter((id) => id !== ownerId));
  for (const batch of input.batches) {
    const match = batch.match(/^(.+?)\s+Sem\s+(\d+)\s+Sec\s+(.+)$/i);
    if (!match) continue;
    const rows = await sql<{ id: string }>(
      `select id from users
       where college_id = 'col-vgu' and branch = $1 and semester = $2 and section = $3 and id <> $4`,
      [match[1], Number(match[2]), match[3], ownerId],
    );
    for (const row of rows) ids.add(row.id);
  }
  for (const groupId of input.groupIds) {
    const rows = await sql<{ user_id: string }>(
      `select m.user_id from share_group_members m
       join share_groups g on g.id = m.group_id
       where g.id = $1 and g.owner_id = $2 and m.user_id <> $2`,
      [groupId, ownerId],
    );
    for (const row of rows) ids.add(row.user_id);
  }
  return [...ids];
}

export async function audienceLabel(
  visibility: Visibility,
  circleId: string | null,
  recipientIds: string[],
) {
  if (visibility === "just_me") return "Just me";
  if (visibility === "everyone") return "Everyone at VGU";
  if (visibility === "circle") {
    const circle = circleId
      ? (await sql<{ name: string }>("select name from circles where id = $1", [circleId]))[0]
      : null;
    return circle?.name ? `My circle · ${circle.name}` : "My circle";
  }
  if (recipientIds.length === 0) return "Specific people";
  const people = await sql<{ name: string }>(
    `select name from users where id = any($1::text[]) order by name`,
    [recipientIds],
  );
  return people.map((person) => person.name).join(", ");
}

export async function saveNoteAudience(
  noteId: string,
  owner: CampusUser,
  input: AudienceInput,
) {
  const parsed = parseAudience(input);
  const circleId = parsed.visibility === "circle" ? await resolveCircleId(owner) : owner.class_circle_id || null;
  const recipients =
    parsed.visibility === "specific" ? await expandRecipients(owner.id, parsed) : [];
  const label = await audienceLabel(parsed.visibility, circleId, recipients);
  await sql(
    `update notes set visibility = $2, circle_id = coalesce($3, circle_id), audience_label = $4 where id = $1 and author_id = $5`,
    [noteId, parsed.visibility, circleId, label, owner.id],
  );
  await sql("delete from note_recipients where note_id = $1", [noteId]);
  for (const userId of recipients) {
    await sql(
      `insert into note_recipients (note_id, user_id, source) values ($1, $2, 'person') on conflict do nothing`,
      [noteId, userId],
    );
    await sql(
      `insert into activity (id, user_id, kind, text, href, college_id)
       values ($1, $2, 'share', $3, $4, 'col-vgu')`,
      [crypto.randomUUID(), userId, `${owner.name} shared a note with you`, `/notes/${noteId}`],
    );
  }
  return { visibility: parsed.visibility, recipients, label };
}

export async function saveSnippetAudience(
  snippetId: string,
  owner: CampusUser,
  input: AudienceInput,
) {
  const parsed = parseAudience(input);
  const circleId = parsed.visibility === "circle" ? await resolveCircleId(owner) : owner.class_circle_id || null;
  const recipients =
    parsed.visibility === "specific" ? await expandRecipients(owner.id, parsed) : [];
  const label = await audienceLabel(parsed.visibility, circleId, recipients);
  await sql(
    `update snippets set visibility = $2, circle_id = coalesce($3, circle_id), audience_label = $4 where id = $1 and author_id = $5`,
    [snippetId, parsed.visibility, circleId, label, owner.id],
  );
  await sql("delete from snippet_recipients where snippet_id = $1", [snippetId]);
  for (const userId of recipients) {
    await sql(
      `insert into snippet_recipients (snippet_id, user_id, source) values ($1, $2, 'person') on conflict do nothing`,
      [snippetId, userId],
    );
    await sql(
      `insert into activity (id, user_id, kind, text, href, college_id)
       values ($1, $2, 'share', $3, $4, 'col-vgu')`,
      [crypto.randomUUID(), userId, `${owner.name} shared a snippet with you`, `/snippets/${snippetId}`],
    );
  }
  return { visibility: parsed.visibility, recipients, label };
}

type NoteGate = {
  id: string;
  author_id: string;
  visibility: string;
  circle_id: string | null;
  deleted_at: string | null;
  hidden: boolean;
  file_id: string | null;
  preview_id: string | null;
  audience_label: string | null;
};

export async function loadNoteGate(id: string) {
  const rows = await sqlAs<NoteGate>(
    { id: "system", role: "admin" },
    `select id, author_id, visibility, circle_id, deleted_at, hidden, file_id, preview_id, audience_label
     from notes where id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function loadSnippetGate(id: string) {
  const rows = await sqlAs<{
    id: string;
    author_id: string;
    visibility: string;
    circle_id: string | null;
    deleted_at: string | null;
    hidden: boolean;
    audience_label: string | null;
  }>(
    { id: "system", role: "admin" },
    `select id, author_id, visibility, circle_id, deleted_at, hidden, audience_label from snippets where id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

async function inCircle(userId: string | undefined, circleId: string | null) {
  if (!userId || !circleId) return false;
  const rows = await sqlAs({ id: "system", role: "admin" }, "select 1 from circle_members where circle_id = $1 and user_id = $2", [
    circleId,
    userId,
  ]);
  return rows.length > 0;
}

async function isModerator(userId: string | undefined, circleId: string | null) {
  if (!userId || !circleId) return false;
  const rows = await sqlAs(
    { id: "system", role: "admin" },
    "select 1 from circle_moderators where circle_id = $1 and user_id = $2",
    [circleId, userId],
  );
  return rows.length > 0;
}

export async function canViewNote(user: CampusUser | null, note: NoteGate) {
  if (note.deleted_at && user?.role !== "admin" && user?.id !== note.author_id) return false;
  if (note.hidden && user?.role !== "admin" && user?.id !== note.author_id) return false;
  if (user?.role === "admin" || user?.id === note.author_id) return true;
  if (await isModerator(user?.id, note.circle_id)) return true;
  if (note.visibility === "everyone") return true;
  if (note.visibility === "circle") return inCircle(user?.id, note.circle_id);
  if (note.visibility === "specific" && user) {
    const rows = await sqlAs(
      { id: "system", role: "admin" },
      "select 1 from note_recipients where note_id = $1 and user_id = $2",
      [note.id, user.id],
    );
    return rows.length > 0;
  }
  return false;
}

export async function canViewSnippet(
  user: CampusUser | null,
  snippet: { id: string; author_id: string; visibility: string; circle_id: string | null; deleted_at: string | null; hidden: boolean },
) {
  if (snippet.deleted_at && user?.role !== "admin" && user?.id !== snippet.author_id) return false;
  if (snippet.hidden && user?.role !== "admin" && user?.id !== snippet.author_id) return false;
  if (user?.role === "admin" || user?.id === snippet.author_id) return true;
  if (await isModerator(user?.id, snippet.circle_id)) return true;
  if (snippet.visibility === "everyone") return true;
  if (snippet.visibility === "circle") return inCircle(user?.id, snippet.circle_id);
  if (snippet.visibility === "specific" && user) {
    const rows = await sqlAs(
      { id: "system", role: "admin" },
      "select 1 from snippet_recipients where snippet_id = $1 and user_id = $2",
      [snippet.id, user.id],
    );
    return rows.length > 0;
  }
  return false;
}

export async function noteForUpload(uploadId: string) {
  const rows = await sqlAs<NoteGate>(
    { id: "system", role: "admin" },
    `select id, author_id, visibility, circle_id, deleted_at, hidden, file_id, preview_id, audience_label
     from notes
     where file_id = $1 or preview_id = $1 or lite_file_id = $1
     limit 1`,
    [uploadId],
  );
  return rows[0] ?? null;
}

export function signFileUrl(fileId: string, userId: string, ttlMs = 5 * 60 * 1000) {
  const exp = Date.now() + ttlMs;
  const sig = createHmac("sha256", secret()).update(`${fileId}.${exp}.${userId}`).digest("hex");
  return `/api/files/${fileId}?exp=${exp}&uid=${encodeURIComponent(userId)}&sig=${sig}`;
}

export function verifyFileSig(fileId: string, userId: string, exp: number, sig: string) {
  if (!exp || Date.now() > exp) return false;
  const expected = createHmac("sha256", secret()).update(`${fileId}.${exp}.${userId}`).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function isPublicVisibility(visibility: string | null | undefined) {
  return visibility === "everyone";
}
