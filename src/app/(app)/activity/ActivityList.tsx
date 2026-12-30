"use client";

import Link from "next/link";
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

export function ActivityList({ items }: { items: Item[] }) {
  const groups = ["TODAY", "THIS WEEK"];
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
                      {(["10m", "1h", "tomorrow"] as const).map((snooze) => (
                        <button
                          key={snooze}
                          className="btn btn-ghost"
                          type="button"
                          onClick={() =>
                            void fetch(`/api/planner/${reminderId}`, {
                              method: "POST",
                              headers: { "content-type": "application/json" },
                              body: JSON.stringify({ action: "snooze", snooze }),
                            })
                          }
                        >
                          Snooze {snooze === "10m" ? "10 min" : snooze === "1h" ? "1h" : "tomorrow"}
                        </button>
                      ))}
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
