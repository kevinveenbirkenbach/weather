import {test} from "node:test";
import assert from "node:assert/strict";
import * as weather from "../ansible/roles/web-app-weather/files/javascript/weather.mjs";
import {cosmosSettings} from "./support/cosmos.mjs";

const SOURCE = "https://weather.example.org/";
const CELL_PATH = /^\/current\/-?\d{1,2}\.\d\/-?\d{1,3}\.\d\.json$/;

const cellOnly = (url) => CELL_PATH.test(new URL(url).pathname) && new URL(url).search === "";

const key = (latitude, longitude) => weather.cellOf({latitude, longitude})?.key ?? null;

test("52.5200° N 13.4050° E becomes the cell 52.5/13.4 and the request URL holds the cell and no further digit of the place", () => {
  const place = {latitude: 52.52, longitude: 13.405};
  const cell = weather.cellOf(place);
  assert.equal(cell.key, "52.5/13.4");
  const url = weather.requestUrl(SOURCE, cell);
  assert.equal(new URL(url).pathname, "/current/52.5/13.4.json");
  assert.ok(cellOnly(url));
  assert.ok(!url.includes("52.52") && !url.includes("13.405"));
});

test("negative control: a second decimal in the cell fails the cell check", () => {
  assert.equal(cellOnly("https://weather.example.org/current/52.52/13.4.json"), false);
  assert.equal(cellOnly("https://weather.example.org/current/52.5/13.41.json"), false);
  assert.equal(cellOnly("https://weather.example.org/current/52.5/13.4.json?lat=52.52"), false);
});

test("cells round at the poles to one cell per pole", () => {
  assert.equal(key(89.97, 120.3), "90.0/0.0");
  assert.equal(key(90, -45), "90.0/0.0");
  assert.equal(key(-89.96, 13.4), "-90.0/0.0");
  assert.equal(key(89.94, 13.44), "89.9/13.4");
});

test("cells wrap at the date line into -180 to 179.9", () => {
  assert.equal(key(0, 179.96), "0.0/-180.0");
  assert.equal(key(0, 180), "0.0/-180.0");
  assert.equal(key(0, -179.96), "0.0/-180.0");
  assert.equal(key(0, -180.04), "0.0/-180.0");
  assert.equal(key(10, 181.24), "10.0/-178.8");
  assert.equal(key(10, 179.94), "10.0/179.9");
});

test("negative coordinates round to the nearest cell without a negative zero", () => {
  assert.equal(key(-33.8688, 151.2093), "-33.9/151.2");
  assert.equal(key(40.7128, -74.006), "40.7/-74.0");
  assert.equal(key(-0.04, -0.04), "0.0/0.0");
  assert.equal(key(-22.95, -43.25), "-22.9/-43.2");
});

test("a place outside the globe or without numbers has no cell", () => {
  assert.equal(key(90.5, 0), null);
  assert.equal(key("", 13.4), null);
  assert.equal(key(Number.NaN, 13.4), null);
  assert.equal(weather.cellOf(null), null);
});

test("the place comes from the attributes, then the cosmos place, then the deployment default", () => {
  const attributes = {latitude: "48.1", longitude: "11.6"};
  const cosmos = {latitude: 52.52, longitude: 13.405};
  const fallback = {latitude: 53.55, longitude: 9.99};
  assert.deepEqual(weather.placeFrom(attributes, cosmos, fallback), {latitude: 48.1, longitude: 11.6, source: "attribute"});
  assert.deepEqual(weather.placeFrom({latitude: null, longitude: null}, cosmos, fallback), {...cosmos, source: "cosmos"});
  assert.deepEqual(weather.placeFrom({latitude: "48.1", longitude: null}, "gps", fallback), {...fallback, source: "default"});
  assert.equal(weather.placeFrom({latitude: null, longitude: null}, undefined, null), null);
});

test("the cosmos place is the latitude and longitude cosmos publishes beside its place label", () => {
  const fallback = {latitude: 53.55, longitude: 9.99};
  const pick = (name) => weather.placeFrom({latitude: null, longitude: null}, weather.cosmosPlace(cosmosSettings(name)), fallback);
  assert.deepEqual(pick("attribute"), {latitude: 52.5, longitude: 13.4, source: "cosmos"});
  assert.deepEqual(pick("gps"), {latitude: 48.1, longitude: 11.6, source: "cosmos"});
  assert.equal(weather.cellOf(pick("gpsFine")).key, "48.1/11.6");
  assert.deepEqual(pick("none"), {...fallback, source: "default"});
  assert.deepEqual(pick("release"), {...fallback, source: "default"});
  assert.equal(weather.cosmosPlace(null), null);
  assert.equal(weather.cosmosPlace(undefined), null);
});

test("negative control: the place label alone is no cosmos place", () => {
  const label = {latitude: undefined, longitude: undefined, place: "gps"};
  assert.equal(weather.placeFrom({}, weather.cosmosPlace(label), null), null);
  assert.equal(weather.placeFrom({}, weather.cosmosPlace({place: {latitude: 52.5, longitude: 13.4}}), null), null);
});
