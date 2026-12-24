import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { SITE, ask, crowd, logsOf, order, received } from "../server.mjs";

const HOSTS = { "open-meteo": "api.open-meteo.com", brightsky: "api.brightsky.dev", openweathermap: "api.openweathermap.org" };
const CELLS = ["52.5/13.4", "51.3/12.4", "48.9/2.2", "47.6/9.4", "54.1/7.9", "-33.9/151.2", "90.0/0.0", "0.0/-180.0"];
const KEYS = {
  openweathermap: { key: "invented-paid-key", field: "appid", host: HOSTS.openweathermap },
  commercial: { key: "invented-commercial-key", field: "apikey", host: "customer-api.open-meteo.com" },
};
const since = async (before) => (await received()).slice(before);

for (const [name, host] of Object.entries(HOSTS)) {
  test(`WEATHER_PROVIDER '${name}' sends every cell to ${host}`, async () => {
    const start = (await received()).length;
    for (const cell of CELLS) {
      assert.equal((await ask(name, `/current/${cell}.json`)).headers["x-weather-provider"], name, cell);
    }
    assert.deepEqual((await since(start)).map((request) => [request.cell, request.host]), CELLS.map((cell) => [cell, host]));
  });
}

for (const [front, { key, field, host }] of Object.entries(KEYS)) {
  test(`the key of '${front}' reaches its service and stands in no answer, no error page and no log line`, async () => {
    const start = (await received()).length;
    const answers = [];
    for (const [index, name] of ["answer", "cut", "fail", "refuse", "redirect"].entries()) {
      const cell = `19.${index}/-99.1`;
      await order(cell, name);
      answers.push(await ask(front, `/current/${cell}.json`));
    }
    assert.deepEqual((await since(start)).map((request) => [request.host, request.query[field]]), Array(5).fill([host, key]));
    for (const [path, visit] of [["/", {}], ["/current/19.01/-99.1.json", {}], ["/current/19.0/-99.1.json", { headers: { origin: "null" } }], ["/current/19.0/-99.1.json", { headers: { host: "not a host" } }]]) {
      answers.push(await ask(front, path, visit));
    }
    answers.push(...(await crowd(front, SITE, (open) => Promise.all(Array.from({ length: 20 }, () => open("/current/19.0/-99.1.json"))))));
    const seen = new Set(answers.map(({ status }) => status));
    for (const status of [200, 400, 403, 404, 502, ...(front === "commercial" ? [429] : [])]) {
      assert.ok(seen.has(status), `an answer with ${status} was looked at`);
    }
    const logs = await logsOf(front);
    for (const text of [...answers.map((answer) => JSON.stringify(answer)), ...logs.access, ...logs.error]) {
      assert.ok(!text.includes(key), text);
    }
  });
}

const out = mkdtempSync(join(tmpdir(), "weather-cache-"));
const written = (name) => existsSync(join(out, name, "etc/nginx/conf.d/global/web-app-weather.conf"));
const render = {};
before(() => {
  const script = fileURLToPath(new URL("../render.sh", import.meta.url));
  const { status, stdout, stderr } = spawnSync(script, [out, "--limit", "refused:commercial", "--diff", "-v"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  Object.assign(render, { status, text: stdout + stderr });
});
after(() => rmSync(out, { recursive: true }));

test("a paid service without a key stops the rendering and names the missing key", () => {
  assert.notEqual(render.status, 0);
  assert.match(render.text, /\[keyless\]: FAILED![\s\S]{0,400}WEATHER_PROVIDER 'openweathermap' needs\s+WEATHER_API_KEY in the inventory/);
  assert.equal(written("keyless"), false);
});

test("an unknown name stops the rendering and lists the names it may have", () => {
  assert.match(render.text, /\[misnamed\]: FAILED![\s\S]{0,400}'invented-weather'\s+is\s+no\s+weather\s+provider;\s+set\s+one\s+of\s+open-meteo,\s+brightsky,\s+openweathermap/);
  assert.equal(written("misnamed"), false);
});

test("the rendering prints no key, neither a used nor a refused one", () => {
  assert.equal(written("commercial"), true);
  assert.equal(written("unquotable"), false);
  assert.ok(!render.text.includes("invented-commercial-key"));
  assert.ok(!render.text.includes("invented key"));
});
