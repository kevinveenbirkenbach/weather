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
const changes = (page) => page.events.filter(([name]) => name === "weather:change").length;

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

test("without a menu no request leaves while the sky is switched off, and one leaves when it is back", async (t) => {
  const page = await start(t, {config: {...BERLIN, mode: "full", menu: false}, cosmos: {settings: {explore: false, mode: "full"}}});
  const turn = (mode) => {
    globalThis.cosmos.settings.mode = mode;
    page.document.dispatchEvent(new Event("cosmos:change"));
    return pass(t, 40 * 60_000);
  };
  for (const mode of ["off", "colors"]) {
    await turn("full");
    const asked = page.requests.length;
    await turn(mode);
    assert.equal(page.requests.length, asked, mode);
    await turn("full");
    assert.ok(page.requests.length > asked, `back from ${mode}`);
  }
});

test("weather:change fires once when the mode in force changes, whatever changed it, and not when the mode stays", async (t) => {
  const page = await start(t, {config: {...BERLIN, menu: false}});
  await pass(t, 1000);
  const layer = page.layer();
  let seen = changes(page);
  const told = (label) => {
    const fresh = changes(page) - seen;
    seen += fresh;
    assert.equal(fresh, 1, label);
    assert.equal(page.events.at(-1)[1], globalThis.weather.state, label);
  };
  layer.setAttribute("mode", "still");
  told("values to still");
  layer.setAttribute("mode", "still");
  globalThis.weather.refresh();
  assert.equal(changes(page), seen, "the same mode again");
  layer.setAttribute("mode", "off");
  told("still to off, with the values gone");
  layer.setAttribute("mode", "values");
  told("off to values, before the new answer");
  await pass(t, 1000);
  told("the new answer");
  layer.removeAttribute("without-menu");
  assert.equal(changes(page), seen, "a menu alone changes no mode");
  globalThis.weather.settings = {mode: "still"};
  told("chosen in the settings");
  globalThis.weather.settings = {mode: "still"};
  assert.equal(changes(page), seen, "chosen again");
  globalThis.weather.settings = {mode: "off"};
  told("switched off in the settings");
});

test("without a menu the mode a page set on the layer stays when the page replaces its body", async (t) => {
  const page = await start(t, {config: {...BERLIN, mode: "still", menu: false}});
  const replaceBody = async () => {
    const old = page.layer();
    page.document.body.remove();
    page.document.documentElement.append(new FakeNode("body"));
    await pass(t, 1000);
    assert.notEqual(page.layer(), old);
    assert.equal(page.document.querySelectorAll("weather-layer").length, 1);
  };
  await replaceBody();
  assert.equal(globalThis.weather.settings.mode, "still");
  page.layer().setAttribute("mode", "off");
  const asked = page.requests.length;
  await replaceBody();
  assert.equal(globalThis.weather.settings.mode, "off");
  assert.equal(page.requests.length, asked);
  page.layer().removeAttribute("mode");
  await replaceBody();
  assert.equal(globalThis.weather.settings.mode, "full");
});

test("without a menu the mode of a layer the page brought into a new body holds in the body after it", async (t) => {
  const page = await start(t, {config: {...BERLIN, mode: "still", menu: false}});
  const replaceBody = async (...children) => {
    const body = new FakeNode("body");
    body.append(...children);
    page.document.body.remove();
    page.document.documentElement.append(body);
    await pass(t, 1000);
  };
  const own = page.document.createElement("weather-layer");
  own.setAttribute("without-menu", "");
  await replaceBody(own);
  assert.equal(page.layer(), own);
  own.setAttribute("mode", "off");
  await replaceBody();
  assert.notEqual(page.layer(), own);
  assert.equal(globalThis.weather.settings.mode, "off");
});
