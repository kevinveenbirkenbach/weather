const { createHash } = require("node:crypto");
const { test, expect } = require("@playwright/test");
const { resolveTimeout } = require("./timeouts");
const { decodeDotenvQuotedValue, gotoOnion, normalizeBaseUrl, requireDotenvValue } = require("./personas");

const appBaseUrl = normalizeBaseUrl(requireDotenvValue(process.env.APP_BASE_URL, "APP_BASE_URL"));
const canonicalDomain = requireDotenvValue(process.env.CANONICAL_DOMAIN, "CANONICAL_DOMAIN");
const primaryDomain = requireDotenvValue(process.env.PRIMARY_DOMAIN, "PRIMARY_DOMAIN");
const libraryPath = requireDotenvValue(process.env.WEATHER_LIBRARY_PATH, "WEATHER_LIBRARY_PATH");
const pinnedProvider = decodeDotenvQuotedValue(process.env.WEATHER_PROVIDER);
const keyDigest = decodeDotenvQuotedValue(process.env.WEATHER_API_KEY_SHA256);
const PROVIDER_HEADER = requireDotenvValue(process.env.WEATHER_PROVIDER_HEADER, "WEATHER_PROVIDER_HEADER");
const clientRate = Number(requireDotenvValue(process.env.WEATHER_RATE, "WEATHER_RATE"));
const clientBurst = Number(requireDotenvValue(process.env.WEATHER_BURST, "WEATHER_BURST"));
const quotas = JSON.parse(requireDotenvValue(process.env.WEATHER_QUOTAS_JSON, "WEATHER_QUOTAS_JSON"));
const quotaBurst = Number(requireDotenvValue(process.env.WEATHER_QUOTA_BURST, "WEATHER_QUOTA_BURST"));

const OWN_ORIGIN = `https://www.${primaryDomain}`;
const BERLIN = "52.5/13.4";
const BERLIN_PLACE = { latitude: "52.52", longitude: "13.405" };
const PLACE = { latitude: "52.37", longitude: "4.9" };
const BY_PLACE = { "52.5/13.4": "brightsky", "48.9/2.3": "open-meteo", "47.6/9.4": "open-meteo", "54.1/7.9": "open-meteo" };
const RAIN_IN = {
  "open-meteo": (body) => ({ ...body, current: { ...body.current, weather_code: 61, rain: 0.1 } }),
  brightsky: (body) => ({ ...body, weather: { ...body.weather, icon: "rain", condition: "rain", precipitation_10: 0.1 } }),
  openweathermap: (body) => ({ ...body, weather: [{ id: 500, main: "Rain", description: "light rain", icon: "10d" }], rain: { "1h": 0.42 } }),
};
const BERLIN_RAIN = Object.fromEntries(
  Object.entries(RAIN_IN).map(([provider, rain]) => [provider, rain(require(`./fixtures/berlin/${provider}.json`))])
);
const CREDIT_LINKS = { "open-meteo": "https://open-meteo.com/", brightsky: "https://brightsky.dev/", openweathermap: "https://openweathermap.org/" };
const MALFORMED = [
  "/current/52.52/13.4.json",
  "/current/52.5/13.41.json",
  "/current/52/13.4.json",
  "/current/052.5/13.4.json",
  "/current/90.1/0.0.json",
  "/current/-90.1/0.0.json",
  "/current/0.0/180.1.json",
  "/current/0.0/-180.1.json",
  "/current/0.0/180.0.json",
  "/current/-0.0/13.4.json",
  "/current/52.5/-0.0.json",
  "/current/90.0/13.4.json",
  "/current/-90.0/13.4.json",
  "/current/52.5/13.4",
  "/current/52.5/13.4.json%0A",
  "/current/52.5/13.4.json.bak",
  "/current/52.5/13.4/1.json",
  "/current/north/east.json",
];
const SEA_LATITUDE = (-40 - Math.floor(Math.random() * 200) / 10).toFixed(1);
const SEA_OFFSET = Math.floor(Math.random() * 500);
const uncachedCell = (index) => `${SEA_LATITUDE}/${(-179.9 + (SEA_OFFSET + index) / 10).toFixed(1)}`;
const MOMENTS = { noon: "2026-06-21T11:10:00Z", night: "2026-12-21T21:00:00Z" };
const CELL_REQUEST = /\/current\/-?\d{1,2}\.\d\/-?\d{1,3}\.\d\.json$/;
const RELEASE_STAMP = /\?v=([0-9a-f]{12})$/;
const IMPORTS = /\bfrom\s*["']([^"']+)["']/g;

const meteo = ({ code, cloud, rain, snow, visibility }) => ({
  utc_offset_seconds: 0,
  current_units: {
    temperature_2m: "°C", cloud_cover: "%", rain: "mm", showers: "mm", snowfall: "cm",
    wind_speed_10m: "km/h", wind_direction_10m: "°", wind_gusts_10m: "km/h", visibility: "m",
  },
  current: {
    time: "2026-12-09T12:00", interval: 900, temperature_2m: 4.1, weather_code: code, cloud_cover: cloud, rain, showers: 0,
    snowfall: snow, wind_speed_10m: 18, wind_direction_10m: 270, wind_gusts_10m: 30, visibility,
  },
});
const STATES = {
  clear: meteo({ code: 0, cloud: 5, rain: 0, snow: 0, visibility: 20000 }),
  cloudy: meteo({ code: 3, cloud: 95, rain: 0, snow: 0, visibility: 20000 }),
  fog: meteo({ code: 45, cloud: 100, rain: 0, snow: 0, visibility: 150 }),
  rain: meteo({ code: 63, cloud: 100, rain: 0.8, snow: 0, visibility: 20000 }),
  snow: meteo({ code: 73, cloud: 100, rain: 0, snow: 0.3, visibility: 20000 }),
  thunderstorm: meteo({ code: 95, cloud: 100, rain: 1.5, snow: 0, visibility: 20000 }),
};

const askFrom = (page, path, origin, headers) =>
  page.request.get(`${appBaseUrl}${path}`, { headers: { ...(origin ? { Origin: origin } : {}), ...headers }, timeout: resolveTimeout(30_000) });
const ask = (page, path) => askFrom(page, path, OWN_ORIGIN, {});
const providerOf = (response) => response.headers()[PROVIDER_HEADER.toLowerCase()];
const fetched = async (page, cell) => {
  let response = null;
  await expect
    .poll(
      async () => {
        response = await ask(page, `/current/${cell}.json`);
        return response.status();
      },
      { message: `${cell} is fetched within the client's share of misses`, intervals: [resolveTimeout(5_000)], timeout: resolveTimeout(90_000) }
    )
    .not.toBe(429);
  return response;
};
const needsCacheServer = (reason) => test.skip(process.env.WEATHER_CACHE_SERVER === "absent", `no cache server in this run: ${reason}`);
const sha256 = (text) => createHash("sha256").update(text).digest("hex");
const frames = (page, count) =>
  page.evaluate((left) => new Promise((done) => {
    const step = () => (--left > 0 ? requestAnimationFrame(step) : done());
    requestAnimationFrame(step);
  }), count);
const layer = (page) => page.locator("weather-layer");
const canvases = (target) => target.locator("weather-layer canvas, cosmos-sky > [slot] canvas").count();
const paintsOf = (page) => page.evaluate(() => document.querySelector("weather-layer").paints);
const panelOpen = (page) => page.evaluate(() => window.weather.settings.open);
const conditionOf = (page) => page.evaluate(() => document.documentElement.getAttribute("data-weather-condition"));
const pinPlace = (target, place) =>
  target.evaluate((values) => {
    const element = document.querySelector("weather-layer");
    for (const [name, value] of Object.entries(values)) {
      element.setAttribute(name, value);
    }
  }, place);
const routeStates = async (page, name) => {
  const pick = { name };
  await page.route(CELL_REQUEST, (route) =>
    route.fulfill({ status: 200, contentType: "application/json", headers: { [PROVIDER_HEADER]: "open-meteo" }, body: JSON.stringify(STATES[pick.name]) }));
  return pick;
};
const openPage = async (page, place) => {
  const response = await gotoOnion(page, `${appBaseUrl}/`);
  await pinPlace(page, place);
  return response;
};
const servePage = async (page, path, body, headers = {}) => {
  const url = `${appBaseUrl}${path}`;
  await page.route(url, (route) => route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", headers, body }));
  return gotoOnion(page, url);
};
const digests = (texts) => {
  const text = texts.join("\n");
  const tokens = [...text.split(/[^A-Za-z0-9._~-]+/), ...text.split(/[^A-Za-z0-9]+/)];
  return new Set(tokens.filter(Boolean).map(sha256));
};
const scanned = async (page, run) => {
  const texts = [];
  const failures = [];
  const pending = [];
  page.on("response", (response) =>
    pending.push(
      response
        .allHeaders()
        .then(async (headers) => {
          texts.push(response.url(), ...Object.entries(headers).flat());
          if (response.status() < 300 || response.status() >= 400) {
            texts.push(await response.text());
          }
        })
        .catch((error) => failures.push(`${response.url()}: ${error.message}`))
    ));
  await run(texts);
  await Promise.all(pending);
  return { texts, failures };
};

module.exports = {
  appBaseUrl,
  canonicalDomain,
  primaryDomain,
  libraryPath,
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
  BERLIN_RAIN,
  CREDIT_LINKS,
  MALFORMED,
  uncachedCell,
  MOMENTS,
  CELL_REQUEST,
  RELEASE_STAMP,
  IMPORTS,
  STATES,
  ask,
  askFrom,
  providerOf,
  fetched,
  sha256,
  frames,
  layer,
  canvases,
  paintsOf,
  panelOpen,
  conditionOf,
  pinPlace,
  routeStates,
  openPage,
  servePage,
  digests,
  scanned,
  needsCacheServer,
};
