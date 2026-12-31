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

  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={() => {
        if (busy) return;
        setBusy(true);
        void fetch("/api/auth", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "logout" }),
        }).finally(() => {
          onDone?.();
          window.location.href = "/";
        });
      }}
    >
      <LogOut size={16} aria-hidden="true" />
      {busy ? "Signing out..." : "Sign out"}
    </button>
  );
}
