import {test} from "node:test";
import assert from "node:assert/strict";
import {FakeNode, open, pass} from "../support/browser.mjs";
import {answer} from "../support/replies.mjs";
import {rainyNoon} from "../support/berlin.mjs";
import {REST, skyNode} from "../support/sky.mjs";

const ENTRY = new URL("../../ansible/roles/web-app-weather/files/javascript/weather.mjs", import.meta.url).href;
const BERLIN = {source: "https://weather.example.org", latitude: 52.52, longitude: 13.405, mode: "full"};

const linksIn = (node) => node.find("a").map((link) => link.getAttribute("href"));
const lines = (page) => page.layer().shadowRoot.find("p").filter((node) => node.getAttribute("class") === "credit-line");
const wanted = () => [globalThis.weather.state.creditUrl, globalThis.weather.state.licenceUrl];

function offer(page) {
  const place = new FakeNode("p");
  place.setAttribute("data-weather-credit", "");
  page.document.body.append(place);
  return place;
}

async function start(t, config) {
  const page = await open(t, ENTRY, {
    respond: () => answer("open-meteo", rainyNoon("open-meteo")), config: {...BERLIN, ...config},
    cosmos: {settings: {explore: false, mode: "full"}}, prepare: ({document}) => document.body.prepend(skyNode()),
  });
  await pass(t, 1000);
  return page;
}

async function tell(t, page, mode, explore = false) {
  Object.assign(globalThis.cosmos.settings, {mode, explore});
  page.document.dispatchEvent(new Event("cosmos:change"));
  await pass(t, 1000);
}

test("without a menu one line names the source and the licence while weather is drawn, and goes with the sky", async (t) => {
  const page = await start(t, {menu: false});
  const [line, ...more] = lines(page);
  assert.equal(more.length, 0);
  assert.ok(line.matches(":popover-open"));
  assert.deepEqual(linksIn(line), wanted());
  const [link] = line.find("a");
  await tell(t, page, "full");
  assert.equal(lines(page)[0].find("a")[0], link);
  await tell(t, page, "off");
  assert.deepEqual(lines(page), []);
  await tell(t, page, "full");
  assert.equal(lines(page).length, 1);
});

test("an element the page offers takes the credit in place of the line", async (t) => {
  const page = await start(t, {menu: false});
  const place = offer(page);
  await tell(t, page, "full");
  assert.deepEqual(linksIn(place), wanted());
  assert.deepEqual(lines(page), []);
  page.layer().setAttribute("mode", "off");
  assert.deepEqual(linksIn(place), []);
});

test("with a menu no line stands on the page, and an offered element is filled too", async (t) => {
  const page = await start(t, {});
  assert.deepEqual(lines(page), []);
  const place = offer(page);
  await tell(t, page, "full");
  assert.deepEqual(linksIn(place), wanted());
});

test("without a menu the line goes while the visitor explores a sky that gives no view, and returns with the view", async (t) => {
  const page = await start(t, {menu: false});
  const sky = page.document.querySelector("cosmos-sky");
  const turn = async (view) => {
    sky.view = view;
    page.document.dispatchEvent(new Event("cosmos:view"));
    await pass(t, 1000);
  };
  await tell(t, page, "full", true);
  assert.equal(lines(page).length, 1, "explored with a view, the weather stays");
  await turn(null);
  assert.equal(lines(page).length, 0, "the view is gone");
  await turn(REST);
  assert.equal(lines(page).length, 1, "the view is back");
  await turn({...REST, fov: 0});
  assert.equal(lines(page).length, 0, "a view that is none");
  await tell(t, page, "full", false);
  assert.equal(lines(page).length, 1, "the page is back");
});

test("without a menu the line goes while the visitor explores a sky without slots, which hides the weather", async (t) => {
  const page = await start(t, {menu: false});
  delete page.document.querySelector("cosmos-sky").slots;
  await tell(t, page, "full", true);
  assert.equal(lines(page).length, 0);
  await tell(t, page, "full", false);
  assert.equal(lines(page).length, 1);
});
