import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { savePushSubscription, vapidPublicKey } from "@/lib/push";
import { sqlAs } from "@/lib/db";

export async function GET() {
  try {
    return NextResponse.json({ publicKey: await vapidPublicKey() });
  } catch {
    return NextResponse.json({ error: "Push is not configured" }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const body = (await request.json()) as {
    endpoint?: string;
    keys?: { p256dh?: string; auth?: string };
  };
  const endpoint = body.endpoint?.trim() || "";
  const p256dh = body.keys?.p256dh?.trim() || "";
  const auth = body.keys?.auth?.trim() || "";
  if (!endpoint || !p256dh || !auth) {
    return NextResponse.json({ error: "Subscription required" }, { status: 400 });
  }
  await savePushSubscription(user.id, { endpoint, p256dh, auth });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const body = (await request.json()) as { endpoint?: string };
  if (!body.endpoint) return NextResponse.json({ error: "Endpoint required" }, { status: 400 });
  await sqlAs(
    { id: user.id, role: user.role || "student" },
    "delete from push_subscriptions where user_id = $1 and endpoint = $2",
    [user.id, body.endpoint],
  );
  return NextResponse.json({ ok: true });
}
