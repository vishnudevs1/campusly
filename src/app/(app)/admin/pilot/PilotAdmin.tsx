"use client";

import { useEffect, useState } from "react";

type Analytics = {
  month: string;
  signups: number;
  notes: number;
  waitlist: number;
  weeks: Array<{ week: string; signups: number; emails: string[] }>;
};

export function PilotAdmin() {
  const [month, setMonth] = useState("2027-01");
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [invites, setInvites] = useState<Array<{ email: string }>>([]);
  const [waitlist, setWaitlist] = useState<Array<{ email: string; created_at: string }>>([]);
  const [email, setEmail] = useState("");
  const [maxUses, setMaxUses] = useState("1");
  const [link, setLink] = useState<{ url: string; maxUses: number } | null>(null);

  async function load(nextMonth = month) {
    const res = await fetch(`/api/admin/pilot?month=${encodeURIComponent(nextMonth)}`);
    const data = (await res.json()) as {
      analytics?: Analytics;
      invites?: Array<{ email: string }>;
      waitlist?: Array<{ email: string; created_at: string }>;
    };
    setAnalytics(data.analytics ?? null);
    setInvites(data.invites ?? []);
    setWaitlist(data.waitlist ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function act(body: Record<string, unknown>) {
    const res = await fetch("/api/admin/pilot", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ reason: "Pilot admin", ...body }),
    });
    const data = (await res.json()) as { url?: string; maxUses?: number };
    if (data.url) setLink({ url: data.url, maxUses: data.maxUses ?? 1 });
    await load();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }} data-testid="pilot-admin">
      <label className="label">
        Month
        <input
          className="field"
          value={month}
          onChange={(event) => setMonth(event.target.value)}
          onBlur={() => void load(month)}
        />
      </label>
      {analytics ? (
        <section className="card">
          <strong>
            {analytics.month}: {analytics.signups} signups · {analytics.notes} notes · {analytics.waitlist} waitlist
          </strong>
          {analytics.weeks.map((week) => (
            <div key={week.week} className="caption" data-testid="pilot-week">
              Week of {week.week}: {week.signups} · {week.emails.join(", ") || "no signups"}
            </div>
          ))}
        </section>
      ) : null}
      <section className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <strong>Invite emails</strong>
        <input className="field" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="friend@vgu.ac.in" aria-label="Invite email" />
        <label className="label">
          Users allowed per link
          <input
            className="field"
            type="number"
            min={1}
            max={100}
            value={maxUses}
            onChange={(event) => setMaxUses(event.target.value)}
            style={{ marginTop: 6, maxWidth: 160 }}
          />
        </label>
        <div className="row">
          <button className="btn btn-secondary" type="button" onClick={() => void act({ action: "invite", email })}>
            Add invite
          </button>
          <button
            className="btn btn-secondary"
            type="button"
            onClick={() => void act({ action: "link", email: email || undefined, maxUses: Number(maxUses) || 1 })}
          >
            Generate invite link
          </button>
        </div>
        {link ? (
          <p className="caption">
            Invite link ({link.maxUses} {link.maxUses === 1 ? "user" : "users"}):{" "}
            <a href={link.url} target="_blank" rel="noreferrer" style={{ color: "var(--color-accent)" }}>
              {link.url}
            </a>
          </p>
        ) : null}
        {invites.map((item) => (
          <div key={item.email} className="space">
            <span>{item.email}</span>
            <button className="btn btn-ghost" type="button" onClick={() => void act({ action: "remove", email: item.email })}>
              Remove
            </button>
          </div>
        ))}
      </section>
      <section className="card">
        <strong>Waitlist</strong>
        {waitlist.map((item) => (
          <div key={item.email} className="caption">
            {item.email} · {item.created_at}
          </div>
        ))}
      </section>
    </div>
  );
}
