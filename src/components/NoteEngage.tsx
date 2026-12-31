"use client";

import { useState } from "react";
import { OptimisticAction } from "@/lib/optimistic";

export function NoteEngage({
  noteId,
  likes,
  saves,
  liked = false,
  saved = false,
}: {
  noteId: string;
  likes: number;
  saves: number;
  liked?: boolean;
  saved?: boolean;
}) {
  const [likeCount, setLikeCount] = useState(likes);
  const [saveCount, setSaveCount] = useState(saves);
  const [isLiked, setIsLiked] = useState(liked);
  const [isSaved, setIsSaved] = useState(saved);

  return (
    <>
      <button
        className={`chip ${isLiked ? "chip-on" : ""}`}
        type="button"
        data-testid="note-like"
        onClick={() => {
          if (isLiked) return;
          void OptimisticAction.run({
            apply: () => {
              setIsLiked(true);
              setLikeCount((n) => n + 1);
            },
            rollback: () => {
              setIsLiked(false);
              setLikeCount((n) => Math.max(0, n - 1));
            },
            request: () =>
              fetch("/api/reactions", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ action: "like", noteId }),
              }),
            failMessage: "Could not like this note. Try again.",
          });
        }}
      >
        ♡ {likeCount}
      </button>
      <button
        className={`chip ${isSaved ? "chip-on" : ""}`}
        type="button"
        data-testid="note-save"
        onClick={() => {
          if (isSaved) return;
          void OptimisticAction.run({
            apply: () => {
              setIsSaved(true);
              setSaveCount((n) => n + 1);
            },
            rollback: () => {
              setIsSaved(false);
              setSaveCount((n) => Math.max(0, n - 1));
            },
            request: () =>
              fetch("/api/reactions", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ action: "save", noteId }),
              }),
            failMessage: "Could not save this note. Try again.",
          });
        }}
      >
        ☆ Save ({saveCount})
      </button>
    </>
  );
}
