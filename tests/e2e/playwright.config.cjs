require("./env.cjs");
const { defineConfig } = require("@playwright/test");

const baseURL = process.env.APP_BASE_URL;
const executablePath = process.env.CHROMIUM_PATH;

module.exports = defineConfig({
  testDir: "build/tests",
  testMatch: ["playwright.spec.js", "place.spec.js", "sky-*.spec.js"],
  outputDir: "build/test-results",
  forbidOnly: Boolean(process.env.CI),
  reporter: [["list"], ["github"], ["html", { outputFolder: "build/report", open: "never" }]],
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure", launchOptions: executablePath ? { executablePath } : {} },
  webServer: { command: "node serve.mjs", url: `${baseURL}/`, reuseExistingServer: false },
});
