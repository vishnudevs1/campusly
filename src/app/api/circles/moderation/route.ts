import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { CircleAccess } from "@/lib/circle-access";
import { Slowmode } from "@/lib/slowmode";
import { writeAudit } from "@/lib/moderation";

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const payload = (await request.json()) as { circleId?: string; slowmodeSeconds?: number };
  if (!payload.circleId) return NextResponse.json({ error: "circleId required" }, { status: 400 });
  if (!(await CircleAccess.canManage(user, payload.circleId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const seconds = await Slowmode.set(payload.circleId, Number(payload.slowmodeSeconds ?? 0));
  await writeAudit({
    actorId: user.id,
    action: "slowmode",
    targetKind: "circle",
    targetId: payload.circleId,
    reason: `slowmode ${seconds}s`,
  });
  return NextResponse.json({ ok: true, slowmodeSeconds: seconds });
}
