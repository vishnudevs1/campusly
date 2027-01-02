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
    profile?: boolean;
    name?: string;
    handle?: string;
    bio?: string;
    interests?: string[];
    college?: string;
    branch?: string;
    semester?: number;
    section?: string;
    skip?: boolean;
    preferences?: Record<string, unknown>;
  };
  if (body.preferences) {
    const allowed = ["notifyNotes", "eventReminders", "whatsappShares", "weeklyDigest"] as const;
    const next: Record<string, boolean> = {};
    for (const key of allowed) {
      if (typeof body.preferences[key] === "boolean") next[key] = body.preferences[key] as boolean;
    }
    await sql(
      `update users set preferences = coalesce(preferences, '{}'::jsonb) || $2::jsonb where id = $1`,
      [user.id, JSON.stringify(next)],
    );
    return NextResponse.json({ ok: true, preferences: next });
  }
  if (body.profile) {
    const name = (body.name ?? "").trim();
    if (!name) return NextResponse.json({ error: "Name is required" }, { status: 400 });
    if (name.length > 60) return NextResponse.json({ error: "Name is too long" }, { status: 400 });
    const rawHandle = (body.handle ?? "").trim().replace(/^@+/, "");
    if (rawHandle && !/^[a-zA-Z0-9._]{2,30}$/.test(rawHandle)) {
      return NextResponse.json({ error: "Handle can use letters, numbers, dots and underscores (2–30 characters)" }, { status: 400 });
    }
    const bio = (body.bio ?? "").trim();
    if (bio.length > 280) return NextResponse.json({ error: "Bio must be 280 characters or fewer" }, { status: 400 });
    const branch = (body.branch ?? "").trim().slice(0, 40) || null;
    const section = (body.section ?? "").trim().slice(0, 10) || null;
    const semester = Number.isInteger(body.semester) && Number(body.semester) >= 1 && Number(body.semester) <= 8 ? Number(body.semester) : null;
    const parts = name.split(/\s+/).filter(Boolean);
    const initials = parts.length > 1 ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase() : name.slice(0, 2).toUpperCase();
    await sql(
      `update users set name = $2, initials = $3, handle = $4, bio = $5, branch = $6, semester = $7, section = $8
       where id = $1`,
      [user.id, name, initials, rawHandle ? `@${rawHandle}` : null, bio || null, branch, semester, section],
    );
    return NextResponse.json({ ok: true });
  }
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
