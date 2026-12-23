import "./env.cjs";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");
const { resolveTimeout } = require("./build/tests/timeouts.js");
const { CELL_REQUEST, PROVIDER_HEADER, STATES } = require("./build/tests/_shared.js");

const RUNS = Number(process.env.RUNS ?? 5);
const SECONDS = Number(process.env.SECONDS_PER_RUN ?? 5);
const SLOWDOWN = 4;
const TICKS_PER_SECOND = 100;
const DEGREES_PER_SECOND = 40;
const [, , out, path] = process.argv;
if (!out || !path) {
  throw new Error("node measure.mjs <out.json> <page>, for example build/measure.json /hills");
}

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

function cpuSeconds(pid) {
  const children = new Map();
  const spent = new Map();
  for (const id of readdirSync("/proc").filter((name) => /^\d+$/.test(name))) {
    try {
      const fields = readFileSync(`/proc/${id}/stat`, "utf8").split(") ")[1].split(" ");
      spent.set(id, (Number(fields[11]) + Number(fields[12])) / TICKS_PER_SECOND);
      children.set(fields[1], [...(children.get(fields[1]) ?? []), id]);
    } catch {
      continue;
    }
  }
  const sum = (id) => (spent.get(id) ?? 0) + (children.get(id) ?? []).reduce((total, child) => total + sum(child), 0);
  return sum(String(pid));
}

async function taskSeconds(session) {
  const { metrics } = await session.send("Performance.getMetrics");
  return metrics.find(({ name }) => name === "TaskDuration").value;
}

async function prepare(page, name, mode) {
  await page.route(CELL_REQUEST, (route) => route.fulfill({ status: 200, contentType: "application/json", headers: { [PROVIDER_HEADER]: "open-meteo" }, body: JSON.stringify(STATES[name]) }));
  await page.goto(`${process.env.APP_BASE_URL}${path}`);
  await page.evaluate(() => {
    document.querySelector("cosmos-sky").setAttribute("time", "2026-06-21T11:10:00Z");
    window.weather.settings = { mode: "still" };
  });
  await page.waitForFunction((next) => document.documentElement.getAttribute("data-weather-condition") === next, name);
  await page.waitForTimeout(resolveTimeout(1_000));
  await page.evaluate((next) => {
    document.querySelector("cosmos-sky").blank = true;
    window.weather.settings = { mode: next };
  }, mode);
}

const turn = (page) =>
  page.evaluate((speed) => {
    const sky = document.querySelector("cosmos-sky");
    const start = performance.now();
    const step = (now) => {
      sky.setAttribute("azimuth", String((180 + ((now - start) / 1000) * speed) % 360));
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, DEGREES_PER_SECOND);

async function during(page, read) {
  const count = () => page.evaluate(() => [document.querySelector("weather-layer").paints, performance.now()]);
  const [[frames, start], used] = [await count(), await read()];
  await page.waitForTimeout(resolveTimeout(SECONDS * 1000));
  const [[later, end], usedLater] = [await count(), await read()];
  const seconds = (end - start) / 1000;
  return { frames: (later - frames) / seconds, used: (usedLater - used) / seconds };
}

async function measure(server, name, mode, turning) {
  const browser = await chromium.connect(server.wsEndpoint());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await prepare(page, name, mode);
  const session = await page.context().newCDPSession(page);
  await session.send("Performance.enable");
  if (turning) {
    await turn(page);
  }
  const whole = await during(page, async () => cpuSeconds(server.process().pid));
  await session.send("Emulation.setCPUThrottlingRate", { rate: SLOWDOWN });
  await page.waitForTimeout(resolveTimeout(500));
  const main = await during(page, () => taskSeconds(session));
  await browser.close();
  return { frames: main.frames, main: main.used, whole: whole.used };
}

const server = await chromium.launchServer({ executablePath: process.env.CHROMIUM_PATH || undefined });
const runs = {};
for (let run = 0; run < RUNS; run += 1) {
  for (const turning of [false, true]) {
    for (const [name, mode] of [["bare", "values"], ...Object.keys(STATES).map((state) => [state, "full"])]) {
      const key = `${name} ${turning ? "turning" : "at rest"}`;
      (runs[key] ??= []).push(await measure(server, name === "bare" ? "clear" : name, mode, turning));
    }
  }
  console.log(`run ${run + 1} of ${RUNS} done`);
}
await server.close();

const middle = Object.fromEntries(Object.entries(runs).map(([key, list]) => [key, Object.fromEntries(Object.keys(list[0]).map((field) => [field, median(list.map((entry) => entry[field]))]))]));
const rows = Object.entries(middle).filter(([key]) => !key.startsWith("bare")).map(([key, value]) => {
  const bare = middle[`bare ${key.endsWith("turning") ? "turning" : "at rest"}`];
  const own = Math.max(0, value.main - bare.main);
  return { key, frames: value.frames, perFrame: value.frames > 0.05 ? (own * 1000) / value.frames : null, main: own * 60, whole: Math.max(0, value.whole - bare.whole) * 60 };
});
writeFileSync(out, JSON.stringify({ path, runs, rows }, null, 1));
console.log("| condition | frames/s | ms per frame | slowed main thread, s per minute | whole browser at full speed, s per minute |\n| --- | --- | --- | --- | --- |");
for (const row of rows) {
  console.log(`| ${row.key} | ${row.frames.toFixed(1)} | ${row.perFrame === null ? "none" : row.perFrame.toFixed(1)} | ${row.main.toFixed(1)} | ${row.whole.toFixed(1)} |`);
}
