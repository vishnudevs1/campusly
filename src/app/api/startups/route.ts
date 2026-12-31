import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { cacheInvalidate } from "@/lib/cache";
import { collegeIdOf } from "@/lib/college";
import { sql, sqlAs } from "@/lib/db";
import { checkLinksForUser } from "@/lib/link-safety";
import { writeAudit } from "@/lib/moderation";
import { clientIp, rateLimit, tooMany } from "@/lib/rate-limit";
import { StartupApproval, StartupCatalog, StartupFounders, StartupInput, StartupLinks } from "@/lib/startups";

const LOGO_MAX_BYTES = 2 * 1024 * 1024;

async function storeLogo(ownerId: string, file: File): Promise<string | NextResponse> {
  if (file.size > LOGO_MAX_BYTES) {
    return NextResponse.json({ error: "Logo must be under 2 MB" }, { status: 400 });
  }
  if (!file.type.startsWith("image/")) {
    return NextResponse.json({ error: "Logo must be an image" }, { status: 400 });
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

async function assertSafeLinks(user: { id: string; created_at: string }, urls: string[]) {
  const present = urls.filter(Boolean);
  if (present.length === 0) return null;
  const checks = await checkLinksForUser(user.id, new Date(user.created_at), present.join(" "));
  if (checks.some((check) => check.verdict === "blocked")) {
    return NextResponse.json({ error: "Link removed: flagged as spam" }, { status: 400 });
  }
  return null;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const items = await StartupCatalog.list({
    q: url.searchParams.get("q") ?? "",
    category: url.searchParams.get("category") ?? "",
    stage: url.searchParams.get("stage") ?? "",
  });
  return NextResponse.json(
    { items },
    { headers: { "cache-control": "public, s-maxage=30, stale-while-revalidate=120" } },
  );
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  if (!(await rateLimit(`startup:${user.id}`, 8, 60))) return tooMany();
  if (!(await rateLimit(`startup-ip:${clientIp(request)}`, 20, 60))) return tooMany();

  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const body = (await request.json()) as { action?: string; id?: string };
    if ((body.action === "approve" || body.action === "reject") && body.id) {
      if (!(await StartupApproval.canDecide(user))) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const approvalStatus = StartupApproval.nextStatus(body.action);
      const updated = await sqlAs<{ id: string }>(
        { id: user.id, role: "admin" },
        "update startups set approval_status = $2, featured = case when $2 = 'approved' then featured else false end where id = $1 and deleted_at is null returning id",
        [body.id, approvalStatus],
      );
      if (!updated.length) return NextResponse.json({ error: "Startup not found" }, { status: 404 });
      await writeAudit({
        actorId: user.id,
        action: body.action === "approve" ? "approve_startup" : "reject_startup",
        targetKind: "startup",
        targetId: body.id,
        reason: "Reviewed from the startups queue",
      });
      cacheInvalidate("startups:");
      revalidatePath("/startups");
      revalidatePath(`/startups/${body.id}`);
      return NextResponse.json({ ok: true, approvalStatus });
    }
    if ((body.action === "feature" || body.action === "unfeature") && body.id) {
      if (!StartupApproval.canFeature(user)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const startup = await StartupCatalog.get(body.id);
      if (!startup || !StartupApproval.isPublic(startup)) {
        return NextResponse.json({ error: "Startup not found" }, { status: 404 });
      }
      await sqlAs({ id: user.id, role: "admin" }, "update startups set featured = false where college_id = $1", [
        collegeIdOf(user),
      ]);
      if (body.action === "feature") {
        await sqlAs({ id: user.id, role: "admin" }, "update startups set featured = true where id = $1", [body.id]);
      }
      await writeAudit({
        actorId: user.id,
        action: body.action === "feature" ? "feature_startup" : "unfeature_startup",
        targetKind: "startup",
        targetId: body.id,
        reason: "Updated the featured startup slot",
      });
      cacheInvalidate("startups:");
      revalidatePath("/startups");
      revalidatePath(`/startups/${body.id}`);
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
  const httpLinks = [
    input.website,
    input.instagram,
    input.linkedin,
    input.x,
    input.github,
    input.hiring ? input.careersUrl : "",
    StartupLinks.isHttpUrl(input.contact) ? input.contact : "",
    ...input.openRoles.map((role) => role.link),
  ]
    .map((value) => StartupLinks.clean(value))
    .filter((value): value is string => Boolean(value));
  const blocked = await assertSafeLinks(user, httpLinks);
  if (blocked) return blocked;

  let logoId: string | null = null;
  const logo = form.get("logo");
  if (logo instanceof File && logo.size > 0) {
    const stored = await storeLogo(user.id, logo);
    if (stored instanceof NextResponse) return stored;
    logoId = stored;
  }

  const founders = await StartupFounders.resolve(input.founders, user);
  const socials = {
    instagram: StartupLinks.clean(input.instagram) ?? undefined,
    linkedin: StartupLinks.clean(input.linkedin) ?? undefined,
    x: StartupLinks.clean(input.x) ?? undefined,
    github: StartupLinks.clean(input.github) ?? undefined,
  };
  const hiring = Boolean(input.hiring);
  const id = `startup-${crypto.randomUUID()}`;
  const approvalStatus = await StartupApproval.initialStatus(user);
  await sql(
    `insert into startups (
       id, college_id, submitter_id, name, one_liner, description, stage, category,
       website, socials, founders, hiring, careers_url, contact, open_roles,
       logo_upload_id, featured, approval_status
     ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,$12,$13,$14,$15::jsonb,$16,false,$17)`,
    [
      id,
      collegeIdOf(user),
      user.id,
      input.name,
      input.oneLiner,
      input.description ?? "",
      input.stage,
      input.category,
      StartupLinks.clean(input.website),
      JSON.stringify(socials),
      JSON.stringify(founders),
      hiring,
      hiring ? StartupLinks.clean(input.careersUrl) : null,
      input.contact.trim(),
      JSON.stringify(hiring ? input.openRoles : []),
      logoId,
      approvalStatus,
    ],
  );
  cacheInvalidate("startups:");
  revalidatePath("/startups");
  return NextResponse.json({ id, approvalStatus });
}
