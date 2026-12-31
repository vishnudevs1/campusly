import Image from "next/image";
import { APP_NAME } from "@/brand";

export function BrandLockup() {
  return (
    <span className="brand">
      <Image
        className="brand-mark"
        src="/icons/icon-192.png"
        alt=""
        width={22}
        height={22}
        priority
      />
      <span>{APP_NAME}</span>
    </span>
  );
}
