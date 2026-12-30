import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "sharp", "web-push"],
  async rewrites() {
    const noRsc = [{ type: "header" as const, key: "rsc" }];
    return [
      {
        source: "/share/:kind/:id",
        missing: noRsc,
        destination: "/api/public-html/share/:kind/:id",
      },
      {
        source: "/e/:id",
        missing: noRsc,
        destination: "/api/public-html/e/:id",
      },
    ];
  },
};

export default nextConfig;
