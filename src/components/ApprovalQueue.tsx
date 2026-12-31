"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export type ApprovalItem = {
  id: string;
  title: string;
  meta: string;
};

export function ApprovalQueue({
  title,
  description,
  api,
  items,
}: {
  title: string;
  description: string;
  api: string;
  items: ApprovalItem[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  if (items.length === 0) return null;

  async function decide(id: string, action: "approve" | "reject") {
    setBusy(`${id}:${action}`);
    setError("");
    try {
      const res = await fetch(api, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, id }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Could not update the queue");
        return;
      }
      router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="card" data-testid="approval-queue" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div>
        <div className="eyebrow">{title}</div>
        <p className="caption muted">{description}</p>
      </div>
      {items.map((item) => (
        <div key={item.id} className="space">
          <div>
            <strong>{item.title}</strong>
            <div className="caption muted">{item.meta}</div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn btn-secondary" type="button" disabled={busy !== null} onClick={() => void decide(item.id, "reject")}>
              {busy === `${item.id}:reject` ? "Rejecting…" : "Reject"}
            </button>
            <button className="btn btn-primary" type="button" disabled={busy !== null} onClick={() => void decide(item.id, "approve")}>
              {busy === `${item.id}:approve` ? "Approving…" : "Approve"}
            </button>
          </div>
        </div>
      ))}
      {error ? <div className="alert">{error}</div> : null}
    </section>
  );
}
