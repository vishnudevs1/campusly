"use client";

import { useEffect, useState } from "react";
import { ModeratorWhitelist } from "./ModeratorWhitelist";

type Report = {
  id: string;
  ticket_id: string | null;
  category: string | null;
  target_kind: string;
  target_id: string;
  created_at: string;
  acknowledged_at: string | null;
  resolved_at: string | null;
  priority: boolean;
  sla: { ackOverdue: boolean; resolveOverdue: boolean; acknowledged: boolean; resolved: boolean };
};

type UserRow = {
  id: string;
  name: string;
  email: string;
  role: string;
  class_circle_id: string | null;
  banned_permanent: boolean;
  faculty_status?: string | null;
  department?: string | null;
  designation?: string | null;
};

export function AdminDashboard({ mainAdmin = false }: { mainAdmin?: boolean }) {
  const [tab, setTab] = useState<"overview" | "reports" | "users" | "content" | "events" | "audit" | "faculty" | "settings">("overview");
  const [reason, setReason] = useState("Reviewed by admin");
  const [reports, setReports] = useState<Report[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [content, setContent] = useState<Array<{ id: string; title: string }>>([]);
  const [audit, setAudit] = useState<Array<{ id: string; action: string; reason: string; created_at: string }>>([]);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("note");
  const [selected, setSelected] = useState<string[]>([]);
  const [facultyCsv, setFacultyCsv] = useState("email,department,designation\n");
  const [pilotEmail, setPilotEmail] = useState("");
  const [pilotMaxUses, setPilotMaxUses] = useState("1");
  const [pilotLink, setPilotLink] = useState<{ url: string; maxUses: number } | null>(null);

  async function load() {
    const queue = tab === "overview" ? "reports" : tab === "events" ? "content" : tab === "faculty" ? "users" : tab === "settings" ? "reports" : tab;
    const contentKind = tab === "events" ? "event" : kind;
    const res = await fetch(`/api/admin/moderation?tab=${queue}&q=${encodeURIComponent(query)}&kind=${contentKind}`);
    const data = (await res.json()) as { items?: unknown[] };
    if (tab === "reports" || tab === "overview" || tab === "settings") setReports((data.items ?? []) as Report[]);
    if (tab === "users" || tab === "faculty" || tab === "overview") {
      const usersRes = tab === "overview" ? await fetch("/api/admin/moderation?tab=users") : res;
      const usersData = tab === "overview" ? ((await usersRes.json()) as { items?: unknown[] }) : data;
      setUsers((usersData.items ?? []) as UserRow[]);
    }
    if (tab === "content" || tab === "events") setContent((data.items ?? []) as Array<{ id: string; title: string }>);
    if (tab === "audit") setAudit((data.items ?? []) as Array<{ id: string; action: string; reason: string; created_at: string }>);
  }

  useEffect(() => {
    void load();
  }, [tab, kind]);

  async function act(body: Record<string, unknown>) {
    await fetch("/api/admin/moderation", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ reason, ...body }),
    });
    await load();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }} data-testid="admin-dashboard">
      <article className="card" data-testid="pilot-invites">
        <strong>Pilot invite allowlist</strong>
        <p className="caption muted">Friends-only January pilot. Sign-in still requires a VGU email.</p>
        <input className="field" value={pilotEmail} onChange={(event) => setPilotEmail(event.target.value)} placeholder="friend@vgu.ac.in" aria-label="Pilot invite email" />
        <label className="label" style={{ marginTop: 10 }}>
          Users allowed per link
          <input
            className="field"
            type="number"
            min={1}
            max={100}
            value={pilotMaxUses}
            onChange={(event) => setPilotMaxUses(event.target.value)}
            aria-label="Users allowed per invite link"
            style={{ marginTop: 6, maxWidth: 160 }}
          />
        </label>
        <div className="row" style={{ marginTop: 10 }}>
          <button
            className="btn btn-secondary"
            type="button"
            onClick={() =>
              void fetch("/api/admin/pilot", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ action: "invite", email: pilotEmail, reason }),
              })
            }
          >
            Add invite
          </button>
          <button
            className="btn btn-secondary"
            type="button"
            onClick={() =>
              void fetch("/api/admin/pilot", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                  action: "link",
                  email: pilotEmail || undefined,
                  maxUses: Number(pilotMaxUses) || 1,
                  reason,
                }),
              })
                .then((res) => res.json())
                .then((data: { url?: string; maxUses?: number }) =>
                  setPilotLink(data.url ? { url: data.url, maxUses: data.maxUses ?? 1 } : null),
                )
            }
          >
            Generate invite link
          </button>
        </div>
        {pilotLink ? (
          <p className="caption">
            Invite link ({pilotLink.maxUses} {pilotLink.maxUses === 1 ? "user" : "users"}):{" "}
            <a href={pilotLink.url} target="_blank" rel="noreferrer" style={{ color: "var(--color-accent)" }}>
              {pilotLink.url}
            </a>
          </p>
        ) : null}
      </article>
      <div className="tabs admin-tabs">
        {(
          [
            ["overview", "Overview"],
            ["reports", "Reports"],
            ["users", "Users & roles"],
            ["content", "Content"],
            ["events", "Events"],
            ["audit", "Audit log"],
            ["faculty", "Faculty requests"],
            ["settings", "Settings"],
          ] as const
        ).map(([item, label]) => (
          <button key={item} type="button" className={tab === item ? "on" : ""} onClick={() => setTab(item)}>
            {label}
          </button>
        ))}
      </div>
      <label style={{ display: "grid", gap: 6 }}>
        <span className="caption muted">Reason for moderation actions</span>
        <input className="field" value={reason} onChange={(event) => setReason(event.target.value)} aria-label="Moderation reason" />
      </label>
      {tab === "overview" ? (
        <section className="card" data-testid="admin-overview">
          <div className="eyebrow">Overview</div>
          <p>
            {reports.filter((report) => !report.resolved_at).length} open reports · {users.filter((person) => person.faculty_status === "pending").length} faculty requests
          </p>
          <div className="eyebrow">Recent reports</div>
          {reports.slice(0, 4).map((report) => (
            <div key={report.id} className="caption">
              {report.ticket_id || report.id} · {report.priority ? "24h" : "15d"}
            </div>
          ))}
        </section>
      ) : null}
      {tab === "settings" ? (
        <section className="card" data-testid="admin-settings">
          <div className="eyebrow">Settings</div>
          <p>Grievance officer: being appointed</p>
          <p className="caption muted">Until the officer is named, grievance forms land in the reports queue with 24h and 15d timers.</p>
        </section>
      ) : null}
      {tab === "users" || tab === "content" || tab === "faculty" ? (
        <input className="field" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search" aria-label="Search admin" />
      ) : null}
      {tab === "reports"
        ? reports.map((report) => (
            <article key={report.id} className="card" data-priority={report.priority ? "24h" : "standard"}>
              <div className="space">
                <strong>{report.ticket_id || report.id}</strong>
                {report.priority ? <span className="chip chip-on">24h takedown</span> : null}
              </div>
              <div className="caption muted">
                {report.category} · {report.target_kind} {report.target_id}
              </div>
              <div className="caption">
                created {report.created_at} · ack {report.acknowledged_at || "pending"} · resolved {report.resolved_at || "open"}
              </div>
              <div className="row">
                <span className="chip">{report.sla.ackOverdue ? "Ack overdue" : "Ack within 24h"}</span>
                <span className="chip">{report.sla.resolveOverdue ? "Resolve overdue" : "Resolve within 15 days"}</span>
                <button className="btn btn-secondary" type="button" onClick={() => void act({ action: "resolve", reportId: report.id })}>
                  Resolve
                </button>
              </div>
            </article>
          ))
        : null}
      {tab === "faculty" ? (
        <article className="card" data-testid="faculty-allowlist">
          <strong>Faculty email allowlist</strong>
          <p className="caption muted">CSV columns: email, department, designation. Matching sign-ins are auto-approved.</p>
          <textarea className="field textarea" value={facultyCsv} onChange={(event) => setFacultyCsv(event.target.value)} aria-label="Faculty allowlist CSV" />
          <button className="btn btn-secondary" type="button" onClick={() => void act({ action: "import_faculty", csv: facultyCsv })}>
            Import allowlist
          </button>
        </article>
      ) : null}
      {tab === "users" && mainAdmin ? <ModeratorWhitelist /> : null}
      {tab === "users" || tab === "faculty" ? (
        <>
          {(tab === "faculty" ? users.filter((person) => person.faculty_status === "pending" || person.role === "faculty") : users).map((person) => (
            <article key={person.id} className="card" data-testid="admin-user">
              <strong>{person.name}</strong>
              <div className="caption muted">
                {person.email} · {person.role}
                {person.faculty_status ? ` · faculty ${person.faculty_status}` : ""}
                {person.department ? ` · ${person.department}` : ""}
                {person.designation ? ` · ${person.designation}` : ""}
              </div>
              <div className="row">
                <button
                  className="btn btn-secondary"
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Ban ${person.name}? They will lose access.`)) {
                      void act({ action: "ban", userId: person.id, permanent: true });
                    }
                  }}
                >
                  Ban
                </button>
                {person.faculty_status === "pending" || person.role !== "faculty" ? (
                  <button className="btn btn-secondary" type="button" onClick={() => void act({ action: "approve_faculty", userId: person.id })}>
                    Approve faculty
                  </button>
                ) : null}
                {person.role === "faculty" ? (
                  <button className="btn btn-secondary" type="button" onClick={() => void act({ action: "revoke_faculty", userId: person.id })}>
                    Revoke faculty
                  </button>
                ) : null}
                {person.role === "class_rep" ? (
                  <button
                    className="btn btn-secondary"
                    type="button"
                    onClick={() =>
                      void act({
                        action: "promote",
                        userId: person.id,
                        circleId: person.class_circle_id || "cir-cs4b",
                      })
                    }
                  >
                    Promote to moderator
                  </button>
                ) : null}
              </div>
            </article>
          ))}
        </>
      ) : null}
      {tab === "content" || tab === "events" ? (
        <>
          {tab === "content" ? (
            <select className="field" value={kind} onChange={(event) => setKind(event.target.value)} aria-label="Content type">
              <option value="note">Notes</option>
              <option value="snippet">Snippets</option>
              <option value="event">Events</option>
              <option value="news">News</option>
            </select>
          ) : null}
          {content.map((item) => (
            <label key={item.id} className="card row">
              <input
                type="checkbox"
                checked={selected.includes(item.id)}
                onChange={() =>
                  setSelected((current) => (current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id]))
                }
              />
              <span>{item.title}</span>
            </label>
          ))}
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => {
              if (window.confirm("Remove the selected items?")) {
                void act({ action: "delete", kind: tab === "events" ? "event" : kind, ids: selected });
              }
            }}
          >
            Bulk remove
          </button>
        </>
      ) : null}
      {tab === "audit"
        ? audit.map((item) => (
            <article key={item.id} className="card">
              <strong>{item.action}</strong>
              <div className="caption muted">
                {item.reason} · {item.created_at}
              </div>
            </article>
          ))
        : null}
    </div>
  );
}
