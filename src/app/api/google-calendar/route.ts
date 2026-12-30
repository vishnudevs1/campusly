import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { sql } from "@/lib/db";
import { googleCalendarSyncEnabled } from "@/lib/flags";
import { disconnectGoogleCalendar, googleAuthUrl, googleCalendarStatus, googleOAuthConfigured } from "@/lib/google-calendar";

export async function GET(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const status = await googleCalendarStatus(user.id);
  const dismissed = await sql<{ dismissed: boolean }>("select dismissed from calendar_prompts where user_id = $1", [user.id]);
  return NextResponse.json({ ...status, promptDismissed: Boolean(dismissed[0]?.dismissed) });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const body = (await request.json()) as { action?: string };
  if (body.action === "dismiss") {
    await sql(
      `insert into calendar_prompts (user_id, dismissed) values ($1, true)
       on conflict (user_id) do update set dismissed = true, updated_at = now()`,
      [user.id],
    );
    return NextResponse.json({ ok: true });
  }
  if (!googleCalendarSyncEnabled()) {
    return NextResponse.json({ error: "Google Calendar sync is off. Use the .ics feed." }, { status: 403 });
  }
  if (body.action === "disconnect") {
    await disconnectGoogleCalendar(user.id);
    return NextResponse.json({ ok: true });
  }
  if (body.action === "connect") {
    if (!googleOAuthConfigured()) {
      return NextResponse.json({ error: "Google Calendar connect is not configured" }, { status: 503 });
    }
    const origin = process.env.APP_URL?.trim() || new URL(request.url).origin;
    const state = crypto.randomUUID();
    const response = NextResponse.json({ url: googleAuthUrl(`${origin}/api/google-calendar/callback`, state) });
    response.cookies.set("campusly_oauth_state", `${user.id}.${state}`, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 600,
      secure: origin.startsWith("https://"),
    });
    return response;
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
