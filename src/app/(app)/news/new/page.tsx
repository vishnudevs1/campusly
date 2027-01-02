"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BackLink } from "@/components/BackLink";

export default function NewNewsPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  async function onSubmit(formData: FormData) {
    const res = await fetch("/api/news", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: formData.get("title"),
        url: formData.get("url"),
        summary: formData.get("summary"),
        category: formData.get("category"),
      }),
    });
    const data = (await res.json()) as { id?: string; error?: string };
    if (!res.ok) {
      setError(data.error ?? "Could not save");
      return;
    }
    router.push("/news");
  }
  return (
    <div className="page" style={{ maxWidth: 640 }}>
      <BackLink href="/news" label="Back to News" />
      <h1 className="h1">Submit a link</h1>
      <p className="muted" style={{ marginBottom: 12 }}>
        Links appear on the campus news page after an admin or moderator approves them.
      </p>
      <form
        action={onSubmit}
        className="card"
        style={{ display: "flex", flexDirection: "column", gap: 12 }}
      >
        <label className="label">
          Title
          <input className="field" style={{ marginTop: 6 }} name="title" placeholder="Title" required />
        </label>
        <label className="label">
          Link
          <input className="field" style={{ marginTop: 6 }} name="url" type="url" placeholder="https://" required />
        </label>
        <label className="label">
          Why it matters
          <textarea className="field textarea" style={{ marginTop: 6 }} name="summary" placeholder="One or two lines for students" />
        </label>
        <label className="label">
          Category
          <select className="field" style={{ marginTop: 6 }} name="category" defaultValue="Campus">
            <option>Campus</option>
            <option>Tech</option>
            <option>Placements</option>
          </select>
        </label>
        {error ? <div className="alert">{error}</div> : null}
        <button className="btn btn-primary" type="submit">
          Share link
        </button>
      </form>
    </div>
  );
}
