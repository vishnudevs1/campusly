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

function inviteEmailHtml(code: string) {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#F4F1EA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#171614;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">Your ${APP_NAME} invite is ready — here is your code.</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F1EA;padding:32px 16px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border:1px solid #E7E2D8;border-radius:24px;overflow:hidden;">
          <tr><td style="padding:36px 36px 0;">
            <div style="display:inline-block;padding:6px 12px;border-radius:999px;background:#FFE9DF;color:#C2410C;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;">You're invited</div>
            <h1 style="margin:20px 0 0;font-size:30px;line-height:36px;letter-spacing:-0.03em;font-weight:800;color:#171614;">Congratulations —<br>you're in. 🎉</h1>
            <p style="margin:16px 0 0;font-size:15px;line-height:24px;color:#57534E;">You've been invited to ${APP_NAME} — your batch's home for notes, PYQs, events, and the people who make campus worth it.</p>
          </td></tr>
          <tr><td style="padding:28px 36px 0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FAF8F4;border:1px solid #E7E2D8;border-radius:16px;">
              <tr><td align="center" style="padding:22px 16px;">
                <div style="font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#7C766E;">Your invite code</div>
                <div style="margin-top:10px;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:34px;line-height:40px;font-weight:700;letter-spacing:0.22em;color:#171614;">${code}</div>
              </td></tr>
            </table>
            <p style="margin:18px 0 0;font-size:14px;line-height:22px;color:#57534E;">Enter this code on the invite page to claim your spot. It expires in ${OTP_TTL_MINUTES} minutes.</p>
          </td></tr>
          <tr><td style="padding:28px 36px 34px;">
            <div style="height:1px;background:#E7E2D8;"></div>
            <p style="margin:18px 0 0;font-size:13px;line-height:20px;color:#7C766E;">See you inside,<br><strong style="color:#171614;">The ${APP_NAME} team</strong></p>
          </td></tr>
        </table>
        <p style="margin:18px auto 0;max-width:480px;font-size:12px;line-height:18px;color:#8A847B;text-align:center;">This invite is for VGU students. If you weren't expecting this, you can safely ignore this email.</p>
      </td></tr>
    </table>
  </body>
</html>`;
}

async function sendOtpEmail(email: string, code: string, invited = false) {
  const apiKey = process.env.RESEND_API_KEY?.trim() ?? "";
  const from = process.env.AUTH_EMAIL_FROM?.trim() ?? "";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      from,
      to: [email],
      subject: invited ? `🎉 Your ${APP_NAME} invitation has arrived` : `Your ${APP_NAME} verification code`,
      text: invited
        ? `Congratulations — you're invited to ${APP_NAME}! 🎉\n\nYou've been invited to join your batch's home for notes, PYQs, events, and campus life.\n\nYour invite code: ${code}\n\nEnter it on your invite page to claim your spot. It expires in ${OTP_TTL_MINUTES} minutes.\n\nWelcome aboard,\nThe ${APP_NAME} team`
        : `Your ${APP_NAME} verification code is ${code}. It expires in ${OTP_TTL_MINUTES} minutes.`,
      html: invited
        ? inviteEmailHtml(code)
        : `<p>Your ${APP_NAME} verification code is <strong>${code}</strong>.</p><p>It expires in ${OTP_TTL_MINUTES} minutes.</p>`,
    }),
  });
  if (!response.ok) throw new Error(`Email delivery failed (${response.status})`);
}

export async function issueOtp(email: string, options: { invited?: boolean } = {}): Promise<{ demo: boolean }> {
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
  await sendOtpEmail(email, code, options.invited);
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
