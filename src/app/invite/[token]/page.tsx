"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ALLOWED_EMAIL_ERROR, DEMO_OTP, isAllowedEmail } from "@/brand";
import { BrandLockup } from "@/components/BrandLockup";

export default function InvitePage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState(DEMO_OTP);
  const [error, setError] = useState("");

  async function accept() {
    setError("");
    if (!isAllowedEmail(email)) {
      setError(ALLOWED_EMAIL_ERROR);
      return;
    }
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "verify", email, code, invite: params.token }),
    });
    const data = (await res.json()) as { onboarded?: boolean; error?: string; waitlist?: boolean };
    if (data.waitlist) {
      router.push(`/waitlist?email=${encodeURIComponent(email)}`);
      return;
    }
    if (!res.ok) {
      setError(data.error ?? "Invite could not be used");
      return;
    }
    router.push(data.onboarded ? "/home" : "/onboarding");
  }

  return (
    <div className="page" style={{ maxWidth: 520, margin: "0 auto" }}>
      <BrandLockup />
      <h1 className="h1">You are invited to the Campusly pilot</h1>
      <p className="muted">This link works once and expires. Use your VGU email.</p>
      <label className="label">
        VGU email
        <input className="field" style={{ marginTop: 6 }} value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      <label className="label">
        6-digit OTP
        <input className="field" style={{ marginTop: 6 }} value={code} onChange={(event) => setCode(event.target.value)} />
      </label>
      {error ? <div className="alert">{error}</div> : null}
      <button className="btn btn-primary" type="button" onClick={() => void accept()}>
        Accept invite
      </button>
      <p className="caption">
        <Link href="/sign-in">Already invited? Sign in</Link>
      </p>
    </div>
  );
}
