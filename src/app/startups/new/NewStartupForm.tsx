"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BackLink } from "@/components/BackLink";
import { STARTUP_CATEGORIES, STARTUP_STAGES } from "@/lib/startup-options";

export function NewStartupForm({ defaultFounder, defaultContact }: { defaultFounder: string; defaultContact: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [hiring, setHiring] = useState(false);
  const [founders, setFounders] = useState([{ name: defaultFounder, email: "" }]);
  const [roles, setRoles] = useState([{ title: "", link: "" }]);

  async function onSubmit(formData: FormData) {
    setError("");
    const res = await fetch("/api/startups", { method: "POST", body: formData });
    const data = (await res.json()) as { id?: string; error?: string };
    if (!res.ok || !data.id) {
      setError(data.error ?? "Could not submit");
      return;
    }
    router.push(`/startups/${data.id}`);
  }

  return (
    <div className="page page-startups" style={{ maxWidth: 640 }}>
      <BackLink href="/startups" label="Back to Startups" />
      <h1 className="h1">Submit a startup</h1>
      <p className="muted">Student and alumni startups appear on the public directory after an admin or moderator approves them.</p>
      <form action={onSubmit} className="card" data-testid="startup-form" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <label className="label">
          Startup name
          <input className="field" name="name" required maxLength={80} />
        </label>
        <label className="label">
          One-liner
          <input className="field" name="oneLiner" required minLength={8} maxLength={140} placeholder="What you do, in one sentence" />
        </label>
        <label className="label">
          About
          <textarea className="field textarea" name="description" maxLength={2000} />
        </label>
        <div className="grid-2">
          <label className="label">
            Stage
            <select className="field" name="stage" defaultValue="Idea">
              {STARTUP_STAGES.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label className="label">
            Category
            <select className="field" name="category" defaultValue="Campus">
              {STARTUP_CATEGORIES.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="label">
          Logo
          <input className="field" name="logo" type="file" accept="image/*" />
        </label>
        <label className="label">
          Website
          <input className="field" name="website" type="url" placeholder="https://" />
        </label>
        <label className="label">
          Contact email or link
          <input className="field" name="contact" required defaultValue={defaultContact} placeholder="hello@startup.in or https://" />
        </label>
        <div className="grid-2">
          <label className="label">
            Instagram
            <input className="field" name="instagram" type="url" placeholder="https://" />
          </label>
          <label className="label">
            LinkedIn
            <input className="field" name="linkedin" type="url" placeholder="https://" />
          </label>
          <label className="label">
            X
            <input className="field" name="x" type="url" placeholder="https://" />
          </label>
          <label className="label">
            GitHub
            <input className="field" name="github" type="url" placeholder="https://" />
          </label>
        </div>
        <div>
          <div className="label">Founders</div>
          {founders.map((founder, index) => (
            <div key={index} className="grid-2" style={{ marginTop: 8 }}>
              <input
                className="field"
                name="founderName"
                required
                value={founder.name}
                placeholder="Founder name"
                onChange={(event) =>
                  setFounders((current) => current.map((item, i) => (i === index ? { ...item, name: event.target.value } : item)))
                }
              />
              <input
                className="field"
                name="founderEmail"
                type="email"
                value={founder.email}
                placeholder="Campusly email (optional)"
                onChange={(event) =>
                  setFounders((current) => current.map((item, i) => (i === index ? { ...item, email: event.target.value } : item)))
                }
              />
            </div>
          ))}
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => setFounders((current) => [...current, { name: "", email: "" }])}
          >
            Add founder
          </button>
        </div>
        <label className="row">
          <input
            type="checkbox"
            name="hiring"
            checked={hiring}
            onChange={(event) => setHiring(event.target.checked)}
          />
          We&apos;re hiring
        </label>
        {hiring ? (
          <>
            <label className="label">
              Careers or apply link
              <input className="field" name="careersUrl" type="url" required placeholder="https://" />
            </label>
            <div>
              <div className="label">Open roles (optional)</div>
              {roles.map((role, index) => (
                <div key={index} className="grid-2" style={{ marginTop: 8 }}>
                  <input
                    className="field"
                    name="roleTitle"
                    value={role.title}
                    placeholder="Role title"
                    onChange={(event) =>
                      setRoles((current) => current.map((item, i) => (i === index ? { ...item, title: event.target.value } : item)))
                    }
                  />
                  <input
                    className="field"
                    name="roleLink"
                    type="url"
                    value={role.link}
                    placeholder="https://"
                    onChange={(event) =>
                      setRoles((current) => current.map((item, i) => (i === index ? { ...item, link: event.target.value } : item)))
                    }
                  />
                </div>
              ))}
              <button className="btn btn-ghost" type="button" onClick={() => setRoles((current) => [...current, { title: "", link: "" }])}>
                Add role
              </button>
            </div>
          </>
        ) : null}
        {error ? <div className="alert">{error}</div> : null}
        <button className="btn btn-primary" type="submit">
          Submit for review
        </button>
      </form>
    </div>
  );
}
