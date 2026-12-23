const { expect } = require("@playwright/test");
const { gotoOnion } = require("./personas");
const { BERLIN_PLACE, appBaseUrl, conditionOf, paintsOf, pinPlace, routeStates } = require("./_shared");

const SIZES = { desktop: { width: 1280, height: 800 }, phone: { width: 390, height: 844 } };
const SKY = "cosmos-sky";

const setSky = (page, attributes) =>
  page.evaluate(([tag, values]) => {
    const sky = document.querySelector(tag);
    for (const [name, value] of Object.entries(values)) {
      sky.setAttribute(name, value);
    }
  }, [SKY, attributes]);

const setMode = (page, mode) => page.evaluate((next) => (window.weather.settings = { mode: next }), mode);

const openHills = async (page, name, { mode = "still", time = "2026-06-21T11:10:00Z", path = "/hills" } = {}) => {
  const pick = await routeStates(page, name);
  await page.context().addCookies([{ name: "weather", value: `mode=${mode}`, url: appBaseUrl }]);
  await gotoOnion(page, `${appBaseUrl}${path}`);
  await page.locator(SKY).waitFor({ state: "attached" });
  await setSky(page, { time, ...BERLIN_PLACE });
  await pinPlace(page, BERLIN_PLACE);
  await expect.poll(() => conditionOf(page)).toBe(name);
  await expect.poll(() => paintsOf(page)).toBeGreaterThan(0);
  return pick;
};

const picture = async (page) => {
  const shot = (await page.screenshot({ animations: "disabled", caret: "hide" })).toString("base64");
  return page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    window.__pictures = [...(window.__pictures ?? []), context.getImageData(0, 0, image.width, image.height)];
    return window.__pictures.length - 1;
  }, shot);
};

const hide = (page, slot, on) =>
  page.evaluate(([tag, name, hidden]) => document.querySelector(`${tag} > [slot="${name}"]`).style.setProperty("visibility", hidden ? "hidden" : "visible"), [SKY, slot, on]);

module.exports = { SIZES, SKY, setSky, setMode, openHills, picture, hide };
