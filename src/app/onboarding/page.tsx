"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { BrandLockup } from "@/components/BrandLockup";

const BUILD = [
  "DSA & CP",
  "Web3 & Solidity",
  "AI / ML",
  "Full-Stack Web",
  "Systems & OS",
  "DBMS & SQL",
  "Product Design",
  "Cybersecurity",
];
const LIFE = [
  "Hackathons",
  "Placements & Internships",
  "GATE / Masters",
  "Startups & Indie",
  "Cultural Fests",
  "Sports & Esports",
  "Photography & Film",
];

type Guess = { year: number; branch: string; branchLabel: string; program: string; roll: string };

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [picked, setPicked] = useState<string[]>([]);
  const [circles, setCircles] = useState<string[]>([]);
  const [circleOptions, setCircleOptions] = useState<Array<{ id: string; name: string; visibility: string }>>([]);
  const [guess, setGuess] = useState<Guess | null>(null);
  const [userMeta, setUserMeta] = useState<{ branch: string | null; semester: number | null; section: string | null } | null>(null);
  const [canRequestFaculty, setCanRequestFaculty] = useState(false);
  const [roleChoice, setRoleChoice] = useState<"student" | "faculty" | "">("");
  const [department, setDepartment] = useState("");
  const [designation, setDesignation] = useState("");
  const [ready, setReady] = useState(false);
  const count = picked.length;
  const canContinue = count >= 3;
  const branchLabel = guess?.branchLabel || userMeta?.branch || "";
  const yearLabel = guess
    ? `Batch ${guess.year}`
    : userMeta?.semester
      ? `Sem ${userMeta.semester}${userMeta.section ? ` · Sec ${userMeta.section}` : ""}`
      : "your batch";
  const campusLine = [branchLabel || "B.Tech", yearLabel, "VGU Jaipur"].filter(Boolean).join(" · ");

  const status = useMemo(() => `${count} selected · ${campusLine}`, [count, campusLine]);

  useEffect(() => {
    void fetch("/api/profile")
      .then((res) => res.json())
      .then(
        (data: {
          guess?: Guess | null;
          canRequestFaculty?: boolean;
          user?: { branch?: string | null; semester?: number | null; section?: string | null };
        }) => {
          setGuess(data.guess ?? null);
          setCanRequestFaculty(Boolean(data.canRequestFaculty));
          if (data.user) {
            setUserMeta({
              branch: data.user.branch ?? null,
              semester: data.user.semester ?? null,
              section: data.user.section ?? null,
            });
          }
          if (data.guess) setRoleChoice("student");
          setReady(true);
        },
      )
      .catch(() => setReady(true));
    void fetch("/api/circles")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: Array<{ id: string; name: string; visibility: string }> } | null) => {
        setCircleOptions((data?.items ?? []).filter((circle) => circle.visibility === "public"));
      })
      .catch(() => undefined);
  }, []);

  function toggle(list: string[], value: string, set: (v: string[]) => void) {
    set(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  }

  async function finish(skip = false) {
    if (!skip && roleChoice === "faculty") {
      await fetch("/api/faculty", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ department, designation }),
      });
    }
    await fetch("/api/profile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        interests: picked,
        skip,
        branch: guess?.branchLabel || undefined,
      }),
    });
    if (!skip) {
      for (const circleId of circles) {
        await fetch("/api/circles", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ circleId }),
        });
      }
    }
    router.push("/home");
  }

  return (
    <div>
      <header className="auth-nav">
        <BrandLockup />
        <div className="progress">
          <span className={`bar ${step >= 1 ? "on" : ""}`} />
          <span className={`bar ${step >= 2 ? "on" : ""}`} />
          <span className={`bar ${step >= 3 ? "on" : ""}`} />
          <span className="caption muted mono">{step} / 3</span>
        </div>
        <button className="btn btn-ghost" onClick={() => void finish(true)}>
          Skip for now
        </button>
      </header>
      <div className="onboard">
        {step === 1 ? (
          <>
            <div className="eyebrow">Step 1 · Your campus</div>
            <h1 className="h1">Where do you study?</h1>
            <p className="muted">We use this to pin notes, PYQs and VGU events to your batch.</p>
            {ready && canRequestFaculty ? (
              <div className="card" data-testid="role-choice">
                <strong>Student or Faculty/Staff?</strong>
                <p className="caption muted">This email is not a student roll number, so we ask before campus setup.</p>
                <div className="row" style={{ marginTop: 12 }}>
                  <button
                    className={`btn ${roleChoice === "student" ? "btn-primary" : "btn-secondary"}`}
                    type="button"
                    onClick={() => setRoleChoice("student")}
                  >
                    Student
                  </button>
                  <button
                    className={`btn ${roleChoice === "faculty" ? "btn-primary" : "btn-secondary"}`}
                    type="button"
                    onClick={() => setRoleChoice("faculty")}
                  >
                    Faculty/Staff
                  </button>
                </div>
                {roleChoice === "faculty" ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
                    <input
                      className="field"
                      value={department}
                      onChange={(event) => setDepartment(event.target.value)}
                      placeholder="Department"
                      aria-label="Department"
                    />
                    <input
                      className="field"
                      value={designation}
                      onChange={(event) => setDesignation(event.target.value)}
                      placeholder="Designation"
                      aria-label="Designation"
                    />
                    <p className="caption muted">An admin reviews faculty requests. Until then you stay a regular user.</p>
                  </div>
                ) : null}
              </div>
            ) : null}
            {guess ? (
              <div className="card" data-testid="student-prefill">
                Parsed from your email: {guess.year} · {guess.branchLabel} · roll {guess.roll}
              </div>
            ) : (
              <div className="card">{campusLine}</div>
            )}
            <button
              className="btn btn-primary"
              disabled={canRequestFaculty && (!roleChoice || (roleChoice === "faculty" && (!department.trim() || !designation.trim())))}
              onClick={() => setStep(2)}
            >
              Continue to interests →
            </button>
          </>
        ) : null}
        {step === 2 ? (
          <>
            <div className="card" style={{ background: "linear-gradient(135deg, var(--coral-soft), var(--sun-soft), var(--lilac-soft))" }}>
              <div className="eyebrow" style={{ color: "var(--coral)" }}>
                Step 2 of 3 · Vibe check
              </div>
              <h1 className="h1">What are you into this sem?</h1>
              <p className="muted">Pick 3+ topics so your feed & lounges feel right.</p>
            </div>
            <div>
              <div className="eyebrow">Engineering & Build</div>
              <div className="chips" style={{ marginTop: 12 }}>
                {BUILD.map((item) => (
                  <button
                    key={item}
                    className={`chip ${picked.includes(item) ? "chip-on" : ""}`}
                    onClick={() => toggle(picked, item, setPicked)}
                  >
                    {picked.includes(item) ? "✓ " : ""}
                    {item}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="eyebrow">Campus life & careers</div>
              <div className="chips" style={{ marginTop: 12 }}>
                {LIFE.map((item) => (
                  <button
                    key={item}
                    className={`chip ${picked.includes(item) ? "chip-on" : ""}`}
                    onClick={() => toggle(picked, item, setPicked)}
                  >
                    {picked.includes(item) ? "✓ " : ""}
                    {item}
                  </button>
                ))}
              </div>
            </div>
            <div className="space">
              <span className="caption muted mono">{status}</span>
              <div className="row">
                <button className="btn btn-secondary" onClick={() => setStep(1)}>
                  ← Back
                </button>
                <button className="btn btn-primary" disabled={!canContinue} onClick={() => setStep(3)}>
                  Continue to Circles →
                </button>
              </div>
            </div>
          </>
        ) : null}
        {step === 3 ? (
          <>
            <div className="eyebrow">Step 3 · Circles</div>
            <h1 className="h1">Join your batch circles</h1>
            <p className="muted">Each circle has one lounge. Item threads stay attached to notes, snippets and events.</p>
            {circleOptions.length === 0 ? (
              <p className="caption muted">No open circles right now — no stress, you can join later from Circles.</p>
            ) : null}
            {circleOptions.map((circle) => (
              <button
                key={circle.id}
                type="button"
                className={`card ${circles.includes(circle.id) ? "chip-on" : ""}`}
                aria-pressed={circles.includes(circle.id)}
                onClick={() => toggle(circles, circle.id, setCircles)}
              >
                {circles.includes(circle.id) ? "✓ " : ""}
                {circle.name}
              </button>
            ))}
            <div className="row">
              <button className="btn btn-secondary" onClick={() => setStep(2)}>
                ← Back
              </button>
              <button className="btn btn-primary" onClick={() => void finish(false)}>
                Enter campus →
              </button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
