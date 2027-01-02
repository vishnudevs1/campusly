import { parseAudience, saveNoteAudience, saveSnippetAudience } from "./audience";
import { collegeIdOf } from "./college";
import { canApproveContent } from "./content-approval";
import { sql, sqlAs } from "./db";
import {
  classifyDrop,
  defaultIsoInDays,
  DROP_KINDS,
  extractUrls,
  isFormUrl,
  isPdfUrl,
  normalizeDateTimeInput,
  NOTICE_CATEGORY_VALUES,
  type DropDraft,
  type DropKind,
} from "./drop-classify";
import { lostFoundEnabled } from "./flags";
import { assertFormLink, canPostCampusForm, FORM_WARNING } from "./forms";
import { checkLinksForUser } from "./link-safety";
import { LOST_CATEGORIES } from "./lost-categories";
import { notifyLostMatches } from "./lost-found";
import { createNoticeDraft } from "./notices";
import { extractPdfText } from "./pdf-text";
import { buildNotePdf } from "./pdf";
import { storePreview } from "./preview";
import { invalidatePublicSnapshot } from "./public-snapshot";
import type { CampusUser } from "./session";
import { fetchPublic } from "./ssrf";
import { StartupCatalog, StartupInput, StartupMembers } from "./startups";

const SYSTEM = { id: "system", role: "admin" } as const;

export class DropError extends Error {
  status: number;
  duplicate?: DropDuplicate;
  constructor(message: string, status = 400, duplicate?: DropDuplicate) {
    super(message);
    this.status = status;
    this.duplicate = duplicate;
  }
}

export type DropDuplicate = { kind: DropKind; id: string; title: string; href: string };

export type DropSubmission = {
  text?: string;
  url?: string;
  file?: { name: string; mime: string; bytes: Buffer };
};

export type PreparedSubmission = {
  text: string;
  sourceUrl: string;
  metaTitle?: string;
  metaDescription?: string;
  fromPdf?: boolean;
};

export type DropPreview = {
  draft: DropDraft;
  duplicate: DropDuplicate | null;
  submission: { text: string; sourceUrl: string; fromPdf: boolean };
};

export type DropConfirmInput = {
  destination?: string;
  title?: string;
  sourceUrl?: string;
  text?: string;
  fields?: Record<string, unknown>;
  force?: boolean;
};

export type DropConfirmResult = {
  id: string;
  href: string;
  destination: DropKind;
  approvalStatus?: string;
  queued?: boolean;
  personal?: boolean;
  warning?: string;
};

function str(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function bool(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  return /^(true|1|yes|on)$/i.test(str(value));
}

function splitList(value: unknown): string[] {
  return str(value)
    .split(/[,\n]/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_match, code) => String.fromCharCode(Number(code)));
}

function pageMeta(html: string): { title: string; description: string } {
  const title =
    html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ??
    html.match(/<meta[^>]+property=["']og:title["'][^>]*content=["']([^"']+)["']/i)?.[1] ??
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]*property=["']og:title["']/i)?.[1] ??
    "";
  const description =
    html.match(/<meta[^>]+(?:name|property)=["'](?:og:)?description["'][^>]*content=["']([^"']+)["']/i)?.[1] ??
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]*(?:name|property)=["'](?:og:)?description["']/i)?.[1] ??
    "";
  return {
    title: decodeEntities(title).replace(/\s+/g, " ").trim().slice(0, 160),
    description: decodeEntities(description).replace(/\s+/g, " ").trim().slice(0, 400),
  };
}

export async function prepareSubmission(submission: DropSubmission): Promise<PreparedSubmission> {
  let text = (submission.text ?? "").trim();
  let sourceUrl = (submission.url ?? "").trim();
  let metaTitle = "";
  let metaDescription = "";
  let fromPdf = false;
  const file = submission.file;
  if (file) {
    const isPdf = file.mime.toLowerCase().includes("pdf") || /\.pdf$/i.test(file.name);
    if (!isPdf) throw new DropError("Drop a PDF, a link, or paste the text", 400);
    if (file.bytes.length > 10 * 1024 * 1024) throw new DropError("That PDF is over 10 MB", 400);
    const pdfText = extractPdfText(file.bytes);
    if (!pdfText.trim()) throw new DropError("Couldn't read any text in that PDF — it may be a scan", 422);
    text = text ? `${text}\n${pdfText}` : pdfText;
    fromPdf = true;
  }
  if (!sourceUrl) {
    const urls = extractUrls(text);
    if (urls[0]) sourceUrl = urls[0];
  }
  if (!text && sourceUrl) text = sourceUrl;
  if (sourceUrl && !isFormUrl(sourceUrl)) {
    if (isPdfUrl(sourceUrl)) {
      try {
        const pdf = await fetchPublic(sourceUrl, { maxBytes: 10 * 1024 * 1024 });
        if (pdf.status < 400) {
          const pdfText = extractPdfText(pdf.body);
          if (pdfText) {
            text = text && text !== sourceUrl ? `${text}\n${pdfText}` : pdfText;
            fromPdf = true;
          }
        }
      } catch {
        /* a dead link still keeps the pasted text */
      }
    } else if (text.trim() === sourceUrl || !text.trim()) {
      try {
        const page = await fetchPublic(sourceUrl, { maxBytes: 300_000 });
        if (page.status < 400) {
          const meta = pageMeta(page.body.toString("utf8"));
          metaTitle = meta.title;
          metaDescription = meta.description;
          text = [metaTitle, metaDescription].filter(Boolean).join("\n") || sourceUrl;
        }
      } catch {
        try {
          metaTitle = new URL(sourceUrl).hostname.replace(/^www\./, "");
        } catch {
          metaTitle = "";
        }
      }
    }
  }
  if (!text.trim() && !sourceUrl) throw new DropError("Paste something to drop", 400);
  return { text, sourceUrl, metaTitle, metaDescription, fromPdf };
}

export async function findDropDuplicate(
  kind: DropKind,
  input: { title?: string; url?: string },
  viewer?: Pick<CampusUser, "id"> | null,
): Promise<DropDuplicate | null> {
  const title = (input.title ?? "").trim();
  const url = (input.url ?? "").trim().replace(/\/+$/, "");
  const viewerId = viewer?.id ?? "";
  if (!title && !url) return null;
  switch (kind) {
    case "forms": {
      const rows = await sqlAs<{ id: string; title: string }>(
        SYSTEM,
        `select id, title from form_tasks
         where (personal = false or author_id = $3)
           and (($1 <> '' and lower(rtrim(url, '/')) = lower($1))
             or ($2 <> '' and lower(trim(title)) = lower($2)))
         limit 1`,
        [url, title, viewerId],
      );
      return rows[0] ? { kind, id: rows[0].id, title: rows[0].title, href: "/forms" } : null;
    }
    case "deadlines": {
      const rows = await sqlAs<{ id: string; title: string }>(
        SYSTEM,
        `select id, title from deadlines
         where $1 <> '' and lower(trim(title)) = lower($1)
         limit 1`,
        [title],
      );
      return rows[0] ? { kind, id: rows[0].id, title: rows[0].title, href: "/deadlines" } : null;
    }
    case "notes": {
      const rows = await sqlAs<{ id: string; title: string }>(
        SYSTEM,
        `select id, title from notes
         where $1 <> '' and lower(trim(title)) = lower($1)
           and (author_id = $2 or visibility = 'everyone')
         limit 1`,
        [title, viewerId],
      );
      return rows[0] ? { kind, id: rows[0].id, title: rows[0].title, href: `/notes/${rows[0].id}` } : null;
    }
    case "snippets": {
      const rows = await sqlAs<{ id: string; title: string }>(
        SYSTEM,
        `select id, title from snippets
         where $1 <> '' and lower(trim(title)) = lower($1)
           and (author_id = $2 or visibility = 'everyone')
         limit 1`,
        [title, viewerId],
      );
      return rows[0] ? { kind, id: rows[0].id, title: rows[0].title, href: `/snippets/${rows[0].id}` } : null;
    }
    case "news": {
      const rows = await sqlAs<{ id: string; title: string }>(
        SYSTEM,
        `select id, title from news
         where deleted_at is null
           and (approval_status = 'approved' or author_id = $3)
           and (($1 <> '' and lower(rtrim(url, '/')) = lower($1))
             or ($2 <> '' and lower(trim(title)) = lower($2)))
         limit 1`,
        [url, title, viewerId],
      );
      return rows[0] ? { kind, id: rows[0].id, title: rows[0].title, href: "/news" } : null;
    }
    case "notices": {
      const rows = await sqlAs<{ id: string; title: string }>(
        SYSTEM,
        `select id, title from notices
         where status <> 'rejected'
           and (status = 'published' or author_id = $3)
           and (($1 <> '' and lower(rtrim(coalesce(source_url, ''), '/')) = lower($1))
             or ($2 <> '' and lower(trim(title)) = lower($2)))
         limit 1`,
        [url, title, viewerId],
      );
      return rows[0] ? { kind, id: rows[0].id, title: rows[0].title, href: "/notices" } : null;
    }
    case "events": {
      const rows = await sqlAs<{ id: string; title: string }>(
        SYSTEM,
        `select id, title from events
         where deleted_at is null
           and (approval_status = 'approved' or author_id = $2)
           and $1 <> '' and lower(trim(title)) = lower($1)
         limit 1`,
        [title, viewerId],
      );
      return rows[0] ? { kind, id: rows[0].id, title: rows[0].title, href: `/events/${rows[0].id}` } : null;
    }
    case "lost-found": {
      const rows = await sqlAs<{ id: string; item: string }>(
        SYSTEM,
        `select id, item from lost_found_items
         where deleted_at is null and $1 <> '' and lower(trim(item)) = lower($1)
         limit 1`,
        [title],
      );
      return rows[0] ? { kind, id: rows[0].id, title: rows[0].item, href: `/lost-found/${rows[0].id}` } : null;
    }
    case "startups": {
      const rows = await sqlAs<{ id: string; name: string }>(
        SYSTEM,
        `select id, name from startups
         where deleted_at is null
           and (approval_status = 'approved' or submitter_id = $2)
           and $1 <> '' and lower(trim(name)) = lower($1)
         limit 1`,
        [title, viewerId],
      );
      return rows[0] ? { kind, id: rows[0].id, title: rows[0].name, href: `/startups/${rows[0].id}` } : null;
    }
  }
}

export async function buildDropPreview(user: CampusUser, submission: DropSubmission): Promise<DropPreview> {
  const prepared = await prepareSubmission(submission);
  const draft = await classifyDrop(prepared);
  const kind = draft.destination === "not-sure" ? draft.bestGuess : draft.destination;
  const url = draft.sourceUrl || str(draft.fields.url) || str(draft.fields.website);
  const title = draft.title || str(draft.fields.name) || str(draft.fields.item);
  const matchTitle = kind === "lost-found" ? str(draft.fields.item) || title : title;
  const duplicate = await findDropDuplicate(kind, { title: matchTitle, url }, user);
  return {
    draft,
    duplicate,
    submission: { text: prepared.text, sourceUrl: prepared.sourceUrl, fromPdf: Boolean(prepared.fromPdf) },
  };
}

function requireText(value: string, message: string, status = 400): string {
  if (!value) throw new DropError(message, status);
  return value;
}

function slugOfUrl(raw: string): string {
  try {
    return new URL(raw).hostname.replace(/^www\./, "");
  } catch {
    return "link";
  }
}

export async function confirmDrop(user: CampusUser, input: DropConfirmInput): Promise<DropConfirmResult> {
  if (!input.destination || !(DROP_KINDS as readonly string[]).includes(input.destination)) {
    throw new DropError("Pick a section first", 400);
  }
  const kind = input.destination as DropKind;
  const fields = (input.fields ?? {}) as Record<string, unknown>;
  const sourceUrl = (input.sourceUrl ?? "").trim();
  const text = (input.text ?? "").trim();
  const title =
    (input.title ?? "").trim() ||
    str(fields.name) ||
    str(fields.item) ||
    "Untitled drop";
  const matchTitle =
    kind === "lost-found" ? str(fields.item) || title : kind === "startups" ? str(fields.name) || title : title;
  const duplicate = await findDropDuplicate(
    kind,
    {
      title: matchTitle,
      url: str(fields.url) || str(fields.website) || sourceUrl,
    },
    user,
  );
  if (duplicate && !input.force) {
    throw new DropError(`Already in ${kind}: ${duplicate.title}`, 409, duplicate);
  }

  switch (kind) {
    case "forms": {
      const url = str(fields.url) || sourceUrl;
      requireText(title, "Add a form title");
      requireText(url, "Add the form link");
      const personal = fields.personal === undefined ? !canPostCampusForm(user) : bool(fields.personal);
      if (!personal && !canPostCampusForm(user)) {
        throw new DropError("Only approved faculty, admins, and class reps can post campus forms", 403);
      }
      const check = await assertFormLink(user, url, personal);
      if (!check.ok) throw new DropError(check.error, 400);
      const deadline = normalizeDateTimeInput(fields.deadline) || defaultIsoInDays(7);
      const mandatory = bool(fields.mandatory);
      const rawNote = str(fields.note);
      const note =
        mandatory && !/mandatory/i.test(rawNote)
          ? [rawNote, "Mandatory for all students"].filter(Boolean).join(" · ")
          : rawNote;
      const id = `frm-${crypto.randomUUID()}`;
      await sqlAs(
        SYSTEM,
        `insert into form_tasks (id, author_id, title, url, deadline, note, audience, personal, trusted)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          id,
          user.id,
          title,
          url,
          deadline,
          note,
          personal ? "personal" : str(fields.audience) === "batch" ? "batch" : "everyone",
          personal,
          check.trusted,
        ],
      );
      return { id, href: "/forms", destination: kind, personal, warning: FORM_WARNING };
    }
    case "deadlines": {
      requireText(title, "Add a deadline title");
      const dueAt = normalizeDateTimeInput(fields.dueAt ?? fields.deadline) || defaultIsoInDays(7);
      const college = collegeIdOf(user);
      const id = `dl-${crypto.randomUUID()}`;
      await sql(
        `insert into deadlines (id, college_id, author_id, title, kind, subject, branch, semester, due_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [id, college, user.id, title, str(fields.kind) || "assignment", str(fields.subject) || null, user.branch, user.semester, dueAt],
      );
      await sql(
        "insert into deadline_confirmations (deadline_id, user_id, college_id) values ($1,$2,$3) on conflict do nothing",
        [id, user.id, college],
      );
      return { id, href: "/deadlines", destination: kind };
    }
    case "notes": {
      const body = str(fields.body) || text || title;
      const college = collegeIdOf(user as { college_id?: string });
      const id = `note-${crypto.randomUUID()}`;
      const fileId = crypto.randomUUID();
      const pdf = buildNotePdf(title, body || title);
      const fileName = `${title.slice(0, 40)}.pdf`;
      await sql(
        `insert into uploads (id, owner_id, mime, file_name, bytes, size, kind, college_id, status)
         values ($1,$2,'application/pdf',$3,$4,$5,'note',$6,'ready')`,
        [fileId, user.id, fileName, pdf, pdf.length, college],
      );
      const previewId = await storePreview(user.id, title, body || title, college);
      const branch = str(fields.branch) || user.branch || "CS";
      const semester = Number(str(fields.semester).replace(/\D/g, "")) || user.semester || 4;
      const subject = str(fields.subject) || str(fields.unit) || "General";
      const unit = str(fields.unit) || "";
      await sql(
        `insert into notes (id, author_id, title, body, kind, unit, pages, file_name, file_id, tags, college_id, branch, semester, subject, preview_id, lite_file_id)
         values ($1,$2,$3,$4,'note',$5,1,$6,$7,$8,$9,$10,$11,$12,$13,$13)`,
        [id, user.id, title, body, unit, fileName, fileId, [unit || "Notes"], college, branch, semester, subject, previewId],
      );
      await sql(
        "insert into conversations (id, kind, item_kind, item_id, title, college_id) values ($1,'thread','note',$2,$3,$4)",
        [`thread-${id}`, id, title, college],
      );
      await saveNoteAudience(
        id,
        user,
        parseAudience({
          visibility: str(fields.visibility) || "circle",
          recipientIds: splitList(fields.recipientIds),
          batches: str(fields.batches).split("|").map((value) => value.trim()).filter(Boolean),
          groupIds: splitList(fields.groupIds),
        }),
      );
      invalidatePublicSnapshot();
      return { id, href: `/notes/${id}`, destination: kind };
    }
    case "snippets": {
      const code = str(fields.code) || text;
      requireText(title, "Give the snippet a title");
      requireText(code, "Add some code");
      const college = collegeIdOf(user as { college_id?: string });
      const id = `snip-${crypto.randomUUID()}`;
      await sql(
        `insert into snippets (id, author_id, title, language, code, description, college_id)
         values ($1,$2,$3,$4,$5,$6,$7)`,
        [id, user.id, title, str(fields.language) || "TypeScript", code, str(fields.description), college],
      );
      await sql(
        "insert into conversations (id, kind, item_kind, item_id, title, college_id) values ($1,'thread','snippet',$2,$3,$4)",
        [`thread-${id}`, id, title, college],
      );
      await saveSnippetAudience(
        id,
        user,
        parseAudience({
          visibility: str(fields.visibility) || "circle",
          recipientIds: splitList(fields.recipientIds),
          batches: str(fields.batches).split("|").map((value) => value.trim()).filter(Boolean),
          groupIds: splitList(fields.groupIds),
        }),
      );
      invalidatePublicSnapshot();
      return { id, href: `/snippets/${id}`, destination: kind };
    }
    case "news": {
      const url = str(fields.url) || sourceUrl;
      requireText(title, "Add a headline");
      requireText(url, "Add the link");
      const checks = await checkLinksForUser(user.id, new Date(user.created_at), url);
      const check = checks[0];
      if (!check || check.verdict === "blocked") throw new DropError("Link removed: flagged as spam", 400);
      const college = collegeIdOf(user as { college_id?: string });
      const id = `news-${crypto.randomUUID()}`;
      const approvalStatus = (await canApproveContent(user)) ? "approved" : "pending";
      const summary = str(fields.summary) || check.preview?.description || "";
      await sql(
        `insert into news (id, author_id, title, summary, url, source, category, college_id, approval_status)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [id, user.id, title, summary, check.expandedUrl, slugOfUrl(check.expandedUrl), str(fields.category) || "Campus", college, approvalStatus],
      );
      await sql(
        "insert into conversations (id, kind, item_kind, item_id, title, college_id) values ($1,'thread','news',$2,$3,$4)",
        [`thread-${id}`, id, title, college],
      );
      return { id, href: "/news", destination: kind, approvalStatus };
    }
    case "notices": {
      const body = text || [title, str(fields.summary)].filter(Boolean).join("\n");
      const draft = await createNoticeDraft({
        author: user,
        origin: user.role === "faculty" || user.role === "admin" ? "faculty" : "student",
        sourceUrl: sourceUrl || str(fields.url) || undefined,
        text: body,
      });
      const created = (draft as { created?: boolean }).created !== false;
      if (!created) {
        const duplicateOf = (draft as { duplicateOf?: string }).duplicateOf ?? draft.id;
        throw new DropError("Already in notices", 409, {
          kind: "notices",
          id: duplicateOf,
          title,
          href: "/notices",
        });
      }
      const categoryRaw = str(fields.category).toLowerCase();
      const summary = str(fields.summary);
      const deadline = fields.deadline === undefined ? undefined : normalizeDateTimeInput(fields.deadline);
      await sqlAs(
        SYSTEM,
        `update notices set
           title = $2,
           summary = case when $3 <> '' then $3 else summary end,
           category = case when $4 <> '' then $4 else category end,
           deadline = case when $5::timestamptz is not null then $5::timestamptz else deadline end,
           department = case when $6 <> '' then $6 else department end,
           audience = case when $7 <> '' then $7 else audience end
         where id = $1 and author_id = $8 and status = 'draft'`,
        [
          draft.id,
          title,
          summary,
          (NOTICE_CATEGORY_VALUES as readonly string[]).includes(categoryRaw) ? categoryRaw : "",
          deadline ?? null,
          str(fields.department),
          str(fields.audience),
          user.id,
        ],
      );
      return { id: draft.id, href: "/notices", destination: kind, queued: true };
    }
    case "events": {
      requireText(title, "Add an event title");
      const startsAt = normalizeDateTimeInput(fields.startsAt);
      if (!startsAt) throw new DropError("Add a date and time", 400);
      const college = collegeIdOf(user as { college_id?: string });
      const id = `evt-${crypto.randomUUID()}`;
      const approvalStatus = (await canApproveContent(user)) ? "approved" : "pending";
      await sql(
        `insert into events (id, author_id, title, description, starts_at, place, campus, category, college_id, official, approval_status)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,false,$10)`,
        [
          id,
          user.id,
          title,
          str(fields.description) || text,
          startsAt,
          str(fields.place) || "Campus",
          user.college || "VGU Jaipur",
          str(fields.category) || "Tech",
          college,
          approvalStatus,
        ],
      );
      await sql(
        "insert into conversations (id, kind, item_kind, item_id, title, college_id) values ($1,'thread','event',$2,$3,$4)",
        [`thread-${id}`, id, title, college],
      );
      return { id, href: `/events/${id}`, destination: kind, approvalStatus };
    }
    case "lost-found": {
      if (!lostFoundEnabled()) throw new DropError("Not found", 404);
      const itemKind = str(fields.kind) === "found" ? "found" : "lost";
      const item = str(fields.item) || title;
      requireText(item, "Add the item");
      const place = str(fields.place) || "Campus";
      const collectAt = str(fields.collectAt) || "Lost & Found desk";
      const categoryRaw = str(fields.category);
      const category = (LOST_CATEGORIES as readonly string[]).includes(categoryRaw) ? categoryRaw : "other";
      const happenedAt = normalizeDateTimeInput(fields.happenedAt) || new Date().toISOString();
      const id = `lf-${crypto.randomUUID()}`;
      await sql(
        `insert into lost_found_items
          (id, author_id, kind, item, category, place, happened_at, collect_at, photo_safe, verification_question, alert_matches)
         values ($1,$2,$3,$4,$5,$6,$7,$8,true,$9,false)`,
        [id, user.id, itemKind, item, category, place, happenedAt, collectAt, str(fields.question) || null],
      );
      await notifyLostMatches({ id, kind: itemKind, category, place, author_id: user.id });
      return { id, href: `/lost-found/${id}`, destination: kind };
    }
    case "startups": {
      const parsed = StartupInput.parse({
        name: title || str(fields.name),
        oneLiner: str(fields.oneLiner) || title.slice(0, 90),
        description: str(fields.description) || text || title,
        stage: str(fields.stage) || "Idea",
        category: str(fields.category) || "Campus",
        website: str(fields.website),
        contact: str(fields.contact) || user.email,
        founders: str(fields.founders) || user.name,
        hiring: bool(fields.hiring),
        openRoles: [],
      });
      if (!parsed.success) {
        throw new DropError(parsed.error.issues[0]?.message ?? "Check the startup details", 400);
      }
      const data = parsed.data;
      const checks = await checkLinksForUser(
        user.id,
        new Date(user.created_at),
        [data.website, /^https?:\/\//i.test(data.contact) ? data.contact : ""].filter(Boolean).join(" "),
      );
      if (checks.some((check) => check.verdict === "blocked")) {
        throw new DropError("Link removed: flagged as spam", 400);
      }
      const id = `startup-${crypto.randomUUID()}`;
      const slug = await StartupCatalog.uniqueSlug(data.name);
      await sql(
        `insert into startups (
           id, slug, college_id, submitter_id, name, one_liner, description, stage, category,
           website, contact, contact_email, hiring, careers_url, founded_year, logo_upload_id,
           featured, approval_status, followers_count
         ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,null,false,'pending',0)`,
        [
          id,
          slug,
          collegeIdOf(user),
          user.id,
          data.name,
          data.oneLiner,
          data.description,
          data.stage,
          data.category,
          data.website || null,
          data.contact,
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.contact) ? data.contact : null,
          Boolean(data.hiring),
          data.openRoles[0]?.applyUrlOrEmail ?? null,
          data.foundedYear ?? new Date().getFullYear(),
        ],
      );
      const members = StartupMembers.parseFounders(data.founders, user);
      for (const [index, member] of members.entries()) {
        await sql(
          `insert into startup_members (id, startup_id, user_id, name, role, batch, is_founder, sort_order)
           values ($1,$2,$3,$4,'Co-founder',$5,true,$6)`,
          [`sm-${crypto.randomUUID()}`, id, member.userId, member.name, member.batch, index],
        );
      }
      await sql(
        "insert into startup_updates (id, startup_id, happened_on, body) values ($1,$2,current_date,$3)",
        [`su-${crypto.randomUUID()}`, id, "Submitted for Campusly admin review"],
      );
      return { id, href: `/startups/${id}`, destination: kind, approvalStatus: "pending" };
    }
  }
}
