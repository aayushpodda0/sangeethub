import { defineConfig, devices } from "@playwright/test";

const port = process.env.PORT || "3000";
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  timeout: 60_000,
  testDir: "./tests/e2e",
  expect: { timeout: 15000 },
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: process.env.E2E_PRODUCTION === "1" ? "npm start" : "npm run dev",
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
