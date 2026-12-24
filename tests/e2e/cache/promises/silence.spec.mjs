import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { OWN, ask, received } from "../server.mjs";

const AGENT = "invented-agent/1.0 (+https://proof.example)";
const [, CURRENT] = readFileSync(new URL("../../../../ansible/roles/web-app-weather/vars/main.yml", import.meta.url), "utf8").match(/^ +query: "current=([^"]+)"$/m);
const ADDRESS = "203.0.113.7";
const VISITOR = {
  origin: OWN,
  cookie: "session=visitor",
  referer: `${OWN}/diary`,
  authorization: "Bearer visitor",
  "user-agent": "visitor/1.0",
  "accept-language": "de-DE",
  from: "visitor@proof.example",
  forwarded: `for=${ADDRESS}`,
  via: "1.1 visitor",
  "x-forwarded-for": ADDRESS,
  "x-real-ip": ADDRESS,
  "x-client-ip": ADDRESS,
  "true-client-ip": ADDRESS,
  "cf-connecting-ip": ADDRESS,
  "x-weather-client": ADDRESS,
};
const ASKED = [
  { front: "roomy", cell: "40.7/-74.0", host: "api.open-meteo.com", path: "/v1/forecast", query: { latitude: "40.7", longitude: "-74.0", current: CURRENT } },
  { front: "open-meteo", cell: "40.8/-74.0", host: "api.open-meteo.com", path: "/v1/forecast", query: { latitude: "40.8", longitude: "-74.0", current: CURRENT } },
  { front: "brightsky", cell: "50.9/7.0", host: "api.brightsky.dev", path: "/current_weather", query: { lat: "50.9", lon: "7.0" } },
  { front: "openweathermap", cell: "40.9/-74.0", host: "api.openweathermap.org", path: "/data/2.5/weather", query: { lat: "40.9", lon: "-74.0", units: "metric", appid: "invented-paid-key" } },
];

for (const { front, cell, host, path, query } of ASKED) {
  test(`${host} learns the cell and the User-Agent of '${front}' and nothing about the visitor`, async () => {
    const answer = await ask(front, `/current/${cell}.json?visitor=${ADDRESS}`, { headers: VISITOR });
    assert.equal(answer.status, 200);
    assert.deepEqual(await received(cell), [{ host, path, query, headers: { host, "user-agent": AGENT, accept: "application/json" }, cell }]);
  });
}
