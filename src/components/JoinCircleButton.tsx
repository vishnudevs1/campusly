"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { OptimisticAction } from "@/lib/optimistic";

export function JoinCircleButton({
  circleId,
  visibility,
}: {
  circleId: string;
  visibility: string;
}) {
  const router = useRouter();
  const [joined, setJoined] = useState(false);
  const privateCircle = visibility === "private";

  if (privateCircle) {
    return (
      <a href={`/circles/${circleId}`} className="btn btn-secondary">
        Request
      </a>
    );
  }

  return (
    <button
      className="btn btn-primary"
      type="button"
      data-testid="join-circle"
      onClick={() => {
        if (joined) {
          router.push(`/circles/${circleId}`);
          return;
        }
        void OptimisticAction.run({
          apply: () => setJoined(true),
          rollback: () => setJoined(false),
          request: () =>
            fetch("/api/circles", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ circleId }),
            }),
          failMessage: "Could not join this circle. Try again.",
        }).then((result) => {
          if (result.ok) router.push(`/circles/${circleId}`);
        });
      }}
    >
      {joined ? "Joined" : "Join"}
    </button>
  );
}
