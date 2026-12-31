import { z } from "zod";
import { canApproveContent } from "./content-approval";
import { sql, sqlAs } from "./db";
import type { CampusUser } from "./session";
import {
  STARTUP_CATEGORIES,
  STARTUP_STAGES,
  type StartupCategory,
  type StartupStage,
} from "./startup-options";

export { STARTUP_CATEGORIES, STARTUP_STAGES };
export type { StartupCategory, StartupStage };
export type StartupApprovalStatus = "pending" | "approved" | "rejected";

export type StartupFounder = {
  name: string;
  userId: string | null;
};

export type StartupSocials = {
  instagram?: string;
  linkedin?: string;
  x?: string;
  github?: string;
};

export type StartupRole = {
  title: string;
  link: string;
};

export type StartupRecord = {
  id: string;
  college_id: string;
  submitter_id: string;
  name: string;
  one_liner: string;
  description: string;
  stage: string;
  category: string;
  website: string | null;
  socials: StartupSocials;
  founders: StartupFounder[];
  hiring: boolean;
  careers_url: string | null;
  contact: string;
  open_roles: StartupRole[];
  logo_upload_id: string | null;
  featured: boolean;
  approval_status: string;
  hidden: boolean;
  deleted_at: string | null;
  created_at: string;
};

const optionalUrl = z
  .string()
  .trim()
  .max(300)
  .refine((value) => value === "" || StartupLinks.isHttpUrl(value), "Enter a valid http(s) link");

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

  static hiringHref(startup: Pick<StartupRecord, "hiring" | "careers_url">): string | null {
    if (!startup.hiring) return null;
    return StartupLinks.clean(startup.careers_url);
  }
}

export class StartupInput {
  static founderSchema = z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().optional().or(z.literal("")),
  });

  static roleSchema = z.object({
    title: z.string().trim().min(2).max(80),
    link: z
      .string()
      .trim()
      .max(300)
      .refine((value) => StartupLinks.isHttpUrl(value), "Each open role needs an http(s) link"),
  });

  static schema = z
    .object({
      name: z.string().trim().min(2).max(80),
      oneLiner: z.string().trim().min(8).max(140),
      description: z.string().trim().max(2000).optional().default(""),
      stage: z.enum(STARTUP_STAGES),
      category: z.enum(STARTUP_CATEGORIES),
      website: optionalUrl.optional().default(""),
      instagram: optionalUrl.optional().default(""),
      linkedin: optionalUrl.optional().default(""),
      x: optionalUrl.optional().default(""),
      github: optionalUrl.optional().default(""),
      hiring: z.boolean().optional().default(false),
      careersUrl: optionalUrl.optional().default(""),
      contact: z
        .string()
        .trim()
        .min(3)
        .max(300)
        .refine((value) => StartupLinks.isContact(value), "Contact must be an email or http(s) link"),
      founders: z.array(StartupInput.founderSchema).min(1).max(8),
      openRoles: z.array(StartupInput.roleSchema).max(12).optional().default([]),
    })
    .superRefine((value, ctx) => {
      if (value.hiring && !StartupLinks.clean(value.careersUrl)) {
        ctx.addIssue({
          code: "custom",
          path: ["careersUrl"],
          message: "Add a careers or apply link when the startup is hiring",
        });
      }
    });

  static parse(raw: unknown) {
    return StartupInput.schema.safeParse(raw);
  }

  static fromForm(form: FormData) {
    const founders: Array<{ name: string; email?: string }> = [];
    const names = form.getAll("founderName").map((value) => String(value));
    const emails = form.getAll("founderEmail").map((value) => String(value));
    for (let i = 0; i < names.length; i += 1) {
      const name = names[i]?.trim() ?? "";
      if (!name) continue;
      founders.push({ name, email: emails[i]?.trim() || "" });
    }
    const openRoles: Array<{ title: string; link: string }> = [];
    const titles = form.getAll("roleTitle").map((value) => String(value));
    const roleLinks = form.getAll("roleLink").map((value) => String(value));
    for (let i = 0; i < titles.length; i += 1) {
      const title = titles[i]?.trim() ?? "";
      const link = roleLinks[i]?.trim() ?? "";
      if (!title && !link) continue;
      openRoles.push({ title, link });
    }
    return StartupInput.parse({
      name: String(form.get("name") ?? ""),
      oneLiner: String(form.get("oneLiner") ?? ""),
      description: String(form.get("description") ?? ""),
      stage: String(form.get("stage") ?? ""),
      category: String(form.get("category") ?? ""),
      website: String(form.get("website") ?? ""),
      instagram: String(form.get("instagram") ?? ""),
      linkedin: String(form.get("linkedin") ?? ""),
      x: String(form.get("x") ?? ""),
      github: String(form.get("github") ?? ""),
      hiring: String(form.get("hiring") ?? "") === "on" || String(form.get("hiring") ?? "") === "true",
      careersUrl: String(form.get("careersUrl") ?? ""),
      contact: String(form.get("contact") ?? ""),
      founders,
      openRoles,
    });
  }
}

export class StartupApproval {
  static async canDecide(user: CampusUser | null): Promise<boolean> {
    return canApproveContent(user);
  }

  static canFeature(user: Pick<CampusUser, "role"> | null): boolean {
    return user?.role === "admin";
  }

  static async initialStatus(user: CampusUser): Promise<StartupApprovalStatus> {
    return (await StartupApproval.canDecide(user)) ? "approved" : "pending";
  }

  static nextStatus(action: string): StartupApprovalStatus | null {
    if (action === "approve") return "approved";
    if (action === "reject") return "rejected";
    return null;
  }

  static isPublic(startup: Pick<StartupRecord, "approval_status" | "deleted_at" | "hidden">): boolean {
    return startup.approval_status === "approved" && !startup.deleted_at && !startup.hidden;
  }

  static canView(
    startup: Pick<StartupRecord, "approval_status" | "deleted_at" | "hidden" | "submitter_id">,
    viewer: CampusUser | null,
    canDecide: boolean,
  ): boolean {
    if (StartupApproval.isPublic(startup)) return true;
    if (!viewer) return false;
    return viewer.id === startup.submitter_id || canDecide || viewer.role === "admin";
  }
}

export class StartupFounders {
  static profileHref(founder: StartupFounder, viewerId?: string | null): string | null {
    if (!founder.userId) return null;
    if (viewerId && founder.userId === viewerId) return "/profile";
    return `/people/${founder.userId}`;
  }

  static async resolve(
    founders: Array<{ name: string; email?: string }>,
    submitter: CampusUser,
  ): Promise<StartupFounder[]> {
    const resolved: StartupFounder[] = [];
    for (const founder of founders) {
      const email = (founder.email ?? "").trim().toLowerCase();
      let userId: string | null = null;
      if (email) {
        const rows = await sqlAs<{ id: string; name: string }>(
          { id: "system", role: "admin" },
          "select id, name from users where lower(email) = $1 limit 1",
          [email],
        );
        userId = rows[0]?.id ?? null;
      } else if (founder.name.trim().toLowerCase() === submitter.name.trim().toLowerCase()) {
        userId = submitter.id;
      }
      resolved.push({ name: founder.name.trim(), userId });
    }
    if (!resolved.some((founder) => founder.userId === submitter.id)) {
      resolved.unshift({ name: submitter.name, userId: submitter.id });
    }
    return resolved.slice(0, 8);
  }
}

export class StartupCatalog {
  static asJson(value: unknown): unknown {
    if (typeof value !== "string") return value;
    try {
      return JSON.parse(value) as unknown;
    } catch {
      return value;
    }
  }

  static parseFounders(value: unknown): StartupFounder[] {
    const parsed = StartupCatalog.asJson(value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => {
        if (!item || typeof item !== "object") return null;
        const row = item as { name?: unknown; userId?: unknown };
        const name = typeof row.name === "string" ? row.name : "";
        if (!name) return null;
        return { name, userId: typeof row.userId === "string" ? row.userId : null };
      })
      .filter((item): item is StartupFounder => Boolean(item));
  }

  static parseSocials(value: unknown): StartupSocials {
    const parsed = StartupCatalog.asJson(value);
    if (!parsed || typeof parsed !== "object") return {};
    const row = parsed as Record<string, unknown>;
    const socials: StartupSocials = {};
    for (const key of ["instagram", "linkedin", "x", "github"] as const) {
      if (typeof row[key] === "string" && row[key]) socials[key] = row[key] as string;
    }
    return socials;
  }

  static parseRoles(value: unknown): StartupRole[] {
    const parsed = StartupCatalog.asJson(value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => {
        if (!item || typeof item !== "object") return null;
        const row = item as { title?: unknown; link?: unknown };
        const title = typeof row.title === "string" ? row.title : "";
        const link = typeof row.link === "string" ? row.link : "";
        if (!title || !StartupLinks.isHttpUrl(link)) return null;
        return { title, link };
      })
      .filter((item): item is StartupRole => Boolean(item));
  }

  static hydrate(row: Record<string, unknown>): StartupRecord {
    return {
      ...(row as unknown as StartupRecord),
      founders: StartupCatalog.parseFounders(row.founders),
      socials: StartupCatalog.parseSocials(row.socials),
      open_roles: StartupCatalog.parseRoles(row.open_roles),
      hiring: Boolean(row.hiring),
      featured: Boolean(row.featured),
      careers_url: typeof row.careers_url === "string" ? row.careers_url : null,
      contact: typeof row.contact === "string" ? row.contact : "",
    };
  }

  static async list(filters: { q?: string; category?: string; stage?: string } = {}): Promise<StartupRecord[]> {
    const q = (filters.q ?? "").trim();
    const category = STARTUP_CATEGORIES.includes(filters.category as StartupCategory) ? filters.category! : "";
    const stage = STARTUP_STAGES.includes(filters.stage as StartupStage) ? filters.stage! : "";
    const rows = await sql<Record<string, unknown>>(
      `select * from startups
       where college_id = 'col-vgu' and approval_status = 'approved' and deleted_at is null and hidden = false
         and ($1 = '' or category = $1)
         and ($2 = '' or stage = $2)
         and ($3 = '' or name ilike $4 or one_liner ilike $4 or description ilike $4)
       order by featured desc, created_at desc`,
      [category, stage, q, `%${q}%`],
    );
    return rows.map((row) => StartupCatalog.hydrate(row));
  }

  static async get(id: string): Promise<StartupRecord | null> {
    const rows = await sqlAs<Record<string, unknown>>(
      { id: "system", role: "admin" },
      "select * from startups where id = $1 and deleted_at is null",
      [id],
    );
    return rows[0] ? StartupCatalog.hydrate(rows[0]) : null;
  }

  static async pending(): Promise<Array<StartupRecord & { submitter: string }>> {
    const rows = await sqlAs<Record<string, unknown>>(
      { id: "system", role: "admin" },
      `select s.*, u.name as submitter
       from startups s join users u on u.id = s.submitter_id
       where s.college_id = 'col-vgu' and s.approval_status = 'pending' and s.deleted_at is null and s.hidden = false
       order by s.created_at desc limit 20`,
    );
    return rows.map((row) => ({ ...StartupCatalog.hydrate(row), submitter: String(row.submitter ?? "") }));
  }

  static async forFounder(userId: string): Promise<StartupRecord[]> {
    const rows = await sql<Record<string, unknown>>(
      `select * from startups
       where college_id = 'col-vgu' and approval_status = 'approved' and deleted_at is null and hidden = false
         and founders @> $1::jsonb
       order by featured desc, created_at desc`,
      [JSON.stringify([{ userId }])],
    );
    return rows.map((row) => StartupCatalog.hydrate(row));
  }

  static logoUrl(startup: Pick<StartupRecord, "logo_upload_id">): string | null {
    return startup.logo_upload_id ? `/api/files/${startup.logo_upload_id}` : null;
  }
}
