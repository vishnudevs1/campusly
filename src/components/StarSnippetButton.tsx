"use client";

import { useState } from "react";
import { OptimisticAction } from "@/lib/optimistic";

export function StarSnippetButton({ snippetId, stars }: { snippetId: string; stars: number }) {
  const [count, setCount] = useState(stars);
  const [starred, setStarred] = useState(false);

  return (
    <button
      className={`chip chip-lime ${starred ? "chip-on" : ""}`}
      type="button"
      data-testid="snippet-star"
      onClick={() => {
        if (starred) return;
        void OptimisticAction.run({
          apply: () => {
            setStarred(true);
            setCount((n) => n + 1);
          },
          rollback: () => {
            setStarred(false);
            setCount((n) => Math.max(0, n - 1));
          },
          request: () =>
            fetch("/api/reactions", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ action: "star", snippetId }),
            }),
          failMessage: "Could not star this snippet. Try again.",
        });
      }}
    >
      ★ Star · {count}
    </button>
  );
}
