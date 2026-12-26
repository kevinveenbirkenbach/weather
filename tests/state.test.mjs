import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync, readdirSync} from "node:fs";
import {FakeNode, MINUTE, open, pass, settle} from "./support/browser.mjs";
import {answer, refusal} from "./support/replies.mjs";
import {rainyNoon, recorded} from "./support/berlin.mjs";
import {cosmosSettings} from "./support/cosmos.mjs";

const LIBRARY = new URL("../ansible/roles/web-app-weather/files/javascript/", import.meta.url);
const ENTRY = new URL("weather.mjs", LIBRARY).href;
const SOURCE = "https://weather.example.org";
const BERLIN = {source: SOURCE, latitude: 52.52, longitude: 13.405, cookieDomain: "example.org", mode: "values"};
const PROPERTY_NAMES = ["--weather-cloud", "--weather-rain", "--weather-snow", "--weather-wind-speed", "--weather-wind-direction", "--weather-fog"];
const STATE_KEYS = ["cell", "cloud", "condition", "credit", "creditUrl", "fog", "licence", "licenceUrl", "provider", "rain", "snow", "temperature", "thunder", "updated", "wind"];

const meteo = (change = {}) => {
  const body = rainyNoon("open-meteo");
  Object.assign(body.current, change);
  return answer("open-meteo", body);
};
const start = (t, options = {}) => open(t, ENTRY, {respond: () => meteo(), ...options});
const changes = (page) => page.events.filter(([name]) => name === "weather:change");
const sheetText = (page) => page.document.adoptedStyleSheets.map((sheet) => sheet.text).join("\n");

function rootValues(text) {
  const block = /:root \{([^}]*)\}/.exec(text);
  return block ? Object.fromEntries(block[1].split(";").map((part) => part.trim()).filter(Boolean).map((part) => part.split(":").map((side) => side.trim()))) : {};
}

test("weather.mjs imports nothing from outside its own directory and defines <weather-layer>", async (t) => {
  const files = readdirSync(LIBRARY, {recursive: true}).filter((name) => /\.m?js$/.test(name));
  assert.ok(files.includes("weather.mjs"));
  for (const name of files) {
    const text = readFileSync(new URL(name, LIBRARY), "utf8");
    for (const [, specifier] of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["']([^"']+)["']/g)) {
      assert.match(specifier, /^\.\.?\//, `${name} imports ${specifier}`);
      assert.ok(new URL(specifier, new URL(name, LIBRARY)).href.startsWith(LIBRARY.href), `${name} imports ${specifier}`);
    }
  }
  const page = await start(t);
  assert.equal(typeof page.registry.get("weather-layer"), "function");
  assert.equal(page.layer(), null);
});

test("a data-weather script mounts exactly one <weather-layer> into <body> after <cosmos-sky>, and again after the page replaces its body", async (t) => {
  const page = await start(t, {config: BERLIN, sky: true});
  assert.deepEqual(page.document.body.children.map((node) => node.localName), ["cosmos-sky", "weather-layer", "main"]);
  page.mutate();
  assert.equal(page.document.querySelectorAll("weather-layer").length, 1);
  page.document.body.remove();
  const body = new FakeNode("body");
  body.append(new FakeNode("main"));
  page.document.documentElement.append(body);
  page.mutate();
  await pass(t, 0);
  assert.equal(page.document.querySelectorAll("weather-layer").length, 1);
  assert.equal(body.children[0].localName, "weather-layer");
  assert.equal(page.layer().getAttribute("source"), SOURCE);
  assert.equal(page.document.documentElement.getAttribute("data-weather-condition"), "rain");
  assert.deepEqual(page.errors, []);
});

test("without <cosmos-sky> the layer goes first into <body> and carries the data-weather keys", async (t) => {
  const page = await start(t, {config: {...BERLIN, hotkey: "ctrl+alt+w"}});
  const layer = page.document.body.children[0];
  assert.equal(layer.localName, "weather-layer");
  assert.equal(layer.getAttribute("cookie-domain"), "example.org");
  assert.equal(layer.getAttribute("hotkey"), "ctrl+alt+w");
  assert.equal(layer.getAttribute("mode"), "values");
  assert.equal(layer.hasAttribute("latitude"), false);
});

test("the place comes from the element's attributes, then the latitude and longitude window.cosmos.settings carries beside place, then data-weather", async (t) => {
  const page = await start(t, {config: {...BERLIN, latitude: 53.56, longitude: 9.99}, cosmos: {settings: cosmosSettings("gpsFine")}});
  const layer = page.layer();
  assert.match(page.requests.at(-1).url, /\/current\/48\.1\/11\.6\.json$/);
  layer.setAttribute("latitude", "50.94");
  layer.setAttribute("longitude", "6.96");
  await pass(t, 0);
  assert.match(page.requests.at(-1).url, /\/current\/50\.9\/7\.0\.json$/);
  layer.removeAttribute("latitude");
  layer.removeAttribute("longitude");
  await pass(t, 0);
  assert.match(page.requests.at(-1).url, /\/current\/48\.1\/11\.6\.json$/);
  globalThis.cosmos = {settings: cosmosSettings("none")};
  page.document.dispatchEvent(new Event("cosmos:change"));
  await pass(t, 0);
  assert.match(page.requests.at(-1).url, /\/current\/53\.6\/10\.0\.json$/);
  globalThis.cosmos = {settings: cosmosSettings("release")};
  globalThis.weather.refresh();
  await pass(t, 0);
  assert.equal(page.requests.length, 4);
  globalThis.cosmos = {settings: cosmosSettings("attribute")};
  page.document.dispatchEvent(new Event("cosmos:change"));
  await pass(t, 0);
  assert.match(page.requests.at(-1).url, /\/current\/52\.5\/13\.4\.json$/);
  assert.equal(page.requests.length, 5);
});

test("without any place no request is sent and the condition is unknown", async (t) => {
  const page = await start(t, {config: {source: SOURCE, mode: "values"}});
  await pass(t, 60 * MINUTE);
  assert.equal(page.requests.length, 0);
  assert.equal(globalThis.weather.state.condition, "unknown");
  assert.equal(page.document.documentElement.getAttribute("data-weather-condition"), "unknown");
});

test("window.weather.state returns the state of decision 13; weather:change fires when a value changes and not when a refresh brings the same values", async (t) => {
  let reply = meteo();
  const page = await start(t, {config: BERLIN, respond: () => reply});
  const state = globalThis.weather.state;
  assert.deepEqual(Object.keys(state).sort(), STATE_KEYS);
  assert.deepEqual(Object.keys(state.wind).sort(), ["direction", "gust", "speed"]);
  assert.ok(["clear", "cloudy", "fog", "rain", "snow", "thunderstorm", "unknown"].includes(state.condition));
  for (const name of ["cloud", "fog"]) {
    assert.ok(state[name] >= 0 && state[name] <= 1, name);
  }
  for (const value of [state.rain, state.snow, state.wind.speed, state.wind.gust]) {
    assert.ok(Number.isFinite(value) && value >= 0);
  }
  assert.ok(state.wind.direction >= 0 && state.wind.direction < 360);
  assert.equal(typeof state.thunder, "boolean");
  assert.equal(typeof state.temperature, "number");
  assert.equal(new Date(state.updated).toISOString(), state.updated);
  assert.equal(state.cell, "52.5/13.4");
  assert.equal(state.provider, "open-meteo");
  assert.ok(state.credit.length > 0);
  assert.ok(Object.isFrozen(state) && Object.isFrozen(state.wind));
  assert.equal(changes(page).length, 1);
  assert.equal(changes(page)[0][1], state);
  reply = meteo({time: "2026-12-09T12:15"});
  await pass(t, 15 * MINUTE);
  assert.equal(page.requests.length, 2);
  assert.equal(globalThis.weather.state.updated, "2026-12-09T12:15:00.000Z");
  assert.equal(changes(page).length, 1);
  reply = meteo({time: "2026-12-09T12:30", wind_speed_10m: 30});
  await pass(t, 15 * MINUTE);
  assert.equal(changes(page).length, 2);
  assert.equal(changes(page)[1][1].wind.speed, 8.3);
});

test("the six --weather-* properties are set on :root and registered with @property; <html> carries data-weather-condition and data-weather-mode", async (t) => {
  const page = await start(t, {config: BERLIN});
  const text = sheetText(page);
  for (const name of PROPERTY_NAMES) {
    const rule = new RegExp(`@property ${name} \\{ syntax: "<(number|angle)>"; inherits: true; initial-value: [^;]+; \\}`);
    assert.match(text, rule, name);
  }
  const values = rootValues(text);
  assert.deepEqual(Object.keys(values).sort(), [...PROPERTY_NAMES].sort());
  const state = globalThis.weather.state;
  assert.equal(Number(values["--weather-cloud"]), state.cloud);
  assert.equal(Number(values["--weather-rain"]), state.rain);
  assert.equal(Number(values["--weather-snow"]), state.snow);
  assert.equal(Number(values["--weather-wind-speed"]), state.wind.speed);
  assert.equal(values["--weather-wind-direction"], `${state.wind.direction}deg`);
  assert.equal(Number(values["--weather-fog"]), state.fog);
  const html = page.document.documentElement;
  assert.equal(html.getAttribute("data-weather-condition"), state.condition);
  assert.equal(html.getAttribute("data-weather-mode"), "values");
});

test("after a simulated day of changing weather no property outside --weather-* and no attribute outside data-weather-* changed on <html>, which carries no style from weather", async (t) => {
  const codes = [[61, 100], [3, 90], [45, 40], [71, 100], [95, 100], [0, 0], [2, 50]];
  let step = 0;
  const respond = () => {
    const [weather_code, cloud_cover] = codes[step % codes.length];
    step += 1;
    return meteo({weather_code, cloud_cover, wind_direction_10m: (step * 37) % 360, visibility: weather_code === 45 ? 400 : 9800, snowfall: weather_code === 71 ? 0.3 : 0});
  };
  const page = await start(t, {config: {...BERLIN, mode: "full"}, respond, sky: true});
  const html = page.document.documentElement;
  for (let quarter = 0; quarter < 96; quarter += 1) {
    if (quarter === 1) {
      globalThis.weather.settings = {mode: "still"};
    } else if (quarter === 20 || quarter === 70) {
      page.document.visibilityState = "hidden";
      page.document.dispatchEvent(new Event("visibilitychange"));
    } else if (quarter === 23 || quarter === 74) {
      page.document.visibilityState = "visible";
      page.document.dispatchEvent(new Event("visibilitychange"));
    } else if (quarter === 30) {
      globalThis.weather.open();
    } else if (quarter === 31) {
      globalThis.weather.close();
    } else if (quarter === 40) {
      globalThis.cosmos = {settings: {...cosmosSettings("attribute"), explore: true}};
      page.document.dispatchEvent(new Event("cosmos:change"));
    } else if (quarter === 41) {
      globalThis.cosmos.settings.explore = false;
      page.document.dispatchEvent(new Event("cosmos:change"));
    } else if (quarter === 50) {
      globalThis.weather.settings = {mode: "values"};
    } else if (quarter === 60) {
      globalThis.weather.settings = {mode: "off"};
    } else if (quarter === 62) {
      globalThis.weather.settings = {mode: "still"};
    }
    await pass(t, 15 * MINUTE);
  }
  assert.ok(page.requests.length >= 80, `${page.requests.length} requests`);
  assert.ok(new Set(changes(page).map(([, state]) => state.condition)).size >= 5);
  assert.deepEqual([...new Set(html.mutations)].filter((name) => !name.startsWith("data-weather-")), []);
  assert.deepEqual(html.styleWrites, []);
  assert.equal(html.hasAttribute("style"), false);
  for (const sheet of page.document.adoptedStyleSheets) {
    const declared = [...sheet.text.matchAll(/(?:^|[;{])\s*([-\w]+)\s*:/g)].map(([, name]) => name);
    assert.deepEqual(declared.filter((name) => !name.startsWith("--weather-") && !["syntax", "inherits", "initial-value"].includes(name)), []);
    assert.deepEqual([...sheet.text.matchAll(/@property\s+([-\w]+)/g)].map(([, name]) => name).filter((name) => !name.startsWith("--weather-")), []);
  }
  assert.deepEqual(page.errors, []);
});

test("with the document visible the library asks at most once in 15 minutes; with the document hidden it asks never", async (t) => {
  const page = await start(t, {config: BERLIN, hidden: true});
  await pass(t, 120 * MINUTE);
  assert.equal(page.requests.length, 0);
  page.document.visibilityState = "visible";
  page.document.dispatchEvent(new Event("visibilitychange"));
  await pass(t, 0);
  assert.equal(page.requests.length, 1);
  for (let minute = 0; minute < 120; minute += 1) {
    globalThis.weather.refresh();
    page.document.dispatchEvent(new Event("cosmos:change"));
    await pass(t, MINUTE);
  }
  const times = page.requests.map(({at}) => at);
  assert.equal(times.length, 9);
  assert.ok(times.slice(1).every((time, index) => time - times[index] >= 15 * MINUTE));
  page.document.visibilityState = "hidden";
  page.document.dispatchEvent(new Event("visibilitychange"));
  for (let minute = 0; minute < 90; minute += 1) {
    globalThis.weather.refresh();
    await pass(t, MINUTE);
  }
  assert.equal(page.requests.length, 9);
});

test("a failed request keeps the last state with its old updated, and no error reaches the console as an uncaught rejection", async (t) => {
  const rejections = [];
  const record = (reason) => rejections.push(reason);
  process.on("unhandledRejection", record);
  t.after(() => process.off("unhandledRejection", record));
  let reply = meteo();
  const page = await start(t, {config: BERLIN, respond: () => reply});
  const kept = globalThis.weather.state;
  const failures = [
    new Error("offline"),
    refusal("open-meteo", {}, 503),
    answer("open-meteo", "{not json"),
    answer("darksky", recorded("open-meteo").current),
    answer("open-meteo", {current: null}),
    answer(null, recorded("open-meteo")),
  ];
  for (const failure of failures) {
    reply = failure;
    await pass(t, 15 * MINUTE);
    assert.equal(globalThis.weather.state, kept);
    assert.equal(globalThis.weather.state.updated, kept.updated);
  }
  assert.equal(page.requests.length, failures.length + 1);
  assert.equal(changes(page).length, 1);
  await settle();
  assert.deepEqual(rejections, []);
});

test("localStorage, sessionStorage and indexedDB hold no key written by weather; the cookie weather holds the mode and no place", async (t) => {
  const page = await start(t, {config: BERLIN});
  for (const mode of ["still", "full", "values"]) {
    globalThis.weather.settings = {mode};
    await pass(t, 15 * MINUTE);
  }
  assert.deepEqual(page.storage, []);
  assert.equal(page.document.cookieWrites.length, 3);
  for (const written of page.document.cookieWrites) {
    const [pair] = written.split(";");
    assert.match(pair, /^weather=/);
    assert.deepEqual([...new URLSearchParams(pair.slice("weather=".length)).keys()], ["mode"]);
    assert.doesNotMatch(pair, /\d/);
  }
});
