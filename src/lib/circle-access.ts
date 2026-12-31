import { sqlAs } from "./db";
import { isCircleModerator } from "./moderation";
import type { CampusUser } from "./session";

const admin = { id: "system", role: "admin" };

export class CircleAccess {
  static readonly MANAGE_ROLES = new Set(["admin", "faculty", "class_rep", "moderator"]);

  static async canManage(user: CampusUser | null, circleId: string | null | undefined): Promise<boolean> {
    if (!user) return false;
    if (user.role && CircleAccess.MANAGE_ROLES.has(user.role)) return true;
    if (!circleId) return user.role === "admin";
    return isCircleModerator(user.id, circleId);
  }

  static async circleIdForConversation(conversationId: string): Promise<string | null> {
    const rows = await sqlAs<{ circle_id: string | null; kind: string }>(
      admin,
      "select circle_id, kind from conversations where id = $1",
      [conversationId],
    );
    return rows[0]?.circle_id ?? null;
  }

  static async conversationMeta(conversationId: string) {
    const rows = await sqlAs<{
      id: string;
      kind: string;
      circle_id: string | null;
      title: string;
    }>(admin, "select id, kind, circle_id, title from conversations where id = $1", [conversationId]);
    return rows[0] ?? null;
  }
}
