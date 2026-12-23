import {test} from "node:test";
import assert from "node:assert/strict";
import {Sight, readView, restView} from "../../ansible/roles/web-app-weather/files/javascript/sky/sight.js";
import {apart, skySpot, viewAt} from "../support/air.mjs";

const SIZE = {width: 1280, height: 800};
const RAD = Math.PI / 180;

const horizonAt = (altitude, fov) => 0.86 * (1 + (1.88 * altitude) / fov);

function placed(view, azimuth, altitude) {
  const sight = new Sight();
  sight.aim(view, SIZE.width, SIZE.height);
  sight.place(Math.sin(azimuth * RAD) * Math.cos(altitude * RAD), Math.cos(azimuth * RAD) * Math.cos(altitude * RAD), Math.sin(altitude * RAD));
  return sight;
}

test("at rest the horizon ahead lies at the told share of the window and in its middle", () => {
  const {x, y} = placed(viewAt({horizon: 0.8}), 180, 0);
  assert.ok(Math.abs(x - 640) < 1e-9 && Math.abs(y - 640) < 1e-9, `${x}, ${y}`);
});

test("every place in the sky lands where the lens of cosmos shows it", () => {
  for (const view of [viewAt(), viewAt({azimuth: 20, fov: 60}), viewAt({azimuth: 300, altitude: 25, fov: 100, horizon: 0.95})]) {
    for (const [azimuth, altitude] of [[view.azimuth, 10], [view.azimuth + 20, 30], [view.azimuth - 25, 2]]) {
      const {x, y} = placed(view, azimuth, altitude);
      const off = apart(skySpot(view, SIZE, {x, y}), {azimuth: (azimuth + 360) % 360, altitude});
      assert.ok(off < 1e-6, `${azimuth}/${altitude} is ${off} degrees off`);
    }
  }
});

test("a horizon far outside the window leaves every place where the lens of cosmos shows it", () => {
  for (const [altitude, fov] of [[70, 60], [40, 30], [-20, 47], [-60, 90], [-80, 40]]) {
    const view = viewAt({altitude, fov, horizon: horizonAt(altitude, fov)});
    for (const [azimuth, up] of [[180, altitude + 8], [195, altitude - 8]]) {
      const {x, y} = placed(view, azimuth, up);
      const off = apart(skySpot(view, SIZE, {x, y}), {azimuth, altitude: up});
      assert.ok(off < 1e-6, `${azimuth}/${up} is ${off} degrees off while looking at ${altitude}`);
    }
  }
});

test("a horizon exactly on the upper edge of the window moves nothing away", () => {
  for (const [altitude, fov] of [[-25, 47], [-50, 94], [-75, 141]]) {
    const beside = placed(viewAt({altitude: altitude - 0.001, fov, horizon: horizonAt(altitude - 0.001, fov)}), 185, altitude + 5);
    for (const horizon of [0, 1e-17, horizonAt(altitude, fov)]) {
      const {x, y} = placed(viewAt({altitude, fov, horizon}), 185, altitude + 5);
      assert.ok(Math.hypot(x - beside.x, y - beside.y) < 1, `${x}, ${y} beside ${beside.x}, ${beside.y}`);
    }
  }
});

test("a view with the horizon in the middle has one scale for both directions, as cosmos on a phone and in explore mode", () => {
  const view = viewAt({fov: 60, horizon: 0.5});
  const [ahead, right, up] = [placed(view, 180, 0), placed(view, 190, 0), placed(view, 180, 10)];
  assert.ok(Math.abs(right.x - ahead.x - (ahead.y - up.y)) < 1e-6);
});

test("without a view the weather faces the equator", () => {
  assert.equal(restView(52.5).azimuth, 180);
  assert.equal(restView(-33.9).azimuth, 0);
});

test("a view that lacks a number is no view", () => {
  assert.equal(readView(null), null);
  assert.equal(readView({}), null);
  assert.equal(readView({view: {azimuth: 1, altitude: 2, fov: 3}}), null);
  assert.equal(readView({view: {azimuth: 1, altitude: 2, fov: 0, horizon: 0.8}}), null);
  assert.ok(readView({view: {azimuth: 1, altitude: 2, fov: 90, horizon: 0.8}}));
});
