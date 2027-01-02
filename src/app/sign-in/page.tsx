"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ALLOWED_EMAIL_ERROR, DEMO_OTP, isAllowedEmail } from "@/brand";
import { BrandLockup } from "@/components/BrandLockup";
import { LegalLinks } from "@/components/LegalLinks";
import { Mascot } from "@/components/Mascot";

export default function SignInPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState(["", "", "", "", "", ""]);
  const [error, setError] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [seconds, setSeconds] = useState(30);
  const [emailOtp, setEmailOtp] = useState(false);
  const [adminEmails, setAdminEmails] = useState<string[]>([]);
  const [verifying, setVerifying] = useState(false);
  const verifyingRef = useRef(false);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
  const allowed = !email.trim() || isAllowedEmail(email) || adminEmails.includes(email.trim().toLowerCase());

  useEffect(() => {
    void fetch("/api/auth/config")
      .then((res) => res.json())
      .then((data: { emailOtp?: boolean; adminEmails?: string[] }) => {
        setEmailOtp(Boolean(data.emailOtp));
        setAdminEmails(data.adminEmails ?? []);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const t = setInterval(() => setSeconds((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, []);

  async function send() {
    setError("");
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
    if (!res.ok) {
      setError(data.error ?? ALLOWED_EMAIL_ERROR);
      return;
    }
    setSeconds(30);
    setCodeSent(true);
  }

  async function verify() {
    if (verifyingRef.current) return;
    verifyingRef.current = true;
    setVerifying(true);
    setError("");
    try {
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
    } finally {
      verifyingRef.current = false;
      setVerifying(false);
    }
  }

  function focusDigit(index: number) {
    window.setTimeout(() => {
      const element = otpRefs.current[index];
      if (!element) return;
      element.focus();
      element.select();
    }, 0);
  }

  function enterDigit(index: number, raw: string) {
    const digits = raw.replace(/\D/g, "");
    const next = [...code];
    if (!digits) {
      next[index] = "";
      setCode(next);
      return;
    }
    if (digits.length > 1) {
      digits.slice(0, 6 - index).split("").forEach((digit, offset) => {
        next[index + offset] = digit;
      });
      setCode(next);
      focusDigit(Math.min(index + digits.length, 5));
      return;
    }
    next[index] = digits;
    setCode(next);
    if (index < 5) focusDigit(index + 1);
  }

  function handleOtpKey(event: React.KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key === "Backspace" && !code[index] && index > 0) {
      event.preventDefault();
      focusDigit(index - 1);
    } else if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      focusDigit(index - 1);
    } else if (event.key === "ArrowRight" && index < 5) {
      event.preventDefault();
      focusDigit(index + 1);
    }
  }

  const otp = (
    <div className="otp-row">
      {code.map((digit, i) => (
        <input
          key={i}
          ref={(element) => {
            otpRefs.current[i] = element;
          }}
          aria-label={`Digit ${i + 1}`}
          className={`otp-box ${digit ? "filled" : ""} ${i === code.findIndex((d) => !d) ? "active" : ""}`}
          value={digit}
          maxLength={1}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          onKeyDown={(event) => {
            if (event.key === "Enter" && code.join("").length === 6) {
              event.preventDefault();
              void verify();
              return;
            }
            handleOtpKey(event, i);
          }}
          onKeyUp={(event) => {
            if (i < 5 && /^[0-9]$/.test(event.key) && code[i]) {
              window.setTimeout(() => {
                if (document.activeElement === otpRefs.current[i]) focusDigit(i + 1);
              }, 10);
            }
          }}
          onChange={(event) => enterDigit(i, event.target.value)}
          disabled={verifying}
          type="tel"
          pattern="[0-9]*"
          onPaste={(event) => {
            const pasted = event.clipboardData.getData("text");
            if (/\d/.test(pasted)) {
              event.preventDefault();
              enterDigit(i, pasted);
            }
          }}
        />
      ))}
    </div>
  );

  const domainAlert =
    !allowed || error === ALLOWED_EMAIL_ERROR ? (
      <div className="si-error" data-testid="domain-error">
        <strong>Not a @vgu.ac.in email</strong>
        <span>{ALLOWED_EMAIL_ERROR}</span>
      </div>
    ) : null;

  return (
    <div className="si-page">
      <header className="auth-nav">
        <BrandLockup />
        <Link href="/" className="muted">
          ← Back to landing
        </Link>
      </header>

      <div className="si-mobile">
        {!codeSent ? (
          <>
            <span className="si-badge si-badge-lilac">👋 STEP 01 · COLLEGE EMAIL</span>
            <h1 className="si-title">Sign in to your campus</h1>
            <p className="si-desc">We verify your college domain so notes and circles stay student-only.</p>
            {!emailOtp ? <div className="si-demo">Demo step — no email is sent. Use {DEMO_OTP}.</div> : null}
            <label className="si-field">
              <span>College email</span>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void send();
                  }
                }}
              />
            </label>
            <button className="si-btn si-btn-primary" onClick={() => void send()}>
              Send 6-digit code
            </button>
            {domainAlert}
            {error && error !== ALLOWED_EMAIL_ERROR ? <div className="si-error">{error}</div> : null}
          </>
        ) : (
          <div className="si-mobile-verify">
            <span className="si-badge si-badge-sun">💌 STEP 02 · VERIFY CODE</span>
            <h1 className="si-title">Check your college inbox</h1>
            <p className="si-desc">Enter the 6-digit code sent to {email}</p>
            {otp}
            <button className="si-btn si-btn-primary" onClick={() => void verify()} disabled={verifying}>
              {verifying ? "Verifying…" : "Verify & continue"}
            </button>
            <div className="si-resend">
              <span>Didn&apos;t get it?</span>
              {seconds > 0 ? (
                <span className="mono">Resend in 00:{String(seconds).padStart(2, "0")}</span>
              ) : (
                <button type="button" className="si-link" onClick={() => void send()}>
                  Resend code
                </button>
              )}
            </div>
            {error ? <div className="si-error">{error}</div> : null}
          </div>
        )}
        <LegalLinks />
      </div>

      <div className="si-body si-desktop">
        {!codeSent ? (
          <section className="si-card si-card-email">
            <div className="si-head">
              <span className="si-badge si-badge-lilac">👋 STEP 01 · COLLEGE EMAIL</span>
              <h1 className="si-title">Sign in to your campus</h1>
              <p className="si-desc">We verify your college domain so notes and circles stay student-only.</p>
            </div>
            {!emailOtp ? <div className="si-demo">Demo step — no email is sent. After you tap send, use {DEMO_OTP}.</div> : null}
            <label className="si-field">
              <span>College email</span>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void send();
                  }
                }}
              />
            </label>
            <button className="si-btn si-btn-primary" onClick={() => void send()}>
              Send 6-digit code
            </button>
            {domainAlert}
            {error && error !== ALLOWED_EMAIL_ERROR ? <div className="si-error">{error}</div> : null}
          </section>
        ) : (
          <section className="si-card si-card-verify">
            <div className="si-head">
              <span className="si-badge si-badge-sun">💌 STEP 02 · VERIFY CODE</span>
              <h2 className="si-title">Check your college inbox</h2>
              <p className="si-desc">Enter the 6-digit code sent to {email}</p>
            </div>
            {otp}
            <button className="si-btn si-btn-primary" onClick={() => void verify()} disabled={verifying}>
              {verifying ? "Verifying…" : "Verify & continue"}
            </button>
            <div className="si-resend">
              <span>Didn&apos;t get it?</span>
              {seconds > 0 ? (
                <span className="mono">Resend in 00:{String(seconds).padStart(2, "0")}</span>
              ) : (
                <button type="button" className="si-link" onClick={() => void send()}>
                  Resend code
                </button>
              )}
            </div>
            {error ? <div className="si-error">{error}</div> : null}
            <div className="si-foot">
              <p>Or click the magic link in your email — works on phone and laptop.</p>
              <LegalLinks />
            </div>
          </section>
        )}
      </div>

      <Mascot />
    </div>
  );
}
