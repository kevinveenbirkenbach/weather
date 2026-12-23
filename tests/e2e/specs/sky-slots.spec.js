const { test, expect } = require("@playwright/test");
const { canvases, frames, paintsOf, conditionOf } = require("./_shared");
const { SIZES, SKY, hide, openHills, picture, setMode, setSky } = require("./_hills");

const changed = (page, first, second, from, to) =>
  page.evaluate(([one, other, top, bottom]) => {
    const [a, b] = [window.__pictures[one], window.__pictures[other]];
    let count = 0;
    for (let index = Math.floor(top * a.height) * a.width * 4; index < Math.floor(bottom * a.height) * a.width * 4; index += 4) {
      count += [0, 1, 2].some((channel) => Math.abs(a.data[index + channel] - b.data[index + channel]) > 3) ? 1 : 0;
    }
    return count / (a.width * a.height * (bottom - top));
  }, [first, second, from, to]);

const inSlots = (page) => page.evaluate((tag) => [...document.querySelector(tag).children].map((node) => node.getAttribute("slot")).sort(), SKY);

test("over the hills the clouds lie behind the ground and near rain falls in front of it", async ({ page }) => {
  await page.setViewportSize(SIZES.desktop);
  const pick = await openHills(page, "cloudy");
  expect(await inSlots(page)).toEqual(["air", "near"]);
  const cloudy = await picture(page);
  await setMode(page, "values");
  await frames(page, 5);
  const bare = await picture(page);
  expect(await changed(page, cloudy, bare, 0.2, 0.7), "clouds in the sky").toBeGreaterThan(0.2);
  expect(await changed(page, cloudy, bare, 0.88, 1), "no cloud in front of the ground").toBe(0);
  pick.name = "rain";
  await setMode(page, "still");
  await page.reload();
  await setSky(page, { time: "2026-06-21T11:10:00Z" });
  await expect.poll(() => conditionOf(page)).toBe("rain");
  await expect.poll(() => paintsOf(page)).toBeGreaterThan(0);
  await frames(page, 10);
  const rain = await picture(page);
  await hide(page, "near", true);
  const far = await picture(page);
  expect(await changed(page, rain, far, 0.88, 1), "near drops in front of the ground").toBeGreaterThan(0.001);
});

test("a sky without the slots keeps the whole picture in weather's own layer", async ({ page }) => {
  await openHills(page, "rain", { path: "/" });
  expect(await page.locator("weather-layer canvas").count()).toBeGreaterThan(0);
  expect(await inSlots(page)).toEqual([]);
});

test("the pictures follow a sky that is removed, comes later and is replaced", async ({ page }) => {
  await openHills(page, "rain", { mode: "full" });
  await page.evaluate((tag) => {
    window.__sky = document.querySelector(tag);
    window.__sky.remove();
  }, SKY);
  await expect.poll(() => page.locator("weather-layer canvas").count()).toBe(2);
  await page.evaluate(() => document.body.append(window.__sky));
  await expect.poll(() => inSlots(page)).toEqual(["air", "near"]);
  await page.evaluate((tag) => window.__sky.replaceWith(document.createElement(tag)), SKY);
  await expect.poll(() => inSlots(page)).toEqual(["air", "near"]);
  expect(await page.locator("weather-layer canvas").count()).toBe(0);
  const drawn = await paintsOf(page);
  await expect.poll(() => paintsOf(page)).toBeGreaterThan(drawn);
});

test("a strict content security policy lets both pictures be drawn", async ({ page }) => {
  await page.addInitScript(() => {
    window.__violations = [];
    document.addEventListener("securitypolicyviolation", (event) => window.__violations.push(`${event.violatedDirective} ${event.blockedURI}`));
  });
  await page.route("**/hills", async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), "content-security-policy": "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:" } });
  });
  await openHills(page, "snow", { mode: "full" });
  expect(await canvases(page)).toBe(2);
  expect(await page.evaluate(() => window.__violations)).toEqual([]);
});
