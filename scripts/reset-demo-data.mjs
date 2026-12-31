import pg from "pg";

if (process.env.CONFIRM_RESET !== "1") {
  console.error("Refusing to wipe data without CONFIRM_RESET=1.");
  process.exit(1);
}

const url = process.env.DATABASE_URL?.trim() ?? "";
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

const KEEP = new Set(["schema_migrations", "colleges"]);
const client = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED?.trim() || url });
await client.connect();
try {
  const { rows } = await client.query(
    "select tablename from pg_tables where schemaname = 'public' order by tablename",
  );
  const tables = rows.map((row) => row.tablename).filter((name) => !KEEP.has(name));
  if (tables.length === 0) {
    console.log("No application tables found.");
  } else {
    await client.query(
      `truncate table ${tables.map((name) => `"${name.replaceAll('"', '""')}"`).join(", ")} restart identity cascade`,
    );
    console.log(`Cleared ${tables.length} application tables. Kept ${[...KEEP].join(", ")}.`);
  }
} finally {
  await client.end();
}
