"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { listOfflineNotes, type OfflineNote } from "@/lib/offline-notes";

export default function SavedOfflinePage() {
  const [notes, setNotes] = useState<OfflineNote[] | null>(null);
  useEffect(() => {
    void listOfflineNotes().then(setNotes).catch(() => setNotes([]));
  }, []);
  if (!notes) return <div className="page">Loading saved notes…</div>;
  return (
    <div className="page">
      <div className="eyebrow">Library</div>
      <h1 className="h1">Saved offline</h1>
      {notes.length === 0 ? (
        <EmptyState title="Nothing saved yet" body="Open a note and tap Save offline to keep it for the metro or a dead campus Wi-Fi." />
      ) : (
        notes.map((note) => (
          <Link key={note.id} href={`/notes/${note.id}`} className="card space" style={{ marginTop: 12 }}>
            <strong>{note.title}</strong>
            <span className="caption muted">Saved offline</span>
          </Link>
        ))
      )}
    </div>
  );
}
