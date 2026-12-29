import {test} from "node:test";
import assert from "node:assert/strict";
import {advance, glide, levelsOf, settle, still} from "../../ansible/roles/web-app-weather/files/javascript/weather.mjs";
import {AirPainter} from "../../ansible/roles/web-app-weather/files/javascript/render/air/painter.js";
import {Sight} from "../../ansible/roles/web-app-weather/files/javascript/sky/sight.js";
import {momentAt, stamps, viewAt} from "../support/air.mjs";
import {STATES} from "../support/cases.mjs";
import {paper} from "../support/paper.mjs";

const SIZE = {width: 480, height: 270};
const FRAME_S = 0.04;
const SPEEDS = [0, 1, 3, 8, 15, 30, 60];

const levels = (wind) => levelsOf(settle({...STATES.cloudy, wind: {gust: 0, direction: 270, ...wind}}), 52.5);
const spots = (picture) => picture.drawn.filter(({shape}) => shape === "drawImage").map(({matrix}) => [matrix[4], matrix[5]]);

function film(target, seconds) {
  const {canvas, brush} = paper();
  const sight = new Sight();
  const painter = new AirPainter();
  brush.inks = {};
  brush.sprites = stamps();
  sight.aim(viewAt(), SIZE.width, SIZE.height);
  let motion = still(target, 0);
  return Array.from({length: Math.round(seconds / FRAME_S)}, (_, index) => {
    motion = advance(motion, index * FRAME_S * 1000);
    brush.clear(SIZE.width, SIZE.height);
    painter.far(brush, sight, target, momentAt({t: index * FRAME_S, east: motion.east, north: motion.north, whole: false}));
    return canvas.drawn.map(({image, alpha, blend}) => ({image, alpha, blend, spots: JSON.stringify(spots(image))}));
  });
}

test("the clouds glide: every frame moves the mix on by its share of a second, and only a picture nobody sees is painted anew", () => {
  const frames = film(levels({speed: 10}), 5);
  for (const [index, [first, second]] of frames.entries()) {
    assert.ok(Math.abs(first.alpha + second.alpha - 1) < 1e-9 && second.blend === "lighter", `frame ${index}`);
    assert.notEqual(first.spots, second.spots, `frame ${index} blends towards other places`);
    if (index === 0) {
      continue;
    }
    const before = frames[index - 1];
    const weight = (places) => before.filter(({spots: seen}) => seen === places).reduce((sum, {alpha}) => sum + alpha, 0);
    for (const {spots: places, alpha} of [first, second]) {
      assert.ok(Math.abs(alpha - weight(places)) <= FRAME_S + 1e-6, `frame ${index}: a picture jumps from ${weight(places)} to ${alpha}`);
    }
  }
});

test("the picture blended in stands where the clouds are a second later", () => {
  const target = levels({speed: 10});
  const [start] = film(target, FRAME_S);
  const {canvas, brush} = paper();
  const sight = new Sight();
  brush.inks = {};
  brush.sprites = stamps();
  sight.aim(viewAt(), SIZE.width, SIZE.height);
  const {east, north} = advance(still(target, 0), 1000);
  new AirPainter().far(brush, sight, target, momentAt({t: 1, east, north}));
  assert.equal(start[1].spots, JSON.stringify(spots(canvas)));
});

test("a stronger wind always moves the clouds faster, calmly and in its own direction", () => {
  const moved = SPEEDS.map((speed) => {
    const {east, north, drift} = levels({speed, direction: 230});
    const calm = glide({east, north, drift});
    assert.ok(Math.abs(calm.east * north - calm.north * east) < 1e-9 && calm.east * east >= 0 && calm.north * north >= 0, `${speed} m/s keeps its direction`);
    return Math.hypot(calm.east, calm.north);
  });
  for (let index = 1; index < moved.length; index += 1) {
    assert.ok(moved[index] > moved[index - 1] && moved[index] < 20, `${SPEEDS[index]} m/s moves them at ${moved[index].toFixed(1)}`);
  }
});

test("without slots a stronger wind moves clouds and fog faster and calmly too, while rain and snow fall with the true wind", () => {
  for (const direction of [270, 90]) {
    const carried = SPEEDS.map((speed) => {
      const target = levels({speed, direction});
      const {shift, glided} = advance(still(target, 0), 1000);
      assert.equal(shift, target.drift);
      assert.ok(glided * target.drift >= 0, `${speed} m/s from ${direction} degrees keeps its side`);
      return Math.abs(glided);
    });
    for (let index = 1; index < carried.length; index += 1) {
      assert.ok(carried[index] > carried[index - 1] && carried[index] < 20, `${SPEEDS[index]} m/s moves them at ${carried[index].toFixed(1)}`);
    }
  }
});
