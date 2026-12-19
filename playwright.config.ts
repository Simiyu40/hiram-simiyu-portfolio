import { defineConfig } from "@playwright/test";

const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 1280, height: 900 },
    colorScheme: "dark",
    launchOptions: {
      ...(executablePath ? { executablePath } : {}),
      // Prefer a real GPU when the host exposes one; Chromium falls back to
      // SwiftShader automatically on hosts without an available GPU.
      args: ["--enable-gpu", "--ignore-gpu-blocklist", "--enable-webgl"],
    },
    trace: "retain-on-failure",
  },
  projects: [
    // GPU-path tests run first in their own browser instance: the headless
    // graphics process degrades after hundreds of page loads, and graphics
    // availability must not depend on suite history.
    { name: "spatial-gpu", testMatch: /spatial-gpu\.spec\.ts/ },
    { name: "site", testIgnore: /spatial-gpu\.spec\.ts/ },
  ],
  webServer: {
    command: "npm run start -- -p 4173",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
