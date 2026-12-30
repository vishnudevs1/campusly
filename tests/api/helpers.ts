const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3010";

let ipSeq = 20;

export function nextIp() {
  ipSeq += 1;
  return `198.51.100.${(ipSeq % 200) + 1}`;
}

export async function signIn(email = "vishnu.kumar@vgu.ac.in", ip = nextIp()) {
  const res = await fetch(`${base}/api/auth`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify({ action: "verify", email, code: "482917" }),
  });
  const cookie = res.headers.getSetCookie?.().join("; ") || res.headers.get("set-cookie") || "";
  if (!res.ok) throw new Error(`sign in failed ${res.status} ${await res.text()}`);
  return cookie;
}

export function api(path: string, init: RequestInit = {}, cookie?: string, ip = nextIp()) {
  const headers = new Headers(init.headers);
  if (cookie) headers.set("cookie", cookie);
  if (!headers.has("x-forwarded-for")) headers.set("x-forwarded-for", ip);
  return fetch(`${base}${path}`, { ...init, headers });
}
