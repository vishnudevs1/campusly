export function AudienceBadge({
  visibility,
  label,
}: {
  visibility?: string | null;
  label?: string | null;
}) {
  if (!visibility || visibility === "everyone") return null;
  const lock = visibility === "just_me" || visibility === "specific";
  const text = label || (visibility === "circle" ? "My circle" : visibility === "just_me" ? "Just me" : "Specific people");
  return (
    <span
      className="chip audience-badge"
      title={text}
      data-testid="audience-badge"
      aria-label={text}
    >
      {lock ? "🔒" : "👥"} {visibility === "just_me" ? "Just me" : visibility === "specific" ? "Specific people" : "My circle"}
    </span>
  );
}
