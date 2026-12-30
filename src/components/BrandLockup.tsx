import { APP_NAME } from "@/brand";

export function BrandLockup() {
  return (
    <span className="brand">
      <svg className="brand-mark" viewBox="0 0 256 256" width="28" height="28" aria-hidden>
        <path fill="#f2b35e" d="M44 16h168c16 0 28 12 28 28v124l-56 72H44c-16 0-28-12-28-28V44c0-16 12-28 28-28" />
        <path fill="#d9933f" d="m240 168-56 72v-56c0-9 7-16 16-16Z" />
      </svg>
      <span>{APP_NAME}</span>
    </span>
  );
}
