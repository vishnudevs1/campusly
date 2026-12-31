"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { StartupRecord } from "@/lib/startups";

export function AdminStartupsQueue({
  tab,
  items,
  counts,
}: {
  tab: string;
  items: StartupRecord[];
  counts: { pending: number; approved: number; changes_requested: number };
}) {
  const router = useRouter();
  const [selected, setSelected] = useState(items[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const current = items.find((item) => item.id === selected) ?? items[0];

  async function act(action: string) {
    if (!current) return;
    setError("");
    const res = await fetch("/api/startups", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, id: current.id, note }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "Could not update review");
      return;
    }
    router.refresh();
  }

  return (
    <div className="page page-startups">
      <div className="space">
        <div>
          <h1 className="h1">Admin · Startups Review Queue</h1>
          <p className="caption muted">Verify VGU founder affiliation and approve ventures before publishing to the directory.</p>
        </div>
        <div className="tabs">
          <Link href="/admin/startups" className={tab === "pending" ? "on" : ""}>
            Pending ({counts.pending})
          </Link>
          <Link href="/admin/startups?tab=approved" className={tab === "approved" ? "on" : ""}>
            Approved ({counts.approved})
          </Link>
          <Link href="/admin/startups?tab=changes_requested" className={tab === "changes_requested" ? "on" : ""}>
            Changes requested ({counts.changes_requested})
          </Link>
        </div>
      </div>
      <div className="startup-admin-grid">
        <div>
          {items.map((item) => (
            <button key={item.id} type="button" className={`card startup-admin-item ${current?.id === item.id ? "on" : ""}`} onClick={() => setSelected(item.id)}>
              <strong>{item.name}</strong>
              <div className="caption muted">
                {item.stage} · {item.category}
              </div>
            </button>
          ))}
        </div>
        {current ? (
          <article className="card" data-testid="startup-review">
            <h2 className="h2">{current.name}</h2>
            <p className="secondary">{current.description}</p>
            <p className="caption muted">
              Founders: {current.members.map((member) => `${member.name} (${member.batch})`).join(", ")} · Contact: {current.contact}
            </p>
            {current.roles.length > 0 ? (
              <div>
                <div className="eyebrow">Open roles</div>
                {current.roles.map((role) => (
                  <div key={role.id} className="caption">
                    {role.title} — Apply: {role.applyUrlOrEmail}
                  </div>
                ))}
              </div>
            ) : null}
            {tab === "pending" || tab === "changes_requested" ? (
              <>
                <label className="label">
                  Reviewer note (optional — sent if requesting changes)
                  <textarea className="field textarea" value={note} onChange={(event) => setNote(event.target.value)} />
                </label>
                <div className="row">
                  <button className="btn btn-secondary" type="button" onClick={() => void act("reject")}>
                    Reject
                  </button>
                  <button className="btn btn-secondary" type="button" onClick={() => void act("request_changes")}>
                    Request changes
                  </button>
                  <button className="btn btn-primary" type="button" onClick={() => void act("approve")}>
                    Approve & publish
                  </button>
                </div>
              </>
            ) : (
              <button className="btn btn-secondary" type="button" onClick={() => void act(current.featured ? "unfeature" : "feature")}>
                {current.featured ? "Remove featured" : "Set featured"}
              </button>
            )}
            {error ? <div className="alert">{error}</div> : null}
          </article>
        ) : (
          <div className="empty card">Nothing in this queue.</div>
        )}
      </div>
    </div>
  );
}
