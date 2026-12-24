import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { adapt } from "../../../../ansible/roles/web-app-weather/files/javascript/providers/index.js";
import { ask, forget, order, until } from "../server.mjs";

const compose = (...words) => execFileSync("docker", ["compose", "--file", fileURLToPath(new URL("../compose.yml", import.meta.url)), ...words], { stdio: "pipe" });
const caching = ({ headers }) => headers["x-cache-status"];
const shown = ({ headers, text }) => adapt(headers["x-weather-provider"], JSON.parse(text));
const expired = (cell) => until(() => ask("aging", `/current/${cell}.json`), (answer) => caching(answer) !== "HIT");

function isTheStoredOne(answer, stored, label) {
  assert.deepEqual([answer.status, caching(answer)], [200, "STALE"], label);
  assert.equal(answer.text, stored.text, label);
  assert.equal(shown(answer).updated, new Date(`${JSON.parse(stored.text).current.time}Z`).toISOString(), label);
}

after(() => {
  compose("up", "--wait", "service");
  forget("service");
});

for (const failure of ["cut", "fail", "refuse", "redirect"]) {
  test(`while the service answers with '${failure}' the last stored answer comes back, marked as old`, async () => {
    const cell = { cut: "41.1/2.1", fail: "41.2/2.1", refuse: "41.3/2.1", redirect: "41.4/2.1" }[failure];
    const stored = await ask("aging", `/current/${cell}.json`);
    assert.deepEqual([stored.status, caching(stored)], [200, "MISS"]);
    await order(cell, failure);
    isTheStoredOne(await expired(cell), stored, failure);
    await order(cell, "answer");
    const fresh = await ask("aging", `/current/${cell}.json`);
    assert.equal(caching(fresh), "EXPIRED");
    assert.notEqual(fresh.text, stored.text);
  });
}

test("with the service gone the last stored answer comes back until it is too old, then the role's own error", async () => {
  const cell = "41.5/2.1";
  const stored = await ask("aging", `/current/${cell}.json`);
  compose("stop", "service");
  isTheStoredOne(await expired(cell), stored, "gone");
  const late = await until(() => ask("aging", `/current/${cell}.json`), ({ status }) => status !== 200);
  assert.equal(late.status, 502);
  assert.deepEqual(JSON.parse(late.text), { error: "provider unavailable" });
});
