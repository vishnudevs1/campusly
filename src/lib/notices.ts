import { NOTICE_POLL_MS, NOTICE_SOURCE_GAP_MS, NOTICE_SOURCES, type NoticeSource } from "../../config/notice-sources";
import { sqlAs } from "./db";
import { noticeBotEnabled } from "./flags";
import { fetchPublic } from "./ssrf";
import {
  isBlockedNoticeUrl,
  parseHtmlList,
  parsePdfLinks,
  parseRss,
  robotsAllows,
} from "./notice-adapters";
import { contentHash, extractNotice, hamming, normalizeTitle, ocrBytes, simhash } from "./notice-extract";
import type { CampusUser } from "./session";

export function noticeBadge(origin: string, role?: string | null) {
  if (origin === "website" || role === "faculty" || role === "admin") return "Official notice";
  // Pending faculty stay regular users and do not get the official badge.
  return "Student-submitted";
}

export function canPublishDirectly(user: Pick<CampusUser, "role">) {
  return user.role === "admin" || user.role === "faculty" || user.role === "class_rep";
}

export async function canReviewNotices(user: CampusUser) {
  if (user.role === "admin" || user.role === "class_rep" || user.role === "moderator") return true;
  const rows = await sqlAs<{ user_id: string }>(
    { id: "system", role: "admin" },
    "select user_id from circle_moderators where user_id = $1 limit 1",
    [user.id],
  );
  return rows.length > 0;
}

export async function findDuplicate(title: string, date: string | null, hash: string, sim: string) {
  const rows = await sqlAs<{
    id: string;
    title: string;
    deadline: string | null;
    content_hash: string;
    simhash: string;
    duplicate_of: string | null;
  }>(
    { id: "system", role: "admin" },
    `select id, title, deadline, content_hash, simhash, duplicate_of
     from notices where status <> 'rejected'
     order by case when duplicate_of is null then 0 else 1 end,
              case when status = 'published' then 0 else 1 end,
              created_at asc`,
  );
  return (
    rows.find((row) => row.content_hash === hash) ||
    rows.find(
      (row) =>
        normalizeTitle(row.title) === normalizeTitle(title) &&
        String(row.deadline ?? "").slice(0, 10) === String(date ?? "").slice(0, 10),
    ) ||
    rows.find((row) => hamming(row.simhash, sim) <= 3) ||
    null
  );
}

export async function createNoticeDraft(input: {
  author: CampusUser;
  origin: "student" | "website" | "faculty" | "share";
  sourceUrl?: string;
  fileId?: string | null;
  text: string;
  sourceId?: string;
}) {
  const extracted = await extractNotice(input.text, input.sourceUrl || "");
  const hash = contentHash(`${normalizeTitle(extracted.title)}|${extracted.deadline ?? ""}|${input.text}`);
  const sim = simhash(input.text || extracted.title);
  const dup = await findDuplicate(extracted.title, extracted.deadline ?? null, hash, sim);
  if (dup) {
    const canonical = dup.duplicate_of || dup.id;
    const pending = await sqlAs<{ id: string }>(
      { id: "system", role: "admin" },
      `select id from notices
       where status = 'draft' and duplicate_of = $1 and content_hash = $2 and author_id = $3
       limit 1`,
      [canonical, hash, input.author.id],
    );
    if (pending[0]) return { id: pending[0].id, duplicate: true as const, duplicateOf: canonical, created: false as const };
    const duplicateId = `ntc-${crypto.randomUUID()}`;
    await sqlAs(
      { id: "system", role: "admin" },
      `insert into notices
        (id, author_id, origin, source_id, source_url, file_id, raw_text, title, summary, department, audience, dates, deadline, category, confidence, low_confidence, content_hash, simhash, status, duplicate_of)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13,$14,$15::jsonb,$16,$17,$18,'draft',$19)`,
      [
        duplicateId,
        input.author.id,
        input.author.role === "faculty" || input.author.role === "admin" ? (input.origin === "website" ? "website" : "faculty") : input.origin,
        input.sourceId ?? null,
        input.sourceUrl ?? extracted.source_url ?? null,
        input.fileId ?? null,
        input.text,
        extracted.title,
        extracted.summary,
        extracted.department,
        extracted.audience,
        JSON.stringify(extracted.dates),
        extracted.deadline,
        extracted.category,
        JSON.stringify(extracted.confidence),
        extracted.lowConfidence,
        hash,
        sim,
        canonical,
      ],
    );
    return { id: duplicateId, duplicate: true as const, duplicateOf: canonical, created: true as const };
  }
  const id = `ntc-${crypto.randomUUID()}`;
  const origin =
    input.author.role === "faculty" || input.author.role === "admin"
      ? input.origin === "website"
        ? "website"
        : "faculty"
      : input.origin;
  await sqlAs(
    { id: "system", role: "admin" },
    `insert into notices
      (id, author_id, origin, source_id, source_url, file_id, raw_text, title, summary, department, audience, dates, deadline, category, confidence, low_confidence, content_hash, simhash, status)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13,$14,$15::jsonb,$16,$17,$18,'draft')`,
    [
      id,
      input.author.id,
      origin,
      input.sourceId ?? null,
      input.sourceUrl ?? extracted.source_url ?? null,
      input.fileId ?? null,
      input.text,
      extracted.title,
      extracted.summary,
      extracted.department,
      extracted.audience,
      JSON.stringify(extracted.dates),
      extracted.deadline,
      extracted.category,
      JSON.stringify(extracted.confidence),
      extracted.lowConfidence,
      hash,
      sim,
    ],
  );
  return { id, duplicate: false as const, extracted, created: true as const };
}

export async function publishNotice(
  noticeId: string,
  actor: CampusUser,
  edits: {
    title?: string;
    summary?: string;
    department?: string;
    audience?: string;
    deadline?: string | null;
    category?: string;
    datesConfirmed?: boolean;
  } = {},
) {
  const rows = await sqlAs<{
    id: string;
    author_id: string;
    origin: string;
    title: string;
    summary: string;
    category: string;
    deadline: string | null;
    source_url: string | null;
    file_id: string | null;
    low_confidence: string[];
    status: string;
    duplicate_of: string | null;
  }>({ id: "system", role: "admin" }, "select * from notices where id = $1", [noticeId]);
  const notice = rows[0];
  if (!notice || notice.status === "rejected") return { ok: false as const, status: 404, error: "Not found" };
  if (notice.duplicate_of) {
    return { ok: false as const, status: 400, error: "Merge this duplicate into the existing notice" };
  }
  const title = edits.title ?? notice.title;
  const summary = edits.summary ?? notice.summary;
  const category = edits.category ?? notice.category;
  const deadline = edits.deadline === undefined ? notice.deadline : edits.deadline;
  const low = notice.low_confidence ?? [];
  const needsDateConfirm = low.includes("deadline") || low.includes("dates") || category === "exam" || category === "fee";
  if (needsDateConfirm && !edits.datesConfirmed) {
    return { ok: false as const, status: 400, error: "Confirm the highlighted dates before publishing" };
  }
  if (actor.role === "class_rep" && (category === "exam" || category === "fee") && !edits.datesConfirmed) {
    return { ok: false as const, status: 400, error: "Class reps must confirm exam or fee dates" };
  }
  const author = (
    await sqlAs<{ role: string }>({ id: "system", role: "admin" }, "select role from users where id = $1", [notice.author_id])
  )[0];
  const official = notice.origin === "website" || author?.role === "faculty" || author?.role === "admin" || actor.role === "faculty" || actor.role === "admin";
  const newsId = `news-${crypto.randomUUID()}`;
  await sqlAs(
    { id: "system", role: "admin" },
    `insert into news (id, author_id, title, summary, url, source, category, college_id, official_notice, notice_origin, notice_id, file_id, approval_status)
     values ($1,$2,$3,$4,$5,$6,$7,'col-vgu',$8,$9,$10,$11,'approved')`,
    [
      newsId,
      actor.id,
      title,
      summary.slice(0, 280),
      notice.source_url || `/notices/${notice.id}`,
      official ? "Official notice" : "Student-submitted",
      category,
      official,
      official ? "official" : "student",
      notice.id,
      notice.file_id,
    ],
  );
  let deadlineId: string | null = null;
  if (deadline) {
    deadlineId = `dl-${crypto.randomUUID()}`;
    await sqlAs(
      { id: "system", role: "admin" },
      `insert into deadlines (id, college_id, author_id, title, kind, subject, due_at)
       values ($1,'col-vgu',$2,$3,$4,$5,$6)`,
      [deadlineId, actor.id, title, category === "exam" ? "exam" : "assignment", category, deadline],
    );
  }
  await sqlAs(
    { id: "system", role: "admin" },
    `update notices set status = 'published', title = $2, summary = $3, category = $4, deadline = $5,
      news_id = $6, deadline_id = $7, dates_confirmed = $8, reviewed_at = now(), reviewed_by = $9
     where id = $1`,
    [noticeId, title, summary, category, deadline, newsId, deadlineId, Boolean(edits.datesConfirmed), actor.id],
  );
  await sqlAs(
    { id: "system", role: "admin" },
    "update news set deadline_id = $2 where id = $1",
    [newsId, deadlineId],
  );
  return { ok: true as const, newsId, deadlineId };
}

export async function mergeNotice(noticeId: string, actorId: string) {
  const rows = await sqlAs<{ id: string; duplicate_of: string | null; status: string }>(
    { id: "system", role: "admin" },
    "select id, duplicate_of, status from notices where id = $1",
    [noticeId],
  );
  const notice = rows[0];
  if (!notice || notice.status !== "draft" || !notice.duplicate_of) {
    return { ok: false as const, error: "No duplicate to merge" };
  }
  await rejectNotice(noticeId, actorId, `Merged into ${notice.duplicate_of}`);
  return { ok: true as const, mergedInto: notice.duplicate_of };
}

export async function rejectNotice(noticeId: string, actorId: string, reason: string) {
  await sqlAs(
    { id: "system", role: "admin" },
    `update notices set status = 'rejected', reject_reason = $2, reviewed_at = now(), reviewed_by = $3 where id = $1`,
    [noticeId, reason, actorId],
  );
}

async function loadRobots() {
  try {
    const robots = await fetchPublic("https://vgu.ac.in/robots.txt", { maxBytes: 64_000 });
    return robots.body.toString("utf8");
  } catch {
    return "User-agent: *\nDisallow:";
  }
}

export async function pollNoticeSources(now = new Date(), sources: NoticeSource[] = NOTICE_SOURCES) {
  if (!noticeBotEnabled()) return 0;
  const robots = await loadRobots();
  let created = 0;
  const systemAuthor = { id: "u-alok", role: "admin", email: "alok.kumar@vgu.ac.in" } as CampusUser;
  for (const source of sources) {
    if (isBlockedNoticeUrl(source.url)) continue;
    const url = new URL(source.url);
    if (url.hostname.endsWith("vgu.ac.in") && !robotsAllows(robots, url.pathname)) continue;
    const state = (
      await sqlAs<{ etag: string | null; last_modified: string | null; last_polled_at: string | null }>(
        { id: "system", role: "admin" },
        "select etag, last_modified, last_polled_at from notice_source_state where source_id = $1",
        [source.id],
      )
    )[0];
    if (state?.last_polled_at && now.getTime() - new Date(state.last_polled_at).getTime() < NOTICE_SOURCE_GAP_MS) continue;
    if (state?.last_polled_at && now.getTime() - new Date(state.last_polled_at).getTime() < NOTICE_POLL_MS && state.etag) {
      /* still honour 6h poll window */
    }
    if (state?.last_polled_at && now.getTime() - new Date(state.last_polled_at).getTime() < NOTICE_POLL_MS) continue;
    const headers: Record<string, string> = {};
    if (state?.etag) headers["if-none-match"] = state.etag;
    if (state?.last_modified) headers["if-modified-since"] = state.last_modified;
    const page = await fetchPublic(source.url, { headers, maxBytes: 1_500_000 });
    await sqlAs(
      { id: "system", role: "admin" },
      `insert into notice_source_state (source_id, etag, last_modified, last_polled_at, last_status)
       values ($1,$2,$3,$4,$5)
       on conflict (source_id) do update set etag = excluded.etag, last_modified = excluded.last_modified,
         last_polled_at = excluded.last_polled_at, last_status = excluded.last_status`,
      [source.id, page.headers.get("etag"), page.headers.get("last-modified"), now.toISOString(), page.status],
    );
    if (page.status === 304) continue;
    const html = page.body.toString("utf8");
    const items =
      source.type === "rss" ? parseRss(html, source.url) : source.type === "pdf-link" ? parsePdfLinks(html, source.url) : parseHtmlList(html, source.url);
    for (const item of items.slice(0, 12)) {
      if (isBlockedNoticeUrl(item.url)) continue;
      let text = item.title;
      let fileId: string | null = null;
      if (/\.pdf($|\?)/i.test(item.url) || source.type === "pdf-link") {
        const pdf = await fetchPublic(item.url, { maxBytes: 8_000_000 });
        fileId = crypto.randomUUID();
        await sqlAs(
          { id: "system", role: "admin" },
          `insert into uploads (id, owner_id, mime, file_name, bytes, size, kind)
           values ($1,$2,'application/pdf',$3,$4,$5,'notice')`,
          [fileId, systemAuthor.id, item.title, pdf.body, pdf.body.length],
        );
        text = `${item.title}\n${await ocrBytes(pdf.body, "application/pdf")}`;
      }
      const draft = await createNoticeDraft({
        author: systemAuthor,
        origin: "website",
        sourceUrl: item.url,
        fileId,
        text,
        sourceId: source.id,
      });
      if (!draft.duplicate) created += 1;
    }
  }
  return created;
}
