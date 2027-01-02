import { parseStudentEmail } from "./email-batch";
import { sqlAs } from "./db";
import type { CampusUser } from "./session";

export function isStudentRollEmail(email: string) {
  return Boolean(parseStudentEmail(email));
}

export function canRequestFaculty(email: string) {
  return !isStudentRollEmail(email);
}

export function isApprovedFaculty(user: Pick<CampusUser, "role"> | null | undefined) {
  return user?.role === "faculty" || user?.role === "admin";
}

export async function facultyRequestStatus(userId: string) {
  const rows = await sqlAs<{ status: string; department: string; designation: string }>(
    { id: "system", role: "admin" },
    "select status, department, designation from faculty_requests where user_id = $1",
    [userId],
  );
  return rows[0] ?? null;
}

export async function requestFaculty(user: CampusUser, department: string, designation: string) {
  if (!canRequestFaculty(user.email)) {
    return { ok: false as const, error: "Student roll emails cannot request faculty status" };
  }
  await sqlAs(
    { id: "system", role: "admin" },
    `insert into faculty_requests (id, user_id, department, designation, status)
     values ($1, $2, $3, $4, 'pending')
     on conflict (user_id) do update set department = excluded.department, designation = excluded.designation,
       status = case when faculty_requests.status = 'approved' then faculty_requests.status else 'pending' end`,
    [`fac-${user.id}`, user.id, department.trim(), designation.trim()],
  );
  return { ok: true as const };
}

export async function approveFaculty(userId: string, adminId: string) {
  await sqlAs({ id: "system", role: "admin" }, "update users set role = 'faculty' where id = $1 and role <> 'admin'", [userId]);
  await sqlAs(
    { id: "system", role: "admin" },
    `update faculty_requests set status = 'approved', reviewed_at = now(), reviewed_by = $2 where user_id = $1`,
    [userId, adminId],
  );
}

export async function revokeFaculty(userId: string, adminId: string) {
  await sqlAs({ id: "system", role: "admin" }, "update users set role = 'student' where id = $1 and role = 'faculty'", [userId]);
  await sqlAs(
    { id: "system", role: "admin" },
    `update faculty_requests set status = 'revoked', reviewed_at = now(), reviewed_by = $2 where user_id = $1`,
    [userId, adminId],
  );
}

export async function importFacultyAllowlist(csv: string) {
  const lines = csv
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  let count = 0;
  for (const line of lines) {
    if (/^email/i.test(line)) continue;
    const [email, department, designation] = line.split(",").map((part) => part.trim().toLowerCase());
    if (!email || !email.includes("@")) continue;
    await sqlAs(
      { id: "system", role: "admin" },
      `insert into faculty_allowlist (email, department, designation) values ($1, $2, $3)
       on conflict (email) do update set department = excluded.department, designation = excluded.designation`,
      [email, department || null, designation || null],
    );
    count += 1;
  }
  return count;
}

export async function applyFacultyAllowlist(user: CampusUser, knownAllowed?: boolean) {
  const allowed =
    knownAllowed ??
    (
      await sqlAs<{ email: string }>(
        { id: "system", role: "admin" },
        "select email from faculty_allowlist where email = $1",
        [user.email.toLowerCase()],
      )
    ).length > 0;
  if (!allowed || user.role === "admin") return false;
  await sqlAs({ id: "system", role: "admin" }, "update users set role = 'faculty' where id = $1", [user.id]);
  await sqlAs(
    { id: "system", role: "admin" },
    `insert into faculty_requests (id, user_id, department, designation, status, reviewed_at)
     values ($1, $2, 'Allowlist', 'Faculty', 'approved', now())
     on conflict (user_id) do update set status = 'approved', reviewed_at = now()`,
    [`fac-${user.id}`, user.id],
  );
  user.role = "faculty";
  return true;
}
