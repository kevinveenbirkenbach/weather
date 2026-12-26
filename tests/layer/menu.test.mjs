import {test} from "node:test";
import assert from "node:assert/strict";
import {FakeNode, open, pass} from "../support/browser.mjs";
import {answer} from "../support/replies.mjs";
import {rainyNoon} from "../support/berlin.mjs";
import {canvasIn, skyNode} from "../support/sky.mjs";
import {work} from "../support/canvas.mjs";

const ENTRY = new URL("../../ansible/roles/web-app-weather/files/javascript/weather.mjs", import.meta.url).href;
const BERLIN = {source: "https://weather.example.org", latitude: 52.52, longitude: 13.405, mode: "values"};
const COMBO = {code: "KeyW", key: "W", altKey: true, shiftKey: true};

const start = (t, options) => open(t, ENTRY, {respond: () => answer("open-meteo", rainyNoon("open-meteo")), ...options});
const isOpen = () => globalThis.weather.settings.open;

test("with menu false in data-weather neither the key, a [data-weather-open] element nor open and toggle open a panel, and key and click stay with the page", async (t) => {
  const page = await start(t, {config: {...BERLIN, menu: false}});
  assert.ok(page.layer().hasAttribute("without-menu"));
  assert.equal(page.press(COMBO).defaultPrevented, false);
  assert.equal(isOpen(), false);
  const link = new FakeNode("a");
  link.setAttribute("data-weather-open", "");
  page.document.body.append(link);
  link.click();
  assert.equal(isOpen(), false);
  globalThis.weather.open();
  assert.equal(isOpen(), false);
  globalThis.weather.toggle();
  assert.equal(isOpen(), false);
  assert.ok(!page.events.some(([name]) => name === "weather:open"));
});

test("without a menu a mode stored earlier is not read and no mode is written, and the weather still arrives", async (t) => {
  const page = await start(t, {config: {...BERLIN, menu: false}, cookie: "weather=mode=off"});
  assert.equal(globalThis.weather.settings.mode, "values");
  globalThis.weather.settings = {mode: "still"};
  assert.equal(globalThis.weather.settings.mode, "values");
  assert.deepEqual(page.document.cookieWrites, []);
  assert.equal(page.requests.length, 1);
});

test("the attribute closes an open panel, and without it the menu is back", async (t) => {
  const page = await start(t, {config: BERLIN});
  globalThis.weather.open();
  assert.ok(isOpen());
  page.layer().setAttribute("without-menu", "");
  assert.equal(isOpen(), false);
  page.layer().removeAttribute("without-menu");
  page.press(COMBO);
  assert.ok(isOpen());
});

test("without a menu the switch of the sky stops the weather too, and brings it back", async (t) => {
  const sky = skyNode();
  const page = await start(t, {config: {...BERLIN, mode: "full", menu: false}, cosmos: {settings: {explore: false}}, prepare: ({document}) => document.body.prepend(sky)});
  const drawn = () => [canvasIn(sky, "air"), ...page.layer().shadowRoot.find("canvas")].filter((canvas) => canvas && canvas.width > 0 && work(canvas) > 0).length;
  const turn = async (mode) => {
    globalThis.cosmos.settings.mode = mode;
    page.document.dispatchEvent(new Event("cosmos:change"));
    await pass(t, 3000);
  };
  await turn("full");
  assert.equal(drawn(), 1);
  for (const mode of ["off", "colors"]) {
    await turn(mode);
    assert.equal(drawn(), 0, mode);
  }
  await turn("full");
  assert.equal(drawn(), 1);
});
