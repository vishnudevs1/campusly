import type { NextConfig } from "next";

const buildId = process.env.NEXT_PUBLIC_BUILD_ID || process.env.RAILWAY_GIT_COMMIT_SHA || String(Date.now());

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_BUILD_ID: buildId },
  serverExternalPackages: ["@electric-sql/pglite", "sharp", "web-push"],
};

export default nextConfig;
