import { sql } from "./db";
import { checkLinksForUser, rewriteBlockedLinks } from "./link-safety";
import { publish } from "./live";
import { cacheInvalidate } from "./cache";

export async function enqueue(kind: string, payload: unknown, collegeId = "col-vgu") {
  const id = crypto.randomUUID();
  await sql(
    `insert into jobs (id, college_id, kind, payload) values ($1, $2, $3, $4::jsonb)`,
    [id, collegeId, kind, JSON.stringify(payload)],
  );
  return id;
}

export async function drainJobs(limit = 8, options: { pollNotices?: boolean } = {}) {
  const { fireDueReminders } = await import("./planner");
  const { archiveExpiredLostFound } = await import("./lost-found");
  await fireDueReminders();
  await archiveExpiredLostFound();
  const { fireLibraryAlerts, markOverdueBooks } = await import("./library");
  const { fireFormReminders } = await import("./forms");
  await markOverdueBooks();
  await fireLibraryAlerts();
  await fireFormReminders();
  if (options.pollNotices !== false) {
    const { pollNoticeSources } = await import("./notices");
    try {
      await pollNoticeSources();
    } catch {
      /* public VGU pages can be unreachable during tests or outages */
    }
  }

  const jobs = await sql<{ id: string; kind: string; payload: Record<string, string>; attempts: number }>(
    `update jobs set status = 'running', attempts = attempts + 1
     where id in (
       select id from jobs where status = 'queued' and run_after <= now()
       order by created_at asc
       limit $1
     )
     returning id, kind, payload, attempts`,
    [limit],
  );
  for (const job of jobs) {
    try {
      const payload = typeof job.payload === "string" ? JSON.parse(job.payload) : job.payload;
      if (job.kind === "link-check") await runLinkCheck(payload);
      if (job.kind === "notify") await runNotify(job.payload);
      if (job.kind === "purge-uploads") {
        const { purgeExpiredUploads } = await import("./moderation");
        await purgeExpiredUploads();
      }
      if (job.kind === "calendar-sync") {
        const { runCalendarSync } = await import("./google-calendar");
        await runCalendarSync(payload);
      }
      if (job.kind === "reminder-tick") {
        await fireDueReminders();
      }
      if (job.kind === "push-deliver") {
        const { sendPushToUser } = await import("./push");
        await sendPushToUser(String(payload.userId || ""), {
          title: String(payload.title || "Campusly"),
          body: String(payload.body || ""),
          href: String(payload.href || "/planner"),
          reminderId: payload.reminderId ? String(payload.reminderId) : undefined,
        });
      }
      await sql("update jobs set status = 'done' where id = $1", [job.id]);
    } catch (error) {
      const delay = Math.min(15 * 2 ** Math.max(job.attempts - 1, 0), 3600);
      await sql(
        `update jobs set status = 'queued', last_error = $2, run_after = now() + ($3 || ' seconds')::interval where id = $1`,
        [job.id, error instanceof Error ? error.message : "job failed", String(delay)],
      );
    }
  }
  return jobs.length;
}

async function runLinkCheck(payload: Record<string, string>) {
  const checks = await checkLinksForUser(payload.userId, new Date(payload.createdAt), payload.body);
  const first = checks[0];
  const body = rewriteBlockedLinks(payload.body, checks);
  await sql(
    `update messages set body = $2, link_url = $3, link_original = $4, link_state = $5,
      link_title = $6, link_description = $7, link_image = $8
     where id = $1`,
    [
      payload.messageId,
      body,
      first?.expandedUrl ?? first?.url ?? null,
      first?.url ?? null,
      first?.verdict ?? null,
      first?.preview?.title ?? null,
      first?.preview?.description ?? null,
      first?.preview?.image ?? null,
    ],
  );
  publish(payload.conversationId, { type: "message", id: payload.messageId });
  cacheInvalidate(`chat:${payload.conversationId}:`);
  cacheInvalidate("feed:");
}

async function runNotify(payload: Record<string, string>) {
  await sql(
    `insert into activity (id, user_id, kind, text, href, college_id)
     values ($1, $2, $3, $4, $5, $6)`,
    [crypto.randomUUID(), payload.userId, payload.kind, payload.text, payload.href, payload.collegeId || "col-vgu"],
  );
}
