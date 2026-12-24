const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { defineConfig } = require("@playwright/test");

const front = process.env.WEATHER_FRONT;
const port = 4175;
const rendered = readFileSync(join(__dirname, "../build/cache", front, "playwright.env"), "utf8");

for (const [, name, value] of rendered.matchAll(/^([A-Z][A-Z0-9_]*)=(.*)$/gm)) {
  process.env[name] = value.startsWith('"') ? JSON.parse(value).replaceAll("$$", "$") : value;
}

module.exports = defineConfig({
  testDir: "../build/tests",
  testMatch: "playwright.spec.js",
  outputDir: `../build/test-results/cache-${front}`,
  forbidOnly: Boolean(process.env.CI),
  reporter: [["list"], ["github"], ["./unskipped.cjs"]],
  use: { channel: "chrome", proxy: { server: `http://127.0.0.1:${port}` } },
  webServer: { command: `node gate.mjs ${port} ${front}`, port, reuseExistingServer: false },
});
