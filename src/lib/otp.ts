import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { APP_NAME } from "@/brand";
import { DEMO_OTP } from "@/brand";
import { sql } from "./db";
import { appStage } from "./stage";

const OTP_TTL_MINUTES = 10;
const MAX_ATTEMPTS = 5;

export function emailOtpConfigured() {
  return Boolean(process.env.RESEND_API_KEY?.trim() && process.env.AUTH_EMAIL_FROM?.trim());
}

function codeHash(email: string, code: string) {
  return createHash("sha256").update(`${email}:${code}`).digest("hex");
}

async function sendOtpEmail(email: string, code: string) {
  const apiKey = process.env.RESEND_API_KEY?.trim() ?? "";
  const from = process.env.AUTH_EMAIL_FROM?.trim() ?? "";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      from,
      to: [email],
      subject: `Your ${APP_NAME} verification code`,
      text: `Your ${APP_NAME} verification code is ${code}. It expires in ${OTP_TTL_MINUTES} minutes.`,
      html: `<p>Your ${APP_NAME} verification code is <strong>${code}</strong>.</p><p>It expires in ${OTP_TTL_MINUTES} minutes.</p>`,
    }),
  });
  if (!response.ok) throw new Error(`Email delivery failed (${response.status})`);
}

export async function issueOtp(email: string): Promise<{ demo: boolean }> {
  if (!emailOtpConfigured()) {
    if (appStage() === "launch") throw new Error("Email sign-in is not configured");
    return { demo: true };
  }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await sql(
    `insert into auth_otp_codes (email, code_hash, expires_at, attempts, created_at)
     values ($1, $2, now() + interval '${OTP_TTL_MINUTES} minutes', 0, now())
     on conflict (email) do update set
       code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0, created_at = now()`,
    [email, codeHash(email, code)],
  );
  await sendOtpEmail(email, code);
  return { demo: false };
}

export async function verifyOtp(email: string, code: string): Promise<boolean> {
  if (!emailOtpConfigured()) return code === DEMO_OTP;
  if (!/^\d{6}$/.test(code)) return false;
  const rows = await sql<{ code_hash: string; expires_at: string; attempts: number }>(
    "select code_hash, expires_at, attempts from auth_otp_codes where email = $1",
    [email],
  );
  const row = rows[0];
  if (!row) return false;
  if (new Date(row.expires_at).getTime() <= Date.now() || row.attempts >= MAX_ATTEMPTS) {
    await sql("delete from auth_otp_codes where email = $1", [email]);
    return false;
  }
  const expected = Buffer.from(row.code_hash);
  const actual = Buffer.from(codeHash(email, code));
  const ok = expected.length === actual.length && timingSafeEqual(expected, actual);
  if (!ok) {
    await sql("update auth_otp_codes set attempts = attempts + 1 where email = $1", [email]);
    return false;
  }
  await sql("delete from auth_otp_codes where email = $1", [email]);
  return true;
}
