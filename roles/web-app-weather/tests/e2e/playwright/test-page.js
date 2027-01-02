const { test, expect } = require("@playwright/test");
const { gotoOnion } = require("./personas");
const { skipUnlessServiceEnabled } = require("./service-gating");
const { resolveTimeout } = require("./timeouts");
const {
  appBaseUrl,
  PROVIDER_HEADER,
  BERLIN_PLACE,
  PLACE,
  BERLIN_RAIN,
  CREDIT_LINKS,
  MOMENTS,
  CELL_REQUEST,
  STATES,
  layer,
  paintsOf,
  conditionOf,
  pinPlace,
  routeStates,
  openPage,
} = require("./_shared");

test("the standalone page shows the condition icon, temperature, wind and the provider's credit", async ({ page }) => {
  await routeStates(page, "rain");
  await openPage(page, PLACE);
  await expect.poll(() => conditionOf(page)).toBe("rain");
  await expect(page.locator("#condition svg")).toHaveCount(1);
  await expect(page.locator("#condition")).toHaveAttribute("aria-label", "Rain");
  await expect(page.locator("#reading")).toContainText("°C");
  await expect(page.locator("#reading")).toContainText("m/s");
  await expect(page.locator("#credit a").first()).toHaveAttribute("href", CREDIT_LINKS["open-meteo"]);
  await expect(page.locator("#credit a").last()).toHaveAttribute("href", await page.evaluate(() => globalThis.weather.state.licenceUrl));
  await expect(page.locator("#credit")).toHaveText(await page.evaluate(() => `${globalThis.weather.state.credit} (${globalThis.weather.state.licence}, adapted)`));
});

test("each provider's Berlin answer, set to rain, reaches the page as rain with that provider's credit", async ({ page }) => {
  const pick = { provider: "" };
  await page.route(CELL_REQUEST, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { [PROVIDER_HEADER]: pick.provider },
      body: JSON.stringify(BERLIN_RAIN[pick.provider]),
    }));
  for (const provider of Object.keys(BERLIN_RAIN)) {
    pick.provider = provider;
    await openPage(page, BERLIN_PLACE);
    await expect.poll(() => page.evaluate(() => window.weather.state.provider), { message: provider }).toBe(provider);
    expect(await conditionOf(page), `${provider} maps Berlin to rain`).toBe("rain");
    await expect(page.locator("#credit a").first()).toHaveAttribute("href", CREDIT_LINKS[provider]);
  }
});

test("design: the design layer leaves the page surfaces clear for the sky and the weather", async ({ page }) => {
  skipUnlessServiceEnabled("design");
  await routeStates(page, "cloudy");
  await openPage(page, PLACE);
  await expect.poll(() => conditionOf(page)).toBe("cloudy");
  const surfaces = await page.evaluate(() => [document.documentElement, document.body].map((node) => getComputedStyle(node).backgroundColor));
  expect(surfaces).toEqual(["rgba(0, 0, 0, 0)", "rgba(0, 0, 0, 0)"]);
  expect(await layer(page).getAttribute("data-covered"), "the cleared page is not covered").toBeNull();
});

test("cosmos: the weather layer paints in front of the cosmos sky and behind the page", async ({ page }) => {
  skipUnlessServiceEnabled("design");
  skipUnlessServiceEnabled("cosmos");
  await routeStates(page, "rain");
  await openPage(page, PLACE);
  await page.locator("cosmos-sky").waitFor({ state: "attached", timeout: resolveTimeout(20_000) });
  await expect.poll(() => paintsOf(page)).toBeGreaterThan(0);
  const order = await page.evaluate(() => {
    const sky = document.querySelector("cosmos-sky");
    const element = document.querySelector("weather-layer");
    const style = getComputedStyle(element);
    return { after: Boolean(sky.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING), position: style.position, z: style.zIndex };
  });
  expect(order).toEqual({ after: true, position: "fixed", z: "-1" });
});

test("cosmos: without a pinned place the layer asks for the cell of the coordinates cosmos publishes", async ({ page }) => {
  skipUnlessServiceEnabled("design");
  skipUnlessServiceEnabled("cosmos");
  const asked = [];
  await page.route(CELL_REQUEST, (route) => {
    asked.push(new URL(route.request().url()).pathname);
    return route.fulfill({ status: 200, contentType: "application/json", headers: { [PROVIDER_HEADER]: "open-meteo" }, body: JSON.stringify(STATES.cloudy) });
  });
  await gotoOnion(page, `${appBaseUrl}/`);
  await page.locator("cosmos-sky").waitFor({ state: "attached", timeout: resolveTimeout(20_000) });
  const published = await page.evaluate(() => "latitude" in (window.cosmos?.settings ?? {}));
  test.skip(!published, "the pulled cosmos release publishes no coordinates beside its place label yet");
  await page.evaluate(() => {
    const sky = document.querySelector("cosmos-sky");
    sky.setAttribute("latitude", "47.37");
    sky.setAttribute("longitude", "8.54");
  });
  await expect.poll(() => page.evaluate(() => [window.cosmos.settings.latitude, window.cosmos.settings.longitude])).toEqual([47.4, 8.5]);
  await expect.poll(() => asked.at(-1), { message: "the layer follows cosmos:change to the published cell" }).toBe("/current/47.4/8.5.json");
});

test("screenshots of the six conditions at noon and at night", async ({ browser }, testInfo) => {
  const context = await browser.newContext({ ignoreHTTPSErrors: true, reducedMotion: "reduce" });
  const page = await context.newPage();
  const pick = await routeStates(page, "thunderstorm");
  await gotoOnion(page, `${appBaseUrl}/`);
  let cell = 0;
  for (const [moment, time] of Object.entries(MOMENTS)) {
    await page.emulateMedia({ colorScheme: moment === "noon" ? "light" : "dark", reducedMotion: "reduce" });
    await page.evaluate((instant) => {
      const sky = document.querySelector("cosmos-sky");
      if (sky) {
        sky.setAttribute("latitude", "52.5");
        sky.setAttribute("longitude", "13.4");
        sky.setAttribute("time", instant);
      }
    }, time);
    for (const name of Object.keys(STATES)) {
      pick.name = name;
      cell += 1;
      const before = await paintsOf(page);
      await pinPlace(page, { latitude: String(30 + cell), longitude: "10.0" });
      await expect.poll(() => conditionOf(page), { message: `${moment} ${name}` }).toBe(name);
      await expect.poll(() => paintsOf(page), { message: `${moment} ${name} is drawn` }).toBeGreaterThan(before);
      await page.screenshot({ path: testInfo.outputPath(`weather-${moment}-${name}.png`) });
    }
  }
  await context.close();
});
