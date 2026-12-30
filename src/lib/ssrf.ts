import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const BLOCKED_HOSTS = new Set(["localhost", "metadata.google.internal"]);

function ipv4ToInt(ip: string): number {
  return ip.split(".").reduce((acc, part) => (acc << 8) + Number(part), 0) >>> 0;
}

function isPrivateIp(ip: string): boolean {
  if (ip === "::1" || ip === "0.0.0.0") return true;
  if (ip.startsWith("fe80:") || ip.startsWith("fc") || ip.startsWith("fd")) return true;
  if (!ip.includes(".")) return false;
  const n = ipv4ToInt(ip);
  const ranges: Array<[number, number]> = [
    [ipv4ToInt("0.0.0.0"), ipv4ToInt("0.255.255.255")],
    [ipv4ToInt("10.0.0.0"), ipv4ToInt("10.255.255.255")],
    [ipv4ToInt("127.0.0.0"), ipv4ToInt("127.255.255.255")],
    [ipv4ToInt("169.254.0.0"), ipv4ToInt("169.254.255.255")],
    [ipv4ToInt("172.16.0.0"), ipv4ToInt("172.31.255.255")],
    [ipv4ToInt("192.168.0.0"), ipv4ToInt("192.168.255.255")],
  ];
  return ranges.some(([a, b]) => n >= a && n <= b);
}

export async function assertPublicHttpUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("invalid url");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("unsupported scheme");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (BLOCKED_HOSTS.has(host) || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new Error("blocked host");
  }
  if (isIP(host)) {
    if (isPrivateIp(host)) throw new Error("private address");
    return url;
  }
  const records = await lookup(host, { all: true });
  if (records.length === 0) throw new Error("unresolved host");
  for (const record of records) {
    if (isPrivateIp(record.address)) throw new Error("private address");
  }
  return url;
}

export async function fetchPublic(
  raw: string,
  init: RequestInit & { maxBytes?: number } = {},
): Promise<{ url: string; status: number; headers: Headers; body: Buffer }> {
  const maxBytes = init.maxBytes ?? 512_000;
  let current = raw;
  for (let hop = 0; hop < 5; hop += 1) {
    const url = await assertPublicHttpUrl(current);
    const response = await fetch(url, {
      method: init.method ?? "GET",
      redirect: "manual",
      headers: init.headers,
      signal: AbortSignal.timeout(6000),
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error("redirect without location");
      current = new URL(location, url).toString();
      continue;
    }
    const buf = Buffer.from(await response.arrayBuffer());
    if (buf.length > maxBytes) throw new Error("response too large");
    return {
      url: url.toString(),
      status: response.status,
      headers: response.headers,
      body: buf,
    };
  }
  throw new Error("too many redirects");
}
