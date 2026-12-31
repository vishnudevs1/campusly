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

  static async ensureAnnounce(conversationId: string) {
    if (!conversationId.startsWith("announce-")) return;
    const existing = await CircleAccess.conversationMeta(conversationId);
    if (existing) return;
    const circleId = conversationId.slice("announce-".length);
    const circles = await sqlAs<{ id: string; name: string; theme: string | null; college_id: string | null }>(
      admin,
      "select id, name, theme, college_id from circles where id = $1",
      [circleId],
    );
    const circle = circles[0];
    if (!circle) return;
    await sqlAs(
      admin,
      `insert into conversations (id, kind, circle_id, title, theme, college_id)
       values ($1, 'announce', $2, $3, $4, $5)
       on conflict (id) do nothing`,
      [conversationId, circle.id, `${circle.name} announcements`, circle.theme || "default", circle.college_id || "col-vgu"],
    );
  }
}
