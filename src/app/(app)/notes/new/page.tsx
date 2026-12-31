"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AudiencePicker } from "@/components/AudiencePicker";
import { BackLink } from "@/components/BackLink";

export default function NewNotePage() {
  const router = useRouter();
  const [error, setError] = useState("");

  async function onSubmit(formData: FormData) {
    const file = formData.get("file");
    if (file instanceof File && file.size > 0) {
      if (file.size > 8 * 1024 * 1024) {
        setError("Upload failed — file exceeds 8 MB");
        return;
      }
      const signed = await fetch("/api/uploads/sign", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind: "note",
          mime: file.type || "application/octet-stream",
          name: file.name,
          size: file.size,
        }),
      });
      const ticket = (await signed.json()) as { id?: string; uploadUrl?: string; error?: string };
      if (!signed.ok || !ticket.id || !ticket.uploadUrl) {
        setError(ticket.error ?? "Upload failed — file exceeds 8 MB");
        return;
      }
      const put = await fetch(ticket.uploadUrl, {
        method: "PUT",
        body: file,
        headers: { "content-type": file.type || "application/octet-stream" },
      });
      if (!put.ok) {
        setError("Upload failed");
        return;
      }
      formData.set("uploadId", ticket.id);
      formData.delete("file");
    }
    const res = await fetch("/api/notes", { method: "POST", body: formData });
    const data = (await res.json()) as { id?: string; error?: string };
    if (!res.ok || !data.id) {
      setError(data.error ?? "Upload failed — file exceeds 8 MB");
      return;
    }
    router.refresh();
    router.push(`/notes/${data.id}`);
  }

  return (
    <div className="page" style={{ maxWidth: 640 }}>
      <BackLink href="/notes" label="Back to Notes & PYQs" />
      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="space">
          <div>
            <h1 className="h2">Upload Note or PYQ</h1>
            <p className="caption muted">PDF, Markdown, Doc, or scanned images up to 8 MB. You can report a bad upload later.</p>
          </div>
        </div>
        <form action={onSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="card" style={{ borderStyle: "dashed" }}>
            <input type="file" name="file" accept=".pdf,image/*" />
            <div className="caption muted">3.4 MB · 18 pages · Ready</div>
          </div>
          <label className="label">
            Title
            <input className="field" name="title" defaultValue="Unit 3: Dynamic Programming & Trees Handwritten Notes" required />
          </label>
          <div className="grid-2">
            <select className="field" name="branch" defaultValue="CS">
              <option>B.Tech CS</option>
            </select>
            <select className="field" name="semester" defaultValue="4">
              <option>Sem 4</option>
            </select>
            <select className="field" name="section" defaultValue="B">
              <option>Sec B</option>
            </select>
            <input className="field" name="unit" defaultValue="Unit 3" />
          </div>
          <select className="field" name="kind" defaultValue="note">
            <option value="note">Note</option>
            <option value="pyq">PYQ</option>
          </select>
          <label className="label">
            Attach snippet (optional)
            <input className="field" name="attachedSnippetId" placeholder="snip-knapsack" />
          </label>
          <textarea className="field textarea" name="body" placeholder="Summary or notes" />
          <AudiencePicker />
          {error ? <div className="alert">{error}</div> : null}
          <div className="space">
            <span className="caption muted">Default audience is your circle. Public links are only for Everyone at VGU.</span>
            <div className="row">
              <button className="btn btn-secondary" type="button">
                Preview
              </button>
              <button className="btn btn-primary" type="submit">
                Publish note
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
