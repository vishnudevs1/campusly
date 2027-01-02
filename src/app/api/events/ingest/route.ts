import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { ingestWhatsAppMessage, type WhatsAppIngestMessage } from "@/lib/event-ingest";
import { whatsappEventIngestEnabled } from "@/lib/flags";
import { clientIp, rateLimit, tooMany } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

function secretMatches(header: string | null) {
  const expected = (process.env.WHATSAPP_INGEST_SECRET ?? "").trim();
  if (!expected || !header?.startsWith("Bearer ")) return false;
  const supplied = header.slice(7).trim();
  const left = Buffer.from(expected);
  const right = Buffer.from(supplied);
  return left.length === right.length && timingSafeEqual(left, right);
}

type BodyMessage = {
  id?: string;
  sender?: string;
  text?: string;
  imageBase64?: string;
  imageMime?: string;
  timestamp?: string;
};

type IngestBody = {
  source?: string;
  group?: { id?: string; name?: string };
  messages?: BodyMessage[];
};

export async function POST(request: Request) {
  if (!whatsappEventIngestEnabled()) {
    return NextResponse.json({ error: "WhatsApp event ingest is off" }, { status: 404 });
  }
  if (!process.env.WHATSAPP_INGEST_SECRET) {
    return NextResponse.json({ error: "Ingest secret is not configured" }, { status: 503 });
  }
  if (!secretMatches(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!(await rateLimit(`event-ingest:${clientIp(request)}`, 120, 60))) return tooMany();

  let body: IngestBody;
  try {
    body = (await request.json()) as IngestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const messages = Array.isArray(body.messages) ? body.messages.slice(0, 50) : [];
  if (!messages.length) return NextResponse.json({ error: "No messages" }, { status: 400 });

  const results = [];
  for (const message of messages) {
    let image: Buffer | undefined;
    if (message.imageBase64) {
      try {
        image = Buffer.from(message.imageBase64, "base64");
      } catch {
        image = undefined;
      }
    }
    const input: WhatsAppIngestMessage = {
      source: body.source || "whatsapp",
      groupId: body.group?.id,
      groupName: body.group?.name,
      messageId: message.id,
      sender: message.sender,
      text: message.text,
      image,
      imageMime: message.imageMime,
      receivedAt: message.timestamp,
    };
    const result = await ingestWhatsAppMessage(input);
    results.push({
      messageId: message.id ?? null,
      status: result.status,
      eventId: "eventId" in result ? result.eventId : null,
      reason: "reason" in result ? result.reason : null,
      title: "candidate" in result ? result.candidate.title : null,
    });
  }
  return NextResponse.json({ results });
}


