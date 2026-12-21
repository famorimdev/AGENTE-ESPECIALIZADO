import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  use: { baseURL: "http://localhost:5173" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "npm run dev",
      url: "http://localhost:5173",
      reuseExistingServer: true,
    },
    {
      // Real API (needs `npm run infra:up && npm run db:migrate`); Vite proxies /api to it.
      // Built output: `tsx` (dev) does not emit decorator metadata, so Nest DI would fail.
      command: "npm run build && npm run start",
      cwd: "../api",
      url: "http://localhost:3000/api/v1",
      reuseExistingServer: true,
    },
  ],
});
