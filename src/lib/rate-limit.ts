import { sql } from "./db";

export async function rateLimit(key: string, limit: number, windowSec: number): Promise<boolean> {
  const rows = await sql<{ count: number }>(
    `insert into rate_buckets (key, count, reset_at)
     values ($1, 1, now() + ($2 || ' seconds')::interval)
     on conflict (key) do update set
       count = case when rate_buckets.reset_at < now() then 1 else rate_buckets.count + 1 end,
       reset_at = case when rate_buckets.reset_at < now() then now() + ($2 || ' seconds')::interval else rate_buckets.reset_at end
     returning count`,
    [key, String(windowSec)],
  );
  return (rows[0]?.count ?? 1) <= limit;
}

export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export function tooMany() {
  return Response.json({ error: "Too many requests" }, { status: 429 });
}
