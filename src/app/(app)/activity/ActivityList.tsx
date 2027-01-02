"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { timeAgo } from "@/lib/format";

type Item = {
  id: string;
  text: string;
  href: string | null;
  created_at: string;
  unread: boolean;
  group_label: string | null;
  kind: string;
};

export function MarkAllReadButton({ hasUnread }: { hasUnread: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      className="btn btn-ghost"
      type="button"
      disabled={!hasUnread || busy}
      data-testid="mark-all-read"
      onClick={() => {
        setBusy(true);
        void fetch("/api/activity", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "readAll" }),
        })
          .then(() => router.refresh())
          .finally(() => setBusy(false));
      }}
    >
      Mark all as read
    </button>
  );
}

export function ActivityList({ items }: { items: Item[] }) {
  const router = useRouter();
  const [snoozed, setSnoozed] = useState<Record<string, string>>({});
  const groups = [...new Set(items.map((item) => item.group_label ?? "TODAY"))];
  if (items.length === 0) {
    return (
      <div className="empty card">
        <strong>All quiet for now</strong>
        <p>Comments, mentions and remind-me pings show up here.</p>
      </div>
    );
  }
  return (
    <>
      {groups.map((group) => (
        <section key={group}>
          <div className="eyebrow">{group}</div>
          {items
            .filter((item) => (item.group_label ?? "TODAY") === group)
            .map((item) => {
              const reminderId = item.href?.includes("snooze=") ? item.href.split("snooze=")[1] : "";
              return (
                <article
                  key={item.id}
                  className="card"
                  style={{ marginTop: 8, background: item.unread ? "var(--sky-soft)" : undefined }}
                >
                  <Link href={item.href ?? "/home"}>
                    <strong>{item.text}</strong>
                    <div className="caption muted">{timeAgo(item.created_at)}</div>
                  </Link>
                  {item.kind === "reminder" && reminderId ? (
                    <div className="row" style={{ marginTop: 8 }}>
                      {snoozed[item.id] ? (
                        <span className="caption muted">Snoozed {snoozed[item.id]}</span>
                      ) : (
                        (["10m", "1h", "tomorrow"] as const).map((snooze) => (
                          <button
                            key={snooze}
                            className="btn btn-ghost"
                            type="button"
                            onClick={() =>
                              void fetch(`/api/planner/${reminderId}`, {
                                method: "POST",
                                headers: { "content-type": "application/json" },
                                body: JSON.stringify({ action: "snooze", snooze }),
                              }).then((res) => {
                                if (res.ok) {
                                  setSnoozed((current) => ({
                                    ...current,
                                    [item.id]: snooze === "10m" ? "10 min" : snooze === "1h" ? "1h" : "tomorrow",
                                  }));
                                  router.refresh();
                                }
                              })
                            }
                          >
                            Snooze {snooze === "10m" ? "10 min" : snooze === "1h" ? "1h" : "tomorrow"}
                          </button>
                        ))
                      )}
                    </div>
                  ) : null}
                </article>
              );
            })}
        </section>
      ))}
    </>
  );
}
