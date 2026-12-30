import { NextResponse } from "next/server";
import { googleCalendarSyncEnabled } from "@/lib/flags";
import { CALENDAR_APP_SCOPE, exchangeGoogleCode, saveGoogleConnection } from "@/lib/google-calendar";
import { getSessionUser } from "@/lib/session";

function clearState(response: NextResponse) {
  response.cookies.set("campusly_oauth_state", "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return response;
}

export async function GET(request: Request) {
  if (!googleCalendarSyncEnabled()) return NextResponse.redirect(new URL("/planner", request.url));
  const user = await getSessionUser();
  if (!user) return NextResponse.redirect(new URL("/sign-in", request.url));
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state") || "";
  const cookie = request.headers.get("cookie") || "";
  const stored = decodeURIComponent(cookie.match(/(?:^|;\s*)campusly_oauth_state=([^;]+)/)?.[1] || "");
  const expected = `${user.id}.${state}`;
  if (!code || !state || stored !== expected) {
    return clearState(NextResponse.redirect(new URL("/settings?calendar=reauth", request.url)));
  }
  const origin = process.env.APP_URL?.trim() || url.origin;
  const redirectUri = `${origin}/api/google-calendar/callback`;
  const tokens = await exchangeGoogleCode(code, redirectUri);
  if (!tokens.refresh_token || !tokens.access_token) {
    return clearState(NextResponse.redirect(new URL("/settings?calendar=reauth", request.url)));
  }
  await saveGoogleConnection(user.id, tokens.refresh_token, tokens.access_token, tokens.scope || CALENDAR_APP_SCOPE);
  return clearState(NextResponse.redirect(new URL("/planner?calendar=connected", request.url)));
}
