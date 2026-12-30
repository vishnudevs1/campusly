export function MascotEyes({
  mood = "curious",
  look = { x: 0, y: 0 },
}: {
  mood?: "sleepy" | "happy" | "curious";
  look?: { x: number; y: number };
}) {
  const lid = mood === "sleepy" ? 7 : mood === "happy" ? 3 : 0;
  return (
    <span className="mascot-eyes" aria-hidden>
      {[0, 1].map((i) => (
        <span key={i} className="mascot-eye">
          <span
            className="mascot-pupil"
            style={{ transform: `translate(${look.x}px, ${look.y + lid}px)` }}
          />
        </span>
      ))}
    </span>
  );
}
