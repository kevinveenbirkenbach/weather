const { test, expect } = require("@playwright/test");
const { appBaseUrl, libraryPath, CELL_REQUEST, conditionOf, routeStates, servePage } = require("./_shared");
const { SKY, setSky } = require("./_hills");

const HAMBURG = { latitude: 53.56, longitude: 9.99 };
const MUNICH = { latitude: 48.1374, longitude: 11.5755 };
const PUBLISHED = {
  "the place of the time zone": { zone: "Europe/Berlin", settings: { place: "timezone", latitude: 52.5, longitude: 13.4 }, cell: "52.5/13.4" },
  "a position of the device": { zone: "Europe/Berlin", position: MUNICH, settings: { place: "gps", latitude: 48.1, longitude: 11.6 }, cell: "48.1/11.6" },
  "a position the sky publishes at 0.01": { zone: "Europe/Berlin", position: MUNICH, sky: { precision: "0.01" }, settings: { place: "gps", latitude: 48.14, longitude: 11.58 }, cell: "48.1/11.6" },
  "the default of weather where the place is unknown": { zone: "UTC", settings: { place: "none", latitude: null, longitude: null }, cell: "53.6/10.0" },
  "the default of weather where the sky keeps a position to itself": { zone: "UTC", position: MUNICH, sky: { precision: "no-gps" }, settings: { place: "gps", latitude: null, longitude: null }, cell: "53.6/10.0" },
};

const script = (path, layer, config) => `<script type="module" src="${path}" data-${layer}="${JSON.stringify(config).replaceAll('"', "&quot;")}"></script>`;
const published = (page) =>
  page.evaluate(() => {
    const { place, latitude, longitude } = window.cosmos.settings;
    return { place, latitude, longitude };
  });
const bothLayers = async (browser, { zone, position, sky = {} }) => {
  const context = await browser.newContext({ ignoreHTTPSErrors: true, timezoneId: zone, ...(position ? { geolocation: position, permissions: ["geolocation"] } : {}) });
  const page = await context.newPage();
  const cells = [];
  page.on("request", (request) => cells.push(...(request.url().match(CELL_REQUEST) ? [request.url().slice(`${appBaseUrl}/current/`.length, -".json".length)] : [])));
  await routeStates(page, "clear");
  const layers = `${script("/cosmos/cosmos.js", "cosmos", sky)}${script(libraryPath, "weather", { source: appBaseUrl, ...HAMBURG })}`;
  await servePage(page, "/both-layers.html", `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Both layers</title><link rel="icon" href="data:,">${layers}</head><body><main>app</main></body></html>`);
  await expect(page.locator(SKY)).toHaveCount(1);
  return { context, page, cells };
};

for (const [name, { settings, cell, ...given }] of Object.entries(PUBLISHED)) {
  test(`beside cosmos weather asks for ${name}`, async ({ browser }) => {
    const { context, page, cells } = await bothLayers(browser, given);
    await expect.poll(() => published(page)).toEqual(settings);
    await expect.poll(() => cells.at(-1)).toBe(cell);
    await expect.poll(() => conditionOf(page)).toBe("clear");
    expect(cells.length, "no cell twice").toBe(new Set(cells).size);
    await context.close();
  });
}

test("beside cosmos weather asks again once the sky has moved to another cell, and not for a move inside one", async ({ browser }) => {
  const { context, page, cells } = await bothLayers(browser, { zone: "Europe/Berlin" });
  await expect.poll(() => cells.at(-1)).toBe("52.5/13.4");
  const before = cells.length;
  await setSky(page, { latitude: "52.5411", longitude: "13.3611" });
  await expect.poll(() => published(page)).toEqual({ place: "attribute", latitude: 52.5, longitude: 13.4 });
  await setSky(page, { latitude: "-33.8688" });
  await expect.poll(() => cells.at(-1)).toBe("-33.9/13.4");
  expect(await published(page)).toEqual({ place: "attribute", latitude: -33.9, longitude: 13.4 });
  expect(cells.slice(before)).toEqual(["-33.9/13.4"]);
  await context.close();
});
