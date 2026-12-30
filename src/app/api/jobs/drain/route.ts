import { NextResponse } from "next/server";
import { drainJobs } from "@/lib/jobs";

export async function POST(request: Request) {
  const { rateLimit, tooMany, clientIp } = await import("@/lib/rate-limit");
  if (!(await rateLimit(`drain:${clientIp(request)}`, 30, 60))) return tooMany();
  const n = await drainJobs(12);
  return NextResponse.json({ drained: n });
}
