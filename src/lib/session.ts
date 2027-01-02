import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { getIdentity } from "../../cursor/identity";
import { sql, sqlAs } from "./db";
import { SESSION_TTL_SEC, sessionExpiry, shouldSlideSession } from "./session-policy";

export type CampusUser = {
  id: string;
  email: string;
  name: string;
  initials: string;
  college: string | null;
  branch: string | null;
  semester: number | null;
  section: string | null;
  interests: string[];
  onboarded: boolean;
  created_at: string;
  handle: string | null;
  bio: string | null;
  college_id?: string | null;
  role?: string | null;
  banned_until?: string | null;
  banned_permanent?: boolean | null;
  ban_reason?: string | null;
  class_circle_id?: string | null;
};

const COOKIE = "campusly_session";

function published(): boolean {
  return (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function getUserById(id: string): Promise<CampusUser | null> {
  const rows = await sql<CampusUser>("select * from users where id = $1", [id]);
  return rows[0] ?? null;
}

type RoleListFlags = { moderatorWhitelisted?: boolean; facultyAllowed?: boolean };

async function hydrateUser(user: CampusUser | null, flags: RoleListFlags = {}): Promise<CampusUser | null> {
  if (!user) return null;
  const { applyAdminEmail, isBanned, revokeSessions } = await import("./moderation");
  if (isBanned(user)) {
    await revokeSessions(user.id);
    return null;
  }
  const next = await applyAdminEmail(user);
  const { applyModeratorWhitelist } = await import("./moderators");
  await applyModeratorWhitelist(next, flags.moderatorWhitelisted);
  if (next.role !== "admin") {
    const { applyFacultyAllowlist } = await import("./faculty");
    await applyFacultyAllowlist(next, flags.facultyAllowed);
  }
  return next;
}

export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString("hex");
  await sql(
    `insert into sessions (id, user_id, token_hash, expires_at, college_id)
     values ($1, $2, $3, $4, 'col-vgu')`,
    [crypto.randomUUID(), userId, tokenHash(token), sessionExpiry().toISOString()],
  );
  return token;
}

export async function destroySession(token: string | undefined) {
  if (!token) return;
  await sql("delete from sessions where token_hash = $1", [tokenHash(token)]);
}

export async function slideSession(token: string): Promise<boolean> {
  const rows = await sql<{ id: string; last_seen_at: string; expires_at: string }>(
    "select id, last_seen_at, expires_at from sessions where token_hash = $1",
    [tokenHash(token)],
  );
  const session = rows[0];
  if (!session || new Date(session.expires_at).getTime() <= Date.now()) return false;
  if (shouldSlideSession(session.last_seen_at)) {
    await sql("update sessions set last_seen_at = now(), expires_at = $2 where id = $1", [
      session.id,
      sessionExpiry().toISOString(),
    ]);
  } else {
    await sql("update sessions set last_seen_at = now() where id = $1", [session.id]);
  }
  return true;
}

type SessionLookup = CampusUser & { moderator_whitelisted: boolean; faculty_allowed: boolean };

async function userFromToken(token: string): Promise<{ user: CampusUser; flags: RoleListFlags } | null> {
  // Runs before the actor is known, so it reads under the anonymous role the
  // way the session lookup itself does; the allowlist policies allow that.
  const rows = await sqlAs<SessionLookup>(
    null,
    `select u.*,
            exists (
              select 1 from moderator_whitelist w where lower(w.email) = lower(u.email)
            ) as moderator_whitelisted,
            exists (
              select 1 from faculty_allowlist f where f.email = lower(u.email)
            ) as faculty_allowed
       from sessions s join users u on u.id = s.user_id
      where s.token_hash = $1 and s.expires_at > now()`,
    [tokenHash(token)],
  );
  const row = rows[0];
  if (!row) return null;
  const { moderator_whitelisted: moderatorWhitelisted, faculty_allowed: facultyAllowed, ...user } = row;
  return { user: user as CampusUser, flags: { moderatorWhitelisted, facultyAllowed } };
}

export const getSessionUser = cache(async function getSessionUser(): Promise<CampusUser | null> {
  if (published()) {
    const headerList = await headers();
    const identity = await getIdentity({ headers: headerList });
    if (!identity.verified || identity.kind !== "person") return null;
    const existing = await sql<CampusUser>("select * from users where identity_sub = $1", [
      identity.sub,
    ]);
    if (existing[0]) {
      const { isPilotInvited } = await import("./pilot");
      if (!(await isPilotInvited(existing[0].email))) return null;
      return hydrateUser(existing[0]);
    }
    const email = identity.email || `${identity.sub.replace(/[^a-z0-9]/gi, "")}@campus.local`;
    const { isPilotInvited, recordWaitlist } = await import("./pilot");
    if (!(await isPilotInvited(email))) {
      if (email.endsWith("@vgu.ac.in")) await recordWaitlist(email);
      return null;
    }
    const name = identity.name || "Student";
    const id = `u-${crypto.randomUUID()}`;
    await sql(
      `insert into users (id, email, name, initials, identity_sub, onboarded)
       values ($1, $2, $3, $4, $5, false)
       on conflict (email) do update set identity_sub = excluded.identity_sub`,
      [id, email, name, initialsOf(name), identity.sub],
    );
    const created = await sql<CampusUser>(
      "select * from users where identity_sub = $1 or email = $2",
      [identity.sub, email],
    );
    return hydrateUser(created[0] ?? null);
  }

  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const found = await userFromToken(token);
  if (!found) return null;
  const user = await hydrateUser(found.user, found.flags);
  if (!user) return null;
  const { isPilotInvited } = await import("./pilot");
  if (!(await isPilotInvited(user.email))) return null;
  return user;
});

export async function requireUser(): Promise<CampusUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("UNAUTHENTICATED");
  }
  return user;
}

export function sessionCookie(token: string) {
  return {
    name: COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: published(),
    maxAge: SESSION_TTL_SEC,
  };
}

export function clearSessionCookie() {
  return {
    name: COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: 0,
  };
}

export { isAllowedEmail as isCollegeEmail } from "@/brand";

export function readSessionCookie(request: Request): string | undefined {
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.match(/(?:^|;\s*)campusly_session=([^;]+)/);
  return match?.[1];
}

export { initialsOf, COOKIE as SESSION_COOKIE };
