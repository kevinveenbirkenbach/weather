import assert from "node:assert/strict";
import { test } from "node:test";
import { OWN, ask, received } from "../server.mjs";

const CELL = "59.9/10.8";
const PATH = `/current/${CELL}.json`;
const from = (origin, path) => ask("roomy", path, { headers: { origin } });
const grant = ({ headers }) => headers["access-control-allow-origin"];

for (const origin of [OWN, "https://proof.example", "https://deep.er.proof.example"]) {
  test(`the own origin ${origin} may read a cell`, async () => {
    const answer = await from(origin, PATH);
    assert.deepEqual([answer.status, grant(answer)], [200, origin]);
    assert.match(answer.headers.vary, /\bOrigin\b/);
    assert.equal(answer.headers["referrer-policy"], "no-referrer");
    assert.ok(JSON.parse(answer.text).current);
  });
}

const FOREIGN = {
  "a foreign origin": "https://evil.example",
  "the own domain as a prefix": "https://proof.example.evil.example",
  "the own domain as a suffix of another": "https://evilproof.example",
  "another letter in place of a dot": "https://proof-example",
  "the own domain as a user name": "https://proof.example@evil.example",
  "an own name without TLS": "http://www.proof.example",
  "an own name on another port": "https://www.proof.example:8443",
  "a page without an origin": "null",
};

for (const [label, origin] of Object.entries(FOREIGN)) {
  test(`${label} (${origin}) gets no answer it can read`, async () => {
    const own = await from(OWN, PATH);
    assert.equal(own.status, 200, "the cell is in the cache");
    const asked = (await received(CELL)).length;
    const refused = await from(origin, PATH);
    assert.deepEqual([refused.status, grant(refused)], [403, undefined]);
    assert.ok(!refused.text.includes("temperature"));
    assert.equal(grant(await from(origin, "/current/59.91/10.81.json")), undefined, "an error page carries no grant either");
    assert.equal((await received(CELL)).length, asked);
  });
}
