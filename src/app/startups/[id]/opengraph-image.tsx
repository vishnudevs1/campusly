import { ImageResponse } from "next/og";
import { APP_NAME } from "@/brand";
import { StartupApproval, StartupCatalog } from "@/lib/startups";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function StartupOpenGraphImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const startup = await StartupCatalog.get(id);
  const visible = startup && StartupApproval.isPublic(startup);
  const name = visible ? startup.name : "VGU Startups";
  const line = visible ? startup.one_liner : "Student and alumni startups from VGU Jaipur";
  const meta = visible ? `${startup.stage} · ${startup.category}${startup.hiring ? " · Hiring" : ""}` : APP_NAME;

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
          <div style={{ display: "flex", fontSize: 72, fontWeight: 700, lineHeight: 1.05 }}>{name}</div>
          <div style={{ display: "flex", fontSize: 32, color: "#4A4A47", lineHeight: 1.3 }}>{line}</div>
        </div>
        <div style={{ display: "flex", fontSize: 28, color: "#1D64B3" }}>{meta}</div>
      </div>
    ),
    size,
  );
}
