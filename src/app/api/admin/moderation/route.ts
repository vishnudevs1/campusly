import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { sql, sqlAs } from "@/lib/db";
import { slaState } from "@/lib/grievance";
import { hideContent, revokeSessions, softDeleteContent, writeAudit } from "@/lib/moderation";
import { isMainAdmin, listModeratorWhitelist, removeModeratorFromWhitelist, whitelistModerator } from "@/lib/moderators";

async function requireAdmin() {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  if (user.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return user;
}

export async function GET(request: Request) {
  const user = await requireAdmin();
  if (!isUser(user)) return user;
  const tab = new URL(request.url).searchParams.get("tab") || "reports";
  if (tab === "reports") {
    const rows = await sqlAs<{
      id: string;
      ticket_id: string | null;
      category: string | null;
      target_kind: string;
      target_id: string;
      reason: string;
      created_at: string;
      acknowledged_at: string | null;
      resolved_at: string | null;
      priority: boolean;
      status: string;
    }>(
      { id: user.id, role: "admin" },
      `select id, ticket_id, category, target_kind, target_id, reason, created_at, acknowledged_at, resolved_at, priority, status
       from reports
       order by priority desc, created_at asc`,
    );
    return NextResponse.json({
      items: rows.map((row) => ({ ...row, sla: slaState(row) })),
    });
  }
  if (tab === "users") {
    const q = new URL(request.url).searchParams.get("q") || "";
    const rows = await sqlAs(
      { id: user.id, role: "admin" },
      `select u.id, u.name, u.email, u.role, u.banned_permanent, u.banned_until, u.class_circle_id,
              f.status as faculty_status, f.department, f.designation
       from users u
       left join faculty_requests f on f.user_id = u.id
       where ($1 = '' or u.name ilike $2 or u.email ilike $2)
       order by case when f.status = 'pending' then 0 else 1 end, u.name
       limit 40`,
      [q, `%${q}%`],
    );
    return NextResponse.json({ items: rows });
  }
  if (tab === "moderators") {
    if (!isMainAdmin(user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ items: await listModeratorWhitelist() });
  }
  if (tab === "content") {
    const kind = new URL(request.url).searchParams.get("kind") || "note";
    const q = new URL(request.url).searchParams.get("q") || "";
    const table = kind === "snippet" ? "snippets" : kind === "event" ? "events" : kind === "news" ? "news" : "notes";
    const rows = await sqlAs(
      { id: user.id, role: "admin" },
      `select id, title, author_id, deleted_at, hidden from ${table}
       where ($1 = '' or title ilike $2) order by created_at desc limit 40`,
      [q, `%${q}%`],
    );
    return NextResponse.json({ items: rows });
  }
  const rows = await sqlAs(
    { id: user.id, role: "admin" },
    "select id, actor_id, action, target_kind, target_id, reason, created_at from audit_log order by created_at desc limit 50",
  );
  return NextResponse.json({ items: rows });
}

export async function POST(request: Request) {
  const user = await requireAdmin();
  if (!isUser(user)) return user;
  const body = (await request.json()) as {
    action?: string;
    reason?: string;
    email?: string;
    csv?: string;
    userId?: string;
    circleId?: string;
    kind?: string;
    ids?: string[];
    reportId?: string;
    until?: string;
    permanent?: boolean;
  };
  const reason = (body.reason ?? "").trim();
  if (!reason) return NextResponse.json({ error: "Reason required" }, { status: 400 });

  if (body.action === "whitelist_moderator" && typeof body.email === "string") {
    if (!isMainAdmin(user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const email = body.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
    }
    await whitelistModerator(email, user.id);
    await writeAudit({ actorId: user.id, action: "whitelist_moderator", targetKind: "user", reason, meta: { email } });
    return NextResponse.json({ ok: true, email });
  }
  if (body.action === "remove_moderator" && typeof body.email === "string") {
    if (!isMainAdmin(user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const email = await removeModeratorFromWhitelist(body.email);
    await writeAudit({ actorId: user.id, action: "remove_moderator", targetKind: "user", reason, meta: { email } });
    return NextResponse.json({ ok: true, email });
  }
  if (body.action === "ban" && body.userId) {
    if (body.permanent) {
      await sql("update users set banned_permanent = true, ban_reason = $2 where id = $1", [body.userId, reason]);
    } else {
      await sql("update users set banned_until = $2, ban_reason = $3, banned_permanent = false where id = $1", [
        body.userId,
        body.until || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        reason,
      ]);
    }
    await revokeSessions(body.userId);
    await writeAudit({ actorId: user.id, action: "ban", targetKind: "user", targetId: body.userId, reason });
    return NextResponse.json({ ok: true });
  }
  if (body.action === "mark_faculty" && body.userId) {
    const { approveFaculty } = await import("@/lib/faculty");
    await approveFaculty(body.userId, user.id);
    await writeAudit({ actorId: user.id, action: "mark_faculty", targetKind: "user", targetId: body.userId, reason });
    return NextResponse.json({ ok: true });
  }
  if (body.action === "approve_faculty" && body.userId) {
    const { approveFaculty } = await import("@/lib/faculty");
    await approveFaculty(body.userId, user.id);
    await writeAudit({ actorId: user.id, action: "approve_faculty", targetKind: "user", targetId: body.userId, reason });
    return NextResponse.json({ ok: true });
  }
  if (body.action === "revoke_faculty" && body.userId) {
    const { revokeFaculty } = await import("@/lib/faculty");
    await revokeFaculty(body.userId, user.id);
    await writeAudit({ actorId: user.id, action: "revoke_faculty", targetKind: "user", targetId: body.userId, reason });
    return NextResponse.json({ ok: true });
  }
  if (body.action === "import_faculty" && typeof (body as { csv?: string }).csv === "string") {
    const { importFacultyAllowlist } = await import("@/lib/faculty");
    const count = await importFacultyAllowlist((body as { csv?: string }).csv || "");
    await writeAudit({ actorId: user.id, action: "import_faculty", targetKind: "faculty", reason, meta: { count } });
    return NextResponse.json({ ok: true, count });
  }
  if (body.action === "unban" && body.userId) {
    await sql("update users set banned_permanent = false, banned_until = null, ban_reason = null where id = $1", [
      body.userId,
    ]);
    await writeAudit({ actorId: user.id, action: "unban", targetKind: "user", targetId: body.userId, reason });
    return NextResponse.json({ ok: true });
  }
  if (body.action === "promote" && body.userId && body.circleId) {
    await sql(
      `insert into circle_moderators (circle_id, user_id, promoted_by) values ($1, $2, $3) on conflict do nothing`,
      [body.circleId, body.userId, user.id],
    );
    await writeAudit({
      actorId: user.id,
      action: "promote_moderator",
      targetKind: "user",
      targetId: body.userId,
      reason,
      meta: { circleId: body.circleId },
    });
    return NextResponse.json({ ok: true });
  }
  if (body.action === "demote" && body.userId && body.circleId) {
    await sql("delete from circle_moderators where circle_id = $1 and user_id = $2", [body.circleId, body.userId]);
    await writeAudit({
      actorId: user.id,
      action: "demote_moderator",
      targetKind: "user",
      targetId: body.userId,
      reason,
      meta: { circleId: body.circleId },
    });
    return NextResponse.json({ ok: true });
  }
  if (body.action === "remove_circle" && body.userId && body.circleId) {
    await sql("delete from circle_members where circle_id = $1 and user_id = $2", [body.circleId, body.userId]);
    await writeAudit({
      actorId: user.id,
      action: "remove_circle",
      targetKind: "user",
      targetId: body.userId,
      reason,
      meta: { circleId: body.circleId },
    });
    return NextResponse.json({ ok: true });
  }
  if ((body.action === "delete" || body.action === "hide") && body.kind && body.ids?.length) {
    for (const id of body.ids) {
      if (body.action === "hide") await hideContent(user, body.kind, id, reason);
      else await softDeleteContent(user, body.kind, id, reason);
    }
    return NextResponse.json({ ok: true });
  }
  if (body.action === "resolve" && body.reportId) {
    await sql("update reports set resolved_at = now(), status = 'resolved' where id = $1", [body.reportId]);
    await writeAudit({ actorId: user.id, action: "resolve_report", targetKind: "report", targetId: body.reportId, reason });
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
