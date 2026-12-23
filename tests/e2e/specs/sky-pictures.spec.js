const { join } = require("node:path");
const { test, expect } = require("@playwright/test");
const { MOMENTS, STATES, frames } = require("./_shared");
const { resolveTimeout } = require("./timeouts");
const { SIZES, SKY, openHills } = require("./_hills");

const RATIO = 4.5;

const leastContrast = (page) =>
  page.evaluate((tag) => {
    const style = getComputedStyle(document.documentElement);
    const color = (name) => style.getPropertyValue(name).trim();
    const [width, height] = [320, 200];
    const context = new OffscreenCanvas(width, height).getContext("2d");
    const read = (fill) => {
      context.fillStyle = fill;
      context.fillRect(0, 0, width, height);
      return [...context.getImageData(0, 0, 1, 1).data];
    };
    const light = (rgb) => {
      const [r, g, b] = rgb.map((value) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const text = light(read(color("--cosmos-text")).slice(0, 3));
    const sky = context.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, color("--cosmos-sky-top"));
    sky.addColorStop(1, color("--cosmos-sky-bottom"));
    read(sky);
    for (const slot of ["air", "near"]) {
      const canvas = document.querySelector(`${tag} > [slot="${slot}"]`).shadowRoot.querySelector("canvas");
      if (canvas.width > 0) {
        context.drawImage(canvas, 0, 0, width, height);
      }
    }
    const { data } = context.getImageData(0, 0, width, height);
    let least = Infinity;
    for (let index = 0; index < data.length; index += 4) {
      const value = light([data[index], data[index + 1], data[index + 2]]);
      least = Math.min(least, (Math.max(text, value) + 0.05) / (Math.min(text, value) + 0.05));
    }
    return least;
  }, SKY);

for (const name of Object.keys(STATES)) {
  test(`${name} over the hills and over the released cosmos, at noon and at night, on a desktop and a phone`, async ({ page }, testInfo) => {
    test.setTimeout(resolveTimeout(90_000));
    for (const [moment, time] of Object.entries(MOMENTS)) {
      for (const [device, size] of Object.entries(SIZES)) {
        await page.setViewportSize(size);
        for (const [place, path] of [["hills", "/hills"], ["released", "/"]]) {
          await page.unrouteAll();
          await openHills(page, name, { time, path });
          await frames(page, 20);
          if (place === "hills") {
            expect(await leastContrast(page), `text on ${name} at ${moment}, ${device}`).toBeGreaterThanOrEqual(RATIO);
          }
          await page.screenshot({ path: join(testInfo.outputDir, `${place}-${name}-${moment}-${device}.png`) });
        }
      }
    }
  });
}
