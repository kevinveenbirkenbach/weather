import assert from "node:assert/strict";
import { before, test } from "node:test";
import { NEIGHBOUR, SITE, ask, crowd, logsOf, order } from "../server.mjs";

const CELL = "35.7/139.7";
const BROKEN = "35.8/139.7";
const PATH = `/current/${CELL}.json`;
const VISITS = [
  { label: "a miss", path: PATH, status: 200 },
  { label: "a hit", path: PATH, status: 200 },
  { label: "a query", path: `${PATH}?place=home`, status: 200 },
  { label: "a doubled slash", path: `/${PATH}`, status: 200 },
  { label: "an encoded letter", path: PATH.replace("c", "%63"), status: 200 },
  { label: "a HEAD request", path: PATH, method: "HEAD", status: 200 },
  { label: "a POST request", path: PATH, method: "POST", status: 403 },
  { label: "a foreign origin", path: PATH, headers: { origin: "https://evil.example" }, status: 403 },
  { label: "a foreign image", path: PATH, headers: { "sec-fetch-site": "cross-site" }, status: 403 },
  { label: "a malformed cell", path: "/current/35.71/139.71.json", status: 404 },
  { label: "a failing service", path: `/current/${BROKEN}.json`, status: 502 },
  { label: "a header the server ignores", path: PATH, headers: { unread_header: "1" }, status: 200 },
  { label: "a cell under another spelling", path: PATH.replace("c", "C"), status: 404 },
  { label: "the icon a browser asks for on an error page", path: "/favicon.ico", headers: { referer: `https://${SITE}/current/35.71/139.71.json` }, status: 404 },
  { label: "a path without a cell", path: "/marker", status: 404 },
  { label: "a broken Host", path: PATH, headers: { host: "not a host" }, status: 400 },
];
const SEARCH = { headers: { "user-agent": "Visitor/1.0", referer: "https://app.proof.example/start?place=35.7" } };
const written = {};

before(async () => {
  await order(BROKEN, "fail");
  for (const { label, path, status, ...visit } of VISITS) {
    assert.equal((await ask("roomy", path, visit)).status, status, label);
  }
  const misdirected = await crowd("roomy", NEIGHBOUR, (open) => open(PATH, { ":authority": SITE }));
  assert.equal(misdirected.status, 421, "a request on a connection to another site");
  const rush = await crowd("commercial", SITE, (open) => Promise.all(Array.from({ length: 20 }, () => open(PATH))));
  assert.ok(rush.some(({ status }) => status === 429), "a visitor above the limit");
  for (const front of ["roomy", "commercial"]) {
    assert.equal((await ask(front, "/.env?place=35.7", SEARCH)).status, 404, "a search for a secret");
    written[front] = await logsOf(front);
  }
});

for (const log of ["access", "error"]) {
  test(`no line of the ${log} log holds a /current/ path`, () => {
    const lines = Object.values(written).flatMap((logs) => logs[log]);
    assert.ok(lines.length > 0);
    assert.deepEqual(lines.filter((line) => /current\/|favicon|35\.\d|139\.\d/i.test(line)), []);
  });
}

test("a request that names no cell has its line in the access log", () => {
  assert.ok(written.roomy.access.some((line) => line.includes("/marker")));
});

for (const [front, mode] of [["roomy", "plain"], ["commercial", "debug"]]) {
  test(`in ${mode} mode the line names browser, app and class of request as core writes them, and no query`, () => {
    const line = written[front].access.find((entry) => entry.includes("/.env"));
    assert.match(line, /^\S+ - - \[[^\]]+\] "GET \/\.env HTTP\/[\d.]+" 404 \d+ "https:\/\/app\.proof\.example\/start" "Visitor\/1\.0" "web-app-weather" "probe" "-"$/);
  });
}
