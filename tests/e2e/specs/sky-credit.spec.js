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
