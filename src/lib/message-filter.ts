import { extractUrls, getLinkSafetyProvider, lookalikeHost, localSuspiciousUrl } from "./link-safety";
import { sqlAs } from "./db";

const admin = { id: "system", role: "admin" };

export type FilterVerdict = { ok: true } | { ok: false; reason: string };

export class MessageFilter {
  static normalize(text: string): string {
    return text.toLowerCase().replace(/\s+/g, " ").trim();
  }

  static keywordHit(text: string, patterns: string[]): string | null {
    const haystack = MessageFilter.normalize(text);
    for (const pattern of patterns) {
      const needle = MessageFilter.normalize(pattern);
      if (needle && haystack.includes(needle)) return pattern;
    }
    return null;
  }

  static hostnameOf(url: string): string {
    try {
      return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
    } catch {
      return "";
    }
  }

  static async patterns(circleId: string | null): Promise<string[]> {
    const rows = await sqlAs<{ pattern: string }>(
      admin,
      `select pattern from keyword_filters
       where circle_id is null or circle_id = $1`,
      [circleId],
    );
    return rows.map((row) => row.pattern);
  }

  static async inspect(text: string, circleId: string | null): Promise<FilterVerdict> {
    const hit = MessageFilter.keywordHit(text, await MessageFilter.patterns(circleId));
    if (hit) return { ok: false, reason: `Blocked by keyword filter: ${hit}` };

    const urls = extractUrls(text);
    if (urls.length === 0) return { ok: true };

    for (const url of urls) {
      const host = MessageFilter.hostnameOf(url);
      if (lookalikeHost(host)) return { ok: false, reason: "Link blocked: lookalike domain" };
      if (localSuspiciousUrl(url) === "invalid url") return { ok: false, reason: "Link blocked: invalid url" };
    }

    const remote = await getLinkSafetyProvider().checkUrls(urls);
    for (const url of urls) {
      if (remote.get(url)?.verdict === "blocked") {
        return { ok: false, reason: "Link blocked by Safe Browsing" };
      }
    }
    return { ok: true };
  }
}
