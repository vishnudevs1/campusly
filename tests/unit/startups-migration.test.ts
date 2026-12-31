import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";

async function applyMigrations(db: PGlite) {
  const files = (await readdir("migrations")).filter((file) => file.endsWith(".sql")).sort();
  for (const file of files) {
    await db.exec(await readFile(`migrations/${file}`, "utf8"));
  }
}

describe("startup migrations", () => {
  it("seeds demo startups when users exist and stays safe after a demo reset", async () => {
    const db = new PGlite();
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
});
