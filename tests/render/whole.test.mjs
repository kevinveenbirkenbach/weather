import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {levelsOf, palette, settle} from "../../ansible/roles/web-app-weather/files/javascript/weather.mjs";
import {css} from "../../ansible/roles/web-app-weather/files/javascript/render/paint.js";
import {scene} from "../../ansible/roles/web-app-weather/files/javascript/render/scene.js";
import {MOMENTS, SIZES, STATES, WIND} from "../support/cases.mjs";
import {paper} from "../support/paper.mjs";

const RECORDED = JSON.parse(readFileSync(new URL("../fixtures/whole-picture.json", import.meta.url), "utf8"));
const LOOK = {top: [20, 40, 90], bottom: [160, 190, 220], text: [0, 0, 0], stage: "day"};

function digests(name, change = {}) {
  const inks = Object.fromEntries(Object.entries(palette(LOOK)).map(([ink, color]) => [ink, css(color)]));
  const levels = {...levelsOf(settle({...STATES[name], wind: WIND}), 52.5), ...change};
  return SIZES.flatMap((size) => MOMENTS.map((moment) => {
    const {canvas, brush} = paper();
    brush.clear(size.width, size.height);
    scene(brush, levels, inks, size, moment);
    brush.done();
    return createHash("sha256").update(JSON.stringify(canvas.drawn)).digest("hex");
  }));
}

test("without the slots of cosmos every canvas call of the picture is the call the library made before it knew them", () => {
  for (const name of Object.keys(STATES)) {
    assert.deepEqual(digests(name), RECORDED[name], name);
  }
});

test("negative control: one more cloud changes the recorded calls", () => {
  assert.notDeepEqual(digests("cloudy", {cloud: 1}), RECORDED.cloudy);
});
