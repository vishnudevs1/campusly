"use client";

import { useEffect, useState, type FormEvent } from "react";

type Entry = { email: string; created_at: string };

export function ModeratorWhitelist() {
  const [items, setItems] = useState<Entry[]>([]);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch("/api/admin/moderation?tab=moderators");
    if (!res.ok) return;
    const data = (await res.json()) as { items?: Entry[] };
    setItems(data.items ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function request(body: Record<string, unknown>) {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/moderation", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...body, reason: "Moderator whitelist" }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setMessage(data.error ?? "Could not update the whitelist");
        return false;
      }
      await load();
      return true;
    } catch {
      setMessage("Could not reach the server. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    if (await request({ action: "whitelist_moderator", email })) setEmail("");
  }

  return (
    <article className="card" data-testid="moderator-whitelist" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div>
        <div className="eyebrow">Main admin only</div>
        <strong>Moderator whitelist</strong>
        <p className="caption muted">Whitelisted emails become moderators when they sign in and can approve events and news.</p>
      </div>
      <form className="row" onSubmit={(event) => void add(event)}>
        <input
          className="field"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="moderator@example.com"
          aria-label="Moderator email"
          required
          style={{ flex: 1, minWidth: 200 }}
        />
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? "Adding…" : "Whitelist email"}
        </button>
      </form>
      {items.length === 0 ? (
        <p className="caption muted">No moderators whitelisted yet.</p>
      ) : (
        items.map((item) => (
          <div key={item.email} className="space">
            <span className="mono">{item.email}</span>
            <button
              className="btn btn-ghost"
              type="button"
              disabled={busy}
              onClick={() => void request({ action: "remove_moderator", email: item.email })}
            >
              Remove
            </button>
          </div>
        ))
      )}
      {message ? <div className="caption muted">{message}</div> : null}
    </article>
  );
}
