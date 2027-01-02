"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AudiencePicker } from "@/components/AudiencePicker";
import { BackLink } from "@/components/BackLink";

export default function NewNotePage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [fileLabel, setFileLabel] = useState("");
  const [semester, setSemester] = useState("4");
  const [section, setSection] = useState("B");

  useEffect(() => {
    void fetch("/api/profile")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: { branch?: string | null; semester?: number | null; section?: string | null } } | null) => {
        if (!data?.user) return;
        if (data.user.semester) setSemester(String(data.user.semester));
        if (data.user.section) setSection(data.user.section);
      })
      .catch(() => undefined);
  }, []);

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
          <label className="card" style={{ borderStyle: "dashed" }}>
            <input
              type="file"
              name="file"
              accept=".pdf,image/*"
              aria-label="Note file"
              onChange={(event) => {
                const file = event.target.files?.[0];
                setFileLabel(file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB` : "");
              }}
            />
            <div className="caption muted">{fileLabel || "PDF or images up to 8 MB"}</div>
          </label>
          <label className="label">
            Title
            <input className="field" name="title" required />
          </label>
          <div className="grid-2">
            <select className="field" name="branch" defaultValue="B.Tech CS" aria-label="Branch">
              <option value="B.Tech CS">B.Tech CS</option>
            </select>
            <select className="field" name="semester" value={semester} onChange={(event) => setSemester(event.target.value)} aria-label="Semester">
              {Array.from({ length: 8 }, (_, index) => index + 1).map((value) => (
                <option key={value} value={String(value)}>
                  Sem {value}
                </option>
              ))}
            </select>
            <select className="field" name="section" value={section} onChange={(event) => setSection(event.target.value)} aria-label="Section">
              {["A", "B", "C", "D"].map((value) => (
                <option key={value} value={value}>
                  Sec {value}
                </option>
              ))}
            </select>
            <input className="field" name="unit" placeholder="Unit" aria-label="Unit" />
          </div>
          <select className="field" name="kind" defaultValue="note" aria-label="Kind">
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
