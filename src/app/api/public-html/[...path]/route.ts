import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const SHARE_CACHE = "public, s-maxage=3600, stale-while-revalidate=86400";
const SAFE = /^[A-Za-z0-9_-]+$/;

const memory = globalThis as unknown as { publicHtml?: Map<string, string> };

function cache() {
  memory.publicHtml ??= new Map();
  return memory.publicHtml;
}

function fileFor(parts: string[]) {
  if (parts.length === 2 && parts[0] === "e" && SAFE.test(parts[1] ?? "")) {
    return path.join(process.cwd(), ".next/server/app/e", `${parts[1]}.html`);
  }
  if (
    parts.length === 3 &&
    parts[0] === "share" &&
    (parts[1] === "notes" || parts[1] === "snippets" || parts[1] === "events") &&
    SAFE.test(parts[2] ?? "")
  ) {
    return path.join(process.cwd(), ".next/server/app/share", parts[1], `${parts[2]}.html`);
  }
  return null;
}

export async function GET(_request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await context.params;
  const file = fileFor(parts);
  if (!file) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const key = parts.join("/");
  let html = cache().get(key);
  if (!html) {
    try {
      html = await readFile(file, "utf8");
    } catch {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    cache().set(key, html);
  }
  return new NextResponse(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": SHARE_CACHE,
      "x-campusly-public-html": "1",
    },
  });
}
