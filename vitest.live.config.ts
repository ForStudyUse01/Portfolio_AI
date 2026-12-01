/**
 * Checks against real services: `npm run test:live`. Reads .env.local. A group
 * whose settings are missing is reported as skipped, never as passed.
 */
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

for (const [key, value] of Object.entries(loadEnv("development", process.cwd(), ""))) {
  process.env[key] ??= value;
}

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./tests/stubs/server-only.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["live/**/*.live.ts"],
    fileParallelism: false,
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
