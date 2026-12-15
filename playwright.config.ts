import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/browser",
  outputDir: "test-results",
  reporter: "list",
  workers: 1,
  use: { ...devices["iPhone 13"], contextOptions: { reducedMotion: "no-preference" }, trace: "retain-on-failure" },
});
