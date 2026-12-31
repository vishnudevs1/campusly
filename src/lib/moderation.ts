import { NextResponse } from "next/server";
import { setActor } from "./actor";
import { sql } from "./db";
import type { CampusUser } from "./session";

export const CONTENT_KINDS = ["note", "snippet", "event", "news", "message", "comment", "meme", "upload"] as const;
export type ContentKind = (typeof CONTENT_KINDS)[number];

const TABLE: Record<string, string> = {
  note: "notes",
  snippet: "snippets",
  event: "events",
  news: "news",
  message: "messages",
  comment: "messages",
  meme: "messages",
};

export function isBanned(user: {
  banned_permanent?: boolean | null;
  banned_until?: string | null;
}): boolean {
  if (user.banned_permanent) return true;
  if (user.banned_until && new Date(user.banned_until).getTime() > Date.now()) return true;
  return false;
}

export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

export async function applyAdminEmail(user: CampusUser): Promise<CampusUser> {
  if (adminEmails().includes(user.email.toLowerCase()) && user.role !== "admin") {
    await sql("update users set role = 'admin' where id = $1", [user.id]);
    user.role = "admin";
  }
  setActor({ id: user.id, role: user.role || "student" });
  return user;
}

export async function writeAudit(input: {
  actorId: string;
  action: string;
  targetKind?: string;
  targetId?: string;
  reason: string;
  meta?: unknown;
}) {
  await sql(
    `insert into audit_log (id, actor_id, action, target_kind, target_id, reason, meta)
     values ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
    [
      crypto.randomUUID(),
      input.actorId,
      input.action,
      input.targetKind ?? null,
      input.targetId ?? null,
      input.reason,
      JSON.stringify(input.meta ?? {}),
    ],
  );
}

export async function isCircleModerator(userId: string, circleId: string | null | undefined) {
  if (!circleId) return false;
  const rows = await sql("select 1 from circle_moderators where circle_id = $1 and user_id = $2", [
    circleId,
    userId,
  ]);
  return rows.length > 0;
}

export async function circleIdForContent(kind: string, id: string): Promise<string | null> {
  if (kind === "message" || kind === "comment" || kind === "meme") {
    const rows = await sql<{ circle_id: string | null }>(
      `select c.circle_id from messages m join conversations c on c.id = m.conversation_id where m.id = $1`,
      [id],
    );
    return rows[0]?.circle_id ?? null;
  }
  const table = TABLE[kind];
  if (!table) return null;
  const rows = await sql<{ circle_id: string | null }>(`select circle_id from ${table} where id = $1`, [id]);
  return rows[0]?.circle_id ?? null;
}

export async function loadOwned(kind: string, id: string) {
  if (kind === "upload") {
    const rows = await sql<{ id: string; owner_id: string; deleted_at: string | null }>(
      "select id, owner_id, deleted_at from uploads where id = $1",
      [id],
    );
    return rows[0] ? { id: rows[0].id, author_id: rows[0].owner_id, deleted_at: rows[0].deleted_at, circle_id: null } : null;
  }
  const table = TABLE[kind];
  if (!table) return null;
  const rows = await sql<{ id: string; author_id: string; deleted_at: string | null; circle_id?: string | null }>(
    kind === "message" || kind === "comment" || kind === "meme"
      ? `select m.id, m.author_id, m.deleted_at, c.circle_id
         from messages m join conversations c on c.id = m.conversation_id
         where m.id = $1`
      : `select id, author_id, deleted_at, circle_id from ${table} where id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function canMutateContent(user: CampusUser, kind: string, id: string) {
  const row = await loadOwned(kind, id);
  if (!row) return { ok: false as const, status: 404, row: null };
  if (row.author_id === user.id || user.role === "admin") return { ok: true as const, row, admin: user.role === "admin" };
  if (await isCircleModerator(user.id, row.circle_id ?? null)) {
    return { ok: true as const, row, admin: false };
  }
  if (user.role === "class_rep" || user.role === "faculty" || user.role === "moderator") {
    return { ok: true as const, row, admin: false };
  }
  return { ok: false as const, status: 403, row };
}

export function forbid() {
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

export async function softDeleteContent(user: CampusUser, kind: string, id: string, reason: string) {
  const allowed = await canMutateContent(user, kind, id);
  if (!allowed.ok) return allowed;
  const purge = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  if (kind === "upload") {
    await sql("update uploads set deleted_at = now(), deleted_by = $2, purge_after = $3 where id = $1", [
      id,
      user.id,
      purge,
    ]);
  } else {
    const table = TABLE[kind];
    await sql(
      `update ${table} set deleted_at = now(), deleted_by = $2, purge_after = $3 where id = $1`,
      [id, user.id, purge],
    );
    if (kind === "note") {
      await sql(
        `update uploads set deleted_at = now(), deleted_by = $2, purge_after = $3
         where id in (select file_id from notes where id = $1 and file_id is not null)`,
        [id, user.id, purge],
      );
    }
  }
  if (user.role === "admin" || (allowed.row && allowed.row.author_id !== user.id)) {
    await writeAudit({
      actorId: user.id,
      action: "delete",
      targetKind: kind,
      targetId: id,
      reason,
    });
  }
  return { ok: true as const, undoMs: 10_000 };
}

export async function restoreContent(user: CampusUser, kind: string, id: string) {
  const row = await loadOwned(kind, id);
  if (!row) return { ok: false as const, status: 404 };
  if (row.author_id !== user.id && user.role !== "admin") return { ok: false as const, status: 403 };
  if (kind === "upload") {
    await sql("update uploads set deleted_at = null, deleted_by = null, purge_after = null where id = $1", [id]);
  } else {
    const table = TABLE[kind];
    await sql(`update ${table} set deleted_at = null, deleted_by = null, purge_after = null where id = $1`, [id]);
    if (kind === "note") {
      await sql(
        `update uploads set deleted_at = null, deleted_by = null, purge_after = null
         where id in (select file_id from notes where id = $1 and file_id is not null)`,
        [id],
      );
    }
  }
  return { ok: true as const };
}

export async function editContent(
  user: CampusUser,
  kind: string,
  id: string,
  patch: { title?: string; body?: string; code?: string; description?: string },
) {
  const allowed = await canMutateContent(user, kind, id);
  if (!allowed.ok) return allowed;
  if (kind === "note") {
    await sql(
      `update notes set title = coalesce($2, title), body = coalesce($3, body), edited_at = now() where id = $1`,
      [id, patch.title ?? null, patch.body ?? null],
    );
  } else if (kind === "snippet") {
    await sql(
      `update snippets set title = coalesce($2, title), code = coalesce($3, code), description = coalesce($4, description), edited_at = now() where id = $1`,
      [id, patch.title ?? null, patch.code ?? null, patch.description ?? null],
    );
  } else if (kind === "event") {
    await sql(
      `update events set title = coalesce($2, title), description = coalesce($3, description), edited_at = now() where id = $1`,
      [id, patch.title ?? null, patch.body ?? patch.description ?? null],
    );
  } else if (kind === "news") {
    await sql(
      `update news set title = coalesce($2, title), summary = coalesce($3, summary), edited_at = now() where id = $1`,
      [id, patch.title ?? null, patch.body ?? null],
    );
  } else if (kind === "message" || kind === "comment" || kind === "meme") {
    await sql(`update messages set body = coalesce($2, body), edited_at = now() where id = $1`, [
      id,
      patch.body ?? null,
    ]);
  } else {
    return { ok: false as const, status: 400, row: null };
  }
  if (user.role === "admin" && allowed.row && allowed.row.author_id !== user.id) {
    await writeAudit({
      actorId: user.id,
      action: "edit",
      targetKind: kind,
      targetId: id,
      reason: "admin edit",
    });
  }
  return { ok: true as const };
}

export async function hideContent(user: CampusUser, kind: string, id: string, reason: string) {
  const allowed = await canMutateContent(user, kind, id);
  if (!allowed.ok) return allowed;
  if (user.role !== "admin" && allowed.row?.author_id === user.id) {
    /* owners delete rather than hide */
  }
  if (user.role !== "admin" && !(await isCircleModerator(user.id, allowed.row?.circle_id ?? null)) && user.role !== "admin") {
    if (allowed.row?.author_id !== user.id) return { ok: false as const, status: 403, row: allowed.row };
  }
  const table = TABLE[kind];
  if (!table) return { ok: false as const, status: 400, row: null };
  await sql(`update ${table} set hidden = true where id = $1`, [id]);
  await writeAudit({ actorId: user.id, action: "hide", targetKind: kind, targetId: id, reason });
  return { ok: true as const };
}

export async function revokeSessions(userId: string) {
  await sql("delete from sessions where user_id = $1", [userId]);
}

export async function purgeExpiredUploads() {
  const rows = await sql<{ id: string }>(
    `select id from uploads where deleted_at is not null and purge_after is not null and purge_after <= now()`,
  );
  for (const row of rows) {
    await sql("update uploads set bytes = ''::bytea, size = 0 where id = $1", [row.id]);
  }
  return rows.length;
}
