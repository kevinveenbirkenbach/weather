const { test, expect } = require("@playwright/test");
const { conditionOf, frames, paintsOf } = require("./_shared");
const { resolveTimeout } = require("./timeouts");
const { SIZES, SKY, openHills, setSky } = require("./_hills");

test("the weather puts every place of the sky where the lens of the released cosmos puts it", async ({ page }) => {
  await openHills(page, "cloudy");
  for (const size of Object.values(SIZES)) {
    await page.setViewportSize(size);
    const worst = await page.evaluate(async () => {
      const [{ Sight }, { lens, place, skyView }] = await Promise.all([import("/js/sky/sight.js"), import("/cosmos/view.js")]);
      const radian = Math.PI / 180;
      const looks = [[180, 0, 180], [40, 0, 180], [200, 15, 90], [300, 40, 60], [180, 5, 30], [0, 0, 120], [150, 70, 60], [200, -30, 90], [180, -25, 47]].map(([azimuth, altitude, fov]) => ({ azimuth, altitude, fov }));
      const spots = [-5, 0, 12, 30, 55].flatMap((up) => [-0.45, -0.2, 0, 0.3, 0.45].map((side) => [up, side]));
      const off = (view) => {
        const real = lens(view, innerWidth, innerHeight);
        const sight = new Sight();
        sight.aim({ azimuth: view.azimuth, altitude: view.altitude, fov: view.fov, horizon: place(real, 0, view.azimuth).y / innerHeight }, innerWidth, innerHeight);
        return Math.max(...spots.map(([up, side]) => {
          const [az, alt] = [(view.azimuth + side * view.fov) * radian, up * radian];
          sight.place(Math.sin(az) * Math.cos(alt), Math.cos(az) * Math.cos(alt), Math.sin(alt));
          const spot = place(real, up, view.azimuth + side * view.fov);
          return Math.hypot(sight.x - spot.x, sight.y - spot.y);
        }));
      };
      return looks.flatMap((look) => [skyView(look, 52.5, null), skyView({}, 52.5, look)]).map(off);
    });
    expect(worst).toHaveLength(18);
    expect(Math.max(...worst), `pixels off at ${size.width}x${size.height}`).toBeLessThan(0.01);
  }
});

test("while the sky turns the weather draws at most once per told view, and a clear sky draws nothing at rest", async ({ page }) => {
  test.setTimeout(resolveTimeout(90_000));
  const pick = await openHills(page, "cloudy", { mode: "full" });
  const counts = await page.evaluate(async (tag) => {
    const [sky, layer] = [document.querySelector(tag), document.querySelector("weather-layer")];
    const [before, start] = [layer.paints, performance.now()];
    let told = 0;
    const count = () => (told += 1);
    document.addEventListener("cosmos:view", count);
    for (let step = 0; step < 60; step += 1) {
      sky.setAttribute("azimuth", String(120 + step));
      await new Promise((done) => requestAnimationFrame(done));
    }
    document.removeEventListener("cosmos:view", count);
    return { paints: layer.paints - before, told, seconds: (performance.now() - start) / 1000 };
  }, SKY);
  expect(counts.told).toBeGreaterThan(30);
  expect(counts.paints).toBeGreaterThanOrEqual(counts.told - 1);
  expect(counts.paints).toBeLessThanOrEqual(counts.told + Math.ceil(counts.seconds));
  pick.name = "clear";
  await page.reload();
  await expect.poll(() => conditionOf(page)).toBe("clear");
  await expect.poll(() => paintsOf(page)).toBeGreaterThan(0);
  const drawnIn = async (time) => {
    const drawn = await paintsOf(page);
    await page.waitForTimeout(resolveTimeout(time));
    return (await paintsOf(page)) - drawn;
  };
  await expect.poll(() => drawnIn(1500), { timeout: resolveTimeout(30_000) }).toBe(0);
  expect(await drawnIn(4000)).toBe(0);
});

test("explore mode keeps both pictures, thinner than before", async ({ page }) => {
  await openHills(page, "rain", { mode: "full", time: "2026-12-21T21:00:00Z" });
  const opacities = () => page.evaluate((tag) => [...document.querySelectorAll(`${tag} > [slot]`)].map((node) => Number(getComputedStyle(node).opacity)), SKY);
  expect(await opacities()).toEqual([1, 1]);
  await page.evaluate((tag) => document.querySelector(tag).explore(), SKY);
  await expect.poll(async () => Math.max(...(await opacities()))).toBeLessThan(0.5);
  expect(Math.min(...(await opacities()))).toBeGreaterThan(0.1);
  const drawn = await paintsOf(page);
  await expect.poll(() => paintsOf(page)).toBeGreaterThan(drawn);
});
