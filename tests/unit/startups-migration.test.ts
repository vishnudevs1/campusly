import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { describe, expect, it } from "vitest";

async function applyMigrations(db: PGlite) {
  const files = (await readdir("migrations")).filter((file) => file.endsWith(".sql")).sort();
  for (const file of files) {
    await db.exec(await readFile(`migrations/${file}`, "utf8"));
  }
}

describe("startup migrations", () => {
  it("seeds demo startups when users exist and stays safe after a demo reset", async () => {
    const db = new PGlite({ extensions: { pg_trgm } });
    await applyMigrations(db);
    const seeded = await db.query<{ n: string }>("select count(*)::text as n from startups");
    expect(Number(seeded.rows[0]?.n ?? 0)).toBeGreaterThan(0);

    await db.exec("truncate table users cascade");
    await db.exec(await readFile("migrations/025_startups.sql", "utf8"));
    await db.exec(await readFile("migrations/026_startups_design.sql", "utf8"));
    const afterReset = await db.query<{ n: string }>("select count(*)::text as n from startups");
    expect(Number(afterReset.rows[0]?.n ?? 0)).toBe(0);
    await db.close();
  }, 60_000);

  it("leaves non-demo founded years empty and survives slug collisions", async () => {
    const db = new PGlite({ extensions: { pg_trgm } });
    const files = (await readdir("migrations")).filter((file) => file.endsWith(".sql")).sort();
    for (const file of files.filter((name) => name < "026_startups_design.sql")) {
      await db.exec(await readFile(`migrations/${file}`, "utf8"));
    }
    await db.exec(`
      insert into startups (
        id, college_id, submitter_id, name, one_liner, description, stage, category, contact, approval_status
      ) values
        ('startup-real-a', 'col-vgu', 'u-riya', 'Chai Route', 'Campus chai between blocks today.', 'Student chai run across academic blocks.', 'Live', 'Campus', 'riya.sharma@vgu.ac.in', 'approved'),
        ('startup-real-b', 'col-vgu', 'u-karan', 'chai-route', 'Another campus chai listing here.', 'A second listing whose name slug collides.', 'Idea', 'Campus', 'karan.jain@vgu.ac.in', 'approved'),
        ('startup-real-c', 'col-vgu', 'u-vishnu', 'KisanPulse', 'A real listing that already uses this name.', 'Submitted before the demo rename migration.', 'MVP', 'AgriTech', 'vishnu.kumar@vgu.ac.in', 'approved')
    `);
    await db.exec(await readFile("migrations/026_startups_design.sql", "utf8"));
    const years = await db.query<{ id: string; founded_year: number | null }>(
      "select id, founded_year from startups where id like 'startup-real-%' order by id",
    );
    expect(years.rows.every((row) => row.founded_year == null)).toBe(true);
    const slugs = await db.query<{ slug: string }>("select slug from startups");
    expect(new Set(slugs.rows.map((row) => row.slug)).size).toBe(slugs.rows.length);
    const demo = await db.query<{ slug: string }>("select slug from startups where id = 'startup-campuskart'");
    expect(demo.rows[0]?.slug).toBe("kisanpulse");
    await db.close();
  }, 60_000);
});
