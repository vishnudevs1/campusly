"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ALLOWED_EMAIL_ERROR, isAllowedEmail } from "@/brand";
import { BrandLockup } from "@/components/BrandLockup";
import { LegalLinks } from "@/components/LegalLinks";

function WaitlistForm() {
  const params = useSearchParams();
  const [email, setEmail] = useState(params.get("email") || "");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const preset = params.get("email");
    if (!preset || !isAllowedEmail(preset)) return;
    void fetch("/api/waitlist", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: preset }),
    }).then((res) => {
      if (res.ok) setDone(true);
    });
  }, [params]);

  async function submit() {
    setError("");
    if (done) return;
    if (!isAllowedEmail(email)) {
      setError(ALLOWED_EMAIL_ERROR);
      return;
    }
    const res = await fetch("/api/waitlist", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? ALLOWED_EMAIL_ERROR);
      return;
    }
    setDone(true);
  }

  return (
    <div className="page" style={{ maxWidth: 520, margin: "0 auto" }}>
      <BrandLockup />
      <h1 className="h1" data-testid="pilot-waitlist-title">
        Campusly is in private beta
      </h1>
      <p className="muted">
        January is a friends-only pilot. Leave your VGU email and we will write when campus opens in early February.
      </p>
      {done ? (
        <p data-testid="pilot-waitlist-done">You are on the waitlist. We saved {email || "your email"}.</p>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
          style={{ display: "flex", flexDirection: "column", gap: 12 }}
        >
          <label className="label">
            VGU email
            <input
              className="field"
              type="email"
              style={{ marginTop: 6 }}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          {error ? <div className="alert">{error}</div> : null}
          <button className="btn btn-primary" type="submit">
            Join the waitlist
          </button>
        </form>
      )}
      <p className="caption">
        Have an invite? <Link href="/sign-in">Sign in</Link>
      </p>
      <LegalLinks />
    </div>
  );
}

export default function WaitlistPage() {
  return (
    <Suspense>
      <WaitlistForm />
    </Suspense>
  );
}
