import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 1,
  preserveOutput: "never",
  reporter: [["line"]],
  use: {
    baseURL: "http://localhost:8081",
    headless: true,
    screenshot: "off",
    video: "off",
    trace: "off",
  },
});
