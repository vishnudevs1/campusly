"use client";

import { useEffect, useState } from "react";

type Person = { id: string; name: string; batch: string };
type Group = { id: string; name: string };

export function AudiencePicker({
  namePrefix = "",
}: {
  namePrefix?: string;
}) {
  const [visibility, setVisibility] = useState("circle");
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState<Person[]>([]);
  const [batches, setBatches] = useState<string[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [pickedPeople, setPickedPeople] = useState<string[]>([]);
  const [pickedBatches, setPickedBatches] = useState<string[]>([]);
  const [pickedGroups, setPickedGroups] = useState<string[]>([]);
  const [groupName, setGroupName] = useState("");

  useEffect(() => {
    void fetch(`/api/people?q=${encodeURIComponent(query)}`)
      .then((res) => res.json())
      .then((data: { people?: Person[]; batches?: string[] }) => {
        setPeople(data.people ?? []);
        setBatches(data.batches ?? []);
      });
  }, [query]);

  useEffect(() => {
    void fetch("/api/share-groups")
      .then((res) => res.json())
      .then((data: { groups?: Group[] }) => setGroups(data.groups ?? []));
  }, []);

  function toggle(list: string[], value: string, setList: (next: string[]) => void) {
    setList(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  }

  return (
    <fieldset className="card" style={{ display: "flex", flexDirection: "column", gap: 8 }} data-testid="audience-picker">
      <legend className="label">Who can see this</legend>
      {(
        [
          ["just_me", "Just me"],
          ["specific", "Specific people"],
          ["circle", "My circle"],
          ["everyone", "Everyone at VGU"],
        ] as const
      ).map(([value, label]) => (
        <label key={value} className="row">
          <input
            type="radio"
            name={`${namePrefix}visibility`}
            value={value}
            checked={visibility === value}
            onChange={() => setVisibility(value)}
          />
          <span>
            {label}
            {value === "circle" ? " (default)" : ""}
          </span>
        </label>
      ))}
      <input type="hidden" name="visibility" value={visibility} />
      <input type="hidden" name="recipientIds" value={pickedPeople.join(",")} />
      <input type="hidden" name="batches" value={pickedBatches.join("|")} />
      <input type="hidden" name="groupIds" value={pickedGroups.join(",")} />
      {visibility === "specific" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <input
            className="field"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search classmates by name or batch"
            aria-label="Search classmates by name or batch"
          />
          <div className="chips">
            {batches.map((batch) => (
              <button
                key={batch}
                type="button"
                className={`chip ${pickedBatches.includes(batch) ? "chip-on" : ""}`}
                onClick={() => toggle(pickedBatches, batch, setPickedBatches)}
              >
                {batch}
              </button>
            ))}
          </div>
          <div className="chips">
            {people.map((person) => (
              <button
                key={person.id}
                type="button"
                className={`chip ${pickedPeople.includes(person.id) ? "chip-on" : ""}`}
                onClick={() => toggle(pickedPeople, person.id, setPickedPeople)}
              >
                {person.name}
              </button>
            ))}
          </div>
          <div className="chips">
            {groups.map((group) => (
              <button
                key={group.id}
                type="button"
                className={`chip ${pickedGroups.includes(group.id) ? "chip-on" : ""}`}
                onClick={() => toggle(pickedGroups, group.id, setPickedGroups)}
              >
                {group.name}
              </button>
            ))}
          </div>
          <div className="row">
            <input
              className="field"
              value={groupName}
              onChange={(event) => setGroupName(event.target.value)}
              placeholder="Save group, e.g. Lab batch B2"
              aria-label="Saved group name"
            />
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() => {
                if (!groupName.trim()) return;
                void fetch("/api/share-groups", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({ name: groupName.trim(), memberIds: pickedPeople }),
                })
                  .then((res) => res.json())
                  .then((data: { id?: string; name?: string }) => {
                    if (data.id && data.name) setGroups((current) => [...current, { id: data.id!, name: data.name! }]);
                    setGroupName("");
                  });
              }}
            >
              Save group
            </button>
          </div>
        </div>
      ) : null}
    </fieldset>
  );
}
