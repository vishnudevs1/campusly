"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AudiencePicker } from "@/components/AudiencePicker";
import { BackLink } from "@/components/BackLink";

export default function NewSnippetPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  async function onSubmit(formData: FormData) {
    const res = await fetch("/api/snippets", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: formData.get("title"),
        language: formData.get("language"),
        code: formData.get("code"),
        description: formData.get("description"),
        linkedNoteId: formData.get("linkedNoteId") || undefined,
        visibility: formData.get("visibility") || "circle",
        recipientIds: String(formData.get("recipientIds") || "")
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean),
        batches: String(formData.get("batches") || "")
          .split("|")
          .map((value) => value.trim())
          .filter(Boolean),
        groupIds: String(formData.get("groupIds") || "")
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean),
      }),
    });
    const data = (await res.json()) as { id?: string; error?: string };
    if (!res.ok || !data.id) {
      setError(data.error ?? "Could not save");
      return;
    }
    router.push(`/snippets/${data.id}`);
  }
  return (
    <div className="page" style={{ maxWidth: 640 }}>
      <BackLink href="/snippets" label="Back to Snippets" />
      <h1 className="h1">New snippet</h1>
      <form action={onSubmit} className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <input className="field" name="title" placeholder="Title" required />
        <select className="field" name="language" defaultValue="TypeScript">
          {["Solidity", "C++", "Python", "TypeScript", "SQL"].map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        <textarea className="field textarea" name="code" placeholder="Code" required />
        <textarea className="field textarea" name="description" placeholder="What it does" />
        <AudiencePicker />
        {error ? <div className="alert">{error}</div> : null}
        <button className="btn btn-primary" type="submit">
          Save snippet
        </button>
      </form>
    </div>
  );
}
