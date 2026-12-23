import {test} from "node:test";
import assert from "node:assert/strict";
import {advance, aim, levelsAt, levelsOf, palette, settle} from "../../ansible/roles/web-app-weather/files/javascript/weather.mjs";
import {THIN} from "../../ansible/roles/web-app-weather/files/javascript/sky/pane.js";
import {airPicture, airRaster, momentAt} from "../support/air.mjs";
import {STATES, WIND} from "../support/cases.mjs";
import {cosmosTones, sweep} from "../support/cosmos.mjs";
import {pixel, ratio, relative, skyRow} from "../support/raster.mjs";

const SMALL = {width: 32, height: 20};
const HILLS = 0.55;
const T = momentAt().t;
const levels = (name) => levelsOf(settle({...STATES[name], wind: WIND}), 52.5);
const pile = (target, moment) => ["far", "near"].map((name) => airRaster(airPicture(name, {levels: target, size: SMALL, moment}), SMALL).stacks);
const hillOf = (look) => look.bottom.map((value, index) => value + ([4, 6, 10][index] - value) * 0.72);

function behind(look, row) {
  return row < SMALL.height * HILLS ? null : hillOf(look);
}

function seen(look, colors, [far, near], index) {
  const row = Math.floor(index / SMALL.width);
  const sky = skyRow(look, row, SMALL.height);
  const hill = behind(look, row);
  return {bare: hill ?? sky, color: pixel(hill ?? pixel(sky, far[index], colors), near[index], colors)};
}

function shortest(look, colors, piles) {
  let worst = Infinity;
  for (const stacks of piles) {
    for (let index = 0; index < SMALL.width * SMALL.height; index += 1) {
      const {bare, color} = seen(look, colors, stacks, index);
      const least = Math.min(4.5, ratio(look.text, bare));
      const needed = look.legible === "all" && !behind(look, Math.floor(index / SMALL.width)) ? 4.5 : least;
      worst = Math.min(worst, ratio(look.text, color) - needed);
    }
  }
  return worst;
}

const piles = Object.keys(STATES).map((name) => pile(levels(name), momentAt()));

test("with the near picture over the far one and over the hills --cosmos-text keeps 4.5:1 against every drawn pixel, and never less than the bare hills give, over every cosmos sky", () => {
  let all = 0;
  for (const look of sweep(1)) {
    all += look.legible === "all" ? 1 : 0;
    const margin = shortest(look, palette(look), piles);
    assert.ok(margin >= 0, `sky ${look.top}/${look.bottom}, text ${look.text}, ${look.legible}: short by ${(-margin).toFixed(3)}`);
  }
  assert.ok(all > 150, `${all} legible skies checked`);
});

test("negative control: a near flake outside the clamp fails the legibility check", () => {
  const night = {...cosmosTones(-30), text: [255, 255, 255]};
  assert.ok(shortest(night, {...palette(night), snow: [235, 240, 250]}, piles) < 0);
});

test("the mean luminance of both pictures together changes by at most 0.1 within one second, a thunderstorm and a change of weather included", () => {
  for (const look of [cosmosTones(45), cosmosTones(1.5), cosmosTones(-30)]) {
    const colors = palette(look);
    for (const name of Object.keys(STATES)) {
      let motion = aim(null, levels(name), 0);
      const series = [];
      for (let ms = 0; ms <= 16000; ms += 250) {
        motion = advance(ms === 8000 ? aim(motion, levels(name === "thunderstorm" ? "clear" : "thunderstorm"), ms) : motion, ms);
        const stacks = pile(levelsAt(motion, ms), momentAt({t: T + ms / 1000, east: motion.east, north: motion.north}));
        const total = stacks[0].reduce((sum, _, index) => sum + relative(seen(look, colors, stacks, index).color), 0);
        series.push(total / stacks[0].length);
      }
      series.forEach((value, index) => series.slice(index + 1, index + 5).forEach((later) => assert.ok(Math.abs(later - value) <= 0.1, `${name} at ${look.stage}, ${index * 250} ms: ${value.toFixed(3)} to ${later.toFixed(3)}`)));
    }
  }
});

const STAR = [220, 224, 235];

const instants = Array.from({length: 8}, (_, index) => momentAt({t: T + index * 3.7}));
const starry = Object.keys(STATES).flatMap((name) => instants.map((moment) => pile(levels(name), moment)));

function dimmestStar(thin) {
  const look = cosmosTones(-30);
  const colors = palette(look);
  const veiled = (color, stack) => pixel(color, stack, colors).map((value, channel) => value * thin + color[channel] * (1 - thin));
  return Math.min(...starry.flatMap(([far, near]) => far.map((stack, index) => {
    const under = (color) => veiled(veiled(color, stack), near[index]);
    return ratio(under(STAR), under(skyRow(look, Math.floor(index / SMALL.width), SMALL.height)));
  })));
}

test("in explore mode a bright star at night stays readable against the sky around it, at least 4.5:1, through every weather", () => {
  assert.ok(dimmestStar(THIN) >= 4.5, `${dimmestStar(THIN).toFixed(2)}:1`);
});

test("negative control: the weather in full strength hides a star", () => {
  assert.ok(dimmestStar(1) < 4.5, `${dimmestStar(1).toFixed(2)}:1`);
});
