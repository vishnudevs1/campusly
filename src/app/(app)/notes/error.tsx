"use client";

export default function NotesError() {
  return (
    <div className="page">
      <div className="empty card">
        <strong>Notes could not load</strong>
        <p>Try again in a moment.</p>
      </div>
    </div>
  );
}
