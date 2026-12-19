import { defineConfig } from "vitest/config";

// Unit tests only; the Cloudflare plugin in vite.config.ts is for dev and build.
export default defineConfig({
  test: { include: ["src/**/*.test.ts"], environment: "node" },
});
