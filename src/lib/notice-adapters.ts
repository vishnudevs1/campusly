export type HtmlListItem = { title: string; url: string; date?: string };

export function parseHtmlList(html: string, baseUrl: string): HtmlListItem[] {
  const items: HtmlListItem[] = [];
  const re = /<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    const href = match[1] ?? "";
    const title = (match[2] ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (!title || title.length < 4) continue;
    if (/login|sign[\s-]?in|dashboard|\/api\//i.test(href)) continue;
    items.push({ title, url: new URL(href, baseUrl).toString() });
  }
  return items;
}

export function parseRss(xml: string, baseUrl: string): HtmlListItem[] {
  const items: HtmlListItem[] = [];
  const blocks = xml.split(/<item[\s>]/i).slice(1);
  for (const block of blocks) {
    const title = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<!\[CDATA\[|\]\]>/g, "").trim() ?? "";
    const link = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i)?.[1]?.trim() ?? "";
    const date = block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i)?.[1]?.trim();
    if (title && link) items.push({ title, url: new URL(link, baseUrl).toString(), date });
  }
  return items;
}

export function parsePdfLinks(html: string, baseUrl: string): HtmlListItem[] {
  return parseHtmlList(html, baseUrl).filter((item) => /\.pdf($|\?)/i.test(item.url));
}

export function robotsAllows(robotsTxt: string, path: string) {
  const lines = robotsTxt.split(/\r?\n/).map((line) => line.replace(/#.*$/, "").trim());
  let inStar = false;
  const disallows: string[] = [];
  for (const line of lines) {
    const [rawKey, ...rest] = line.split(":");
    const key = rawKey?.trim().toLowerCase();
    const value = rest.join(":").trim();
    if (key === "user-agent") inStar = value === "*";
    if (inStar && key === "disallow" && value) disallows.push(value);
  }
  return !disallows.some((rule) => rule !== "/" && path.startsWith(rule)) && !disallows.includes("/");
}

export function isBlockedNoticeUrl(raw: string) {
  try {
    const url = new URL(raw);
    const path = `${url.pathname}${url.search}`.toLowerCase();
    if (url.protocol !== "http:" && url.protocol !== "https:") return true;
    if (/login|signin|sign-in|dashboard|\/api\/|\/admin|oauth|sso/.test(path)) return true;
    return false;
  } catch {
    return true;
  }
}
