import autocannon from "autocannon";

const base = process.env.LOAD_BASE || process.env.TEST_BASE_URL || "http://127.0.0.1:3010";
const paths = [
  "/e/evt-unifest",
  "/share/events/evt-unifest",
  "/share/notes/note-dp-trees",
  "/share/snippets/snip-x402",
];
const total = Number(process.env.FEST_LOAD_REQUESTS || 20000);
const perPath = Math.ceil(total / paths.length);

async function warm(path) {
  const res = await fetch(`${base}${path}`, { headers: { accept: "text/html" } });
  if (!res.ok) throw new Error(`warm ${path} failed ${res.status}`);
  const cache = res.headers.get("cache-control") || "";
  if (!cache.includes("public")) throw new Error(`${path} missing public cache-control: ${cache}`);
  const html = await res.text();
  if (/Event thread|Message lounge|ChatPanel/i.test(html)) {
    throw new Error(`${path} includes chat markup for signed-out visitors`);
  }
  if (!/og:title/i.test(html)) throw new Error(`${path} missing Open Graph title`);
}

const results = [];
for (const path of paths) {
  await warm(path);
  const result = await autocannon({
    url: `${base}${path}`,
    connections: 200,
    amount: perPath,
    pipelining: 1,
    timeout: 30,
  });
  const row = {
    path,
    requests: result.requests.sent,
    latencyP99: result.latency.p99,
    errors: result.errors,
    timeouts: result.timeouts,
    non2xx: result.non2xx,
  };
  results.push(row);
  console.log(JSON.stringify(row));
  if (result.errors || result.timeouts || result.non2xx) {
    throw new Error(`fest load failed for ${path}`);
  }
  if (result.latency.p99 >= 800) {
    throw new Error(`fest load p99 ${result.latency.p99}ms for ${path}, expected under 800ms`);
  }
}

const sent = results.reduce((sum, row) => sum + row.requests, 0);
console.log(
  JSON.stringify({
    name: "fest-public-pages",
    targetVisitors: 20000,
    requests: sent,
    pages: results,
  }),
);
if (sent < 20000) throw new Error(`fest load sent ${sent} requests, expected 20000`);
