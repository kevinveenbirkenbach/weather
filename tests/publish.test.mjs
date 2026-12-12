import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {dirname, join, normalize} from "node:path";
import {fileURLToPath} from "node:url";
import {PROVIDER_HEADER} from "../ansible/roles/web-app-weather/files/javascript/ask.js";

const FILES = fileURLToPath(new URL("../ansible/roles/web-app-weather/files/", import.meta.url));
const VARS = fileURLToPath(new URL("../ansible/roles/web-app-weather/vars/main.yml", import.meta.url));
const LIBRARY = join(FILES, "javascript");
const IMPORTS = /\bfrom\s*["']([^"']+)["']/g;

const manifest = async () => JSON.parse(await readFile(join(FILES, "modules.json"), "utf8"));

async function reached(roots) {
  const seen = new Set();
  const queue = [...roots];
  while (queue.length > 0) {
    const source = queue.shift();
    if (!seen.has(source)) {
      seen.add(source);
      const text = await readFile(join(LIBRARY, source), "utf8");
      queue.push(...[...text.matchAll(IMPORTS)].map(([, specifier]) => normalize(join(dirname(source), specifier))));
    }
  }
  return seen;
}

test("the CDN manifest publishes exactly the modules the entry and the page script reach", async () => {
  const modules = await manifest();
  const roots = modules.filter((module) => module.entry || module.page).map((module) => module.src);
  assert.deepEqual([...(await reached(roots))].sort(), modules.map((module) => module.src).sort());
});

test("the manifest has one entry and publishes every imported module under its own path", async () => {
  const modules = await manifest();
  assert.equal(modules.filter((module) => module.entry).length, 1);
  const imported = await reached(modules.filter((module) => module.entry || module.page).map((module) => module.src));
  for (const module of modules.filter((candidate) => !candidate.entry && imported.has(candidate.src))) {
    assert.equal(module.dest, module.src, `${module.src} keeps its relative import path`);
  }
});

test("the role's header pattern reads from ask.js the header name the library sends", async () => {
  const vars = await readFile(VARS, "utf8");
  const pattern = vars.match(/WEATHER_PROVIDER_HEADER:[\s\S]*?regex_search\('([^']+)'/)?.[1];
  assert.ok(pattern, "vars/main.yml derives WEATHER_PROVIDER_HEADER with regex_search");
  const source = await readFile(join(LIBRARY, "ask.js"), "utf8");
  assert.equal(source.match(new RegExp(pattern))?.[1], PROVIDER_HEADER);
});
