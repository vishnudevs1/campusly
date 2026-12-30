import { createHmac, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { signingKey } from "./signing-key";

export async function signUpload(id: string, expires: number): Promise<string> {
  return createHmac("sha256", await signingKey()).update(`${id}.${expires}`).digest("hex");
}

export async function verifyUpload(id: string, expires: number, token: string): Promise<boolean> {
  if (Date.now() > expires) return false;
  const expected = await signUpload(id, expires);
  const a = Buffer.from(expected);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function objectStoreConfigured(): boolean {
  return Boolean(process.env.OBJECT_STORE_BUCKET && process.env.OBJECT_STORE_ACCESS_KEY && process.env.OBJECT_STORE_SECRET_KEY);
}

export async function putLocalObject(key: string, bytes: Buffer) {
  const file = path.join(process.cwd(), ".uploads", key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, bytes);
}

export async function getLocalObject(key: string): Promise<Buffer | null> {
  try {
    return await readFile(path.join(process.cwd(), ".uploads", key));
  } catch {
    return null;
  }
}
