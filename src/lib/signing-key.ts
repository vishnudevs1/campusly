import { randomBytes } from "node:crypto";
import { sqlAs } from "./db";
import { appStage } from "./stage";

let cached: string | null = null;

export function uploadSigningFallbackAllowed() {
  return process.env.NODE_ENV !== "production" || appStage() === "preview";
}

export function uploadSigningRequired() {
  return !uploadSigningFallbackAllowed();
}

export function uploadSigningReady() {
  if (process.env.UPLOAD_SIGNING_KEY?.trim()) return true;
  return uploadSigningFallbackAllowed();
}

export async function signingKey() {
  const fromEnv = process.env.UPLOAD_SIGNING_KEY?.trim();
  if (fromEnv) return fromEnv;
  if (!uploadSigningFallbackAllowed()) {
    throw new Error("UPLOAD_SIGNING_KEY is required in production unless APP_STAGE=preview");
  }
  if (cached) return cached;
  const existing = await sqlAs<{ value: string }>(
    { id: "system", role: "admin" },
    "select value from app_secrets where name = 'upload_signing_key'",
  );
  if (existing[0]?.value) {
    cached = existing[0].value;
    return cached;
  }
  const value = randomBytes(32).toString("hex");
  await sqlAs(
    { id: "system", role: "admin" },
    `insert into app_secrets (name, value) values ('upload_signing_key', $1) on conflict (name) do nothing`,
    [value],
  );
  const stored = await sqlAs<{ value: string }>(
    { id: "system", role: "admin" },
    "select value from app_secrets where name = 'upload_signing_key'",
  );
  cached = stored[0]?.value || value;
  return cached;
}
