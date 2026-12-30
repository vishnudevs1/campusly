import { NextResponse } from "next/server";
import { noticeEmailIngestEnabled } from "@/lib/flags";

export async function POST() {
  if (!noticeEmailIngestEnabled()) {
    return NextResponse.json({ error: "Email ingest is off" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, queued: false, note: "Forward campus mail here after NOTICE_EMAIL_INGEST=1." });
}
