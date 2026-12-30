const { test, expect } = require("@playwright/test");
const { SIZES, openHills } = require("./_hills");

for (const [size, viewport] of Object.entries(SIZES)) {
  test(`without a menu the credit stands inside the window and its links can be reached, on a ${size}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openHills(page, "rain");
    const line = page.locator("weather-layer .credit-line");
    await expect(line).toHaveCount(0);
    await page.evaluate(() => {
      document.querySelector("[data-weather-credit]").remove();
      const layer = document.querySelector("weather-layer");
      layer.setAttribute("mode", "still");
      layer.setAttribute("without-menu", "");
    });
    await expect(line).toBeVisible();
    await expect(line).toBeInViewport({ ratio: 1 });
    await expect(line.locator("a")).toHaveCount(2);
    await line.locator("a").first().click({ trial: true });
    await line.locator("a").last().click({ trial: true });
    await page.evaluate(() => {
      const place = document.createElement("p");
      place.setAttribute("data-weather-credit", "");
      document.body.append(place);
      window.weather.refresh();
    });
    await expect(line).toHaveCount(0);
    await expect(page.locator("[data-weather-credit] a")).toHaveCount(2);
  });
}

test("the credit leaves a bar at the lower edge free and comes back down when the bar closes", async ({ page }) => {
  await page.setViewportSize(SIZES.phone);
  await openHills(page, "rain");
  const line = page.locator("weather-layer .credit-line");
  await page.evaluate(() => {
    document.querySelector("[data-weather-credit]").remove();
    document.querySelector("weather-layer").setAttribute("without-menu", "");
  });
  await expect(line).toBeVisible();
  const bottom = async () => {
    const box = await line.boundingBox();
    return SIZES.phone.height - box.y - box.height;
  };
  const closed = await bottom();
  await page.evaluate(() => {
    const bar = document.createElement("button");
    bar.id = "bar";
    bar.textContent = "Close";
    bar.style.cssText = "position: fixed; inset: auto 0 0 0; block-size: 160px";
    bar.addEventListener("click", () => {
      bar.remove();
      document.documentElement.style.removeProperty("--consent-height");
    });
    document.body.append(bar);
    document.documentElement.style.setProperty("--consent-height", "160px");
  });
  await expect.poll(bottom).toBe(160);
  await page.locator("#bar").click({ position: { x: 10, y: 150 } });
  await expect.poll(bottom).toBe(closed);
});

test("without a menu the credit goes with the weather while the explored sky gives no view, and comes back with it", async ({ page }) => {
  await openHills(page, "rain");
  const line = page.locator("weather-layer .credit-line");
  await page.evaluate(() => {
    document.querySelector("[data-weather-credit]").remove();
    document.querySelector("weather-layer").setAttribute("without-menu", "");
    document.querySelector("cosmos-sky").explore();
  });
  await expect(line).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document.querySelector("cosmos-sky"), "view", { configurable: true, get: () => null });
    document.dispatchEvent(new CustomEvent("cosmos:view"));
  });
  await expect(line).toHaveCount(0);
  await page.evaluate(() => {
    delete document.querySelector("cosmos-sky").view;
    document.dispatchEvent(new CustomEvent("cosmos:view"));
  });
  await expect(line).toBeVisible();
});

test("without a menu the mode a page set stays when the page replaces its body", async ({ page }) => {
  await openHills(page, "rain");
  await page.evaluate(() => {
    const layer = document.querySelector("weather-layer");
    layer.setAttribute("without-menu", "");
    layer.setAttribute("mode", "values");
    window.replaced = layer;
    document.body.replaceWith(document.createElement("body"));
  });
  await page.waitForFunction(() => {
    const layer = document.querySelector("weather-layer");
    return layer && layer !== window.replaced;
  });
  expect(await page.evaluate(() => window.weather.settings.mode)).toBe("values");
});
