import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { canRequestFaculty, facultyRequestStatus, isApprovedFaculty, requestFaculty } from "@/lib/faculty";

export async function GET() {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  return NextResponse.json({
    role: user.role,
    approved: isApprovedFaculty(user),
    canRequestFaculty: canRequestFaculty(user.email),
    request: await facultyRequestStatus(user.id),
    badge: user.role === "faculty",
  });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const body = (await request.json()) as { department?: string; designation?: string };
  const department = (body.department ?? "").trim();
  const designation = (body.designation ?? "").trim();
  if (!department || !designation) {
    return NextResponse.json({ error: "Department and designation required" }, { status: 400 });
  }
  const result = await requestFaculty(user, department, designation);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 403 });
  return NextResponse.json({ ok: true, status: "pending" });
}
