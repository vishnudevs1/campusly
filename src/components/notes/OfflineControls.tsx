"use client";

import { useEffect, useState } from "react";
import { isNoteOffline, listOfflineNotes, removeNoteOffline, saveNoteOffline } from "@/lib/offline-notes";

export function SavedOfflineBadge() {
  return (
    <span className="nr-tag nr-success" data-testid="saved-offline-badge">
      Saved offline
    </span>
  );
}

export function OfflineToggle({
  noteId,
  title,
  kind,
  fileUrl,
  sizeLabel,
}: {
  noteId: string;
  title: string;
  kind: string;
  fileUrl: string;
  sizeLabel: string;
}) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    void isNoteOffline(noteId).then(setOn);
  }, [noteId]);

  async function toggle() {
    if (on) {
      await removeNoteOffline(noteId);
      setOn(false);
      return;
    }
    await saveNoteOffline({
      id: noteId,
      title,
      kind,
      previewUrl: `/api/notes/${noteId}/preview`,
      fileUrl,
      savedAt: new Date().toISOString(),
    });
    setOn(true);
  }

  return (
    <div className="nr nr-card" data-testid="offline-toggle">
      <div className="nr-row nr-between">
        <div>
          <div className="nr-sm-title" id={`save-${noteId}`}>
            Save for offline
          </div>
          <div className="nr-meta">Available without internet · {sizeLabel}</div>
        </div>
        <button
          type="button"
          className="nr-switch"
          role="switch"
          aria-checked={on}
          aria-labelledby={`save-${noteId}`}
          onClick={() => void toggle()}
        >
          <span />
        </button>
      </div>
      {on ? <SavedOfflineBadge /> : null}
    </div>
  );
}

export function OfflineBanner() {
  const [offline, setOffline] = useState(false);
  const [count, setCount] = useState(0);
  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    void listOfflineNotes().then((notes) => setCount(notes.length)).catch(() => undefined);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  if (!offline) return null;
  return (
    <div className="frosted nr-banner" role="status" data-testid="offline-banner">
      <span className="nr-grow">You&apos;re offline — showing {count} saved notes</span>
    </div>
  );
}
