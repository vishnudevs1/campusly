"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { STARTUP_CATEGORIES, STARTUP_STAGES } from "@/lib/startup-options";

export function StartupSubmitForm({
  defaultFounders,
  defaultContact,
  startupId,
  heading = "Submit your startup",
  initial,
}: {
  defaultFounders: string;
  defaultContact: string;
  startupId?: string;
  heading?: string;
  initial?: {
    name?: string;
    oneLiner?: string;
    description?: string;
    stage?: (typeof STARTUP_STAGES)[number];
    category?: (typeof STARTUP_CATEGORIES)[number];
    founders?: string;
    contact?: string;
    hiring?: boolean;
    roleTitle?: string;
    roleApply?: string;
  };
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [name, setName] = useState(initial?.name ?? "");
  const [oneLiner, setOneLiner] = useState(initial?.oneLiner ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [founders, setFounders] = useState(initial?.founders ?? defaultFounders);
  const [contact, setContact] = useState(initial?.contact ?? defaultContact);
  const [hiring, setHiring] = useState(initial?.hiring ?? false);
  const [roleTitle, setRoleTitle] = useState(initial?.roleTitle ?? "");
  const [roleApply, setRoleApply] = useState(initial?.roleApply ?? "");
  const [stage, setStage] = useState<(typeof STARTUP_STAGES)[number]>(initial?.stage ?? "MVP");
  const [category, setCategory] = useState<(typeof STARTUP_CATEGORIES)[number]>(initial?.category ?? "Campus");
  const [logo, setLogo] = useState<File | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const formData = new FormData();
    formData.set("name", name);
    formData.set("oneLiner", oneLiner);
    formData.set("description", description);
    formData.set("founders", founders);
    formData.set("contact", contact);
    formData.set("website", "");
    formData.set("stage", stage);
    formData.set("category", category);
    if (hiring) {
      formData.set("hiring", "true");
      formData.set("roleTitle", roleTitle);
      formData.set("roleApply", roleApply);
    }
    if (logo) formData.set("logo", logo);
    if (startupId) formData.set("id", startupId);
    const res = await fetch("/api/startups", { method: "POST", body: formData });
    const data = (await res.json()) as { id?: string; error?: string };
    if (!res.ok || !data.id) {
      setError(data.error ?? "Could not submit startup");
      return;
    }
    router.push(`/startups/submitted?id=${encodeURIComponent(data.id)}`);
  }

  return (
    <div className="page page-startups" style={{ maxWidth: 720 }}>
      <div className="space">
        <Link href="/startups" className="caption muted">
          ← Back to VGU Startups
        </Link>
        <span className="caption muted">VGU only</span>
      </div>
      <h1 className="h1">{heading}</h1>
      <div className="alert startup-verify-note">
        Submissions are verified by Campusly admins within 24 hours before going live on VGU Startups.
      </div>
      <form onSubmit={(event) => void onSubmit(event)} className="card startup-submit" data-testid="startup-form">
        <label className="label">
          Startup logo
          <span className="caption muted" style={{ display: "block" }}>
            Square PNG or SVG · max 2 MB
          </span>
          <input
            className="field"
            name="logo"
            type="file"
            accept="image/png,image/svg+xml,image/*"
            onChange={(event) => setLogo(event.target.files?.[0] ?? null)}
          />
        </label>
        <label className="label">
          Startup name *
          <input className="field" name="name" required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="label">
          <span className="space">
            One-liner * <span className="caption muted">{oneLiner.length} / 90</span>
          </span>
          <input
            className="field"
            name="oneLiner"
            required
            minLength={8}
            maxLength={90}
            value={oneLiner}
            onChange={(event) => setOneLiner(event.target.value)}
          />
        </label>
        <div>
          <div className="label">Stage *</div>
          <div className="filter-row">
            {STARTUP_STAGES.map((value) => (
              <button key={value} type="button" className={`chip ${stage === value ? "chip-on" : ""}`} onClick={() => setStage(value)}>
                {value}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="label">Domain *</div>
          <div className="filter-row">
            {STARTUP_CATEGORIES.map((value) => (
              <button
                key={value}
                type="button"
                className={`chip ${category === value ? "chip-on" : ""}`}
                onClick={() => setCategory(value)}
              >
                {value}
              </button>
            ))}
          </div>
        </div>
        <label className="label">
          Founders & VGU batch *
          <input
            className="field"
            name="founders"
            required
            value={founders}
            onChange={(event) => setFounders(event.target.value)}
            placeholder="Ishaan Jain (B.Tech CSE '26), Riya Sen (MBA '26)"
          />
        </label>
        <label className="label">
          About / pitch *
          <textarea
            className="field textarea"
            name="description"
            required
            minLength={8}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>
        <label className="row">
          <input type="checkbox" checked={hiring} onChange={(event) => setHiring(event.target.checked)} />
          Hiring / open roles
        </label>
        {hiring ? (
          <div className="grid-2">
            <input
              className="field"
              name="roleTitle"
              aria-label="Role title"
              placeholder="UI/UX Designer (Part-time)"
              value={roleTitle}
              onChange={(event) => setRoleTitle(event.target.value)}
            />
            <input
              className="field"
              name="roleApply"
              aria-label="Role apply URL or founder email"
              placeholder="Apply URL or founder email"
              value={roleApply}
              onChange={(event) => setRoleApply(event.target.value)}
            />
          </div>
        ) : null}
        <label className="label">
          Website & contact email *
          <input
            className="field"
            name="contact"
            required
            value={contact}
            onChange={(event) => setContact(event.target.value)}
            placeholder="https://medslot.in · founders@medslot.in"
          />
        </label>
        {error ? (
          <div className="alert" data-testid="startup-submit-error" role="alert">
            <strong>Couldn&apos;t submit startup</strong>
            <p>{error}. Fix the highlighted fields and try again.</p>
            <button className="btn btn-primary" type="submit">
              Review & retry
            </button>
          </div>
        ) : (
          <button className="btn btn-primary" type="submit">
            Submit startup for review
          </button>
        )}
      </form>
    </div>
  );
}
