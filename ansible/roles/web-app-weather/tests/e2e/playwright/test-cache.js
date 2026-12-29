const { test, expect } = require("@playwright/test");
const { resolveTimeout } = require("./timeouts");
const {
  appBaseUrl,
  primaryDomain,
  pinnedProvider,
  keyDigest,
  PROVIDER_HEADER,
  clientRate,
  clientBurst,
  quotas,
  quotaBurst,
  OWN_ORIGIN,
  BERLIN,
  BERLIN_PLACE,
  PLACE,
  BY_PLACE,
  MALFORMED,
  uncachedCell,
  CELL_REQUEST,
  STATES,
  ask,
  askFrom,
  providerOf,
  fetched,
  sha256,
  conditionOf,
  openPage,
  digests,
  scanned,
  needsCacheServer,
} = require("./_shared");

test.describe("the cell cache", () => {
  test.describe.configure({ mode: "serial" });

  test("a cell answers the provider's JSON as inert JSON with its provider, and the same the second time without a word on the cache", async ({ page }) => {
    needsCacheServer("the cache and the inert headers come from the front proxy");
    test.setTimeout(resolveTimeout(120_000));
    const first = await fetched(page, BERLIN);
    expect(first.status()).toBe(200);
    expect(first.headers()["content-type"]).toBe("application/json");
    expect(first.headers()["x-content-type-options"]).toBe("nosniff");
    expect(first.headers()["content-security-policy"]).toBe("default-src 'none'; sandbox");
    expect(await first.json()).toBeTruthy();
    expect(providerOf(first)).toBe(pinnedProvider || BY_PLACE[BERLIN]);
    const second = await ask(page, `/current/${BERLIN}.json`);
    expect(second.status()).toBe(200);
    expect(await second.text(), "the second request gets the same answer").toBe(await first.text());
    expect(second.headers()["x-cache-status"], "no answer tells whether somebody asked for the cell before").toBeUndefined();
    expect(second.headers()["set-cookie"], "the cache passes no provider cookie").toBeUndefined();
  });

  test("a Range request gets the whole answer and a HEAD request the answer's headers", async ({ page }) => {
    needsCacheServer("the front proxy drops the Range header, the local server never saw one");
    const whole = await ask(page, `/current/${BERLIN}.json`);
    const ranged = await askFrom(page, `/current/${BERLIN}.json`, OWN_ORIGIN, { Range: "bytes=0-9", "Accept-Encoding": "identity" });
    expect(ranged.status(), "a range of a provider answer is never served").toBe(200);
    expect(ranged.headers()["content-range"]).toBeUndefined();
    expect(await ranged.text()).toBe(await whole.text());
    const head = await page.request.fetch(`${appBaseUrl}/current/${BERLIN}.json`, { method: "HEAD", headers: { Origin: OWN_ORIGIN }, timeout: resolveTimeout(30_000) });
    expect(head.status()).toBe(200);
    expect(head.headers()["content-type"]).toBe("application/json");
    expect(head.headers()["x-content-type-options"]).toBe("nosniff");
    expect(await head.text()).toBe("");
  });

  test("German cells go to Bright Sky and every other cell to Open-Meteo, unless one provider is pinned", async ({ page }) => {
    needsCacheServer("the front proxy's cell map picks the provider");
    test.setTimeout(resolveTimeout(300_000));
    for (const [cell, provider] of Object.entries(BY_PLACE)) {
      const response = await fetched(page, cell);
      expect(providerOf(response), `${cell} is asked from its provider`).toBe(pinnedProvider || provider);
      if (pinnedProvider !== "brightsky" || provider === "brightsky") {
        expect(response.status(), `${cell} answers`).toBe(200);
      }
    }
  });

  test("a provider's answer other than 200 becomes the role's own 502 (runs with Bright Sky pinned)", async ({ page }) => {
    needsCacheServer("the front proxy turns a provider's error into the role's own answer");
    test.skip(pinnedProvider !== "brightsky", "only Bright Sky answers a valid cell with an error: 404 where no station is near, as in the open sea");
    test.setTimeout(resolveTimeout(120_000));
    const response = await fetched(page, uncachedCell(0));
    expect(response.status()).toBe(502);
    expect(response.headers()["content-type"]).toBe("application/json");
    expect(response.headers()["x-content-type-options"]).toBe("nosniff");
    expect(await response.json()).toEqual({ error: "provider unavailable" });
  });

  test("a malformed or out-of-range cell answers 404 without a provider request", async ({ page }) => {
    needsCacheServer("the front proxy's cell map refuses a malformed cell");
    for (const path of MALFORMED) {
      const response = await ask(page, path);
      expect(response.status(), `${path} must not reach a provider`).toBe(404);
      expect(providerOf(response), `${path} names no provider`).toBeUndefined();
    }
  });

  test("own origins get the CORS grant, foreign, lookalike and cross-site embedding requests get 403, a request without Origin is answered", async ({ page }) => {
    needsCacheServer("the front proxy grants and refuses origins");
    const own = await ask(page, `/current/${BERLIN}.json`);
    expect(own.status()).toBe(200);
    expect(own.headers()["access-control-allow-origin"]).toBe(OWN_ORIGIN);
    expect(own.headers()["vary"]).toMatch(/\bOrigin\b/);
    expect((own.headers()["access-control-expose-headers"] || "").split(/,\s*/)).toContain(PROVIDER_HEADER);
    const bare = await askFrom(page, `/current/${BERLIN}.json`, null, {});
    expect(bare.status(), "the standalone page's own requests carry no Origin").toBe(200);
    const sibling = await askFrom(page, `/current/${BERLIN}.json`, OWN_ORIGIN, { "Sec-Fetch-Site": "same-site" });
    expect(sibling.status(), "a fetch from an app of the deployment is answered").toBe(200);
    const allowed = await askFrom(page, `/current/${BERLIN}.json`, OWN_ORIGIN, { "Sec-Fetch-Site": "cross-site" });
    expect(allowed.status(), "a cross-site fetch from an origin the pattern allows is answered").toBe(200);
    expect(allowed.headers()["access-control-allow-origin"]).toBe(OWN_ORIGIN);
    for (const origin of ["https://evil.example", `https://${primaryDomain}.evil.example`, `https://evil${primaryDomain}`, "null"]) {
      const refused = await askFrom(page, `/current/${BERLIN}.json`, origin, {});
      expect(refused.status(), `origin ${origin} must not get a cell`).toBe(403);
      expect(refused.headers()["access-control-allow-origin"], `origin ${origin} gets no CORS grant`).toBeUndefined();
    }
    const embedded = await askFrom(page, `/current/${BERLIN}.json`, null, { "Sec-Fetch-Site": "cross-site", "Sec-Fetch-Dest": "image" });
    expect(embedded.status(), "an image or script tag on a foreign page gets no cell").toBe(403);
  });

  test("the API key reaches no browser in a header, a body or a URL (skipped without a configured key)", async ({ page }) => {
    needsCacheServer("the key lives in the front proxy's configuration only");
    expect(process.env.WEATHER_API_KEY_SHA256, "playwright.env names the key digest, empty without a key").toBeDefined();
    test.skip(!keyDigest, "no WEATHER_API_KEY is set, so there is no key to hide");
    expect(keyDigest, "the key digest is a SHA-256").toMatch(/^[0-9a-f]{64}$/);
    const { texts, failures } = await scanned(page, async (collected) => {
      await openPage(page, BERLIN_PLACE);
      await expect.poll(() => conditionOf(page)).not.toBe("unknown");
      for (const path of [`/current/${BERLIN}.json`, "/current/48.9/2.3.json", MALFORMED[0]]) {
        const response = await ask(page, path);
        collected.push(response.url(), ...Object.entries(response.headers()).flat(), await response.text());
      }
    });
    expect(failures, "every response the page received was scanned").toEqual([]);
    expect(digests(texts).has(keyDigest), "a response carried the API key").toBe(false);
  });

  test("misses above the hop's limits are refused behind the cache while a cell of the same provider cached earlier keeps answering", async ({ page }) => {
    needsCacheServer("the hop behind the front proxy's cache counts the misses");
    const control = "48.9/2.3";
    const provider = pinnedProvider || BY_PLACE[control];
    test.skip(provider === "brightsky", "Bright Sky has no station near the open-sea cells this test asks");
    const interval = (60_000 / clientRate) * 1.25;
    const share = (interval / 60_000) * quotas[provider];
    const most = share < 1 ? Math.ceil((quotaBurst + 1) / (1 - share)) + 2 : quotaBurst + 3;
    test.setTimeout(resolveTimeout(most * interval + 60_000));
    const before = await ask(page, `/current/${control}.json`);
    expect(before.status(), `${control} was cached by the provider test`).toBe(200);
    const refused = [];
    for (let index = 0; index < most; index += 1) {
      const response = await ask(page, `/current/${uncachedCell(index)}.json`);
      expect(providerOf(response), `${uncachedCell(index)} goes to ${provider}`).toBe(provider);
      if (response.status() === 429) {
        refused.push(response);
      } else {
        expect(response.status(), `${uncachedCell(index)} is fetched`).toBe(200);
      }
      await page.waitForTimeout(interval);
    }
    expect(refused.length, `some of ${most} new cells are refused`).toBeGreaterThan(0);
    for (const response of refused) {
      expect(await response.json(), "the refusal comes from behind the cache, not from the client limit in front of it").toEqual({ error: "too many requests" });
    }
    const after = await ask(page, `/current/${control}.json`);
    expect(after.status(), `${control} still answers after the refused misses`).toBe(200);
    expect(await after.text(), `${control} answers from the cache, not from its provider`).toBe(await before.text());
  });

  test("a client above its own limit gets 429 in front of the cache, and a request within it passes", async ({ page }) => {
    needsCacheServer("the front proxy counts the requests of a client");
    await expect
      .poll(async () => (await ask(page, `/current/${BERLIN}.json`)).status(), { message: "a request within the client limit passes", timeout: resolveTimeout(60_000) })
      .toBe(200);
    const answers = await Promise.all(Array.from({ length: clientBurst + 5 }, () => ask(page, `/current/${BERLIN}.json`)));
    const refused = answers.filter((response) => response.status() === 429);
    expect(refused.length, "the requests above the client's burst are refused").toBeGreaterThan(0);
    for (const response of refused) {
      expect(response.headers()["content-type"], "the client limit refuses in front of the cache, whose refusal is JSON").not.toBe("application/json");
    }
    const passed = await Promise.all(answers.filter((response) => response.status() === 200).map((response) => response.text()));
    expect(new Set(passed).size, "a cached cell costs no provider request, so all get the one stored answer").toBe(1);
  });
});

test("the key scanner finds a key planted in a routed answer", async ({ page }) => {
  const planted = `planted${Date.now()}${Math.floor(Math.random() * 1e9)}`;
  await page.route(CELL_REQUEST, (route) =>
    route.fulfill({ status: 200, contentType: "application/json", headers: { [PROVIDER_HEADER]: "open-meteo" }, body: JSON.stringify({ ...STATES.rain, planted }) }));
  const { texts, failures } = await scanned(page, async () => {
    await openPage(page, PLACE);
    await expect.poll(() => conditionOf(page)).toBe("rain");
  });
  expect(failures, "every response the page received was scanned").toEqual([]);
  expect(digests(texts).has(sha256(planted)), "the scanner sees the planted key").toBe(true);
});
