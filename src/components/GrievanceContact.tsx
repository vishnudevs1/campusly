"use client";

import { useEffect, useState } from "react";
import { GrievanceForm } from "./GrievanceForm";

export function GrievanceContact() {
  const [officer, setOfficer] = useState({ appointed: false, name: "", email: "", label: "Grievance officer: being appointed" });
  useEffect(() => {
    void fetch("/api/grievance")
      .then((res) => res.json())
      .then((data: { appointed?: boolean; name?: string; email?: string; label?: string }) =>
        setOfficer({
          appointed: Boolean(data.appointed),
          name: data.name ?? "",
          email: data.email ?? "",
          label: data.label || "Grievance officer: being appointed",
        }),
      );
  }, []);
  return (
    <div>
      {officer.appointed ? (
        <p>
          Report / Contact grievance officer: <strong>{officer.name}</strong> ·{" "}
          <a href={`mailto:${officer.email}`}>{officer.email}</a>
        </p>
      ) : (
        <p data-testid="grievance-pending">{officer.label}</p>
      )}
      <GrievanceForm />
    </div>
  );
}
