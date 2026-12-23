import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync, readdirSync} from "node:fs";

const ROOTS = [new URL("../ansible/roles/web-app-weather/files/javascript/", import.meta.url), new URL("../tools/", import.meta.url)];
const SKY = [
  /navigator\s*\.\s*geolocation|getCurrentPosition|watchPosition/,
  /resolvedOptions\(\)\s*\.\s*timeZone|\btimeZone\s*:/,
  /\b(sunrise|sunset|solar|declination|ecliptic|ephemeris|julian|equation of time|right ascension)\b/i,
  /\b[Ss]un(?![a-z])|\b[Mm]oon(?![a-z])|lunar/,
  /\b(Sirius|Polaris|Vega|Betelgeuse|Arcturus|Rigel)\b/,
  /\b(Europe|America|Asia|Africa|Australia|Pacific)\/[A-Z][a-z]+/,
];

const COMPASS = {pattern: /azimuth/i, allowed: ["sky/sight.js", "sky/stage.js", "render/air/fall.js"]};

const sources = () => ROOTS.flatMap((root) => readdirSync(root, {recursive: true}).filter((name) => /\.m?js$/.test(name)).map((name) => [name, readFileSync(new URL(name, root), "utf8")]));
const sky = (text) => SKY.filter((pattern) => pattern.test(text));

test("no file of the library computes a sun or moon position, holds a star or time-zone table or asks for the device position", () => {
  const files = sources();
  assert.ok(files.length > 20, `${files.length} files scanned`);
  for (const [name, text] of files) {
    assert.deepEqual(sky(text).map(String), [], name);
  }
});

test("only the modules that read the view of the sky and place the weather in it speak of a direction there", () => {
  const speaking = sources().filter(([, text]) => COMPASS.pattern.test(text)).map(([name]) => name);
  assert.deepEqual(speaking.filter((name) => !COMPASS.allowed.includes(name)), []);
});

test("negative control: a geolocation call, a sun position, a star and a time zone each fail the scope check", () => {
  for (const planted of [
    "navigator.geolocation.getCurrentPosition(done);",
    "const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;",
    "const declination = 23.44 * Math.sin(day);",
    "const phase = moonPhase(now);",
    "const STARS = [[\"Sirius\", 101.28, -16.71]];",
    "const ZONES = {\"Europe/Berlin\": [52.5, 13.4]};",
  ]) {
    assert.ok(sky(planted).length > 0, planted);
  }
});
