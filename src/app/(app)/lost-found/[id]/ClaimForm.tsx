"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ClaimForm({ id, closeOnly = false }: { id: string; closeOnly?: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  if (closeOnly) {
    return (
      <button
        className="btn btn-secondary"
        type="button"
        onClick={() =>
          void fetch(`/api/lost-found/${id}`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ action: "returned" }),
          }).then(() => router.refresh())
        }
      >
        Mark returned
      </button>
    );
  }
  return (
    <form
      className="card"
      data-testid="claim-form"
      style={{ display: "flex", flexDirection: "column", gap: 8 }}
      onSubmit={(event) => {
        event.preventDefault();
        const description = String(new FormData(event.currentTarget).get("description") || "");
        void fetch(`/api/lost-found/${id}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "claim", description }),
        })
          .then(async (res) => {
            const data = (await res.json()) as { conversationId?: string; error?: string };
            if (!res.ok) setError(data.error || "Could not claim");
            else router.push(`/chat/${data.conversationId}`);
          });
      }}
    >
      <strong>This is mine</strong>
      <textarea className="field" name="description" placeholder="Describe it so the finder can check" required />
      {error ? <div className="alert">{error}</div> : null}
      <button className="btn btn-primary" type="submit">
        Describe and open DM
      </button>
    </form>
  );
}
