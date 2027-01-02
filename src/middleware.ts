import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const LIMITS: Record<string, number> = {
  "/api/chat": 32_000,
  "/api/notes": 9_000_000,
  "/api/drop": 12_000_000,
  "/api/uploads": 9_000_000,
  "/api/lost-found": 9_000_000,
  "/api/startups": 3_000_000,
  "/api/auth": 4_000,
  "/api/admin": 40_000_000,
};

export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (request.method === "GET" || request.method === "HEAD") {
    const response = NextResponse.next();
    if (path.startsWith("/share") || path.startsWith("/e/")) {
      response.headers.set("cache-control", "public, s-maxage=3600, stale-while-revalidate=86400");
    } else if (path === "/startups/opengraph-image" || /^\/startups\/[^/]+\/opengraph-image$/.test(path)) {
      response.headers.set("cache-control", "public, s-maxage=3600, stale-while-revalidate=86400");
    } else if (path === "/startups" || path.startsWith("/startups/") || path.startsWith("/api/startups")) {
      response.headers.set("cache-control", "private, no-store");
      response.headers.set("vary", "Cookie");
    }
    return response;
  }
  const length = Number(request.headers.get("content-length") || 0);
  const cap = path.startsWith("/api/uploads/direct")
    ? 9_000_000
    : Object.entries(LIMITS).find(([prefix]) => path.startsWith(prefix))?.[1] ?? 64_000;
  if (length > cap) {
    return NextResponse.json({ error: "Request too large" }, { status: 413 });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/api/:path*", "/share/:path*", "/e/:path*", "/startups", "/startups/:path*"] };
