const { test, expect } = require("@playwright/test");
const { expectHstsWhenTls, gotoOnion, ownResponseHeaders } = require("./personas");
const { resolveTimeout } = require("./timeouts");
const {
  appBaseUrl,
  canonicalDomain,
  libraryPath,
  RELEASE_STAMP,
  IMPORTS,
  layer,
} = require("./_shared");

test("the standalone page answers on its canonical domain with TLS", async ({ page }) => {
  const response = await gotoOnion(page, `${appBaseUrl}/`);
  expect(response, "Expected a weather page response").toBeTruthy();
  expect(response.status(), "Expected the weather page to answer below 400").toBeLessThan(400);
  expect(response.url().includes(canonicalDomain), `Expected canonical domain "${canonicalDomain}"`).toBe(true);
  expectHstsWhenTls(await ownResponseHeaders(response), appBaseUrl, "Weather");
  await expect(layer(page)).toHaveCount(1);
});

test("the library is published with the release hash on every import and served as JavaScript", async ({ page }) => {
  const seen = new Map();
  const queue = [new URL(libraryPath, `${appBaseUrl}/`).href];
  while (queue.length > 0) {
    const url = queue.shift();
    if (seen.has(url)) {
      continue;
    }
    const response = await page.request.get(url, { timeout: resolveTimeout(30_000) });
    expect(response.status(), `${url} must be served`).toBe(200);
    expect(response.headers()["content-type"] || "", `${url} must be JavaScript`).toMatch(/javascript/);
    const body = await response.text();
    seen.set(url, body);
    for (const [, specifier] of body.matchAll(IMPORTS)) {
      expect(specifier, `${url} imports ${specifier} with the release hash`).toMatch(RELEASE_STAMP);
      queue.push(new URL(specifier, url).href);
    }
  }
  const releases = new Set([...seen.keys()].slice(1).map((url) => url.match(RELEASE_STAMP)[1]));
  expect(seen.size, "the entry imports its sibling modules").toBeGreaterThan(1);
  expect(releases.size, "every import carries the same release hash").toBe(1);
});
