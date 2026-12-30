import { NextResponse } from "next/server";
import { launchGrievanceReady } from "@/lib/grievance";
import { uploadSigningReady } from "@/lib/signing-key";

export async function GET() {
  if (!launchGrievanceReady()) {
    return NextResponse.json(
      { ok: false, error: "Launch requires GRIEVANCE_OFFICER_NAME and GRIEVANCE_OFFICER_EMAIL" },
      { status: 503 },
    );
  }
  if (!uploadSigningReady()) {
    return NextResponse.json(
      { ok: false, error: "Production requires UPLOAD_SIGNING_KEY" },
      { status: 503 },
    );
  }
  return NextResponse.json({ ok: true });
}
