import { googleCalendarSyncEnabled } from "./flags";
import { decryptSecret, encryptSecret } from "./secret-box";
import { sqlAs } from "./db";
import { enqueue } from "./jobs";

export const CALENDAR_APP_SCOPE = "https://www.googleapis.com/auth/calendar.app.created";
export const CALENDAR_EVENTS_SCOPE = "https://www.googleapis.com/auth/calendar.events";

type GoogleFetch = typeof fetch;
let googleFetch: GoogleFetch = fetch;

export function setGoogleFetch(fn: GoogleFetch | null) {
  googleFetch = fn ?? fetch;
}

export function googleOAuthConfigured() {
  return Boolean(process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() && process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim());
}

export function googleAuthUrl(redirectUri: string, state: string, scope = CALENDAR_APP_SCOPE) {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_OAUTH_CLIENT_ID || "",
    redirect_uri: redirectUri,
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    scope,
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

async function googleJson(url: string, init: RequestInit) {
  const res = await googleFetch(url, init);
  const text = await res.text();
  let body: Record<string, unknown> = {};
  try {
    body = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    body = { raw: text };
  }
  return { res, body };
}

export async function exchangeGoogleCode(code: string, redirectUri: string) {
  const { res, body } = await googleJson("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_OAUTH_CLIENT_ID || "",
      client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET || "",
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!res.ok) throw new Error(`Google token exchange failed (${res.status})`);
  return body as { access_token?: string; refresh_token?: string; scope?: string };
}

async function refreshAccessToken(refreshToken: string) {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() || "";
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim() || "";
  if (!clientId || !clientSecret) {
    const error = new Error("reauth") as Error & { status: number };
    error.status = 401;
    throw error;
  }
  const { res, body } = await googleJson("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
    }),
  });
  if (res.status === 401 || res.status === 400) {
    const error = new Error("reauth") as Error & { status: number };
    error.status = 401;
    throw error;
  }
  if (!res.ok) {
    const error = new Error(`Google refresh failed (${res.status})`) as Error & { status: number };
    error.status = res.status;
    throw error;
  }
  return String(body.access_token || "");
}

async function createCampuslyCalendar(accessToken: string, scope: string) {
  const created = await googleJson("https://www.googleapis.com/calendar/v3/calendars", {
    method: "POST",
    headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
    body: JSON.stringify({ summary: "Campusly", timeZone: "Asia/Kolkata" }),
  });
  if (created.res.ok && created.body.id) return { calendarId: String(created.body.id), scope };
  if (scope === CALENDAR_APP_SCOPE) {
    return { calendarId: "", scope: CALENDAR_EVENTS_SCOPE, needsFallback: true as const };
  }
  throw new Error(`Could not create Campusly calendar (${created.res.status})`);
}

export async function saveGoogleConnection(userId: string, refreshToken: string, accessToken: string, scope: string) {
  let calendar = await createCampuslyCalendar(accessToken, scope || CALENDAR_APP_SCOPE);
  if ("needsFallback" in calendar && calendar.needsFallback) {
    calendar = { calendarId: "primary", scope: CALENDAR_EVENTS_SCOPE };
  }
  await sqlAs(
    { id: "system", role: "admin" },
    `insert into google_calendar_accounts (user_id, refresh_token_enc, calendar_id, scope, needs_reauth)
     values ($1, $2, $3, $4, false)
     on conflict (user_id) do update set
       refresh_token_enc = excluded.refresh_token_enc,
       calendar_id = excluded.calendar_id,
       scope = excluded.scope,
       needs_reauth = false,
       connected_at = now()`,
    [userId, await encryptSecret(refreshToken), calendar.calendarId, calendar.scope],
  );
  await enqueueUserCalendarSync(userId);
}

export async function disconnectGoogleCalendar(userId: string) {
  const rows = await sqlAs<{ refresh_token_enc: string }>(
    { id: "system", role: "admin" },
    "select refresh_token_enc from google_calendar_accounts where user_id = $1",
    [userId],
  );
  if (rows[0]) {
    try {
      const token = await decryptSecret(rows[0].refresh_token_enc);
      await googleFetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST" });
    } catch {
      /* still drop local state */
    }
  }
  await sqlAs({ id: "system", role: "admin" }, "delete from google_calendar_events where user_id = $1", [userId]);
  await sqlAs({ id: "system", role: "admin" }, "delete from google_calendar_accounts where user_id = $1", [userId]);
}

export async function googleCalendarStatus(userId: string) {
  const rows = await sqlAs<{ calendar_id: string | null; needs_reauth: boolean; scope: string }>(
    { id: "system", role: "admin" },
    "select calendar_id, needs_reauth, scope from google_calendar_accounts where user_id = $1",
    [userId],
  );
  return {
    enabled: googleCalendarSyncEnabled(),
    configured: googleOAuthConfigured(),
    connected: Boolean(rows[0]),
    needsReauth: Boolean(rows[0]?.needs_reauth),
    scope: rows[0]?.scope ?? null,
  };
}

export async function syncedIds(userId: string, sourceKind: string) {
  const rows = await sqlAs<{ source_id: string }>(
    { id: "system", role: "admin" },
    `select source_id from google_calendar_events
     where user_id = $1 and source_kind = $2 and google_event_id is not null`,
    [userId, sourceKind],
  );
  return new Set(rows.map((row) => row.source_id));
}

export async function enqueueCalendarSync(
  userId: string,
  sourceKind: "reminder" | "event" | "deadline",
  sourceId: string,
  action: "upsert" | "delete",
) {
  if (!googleCalendarSyncEnabled()) return null;
  const account = await sqlAs<{ user_id: string }>(
    { id: "system", role: "admin" },
    "select user_id from google_calendar_accounts where user_id = $1 and needs_reauth = false",
    [userId],
  );
  if (!account[0]) return null;
  return enqueue("calendar-sync", { userId, sourceKind, sourceId, action });
}

async function enqueueUserCalendarSync(userId: string) {
  const reminders = await sqlAs<{ id: string }>(
    { id: "system", role: "admin" },
    "select id from planner_items where user_id = $1",
    [userId],
  );
  for (const row of reminders) await enqueueCalendarSync(userId, "reminder", row.id, "upsert");
  const events = await sqlAs<{ event_id: string }>(
    { id: "system", role: "admin" },
    "select event_id from rsvps where user_id = $1 and status = 'going'",
    [userId],
  );
  for (const row of events) await enqueueCalendarSync(userId, "event", row.event_id, "upsert");
  const deadlines = await sqlAs<{ deadline_id: string }>(
    { id: "system", role: "admin" },
    "select deadline_id from deadline_pins where user_id = $1",
    [userId],
  );
  for (const row of deadlines) await enqueueCalendarSync(userId, "deadline", row.deadline_id, "upsert");
}

async function loadSource(userId: string, sourceKind: string, sourceId: string) {
  if (sourceKind === "reminder") {
    const rows = await sqlAs<{ id: string; title: string; starts_at: string; notes: string }>(
      { id: "system", role: "admin" },
      "select id, title, starts_at, notes from planner_items where id = $1 and user_id = $2",
      [sourceId, userId],
    );
    return rows[0] ? { title: rows[0].title, starts_at: rows[0].starts_at, notes: rows[0].notes } : null;
  }
  if (sourceKind === "event") {
    const rows = await sqlAs<{ title: string; starts_at: string; description: string; place: string }>(
      { id: "system", role: "admin" },
      `select e.title, e.starts_at, e.description, e.place from events e
       join rsvps r on r.event_id = e.id and r.user_id = $2 and r.status = 'going'
       where e.id = $1`,
      [sourceId, userId],
    );
    return rows[0]
      ? { title: rows[0].title, starts_at: rows[0].starts_at, notes: `${rows[0].place}\n${rows[0].description}` }
      : null;
  }
  const rows = await sqlAs<{ title: string; due_at: string; subject: string | null }>(
    { id: "system", role: "admin" },
    `select d.title, d.due_at, d.subject from deadlines d
     join deadline_pins p on p.deadline_id = d.id and p.user_id = $2
     where d.id = $1`,
    [sourceId, userId],
  );
  return rows[0] ? { title: rows[0].title, starts_at: rows[0].due_at, notes: rows[0].subject || "Pinned deadline" } : null;
}

export async function runCalendarSync(payload: {
  userId: string;
  sourceKind: string;
  sourceId: string;
  action: string;
}) {
  if (!googleCalendarSyncEnabled()) return;
  const accounts = await sqlAs<{ refresh_token_enc: string; calendar_id: string | null; needs_reauth: boolean }>(
    { id: "system", role: "admin" },
    "select refresh_token_enc, calendar_id, needs_reauth from google_calendar_accounts where user_id = $1",
    [payload.userId],
  );
  const account = accounts[0];
  if (!account || account.needs_reauth) return;
  let access = "";
  try {
    access = await refreshAccessToken(await decryptSecret(account.refresh_token_enc));
  } catch (error) {
    if ((error as { status?: number }).status === 401) {
      await sqlAs(
        { id: "system", role: "admin" },
        "update google_calendar_accounts set needs_reauth = true where user_id = $1",
        [payload.userId],
      );
      return;
    }
    throw error;
  }
  const calendarId = encodeURIComponent(account.calendar_id || "primary");
  const existing = await sqlAs<{ google_event_id: string | null }>(
    { id: "system", role: "admin" },
    `select google_event_id from google_calendar_events
     where user_id = $1 and source_kind = $2 and source_id = $3`,
    [payload.userId, payload.sourceKind, payload.sourceId],
  );
  const googleId = existing[0]?.google_event_id;
  if (payload.action === "delete" || !(await loadSource(payload.userId, payload.sourceKind, payload.sourceId))) {
    if (googleId) {
      const del = await googleFetch(
        `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(googleId)}`,
        { method: "DELETE", headers: { authorization: `Bearer ${access}` } },
      );
      if (del.status === 401) {
        await sqlAs(
          { id: "system", role: "admin" },
          "update google_calendar_accounts set needs_reauth = true where user_id = $1",
          [payload.userId],
        );
        return;
      }
      if (del.status >= 500) throw new Error(`Google delete failed (${del.status})`);
    }
    await sqlAs(
      { id: "system", role: "admin" },
      `delete from google_calendar_events where user_id = $1 and source_kind = $2 and source_id = $3`,
      [payload.userId, payload.sourceKind, payload.sourceId],
    );
    return;
  }
  const source = await loadSource(payload.userId, payload.sourceKind, payload.sourceId);
  if (!source) return;
  const start = new Date(source.starts_at);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const body = {
    summary: source.title,
    description: source.notes,
    start: { dateTime: start.toISOString(), timeZone: "Asia/Kolkata" },
    end: { dateTime: end.toISOString(), timeZone: "Asia/Kolkata" },
    extendedProperties: { private: { campuslyId: `${payload.sourceKind}:${payload.sourceId}` } },
  };
  const url = googleId
    ? `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(googleId)}`
    : `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events`;
  const saved = await googleJson(url, {
    method: googleId ? "PATCH" : "POST",
    headers: { authorization: `Bearer ${access}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (saved.res.status === 401) {
    await sqlAs(
      { id: "system", role: "admin" },
      "update google_calendar_accounts set needs_reauth = true where user_id = $1",
      [payload.userId],
    );
    return;
  }
  if (saved.res.status >= 500) throw new Error(`Google upsert failed (${saved.res.status})`);
  if (!saved.res.ok) throw new Error(`Google upsert failed (${saved.res.status})`);
  await sqlAs(
    { id: "system", role: "admin" },
    `insert into google_calendar_events (user_id, source_kind, source_id, google_event_id, synced_at)
     values ($1, $2, $3, $4, now())
     on conflict (user_id, source_kind, source_id)
     do update set google_event_id = excluded.google_event_id, synced_at = now()`,
    [payload.userId, payload.sourceKind, payload.sourceId, String(saved.body.id || googleId || "")],
  );
}
