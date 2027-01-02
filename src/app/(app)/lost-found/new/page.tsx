"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BackLink } from "@/components/BackLink";
import { LOST_CATEGORIES } from "@/lib/lost-categories";

export default function NewLostFoundPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [category, setCategory] = useState("other");
  return (
    <div className="page lost-found-page" style={{ maxWidth: 640 }}>
      <BackLink href="/lost-found" label="Back to Lost & Found" />
      <h1 className="h1">Post Lost or Found</h1>
      <form
        className="card lost-found-identity"
        data-testid="lost-found-form"
        style={{ display: "flex", flexDirection: "column", gap: 8 }}
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void fetch("/api/lost-found", { method: "POST", body: form })
            .then(async (res) => {
              const data = (await res.json()) as { id?: string; error?: string };
              if (!res.ok) setError(data.error || "Could not post");
              else router.push(`/lost-found/${data.id}`);
            })
            .catch(() => setError("Could not reach the server. Try again."));
        }}
      >
        <label className="label">
          Lost or found
          <select className="field" style={{ marginTop: 6 }} name="kind" defaultValue="found">
            <option value="found">Found</option>
            <option value="lost">Lost</option>
          </select>
        </label>
        <label className="label">
          Item
          <input className="field" style={{ marginTop: 6 }} name="item" placeholder="Black bottle" required />
        </label>
        <label className="label">
          Category
          <select className="field" style={{ marginTop: 6 }} name="category" value={category} onChange={(event) => setCategory(event.target.value)}>
            {LOST_CATEGORIES.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        {category === "ID card" ? (
          <p className="caption">Don&apos;t show roll numbers. ID-card photos are blurred on the server.</p>
        ) : null}
        <label className="label">
          Where
          <input className="field" style={{ marginTop: 6 }} name="place" placeholder="Library lawn" required />
        </label>
        <label className="label">
          When
          <input className="field" style={{ marginTop: 6 }} name="happenedAt" type="datetime-local" required />
        </label>
        <label className="label">
          Where to collect
          <input className="field" style={{ marginTop: 6 }} name="collectAt" placeholder="Library desk" required />
        </label>
        <label className="label">
          Verification question (optional)
          <input className="field" style={{ marginTop: 6 }} name="question" placeholder="What sticker is on it?" />
        </label>
        <label className="label">
          Photo (optional)
          <input className="field" style={{ marginTop: 6 }} name="photo" type="file" accept="image/*" />
        </label>
        <label className="row">
          <input type="checkbox" name="photoSafe" required />
          Photo doesn&apos;t show the contents or ID details
        </label>
        <label className="row">
          <input type="checkbox" name="alertMatches" />
          Alert me if a matching Found item is posted
        </label>
        {error ? <div className="alert">{error}</div> : null}
        <button className="btn btn-primary" type="submit">
          Post
        </button>
      </form>
    </div>
  );
}
