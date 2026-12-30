import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/api/**/*.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    fileParallelism: false,
    env: { PGLITE_DIR: ".pglite-test" },
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
});
