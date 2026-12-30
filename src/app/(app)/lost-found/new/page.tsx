"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LOST_CATEGORIES } from "@/lib/lost-categories";

export default function NewLostFoundPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [category, setCategory] = useState("other");
  return (
    <div className="page lost-found-page" style={{ maxWidth: 640 }}>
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
            });
        }}
      >
        <select className="field" name="kind" defaultValue="found">
          <option value="found">Found</option>
          <option value="lost">Lost</option>
        </select>
        <input className="field" name="item" placeholder="Black bottle" required />
        <select className="field" name="category" value={category} onChange={(event) => setCategory(event.target.value)}>
          {LOST_CATEGORIES.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
        {category === "ID card" ? (
          <p className="caption">Don&apos;t show roll numbers. ID-card photos are blurred on the server.</p>
        ) : null}
        <input className="field" name="place" placeholder="Where" required />
        <input className="field" name="happenedAt" type="datetime-local" required />
        <input className="field" name="collectAt" placeholder="Where to collect" required />
        <input className="field" name="question" placeholder="Optional verification question" />
        <input className="field" name="photo" type="file" accept="image/*" />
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
