import assert from "node:assert/strict";
import { test } from "node:test";
import { ask, received } from "../server.mjs";

const MALFORMED = [
  "52.52/13.4.json", "52.5/13.41.json", "52/13.4.json", "52.5/13.json", "52.5/13.40.json", "052.5/13.4.json", "+52.5/13.4.json", "5e1/1.0.json",
  "90.1/0.0.json", "-90.1/0.0.json", "0.0/180.1.json", "0.0/-180.1.json", "0.0/180.0.json", "999.9/999.9.json",
  "-0.0/13.4.json", "52.5/-0.0.json", "90.0/13.4.json", "-90.0/13.4.json",
  "52.5/13.4", "52.5/13.4.JSON", "52.5/13.4.json/", "52.5/13.4.json.bak", "52.5/13.4.json%0A", "52.5/13.4.json%20", "52.5/13.4/1.json", "52.5.json",
  "52,5/13,4.json", "52.5%26key=1/13.4.json", "%D9%A5%D9%A2.5/13.4.json", "north/east.json", "",
];
const CLIMBING = ["../current/52.5/13.4.json", "%2e%2e/current/52.5/13.4.json", "52.5/../52.5/13.4.json"];

test("a malformed cell answers 404 and reaches no service, a sound one next to it does", async () => {
  const before = (await received()).length;
  for (const cell of MALFORMED) {
    const answer = await ask("roomy", `/current/${cell}`);
    assert.equal(answer.status, 404, cell);
    assert.equal(answer.headers["x-weather-provider"], undefined, cell);
  }
  assert.equal((await ask("roomy", "/current/-52.5/-13.4.json")).status, 200);
  assert.deepEqual((await received()).slice(before).map(({ cell }) => cell), ["-52.5/-13.4"]);
});

test("core refuses a path that climbs up with 400, and it reaches no service even when it ends at a sound cell", async () => {
  const before = (await received()).length;
  for (const path of CLIMBING) {
    const answer = await ask("roomy", `/current/${path}`);
    assert.equal(answer.status, 400, path);
    assert.equal(answer.headers["x-weather-provider"], undefined, path);
  }
  assert.equal((await received()).length, before);
});
