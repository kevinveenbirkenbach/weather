import assert from "node:assert/strict";
import { test } from "node:test";
import { SITE, ask, crowd, order, received, until } from "../server.mjs";

const caching = ({ status, headers }) => [status, headers["x-cache-status"]];

test("the second request for a cell comes from the cache and asks no service", async () => {
  const cell = "48.9/2.3";
  const first = await ask("roomy", `/current/${cell}.json`);
  const second = await ask("roomy", `/current/${cell}.json`);
  assert.deepEqual([caching(first), caching(second)], [[200, "MISS"], [200, "HIT"]]);
  assert.equal(second.text, first.text);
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
