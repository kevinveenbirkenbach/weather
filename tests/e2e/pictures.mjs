import "./env.cjs";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");
const { resolveTimeout } = require("./build/tests/timeouts.js");
const { MOMENTS, STATES, routeStates } = require("./build/tests/_shared.js");
const { SIZES } = require("./build/tests/_hills.js");

const NOW = new Date("2026-12-23T12:00:00Z");
const [, , folder, path, only = ""] = process.argv;
if (!folder || !path) {
  throw new Error("node pictures.mjs <folder> <page> [conditions], for example build/pictures /hills rain,snow");
}

async function picture(browser, name, moment, size) {
  const page = await browser.newPage({ viewport: SIZES[size] });
  await page.clock.setFixedTime(NOW);
  await routeStates(page, name);
  await page.context().addCookies([{ name: "weather", value: "mode=still", url: process.env.APP_BASE_URL }]);
  await page.goto(`${process.env.APP_BASE_URL}${path}`);
  await page.evaluate((instant) => {
    const sky = document.querySelector("cosmos-sky");
    for (const [key, value] of Object.entries({ time: instant, latitude: "52.52", longitude: "13.405" })) {
      sky.setAttribute(key, value);
      if (key !== "time") {
        document.querySelector("weather-layer").setAttribute(key, value);
      }
    }
  }, MOMENTS[moment]);
  await page.waitForFunction((wanted) => document.documentElement.getAttribute("data-weather-condition") === wanted, name);
  await page.waitForTimeout(resolveTimeout(900));
  await page.screenshot({ path: join(folder, `${name}-${moment}-${size}.png`) });
  await page.close();
}

mkdirSync(folder, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
for (const name of Object.keys(STATES).filter((state) => !only || only.split(",").includes(state))) {
  for (const moment of Object.keys(MOMENTS)) {
    await Promise.all(Object.keys(SIZES).map((size) => picture(browser, name, moment, size)));
  }
}
await browser.close();
