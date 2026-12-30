"use client";

import { useState } from "react";

export function RecipientEditor({
  noteId,
  recipients,
}: {
  noteId: string;
  recipients: Array<{ id: string; name: string }>;
}) {
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState<Array<{ id: string; name: string }>>([]);
  return (
    <div className="card" data-testid="recipient-editor">
      <div className="eyebrow">Recipients</div>
      <div className="chips" style={{ marginTop: 8 }}>
        {recipients.map((person) => (
          <button
            key={person.id}
            type="button"
            className="chip"
            onClick={() =>
              void fetch(`/api/notes/${noteId}`, {
                method: "PATCH",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ removeRecipientIds: [person.id] }),
              }).then(() => window.location.reload())
            }
          >
            {person.name} ×
          </button>
        ))}
      </div>
      <input
        className="field"
        style={{ marginTop: 8 }}
        value={query}
        placeholder="Add classmate"
        aria-label="Add classmate"
        onChange={(event) => {
          const value = event.target.value;
          setQuery(value);
          void fetch(`/api/people?q=${encodeURIComponent(value)}`)
            .then((res) => res.json())
            .then((data: { people?: Array<{ id: string; name: string }> }) => setPeople(data.people ?? []));
        }}
      />
      <div className="chips" style={{ marginTop: 8 }}>
        {people.map((person) => (
          <button
            key={person.id}
            type="button"
            className="chip"
            onClick={() =>
              void fetch(`/api/notes/${noteId}`, {
                method: "PATCH",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ addRecipientIds: [person.id] }),
              }).then(() => window.location.reload())
            }
          >
            Add {person.name}
          </button>
        ))}
      </div>
    </div>
  );
}
