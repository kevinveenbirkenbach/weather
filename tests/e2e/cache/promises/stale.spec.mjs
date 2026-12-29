import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { after, test } from "node:test";
import { setTimeout as pause } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { adapt } from "../../../../ansible/roles/web-app-weather/files/javascript/providers/index.js";
import { ask, forget, order, received, until } from "../server.mjs";

const PAST_FRESH = 2_100;

const compose = (...words) => execFileSync("docker", ["compose", "--file", fileURLToPath(new URL("../compose.yml", import.meta.url)), ...words], { stdio: "pipe" });
const shown = ({ headers, text }) => adapt(headers["x-weather-provider"], JSON.parse(text));

async function askedAgain(cell) {
  const probe = async () => ({ answer: await ask("aging", `/current/${cell}.json`), requests: await received(cell) });
  return (await until(probe, ({ requests }) => requests.length > 1)).answer;
}

function isTheStoredOne(answer, stored, label) {
  assert.equal(answer.status, 200, label);
  assert.equal(answer.text, stored.text, label);
  assert.equal(shown(answer).updated, new Date(`${JSON.parse(stored.text).current.time}Z`).toISOString(), label);
}

after(() => {
  compose("up", "--wait", "service");
  forget("service");
});

for (const failure of ["cut", "fail", "refuse", "redirect"]) {
  test(`while the service answers with '${failure}' the last stored answer comes back with its old instant`, async () => {
    const cell = { cut: "41.1/2.1", fail: "41.2/2.1", refuse: "41.3/2.1", redirect: "41.4/2.1" }[failure];
    const stored = await ask("aging", `/current/${cell}.json`);
    assert.equal(stored.status, 200);
    await order(cell, failure);
    isTheStoredOne(await askedAgain(cell), stored, failure);
    await order(cell, "answer");
    const fresh = await ask("aging", `/current/${cell}.json`);
    assert.equal(fresh.status, 200);
    assert.notEqual(fresh.text, stored.text);
  });
}

test("with the service gone the last stored answer comes back until it is too old, then the role's own error", async () => {
  const cell = "41.5/2.1";
  const stored = await ask("aging", `/current/${cell}.json`);
  compose("stop", "service");
  await pause(PAST_FRESH);
  isTheStoredOne(await ask("aging", `/current/${cell}.json`), stored, "gone");
  const late = await until(() => ask("aging", `/current/${cell}.json`), ({ status }) => status !== 200);
  assert.equal(late.status, 502);
  assert.deepEqual(JSON.parse(late.text), { error: "provider unavailable" });
});
