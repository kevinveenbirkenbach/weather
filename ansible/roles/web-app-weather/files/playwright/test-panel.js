const { test, expect } = require("@playwright/test");
const {
  appBaseUrl,
  PLACE,
  layer,
  panelOpen,
  conditionOf,
  routeStates,
  openPage,
} = require("./_shared");

test("Alt+Shift+W toggles the panel, Esc closes it, text fields keep the key, menu hooks open it", async ({ page }) => {
  await routeStates(page, "rain");
  await openPage(page, PLACE);
  await page.keyboard.press("Alt+Shift+KeyW");
  expect(await panelOpen(page)).toBe(true);
  await page.keyboard.press("Escape");
  expect(await panelOpen(page)).toBe(false);
  await page.evaluate(() => {
    const field = document.createElement("input");
    field.id = "probe-field";
    document.body.append(field);
  });
  await page.locator("#probe-field").focus();
  await page.keyboard.press("Alt+Shift+KeyW");
  expect(await panelOpen(page), "the key does nothing while typing").toBe(false);
  await page.locator("[data-weather-open]").click();
  expect(await panelOpen(page), "data-weather-open opens the panel").toBe(true);
  await page.evaluate(() => window.weather.toggle());
  expect(await panelOpen(page)).toBe(false);
  await page.evaluate(() => window.weather.open());
  expect(await panelOpen(page)).toBe(true);
  await page.evaluate(() => window.weather.close());
  expect(await panelOpen(page)).toBe(false);
});

test("the panel holds labelled icon buttons in Tab order and shows the provider's credit", async ({ page }) => {
  await routeStates(page, "rain");
  await openPage(page, PLACE);
  await expect.poll(() => conditionOf(page)).toBe("rain");
  await page.evaluate(() => window.weather.open());
  const panel = await page.evaluate(() => {
    const root = document.querySelector("weather-layer").shadowRoot;
    return {
      buttons: Array.from(root.querySelectorAll(".panel button")).map((button) => ({
        title: button.getAttribute("title") || "",
        label: button.getAttribute("aria-label") || "",
        icon: Boolean(button.querySelector("svg")) && button.textContent.trim() === "",
      })),
      credit: root.querySelector(".panel .credit").textContent,
    };
  });
  expect(panel.buttons.length).toBeGreaterThan(0);
  for (const button of panel.buttons) {
    expect(button.title, "every button has a title").not.toBe("");
    expect(button.label, "every button has an aria-label").not.toBe("");
    expect(button.icon, `"${button.label}" is an icon button`).toBe(true);
  }
  expect(panel.credit).toContain("Open-Meteo");
  const focused = () => page.evaluate(() => document.querySelector("weather-layer").shadowRoot.activeElement?.getAttribute("aria-label") ?? null);
  await page.evaluate(() => document.querySelector("weather-layer").shadowRoot.querySelector(".panel button").focus());
  const visited = [await focused()];
  for (let step = 1; step < panel.buttons.length; step += 1) {
    await page.keyboard.press("Tab");
    visited.push(await focused());
  }
  expect(visited, "Tab walks every button in order").toEqual(panel.buttons.map((button) => button.label));
});

test("choosing a mode writes the weather cookie without a place, and a reload starts in that mode", async ({ page }) => {
  await routeStates(page, "rain");
  await openPage(page, PLACE);
  await page.evaluate(() => window.weather.open());
  await layer(page).locator("button.still").click();
  await expect(layer(page)).toHaveAttribute("data-mode", "still");
  const cookie = (await page.context().cookies()).find((entry) => entry.name === "weather");
  expect(cookie && cookie.value).toBe("mode=still");
  expect(cookie.sameSite).toBe("Lax");
  expect(cookie.secure).toBe(appBaseUrl.startsWith("https://"));
  expect(cookie.value, "the cookie holds no place").not.toMatch(/\d+\.\d/);
  await page.reload();
  await expect(layer(page)).toHaveAttribute("data-mode", "still");
  const stored = await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }));
  expect(stored).toEqual({ local: 0, session: 0 });
});
