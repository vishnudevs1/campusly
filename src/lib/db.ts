import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import { getActor, type Actor } from "./actor";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
const published = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
const cache = globalThis as unknown as { dbPool?: pg.Pool; dbLocal?: Promise<PGlite>; launchSeeded?: Promise<void> };

async function applyActor(query: (text: string, params?: unknown[]) => Promise<unknown>, actor: Actor | null) {
  await query("select set_config('app.user_id', $1, true)", [actor?.id ?? ""]);
  await query("select set_config('app.role', $1, true)", [actor?.role ?? ""]);
}

async function resolveActor(
  queryRows: <T>(text: string, params?: unknown[]) => Promise<T[]>,
): Promise<Actor | null> {
  const current = getActor();
  if (current) return current;
  try {
    const { cookies, headers } = await import("next/headers");
    if (published) {
      const { getIdentity } = await import("../../cursor/identity");
      const identity = await getIdentity({ headers: await headers() });
      if (identity.verified && identity.kind === "person") {
        const rows = await queryRows<{ id: string; role: string }>(
          "select id, coalesce(role, 'student') as role from users where identity_sub = $1",
          [identity.sub],
        );
        if (rows[0]) return rows[0];
      }
    }
    const token = (await cookies()).get("campusly_session")?.value;
    if (!token) return null;
    const hash = createHash("sha256").update(token).digest("hex");
    const rows = await queryRows<{ id: string; role: string }>(
      `select u.id, coalesce(u.role, 'student') as role
       from sessions s join users u on u.id = s.user_id
       where s.token_hash = $1 and s.expires_at > now()`,
      [hash],
    );
    return rows[0] ?? null;
  } catch {
    return null;
  }
}

async function runQuery<T>(
  actor: Actor | null | undefined,
  text: string,
  params: unknown[],
): Promise<T[]> {
  if (databaseUrl !== "") {
    cache.dbPool ??= new pg.Pool({
      connectionString: databaseUrl,
      max: 8,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 5_000,
    });
    cache.launchSeeded ??= import("./launch-seed")
      .then(({ ensureLaunchSeed }) =>
        ensureLaunchSeed(async (seedText, seedParams = []) => {
          const client = await cache.dbPool!.connect();
          try {
            await client.query("begin");
            await applyActor((q, p) => client.query(q, p), { id: "system", role: "admin" });
            const rows = (await client.query(seedText, seedParams)).rows;
            await client.query("commit");
            return rows;
          } catch (error) {
            await client.query("rollback");
            throw error;
          } finally {
            client.release();
          }
        }),
      )
      .catch((error: unknown) => {
        cache.launchSeeded = undefined;
        throw error;
      });
    await cache.launchSeeded;
    const client = await cache.dbPool.connect();
    try {
      await client.query("begin");
      const resolved =
        actor === undefined
          ? await resolveActor(async (q, p) => (await client.query(q, p)).rows)
          : actor;
      await applyActor((q, p) => client.query(q, p), resolved);
      const rows = (await client.query(text, params)).rows as T[];
      await client.query("commit");
      return rows;
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  }
  const building =
    process.env.npm_lifecycle_event === "build" ||
    process.env.NEXT_PHASE === "phase-production-build";
  if (published && !building) {
    throw new Error(
      "DATABASE_URL is not set: declare the database in cursor-app.json and publish again",
    );
  }
  cache.dbLocal ??= startLocal().catch((error: unknown) => {
    cache.dbLocal = undefined;
    throw error;
  });
  const db = await cache.dbLocal;
  return db.transaction(async (tx) => {
    const resolved =
      actor === undefined
        ? await resolveActor(async (q, p) => (await tx.query(q, p)).rows as never)
        : actor;
    await applyActor((q, p) => tx.query(q, p), resolved);
    return (await tx.query<T>(text, params)).rows;
  });
}

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  return runQuery<T>(undefined, text, params);
}

export async function sqlAs<T = Record<string, unknown>>(
  actor: Actor | null,
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  return runQuery<T>(actor, text, params);
}

async function startLocal(): Promise<PGlite> {
  const dir = process.env.PGLITE_DIR?.trim();
  const db = new PGlite(dir || (process.env.NODE_ENV === "production" ? undefined : ".pglite"));
  try {
    await db.exec("create table if not exists schema_migrations (name text primary key)");
    const done = new Set(
      (await db.query<{ name: string }>("select name from schema_migrations")).rows.map(
        (r) => r.name,
      ),
    );
    const files = (await readdir("migrations").catch(() => [])).filter((f) =>
      f.endsWith(".sql"),
    ).sort();
    for (const file of files.filter((f) => !done.has(f))) {
      const migration = await readFile(`migrations/${file}`, "utf8");
      await db.transaction(async (tx) => {
        await tx.exec(migration);
        await tx.query("insert into schema_migrations (name) values ($1)", [file]);
      });
    }
    const { ensureLaunchSeed } = await import("./launch-seed");
    await ensureLaunchSeed(async (text, params = []) =>
      db.transaction(async (tx) => {
        await applyActor((q, p) => tx.query(q, p), { id: "system", role: "admin" });
        return (await tx.query(text, params)).rows as never;
      }),
    );
    return db;
  } catch (error) {
    await db.close().catch(() => undefined);
    throw error;
  }
}
