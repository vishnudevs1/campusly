import { NextResponse } from "next/server";
import { readSessionCookie, sessionCookie, slideSession } from "@/lib/session";

export async function POST(request: Request) {
  const token = readSessionCookie(request);
  if (!token || !(await slideSession(token))) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true, sliding: true, maxAgeDays: 180 });
  res.cookies.set(sessionCookie(token));
  return res;
}

export async function GET(request: Request) {
  return POST(request);
}
