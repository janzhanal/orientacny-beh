import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  outputDir: "./test-results",
  reporter: [["list"], ["html", { outputFolder: "./playwright-report", open: "never" }]],
  retries: 0,
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4180",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "e2e", use: { club: "e2e", ...devices["Pixel 7"] } },
    { name: "e2elegacy", use: { club: "e2elegacy", ...devices["Pixel 7"] }, testMatch: /(login|races|signup|notify)\.spec\.ts/ },
  ],
  webServer: {
    command: "pnpm exec vite preview --host 127.0.0.1 --port 4180 --strictPort",
    url: "http://127.0.0.1:4180",
    reuseExistingServer: false,
    cwd: "..",
  },
});
