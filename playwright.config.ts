import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  use: { baseURL: "http://localhost:3100" },
  webServer: {
    command: "npm run e2e:serve",
    url: "http://localhost:3100",
    reuseExistingServer: false,
    timeout: 120000,
  },
});
