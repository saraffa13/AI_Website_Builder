import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/*.spec.ts",
  timeout: 120000,
  expect: { timeout: 31000 },
  workers: 1,
  use: {
    actionTimeout: 15000,
    baseURL: "http://127.0.0.1:3100",
    channel: process.env.CI ? undefined : "chrome",
  },
  globalSetup: "./tests/server.ts",
});
