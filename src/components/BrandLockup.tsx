export function BrandMark({ mono = false }: { mono?: boolean }) {
  const fill = mono ? "currentColor" : "#1D64B3";
  return (
    <svg className="brand-mark" viewBox="0 0 13 13" width={22} height={22} aria-hidden="true" shapeRendering="crispEdges">
      <path
        d="M 2 0 H 13 V 5 H 8 V 2 H 2 Z M 2 2 V 11 H 8 V 13 H 0 V 2 Z M 8 8 H 13 V 11 H 8 Z"
        fill={fill}
        fillRule="evenodd"
      />
    </svg>
  );
}

export function BrandLockup() {
  return (
    <span className="brand">
      <BrandMark />
      <span className="brand-word">Campusly</span>
    </span>
  );
}
