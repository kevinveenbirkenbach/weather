import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {TARGET, cells, country, generate, listing, verified} from "../tools/cells.mjs";
import * as weather from "../ansible/roles/web-app-weather/files/javascript/weather.mjs";

const square = (west, south, east, north) => [[west, south], [east, south], [east, north], [west, north], [west, south]];
const polygon = (...rings) => ({type: "Polygon", coordinates: rings});
const multi = (...polygons) => ({type: "MultiPolygon", coordinates: polygons});
const center = (key) => {
  const [latitude, longitude] = key.split("/").map(Number);
  return {latitude, longitude};
};
const sha256 = (text) => createHash("sha256").update(text).digest("hex");
const generated = async () => JSON.parse(await readFile(TARGET, "utf8"));
const pinned = process.env.WEATHER_NATURAL_EARTH;

test("a cell is listed when it lies inside the border and no border edge touches it", () => {
  assert.deepEqual(cells(polygon(square(10.02, 50.02, 10.38, 50.28))), [
    "50.1/10.1", "50.1/10.2", "50.1/10.3", "50.2/10.1", "50.2/10.2", "50.2/10.3",
  ]);
});

test("negative control: a cell with one corner outside the border is not listed", () => {
  const whole = polygon(square(10.02, 50.02, 10.18, 50.18));
  const cut = polygon([[10.02, 50.02], [10.18, 50.02], [10.18, 50.1], [10.1, 50.18], [10.02, 50.18], [10.02, 50.02]]);
  assert.deepEqual(cells(whole), ["50.1/10.1"]);
  assert.deepEqual(cells(cut), []);
});

test("a border that dips into a cell between two of its corners removes the cell", () => {
  const notched = polygon([
    [10.02, 50.02], [10.18, 50.02], [10.18, 50.18], [10.11, 50.18], [10.1, 50.12], [10.09, 50.18], [10.02, 50.18], [10.02, 50.02],
  ]);
  assert.deepEqual(cells(polygon(square(10.02, 50.02, 10.18, 50.18))), ["50.1/10.1"]);
  assert.deepEqual(cells(notched), []);
});

test("a border that touches a cell side in one point removes the cell", () => {
  const touching = polygon([
    [10.02, 50.02], [10.18, 50.02], [10.18, 50.18], [10.11, 50.18], [10.1, 50.15], [10.09, 50.18], [10.02, 50.18], [10.02, 50.02],
  ]);
  assert.deepEqual(cells(polygon(square(10.02, 50.02, 10.18, 50.18))), ["50.1/10.1"]);
  assert.deepEqual(cells(touching), []);
});

test("a border that runs along a cell side removes the cell", () => {
  assert.deepEqual(cells(polygon(square(10.02, 50.02, 10.18, 50.18))), ["50.1/10.1"]);
  assert.deepEqual(cells(polygon(square(10.05, 50.02, 10.18, 50.18))), []);
});

test("a lake inside the border removes every cell it touches", () => {
  const lake = square(10.22, 50.12, 10.28, 50.18);
  assert.deepEqual(cells(polygon(square(10.02, 50.02, 10.38, 50.28), lake)), ["50.1/10.1", "50.2/10.1"]);
});

test("an island of a MultiPolygon adds its own cells and nothing between", () => {
  const land = cells(multi([square(10.02, 50.02, 10.18, 50.18)], [square(12.02, 51.02, 12.18, 51.18)]));
  assert.deepEqual(land, ["50.1/10.1", "51.1/12.1"]);
});

test("cells south of the equator and west of Greenwich keep their signs", () => {
  assert.deepEqual(cells(polygon(square(-18.48, -33.98, -18.32, -33.82))), ["-33.9/-18.4"]);
});

test("every listed cell is the cell the library asks for its own centre", () => {
  const keys = [
    ...cells(polygon(square(10.02, 50.02, 10.38, 50.28))),
    ...cells(polygon(square(-18.48, -33.98, -18.32, -33.82))),
  ];
  for (const key of keys) {
    assert.equal(weather.cellOf(center(key)).key, key);
  }
});

test("the pinned checksum guards the source file", () => {
  const bytes = Buffer.from("natural earth");
  assert.equal(verified(bytes, sha256("natural earth")), bytes);
  assert.throws(() => verified(bytes, sha256("something else")), /sha256 [0-9a-f]{64}, expected [0-9a-f]{64}/);
});

test("the country is picked by its ADM0_A3 code and a missing one is named", () => {
  const collection = {features: [{properties: {ADM0_A3: "FRA"}, geometry: null}, {properties: {ADM0_A3: "DEU"}, geometry: null}]};
  assert.equal(country(collection, "DEU"), collection.features[1]);
  assert.throws(() => country(collection, "AUT"), /AUT/);
});

test("the listing holds one cell per line and reads back as the same list", () => {
  const keys = ["47.4/10.3", "47.5/10.2"];
  const text = listing(keys);
  assert.deepEqual(JSON.parse(text), keys);
  assert.equal(text.trim().split("\n").length, keys.length + 2);
});

test("the committed list is the list the pinned Natural Earth file generates", {skip: !pinned && !process.env.CI && "WEATHER_NATURAL_EARTH names no local copy of the pinned file"}, async () => {
  assert.ok(pinned, "CI must download the pinned file with `node tools/cells.mjs --fetch <path>` and name it in WEATHER_NATURAL_EARTH");
  assert.deepEqual(await generated(), await generate(pinned));
});

test("the generated list holds Berlin and neither Paris, Lake Constance nor the North Sea", async () => {
  const list = await generated();
  assert.ok(list.includes("52.5/13.4"));
  for (const key of ["48.9/2.3", "47.6/9.4", "54.1/7.9"]) {
    assert.ok(!list.includes(key), key);
  }
});

test("the generated list is unique, sorted by latitude then longitude, and made of library cells", async () => {
  const list = await generated();
  assert.equal(new Set(list).size, list.length);
  const order = (key) => key.split("/").map(Number);
  const sorted = [...list].sort((first, second) => {
    const [a, b] = [order(first), order(second)];
    return a[0] - b[0] || a[1] - b[1];
  });
  assert.deepEqual(list, sorted);
  for (const key of list) {
    assert.equal(weather.cellOf(center(key)).key, key);
  }
});
