"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type Initial = {
  name: string;
  handle: string;
  bio: string;
  branch: string;
  semester: number | null;
  section: string;
};

export function ProfileEditForm({ initial }: { initial: Initial }) {
  const router = useRouter();
  const [form, setForm] = useState({
    ...initial,
    semester: initial.semester ? String(initial.semester) : "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          profile: true,
          ...form,
          semester: form.semester ? Number(form.semester) : null,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not save profile");
        return;
      }
      router.push("/profile");
      router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card" onSubmit={(event) => void save(event)} style={{ display: "grid", gap: 14 }}>
      <label style={{ display: "grid", gap: 6 }}>
        <span className="caption muted">Display name</span>
        <input className="field" value={form.name} onChange={(event) => update("name", event.target.value)} maxLength={60} required />
      </label>
      <label style={{ display: "grid", gap: 6 }}>
        <span className="caption muted">Handle</span>
        <input
          className="field"
          value={form.handle}
          onChange={(event) => update("handle", event.target.value)}
          maxLength={31}
          placeholder="@yourhandle"
        />
      </label>
      <label style={{ display: "grid", gap: 6 }}>
        <span className="caption muted">Bio</span>
        <textarea
          className="field textarea"
          value={form.bio}
          onChange={(event) => update("bio", event.target.value)}
          maxLength={280}
          placeholder="A line about you"
        />
      </label>
      <div className="grid-3">
        <label style={{ display: "grid", gap: 6 }}>
          <span className="caption muted">Branch</span>
          <input className="field" value={form.branch} onChange={(event) => update("branch", event.target.value)} maxLength={40} placeholder="CS" />
        </label>
        <label style={{ display: "grid", gap: 6 }}>
          <span className="caption muted">Semester</span>
          <select className="field" value={form.semester} onChange={(event) => update("semester", event.target.value)}>
            <option value="">—</option>
            {Array.from({ length: 8 }, (_, i) => i + 1).map((semester) => (
              <option key={semester} value={String(semester)}>
                {semester}
              </option>
            ))}
          </select>
        </label>
        <label style={{ display: "grid", gap: 6 }}>
          <span className="caption muted">Section</span>
          <input className="field" value={form.section} onChange={(event) => update("section", event.target.value)} maxLength={10} placeholder="B" />
        </label>
      </div>
      {error ? <div className="alert">{error}</div> : null}
      <div className="row">
        <button className="btn btn-primary" type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save profile"}
        </button>
        <Link className="btn btn-secondary" href="/profile">
          Cancel
        </Link>
      </div>
    </form>
  );
}
