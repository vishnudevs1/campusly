// Replays the endpoint SQL from scripts/perf-queries.json under the app's RLS
// settings and prints EXPLAIN (ANALYZE, BUFFERS) timings. Point BENCH_URL at a
// seeded database (see docs/performance-audit.md) as a non-superuser role with
// the app.user_id / app.role settings applied, exactly like production.
import pg from "pg";
import { readFile } from "node:fs/promises";

const url = process.env.BENCH_URL || process.env.DATABASE_URL || "postgres://localhost:5432/campusly";

const queries = JSON.parse(await readFile(process.env.BENCH_QUERIES || new URL("./perf-queries.json", import.meta.url)), "utf8");
const client = new pg.Client({ connectionString: url });
await client.connect();

for (const q of queries) {
  await client.query("begin");
  if (process.env.BENCH_ROLE) await client.query(`set local role ${process.env.BENCH_ROLE}`);
  await client.query("select set_config('app.user_id', $1, true), set_config('app.role', $2, true)", [q.actor ?? "u1", q.role ?? "student"]);
  const res = await client.query({ text: `explain (analyze, buffers, format json) ${q.sql}`, values: q.params ?? [] });
  await client.query("rollback");
  const plan = res.rows[0]["QUERY PLAN"][0];
  const nodes = [];
  const walk = (n) => { nodes.push(`${n["Node Type"]}${n["Index Name"] ? ":" + n["Index Name"] : ""}${n["Relation Name"] ? ":" + n["Relation Name"] : ""} rows=${Math.round(n["Actual Rows"] ?? 0)}`); (n.Plans ?? []).forEach(walk); };
  walk(plan.Plan);
  console.log(`\n## ${q.name}`);
  console.log(`  execution_ms=${plan["Execution Time"].toFixed(2)} planning_ms=${plan["Planning Time"].toFixed(2)}`);
  for (const n of nodes.slice(0, 14)) console.log(`   - ${n}`);
}
await client.end();
