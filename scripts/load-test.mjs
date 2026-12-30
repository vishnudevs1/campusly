import autocannon from "autocannon";

const base = process.env.LOAD_BASE || "http://127.0.0.1:3000";
const cookie = process.env.LOAD_COOKIE || "";

async function run(name, opts) {
  const result = await autocannon({
    url: base,
    connections: opts.connections,
    duration: opts.duration ?? 8,
    pipelining: 1,
    headers: cookie ? { cookie } : undefined,
    ...opts,
  });
  console.log(
    JSON.stringify({
      name,
      connections: opts.connections,
      requests: result.requests.average,
      latencyP99: result.latency.p99,
      errors: result.errors,
      timeouts: result.timeouts,
      non2xx: result.non2xx,
    }),
  );
}

await run("feed", { url: `${base}/api/feed?limit=20`, connections: 50 });
await run("events", { url: `${base}/api/events/feed?limit=20`, connections: 50 });
await run("chat", { url: `${base}/api/chat/lounge-build?limit=40`, connections: 40 });
console.log("Target profile for fest/exam spikes: ~2000 concurrent users and ~200 chat connections per busy circle. This VM run uses a smaller sample; raise connections when running against published Postgres.");
