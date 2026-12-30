export const SESSION_TTL_SEC = 60 * 60 * 24 * 180;
export const SESSION_SLIDE_AFTER_MS = 12 * 60 * 60 * 1000;

export function sessionExpiry(now = Date.now()): Date {
  return new Date(now + SESSION_TTL_SEC * 1000);
}

export function shouldSlideSession(lastSeenAt: Date | string, now = Date.now()): boolean {
  const seen = new Date(lastSeenAt).getTime();
  if (Number.isNaN(seen)) return true;
  return now - seen >= SESSION_SLIDE_AFTER_MS;
}

export function hashToken(token: string): string {
  return token;
}
