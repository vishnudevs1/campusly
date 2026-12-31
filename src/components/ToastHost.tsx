"use client";

import { useEffect, useState } from "react";
import { ToastBus } from "@/lib/optimistic";

export function ToastHost() {
  const [message, setMessage] = useState("");

  useEffect(() => ToastBus.subscribe(setMessage), []);

  useEffect(() => {
    if (!message) return;
    const id = window.setTimeout(() => setMessage(""), 2800);
    return () => window.clearTimeout(id);
  }, [message]);

  if (!message) return null;
  return (
    <div className="toast" role="status" data-testid="app-toast">
      {message}
    </div>
  );
}
