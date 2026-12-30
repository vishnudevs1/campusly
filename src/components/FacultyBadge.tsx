export function FacultyBadge({ role }: { role?: string | null }) {
  if (role !== "faculty") return null;
  return (
    <span className="tag tag-note" data-testid="faculty-badge">
      Faculty
    </span>
  );
}
