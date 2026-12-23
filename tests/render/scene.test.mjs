import {test} from "node:test";
import assert from "node:assert/strict";
import * as weather from "../../ansible/roles/web-app-weather/files/javascript/weather.mjs";
import {cosmosTones, sweep} from "../support/cosmos.mjs";
import {wholePicture} from "../support/paper.mjs";
import {meanLuminance, picture, pixel, rasterize, ratio, skyRow} from "../support/raster.mjs";

const SMALL = {width: 48, height: 27};
const WIDE = {width: 1000, height: 600};
const BERLIN = 52.5;
const SYDNEY = -33.9;
const WIND = {speed: 6, gust: 9, direction: 250};
const T = 1796817600;
const TAGS = {cloud: "cloud", fog: "fog", rain: "rain", snow: "snow", glow: "glow"};
const STATES = {
  clear: {condition: "clear", cloud: 0},
  cloudy: {condition: "cloudy", cloud: 0.9},
  fog: {condition: "fog", cloud: 0.3, fog: 0.9},
  rain: {condition: "rain", cloud: 1, rain: 2.5},
  snow: {condition: "snow", cloud: 1, snow: 1.2},
  thunderstorm: {condition: "thunderstorm", cloud: 1, rain: 6, thunder: true},
};
const NAMES = Object.keys(STATES);
const NOON = cosmosTones(45);
const DUSK = cosmosTones(1.5);
const NIGHT = cosmosTones(-30);

const levels = (name) => weather.levelsOf(weather.settle({...STATES[name], wind: WIND}), BERLIN);
const frame = (target, shift, t) => rasterize(wholePicture(target, TAGS, SMALL, shift, t), SMALL.width, SMALL.height);
const strictFor = (look) => look.legible === "all";

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function screenEast(latitude) {
  return latitude >= 0 ? -1 : 1;
}

function driftSign(target, layer) {
  const before = weather.still(target, 0);
  const after = weather.advance(before, 1000);
  const pick = (commands) => commands.filter((command) => command.color === layer).map((command) => ("x" in command ? command.x : command.x1));
  const from = pick(wholePicture(target, TAGS, WIDE, before.shift, 100));
  const to = pick(wholePicture(target, TAGS, WIDE, after.shift, 101));
  const moved = from.map((x, index) => to[index] - x).filter((dx) => Math.abs(dx) < WIDE.width / 4);
  return Math.sign(Math.round(median(moved) * 100) / 100);
}

function driftsEast(wind, latitude) {
  const target = weather.levelsOf(weather.settle({condition: "snow", cloud: 1, rain: 2, snow: 1, wind}), latitude);
  return ["cloud", "rain", "snow"].every((layer) => driftSign(target, layer) === screenEast(latitude));
}

function uniqueStacks(...rasters) {
  const seen = new Map();
  for (const raster of rasters) {
    raster.stacks.forEach((stack, index) => {
      if (stack.length) {
        const row = Math.floor(index / raster.width);
        seen.set(`${row}|${JSON.stringify(stack)}`, {row, stack});
      }
    });
  }
  return [...seen.values()];
}

function legibility(look, colors, stacks, height, strict) {
  let worst = Infinity;
  for (const {row, stack} of stacks) {
    const sky = skyRow(look, row, height);
    const needed = strict ? 4.5 : Math.min(4.5, ratio(look.text, sky));
    worst = Math.min(worst, ratio(look.text, pixel(sky, stack, colors)) - needed);
  }
  return worst;
}

function seededSkies(count) {
  let seed = 7;
  const next = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) % 256;
  };
  return Array.from({length: count}, () => {
    const top = [next(), next(), next()];
    const bottom = [next(), next(), next()];
    const tones = [[0, 0, 0], [255, 255, 255]].map((text) => ({text, worst: Math.min(ratio(text, top), ratio(text, bottom))}));
    const best = tones.sort((a, b) => b.worst - a.worst)[0];
    return {top, bottom, text: best.text, stage: next() > 128 ? "day" : "night", legible: best.worst >= 4.5 ? "all" : "top"};
  });
}

test("each condition draws a picture that differs from clear at noon and at night", () => {
  for (const look of [NOON, NIGHT]) {
    const colors = weather.palette(look);
    const clear = picture(frame(levels("clear"), 0, T), look, colors);
    for (const name of NAMES.filter((name) => name !== "clear")) {
      const drawn = picture(frame(levels(name), 0, T), look, colors);
      const changed = drawn.filter((color, index) => color.some((value, channel) => value !== clear[index][channel])).length;
      assert.ok(changed >= drawn.length * 0.02, `${name} at ${look.stage}: ${changed} of ${drawn.length} pixels differ`);
    }
  }
});

test("clouds, rain and snow drift where the wind blows to: a wind from the west moves them to the east", () => {
  assert.ok(driftsEast({speed: 8, gust: 8, direction: 270}, BERLIN), "west wind north of the equator");
  assert.ok(driftsEast({speed: 8, gust: 8, direction: 270}, SYDNEY), "west wind south of the equator");
  assert.ok(driftsEast({speed: 8, gust: 8, direction: 240}, BERLIN), "south-west wind");
  const fromEast = weather.levelsOf(weather.settle({condition: "snow", cloud: 1, rain: 2, snow: 1, wind: {speed: 8, gust: 8, direction: 90}}), BERLIN);
  assert.ok(["cloud", "rain", "snow"].every((layer) => driftSign(fromEast, layer) === -screenEast(BERLIN)), "east wind moves them west");
  const fromNorth = weather.levelsOf(weather.settle({condition: "cloudy", cloud: 1, wind: {speed: 8, gust: 8, direction: 0}}), BERLIN);
  assert.equal(driftSign(fromNorth, "cloud"), 0, "a north wind moves them away from a viewer facing south");
});

test("negative control: a swapped wind direction fails the drift check", () => {
  assert.equal(driftsEast({speed: 8, gust: 8, direction: (270 + 180) % 360}, BERLIN), false);
  assert.equal(driftsEast({speed: 8, gust: 8, direction: (270 + 180) % 360}, SYDNEY), false);
});

test("the mean luminance of the canvas changes by at most 0.1 within one second at 10 frames a second, thunderstorm and weather changes included", () => {
  for (const look of [NOON, DUSK, NIGHT]) {
    const colors = weather.palette(look);
    for (const name of NAMES) {
      const next = name === "thunderstorm" ? "clear" : "thunderstorm";
      let motion = weather.aim(null, levels(name), 0);
      const series = [];
      for (let ms = 0; ms <= 26000; ms += 100) {
        if (ms === 13000) {
          motion = weather.aim(motion, levels(next), ms);
        }
        motion = weather.advance(motion, ms);
        series.push([ms, meanLuminance(frame(weather.levelsAt(motion, ms), motion.shift, T + ms / 1000), look, colors)]);
      }
      for (const [index, [start, value]] of series.entries()) {
        for (const [time, other] of series.slice(index + 1)) {
          if (time - start >= 1000) {
            break;
          }
          assert.ok(Math.abs(other - value) <= 0.1, `${name} then ${next} at ${look.stage}, ${start} to ${time} ms: ${value.toFixed(4)} to ${other.toFixed(4)}`);
        }
      }
    }
  }
});

test("for every condition over every cosmos sky (sun altitude -90° to 90° in 0.1° steps, so every minute of a day at 0° N 0° E, 52.5° N 13.4° E and 69.6° N 18.9° E), --cosmos-text keeps 4.5:1 against every drawn pixel while data-cosmos-legible is all", () => {
  const stacks = uniqueStacks(...NAMES.flatMap((name) => [T, T + 4.5].map((t) => frame(levels(name), 37, t))));
  let all = 0;
  for (const look of sweep(0.1)) {
    all += look.legible === "all" ? 1 : 0;
    const margin = legibility(look, weather.palette(look), stacks, SMALL.height, strictFor(look));
    assert.ok(margin >= 0, `sky ${look.top}/${look.bottom}, text ${look.text}, ${look.legible}: short by ${(-margin).toFixed(3)}`);
  }
  assert.ok(all > 1500, `${all} legible skies checked`);
});

test("over any sky no drawn pixel lowers the contrast of the text below 4.5:1 or below the bare sky's", () => {
  const stacks = uniqueStacks(...NAMES.map((name) => frame(levels(name), 11, T + 2)));
  for (const look of seededSkies(1500)) {
    const margin = legibility(look, weather.palette(look), stacks, SMALL.height, false);
    assert.ok(margin >= 0, `sky ${look.top}/${look.bottom}, text ${look.text}, ${look.legible}: short by ${(-margin).toFixed(3)}`);
  }
});

test("negative control: a cloud colour outside the clamp fails the legibility check", () => {
  const stacks = uniqueStacks(frame(levels("cloudy"), 0, T));
  assert.ok(legibility(NIGHT, {...weather.palette(NIGHT), cloud: [200, 205, 215]}, stacks, SMALL.height, strictFor(NIGHT)) < 0);
  assert.ok(legibility(NOON, {...weather.palette(NOON), cloud: [70, 78, 92]}, stacks, SMALL.height, strictFor(NOON)) < 0);
});
