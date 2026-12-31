import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { cacheInvalidate } from "@/lib/cache";
import { collegeIdOf } from "@/lib/college";
import { sql, sqlAs } from "@/lib/db";
import { checkLinksForUser } from "@/lib/link-safety";
import { writeAudit } from "@/lib/moderation";
import { clientIp, rateLimit, tooMany } from "@/lib/rate-limit";
import {
  StartupApproval,
  StartupCatalog,
  StartupInput,
  StartupLinks,
  StartupMembers,
} from "@/lib/startups";

const LOGO_MAX_BYTES = 2 * 1024 * 1024;

async function storeLogo(ownerId: string, file: File): Promise<string | NextResponse> {
  if (file.size > LOGO_MAX_BYTES) {
    return NextResponse.json({ error: "Logo file exceeds 2 MB" }, { status: 400 });
  }
  if (!file.type.startsWith("image/")) {
    return NextResponse.json({ error: "Logo must be a PNG or SVG image" }, { status: 400 });
  }
  const id = crypto.randomUUID();
  const bytes = Buffer.from(await file.arrayBuffer());
  await sql(
    `insert into uploads (id, owner_id, mime, file_name, bytes, size, kind)
     values ($1, $2, $3, $4, $5, $6, 'startup-logo')`,
    [id, ownerId, file.type, file.name, bytes, file.size],
  );
  return id;
}

async function writeMembers(startupId: string, founders: string, user: { id: string; name: string }) {
  await sql("delete from startup_members where startup_id = $1", [startupId]);
  const members = StartupMembers.parseFounders(founders, user as never);
  for (const [index, member] of members.entries()) {
    await sql(
      `insert into startup_members (id, startup_id, user_id, name, role, batch, is_founder, sort_order)
       values ($1,$2,$3,$4,'Co-founder',$5,true,$6)`,
      [`sm-${crypto.randomUUID()}`, startupId, member.userId, member.name, member.batch, index],
    );
  }
}

async function writeRoles(
  startupId: string,
  roles: Array<{ title: string; commitment?: string; compensation?: string; applyUrlOrEmail: string }>,
) {
  await sql("delete from startup_roles where startup_id = $1", [startupId]);
  for (const [index, role] of roles.entries()) {
    await sql(
      `insert into startup_roles (id, startup_id, title, commitment, compensation, apply_url_or_email, is_open, sort_order)
       values ($1,$2,$3,$4,$5,$6,true,$7)`,
      [`sr-${crypto.randomUUID()}`, startupId, role.title, role.commitment ?? "", role.compensation ?? "", role.applyUrlOrEmail, index],
    );
  }
}

export async function GET(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const url = new URL(request.url);
  const items = await StartupCatalog.list(
    {
      q: url.searchParams.get("q") ?? "",
      category: url.searchParams.get("category") ?? "",
      stage: url.searchParams.get("stage") ?? "",
      hiring: url.searchParams.get("hiring") === "1",
    },
    user.id,
  );
  return NextResponse.json(
    { items },
    { headers: { "cache-control": "private, no-store", vary: "Cookie" } },
  );
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  if (!(await rateLimit(`startup:${user.id}`, 12, 60))) return tooMany();
  if (!(await rateLimit(`startup-ip:${clientIp(request)}`, 24, 60))) return tooMany();

  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const body = (await request.json()) as { action?: string; id?: string; note?: string };
    if (body.action === "follow" || body.action === "unfollow") {
      if (!body.id) return NextResponse.json({ error: "Startup required" }, { status: 400 });
      const startup = await StartupCatalog.get(body.id, user.id);
      if (!startup || !StartupApproval.isPublic(startup)) {
        return NextResponse.json({ error: "Startup not found" }, { status: 404 });
      }
      if (body.action === "follow") {
        const inserted = await sql<{ startup_id: string }>(
          `insert into startup_follows (startup_id, user_id) values ($1, $2)
           on conflict do nothing
           returning startup_id`,
          [startup.id, user.id],
        );
        if (inserted[0]) {
          await sqlAs(
            { id: "system", role: "admin" },
            "update startups set followers_count = followers_count + 1 where id = $1",
            [startup.id],
          );
        }
      } else {
        const deleted = await sql<{ startup_id: string }>(
          "delete from startup_follows where startup_id = $1 and user_id = $2 returning startup_id",
          [startup.id, user.id],
        );
        if (deleted[0]) {
          await sqlAs(
            { id: "system", role: "admin" },
            "update startups set followers_count = greatest(followers_count - 1, 0) where id = $1",
            [startup.id],
          );
        }
      }
      const count = await sqlAs<{ followers_count: number }>(
        { id: "system", role: "admin" },
        "select followers_count from startups where id = $1",
        [startup.id],
      );
      const followers = Number(count[0]?.followers_count ?? 0);
      const followingRows = await sql<{ user_id: string }>(
        "select user_id from startup_follows where startup_id = $1 and user_id = $2",
        [startup.id, user.id],
      );
      revalidatePath("/startups");
      revalidatePath(StartupCatalog.href(startup));
      return NextResponse.json({ ok: true, following: Boolean(followingRows[0]), followersCount: followers });
    }

    if (!StartupApproval.canReview(user)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if ((body.action === "approve" || body.action === "reject" || body.action === "request_changes") && body.id) {
      const status = StartupApproval.nextStatus(body.action);
      const note = (body.note ?? "").trim();
      if (body.action === "request_changes" && !note) {
        return NextResponse.json({ error: "Add a reviewer note before requesting changes" }, { status: 400 });
      }
      const updated = await sqlAs<{ id: string; slug: string }>(
        { id: user.id, role: "admin" },
        `update startups
         set approval_status = $2,
             reviewer_note = $3,
             featured = case when $2 = 'approved' then featured else false end
         where id = $1 and deleted_at is null
         returning id, slug`,
        [body.id, status, note || null],
      );
      if (!updated[0]) return NextResponse.json({ error: "Startup not found" }, { status: 404 });
      await writeAudit({
        actorId: user.id,
        action: `${body.action}_startup`,
        targetKind: "startup",
        targetId: body.id,
        reason: note || "Reviewed from the startups queue",
      });
      cacheInvalidate("startups:");
      revalidatePath("/startups");
      revalidatePath("/admin/startups");
      return NextResponse.json({ ok: true, approvalStatus: status });
    }
    if ((body.action === "feature" || body.action === "unfeature") && body.id) {
      const startup = await StartupCatalog.get(body.id);
      if (!startup || !StartupApproval.isPublic(startup)) {
        return NextResponse.json({ error: "Startup not found" }, { status: 404 });
      }
      await sqlAs({ id: user.id, role: "admin" }, "update startups set featured = false where college_id = $1", [
        collegeIdOf(user),
      ]);
      if (body.action === "feature") {
        await sqlAs({ id: user.id, role: "admin" }, "update startups set featured = true where id = $1", [startup.id]);
      }
      await writeAudit({
        actorId: user.id,
        action: body.action === "feature" ? "feature_startup" : "unfeature_startup",
        targetKind: "startup",
        targetId: startup.id,
        reason: body.action === "feature" ? "Featured from the startups queue" : "Unfeatured from the startups queue",
      });
      revalidatePath("/startups");
      revalidatePath("/admin/startups");
      return NextResponse.json({ ok: true, featured: body.action === "feature" });
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }

  const form = await request.formData();
  const parsed = StartupInput.fromForm(form);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the startup details" }, { status: 400 });
  }
  const input = parsed.data;
  const httpLinks = [input.website, StartupLinks.isHttpUrl(input.contact) ? input.contact : "", ...input.openRoles.map((role) => (StartupLinks.isHttpUrl(role.applyUrlOrEmail) ? role.applyUrlOrEmail : ""))]
    .map((value) => StartupLinks.clean(value))
    .filter((value): value is string => Boolean(value));
  if (httpLinks.length > 0) {
    const checks = await checkLinksForUser(user.id, new Date(user.created_at), httpLinks.join(" "));
    if (checks.some((check) => check.verdict === "blocked")) {
      return NextResponse.json({ error: "Link removed: flagged as spam" }, { status: 400 });
    }
  }

  let logoId: string | null = null;
  const logo = form.get("logo");
  if (logo instanceof File && logo.size > 0) {
    const stored = await storeLogo(user.id, logo);
    if (stored instanceof NextResponse) return stored;
    logoId = stored;
  }

  const editId = String(form.get("id") ?? "");
  if (editId) {
    const existing = await StartupCatalog.get(editId, user.id);
    if (!existing || !StartupApproval.canEdit(existing, user)) {
      return NextResponse.json({ error: "You can only edit your own pending startup" }, { status: 403 });
    }
    const slug = await StartupCatalog.uniqueSlug(input.name, existing.id);
    await sql(
      `update startups set
         name = $2, slug = $3, one_liner = $4, description = $5, stage = $6, category = $7,
         website = $8, contact = $9, contact_email = $10, hiring = $11, careers_url = $12,
         founded_year = $13, logo_upload_id = coalesce($14, logo_upload_id),
         approval_status = 'pending', reviewer_note = null
       where id = $1`,
      [
        existing.id,
        input.name,
        slug,
        input.oneLiner,
        input.description,
        input.stage,
        input.category,
        StartupLinks.clean(input.website) ?? (StartupLinks.isHttpUrl(input.contact) ? input.contact.trim() : null),
        input.contact.trim(),
        StartupLinks.isEmail(input.contact) ? input.contact.trim() : null,
        Boolean(input.hiring),
        input.openRoles[0]?.applyUrlOrEmail ?? null,
        input.foundedYear ?? new Date().getFullYear(),
        logoId,
      ],
    );
    await writeMembers(existing.id, input.founders, user);
    await writeRoles(existing.id, input.openRoles);
    revalidatePath("/startups");
    return NextResponse.json({ id: existing.id, slug, approvalStatus: "pending" });
  }

  const id = `startup-${crypto.randomUUID()}`;
  const slug = await StartupCatalog.uniqueSlug(input.name);
  await sql(
    `insert into startups (
       id, slug, college_id, submitter_id, name, one_liner, description, stage, category,
       website, contact, contact_email, hiring, careers_url, founded_year, logo_upload_id,
       featured, approval_status, followers_count
     ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,false,'pending',0)`,
    [
      id,
      slug,
      collegeIdOf(user),
      user.id,
      input.name,
      input.oneLiner,
      input.description,
      input.stage,
      input.category,
      StartupLinks.clean(input.website) ?? (StartupLinks.isHttpUrl(input.contact) ? input.contact.trim() : null),
      input.contact.trim(),
      StartupLinks.isEmail(input.contact) ? input.contact.trim() : null,
      Boolean(input.hiring),
      input.openRoles[0]?.applyUrlOrEmail ?? null,
      input.foundedYear ?? new Date().getFullYear(),
      logoId,
    ],
  );
  await writeMembers(id, input.founders, user);
  await writeRoles(id, input.openRoles);
  await sql(
    `insert into startup_updates (id, startup_id, happened_on, body) values ($1, $2, current_date, $3)`,
    [`su-${crypto.randomUUID()}`, id, "Submitted for Campusly admin review"],
  );
  revalidatePath("/startups");
  return NextResponse.json({ id, slug, approvalStatus: "pending" });
}
