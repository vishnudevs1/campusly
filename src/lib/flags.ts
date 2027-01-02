export function lostFoundEnabled() {
  return process.env.LOST_FOUND_ENABLED !== "0";
}

export function plannerEnabled() {
  return process.env.PLANNER_ENABLED !== "0";
}

export function noticeBotEnabled() {
  return process.env.NOTICE_BOT !== "0";
}

export function noticeEmailIngestEnabled() {
  const value = (process.env.NOTICE_EMAIL_INGEST ?? "").trim().toLowerCase();
  return value === "1" || value === "true" || value === "on";
}

export function whatsappEventIngestEnabled() {
  const value = (process.env.WHATSAPP_EVENT_INGEST ?? "").trim().toLowerCase();
  return value === "1" || value === "true" || value === "on";
}

/** Google Calendar OAuth sync stays off until verification is approved. ICS is the primary path. */
export function googleCalendarSyncEnabled() {
  const value = (process.env.GOOGLE_CALENDAR_SYNC ?? "").trim().toLowerCase();
  return value === "1" || value === "true" || value === "on";
}
