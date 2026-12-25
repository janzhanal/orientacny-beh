import { defineConfig, devices } from "@playwright/test";

type AppOptions = { club: string; oldApi: boolean };

export default defineConfig<AppOptions>({
  testDir: "./tests",
  outputDir: "./test-results",
  reporter: [["list"], ["html", { outputFolder: "./playwright-report", open: "never" }]],
  retries: 0,
  forbidOnly: true,
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4180",
    trace: "retain-on-failure",
    // the seed models deadlines as Europe/Prague local times
    timezoneId: "Europe/Prague",
    locale: "cs-CZ",
    serviceWorkers: "block",
  },
  projects: [
    { name: "e2e", use: { club: "e2e", ...devices["Pixel 7"] } },
    // iPhone Safari look and engine
    { name: "iphone", use: { club: "e2e", ...devices["iPhone 14"] }, testMatch: /(navigation|layout)\.spec\.ts/ },
    // legacy club data and an older API response shape (simulated: no entry_deadlines, no finances_enabled)
    { name: "e2elegacy", use: { club: "e2elegacy", oldApi: true, ...devices["Pixel 7"] }, testMatch: /(login|races|signup|notify|finances)\.spec\.ts/ },
  ],
  webServer: {
    command: "pnpm exec vite preview --outDir e2e/dist --host 127.0.0.1 --port 4180 --strictPort",
    url: "http://127.0.0.1:4180",
    reuseExistingServer: false,
    cwd: "..",
  },
});
