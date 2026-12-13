import { defineConfig, devices } from "@playwright/test";
import { BASE_URL } from "./support/env";

const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "./tests",
  outputDir: "./test-results",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: isCI ? 2 : undefined,
  reporter: isCI
    ? [["list"], ["html", { open: "never" }], ["github"]]
    : [["list"], ["html", { open: "never" }]],
  timeout: 45_000,
  expect: { timeout: 10_000 },

  globalSetup: "./global-setup.ts",
  globalTeardown: "./global-teardown.ts",

  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    // Surface a failed assertion within seconds instead of the full test timeout.
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
  },

  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],

  // Builds and starts the isolated compose project (-p gtdzk-e2e) and stays alive until Playwright is done.
  // Locally an already-healthy stack is reused (E2E_KEEP_STACK=1 leaves it up after the run).
  webServer: {
    command: "node scripts/stack.mjs serve",
    url: `${BASE_URL}/api/v1/health`,
    reuseExistingServer: !isCI,
    timeout: 10 * 60_000,
    stdout: "pipe",
    stderr: "pipe",
  },
});
