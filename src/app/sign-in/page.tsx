"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ALLOWED_EMAIL_ERROR, APP_SIGNIN_HINT, DEMO_OTP, isAllowedEmail } from "@/brand";
import { BrandLockup } from "@/components/BrandLockup";
import { LegalLinks } from "@/components/LegalLinks";

export default function SignInPage() {
  const router = useRouter();
  const [email, setEmail] = useState("vishnu.kumar@vgu.ac.in");
  const [code, setCode] = useState(["", "", "", "", "", ""]);
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(30);
  const allowed = isAllowedEmail(email);

  useEffect(() => {
    const t = setInterval(() => setSeconds((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, []);

  async function send() {
    setError("");
    if (!isAllowedEmail(email)) {
      setError(ALLOWED_EMAIL_ERROR);
      return;
    }
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "send",
        email,
        invite: new URLSearchParams(window.location.search).get("invite") || undefined,
      }),
    });
    const data = (await res.json()) as { error?: string; waitlist?: boolean };
    if (data.waitlist) {
      router.push(`/waitlist?email=${encodeURIComponent(email)}`);
      return;
    }
    if (!res.ok) setError(data.error ?? ALLOWED_EMAIL_ERROR);
  }

  async function verify() {
    if (!isAllowedEmail(email)) {
      setError(ALLOWED_EMAIL_ERROR);
      return;
    }
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "verify",
        email,
        code: code.join(""),
        invite: new URLSearchParams(window.location.search).get("invite") || undefined,
      }),
    });
    const data = (await res.json()) as { onboarded?: boolean; error?: string; waitlist?: boolean };
    if (data.waitlist) {
      router.push(`/waitlist?email=${encodeURIComponent(email)}`);
      return;
    }
    if (!res.ok) {
      setError(data.error ?? "Invalid code");
      return;
    }
    router.push(data.onboarded ? "/home" : "/onboarding");
  }

  const otp = (
    <div className="otp-row">
      {code.map((digit, i) => (
        <input
          key={i}
          aria-label={`Digit ${i + 1}`}
          className={`otp-box ${digit ? "filled" : ""} ${i === code.findIndex((d) => !d) ? "active" : ""}`}
          value={digit}
          maxLength={1}
          onChange={(e) => {
            const next = [...code];
            next[i] = e.target.value.replace(/\D/g, "").slice(-1);
            setCode(next);
          }}
        />
      ))}
    </div>
  );

  const domainAlert =
    !allowed || error === ALLOWED_EMAIL_ERROR ? (
      <div className="alert" data-testid="domain-error">
        <strong>Use your VGU email</strong>
        <div>{ALLOWED_EMAIL_ERROR}</div>
      </div>
    ) : null;

  return (
    <div>
      <header className="auth-nav">
        <BrandLockup />
        <Link href="/" className="muted">
          ← Back to landing
        </Link>
      </header>
      <div className="auth-mobile">
        <span className="tag tag-note">VERIFIED STUDENT LOGIN</span>
        <h1 className="signin-title">Jump into your campus circle</h1>
        <p className="muted">{APP_SIGNIN_HINT}</p>
        <div className="demo-banner">Local demo — no email is sent. Use {DEMO_OTP}.</div>
        <label className="label">
          VGU email
          <input className="field" style={{ marginTop: 6 }} value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <div className="space">
          <span className="label">6-digit OTP</span>
          <span className="caption muted">Resend 00:{String(seconds).padStart(2, "0")}</span>
        </div>
        {otp}
        {domainAlert}
        <button className="btn btn-primary btn-block" onClick={() => void verify()}>
          Verify & enter campus →
        </button>
        <button className="btn btn-secondary btn-block" onClick={() => void send()}>
          Continue with Google
        </button>
        <LegalLinks />
      </div>
      <div className="auth-body auth-desktop">
        <section className="card auth-card">
          <div className="eyebrow">Step 01 · VGU email</div>
          <h1 className="h2">Sign in to your campus</h1>
          <p className="muted">{APP_SIGNIN_HINT}</p>
          <div className="demo-banner">Local demo step — no email is sent. After you tap send, enter {DEMO_OTP}.</div>
          <label className="label">
            VGU email
            <input className="field" style={{ marginTop: 6 }} value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <button className="btn btn-primary btn-block" onClick={() => void send()}>
            Send 6-digit code
          </button>
          <div className="caption muted" style={{ textAlign: "center" }}>
            OR
          </div>
          <button className="btn btn-secondary btn-block" onClick={() => void send()}>
            Continue with Google Workspace
          </button>
          {domainAlert}
        </section>
        <section className="card auth-card">
          <div className="eyebrow">Step 02 · Verify code</div>
          <h1 className="h2">Check your VGU inbox</h1>
          <p className="muted">Enter the 6-digit code for {email}</p>
          {otp}
          <button className="btn btn-primary btn-block" onClick={() => void verify()}>
            Verify & continue
          </button>
          <div className="space caption muted">
            <span>Didn&apos;t get it?</span>
            <span className="mono">Resend in 00:{String(seconds).padStart(2, "0")}</span>
          </div>
          {error && error !== ALLOWED_EMAIL_ERROR ? <div className="alert">{error}</div> : null}
          <LegalLinks />
        </section>
      </div>
    </div>
  );
}
