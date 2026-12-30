"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function RemindMeButton({
  title,
  startsAt,
  kind,
  sourceKind,
  sourceId,
}: {
  title: string;
  startsAt: string;
  kind: string;
  sourceKind: string;
  sourceId: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      className="btn btn-secondary"
      type="button"
      data-testid="remind-me"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        const params = new URLSearchParams({
          title,
          startsAt,
          kind,
          sourceKind,
          sourceId,
        });
        router.push(`/planner?${params.toString()}`);
      }}
    >
      Remind me
    </button>
  );
}
