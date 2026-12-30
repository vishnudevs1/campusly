import { NextResponse } from "next/server";
import { getSessionUser, type CampusUser } from "./session";

export async function requireApiUser(): Promise<CampusUser | NextResponse> {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { isBanned } = await import("./moderation");
  if (isBanned(user)) return NextResponse.json({ error: "Account suspended" }, { status: 403 });
  return user;
}

export function isUser(value: CampusUser | NextResponse): value is CampusUser {
  return !(value instanceof NextResponse);
}
