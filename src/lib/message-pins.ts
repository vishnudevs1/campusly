import { sqlAs } from "./db";
import { CircleAccess } from "./circle-access";
import type { CampusUser } from "./session";

const admin = { id: "system", role: "admin" };

export class MessagePins {
  static async set(user: CampusUser, messageId: string, pinned: boolean) {
    const rows = await sqlAs<{ id: string; conversation_id: string; circle_id: string | null }>(
      admin,
      `select m.id, m.conversation_id, c.circle_id
       from messages m join conversations c on c.id = m.conversation_id
       where m.id = $1 and m.deleted_at is null`,
      [messageId],
    );
    const row = rows[0];
    if (!row) return { ok: false as const, status: 404 };
    if (!(await CircleAccess.canManage(user, row.circle_id))) return { ok: false as const, status: 403 };
    if (pinned) {
      await sqlAs(admin, "update messages set pinned_at = now(), pinned_by = $2 where id = $1", [messageId, user.id]);
    } else {
      await sqlAs(admin, "update messages set pinned_at = null, pinned_by = null where id = $1", [messageId]);
    }
    return { ok: true as const, conversationId: row.conversation_id };
  }
}
