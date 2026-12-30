import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { sqlAs } from "./db";

async function calendarKey() {
  const fromEnv = process.env.CALENDAR_TOKEN_KEY?.trim() || process.env.UPLOAD_SIGNING_KEY?.trim();
  if (fromEnv) return createHash("sha256").update(fromEnv).digest();
  const existing = await sqlAs<{ value: string }>(
    { id: "system", role: "admin" },
    "select value from app_secrets where name = 'calendar_token_key'",
  );
  if (existing[0]) return createHash("sha256").update(existing[0].value).digest();
  const value = randomBytes(32).toString("hex");
  await sqlAs(
    { id: "system", role: "admin" },
    `insert into app_secrets (name, value) values ('calendar_token_key', $1) on conflict (name) do nothing`,
    [value],
  );
  const stored = await sqlAs<{ value: string }>(
    { id: "system", role: "admin" },
    "select value from app_secrets where name = 'calendar_token_key'",
  );
  return createHash("sha256").update(stored[0]?.value || value).digest();
}

export async function encryptSecret(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", await calendarKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}.${tag.toString("base64")}.${enc.toString("base64")}`;
}

export async function decryptSecret(payload: string) {
  const [ivB64, tagB64, dataB64] = payload.split(".");
  if (!ivB64 || !tagB64 || !dataB64) throw new Error("Invalid secret payload");
  const decipher = createDecipheriv("aes-256-gcm", await calendarKey(), Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]).toString("utf8");
}
