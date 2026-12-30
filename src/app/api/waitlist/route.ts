import { NextResponse } from "next/server";
import { ALLOWED_EMAIL_ERROR } from "@/brand";
import { isCollegeEmail } from "@/lib/session";
import { PILOT_BETA_MESSAGE, recordWaitlist } from "@/lib/pilot";
import { clientIp, rateLimit, tooMany } from "@/lib/rate-limit";

export async function POST(request: Request) {
  if (!(await rateLimit(`waitlist:${clientIp(request)}`, 8, 60))) return tooMany();
  const body = (await request.json()) as { email?: string };
  const email = (body.email ?? "").trim().toLowerCase();
  if (!isCollegeEmail(email)) {
    return NextResponse.json({ error: ALLOWED_EMAIL_ERROR }, { status: 400 });
  }
  await recordWaitlist(email);
  return NextResponse.json({ ok: true, message: PILOT_BETA_MESSAGE });
}
