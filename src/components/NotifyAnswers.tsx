"use client";

import { useState } from "react";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

export function NotifyAnswers({ onDone }: { onDone: () => void }) {
  const [state, setState] = useState<"ask" | "busy" | "done" | "skip">("ask");
  const [note, setNote] = useState("Get a ping when a senior or classmate answers.");

  async function enable() {
    setState("busy");
    if (!("Notification" in window)) {
      setNote("This browser cannot show notifications. In-app alerts stay on.");
      setState("done");
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      setNote("Notifications stay off. You can still check this thread anytime.");
      setState("done");
      return;
    }
    try {
      if ("serviceWorker" in navigator && "PushManager" in window) {
        const keyRes = await fetch("/api/push");
        const keyBody = (await keyRes.json()) as { publicKey?: string };
        if (keyRes.ok && keyBody.publicKey) {
          const registration = await navigator.serviceWorker.ready;
          const subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(keyBody.publicKey),
          });
          await fetch("/api/push", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(subscription.toJSON()),
          });
        }
      }
      setNote("We'll notify you when someone answers.");
    } catch {
      setNote("Notifications are on in this browser. Push could not be saved.");
    }
    setState("done");
  }

  if (state === "skip") return null;

  return (
    <div className="card qa-notify" data-testid="qa-notify">
      <strong>Notify me when someone answers</strong>
      <p className="caption muted">{note}</p>
      {state === "ask" || state === "busy" ? (
        <div className="row">
          <button className="btn btn-primary qa-tap" type="button" disabled={state === "busy"} onClick={() => void enable()}>
            Notify me when someone answers
          </button>
          <button
            className="btn btn-ghost qa-tap"
            type="button"
            onClick={() => {
              setState("skip");
              onDone();
            }}
          >
            Not now
          </button>
        </div>
      ) : (
        <button className="btn btn-secondary qa-tap" type="button" onClick={onDone}>
          Done
        </button>
      )}
    </div>
  );
}
