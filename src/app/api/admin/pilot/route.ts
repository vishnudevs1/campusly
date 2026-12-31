import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import {
  addPilotInvite,
  createInviteLink,
  listPilotInvites,
  listWaitlist,
  pilotAnalytics,
  removePilotInvite,
} from "@/lib/pilot";
import { writeAudit } from "@/lib/moderation";

async function requireAdmin() {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  if (user.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return user;
}

export async function GET(request: Request) {
  const user = await requireAdmin();
  if (!isUser(user)) return user;
  const month = new URL(request.url).searchParams.get("month") || "2027-01";
  const [invites, waitlist, analytics] = await Promise.all([listPilotInvites(), listWaitlist(), pilotAnalytics(month)]);
  return NextResponse.json({ invites, waitlist, analytics });
}

export async function POST(request: Request) {
  const user = await requireAdmin();
  if (!isUser(user)) return user;
  const body = (await request.json()) as {
    action?: string;
    email?: string;
    hours?: number;
    maxUses?: number;
    reason?: string;
  };
  const reason = (body.reason ?? "Pilot invite").trim() || "Pilot invite";
  if (body.action === "invite" && body.email) {
    await addPilotInvite(body.email, user.id);
    await writeAudit({ actorId: user.id, action: "pilot_invite", targetKind: "user", targetId: body.email, reason });
    return NextResponse.json({ ok: true });
  }
  if (body.action === "remove" && body.email) {
    await removePilotInvite(body.email);
    await writeAudit({ actorId: user.id, action: "pilot_remove", targetKind: "user", targetId: body.email, reason });
    return NextResponse.json({ ok: true });
  }
  if (body.action === "link") {
    const link = await createInviteLink(user.id, body.email, body.hours ?? 72, body.maxUses ?? 1);
    const baseUrl = (process.env.APP_URL || new URL(request.url).origin).replace(/\/$/, "");
    const url = `${baseUrl}${link.url}`;
    await writeAudit({
      actorId: user.id,
      action: "pilot_link",
      targetKind: "invite",
      targetId: link.token,
      reason,
      meta: { email: body.email ?? null, expiresAt: link.expiresAt, maxUses: link.maxUses },
    });
    return NextResponse.json({ ok: true, ...link, url });
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
