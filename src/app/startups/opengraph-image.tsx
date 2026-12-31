import { ImageResponse } from "next/og";
import { APP_NAME } from "@/brand";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function StartupsOpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#FFFFFF",
          color: "#161514",
          padding: 72,
        }}
      >
        <div style={{ display: "flex", fontSize: 28, letterSpacing: 2, textTransform: "uppercase", color: "#605F5D" }}>
          {APP_NAME} · VGU Jaipur
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", fontSize: 80, fontWeight: 700 }}>VGU Startups</div>
          <div style={{ display: "flex", fontSize: 32, color: "#4A4A47" }}>Student and alumni companies, in one directory.</div>
        </div>
        <div style={{ display: "flex", fontSize: 28, color: "#1D64B3" }}>campusly · startups</div>
      </div>
    ),
    size,
  );
}
