"use client";

import { useEffect, useState } from "react";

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
  useEffect(() => {
    setIosPrompt(isIosSafariNonStandalone());
  }, []);

  return (
    <div className="card" data-testid="reminder-setup" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div className="eyebrow">Reminder delivery</div>
      {iosPrompt ? (
        <p className="caption" data-testid="ios-a2hs">
          On iPhone, web push works after Add to Home Screen (iOS 16.4+). Share → Add to Home Screen, then open Campusly
          from the icon.
        </p>
      ) : (
        <p className="caption muted">Android and desktop can use web push. In-app alerts always stay on.</p>
      )}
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
