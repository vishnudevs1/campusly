import type { NextConfig } from "next";

const buildId = process.env.NEXT_PUBLIC_BUILD_ID || process.env.RAILWAY_GIT_COMMIT_SHA || String(Date.now());

const privateStartupHeaders = [
  { key: "Cache-Control", value: "private, no-store" },
  { key: "Vary", value: "Cookie" },
];

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_BUILD_ID: buildId },
  serverExternalPackages: ["@electric-sql/pglite", "sharp", "web-push", "tesseract.js"],
  experimental: {
    staleTimes: {
      dynamic: 30,
      static: 180,
    },
  },
  async headers() {
    return [
      { source: "/startups", headers: privateStartupHeaders },
      { source: "/startups/:path*", headers: privateStartupHeaders },
      { source: "/api/startups", headers: privateStartupHeaders },
      { source: "/api/startups/:path*", headers: privateStartupHeaders },
      { source: "/admin/startups", headers: privateStartupHeaders },
      {
        source: "/art/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
      {
        source: "/icons/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
      {
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }],
      },
    ];
  },
};

export default nextConfig;
