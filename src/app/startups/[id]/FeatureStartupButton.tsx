"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function FeatureStartupButton({ startupId, featured }: { startupId: string; featured: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function toggle() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/startups", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: featured ? "unfeature" : "feature", id: startupId }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Could not update the featured slot");
        return;
      }
      router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button className="btn btn-secondary" type="button" disabled={busy} onClick={() => void toggle()} data-testid="feature-startup">
        {busy ? "Saving…" : featured ? "Remove featured" : "Set as featured"}
      </button>
      {error ? <div className="alert">{error}</div> : null}
    </div>
  );
}
