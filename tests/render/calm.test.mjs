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

function framesUntilAll(calm, took) {
  let frames = 0;
  while (calm.share < 1 && frames < 100000) {
    calm.note(took(frames), BUDGET);
    frames += 1;
  }
  return frames;
}

function fallen(times) {
  const calm = new Calm();
  for (let fall = 0; fall < times; fall += 1) {
    after(calm, 4, 80);
    after(calm, 20, 20);
    framesUntilAll(calm, () => 5);
  }
  after(calm, 4, 80);
  after(calm, 20, 20);
  return calm;
}

test("the drops come back after a long run of quick frames, later after each fall", () => {
  const [first, second] = [0, 1].map((times) => framesUntilAll(fallen(times), () => 5));
  assert.ok(first > 100 && second > first && second < 100000, `${first} then ${second} frames`);
});

test("the drops come back on a device that just keeps the budget or is late now and then", () => {
  for (const took of [() => BUDGET * 0.9, (frame) => (frame % 40 === 0 ? 80 : 10)]) {
    const frames = framesUntilAll(fallen(0), took);
    assert.ok(frames < 1000, `${frames} frames`);
  }
});

test("many falls on a page that stays open for long never keep the drops away for good", () => {
  const frames = framesUntilAll(fallen(30), () => 5);
  assert.ok(frames < 1500, `${frames} frames`);
});
