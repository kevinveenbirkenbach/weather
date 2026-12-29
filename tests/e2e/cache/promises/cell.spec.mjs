import assert from "node:assert/strict";
import { test } from "node:test";
import { SITE, ask, crowd, order, received, until } from "../server.mjs";

const TOLD_BY_THE_CLOCK = ["date", "expires"];
const told = ({ status, headers, text }) => ({ status, text, headers: Object.entries(headers).filter(([name]) => !TOLD_BY_THE_CLOCK.includes(name)) });

test("the second request for a cell asks no service, and its answer does not tell that somebody asked before", async () => {
  const cell = "48.9/2.3";
  const first = await ask("roomy", `/current/${cell}.json`);
  const second = await ask("roomy", `/current/${cell}.json`);
  assert.equal(first.status, 200);
  assert.deepEqual(told(second), told(first));
  assert.equal((await received(cell)).length, 1);
});

test("many requests at once for a cold cell ask the service once and all get its answer", async () => {
  const cell = "48.8/2.4";
  await order(cell, "hold");
  const answers = await crowd("roomy", SITE, async (open) => {
    const waiting = Array.from({ length: 40 }, () => open(`/current/${cell}.json`));
    assert.equal((await open("/current/read/after-the-crowd.json")).status, 404);
    await until(() => received(cell), (requests) => requests.length > 0);
    await order(cell, "answer");
    return Promise.all(waiting);
  });
  assert.deepEqual([...new Set(answers.map(({ status }) => status))], [200]);
  assert.equal(new Set(answers.map(({ text }) => text)).size, 1);
  assert.equal((await received(cell)).length, 1);
});
