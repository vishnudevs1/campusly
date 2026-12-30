import { adminEmails } from "./moderation";
import { sqlAs } from "./db";
import { envPilotEmails, pilotGateEnabled } from "./stage";

export const PILOT_BETA_MESSAGE = "Campusly is in private beta";

export async function isPilotInvited(email: string) {
  if (!pilotGateEnabled()) return true;
  const value = email.trim().toLowerCase();
  if (adminEmails().includes(value) || envPilotEmails().includes(value)) return true;
  const rows = await sqlAs<{ email: string }>(
    { id: "system", role: "admin" },
    "select email from pilot_invites where email = $1",
    [value],
  );
  return Boolean(rows[0]);
}

export async function addPilotInvite(email: string, invitedBy: string) {
  const value = email.trim().toLowerCase();
  await sqlAs(
    { id: "system", role: "admin" },
    `insert into pilot_invites (email, invited_by) values ($1, $2) on conflict (email) do nothing`,
    [value, invitedBy],
  );
}

export async function removePilotInvite(email: string) {
  await sqlAs({ id: "system", role: "admin" }, "delete from pilot_invites where email = $1", [email.trim().toLowerCase()]);
}

export async function listPilotInvites() {
  return sqlAs<{ email: string; invited_by: string | null; created_at: string }>(
    { id: "system", role: "admin" },
    "select email, invited_by, created_at from pilot_invites order by created_at desc",
  );
}

export async function createInviteLink(createdBy: string, email?: string, hours = 72) {
  const token = crypto.randomUUID().replace(/-/g, "");
  const expires = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
  await sqlAs(
    { id: "system", role: "admin" },
    `insert into pilot_invite_links (token, email, created_by, expires_at) values ($1, $2, $3, $4)`,
    [token, email?.trim().toLowerCase() || null, createdBy, expires],
  );
  return { token, expiresAt: expires, url: `/invite/${token}` };
}

export async function consumeInviteLink(token: string, email: string) {
  const value = email.trim().toLowerCase();
  const rows = await sqlAs<{ token: string; email: string | null; expires_at: string; used_at: string | null }>(
    { id: "system", role: "admin" },
    "select token, email, expires_at, used_at from pilot_invite_links where token = $1",
    [token],
  );
  const link = rows[0];
  if (!link || link.used_at || new Date(link.expires_at).getTime() <= Date.now()) return false;
  if (link.email && link.email !== value) return false;
  await sqlAs(
    { id: "system", role: "admin" },
    "update pilot_invite_links set used_at = now(), used_by = $2 where token = $1 and used_at is null",
    [token, value],
  );
  await addPilotInvite(value, `link:${token}`);
  return true;
}

export async function recordWaitlist(email: string) {
  const value = email.trim().toLowerCase();
  await sqlAs(
    { id: "system", role: "admin" },
    "insert into pilot_waitlist (email) values ($1) on conflict (email) do nothing",
    [value],
  );
}

export async function listWaitlist() {
  return sqlAs<{ email: string; created_at: string }>(
    { id: "system", role: "admin" },
    "select email, created_at from pilot_waitlist order by created_at desc",
  );
}

function weekStart(date: Date) {
  const next = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = next.getUTCDay() || 7;
  next.setUTCDate(next.getUTCDate() - day + 1);
  return next.toISOString().slice(0, 10);
}

export async function pilotAnalytics(month = "2027-01") {
  const start = `${month}-01T00:00:00+05:30`;
  const endDate = new Date(`${month}-01T00:00:00+05:30`);
  endDate.setMonth(endDate.getMonth() + 1);
  const end = endDate.toISOString();
  const users = await sqlAs<{ id: string; email: string; created_at: string }>(
    { id: "system", role: "admin" },
    "select id, email, created_at from users where created_at >= $1 and created_at < $2 order by created_at",
    [start, end],
  );
  const notes = await sqlAs<{ n: string }>(
    { id: "system", role: "admin" },
    "select count(*)::text as n from notes where created_at >= $1 and created_at < $2",
    [start, end],
  );
  const waitlist = await sqlAs<{ n: string }>(
    { id: "system", role: "admin" },
    "select count(*)::text as n from pilot_waitlist where created_at >= $1 and created_at < $2",
    [start, end],
  );
  const cohorts = new Map<string, { week: string; signups: number; emails: string[] }>();
  const cursor = new Date(`${month}-01T00:00:00+05:30`);
  const monthEnd = new Date(end);
  while (cursor < monthEnd) {
    const week = weekStart(cursor);
    if (!cohorts.has(week)) cohorts.set(week, { week, signups: 0, emails: [] });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  for (const user of users) {
    const week = weekStart(new Date(user.created_at));
    const row = cohorts.get(week) ?? { week, signups: 0, emails: [] };
    row.signups += 1;
    row.emails.push(user.email);
    cohorts.set(week, row);
  }
  return {
    month,
    signups: users.length,
    notes: Number(notes[0]?.n ?? 0),
    waitlist: Number(waitlist[0]?.n ?? 0),
    weeks: [...cohorts.values()].sort((a, b) => a.week.localeCompare(b.week)),
  };
}
