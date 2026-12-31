export function BrandLockup() {
  return (
    <span className="brand">
      <img className="brand-lockup brand-lockup-light" src="/brand/lockup.svg" alt="Campusly" height={28} />
      <img className="brand-lockup brand-lockup-dark" src="/brand/lockup-dark.svg" alt="" height={28} />
    </span>
  );
}

export function BrandMark({ mono = false }: { mono?: boolean }) {
  const src = mono ? "/brand/mark-mono-black.svg" : "/brand/mark.svg";
  return <img className="brand-mark" src={src} alt="" width={22} height={22} />;
}
