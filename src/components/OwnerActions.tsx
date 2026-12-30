"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function OwnerActions({
  kind,
  id,
  title,
  body,
  canEdit,
}: {
  kind: string;
  id: string;
  title?: string;
  body?: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [nextTitle, setNextTitle] = useState(title ?? "");
  const [nextBody, setNextBody] = useState(body ?? "");
  const [undo, setUndo] = useState(false);

  if (!canEdit) return null;

  return (
    <div className="row" data-testid="owner-actions">
      {editing ? (
        <>
          {title !== undefined ? (
            <input className="field" value={nextTitle} onChange={(event) => setNextTitle(event.target.value)} aria-label="Edit title" />
          ) : null}
          <textarea className="field textarea" value={nextBody} onChange={(event) => setNextBody(event.target.value)} aria-label="Edit body" />
          <button
            className="btn btn-primary"
            type="button"
            onClick={() =>
              void fetch(`/api/content/${kind}/${id}`, {
                method: "PATCH",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ title: nextTitle, body: nextBody, code: nextBody }),
              }).then(() => {
                setEditing(false);
                router.refresh();
              })
            }
          >
            Save
          </button>
        </>
      ) : (
        <button className="btn btn-secondary" type="button" onClick={() => setEditing(true)}>
          Edit
        </button>
      )}
      <button
        className="btn btn-secondary"
        type="button"
        onClick={() =>
          void fetch(`/api/content/${kind}/${id}`, {
            method: "DELETE",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ reason: "owner delete" }),
          }).then(() => {
            setUndo(true);
            window.setTimeout(() => setUndo(false), 10_000);
          })
        }
      >
        Delete
      </button>
      {undo ? (
        <button
          className="btn btn-primary"
          type="button"
          onClick={() =>
            void fetch(`/api/content/${kind}/${id}`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ action: "restore" }),
            }).then(() => {
              setUndo(false);
              router.refresh();
            })
          }
        >
          Undo
        </button>
      ) : null}
    </div>
  );
}
