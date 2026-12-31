import { sqlAs } from "./db";
import type { CampusUser } from "./session";

export async function canApproveContent(user: CampusUser | null): Promise<boolean> {
  if (!user) return false;
  if (user.role === "admin" || user.role === "class_rep" || user.role === "moderator") return true;
  const rows = await sqlAs<{ user_id: string }>(
    { id: "system", role: "admin" },
    "select user_id from circle_moderators where user_id = $1 limit 1",
    [user.id],
  );
  return rows.length > 0;
}
