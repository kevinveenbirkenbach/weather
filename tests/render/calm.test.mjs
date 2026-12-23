import {test} from "node:test";
import assert from "node:assert/strict";
import {Calm} from "../../ansible/roles/web-app-weather/files/javascript/render/calm.js";

const BUDGET = 25;

function after(calm, frames, took) {
  for (let frame = 0; frame < frames; frame += 1) {
    calm.note(took, BUDGET);
  }
  return calm.share;
}

test("frames within the budget keep every drop, one slow frame alone too", () => {
  const calm = new Calm();
  assert.equal(after(calm, 100, 10), 1);
  calm.note(200, BUDGET);
  assert.equal(after(calm, 100, 10), 1);
});

test("frames that take too long leave fewer drops, step by step and never none", () => {
  const calm = new Calm();
  let before = 1;
  for (let frame = 0; frame < 200; frame += 1) {
    calm.note(80, BUDGET);
    assert.ok(calm.share <= before && before - calm.share <= 0.051, `${before} to ${calm.share}`);
    before = calm.share;
  }
  assert.ok(calm.share < 0.3 && calm.share > 0);
});

test("the drops come back after a long run of quick frames, later after each fall", () => {
  const calm = new Calm();
  const quick = () => {
    let frames = 0;
    while (calm.share < 1 && frames < 100000) {
      calm.note(5, BUDGET);
      frames += 1;
    }
    return frames;
  };
  after(calm, 4, 80);
  after(calm, 40, 20);
  const first = quick();
  after(calm, 4, 80);
  after(calm, 40, 20);
  const second = quick();
  assert.ok(first > 100 && second > first && second < 100000, `${first} then ${second} frames`);
});
