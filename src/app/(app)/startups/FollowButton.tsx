"use client";

import { useState } from "react";

export function FollowButton({
  startupId,
  following,
  count,
}: {
  startupId: string;
  following: boolean;
  count: number;
}) {
  const [on, setOn] = useState(following);
  const [followers, setFollowers] = useState(count);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    const next = !on;
    setOn(next);
    setFollowers((value) => value + (next ? 1 : -1));
    setBusy(true);
    try {
      const res = await fetch("/api/startups", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: next ? "follow" : "unfollow", id: startupId }),
      });
      const data = (await res.json()) as { following?: boolean; followersCount?: number };
      if (!res.ok) {
        setOn(!next);
        setFollowers((value) => value + (next ? -1 : 1));
        return;
      }
      setOn(Boolean(data.following));
      if (typeof data.followersCount === "number") setFollowers(data.followersCount);
    } catch {
      setOn(!next);
      setFollowers((value) => value + (next ? -1 : 1));
    } finally {
      setBusy(false);
    }
  }

  return (
    <button className="btn btn-secondary" type="button" disabled={busy} onClick={() => void toggle()} data-testid="startup-follow">
      {on ? `Following · ${followers}` : `Follow · ${followers}`}
    </button>
  );
}
