import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { drainJobs } from "@/lib/jobs";

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const { rateLimit, tooMany, clientIp } = await import("@/lib/rate-limit");
  if (!(await rateLimit(`drain:${user.id}`, 30, 60))) return tooMany();
  if (!(await rateLimit(`drain-ip:${clientIp(request)}`, 60, 60))) return tooMany();
  const n = await drainJobs(12);
  return NextResponse.json({ drained: n });
}
