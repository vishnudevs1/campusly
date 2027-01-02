import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { describe, expect, it } from "vitest";

async function migrated() {
  const db = new PGlite({ extensions: { pg_trgm } });
  const files = (await readdir("migrations")).filter((file) => file.endsWith(".sql")).sort();
  for (const file of files) {
    await db.exec(await readFile(`migrations/${file}`, "utf8"));
  }
  await db.exec("insert into users (id, email, name, initials) values ('u-search', 's@vgu.ac.in', 'Searcher', 'SE') on conflict do nothing");
  return db;
}

describe("public search projection", () => {
  it("mirrors only rows that are visible to everyone", async () => {
    const db = await migrated();
    await db.exec(`
      insert into notes (id, author_id, title, body, visibility) values
        ('n-pub', 'u-search', 'Knapsack notes', 'greedy proof', 'everyone'),
        ('n-circle', 'u-search', 'Knapsack secret', 'circle only', 'circle'),
        ('n-hidden', 'u-search', 'Knapsack hidden', 'hidden body', 'everyone');
      update notes set hidden = true where id = 'n-hidden';
    `);
    const ids = (await db.query<{ id: string }>("select id from public_search where kind = 'note' order by id")).rows.map(
      (row) => row.id,
    );
    expect(ids).toContain("n-pub");
    expect(ids).not.toContain("n-circle");
    expect(ids).not.toContain("n-hidden");

    await db.exec("update notes set visibility = 'circle' where id = 'n-pub'");
    expect((await db.query("select 1 from public_search where id = 'n-pub'")).rows).toHaveLength(0);

    await db.exec("update notes set visibility = 'everyone' where id = 'n-pub'");
    await db.exec("delete from notes where id = 'n-pub'");
    expect((await db.query("select 1 from public_search where id = 'n-pub'")).rows).toHaveLength(0);
    await db.close();
  });

  it("matches substrings in titles and bodies of public rows", async () => {
    const db = await migrated();
    await db.exec(`
      insert into notes (id, author_id, title, body, visibility) values
        ('n-knap', 'u-search', 'Knapsack dynamic programming', 'optimal substructure', 'everyone');
    `);
    const hits = await db.query<{ id: string }>(
      `select id from public_search
       where kind = 'note' and (title ilike $1 or body ilike $1)`,
      ["%knapsack%"],
    );
    expect(hits.rows.map((row) => row.id)).toContain("n-knap");
    await db.close();
  });

  it("keeps approved events and public snippets searchable", async () => {
    const db = await migrated();
    await db.exec(`
      insert into events (id, author_id, title, starts_at, place, campus, category, approval_status) values
        ('e-pub', 'u-search', 'Hackathon kickoff', now(), 'Main Hall', 'VGU', 'Tech', 'approved'),
        ('e-pending', 'u-search', 'Hackathon draft', now(), 'Main Hall', 'VGU', 'Tech', 'pending');
      insert into snippets (id, author_id, title, language, code, visibility) values
        ('s-pub', 'u-search', 'Hackathon helper', 'ts', 'export const x = 1', 'everyone');
    `);
    const events = await db.query<{ id: string }>(
      "select id from public_search where kind = 'event' and title ilike $1 order by starts_at, id",
      ["%hackathon%"],
    );
    expect(events.rows.map((row) => row.id)).toContain("e-pub");
    expect(events.rows.map((row) => row.id)).not.toContain("e-pending");
    const snippets = await db.query<{ id: string }>(
      "select id from public_search where kind = 'snippet' and (title ilike $1 or body ilike $1)",
      ["%hackathon%"],
    );
    expect(snippets.rows.map((row) => row.id)).toContain("s-pub");
    await db.exec("update events set approval_status = 'rejected' where id = 'e-pub'");
    expect((await db.query("select 1 from public_search where kind = 'event' and id = 'e-pub'")).rows).toHaveLength(0);
    await db.close();
  });
});
