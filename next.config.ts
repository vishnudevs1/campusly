import type { NextConfig } from "next";

const buildId = process.env.NEXT_PUBLIC_BUILD_ID || process.env.RAILWAY_GIT_COMMIT_SHA || String(Date.now());

const privateStartupHeaders = [
  { key: "Cache-Control", value: "private, no-store" },
  { key: "Vary", value: "Cookie" },
];

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_BUILD_ID: buildId },
  serverExternalPackages: ["@electric-sql/pglite", "sharp", "web-push"],
  async headers() {
    return [
      { source: "/startups", headers: privateStartupHeaders },
      { source: "/startups/:path*", headers: privateStartupHeaders },
      { source: "/api/startups", headers: privateStartupHeaders },
      { source: "/api/startups/:path*", headers: privateStartupHeaders },
      { source: "/admin/startups", headers: privateStartupHeaders },
    ];
  },
};

export default nextConfig;
