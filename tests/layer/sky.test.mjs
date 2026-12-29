import {test} from "node:test";
import assert from "node:assert/strict";
import {MINUTE, open, pass} from "../support/browser.mjs";
import {rainyNoon} from "../support/berlin.mjs";
import {answer} from "../support/replies.mjs";
import {REST, canvasIn, paneIn, reduceMotion, skyNode, turnTo} from "../support/sky.mjs";
import {work} from "../support/canvas.mjs";

const ENTRY = new URL("../../ansible/roles/web-app-weather/files/javascript/weather.mjs", import.meta.url).href;
const BERLIN = {source: "https://weather.example.org", latitude: 52.52, longitude: 13.405, cookieDomain: "example.org"};
const CLOUDY = {weather_code: 3, cloud_cover: 90, rain: 0};

const reply = (change) => {
  const body = rainyNoon("open-meteo");
  Object.assign(body.current, change);
  return () => answer("open-meteo", body);
};

async function start(t, sky, {change = {}, ...options} = {}) {
  return open(t, ENTRY, {config: BERLIN, respond: reply(change), cosmos: {settings: {explore: false}}, prepare: (page) => sky && page.document.body.prepend(sky), ...options});
}

const tell = (page, settings) => {
  Object.assign(globalThis.cosmos.settings, settings);
  page.document.dispatchEvent(new Event("cosmos:change"));
};
const explore = (page, on) => tell(page, {explore: on});

const spots = (canvas) => canvas.drawn.filter(({shape}) => shape === "drawImage").map(({matrix}) => [matrix[4], matrix[5]]);
const streaks = (canvas) => canvas.drawn.filter(({shape}) => shape === "stroke").reduce((sum, {path}) => sum + path.length, 0);
const inLayer = (page) => page.layer().shadowRoot.find("canvas");
const drawnIn = (canvas) => canvas.width > 0 && work(canvas) > 0;

test("a sky that offers the slots gets the far picture between stars and ground and the near one in front of the ground", async (t) => {
  const sky = skyNode();
  const page = await start(t, sky);
  await pass(t, 20000);
  const [far, near] = [streaks(canvasIn(sky, "air")), streaks(canvasIn(sky, "near"))];
  assert.ok(near > 0 && far > near, `${far} drops behind the ground, ${near} in front of it`);
  assert.ok(spots(canvasIn(sky, "air")).length > 0);
  assert.deepEqual(inLayer(page), []);
  assert.deepEqual(page.errors, []);
});

test("a sky without the slots leaves the whole picture in weather's own layer", async (t) => {
  for (const facts of [{}, {slots: ["air"]}, {slots: "air ground near"}]) {
    const sky = skyNode(facts);
    const page = await start(t, sky);
    await pass(t, 3000);
    assert.equal(sky.children.length, 0);
    const [whole, ...more] = inLayer(page).filter(drawnIn);
    assert.deepEqual([whole.width, whole.height, more.length], [page.window.innerWidth, page.window.innerHeight, 0]);
    t.mock.timers.reset();
  }
});

test("a cosmos that shows no sky leaves the picture in weather's own layer, and gets it when it shows the sky again", async (t) => {
  for (const mode of ["colors", "off"]) {
    const sky = skyNode();
    const page = await start(t, sky);
    await pass(t, 1000);
    assert.ok(drawnIn(canvasIn(sky, "air")));
    tell(page, {mode});
    await pass(t, 1000);
    assert.equal(sky.children.length, 0);
    assert.equal(inLayer(page).filter(drawnIn).length, 1);
    tell(page, {explore: true});
    await pass(t, 1000);
    assert.ok(drawnIn(canvasIn(sky, "air")), `explored from the mode ${mode}`);
    tell(page, {explore: false});
    assert.equal(sky.children.length, 0);
    tell(page, {mode: "full"});
    await pass(t, 1000);
    assert.ok(drawnIn(canvasIn(sky, "air")));
    assert.deepEqual(inLayer(page), []);
    t.mock.timers.reset();
  }
});

test("a cosmos that turns its sky off without telling anybody still gives the picture back to weather's own layer", async (t) => {
  const sky = skyNode();
  const page = await start(t, sky);
  const turn = (mode) => {
    globalThis.cosmos.settings.mode = mode;
    sky.setAttribute("data-mode", mode);
  };
  for (const [mode, inSky] of [["full", 2], ["colors", 0], ["full", 2]]) {
    turn(mode);
    await pass(t, 1000);
    assert.equal(sky.children.length, inSky, mode);
  }
  const refreshes = () => page.document.documentElement.mutations.filter((name) => name === "data-weather-mode").length;
  const before = refreshes();
  turn("full");
  await pass(t, 0);
  assert.equal(refreshes(), before, "the same mode once more asks for no refresh");
});

test("a page that covers the sky shows the weather while the visitor explores the sky in front of it", async (t) => {
  const sky = skyNode();
  const page = await start(t, sky);
  page.surfaces.body.backgroundColor = "rgb(255, 255, 255)";
  tell(page, {explore: true});
  await pass(t, 1000);
  assert.ok(drawnIn(canvasIn(sky, "air")));
  tell(page, {explore: false});
  assert.equal(sky.children.length, 0);
});

test("clouds alone need no near picture", async (t) => {
  const sky = skyNode();
  await start(t, sky, {change: CLOUDY});
  await pass(t, 3000);
  assert.ok(drawnIn(canvasIn(sky, "air")));
  assert.equal(canvasIn(sky, "near").width * canvasIn(sky, "near").height, 0);
});

test("clouds that dissolve into a clear sky leave no picture behind when the frames end", async (t) => {
  const sky = skyNode();
  const weather = {...CLOUDY};
  const page = await start(t, sky, {respond: () => reply(weather)()});
  await pass(t, 3000);
  const air = canvasIn(sky, "air");
  assert.ok(air.drawn.some(({shape}) => shape === "drawImage"));
  Object.assign(weather, {weather_code: 0, cloud_cover: 0});
  page.layer().setAttribute("longitude", "6.96");
  page.layer().setAttribute("latitude", "50.94");
  await pass(t, 30000);
  const frames = air.frames.length;
  await pass(t, 3000);
  assert.equal(air.frames.length, frames, "a clear sky at rest paints nothing");
  assert.deepEqual(air.drawn.filter(({shape}) => shape === "drawImage"), []);
});

test("a sky that comes later, is replaced or is removed takes the pictures with it, and the rain goes on", async (t) => {
  const page = await start(t, null);
  await pass(t, 2000);
  assert.equal(inLayer(page).filter(drawnIn).length, 1);
  const first = skyNode();
  page.document.body.prepend(first);
  await pass(t, 1000);
  assert.ok(drawnIn(canvasIn(first, "air")) && drawnIn(canvasIn(first, "near")));
  assert.deepEqual(inLayer(page), []);
  const second = skyNode();
  first.after(second);
  first.remove();
  await pass(t, 1000);
  assert.ok(drawnIn(canvasIn(second, "air")) && drawnIn(canvasIn(second, "near")));
  assert.equal(first.children.length, 0);
  second.remove();
  await pass(t, 1000);
  const [far] = inLayer(page);
  const frames = far.frames.length;
  await pass(t, 1000);
  assert.ok(far.frames.length > frames);
  assert.equal(page.requests.length, 1);
  assert.deepEqual(page.errors, []);
});

test("a sky whose element is defined after the weather gets the pictures as soon as it offers the slots", async (t) => {
  const sky = skyNode({});
  const page = await start(t, sky);
  await pass(t, 1000);
  assert.equal(sky.children.length, 0);
  Object.assign(sky, {slots: ["air", "ground", "near"], view: {azimuth: 180, altitude: 0, fov: 180, horizon: 0.86}});
  globalThis.customElements.define("cosmos-sky", class {});
  await pass(t, 1000);
  assert.ok(drawnIn(canvasIn(sky, "air")));
  assert.deepEqual(inLayer(page), []);
});

test("a sky that loses what lies in it gets the pictures again", async (t) => {
  const sky = skyNode();
  await start(t, sky);
  await pass(t, 1000);
  sky.replaceChildren();
  await pass(t, 1000);
  assert.ok(drawnIn(canvasIn(sky, "air")) && drawnIn(canvasIn(sky, "near")));
});

test("a layer that is taken away takes its pictures out of the sky, and the one mounted in its place hangs two of its own", async (t) => {
  const sky = skyNode();
  const page = await start(t, sky);
  await pass(t, 1000);
  const [layer, panes] = [page.layer(), [...sky.children]];
  layer.remove();
  assert.equal(sky.children.length, 0);
  await pass(t, 2000);
  assert.notEqual(page.layer(), layer);
  assert.equal(sky.children.length, 2);
  assert.ok(panes.every((pane) => !sky.children.includes(pane)));
});

test("after a new window size a layer that is taken away stays away, and weather that is switched off stays off", async (t) => {
  for (const [change, reduced] of [[{weather_code: 0, cloud_cover: 6, rain: 0}, false], [{rain: 2}, true]]) {
    for (const [end, left] of [[(page) => page.layer().remove(), 2], [() => (globalThis.weather.settings = {mode: "off"}), 0]]) {
      const sky = skyNode();
      const page = await start(t, sky, {change, reduced});
      await pass(t, MINUTE / 2);
      page.window.innerWidth -= 100;
      page.window.dispatchEvent(new Event("resize"));
      await pass(t, 1000);
      const layer = page.layer();
      end(page);
      await pass(t, 2000);
      const [paints, condition] = [layer.paints, page.document.documentElement.getAttribute("data-weather-condition")];
      await pass(t, 3 * MINUTE);
      assert.equal(sky.children.length, left);
      assert.equal(layer.paints, paints);
      assert.equal(page.document.documentElement.getAttribute("data-weather-condition"), condition);
      t.mock.timers.reset();
    }
  }
});

test("without the slots the next frame of the rain already has the new colours of cosmos", async (t) => {
  const page = await start(t, skyNode({}), {look: {"--cosmos-sky-top": "#3a78c2", "--cosmos-sky-bottom": "#a8cdee", "--cosmos-text": "#000000", "--cosmos-stage": "day"}});
  await pass(t, 20050);
  const canvas = inLayer(page).find(drawnIn);
  const inks = () => canvas.drawn.map(({color}) => String(color)).join();
  await pass(t, 100);
  const before = inks();
  Object.assign(page.look, {"--cosmos-sky-top": "#101010", "--cosmos-sky-bottom": "#202020", "--cosmos-text": "#ffffff"});
  await pass(t, 100);
  const after = inks();
  assert.notEqual(after, before);
  await pass(t, 2000);
  assert.deepEqual(new Set(inks().split("rgb")), new Set(after.split("rgb")));
});

test("weather that is switched off or covered leaves nothing in the sky", async (t) => {
  for (const leave of [
    () => (globalThis.weather.settings = {mode: "off"}),
    () => (globalThis.weather.settings = {mode: "values"}),
    (page) => {
      page.surfaces.body.backgroundColor = "rgb(255, 255, 255)";
      globalThis.weather.refresh();
    },
  ]) {
    const sky = skyNode();
    const page = await start(t, sky);
    await pass(t, 1000);
    assert.equal(sky.children.length, 2);
    leave(page);
    await pass(t, 1000);
    turnTo(page, sky, {azimuth: 200});
    assert.equal(sky.children.length, 0);
    await pass(t, 20 * MINUTE);
    assert.equal(sky.children.length, 0);
    t.mock.timers.reset();
  }
});

test("explore mode keeps the weather while the sky tells its view, but thin", async (t) => {
  const sky = skyNode();
  const page = await start(t, sky);
  await pass(t, 1000);
  const canvas = canvasIn(sky, "air");
  explore(page, true);
  const frames = canvas.frames.length;
  await pass(t, 2000);
  assert.ok(canvas.frames.length > frames);
  assert.notEqual(page.layer().style.opacity, "0");
  for (const slot of ["air", "near"]) {
    assert.ok(paneIn(sky, slot).hasAttribute("data-thin"));
    assert.equal(paneIn(sky, slot).hasAttribute("data-gone"), false);
  }
  explore(page, false);
  assert.equal(paneIn(sky, "air").hasAttribute("data-thin"), false);
});

test("slots without a view fade out in explore mode and draw nothing there", async (t) => {
  const sky = skyNode({slots: ["air", "ground", "near"]});
  const page = await start(t, sky);
  await pass(t, 1000);
  const canvas = canvasIn(sky, "air");
  explore(page, true);
  const frames = canvas.frames.length;
  await pass(t, 5000);
  assert.equal(canvas.frames.length, frames);
  assert.equal(page.layer().style.opacity, "0");
  assert.ok(["air", "near"].every((slot) => paneIn(sky, slot).hasAttribute("data-gone")));
  explore(page, false);
  await pass(t, 1000);
  assert.ok(canvas.frames.length > frames);
});

test("a view that is told for the first time in explore mode brings the weather back", async (t) => {
  const sky = skyNode({slots: ["air", "ground", "near"], view: {azimuth: 180}});
  const page = await start(t, sky);
  await pass(t, 1000);
  explore(page, true);
  assert.ok(paneIn(sky, "air").hasAttribute("data-gone"));
  const frames = canvasIn(sky, "air").frames.length;
  turnTo(page, sky, REST);
  await pass(t, 1000);
  assert.ok(canvasIn(sky, "air").frames.length > frames);
  assert.notEqual(page.layer().style.opacity, "0");
  assert.equal(paneIn(sky, "air").hasAttribute("data-gone"), false);
});

test("reduced motion that is switched on in the rain stops the frames at once, in the sky and in the layer, and the rain goes on when it is switched off", async (t) => {
  for (const sky of [skyNode(), skyNode({})]) {
    const page = await start(t, sky);
    await pass(t, 20000);
    const canvas = canvasIn(sky, "air") ?? inLayer(page).find(drawnIn);
    reduceMotion(page, true);
    await pass(t, 1000);
    const frames = canvas.frames.length;
    await pass(t, 10 * MINUTE);
    assert.equal(canvas.frames.length, frames);
    reduceMotion(page, false);
    await pass(t, 1000);
    assert.ok(canvas.frames.length > frames);
    t.mock.timers.reset();
  }
});

test("a still picture keeps its clouds in place through a long turn", async (t) => {
  const sky = skyNode();
  const page = await start(t, sky, {reduced: true, change: {...CLOUDY, wind_speed_10m: 40}});
  await pass(t, 20000);
  const canvas = canvasIn(sky, "air");
  const clouds = spots(canvas);
  assert.ok(clouds.length > 0);
  for (let step = 1; step <= 20; step += 1) {
    turnTo(page, sky, {azimuth: 180 + step});
    await pass(t, 1000);
  }
  turnTo(page, sky, REST);
  assert.deepEqual(spots(canvas), clouds);
});

test("a picture that is made still in full rain stays as it is through a turn, with its clouds and its drops", async (t) => {
  const sky = skyNode();
  const page = await start(t, sky);
  await pass(t, 30000);
  const canvas = canvasIn(sky, "near");
  const seen = () => JSON.stringify([spots(canvasIn(sky, "air")), canvas.drawn]);
  turnTo(page, sky, {azimuth: 181});
  turnTo(page, sky, REST);
  const before = seen();
  reduceMotion(page, true);
  await pass(t, 2 * MINUTE);
  turnTo(page, sky, {azimuth: 200});
  await pass(t, 5000);
  turnTo(page, sky, REST);
  assert.equal(seen(), before);
});

test("a window without any size draws nothing and does no harm, and the rain is back with the size", async (t) => {
  const sky = skyNode();
  const page = await start(t, sky);
  await pass(t, 2000);
  const {innerWidth, innerHeight} = page.window;
  Object.assign(page.window, {innerWidth: 0, innerHeight: 0});
  await pass(t, 2000);
  Object.assign(page.window, {innerWidth, innerHeight});
  const frames = canvasIn(sky, "air").frames.length;
  await pass(t, 1000);
  assert.ok(canvasIn(sky, "air").frames.length > frames);
  assert.deepEqual(page.errors, []);
});

test("while the visitor turns the sky the weather follows each told view once and draws nothing in between", async (t) => {
  const sky = skyNode();
  const page = await start(t, sky);
  await pass(t, 20000);
  const canvas = canvasIn(sky, "air");
  const frames = canvas.frames.length;
  for (let step = 1; step <= 60; step += 1) {
    turnTo(page, sky, {azimuth: 180 + step});
    turnTo(page, sky, {azimuth: 180 + step});
    await pass(t, 16);
  }
  assert.equal(canvas.frames.length - frames, 60);
  await pass(t, 1000);
  const after = canvas.frames.length - frames - 60;
  assert.ok(after > 0 && after <= 25, `${after} frames in the second after the turn`);
});

test("a hand that trembles costs no frame, a slow turn is followed, and an explored sky is followed exactly", async (t) => {
  const sky = skyNode({slots: ["air", "ground", "near"], view: {azimuth: 180, altitude: 10, fov: 60, horizon: 0.5 + 10 / 60}});
  const page = await start(t, sky, {reduced: true});
  await pass(t, 20000);
  const canvas = canvasIn(sky, "air");
  const look = (azimuth, altitude) => turnTo(page, sky, {azimuth, altitude, horizon: 0.5 + altitude / 60});
  const tremble = async (middle) => {
    look(middle, 10);
    await pass(t, 16);
    const still = canvas.frames.length;
    for (let step = 0; step < 60; step += 1) {
      look((middle + 360 + (step % 2 ? 0.1 : -0.1)) % 360, 10 + (step % 3 ? 0.1 : -0.1));
      await pass(t, 16);
    }
    assert.equal(canvas.frames.length, still, `a hand held towards ${middle} degrees`);
  };
  await tremble(0);
  await tremble(180);
  const frames = canvas.frames.length;
  for (let step = 1; step <= 60; step += 1) {
    look(180 + step / 10, 10);
    await pass(t, 16);
  }
  const followed = canvas.frames.length - frames;
  assert.ok(followed >= 10 && followed <= 20, `${followed} frames for a turn of 6 degrees`);
  explore(page, true);
  await pass(t, 1000);
  const before = canvas.frames.length;
  for (let step = 1; step <= 10; step += 1) {
    look(186 + step / 10, 10);
    await pass(t, 16);
  }
  assert.equal(canvas.frames.length - before, 10);
});

test("a still picture and a clear sky follow the turned view without a frame of their own", async (t) => {
  for (const options of [{reduced: true}, {change: {weather_code: 0, cloud_cover: 6, rain: 0}}]) {
    const sky = skyNode();
    const page = await start(t, sky, options);
    await pass(t, 20000);
    const canvas = canvasIn(sky, "air");
    const frames = canvas.frames.length;
    await pass(t, 10 * MINUTE);
    assert.equal(canvas.frames.length, frames);
    turnTo(page, sky, {azimuth: 200});
    assert.equal(canvas.frames.length, frames + 1);
    await pass(t, 5 * MINUTE - 20000);
    assert.ok(canvas.frames.length <= frames + 1);
    t.mock.timers.reset();
  }
});

test("a hidden page draws no frame, also when its sky turns", async (t) => {
  const sky = skyNode();
  const page = await start(t, sky);
  await pass(t, 2000);
  const canvas = canvasIn(sky, "air");
  const frames = canvas.frames.length;
  page.document.visibilityState = "hidden";
  page.document.dispatchEvent(new Event("visibilitychange"));
  for (let step = 0; step < 30; step += 1) {
    turnTo(page, sky, {azimuth: 180 + step});
    await pass(t, 1000);
  }
  assert.equal(canvas.frames.length, frames);
});
