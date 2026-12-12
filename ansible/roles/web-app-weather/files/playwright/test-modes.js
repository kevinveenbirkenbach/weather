const { test, expect } = require("@playwright/test");
const { resolveTimeout } = require("./timeouts");
const {
  appBaseUrl,
  primaryDomain,
  libraryPath,
  PLACE,
  frames,
  layer,
  paintsOf,
  pinPlace,
  routeStates,
  openPage,
  servePage,
} = require("./_shared");

test("with reduced motion the layer draws one picture per state and no frame after it", async ({ browser }) => {
  const context = await browser.newContext({ ignoreHTTPSErrors: true, reducedMotion: "reduce" });
  const page = await context.newPage();
  await routeStates(page, "rain");
  await openPage(page, PLACE);
  await expect(layer(page)).toHaveAttribute("data-mode", "full");
  await expect.poll(() => paintsOf(page)).toBeGreaterThan(0);
  const drawn = await paintsOf(page);
  await frames(page, 120);
  expect(await paintsOf(page), "no frame follows the one picture within 120 browser frames").toBe(drawn);
  await context.close();
});

test("inside a frame the layer keeps the values and creates no canvas", async ({ page }) => {
  await routeStates(page, "rain");
  await openPage(page, PLACE);
  await page.evaluate(() => {
    const frame = document.createElement("iframe");
    frame.id = "probe-frame";
    frame.src = location.href.split("#")[0];
    document.body.append(frame);
  });
  const inner = await (await page.waitForSelector("#probe-frame")).contentFrame();
  await inner.waitForLoadState();
  await pinPlace(inner, PLACE);
  await expect.poll(() => inner.evaluate(() => document.documentElement.getAttribute("data-weather-condition"))).toBe("rain");
  const facts = await inner.evaluate(() => {
    const element = document.querySelector("weather-layer");
    return { mode: element.dataset.mode, canvas: Boolean(element.shadowRoot.querySelector("canvas")) };
  });
  expect(facts).toEqual({ mode: "values", canvas: false });
});

test("a page whose body keeps a background gets no drawing, data-covered and the values", async ({ page }) => {
  await routeStates(page, "rain");
  await openPage(page, PLACE);
  await expect.poll(() => paintsOf(page)).toBeGreaterThan(0);
  await page.evaluate(() => {
    document.body.style.background = "rgb(20, 30, 40)";
    window.weather.refresh();
  });
  await expect(layer(page)).toHaveAttribute("data-covered", "");
  const covered = await page.evaluate(() => ({
    canvas: Boolean(document.querySelector("weather-layer").shadowRoot.querySelector("canvas")),
    condition: window.weather.state.condition,
    rain: getComputedStyle(document.documentElement).getPropertyValue("--weather-rain").trim(),
  }));
  expect(covered.canvas, "a covered page gets no canvas").toBe(false);
  expect(covered.condition).toBe("rain");
  expect(Number(covered.rain), "the values stay").toBeGreaterThan(0);
});

test("a page under a strict CSP mounts the layer and shows the weather without a violation", async ({ page }) => {
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => window.__cspViolations.push(`${event.violatedDirective} ${event.blockedURI}`));
  });
  await routeStates(page, "snow");
  const { origin, hostname } = new URL(appBaseUrl);
  const cookieDomain = hostname.endsWith(`.${primaryDomain}`) ? primaryDomain : "";
  const config = JSON.stringify({ source: origin, latitude: Number(PLACE.latitude), longitude: Number(PLACE.longitude), cookieDomain });
  await servePage(
    page,
    "/weather-probe/csp.html",
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Weather CSP probe</title><script type="module" src="${libraryPath}" data-weather='${config}'></script></head><body><main>probe</main></body></html>`,
    { "Content-Security-Policy": `default-src 'self'; script-src 'self'; style-src 'self'; connect-src ${origin}` }
  );
  await expect.poll(() => page.evaluate(() => document.querySelectorAll("body > weather-layer").length), { timeout: resolveTimeout(30_000) }).toBe(1);
  await expect.poll(() => page.evaluate(() => window.weather.state.condition)).toBe("snow");
  await expect.poll(() => paintsOf(page)).toBeGreaterThan(0);
  await page.evaluate(() => (window.weather.settings = { mode: "values" }));
  const cookie = (await page.context().cookies()).find((entry) => entry.name === "weather");
  expect(cookie && cookie.domain, "the mode cookie lives on the configured cookie domain").toBe(cookieDomain ? `.${cookieDomain}` : hostname);
  expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
});
