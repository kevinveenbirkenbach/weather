import {test} from "node:test";
import assert from "node:assert/strict";
import {levelsOf, palette, settle} from "../../ansible/roles/web-app-weather/files/javascript/weather.mjs";
import {airPicture, airRaster, apart, momentAt, skySpot, viewAt} from "../support/air.mjs";
import {FRAME_CALLS} from "../support/canvas.mjs";
import {STATES, WIND} from "../support/cases.mjs";
import {cosmosTones} from "../support/cosmos.mjs";
import {picture} from "../support/raster.mjs";

const SIZE = {width: 640, height: 400};
const SMALL = {width: 48, height: 30};
const WEST = {speed: 8, gust: 8, direction: 270};
const VIEWS = [viewAt(), viewAt({azimuth: 230}), viewAt({azimuth: 150, fov: 90}), viewAt({altitude: 20, fov: 120, horizon: 0.95}), viewAt({azimuth: 20, altitude: 35, fov: 100, horizon: 0.99})];

const levels = (name, wind = WIND) => levelsOf(settle({...STATES[name], wind}), 52.5);
const clouds = (view, moment) => airPicture("far", {levels: levels("cloudy", WEST), view, size: SIZE, moment}).drawn.filter(({shape}) => shape === "drawImage").map(({matrix}) => ({x: matrix[4], y: matrix[5]}));
const inside = ({x, y}) => x > 0 && x < SIZE.width && y > 0 && y < SIZE.height;
const streaks = (name, view, moment = momentAt(), wind = WEST) => airPicture(name, {levels: levels("rain", wind), view, size: SIZE, moment}).drawn.filter(({shape}) => shape === "stroke").flatMap(({path}) => path);
const middle = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

test("each condition draws a picture that differs from clear at noon and at night, far and near together", () => {
  for (const look of [cosmosTones(45), cosmosTones(-30)]) {
    const colors = palette(look);
    const drawn = (name) => ["far", "near"].map((side) => picture(airRaster(airPicture(side, {levels: levels(name), size: SMALL}), SMALL), look, colors));
    const clear = drawn("clear");
    for (const name of Object.keys(STATES).filter((name) => name !== "clear")) {
      const changed = drawn(name).map((pixels, side) => pixels.filter((color, index) => color.some((value, channel) => value !== clear[side][index][channel])).length);
      assert.ok(changed[0] >= clear[0].length * 0.02, `${name} at ${look.stage}: ${changed[0]} of ${clear[0].length} far pixels differ`);
      assert.equal(changed[1] > 0, name !== "cloudy", `${name} at ${look.stage}: ${changed[1]} near pixels differ`);
    }
  }
});

test("clouds stay at their place in the sky while the visitor turns, zooms or looks up", () => {
  const known = [viewAt(), viewAt({azimuth: 0})].flatMap((view) => clouds(view).filter(inside).map((spot) => skySpot(view, SIZE, spot)));
  assert.ok(known.length > 10);
  for (const view of VIEWS.slice(1)) {
    const seen = clouds(view).filter(inside).map((spot) => skySpot(view, SIZE, spot));
    const again = seen.filter((spot) => known.some((other) => apart(spot, other) < 0.5));
    assert.ok(again.length >= 2, `${again.length} of ${seen.length} clouds known at azimuth ${view.azimuth}, altitude ${view.altitude}`);
    const facing = known.filter((spot) => {
      const side = Math.abs(((spot.azimuth - view.azimuth + 540) % 360) - 180);
      return side < view.fov / 2 - 25 && spot.altitude > 3 && spot.altitude < 25;
    });
    for (const spot of facing) {
      assert.ok(seen.some((other) => apart(spot, other) < 0.5), `the cloud at ${spot.azimuth.toFixed(0)}/${spot.altitude.toFixed(0)} is gone at azimuth ${view.azimuth}, altitude ${view.altitude}`);
    }
  }
});

function drift(azimuth, wind) {
  const view = viewAt({azimuth, fov: 90});
  const seen = (moment) => airPicture("far", {levels: levels("cloudy", wind), view, size: SIZE, moment}).drawn.filter(({shape}) => shape === "drawImage").map(({matrix}) => ({x: matrix[4], y: matrix[5]}));
  const {east, north} = levels("cloudy", wind);
  const after = seen(momentAt({east: east * 0.5, north: north * 0.5}));
  const steps = seen(momentAt()).filter(inside).flatMap(({x, y}) => after.filter((spot) => Math.hypot(spot.x - x, spot.y - y) < 12).map((spot) => [spot.x - x, spot.y - y]));
  assert.ok(steps.length > 0, `clouds at azimuth ${azimuth}`);
  return [middle(steps.map(([dx]) => dx)), middle(steps.map(([, dy]) => dy))];
}

function windIsTrue(wind) {
  const [south, north] = [drift(180, wind), drift(0, wind)];
  const [west, east] = [drift(270, wind), drift(90, wind)];
  return south[0] < 0 && north[0] > 0 && west[1] < 0 && east[1] > 0;
}

test("a wind from the west drives the clouds left for who faces south, right for who faces north, up from the west and down to the east", () => {
  assert.ok(windIsTrue(WEST));
});

test("negative control: a mirrored wind fails the direction check", () => {
  assert.equal(windIsTrue({...WEST, direction: 90}), false);
});

test("rain slants with the wind as seen from there, far and near", () => {
  for (const name of ["far", "near"]) {
    const lean = (azimuth) => {
      const drops = streaks(name, viewAt({azimuth}), momentAt()).filter(({from}) => Math.abs(from[0] - SIZE.width / 2) < SIZE.width / 4);
      return middle(drops.map(({from, to}) => (from[0] - to[0]) / (from[1] - to[1])));
    };
    const [south, north, west] = [lean(180), lean(0), lean(270)];
    assert.ok(south < 0 && north > 0, `${name}: ${south.toFixed(3)} facing south, ${north.toFixed(3)} facing north`);
    assert.ok(Math.abs(west) < Math.abs(south) / 2, `${name}: ${west.toFixed(3)} facing the wind`);
  }
});

test("rain fills the sides of a view wider than half the horizon", () => {
  const drops = streaks("far", viewAt({fov: 180, horizon: 0.5}));
  const side = (from, to) => drops.filter((drop) => drop.from[0] >= from * SIZE.width && drop.from[0] < to * SIZE.width).length;
  for (const [from, to] of [[0, 0.15], [0.85, 1]]) {
    assert.ok(side(from, to) > side(0.425, 0.575) * 0.3, `${side(from, to)} drops at the side, ${side(0.425, 0.575)} in the middle`);
  }
});

test("a drop falls along its own streak", () => {
  const view = viewAt();
  for (const name of ["far", "near"]) {
    const [now, next] = [streaks(name, view, momentAt()), streaks(name, view, momentAt({t: momentAt().t + 0.02}))];
    const followed = now.filter(({from, to}) => next.some((later) => {
      const [dx, dy] = [later.from[0] - from[0], later.from[1] - from[1]];
      const [sx, sy] = [from[0] - to[0], from[1] - to[1]];
      return dy > 0 && Math.hypot(dx, dy) <= Math.hypot(sx, sy) && Math.abs(dx * sy - dy * sx) < 0.15 * Math.hypot(sx, sy) * Math.hypot(dx, dy) + 0.05;
    }));
    assert.ok(followed.length >= now.length * 0.6, `${name}: ${followed.length} of ${now.length}`);
  }
});

test("near drops and flakes are fewer and larger than far ones", () => {
  const long = (path) => middle(path.map(({from, to}) => Math.hypot(from[0] - to[0], from[1] - to[1])));
  const [far, near] = ["far", "near"].map((name) => streaks(name, viewAt()));
  assert.ok(near.length < far.length / 2 && long(near) > long(far), `${near.length} near, ${far.length} far drops`);
  const flakes = ["far", "near"].map((name) => airPicture(name, {levels: levels("snow"), size: SIZE}).drawn);
  const thin = flakes[0].filter(({shape}) => shape === "fill").flatMap(({path}) => path.map(({area}) => area[2]));
  const thick = flakes[1].filter(({shape}) => shape === "drawImage").map(({matrix, area}) => Math.hypot(matrix[0], matrix[1]) * area[2]);
  assert.ok(thick.length > 0 && thick.length < thin.length / 2 && middle(thick) > middle(thin));
});

test("a frame of any condition takes few drawing calls, whatever falls, and makes no gradient of its own", () => {
  const heaviest = {rain: levelsOf(settle({condition: "rain", cloud: 1, rain: 30, wind: WIND}), 52.5), snow: levelsOf(settle({condition: "snow", cloud: 1, snow: 9, wind: WIND}), 52.5)};
  for (const [name, target] of Object.entries({...Object.fromEntries(Object.keys(STATES).map((state) => [state, levels(state)])), "heavy rain": heaviest.rain, "heavy snow": heaviest.snow})) {
    for (const [side, most] of [["far", 60], ["near", 100]]) {
      const canvas = airPicture(side, {levels: target, size: SIZE});
      const calls = FRAME_CALLS.reduce((sum, call) => sum + (canvas.calls[call] ?? 0), 0);
      assert.ok(calls <= most, `${name}, ${side}: ${calls} drawing calls`);
      assert.equal(canvas.calls.gradient ?? 0, 0);
    }
  }
});

test("a smaller share leaves fewer drops and flakes and every cloud", () => {
  const parts = (name, side, share) => airPicture(side, {levels: levels(name), size: SIZE, moment: momentAt({share})}).drawn;
  const falling = (drawn) => drawn.filter(({path}) => path).reduce((sum, {path}) => sum + path.length, 0);
  const stamps = (drawn) => drawn.filter(({shape}) => shape === "drawImage").length;
  for (const name of ["rain", "snow"]) {
    assert.ok(falling(parts(name, "far", 0.35)) < falling(parts(name, "far", 1)) * 0.5, name);
    assert.equal(stamps(parts(name, "far", 0.35)), stamps(parts(name, "far", 1)));
  }
  assert.ok(stamps(parts("snow", "near", 0.35)) < stamps(parts("snow", "near", 1)));
});
