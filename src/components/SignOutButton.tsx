"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";

export function SignOutButton({
  className = "signout-btn",
  onDone,
}: {
  className?: string;
  onDone?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={() => {
        if (busy) return;
        setBusy(true);
        setFailed(false);
        void fetch("/api/auth", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "logout" }),
        })
          .then((res) => {
            if (!res.ok) throw new Error("Sign out failed");
            onDone?.();
            window.location.href = "/";
          })
          .catch(() => {
            setBusy(false);
            setFailed(true);
          });
      }}
    >
      <LogOut size={16} aria-hidden="true" />
      {busy ? "Signing out..." : failed ? "Could not sign out — retry" : "Sign out"}
    </button>
  );
}
