import { z } from "zod";
import { sql, sqlAs } from "./db";
import type { CampusUser } from "./session";
import {
  STARTUP_CATEGORIES,
  STARTUP_STAGES,
  type StartupCategory,
  type StartupStage,
  type StartupStatus,
} from "./startup-options";

export { STARTUP_CATEGORIES, STARTUP_STAGES };
export type { StartupCategory, StartupStage, StartupStatus };

export type StartupMember = {
  id: string;
  name: string;
  role: string;
  batch: string;
  isFounder: boolean;
  userId: string | null;
};

export type StartupRole = {
  id: string;
  title: string;
  commitment: string;
  compensation: string;
  applyUrlOrEmail: string;
  isOpen: boolean;
};

export type StartupUpdate = {
  id: string;
  happenedOn: string;
  body: string;
};

export type StartupRecord = {
  id: string;
  slug: string;
  college_id: string;
  submitter_id: string;
  name: string;
  one_liner: string;
  description: string;
  stage: string;
  category: string;
  website: string | null;
  contact: string;
  contact_email: string | null;
  hiring: boolean;
  careers_url: string | null;
  logo_upload_id: string | null;
  featured: boolean;
  founded_year: number | null;
  followers_count: number;
  reviewer_note: string | null;
  approval_status: string;
  hidden: boolean;
  deleted_at: string | null;
  created_at: string;
  members: StartupMember[];
  roles: StartupRole[];
  updates: StartupUpdate[];
  following?: boolean;
};

const optionalUrl = z
  .string()
  .trim()
  .max(300)
  .refine((value) => value === "" || StartupLinks.isHttpUrl(value), "Website URL must start with https://");

export class StartupLinks {
  static isHttpUrl(value: string): boolean {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }

  static isEmail(value: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  }

  static isContact(value: string): boolean {
    const trimmed = value.trim();
    return StartupLinks.isEmail(trimmed) || StartupLinks.isHttpUrl(trimmed);
  }

  static contactHref(value: string): string {
    const trimmed = value.trim();
    return StartupLinks.isEmail(trimmed) ? `mailto:${trimmed}` : trimmed;
  }

  static clean(value: string | undefined | null): string | null {
    const trimmed = (value ?? "").trim();
    return trimmed ? trimmed : null;
  }

  static slugify(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "startup";
  }
}

export class StartupInput {
  static roleSchema = z.object({
    title: z.string().trim().min(2).max(80),
    commitment: z.string().trim().max(40).optional().default(""),
    compensation: z.string().trim().max(80).optional().default(""),
    applyUrlOrEmail: z
      .string()
      .trim()
      .max(300)
      .refine((value) => StartupLinks.isContact(value), "Apply URL or founder email is required"),
  });

  static schema = z.object({
    name: z.string().trim().min(2).max(80),
    oneLiner: z.string().trim().min(8).max(90),
    description: z.string().trim().min(8).max(2000),
    stage: z.enum(STARTUP_STAGES),
    category: z.enum(STARTUP_CATEGORIES),
    website: optionalUrl.optional().default(""),
    contact: z
      .string()
      .trim()
      .min(3)
      .max(300)
      .refine((value) => StartupLinks.isContact(value), "Contact must be an email or https:// link"),
    foundedYear: z.coerce.number().int().min(2018).max(2030).optional(),
    hiring: z.boolean().optional().default(false),
    founders: z.string().trim().min(2).max(240),
    openRoles: z.array(StartupInput.roleSchema).max(8).optional().default([]),
  });

  static parse(raw: unknown) {
    return StartupInput.schema.safeParse(raw);
  }

  static fromForm(form: FormData) {
    const openRoles: Array<{ title: string; commitment: string; compensation: string; applyUrlOrEmail: string }> = [];
    const titles = form.getAll("roleTitle").map((value) => String(value));
    const applies = form.getAll("roleApply").map((value) => String(value));
    for (let i = 0; i < titles.length; i += 1) {
      const title = titles[i]?.trim() ?? "";
      const applyUrlOrEmail = applies[i]?.trim() ?? "";
      if (!title && !applyUrlOrEmail) continue;
      openRoles.push({ title, commitment: "", compensation: "", applyUrlOrEmail });
    }
    const hiring = String(form.get("hiring") ?? "") === "on" || String(form.get("hiring") ?? "") === "true";
    return StartupInput.parse({
      name: String(form.get("name") ?? ""),
      oneLiner: String(form.get("oneLiner") ?? ""),
      description: String(form.get("description") ?? ""),
      stage: String(form.get("stage") ?? ""),
      category: String(form.get("category") ?? ""),
      website: String(form.get("website") ?? ""),
      contact: String(form.get("contact") ?? ""),
      foundedYear: String(form.get("foundedYear") ?? "") || undefined,
      hiring,
      founders: String(form.get("founders") ?? ""),
      openRoles: hiring ? openRoles : [],
    });
  }
}

export class StartupApproval {
  static canReview(user: Pick<CampusUser, "role"> | null): boolean {
    return user?.role === "admin";
  }

  static canFeature(user: Pick<CampusUser, "role"> | null): boolean {
    return user?.role === "admin";
  }

  static initialStatus(): StartupStatus {
    return "pending";
  }

  static nextStatus(action: string): StartupStatus | null {
    if (action === "approve") return "approved";
    if (action === "reject") return "rejected";
    if (action === "request_changes") return "changes_requested";
    return null;
  }

  static isPublic(startup: Pick<StartupRecord, "approval_status" | "deleted_at" | "hidden">): boolean {
    return startup.approval_status === "approved" && !startup.deleted_at && !startup.hidden;
  }

  static canView(
    startup: Pick<StartupRecord, "approval_status" | "deleted_at" | "hidden" | "submitter_id">,
    viewer: CampusUser | null,
  ): boolean {
    if (!viewer) return false;
    if (StartupApproval.isPublic(startup)) return true;
    return viewer.id === startup.submitter_id || viewer.role === "admin";
  }

  static canEdit(
    startup: Pick<StartupRecord, "submitter_id" | "approval_status">,
    viewer: CampusUser | null,
  ): boolean {
    if (!viewer) return false;
    if (viewer.role === "admin") return true;
    return viewer.id === startup.submitter_id && startup.approval_status !== "approved";
  }
}

export class StartupMembers {
  static parseFounders(raw: string, submitter: CampusUser): Array<{ name: string; batch: string; userId: string | null }> {
    return raw
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
      .slice(0, 8)
      .map((part) => {
        const match = part.match(/^(.*?)\s*\((.*)\)\s*$/);
        const name = (match?.[1] ?? part).trim();
        const batch = (match?.[2] ?? "").trim();
        const userId = name.toLowerCase() === submitter.name.trim().toLowerCase() ? submitter.id : null;
        return { name, batch, userId };
      });
  }

  static profileHref(member: StartupMember, viewerId?: string | null): string | null {
    if (!member.userId) return null;
    if (viewerId && member.userId === viewerId) return "/profile";
    return `/people/${member.userId}`;
  }
}

export class StartupCatalog {
  static href(startup: Pick<StartupRecord, "id">): string {
    return `/startups/${startup.id}`;
  }

  static logoUrl(startup: Pick<StartupRecord, "logo_upload_id">): string | null {
    return startup.logo_upload_id ? `/api/files/${startup.logo_upload_id}` : null;
  }

  static async attach(rows: Record<string, unknown>[], viewerId?: string | null): Promise<StartupRecord[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((row) => String(row.id));
    const members = await sql<Record<string, unknown>>(
      `select * from startup_members where startup_id = any($1::text[]) order by sort_order, name`,
      [ids],
    );
    const roles = await sql<Record<string, unknown>>(
      `select * from startup_roles where startup_id = any($1::text[]) order by sort_order, title`,
      [ids],
    );
    const updates = await sql<Record<string, unknown>>(
      `select * from startup_updates where startup_id = any($1::text[]) order by happened_on desc, created_at desc`,
      [ids],
    );
    const follows = viewerId
      ? await sql<{ startup_id: string }>(
          `select startup_id from startup_follows where user_id = $1 and startup_id = any($2::text[])`,
          [viewerId, ids],
        )
      : [];
    const following = new Set(follows.map((row) => row.startup_id));
    return rows.map((row) => {
      const id = String(row.id);
      return {
        ...(row as unknown as StartupRecord),
        slug: String(row.slug || row.id),
        hiring: Boolean(row.hiring),
        featured: Boolean(row.featured),
        followers_count: Number(row.followers_count ?? 0),
        founded_year: row.founded_year == null ? null : Number(row.founded_year),
        members: members
          .filter((member) => member.startup_id === id)
          .map((member) => ({
            id: String(member.id),
            name: String(member.name),
            role: String(member.role ?? "Co-founder"),
            batch: String(member.batch ?? ""),
            isFounder: Boolean(member.is_founder),
            userId: typeof member.user_id === "string" ? member.user_id : null,
          })),
        roles: roles
          .filter((role) => role.startup_id === id)
          .map((role) => ({
            id: String(role.id),
            title: String(role.title),
            commitment: String(role.commitment ?? ""),
            compensation: String(role.compensation ?? ""),
            applyUrlOrEmail: String(role.apply_url_or_email ?? ""),
            isOpen: Boolean(role.is_open),
          })),
        updates: updates
          .filter((update) => update.startup_id === id)
          .map((update) => ({
            id: String(update.id),
            happenedOn: String(update.happened_on),
            body: String(update.body),
          })),
        following: following.has(id),
      };
    });
  }

  static async list(
    filters: { q?: string; category?: string; stage?: string; hiring?: boolean } = {},
    viewerId?: string | null,
  ): Promise<StartupRecord[]> {
    const q = (filters.q ?? "").trim();
    const category = STARTUP_CATEGORIES.includes(filters.category as StartupCategory) ? filters.category! : "";
    const stage = STARTUP_STAGES.includes(filters.stage as StartupStage) ? filters.stage! : "";
    const hiring = Boolean(filters.hiring);
    const rows = await sql<Record<string, unknown>>(
      `select * from startups
       where college_id = 'col-vgu' and approval_status = 'approved' and deleted_at is null and hidden = false
         and ($1 = '' or category = $1)
         and ($2 = '' or stage = $2)
         and ($3 = false or hiring = true)
         and ($4 = '' or name ilike $5 or one_liner ilike $5 or description ilike $5 or category ilike $5)
       order by featured desc, created_at desc`,
      [category, stage, hiring, q, `%${q}%`],
    );
    return StartupCatalog.attach(rows, viewerId);
  }

  static async get(idOrSlug: string, viewerId?: string | null): Promise<StartupRecord | null> {
    const rows = await sqlAs<Record<string, unknown>>(
      { id: "system", role: "admin" },
      "select * from startups where (id = $1 or slug = $1) and deleted_at is null",
      [idOrSlug],
    );
    if (!rows[0]) return null;
    const [startup] = await StartupCatalog.attach(rows, viewerId);
    return startup ?? null;
  }

  static async byStatus(status: string): Promise<StartupRecord[]> {
    const rows = await sqlAs<Record<string, unknown>>(
      { id: "system", role: "admin" },
      `select * from startups
       where college_id = 'col-vgu' and approval_status = $1 and deleted_at is null
       order by created_at desc limit 40`,
      [status],
    );
    return StartupCatalog.attach(rows);
  }

  static async forFounder(userId: string): Promise<StartupRecord[]> {
    const rows = await sql<Record<string, unknown>>(
      `select s.* from startups s
       join startup_members m on m.startup_id = s.id
       where m.user_id = $1 and s.approval_status = 'approved' and s.deleted_at is null and s.hidden = false
       order by s.created_at desc`,
      [userId],
    );
    return StartupCatalog.attach(rows, userId);
  }

  static async hiringCount(): Promise<number> {
    const rows = await sql<{ n: string }>(
      `select count(*)::text as n from startups
       where college_id = 'col-vgu' and approval_status = 'approved' and hiring = true
         and deleted_at is null and hidden = false`,
    );
    return Number(rows[0]?.n ?? 0);
  }

  static async uniqueSlug(name: string, excludeId?: string): Promise<string> {
    const base = StartupLinks.slugify(name);
    let slug = base;
    for (let i = 2; i < 50; i += 1) {
      const rows = await sqlAs<{ id: string }>(
        { id: "system", role: "admin" },
        "select id from startups where slug = $1 and ($2 = '' or id <> $2) limit 1",
        [slug, excludeId ?? ""],
      );
      if (!rows[0]) return slug;
      slug = `${base}-${i}`;
    }
    return `${base}-${crypto.randomUUID().slice(0, 6)}`;
  }
}
