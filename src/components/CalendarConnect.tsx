"use client";

import { useEffect, useState } from "react";

type Status = {
  enabled: boolean;
  configured: boolean;
  connected: boolean;
  needsReauth: boolean;
  promptDismissed?: boolean;
};

export function CalendarConnect({ compact = false }: { compact?: boolean }) {
  const [status, setStatus] = useState<Status | null>(null);

  async function load() {
    const res = await fetch("/api/google-calendar");
    if (res.ok) setStatus((await res.json()) as Status);
  }

  useEffect(() => {
    void load();
  }, []);

  if (!status) return null;

  return (
    <section className="card" data-testid="calendar-connect" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div className="eyebrow">Calendar</div>
      <p className="caption muted">
        Subscribe with the private .ics feed or download a file. That is the main path until Google Calendar connect is
        turned on.
      </p>
      {status.enabled ? (
        <>
          {status.needsReauth ? (
            <p className="alert" data-testid="calendar-reauth">
              Google Calendar needs you to sign in again.
            </p>
          ) : null}
          {status.connected && !status.needsReauth ? (
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() =>
                void fetch("/api/google-calendar", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({ action: "disconnect" }),
                }).then(() => load())
              }
            >
              Disconnect Google Calendar
            </button>
          ) : (
            <button
              className="btn btn-primary"
              type="button"
              onClick={() =>
                void fetch("/api/google-calendar", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({ action: "connect" }),
                })
                  .then((res) => res.json())
                  .then((data: { url?: string; error?: string }) => {
                    if (data.url) window.location.href = data.url;
                  })
              }
            >
              Connect Google Calendar
            </button>
          )}
        </>
      ) : compact ? null : (
        <p className="caption">Google Calendar sync is off for this pilot.</p>
      )}
    </section>
  );
}

export function CalendarWeekPrompt() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    void fetch("/api/google-calendar")
      .then((res) => res.json())
      .then((data: Status) => {
        if (data.enabled && !data.connected && !data.promptDismissed) setShow(true);
      })
      .catch(() => undefined);
  }, []);
  if (!show) return null;
  return (
    <section className="card" data-testid="calendar-week-prompt">
      <strong>Keep My week on Google Calendar?</strong>
      <p className="caption muted">Optional. You can also subscribe with the .ics feed.</p>
      <div className="row">
        <CalendarConnect compact />
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() =>
            void fetch("/api/google-calendar", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ action: "dismiss" }),
            }).then(() => setShow(false))
          }
        >
          Not now
        </button>
      </div>
    </section>
  );
}
