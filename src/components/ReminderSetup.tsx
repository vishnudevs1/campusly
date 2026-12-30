"use client";

import { useEffect, useState } from "react";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

function isIosSafariNonStandalone() {
  if (typeof navigator === "undefined") return false;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return ios && !standalone;
}

export function ReminderSetup({
  googleUrl,
  icsHref,
}: {
  googleUrl: string;
  icsHref: string;
}) {
  const [iosPrompt, setIosPrompt] = useState(false);
  const [pushState, setPushState] = useState("Push stays off until you allow it. In-app alerts always stay on.");
  useEffect(() => {
    setIosPrompt(isIosSafariNonStandalone());
  }, []);

  async function enablePush() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      setPushState("This browser cannot receive web push. In-app alerts stay on.");
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      setPushState("Push permission was not granted. In-app alerts stay on.");
      return;
    }
    const keyRes = await fetch("/api/push");
    const keyBody = (await keyRes.json()) as { publicKey?: string };
    if (!keyRes.ok || !keyBody.publicKey) {
      setPushState("Push is not configured. In-app alerts stay on.");
      return;
    }
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(keyBody.publicKey),
    });
    const saved = await fetch("/api/push", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(subscription.toJSON()),
    });
    setPushState(saved.ok ? "Web push is on for this browser." : "Could not save push. In-app alerts stay on.");
  }

  return (
    <div className="card" data-testid="reminder-setup" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div className="eyebrow">Reminder delivery</div>
      {iosPrompt ? (
        <p className="caption" data-testid="ios-a2hs">
          On iPhone, web push works after Add to Home Screen (iOS 16.4+). Share → Add to Home Screen, then open Campusly
          from the icon.
        </p>
      ) : (
        <p className="caption muted">{pushState}</p>
      )}
      <button className="btn btn-secondary" type="button" onClick={() => void enablePush()}>
        Enable web push
      </button>
      <div className="row">
        <a className="btn btn-secondary" href={googleUrl} target="_blank" rel="noreferrer">
          Add to Google Calendar
        </a>
        <a className="btn btn-secondary" href={icsHref}>
          Download .ics
        </a>
      </div>
    </div>
  );
}
