import { NextResponse } from "next/server";
import { ALLOWED_EMAIL_ERROR, DEMO_OTP } from "@/brand";
import { sql } from "@/lib/db";
import { clientIp, rateLimit, tooMany } from "@/lib/rate-limit";
import {
  clearSessionCookie,
  createSession,
  destroySession,
  initialsOf,
  isCollegeEmail,
  readSessionCookie,
  sessionCookie,
  slideSession,
} from "@/lib/session";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    action?: string;
    email?: string;
    code?: string;
    invite?: string;
  };
  const invite = (body.invite ?? "").trim();
  if (body.action === "logout") {
    await destroySession(readSessionCookie(request));
    const res = NextResponse.json({ ok: true });
    res.cookies.set(clearSessionCookie());
    return res;
  }
  if (body.action === "refresh") {
    const token = readSessionCookie(request);
    if (!token || !(await slideSession(token))) {
      return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    }
    const res = NextResponse.json({ ok: true, sliding: true });
    res.cookies.set(sessionCookie(token));
    return res;
  }
  if (!(await rateLimit(`otp:${clientIp(request)}`, 8, 60))) return tooMany();
  const email = (body.email ?? "").trim().toLowerCase();
  if (!isCollegeEmail(email)) {
    return NextResponse.json({ error: ALLOWED_EMAIL_ERROR }, { status: 400 });
  }
  const { isPilotInvited, consumeInviteLink, isOpenInviteLink, recordWaitlist, PILOT_BETA_MESSAGE } = await import("@/lib/pilot");
  const invited = await isPilotInvited(email);
  if (body.action === "send") {
    if (!invited && !invite) {
      await recordWaitlist(email);
      return NextResponse.json({ error: PILOT_BETA_MESSAGE, waitlist: true }, { status: 403 });
    }
    try {
      const { issueOtp } = await import("@/lib/otp");
      const invitedByLink = invite ? await isOpenInviteLink(invite, email) : false;
      const result = await issueOtp(email, { invited: invitedByLink });
      return NextResponse.json({ ok: true, demo: result.demo, hint: result.demo ? DEMO_OTP : undefined });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not send code";
      return NextResponse.json({ error: message }, { status: 503 });
    }
  }
  if (body.action === "verify") {
    const { verifyOtp } = await import("@/lib/otp");
    if (!(await verifyOtp(email, body.code ?? ""))) {
      return NextResponse.json({ error: "Invalid code" }, { status: 400 });
    }
    let allowed = invited;
    if (!allowed && invite) {
      allowed = await consumeInviteLink(invite, email);
    }
    if (!allowed) {
      await recordWaitlist(email);
      return NextResponse.json({ error: PILOT_BETA_MESSAGE, waitlist: true }, { status: 403 });
    }
    const existing = await sql<{
      id: string;
      onboarded: boolean;
      banned_permanent: boolean;
      banned_until: string | null;
    }>("select id, onboarded, banned_permanent, banned_until from users where email = $1", [email]);
    if (existing[0]) {
      const { isBanned } = await import("@/lib/moderation");
      if (isBanned(existing[0])) {
        return NextResponse.json({ error: "Account suspended" }, { status: 403 });
      }
    }
    let id = existing[0]?.id;
    let onboarded = existing[0]?.onboarded ?? false;
    if (!id) {
      id = `u-${crypto.randomUUID()}`;
      const local = email.split("@")[0] ?? "student";
      const name = local
        .split(/[._]/)
        .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
        .join(" ");
      await sql(
        `insert into users (id, email, name, initials, college, branch, semester, section, onboarded)
         values ($1, $2, $3, $4, $5, $6, $7, $8, false)`,
        [id, email, name, initialsOf(name), "VGU Jaipur", "CS", 4, "B"],
      );
      onboarded = false;
    }
    const { adminEmails } = await import("@/lib/moderation");
    if (adminEmails().includes(email)) {
      await sql("update users set role = 'admin' where id = $1", [id]);
    } else {
      const { applyFacultyAllowlist } = await import("@/lib/faculty");
      const current = (await sql<{ id: string; email: string; role: string }>("select id, email, role from users where id = $1", [id]))[0];
      if (current) await applyFacultyAllowlist(current as never);
    }
    const token = await createSession(id);
    const res = NextResponse.json({ ok: true, onboarded });
    res.cookies.set(sessionCookie(token));
    return res;
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
