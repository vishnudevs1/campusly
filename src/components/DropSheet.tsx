"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { AudiencePicker } from "@/components/AudiencePicker";
import { BackLink } from "@/components/BackLink";

type DropKind =
  | "forms"
  | "deadlines"
  | "notes"
  | "snippets"
  | "news"
  | "notices"
  | "events"
  | "lost-found"
  | "startups";

type DropFieldValue = string | boolean | number | null;

type Draft = {
  destination: DropKind | "not-sure";
  bestGuess: DropKind;
  confidence: number;
  title: string;
  sourceUrl: string;
  fields: Record<string, DropFieldValue>;
  reasons: string[];
  assumed: string[];
};

type Duplicate = { kind: DropKind; id: string; title: string; href: string };

type PreviewResponse = {
  draft: Draft;
  duplicate: Duplicate | null;
  submission?: { text: string; sourceUrl: string; fromPdf: boolean };
  error?: string;
};

type ConfirmResponse = {
  id: string;
  href: string;
  destination: DropKind;
  personal?: boolean;
  queued?: boolean;
  error?: string;
};

type FieldDef = {
  key: string;
  label: string;
  type?: "text" | "textarea" | "datetime-local" | "select" | "checkbox";
  options?: Array<{ value: string; label: string }>;
  placeholder?: string;
};

const KIND_LABELS: Record<DropKind, string> = {
  forms: "Forms",
  deadlines: "Deadlines",
  notes: "Notes & PYQs",
  snippets: "Snippets",
  news: "News",
  notices: "Notices",
  events: "Events",
  "lost-found": "Lost & Found",
  startups: "Startups",
};

const KIND_ORDER: DropKind[] = [
  "forms",
  "deadlines",
  "notes",
  "snippets",
  "news",
  "notices",
  "events",
  "lost-found",
  "startups",
];

function opts(values: string[]) {
  return values.map((value) => ({ value, label: value }));
}

const FIELD_DEFS: Record<DropKind, FieldDef[]> = {
  forms: [
    { key: "url", label: "Form link", placeholder: "https://forms.gle/..." },
    { key: "deadline", label: "Fill it by", type: "datetime-local" },
    { key: "note", label: "Note (optional)", placeholder: "Who needs to fill it" },
    {
      key: "audience",
      label: "Who needs to fill it",
      type: "select",
      options: [
        { value: "everyone", label: "Everyone" },
        { value: "batch", label: "My batch" },
      ],
    },
    { key: "mandatory", label: "Mandatory for all students", type: "checkbox" },
  ],
  deadlines: [
    { key: "dueAt", label: "Due by", type: "datetime-local" },
    {
      key: "kind",
      label: "What is it",
      type: "select",
      options: opts(["exam", "assignment"]),
    },
    { key: "subject", label: "Subject (optional)", placeholder: "DBMS" },
  ],
  notes: [
    { key: "body", label: "Notes text", type: "textarea" },
    { key: "subject", label: "Subject", placeholder: "Operating Systems" },
    { key: "unit", label: "Unit (optional)", placeholder: "Unit 3" },
    { key: "branch", label: "Branch (optional)", placeholder: "CS" },
    { key: "semester", label: "Semester (optional)", placeholder: "4" },
  ],
  snippets: [
    { key: "language", label: "Language", placeholder: "TypeScript" },
    { key: "code", label: "Code", type: "textarea" },
    { key: "description", label: "What it does (optional)", placeholder: "One line is plenty" },
  ],
  news: [
    { key: "url", label: "Link", placeholder: "https://" },
    { key: "summary", label: "Why it matters", type: "textarea" },
    {
      key: "category",
      label: "Category",
      type: "select",
      options: opts(["Campus", "Tech", "Placements"]),
    },
  ],
  notices: [
    { key: "summary", label: "Summary", type: "textarea" },
    {
      key: "category",
      label: "Category",
      type: "select",
      options: opts(["exam", "fee", "event", "holiday", "placement", "general"]),
    },
    { key: "deadline", label: "Deadline (optional)", type: "datetime-local" },
    { key: "department", label: "Department (optional)", placeholder: "Examination Cell" },
    { key: "audience", label: "Who it's for (optional)", placeholder: "All students" },
  ],
  events: [
    { key: "startsAt", label: "Starts at", type: "datetime-local" },
    { key: "place", label: "Venue", placeholder: "VGU Auditorium" },
    { key: "description", label: "About it", type: "textarea" },
    {
      key: "category",
      label: "Category",
      type: "select",
      options: opts(["Hackathons", "Tech", "Cultural", "Workshops", "Study group", "Fest side event", "Meetup"]),
    },
  ],
  "lost-found": [
    { key: "item", label: "Item", placeholder: "Black bottle" },
    {
      key: "kind",
      label: "Lost or found",
      type: "select",
      options: [
        { value: "lost", label: "Lost" },
        { value: "found", label: "Found" },
      ],
    },
    {
      key: "category",
      label: "Category",
      type: "select",
      options: opts(["ID card", "phone", "keys", "bottle", "bag", "books", "other"]),
    },
    { key: "place", label: "Where", placeholder: "Library lawn" },
    { key: "happenedAt", label: "When", type: "datetime-local" },
    { key: "collectAt", label: "Where to collect", placeholder: "Library desk" },
    { key: "question", label: "Verification question (optional)", placeholder: "What sticker is on it?" },
  ],
  startups: [
    { key: "oneLiner", label: "One-liner", placeholder: "What you do in one line" },
    { key: "description", label: "Description", type: "textarea" },
    {
      key: "stage",
      label: "Stage",
      type: "select",
      options: opts(["Idea", "MVP", "Live", "Funded"]),
    },
    {
      key: "category",
      label: "Category",
      type: "select",
      options: opts(["Campus", "EdTech", "HealthTech", "AI / SaaS", "AgriTech", "Logistics", "Commerce", "CleanTech"]),
    },
    { key: "website", label: "Website (optional)", placeholder: "https://" },
    { key: "contact", label: "Contact (email or link)", placeholder: "you@vgu.ac.in" },
    { key: "founders", label: "Founders", placeholder: "Vishnu Kumar, Riya Sharma" },
    { key: "hiring", label: "Hiring right now", type: "checkbox" },
  ],
};

function toLocalInput(value: unknown): string {
  const raw = String(value ?? "");
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
  if (!hasZone) {
    const match = raw.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
    if (match) return `${match[1]}T${match[2]}`;
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return `${raw}T23:59`;
  }
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    const ist = new Date(parsed.getTime() + 330 * 60_000);
    return ist.toISOString().slice(0, 16);
  }
  return "";
}

function initialFields(fields: Record<string, DropFieldValue>): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {};
  for (const [key, value] of Object.entries(fields)) {
    out[key] = typeof value === "boolean" ? value : String(value ?? "");
  }
  return out;
}

export function DropSheet() {
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [destination, setDestination] = useState<DropKind | "">("");
  const [title, setTitle] = useState("");
  const [fields, setFields] = useState<Record<string, string | boolean>>({});
  const [result, setResult] = useState<ConfirmResponse | null>(null);
  const previewForm = useRef<HTMLFormElement | null>(null);

  async function readSubmission(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setResult(null);
    setBusy(true);
    try {
      let res: Response;
      if (file) {
        const form = new FormData();
        form.set("text", text);
        form.set("file", file);
        res = await fetch("/api/drop", { method: "POST", body: form });
      } else {
        res = await fetch("/api/drop", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "preview", text }),
        });
      }
      const data = (await res.json()) as PreviewResponse;
      if (!res.ok) {
        setError(data.error || "Couldn't read that — try again");
        setPreview(null);
        return;
      }
      setPreview(data);
      setDestination(data.draft.destination === "not-sure" ? "" : data.draft.destination);
      setTitle(data.draft.title);
      setFields(initialFields(data.draft.fields));
    } catch {
      setError("Couldn't reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function confirm(event: React.FormEvent) {
    event.preventDefault();
    if (!destination) {
      setError("Pick a section first");
      return;
    }
    setBusy(true);
    setError("");
    const payloadFields: Record<string, string | boolean> = { ...fields };
    if (destination === "notes" || destination === "snippets") {
      const formData = previewForm.current ? new FormData(previewForm.current) : null;
      if (formData) {
        payloadFields.visibility = String(formData.get("visibility") ?? "circle");
        payloadFields.recipientIds = String(formData.get("recipientIds") ?? "");
        payloadFields.batches = String(formData.get("batches") ?? "");
        payloadFields.groupIds = String(formData.get("groupIds") ?? "");
      }
    }
    try {
      const res = await fetch("/api/drop", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "confirm",
          destination,
          title,
          sourceUrl: preview?.submission?.sourceUrl ?? preview?.draft.sourceUrl ?? "",
          text: preview?.submission?.text ?? "",
          fields: payloadFields,
        }),
      });
      const data = (await res.json()) as ConfirmResponse;
      if (!res.ok) {
        setError(data.error || "Couldn't drop it — try again");
        return;
      }
      setResult(data);
      setPreview(null);
    } catch {
      setError("Couldn't reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function renderField(def: FieldDef) {
    const value = fields[def.key];
    if (def.type === "checkbox") {
      return (
        <label key={def.key} className="row">
          <input
            type="checkbox"
            data-testid={`drop-field-${def.key}`}
            checked={Boolean(value)}
            onChange={(event) => setFields((current) => ({ ...current, [def.key]: event.target.checked }))}
          />
          {def.label}
        </label>
      );
    }
    if (def.type === "select") {
      return (
        <label key={def.key} className="label">
          {def.label}
          <select
            className="field"
            style={{ marginTop: 6 }}
            data-testid={`drop-field-${def.key}`}
            value={String(value ?? "")}
            onChange={(event) => setFields((current) => ({ ...current, [def.key]: event.target.value }))}
          >
            <option value="">Pick one</option>
            {(def.options ?? []).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      );
    }
    if (def.type === "textarea") {
      return (
        <label key={def.key} className="label">
          {def.label}
          <textarea
            className="field textarea"
            style={{ marginTop: 6 }}
            data-testid={`drop-field-${def.key}`}
            placeholder={def.placeholder}
            value={String(value ?? "")}
            onChange={(event) => setFields((current) => ({ ...current, [def.key]: event.target.value }))}
          />
        </label>
      );
    }
    return (
      <label key={def.key} className="label">
        {def.label}
        <input
          className="field"
          style={{ marginTop: 6 }}
          data-testid={`drop-field-${def.key}`}
          type={def.type === "datetime-local" ? "datetime-local" : "text"}
          placeholder={def.placeholder}
          value={def.type === "datetime-local" ? toLocalInput(value) : String(value ?? "")}
          onChange={(event) => setFields((current) => ({ ...current, [def.key]: event.target.value }))}
        />
      </label>
    );
  }

  const draft = preview?.draft;
  const duplicate = preview?.duplicate;

  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <BackLink href="/home" label="Back to home" />
      <div className="eyebrow">Drop bot</div>
      <h1 className="h1">Drop anything. We&apos;ll sort it.</h1>
      <p className="muted" style={{ marginBottom: 16 }}>
        Paste a WhatsApp message, drop a link or a PDF. We&apos;ll work out where it belongs — you just give it a look and hit confirm.
      </p>

      <form
        className="card"
        style={{ display: "flex", flexDirection: "column", gap: 10 }}
        onSubmit={readSubmission}
      >
        <textarea
          className="field textarea"
          data-testid="drop-text"
          aria-label="Paste text or a link"
          placeholder="Paste the message, the link, or anything from the group..."
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={4}
        />
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <label className="label" style={{ flex: 1, minWidth: 220 }}>
            Or drop a PDF
            <input
              className="field"
              style={{ marginTop: 6 }}
              data-testid="drop-file"
              type="file"
              accept="application/pdf,.pdf"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
          </label>
          <button
            className="btn btn-primary"
            data-testid="drop-read"
            type="submit"
            disabled={busy || (!text.trim() && !file)}
          >
            {busy ? "Reading..." : "Sort it out"}
          </button>
        </div>
      </form>

      {error ? (
        <div className="alert" data-testid="drop-error" style={{ marginTop: 12 }}>
          {error}
        </div>
      ) : null}

      {draft ? (
        <form
          className="card"
          data-testid="drop-preview"
          style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 14 }}
          onSubmit={confirm}
          ref={previewForm}
        >
          <div className="space" style={{ alignItems: "center" }}>
            <div>
              <div className="eyebrow">Looks like</div>
              <strong data-testid="drop-classifier-result">
                {draft.destination === "not-sure" ? "Not sure yet" : KIND_LABELS[draft.destination]}
              </strong>
            </div>
            <span className="caption muted" data-testid="drop-confidence">
              {Math.round(draft.confidence * 100)}% sure
            </span>
          </div>
          {draft.destination === "not-sure" ? (
            <p className="alert">
              Not sure where this one goes — pick the best spot below. Closest guess:{" "}
              {KIND_LABELS[draft.bestGuess]}.
            </p>
          ) : null}
          {duplicate ? (
            <p className="alert" data-testid="drop-duplicate">
              You already dropped this in {KIND_LABELS[duplicate.kind]}: {duplicate.title}.{" "}
              <Link href={duplicate.href}>Open it</Link>
            </p>
          ) : null}
          <label className="label">
            Send it to
            <select
              className="field"
              style={{ marginTop: 6 }}
              data-testid="drop-destination"
              value={destination}
              onChange={(event) => setDestination(event.target.value as DropKind | "")}
            >
              <option value="">Pick a section</option>
              {KIND_ORDER.map((kind) => (
                <option key={kind} value={kind}>
                  {KIND_LABELS[kind]}
                </option>
              ))}
            </select>
          </label>
          {destination ? (
            <>
              <label className="label">
                {destination === "startups" ? "Startup name" : destination === "lost-found" ? "Headline" : "Title"}
                <input
                  className="field"
                  style={{ marginTop: 6 }}
                  data-testid="drop-title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </label>
              {FIELD_DEFS[destination].map(renderField)}
              {destination === "notes" || destination === "snippets" ? (
                <AudiencePicker namePrefix="drop-" />
              ) : null}
              <button className="btn btn-primary" data-testid="drop-confirm" type="submit" disabled={busy}>
                {busy ? "Dropping..." : `Drop it in ${KIND_LABELS[destination]}`}
              </button>
            </>
          ) : null}
        </form>
      ) : null}

      {result ? (
        <div className="card" data-testid="drop-result" style={{ marginTop: 14 }}>
          <strong>You&apos;re in.</strong> Dropped it into {KIND_LABELS[result.destination]}.{" "}
          <Link href={result.href}>Take a look →</Link>
          {result.personal ? (
            <p className="caption" style={{ marginTop: 6 }}>
              Saved as your personal form reminder.
            </p>
          ) : null}
          {result.queued ? (
            <p className="caption" style={{ marginTop: 6 }}>
              It&apos;s in the Notices review queue now.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
