import { defineConfig, devices } from "@playwright/test";

const port = 4321;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: "list",
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    // --ignore-lock keeps the server in the foreground; Astro backgrounds it when run by an agent.
    command: `pnpm preview --port ${port} --ignore-lock`,
    port,
    reuseExistingServer: !process.env.CI,
  },
});
