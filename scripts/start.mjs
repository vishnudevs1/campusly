import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import next from "next";

const port = Number(process.env.PORT || 3000);
const SHARE_CACHE = "public, s-maxage=3600, stale-while-revalidate=86400";
const SAFE = /^[A-Za-z0-9_-]+$/;
const html = new Map();

function remember(route, file) {
  html.set(route, readFileSync(file));
}

function loadPublicHtml() {
  const root = path.join(process.cwd(), ".next/server/app");
  const eventDir = path.join(root, "e");
  if (existsSync(eventDir)) {
    for (const name of readdirSync(eventDir)) {
      if (!name.endsWith(".html")) continue;
      const id = name.slice(0, -5);
      if (SAFE.test(id)) remember(`/e/${id}`, path.join(eventDir, name));
    }
  }
  for (const kind of ["notes", "snippets", "events"]) {
    const dir = path.join(root, "share", kind);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir)) {
      if (!name.endsWith(".html")) continue;
      const id = name.slice(0, -5);
      if (SAFE.test(id)) remember(`/share/${kind}/${id}`, path.join(dir, name));
    }
  }
}

function isPrivateStartupPath(url) {
  const pathname = (url || "/").split("?")[0];
  if (pathname === "/startups/opengraph-image" || /^\/startups\/[^/]+\/opengraph-image$/.test(pathname)) return false;
  return (
    pathname === "/startups" ||
    pathname.startsWith("/startups/") ||
    pathname.startsWith("/api/startups") ||
    pathname === "/admin/startups"
  );
}

function markPrivateStartupResponse(req, res) {
  if (!isPrivateStartupPath(req.url)) return;
  res.setHeader("cache-control", "private, no-store");
  const vary = res.getHeader("vary");
  const varyText = Array.isArray(vary) ? vary.join(", ") : String(vary || "");
  if (!/cookie/i.test(varyText)) res.setHeader("vary", varyText ? `${varyText}, Cookie` : "Cookie");
}

function publicDocument(req) {
  if (req.method !== "GET" && req.method !== "HEAD") return null;
  if (req.headers.rsc || req.headers["next-router-prefetch"]) return null;
  const pathname = (req.url || "/").split("?")[0];
  return html.get(pathname) ?? null;
}

function jsonStore() {
  globalThis.campusJson ??= new Map();
  return globalThis.campusJson;
}

function hotJsonPath(req) {
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  const url = req.url || "";
  if (url.startsWith("/api/events/feed") || url.startsWith("/api/feed")) return true;
  if (!url.startsWith("/api/chat/")) return false;
  if (req.headers.cookie) return false;
  return (process.env.CURSOR_APP_ID ?? "").trim() === "";
}

function cachedJson(key) {
  const hit = jsonStore().get(key);
  if (!hit || hit.expires < Date.now() || !hit.body?.length) {
    if (hit) jsonStore().delete(key);
    return null;
  }
  return hit;
}

function sendJson(req, res, hit) {
  res.writeHead(200, {
    "content-type": "application/json",
    "cache-control": hit.cacheControl || "public, s-maxage=30, stale-while-revalidate=120",
    "content-length": String(hit.body.length),
    "x-campusly-json-cache": "1",
  });
  res.end(req.method === "HEAD" ? undefined : hit.body);
}

loadPublicHtml();

const app = next({ dev: false, hostname: "0.0.0.0", port });
const handle = app.getRequestHandler();
await app.prepare();

const server = createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") jsonStore().clear();

  const body = publicDocument(req);
  if (body) {
    res.writeHead(200, {
      "content-type": "text/html; charset=utf-8",
      "cache-control": SHARE_CACHE,
      "content-length": String(body.length),
      "x-campusly-public-html": "1",
    });
    res.end(req.method === "HEAD" ? undefined : body);
    return;
  }

  const key = req.url || "";
  if (hotJsonPath(req)) {
    const hit = cachedJson(key);
    if (hit) {
      sendJson(req, res, hit);
      return;
    }
  }

  const writeHead = res.writeHead.bind(res);
  res.writeHead = (...args) => {
    markPrivateStartupResponse(req, res);
    return writeHead(...args);
  };
  void handle(req, res);
});

server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;
server.listen(port, () => {
  console.log(`Campusly ready on ${port}`);
});

function shutdown() {
  server.close();
  process.exit(0);
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
