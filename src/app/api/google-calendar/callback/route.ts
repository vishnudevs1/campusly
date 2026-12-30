import { NextResponse } from "next/server";
import { googleCalendarSyncEnabled } from "@/lib/flags";
import { CALENDAR_APP_SCOPE, exchangeGoogleCode, googleAuthUrl, saveGoogleConnection } from "@/lib/google-calendar";
import { getSessionUser } from "@/lib/session";

export async function GET(request: Request) {
  if (!googleCalendarSyncEnabled()) return NextResponse.redirect(new URL("/planner", request.url));
  const user = await getSessionUser();
  if (!user) return NextResponse.redirect(new URL("/sign-in", request.url));
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const origin = process.env.APP_URL?.trim() || url.origin;
  const redirectUri = `${origin}/api/google-calendar/callback`;
  if (!code) {
    return NextResponse.redirect(googleAuthUrl(redirectUri, "fallback", "https://www.googleapis.com/auth/calendar.events"));
  }
  const tokens = await exchangeGoogleCode(code, redirectUri);
  if (!tokens.refresh_token || !tokens.access_token) {
    return NextResponse.redirect(new URL("/settings?calendar=reauth", request.url));
  }
  await saveGoogleConnection(user.id, tokens.refresh_token, tokens.access_token, tokens.scope || CALENDAR_APP_SCOPE);
  return NextResponse.redirect(new URL("/planner?calendar=connected", request.url));
}
