"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ALLOWED_EMAIL_ERROR, DEMO_OTP, isAllowedEmail } from "@/brand";
import { BrandLockup } from "@/components/BrandLockup";

export default function InvitePage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [emailOtp, setEmailOtp] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/auth/config")
      .then((res) => res.json())
      .then((data: { emailOtp?: boolean }) => {
        setEmailOtp(Boolean(data.emailOtp));
        if (!data.emailOtp) setCode(DEMO_OTP);
      })
      .catch(() => undefined);
  }, []);

  async function sendCode() {
    setError("");
    if (!isAllowedEmail(email)) {
      setError(ALLOWED_EMAIL_ERROR);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "send", email, invite: params.token }),
      });
      const data = (await res.json()) as { error?: string; waitlist?: boolean };
      if (!res.ok) {
        setError(data.error ?? "Could not send the code");
        return;
      }
      setSent(true);
    } finally {
      setBusy(false);
    }
  }

  async function accept() {
    setError("");
    if (!isAllowedEmail(email)) {
      setError(ALLOWED_EMAIL_ERROR);
      return;
    }
    setBusy(true);
    try {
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
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page" style={{ maxWidth: 520, margin: "0 auto" }}>
      <BrandLockup />
      <div className="eyebrow-pill">You&apos;re invited</div>
      <h1 className="h1">Congratulations — you&apos;re in.</h1>
      <p className="muted">Welcome to Campusly, your batch&apos;s home for notes, PYQs and events. Use your VGU email to claim your spot.</p>
      <label className="label">
        VGU email
        <input className="field" style={{ marginTop: 6 }} value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      {emailOtp ? (
        <>
          <button className="btn btn-secondary" type="button" disabled={busy} onClick={() => void sendCode()}>
            {busy && !sent ? "Sending…" : sent ? "Resend code" : "Send my invite code"}
          </button>
          {sent ? (
            <label className="label">
              6-digit OTP
              <input
                className="field"
                style={{ marginTop: 6 }}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                maxLength={6}
                inputMode="numeric"
                autoComplete="one-time-code"
              />
            </label>
          ) : null}
        </>
      ) : (
        <label className="label">
          6-digit OTP
          <input className="field" style={{ marginTop: 6 }} value={code} onChange={(event) => setCode(event.target.value)} />
        </label>
      )}
      {error ? <div className="alert">{error}</div> : null}
      <button className="btn btn-primary" type="button" disabled={busy || (emailOtp && !sent)} onClick={() => void accept()}>
        Accept invite
      </button>
      <p className="caption">
        <Link href="/sign-in">Already invited? Sign in</Link>
      </p>
    </div>
  );
}
