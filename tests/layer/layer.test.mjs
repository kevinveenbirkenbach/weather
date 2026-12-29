import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync, readdirSync} from "node:fs";
import {FakeNode, MINUTE, maxPerWindow, open, pass} from "../support/browser.mjs";
import {answer} from "../support/replies.mjs";
import {rainyNoon} from "../support/berlin.mjs";
import {cosmosSettings} from "../support/cosmos.mjs";

const LIBRARY = new URL("../../ansible/roles/web-app-weather/files/javascript/", import.meta.url);
const ENTRY = new URL("weather.mjs", LIBRARY).href;
const SOURCE = "https://weather.example.org";
const BERLIN = {source: SOURCE, latitude: 52.52, longitude: 13.405, cookieDomain: "example.org"};
const COMBO = {code: "KeyW", key: "W", altKey: true, shiftKey: true};

const meteo = (change = {}) => {
  const body = rainyNoon("open-meteo");
  Object.assign(body.current, change);
  return answer("open-meteo", body);
};
const start = (t, options = {}) => open(t, ENTRY, {respond: () => meteo(), ...options});
const CLOUDS = {weather_code: 3, cloud_cover: 90, rain: 0};
const FOG = {weather_code: 45, cloud_cover: 0, rain: 0, visibility: 300};
const CLEAR = {weather_code: 0, cloud_cover: 0, rain: 0};
const SNOW = {weather_code: 73, rain: 0, snowfall: 0.3};
const withinBudget = (times, limit) => maxPerWindow(times, 1000) <= limit;
const paintsBetween = (page, from, to) => (page.canvas()?.frames ?? []).filter((time) => time >= from && time < to);

test("the canvas repaints at most 25 times a second with rain, snow, clouds or fog, not at all for clear between refreshes, and never while the document is hidden", async (t) => {
  for (const [name, change, limit] of [["rain", {}, 25], ["snow", SNOW, 25], ["clouds", CLOUDS, 25], ["fog", FOG, 25]]) {
    await t.test(name, async (t) => {
      const page = await start(t, {config: BERLIN, respond: () => meteo(change)});
      await pass(t, 20000);
      const paints = page.canvas().frames;
      assert.ok(withinBudget(paints, limit), `${name}: ${maxPerWindow(paints, 1000)} frames in one second`);
      assert.ok(paints.length >= limit * 15, `${name} animates: ${paints.length} frames`);
    });
  }
  await t.test("clear", async (t) => {
    let reply = meteo(CLOUDS);
    const page = await start(t, {config: BERLIN, respond: () => reply});
    reply = meteo(CLEAR);
    await pass(t, 15 * MINUTE);
    const switched = page.requests.at(-1).at;
    await pass(t, 15 * MINUTE);
    assert.equal(page.requests.length, 3);
    assert.deepEqual(paintsBetween(page, switched + 14000, switched + 15 * MINUTE), []);
    assert.deepEqual(paintsBetween(page, switched + 15 * MINUTE + 1, switched + 30 * MINUTE), []);
  });
  await t.test("hidden", async (t) => {
    const page = await start(t, {config: BERLIN});
    await pass(t, 2000);
    const before = page.canvas().frames.length;
    assert.ok(before > 0);
    page.document.visibilityState = "hidden";
    page.document.dispatchEvent(new Event("visibilitychange"));
    await pass(t, 30 * MINUTE);
    assert.equal(page.canvas().frames.length, before);
    page.document.visibilityState = "visible";
    page.document.dispatchEvent(new Event("visibilitychange"));
    await pass(t, 1000);
    assert.ok(page.canvas().frames.length > before);
  });
});

test("negative control: a 26th frame within one second fails the frame budget", () => {
  const most = Array.from({length: 25}, (_, index) => index * 40);
  assert.ok(withinBudget(most, 25));
  assert.equal(withinBudget([...most, 950].sort((a, b) => a - b), 25), false);
  assert.equal(withinBudget([0, 999], 1), false);
});

test("with prefers-reduced-motion: reduce the mode full draws one picture per state and no frame after it", async (t) => {
  let reply = meteo();
  const page = await start(t, {config: BERLIN, reduced: true, respond: () => reply});
  assert.equal(page.layer().mode, "full");
  assert.equal(page.canvas().frames.length, 1);
  await pass(t, 14 * MINUTE);
  assert.equal(page.canvas().frames.length, 1);
  reply = meteo(SNOW);
  await pass(t, MINUTE);
  assert.equal(page.canvas().frames.length, 2);
  await pass(t, 14 * MINUTE);
  assert.equal(page.canvas().frames.length, 2);
  await pass(t, 15 * MINUTE);
  assert.equal(page.canvas().frames.length, 2);
});

test("mode values and a page inside a frame create no canvas; mode off also sends no request and removes the properties", async (t) => {
  await t.test("values", async (t) => {
    const page = await start(t, {config: {...BERLIN, mode: "values"}});
    await pass(t, 5000);
    assert.equal(page.canvas(), null);
    assert.equal(page.requests.length, 1);
    assert.equal(globalThis.weather.state.condition, "rain");
  });
  await t.test("framed", async (t) => {
    const page = await start(t, {config: BERLIN, framed: true});
    await pass(t, 5000);
    assert.equal(page.layer().mode, "values");
    assert.equal(page.canvas(), null);
    assert.equal(globalThis.weather.state.condition, "rain");
  });
  await t.test("off", async (t) => {
    const page = await start(t, {config: {...BERLIN, mode: "off"}});
    await pass(t, 60 * MINUTE);
    assert.equal(page.requests.length, 0);
    assert.equal(page.canvas(), null);
    assert.ok(page.document.adoptedStyleSheets.every((sheet) => sheet.text === ""));
    assert.equal(page.document.documentElement.getAttribute("data-weather-mode"), "off");
    assert.equal(page.document.documentElement.hasAttribute("data-weather-condition"), false);
  });
  await t.test("switched off", async (t) => {
    const page = await start(t, {config: BERLIN});
    await pass(t, 1000);
    assert.ok(page.canvas());
    globalThis.weather.settings = {mode: "off"};
    await pass(t, 60 * MINUTE);
    assert.equal(page.requests.length, 1);
    assert.equal(page.canvas(), null);
    assert.ok(page.document.adoptedStyleSheets.every((sheet) => !sheet.text.includes("--weather-")));
    assert.equal(globalThis.weather.state.condition, "unknown");
  });
});

test("a page whose body keeps an opaque background gets no drawing, the element carries data-covered and the values stay", async (t) => {
  const page = await start(t, {config: BERLIN, covered: true});
  await pass(t, 5000);
  const layer = page.layer();
  assert.ok(layer.hasAttribute("data-covered"));
  assert.equal(page.canvas(), null);
  assert.equal(globalThis.weather.state.condition, "rain");
  assert.match(page.document.adoptedStyleSheets.map((sheet) => sheet.text).join("\n"), /:root \{ --weather-cloud: 1;/);
  page.surfaces.body.backgroundColor = "rgba(0, 0, 0, 0)";
  globalThis.weather.refresh();
  await pass(t, 1000);
  assert.equal(layer.hasAttribute("data-covered"), false);
  assert.ok(page.canvas().frames.length > 0);
});

test("while window.cosmos.settings.explore is true the layer's opacity is 0", async (t) => {
  const page = await start(t, {config: BERLIN, cosmos: {settings: {explore: false}}});
  const layer = page.layer();
  await pass(t, 1000);
  assert.notEqual(layer.style.opacity, "0");
  globalThis.cosmos.settings.explore = true;
  page.document.dispatchEvent(new Event("cosmos:change"));
  assert.equal(layer.style.opacity, "0");
  const before = page.canvas().frames.length;
  await pass(t, 5000);
  assert.equal(page.canvas().frames.length, before);
  globalThis.cosmos.settings.explore = false;
  page.document.dispatchEvent(new Event("cosmos:change"));
  assert.equal(layer.style.opacity, "");
  await pass(t, 1000);
  assert.ok(page.canvas().frames.length > before);
});

test("Alt+Shift+W toggles the panel and Esc closes it; the key does nothing while typing; the hotkey attribute replaces it", async (t) => {
  const page = await start(t, {config: {...BERLIN, mode: "values"}});
  const isOpen = () => globalThis.weather.settings.open;
  page.press(COMBO);
  assert.ok(isOpen());
  page.press({key: "Escape", code: "Escape"});
  assert.equal(isOpen(), false);
  page.press(COMBO);
  page.press(COMBO);
  assert.equal(isOpen(), false);
  for (const target of [{tagName: "INPUT"}, {tagName: "TEXTAREA"}, {tagName: "SELECT"}, {tagName: "DIV", isContentEditable: true}]) {
    page.key(COMBO, target);
    assert.equal(isOpen(), false, target.tagName);
  }
  page.layer().setAttribute("hotkey", "ctrl+alt+k");
  page.press(COMBO);
  assert.equal(isOpen(), false);
  const event = page.press({code: "KeyK", key: "k", ctrlKey: true, altKey: true});
  assert.ok(isOpen());
  assert.ok(event.defaultPrevented);
  const names = page.events.map(([name]) => name);
  assert.ok(names.includes("weather:open") && names.includes("weather:close"));
});

test("a click on any [data-weather-open] element opens the panel, and window.weather.open, close, toggle, refresh and settings work", async (t) => {
  const page = await start(t, {config: {...BERLIN, mode: "values"}});
  const isOpen = () => globalThis.weather.settings.open;
  const link = new FakeNode("a");
  link.setAttribute("data-weather-open", "");
  const icon = new FakeNode("span");
  link.append(icon);
  page.document.body.append(link);
  icon.click();
  assert.ok(isOpen());
  globalThis.weather.close();
  assert.equal(isOpen(), false);
  globalThis.weather.open();
  assert.ok(isOpen());
  globalThis.weather.toggle();
  assert.equal(isOpen(), false);
  globalThis.weather.toggle();
  assert.ok(isOpen());
  assert.deepEqual(globalThis.weather.settings, {mode: "values", open: true});
  globalThis.weather.settings = {mode: "still"};
  assert.equal(globalThis.weather.settings.mode, "still");
  globalThis.weather.settings = {mode: "loud"};
  assert.equal(globalThis.weather.settings.mode, "still");
  assert.equal(page.requests.length, 1);
  globalThis.cosmos = {settings: cosmosSettings("gpsFine")};
  globalThis.weather.refresh();
  await pass(t, 0);
  assert.equal(page.requests.length, 2);
  assert.match(page.requests.at(-1).url, /\/current\/48\.1\/11\.6\.json$/);
});

test("the panel is a popover built on its first opening; every control is an icon button with title and aria-label, reachable by Tab; it shows the provider's credit", async (t) => {
  const page = await start(t, {config: {...BERLIN, mode: "values"}});
  const layer = page.layer();
  assert.equal(layer.shadowRoot.find("[popover]").length, 0);
  globalThis.weather.open();
  const panels = layer.shadowRoot.find("[popover]");
  assert.equal(panels.length, 1);
  const [panel] = panels;
  assert.equal(panel.getAttribute("popover"), "auto");
  const buttons = panel.find("button");
  assert.ok(buttons.length >= 6);
  for (const button of buttons) {
    const label = button.getAttribute("aria-label");
    assert.ok(label && label === button.getAttribute("title"), `${label}`);
    assert.equal(button.find("svg").length, 1);
    assert.equal(button.find("#text").length, 0);
    assert.notEqual(button.getAttribute("tabindex"), "-1");
    assert.equal(button.hasAttribute("disabled"), false);
  }
  const credit = panel.find("p").find((node) => node.getAttribute("class") === "credit");
  assert.equal(credit.textContent, `${globalThis.weather.state.credit} (${globalThis.weather.state.licence}, adapted)`);
  assert.deepEqual(credit.find("a").map((node) => node.getAttribute("href")), [globalThis.weather.state.creditUrl, globalThis.weather.state.licenceUrl]);
  assert.equal(page.document.activeElement.getAttribute("aria-pressed"), "true");
  globalThis.weather.close();
  globalThis.weather.open();
  assert.equal(layer.shadowRoot.find("[popover]").length, 1);
  buttons.find((button) => button.getAttribute("class") === "still").click();
  assert.equal(globalThis.weather.settings.mode, "still");
  assert.equal(buttons.find((button) => button.getAttribute("class") === "still").getAttribute("aria-pressed"), "true");
});

test("choosing a mode writes the cookie weather with SameSite=Lax; Secure on the configured cookie domain, and a page that starts with it starts in that mode", async (t) => {
  await t.test("write", async (t) => {
    const page = await start(t, {config: {...BERLIN, mode: "values"}});
    globalThis.weather.open();
    page.layer().shadowRoot.find("button").find((button) => button.getAttribute("class") === "off").click();
    const parts = page.document.cookieWrites.at(-1).split("; ");
    assert.equal(parts[0], "weather=mode=off");
    for (const part of ["SameSite=Lax", "Secure", "Domain=example.org", "Path=/"]) {
      assert.ok(parts.includes(part), part);
    }
  });
  await t.test("start", async (t) => {
    const page = await start(t, {config: BERLIN, cookie: "weather=mode=still"});
    assert.equal(page.layer().mode, "still");
    assert.equal(page.document.documentElement.getAttribute("data-weather-mode"), "still");
    await pass(t, 10 * MINUTE);
    assert.equal(page.canvas().frames.length, 1);
  });
});

test("the library holds no audio code: no AudioContext, no <audio> element, no audio URL", () => {
  const files = readdirSync(LIBRARY, {recursive: true}).filter((name) => /\.m?js$/.test(name));
  const source = files.map((name) => readFileSync(new URL(name, LIBRARY), "utf8")).join("\n");
  for (const pattern of [/AudioContext/i, /<audio/i, /createElement\(\s*["'`]audio/i, /new\s+Audio\b/, /\.(mp3|ogg|oga|wav|m4a|aac|flac|opus|weba)\b/i, /audio\//i]) {
    assert.doesNotMatch(source, pattern);
  }
});
