import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

function run(command, args, env = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit", env: { ...process.env, ...env } });
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${command} ${args.join(" ")} failed`))));
  });
}

async function waitFor(url) {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status === 307 || res.status === 302) return;
    } catch {
      /* retry */
    }
    await sleep(500);
  }
  throw new Error(`server did not start at ${url}`);
}

await run("npx", ["tsc", "--noEmit"]);
await run("npx", ["eslint"]);
await run("npx", ["vitest", "run", "tests/unit"]);
const localSigningKey = process.env.UPLOAD_SIGNING_KEY || "verify-local-upload-signing-key";
await run("npm", ["run", "build"], { DATABASE_URL: "", UPLOAD_SIGNING_KEY: localSigningKey });

const port = "3010";
const server = spawn("node", ["scripts/start.mjs"], {
  stdio: "inherit",
  env: {
    ...process.env,
    DATABASE_URL: "",
    PORT: port,
    APP_STAGE: process.env.APP_STAGE || "pilot",
    UPLOAD_SIGNING_KEY: localSigningKey,
  },
});

try {
  await waitFor(`http://127.0.0.1:${port}/api/feed?limit=1`);
  await run("npx", ["vitest", "run", "tests/api"], { TEST_BASE_URL: `http://127.0.0.1:${port}` });
  await run("npx", ["playwright", "test"], { TEST_BASE_URL: `http://127.0.0.1:${port}` });
  await run("node", ["scripts/fest-load.mjs"], { TEST_BASE_URL: `http://127.0.0.1:${port}` });
} finally {
  server.kill("SIGTERM");
}
