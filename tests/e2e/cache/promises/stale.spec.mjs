import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { after, test } from "node:test";
import { setTimeout as pause } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { adapt } from "../../../../roles/web-app-weather/files/javascript/providers/index.js";
import { SITE, ask, crowd, forget, order, received, until } from "../server.mjs";

const PAST_FRESH = 2_100;
const PAST_LIMIT = 16_000;
const AT_ONCE = 8;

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

async function askedAtOnce(cell) {
  await order(cell, "hold");
  const before = (await received(cell)).length;
  const answers = await crowd("aging", SITE, async (open) => {
    const waiting = Array.from({ length: AT_ONCE }, () => open(`/current/${cell}.json`));
    assert.equal((await open("/current/read/after-the-crowd.json")).status, 404);
    await until(() => received(cell), (requests) => requests.length > before);
    await order(cell, "answer");
    return Promise.all(waiting);
  });
  return { statuses: answers.map(({ status }) => status), texts: new Set(answers.map(({ text }) => text)).size, requests: (await received(cell)).length - before };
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

test("an answer older than the limit is a cell nobody asked for: refused, failing or asked for by many at once", async () => {
  const old = { limit: "42.1/2.1", fail: "42.2/2.1", answer: "42.3/2.1" };
  const unseen = { limit: "43.1/2.1", fail: "43.2/2.1", answer: "43.3/2.1" };
  for (const cell of Object.values(old)) {
    assert.equal((await ask("aging", `/current/${cell}.json`)).status, 200);
  }
  await pause(PAST_FRESH);
  await order(old.limit, "limit");
  assert.equal((await ask("aging", `/current/${old.limit}.json`)).status, 200, "a refused miss gets the stored answer while it is young enough");
  await pause(PAST_LIMIT - PAST_FRESH);
  for (const [name, status] of Object.entries({ limit: 429, fail: 502 })) {
    await Promise.all([order(old[name], name), order(unseen[name], name)]);
    for (const headers of [{}, { "if-none-match": "*" }, { "if-match": '"x"' }]) {
      const [asked, never] = [await ask("aging", `/current/${old[name]}.json`, { headers }), await ask("aging", `/current/${unseen[name]}.json`, { headers })];
      assert.deepEqual([asked.status, asked.text], [status, never.text], name);
      assert.equal(never.status, status, name);
    }
  }
  const never = await askedAtOnce(unseen.answer);
  assert.deepEqual(never, { statuses: Array(AT_ONCE).fill(200), texts: 1, requests: 1 });
  assert.deepEqual(await askedAtOnce(old.answer), never);
});

test("while somebody else fetches a cell the stored answer comes back at once, as long as it is young enough", async () => {
  const cell = "42.4/2.1";
  const stored = await ask("aging", `/current/${cell}.json`);
  await pause(PAST_FRESH);
  await order(cell, "hold");
  const first = ask("aging", `/current/${cell}.json`);
  await until(() => received(cell), (requests) => requests.length > 1);
  isTheStoredOne(await ask("aging", `/current/${cell}.json`), stored, "meanwhile");
  assert.equal((await received(cell)).length, 2);
  await order(cell, "answer");
  assert.equal((await first).status, 200);
});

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
