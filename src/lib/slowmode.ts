import { sqlAs } from "./db";

const admin = { id: "system", role: "admin" };

export class Slowmode {
  static clamp(seconds: number): number {
    if (!Number.isFinite(seconds) || seconds <= 0) return 0;
    return Math.min(Math.floor(seconds), 6 * 60 * 60);
  }

  static remainingMs(lastPostedAt: string | null, seconds: number, now = Date.now()): number {
    const wait = Slowmode.clamp(seconds) * 1000;
    if (!wait || !lastPostedAt) return 0;
    const elapsed = now - new Date(lastPostedAt).getTime();
    return Math.max(0, wait - elapsed);
  }

  static async secondsForCircle(circleId: string | null): Promise<number> {
    if (!circleId) return 0;
    const rows = await sqlAs<{ slowmode_seconds: number }>(
      admin,
      "select slowmode_seconds from circles where id = $1",
      [circleId],
    );
    return Slowmode.clamp(Number(rows[0]?.slowmode_seconds ?? 0));
  }

  static async check(
    userId: string,
    conversationId: string,
    circleId: string | null,
    bypass: boolean,
    knownSeconds?: number,
  ) {
    if (bypass) return { ok: true as const, waitMs: 0, seconds: 0 };
    const seconds = knownSeconds ?? (await Slowmode.secondsForCircle(circleId));
    if (!seconds) return { ok: true as const, waitMs: 0, seconds: 0 };
    const rows = await sqlAs<{ created_at: string }>(
      admin,
      `select created_at from messages
       where conversation_id = $1 and author_id = $2 and deleted_at is null
       order by created_at desc limit 1`,
      [conversationId, userId],
    );
    const waitMs = Slowmode.remainingMs(rows[0]?.created_at ?? null, seconds);
    if (waitMs > 0) return { ok: false as const, waitMs, seconds };
    return { ok: true as const, waitMs: 0, seconds };
  }

  static async set(circleId: string, seconds: number) {
    const next = Slowmode.clamp(seconds);
    await sqlAs(admin, "update circles set slowmode_seconds = $2 where id = $1", [circleId, next]);
    return next;
  }
}
