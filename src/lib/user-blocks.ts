import { sqlAs } from "./db";

const admin = { id: "system", role: "admin" };

export class UserBlocks {
  static async block(blockerId: string, blockedId: string) {
    if (!blockedId || blockerId === blockedId) return { ok: false as const, status: 400 };
    await sqlAs(
      admin,
      `insert into user_blocks (blocker_id, blocked_id) values ($1, $2) on conflict do nothing`,
      [blockerId, blockedId],
    );
    return { ok: true as const };
  }

  static async unblock(blockerId: string, blockedId: string) {
    await sqlAs(admin, "delete from user_blocks where blocker_id = $1 and blocked_id = $2", [blockerId, blockedId]);
    return { ok: true as const };
  }

  static async idsFor(blockerId: string): Promise<string[]> {
    const rows = await sqlAs<{ blocked_id: string }>(
      admin,
      "select blocked_id from user_blocks where blocker_id = $1",
      [blockerId],
    );
    return rows.map((row) => row.blocked_id);
  }
}
