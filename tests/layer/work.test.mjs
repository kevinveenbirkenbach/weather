import {test} from "node:test";
import assert from "node:assert/strict";
import {open, pass} from "../support/browser.mjs";
import {rainyNoon} from "../support/berlin.mjs";
import {FRAME_CALLS} from "../support/canvas.mjs";
import {answer} from "../support/replies.mjs";
import {canvasIn, skyNode, turnTo} from "../support/sky.mjs";

const ENTRY = new URL("../../ansible/roles/web-app-weather/files/javascript/weather.mjs", import.meta.url).href;
const BERLIN = {source: "https://weather.example.org", latitude: 52.52, longitude: 13.405, cookieDomain: "example.org"};
const SETTLED = 20000;

async function rainy(t, change, options = {}) {
  const sky = skyNode();
  const body = rainyNoon("open-meteo");
  Object.assign(body.current, change);
  const page = await open(t, ENTRY, {config: BERLIN, respond: () => answer("open-meteo", body), prepare: (made) => made.document.body.prepend(sky), ...options});
  await pass(t, SETTLED);
  return {page, sky, canvases: ["air", "near"].map((slot) => canvasIn(sky, slot))};
}

const total = (canvases, names) => canvases.reduce((sum, {calls}) => sum + names.reduce((part, name) => part + (calls[name] ?? 0), 0), 0);
const drops = (canvases) => canvases.reduce((sum, {drawn}) => sum + drawn.filter(({shape}) => shape === "stroke").reduce((part, {path}) => part + path.length, 0), 0);

async function turnFor(t, {page, sky}, steps, wait) {
  for (let step = 1; step <= steps; step += 1) {
    turnTo(page, sky, {azimuth: (sky.view.azimuth + 1) % 360});
    await pass(t, wait);
  }
}

test("both pictures together hold at most half the pixels of the window, an eighth while nothing falls", async (t) => {
  for (const [change, share] of [[{rain: 2}, 0.5], [{weather_code: 3, cloud_cover: 90, rain: 0}, 0.125], [{weather_code: 45, cloud_cover: 90, rain: 0, visibility: 200}, 0.125]]) {
    const {page, canvases} = await rainy(t, change);
    const pixels = canvases.reduce((sum, {width, height}) => sum + width * height, 0);
    assert.ok(pixels > 0 && pixels <= page.window.innerWidth * page.window.innerHeight * share * 1.01, `${pixels} pixels`);
    t.mock.timers.reset();
  }
});

test("a frame makes no canvas, no gradient and few drawing calls, at rest and while turning", async (t) => {
  const world = await rainy(t, {rain: 2});
  const {page, canvases} = world;
  const run = async (move) => {
    const [made, calls, gradients, frames] = [page.made.length, total(canvases, FRAME_CALLS), total(canvases, ["gradient"]), canvases[0].frames.length];
    await move();
    const drawn = canvases[0].frames.length - frames;
    assert.ok(drawn >= 50, `${drawn} frames`);
    assert.equal(page.made.length, made);
    assert.equal(total(canvases, ["gradient"]), gradients);
    const each = (total(canvases, FRAME_CALLS) - calls) / drawn;
    assert.ok(each <= 45, `${each.toFixed(1)} drawing calls per frame`);
  };
  await run(() => pass(t, 6000));
  await run(() => turnFor(t, world, 60, 16));
});

test("a device whose frames take too long gets fewer drops while the visitor turns, and all of them back later", async (t) => {
  const world = await rainy(t, {rain: 2});
  const {page, canvases} = world;
  await turnFor(t, world, 5, 16);
  const many = drops(canvases);
  page.frameMs = 90;
  await turnFor(t, world, 60, 90);
  const few = drops(canvases);
  assert.ok(few > 0 && few < many * 0.6, `${many} then ${few} drops`);
  page.frameMs = 16;
  await pass(t, 300000);
  assert.ok(drops(canvases) > few * 1.5, `${few} then ${drops(canvases)} drops`);
});

test("slow steps of the visitor alone cost no drop", async (t) => {
  const world = await rainy(t, {rain: 2});
  await turnFor(t, world, 5, 16);
  const many = drops(world.canvases);
  await turnFor(t, world, 40, 90);
  assert.ok(drops(world.canvases) > many * 0.8, `${many} then ${drops(world.canvases)} drops`);
});

test("a still picture has all its drops after the slowest turn", async (t) => {
  const world = await rainy(t, {rain: 2}, {reduced: true});
  const {page, canvases} = world;
  const before = drops(canvases);
  page.frameMs = 90;
  await turnFor(t, world, 360, 90);
  assert.ok(before > 0);
  assert.equal(drops(canvases), before);
});
