import { readFile } from "node:fs/promises";
import { sql } from "./db";
import { fetchPublic } from "./ssrf";

export type LinkVerdict = "safe" | "suspicious" | "blocked";

export type LinkCheck = {
  url: string;
  expandedUrl: string;
  verdict: LinkVerdict;
  reason?: string;
  preview?: { title: string; description: string; image: string | null };
};

export interface LinkSafetyProvider {
  checkUrls(urls: string[]): Promise<Map<string, { verdict: LinkVerdict; reason?: string }>>;
}

const SHORTENERS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "ow.ly",
  "is.gd",
  "buff.ly",
  "cutt.ly",
  "rb.gy",
  "shorturl.at",
  "tiny.cc",
  "rebrand.ly",
  "lnkd.in",
  "trib.al",
]);

const PROTECTED = [
  "google.com",
  "whatsapp.com",
  "github.com",
  "unstop.com",
  "razorpay.com",
  "vgu.ac.in",
  "klipy.com",
  "campusly.app",
];

const ALLOW = new Set([
  "unstop.com",
  "vgu.ac.in",
  "github.com",
  "base.org",
  "postman.com",
  "razorpay.com",
  "flipkart.com",
]);

let blocklist: Set<string> | null = null;

async function loadBlocklist(): Promise<Set<string>> {
  if (blocklist) return blocklist;
  const text = await readFile("data/blocklist.txt", "utf8");
  blocklist = new Set(
    text
      .split("\n")
      .map((line) => line.trim().toLowerCase())
      .filter((line) => line && !line.startsWith("#")),
  );
  return blocklist;
}

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

function levenshtein(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const dp = Array.from({ length: rows }, () => Array<number>(cols).fill(0));
  for (let i = 0; i < rows; i += 1) dp[i][0] = i;
  for (let j = 0; j < cols; j += 1) dp[0][j] = j;
  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

export function lookalikeHost(host: string): boolean {
  return lookalike(host);
}

export function localSuspiciousUrl(url: string): string | null {
  return localSuspicious(url);
}

export function isShortenerHost(host: string): boolean {
  return SHORTENERS.has(host.replace(/^www\./, "").toLowerCase());
}

function lookalike(host: string): boolean {
  const base = host.split(".").slice(-2).join(".");
  for (const brand of PROTECTED) {
    if (host === brand || host.endsWith(`.${brand}`)) return false;
    if (base !== brand && levenshtein(base, brand) > 0 && levenshtein(base, brand) <= 2) {
      return true;
    }
    if (host.includes(brand.replace(".", "-")) || host.includes(brand.replace(".", ""))) {
      if (!host.endsWith(brand)) return true;
    }
  }
  return false;
}

function localSuspicious(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.username || parsed.password) return "credentials in url";
    if (/^\d+\.\d+\.\d+\.\d+$/.test(parsed.hostname)) return "raw ip host";
    if (parsed.hostname.startsWith("xn--") || parsed.hostname.includes(".xn--")) {
      return "punycode host";
    }
    if ((parsed.hostname.match(/-/g) ?? []).length >= 4) return "unusual host";
    return null;
  } catch {
    return "invalid url";
  }
}

export async function expandShortLink(url: string): Promise<string> {
  return expandShort(url);
}

async function expandShort(url: string): Promise<string> {
  const host = hostnameOf(url);
  if (!SHORTENERS.has(host)) return url;
  try {
    const result = await fetchPublic(url, { method: "GET", maxBytes: 64_000 });
    return result.url;
  } catch {
    return url;
  }
}

class LocalBlocklistProvider implements LinkSafetyProvider {
  async checkUrls(urls: string[]) {
    const list = await loadBlocklist();
    const out = new Map<string, { verdict: LinkVerdict; reason?: string }>();
    for (const url of urls) {
      const host = hostnameOf(url);
      if (ALLOW.has(host) || [...ALLOW].some((d) => host.endsWith(`.${d}`))) {
        out.set(url, { verdict: "safe" });
        continue;
      }
      const parts = host.split(".");
      let blocked = false;
      for (let i = 0; i < parts.length - 1; i += 1) {
        if (list.has(parts.slice(i).join("."))) {
          blocked = true;
          break;
        }
      }
      out.set(url, blocked ? { verdict: "blocked", reason: "blocklist" } : { verdict: "safe" });
    }
    return out;
  }
}

class SafeBrowsingProvider implements LinkSafetyProvider {
  constructor(private readonly apiKey: string) {}

  async checkUrls(urls: string[]) {
    const out = new Map<string, { verdict: LinkVerdict; reason?: string }>();
    for (let i = 0; i < urls.length; i += 500) {
      const batch = urls.slice(i, i + 500);
      const response = await fetch(
        `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(this.apiKey)}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            client: { clientId: "campusly", clientVersion: "1.0.0" },
            threatInfo: {
              threatTypes: [
                "MALWARE",
                "SOCIAL_ENGINEERING",
                "UNWANTED_SOFTWARE",
                "POTENTIALLY_HARMFUL_APPLICATION",
              ],
              platformTypes: ["ANY_PLATFORM"],
              threatEntryTypes: ["URL"],
              threatEntries: batch.map((url) => ({ url })),
            },
          }),
          signal: AbortSignal.timeout(8000),
        },
      );
      if (!response.ok) {
        const fallback = await new LocalBlocklistProvider().checkUrls(batch);
        for (const [url, verdict] of fallback) out.set(url, verdict);
        continue;
      }
      const data = (await response.json()) as {
        matches?: Array<{ threat?: { url?: string } }>;
      };
      const flagged = new Set(
        (data.matches ?? []).map((m) => m.threat?.url).filter((u): u is string => Boolean(u)),
      );
      for (const url of batch) {
        out.set(
          url,
          flagged.has(url) ? { verdict: "blocked", reason: "safe-browsing" } : { verdict: "safe" },
        );
      }
    }
    return out;
  }
}

export function getLinkSafetyProvider(): LinkSafetyProvider {
  const key = process.env.GOOGLE_SAFE_BROWSING_API_KEY?.trim() ?? "";
  if (key) return new SafeBrowsingProvider(key);
  return new LocalBlocklistProvider();
}

export function extractUrls(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s<>"']+/gi) ?? [];
  return [...new Set(matches.map((m) => m.replace(/[),.;]+$/, "")))];
}

async function fetchPreview(url: string): Promise<LinkCheck["preview"]> {
  try {
    const result = await fetchPublic(url, { maxBytes: 400_000 });
    const html = result.body.toString("utf8");
    const title =
      html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i)?.[1] ??
      html.match(/<title[^>]*>([^<]+)/i)?.[1] ??
      hostnameOf(url);
    const description =
      html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)/i)?.[1] ??
      html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)/i)?.[1] ??
      "";
    const image =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)/i)?.[1] ?? null;
    return {
      title: title.trim().slice(0, 140),
      description: description.trim().slice(0, 240),
      image,
    };
  } catch {
    return { title: hostnameOf(url), description: "", image: null };
  }
}

export async function checkLinksForUser(
  userId: string,
  createdAt: Date,
  text: string,
): Promise<LinkCheck[]> {
  const urls = extractUrls(text);
  if (urls.length === 0) return [];

  const ageMs = Date.now() - createdAt.getTime();
  const young = ageMs < 7 * 24 * 60 * 60 * 1000;
  if (young) {
    const recent = await sql<{ n: string }>(
      "select count(*)::text as n from link_posts where user_id = $1 and created_at > now() - interval '1 hour'",
      [userId],
    );
    if (Number(recent[0]?.n ?? 0) + urls.length > 3) {
      return urls.map((url) => ({
        url,
        expandedUrl: url,
        verdict: "blocked" as const,
        reason: "new-account rate limit",
      }));
    }
  }

  const expanded = await Promise.all(urls.map(async (url) => ({ url, expandedUrl: await expandShort(url) })));
  const provider = getLinkSafetyProvider();
  const remote = await provider.checkUrls(expanded.map((e) => e.expandedUrl));
  const checks: LinkCheck[] = [];

  for (const item of expanded) {
    const host = hostnameOf(item.expandedUrl);
    let verdict: LinkVerdict = remote.get(item.expandedUrl)?.verdict ?? "safe";
    let reason = remote.get(item.expandedUrl)?.reason;
    if (lookalike(host)) {
      verdict = "blocked";
      reason = "lookalike domain";
    } else if (verdict !== "blocked") {
      const suspicious = localSuspicious(item.expandedUrl);
      if (suspicious) {
        verdict = "suspicious";
        reason = suspicious;
      }
    }
    const check: LinkCheck = { url: item.url, expandedUrl: item.expandedUrl, verdict, reason };
    if (verdict === "safe") {
      check.preview = await fetchPreview(item.expandedUrl);
    }
    checks.push(check);
    await sql("insert into link_posts (id, user_id, url) values ($1, $2, $3)", [
      crypto.randomUUID(),
      userId,
      item.expandedUrl,
    ]);
  }
  return checks;
}

export function rewriteBlockedLinks(text: string, checks: LinkCheck[]): string {
  let next = text;
  for (const check of checks) {
    if (check.verdict === "blocked") {
      next = next.split(check.url).join("Link removed: flagged as spam");
    }
  }
  return next;
}
