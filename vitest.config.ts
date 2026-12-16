import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["tests/api/**/*.test.ts"], setupFiles: ["tests/api/setup.ts"] },
});
