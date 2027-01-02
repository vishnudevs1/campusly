import { sqlAs } from "./db";
import { adminEmails } from "./moderation";
import type { CampusUser } from "./session";

export function isMainAdmin(user: Pick<CampusUser, "email" | "role"> | null): boolean {
  if (!user || user.role !== "admin") return false;
  const primaryEmail = adminEmails()[0];
  return Boolean(primaryEmail && user.email.toLowerCase() === primaryEmail);
}

export async function applyModeratorWhitelist(user: CampusUser, knownWhitelisted?: boolean): Promise<CampusUser> {
  if (user.role === "admin") return user;
  const whitelisted =
    knownWhitelisted ??
    (
      await sqlAs<{ email: string }>(
        { id: "system", role: "admin" },
        "select email from moderator_whitelist where lower(email) = lower($1)",
        [user.email],
      )
    ).length > 0;
  if (whitelisted && user.role !== "moderator") {
    await sqlAs({ id: "system", role: "admin" }, "update users set role = 'moderator' where id = $1 and role <> 'admin'", [
      user.id,
    ]);
    user.role = "moderator";
  } else if (!whitelisted && user.role === "moderator") {
    await sqlAs({ id: "system", role: "admin" }, "update users set role = 'student' where id = $1 and role = 'moderator'", [
      user.id,
    ]);
    user.role = "student";
  }
  return user;
}

export async function listModeratorWhitelist() {
  return sqlAs<{ email: string; created_at: string }>(
    { id: "system", role: "admin" },
    "select email, created_at from moderator_whitelist order by created_at desc",
  );
}

export async function whitelistModerator(email: string, addedBy: string) {
  const normalized = email.trim().toLowerCase();
  await sqlAs(
    { id: "system", role: "admin" },
    `insert into moderator_whitelist (email, added_by) values ($1, $2)
     on conflict (email) do nothing`,
    [normalized, addedBy],
  );
  await sqlAs(
    { id: "system", role: "admin" },
    "update users set role = 'moderator' where lower(email) = $1 and role <> 'admin'",
    [normalized],
  );
  return normalized;
}

export async function removeModeratorFromWhitelist(email: string) {
  const normalized = email.trim().toLowerCase();
  await sqlAs({ id: "system", role: "admin" }, "delete from moderator_whitelist where lower(email) = $1", [normalized]);
  await sqlAs({ id: "system", role: "admin" }, "update users set role = 'student' where lower(email) = $1 and role = 'moderator'", [
    normalized,
  ]);
  return normalized;
}
