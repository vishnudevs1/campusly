import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { sql } from "@/lib/db";
import { parseStudentEmail } from "@/lib/email-batch";
import { canRequestFaculty, facultyRequestStatus } from "@/lib/faculty";

export async function GET() {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  return NextResponse.json({
    user,
    guess: parseStudentEmail(user.email),
    canRequestFaculty: canRequestFaculty(user.email),
    facultyRequest: await facultyRequestStatus(user.id),
  });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const body = (await request.json()) as {
    interests?: string[];
    college?: string;
    branch?: string;
    semester?: number;
    section?: string;
    skip?: boolean;
  };
  const interests = body.interests ?? user.interests ?? [];
  if (!body.skip && interests.length < 3) {
    return NextResponse.json({ error: "Pick at least 3 topics" }, { status: 400 });
  }
  await sql(
    `update users set interests = $2, college = coalesce($3, college), branch = coalesce($4, branch),
     semester = coalesce($5, semester), section = coalesce($6, section), onboarded = true
     where id = $1`,
    [
      user.id,
      interests,
      body.college ?? null,
      body.branch ?? null,
      body.semester ?? null,
      body.section ?? null,
    ],
  );
  return NextResponse.json({ ok: true });
}
