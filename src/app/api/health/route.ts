import { NextResponse } from "next/server";
import { launchGrievanceReady } from "@/lib/grievance";

export async function GET() {
  if (!launchGrievanceReady()) {
    return NextResponse.json(
      { ok: false, error: "Launch requires GRIEVANCE_OFFICER_NAME and GRIEVANCE_OFFICER_EMAIL" },
      { status: 503 },
    );
  }
  return NextResponse.json({ ok: true });
}
