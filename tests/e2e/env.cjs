const { existsSync } = require("node:fs");
const { join } = require("node:path");

const cosmos = process.env.COSMOS_DIR || join(__dirname, "build", "cosmos");
const withCosmos = existsSync(join(cosmos, "ansible"));

const DEFAULTS = {
  APP_BASE_URL: "http://localhost:4174",
  CANONICAL_DOMAIN: "localhost",
  PRIMARY_DOMAIN: "localhost",
  COSMOS_DIR: cosmos,
  COSMOS_SERVICE_ENABLED: String(withCosmos),
  DESIGN_SERVICE_ENABLED: "true",
  WEATHER_API_KEY_SHA256: "",
  WEATHER_BURST: "20",
  WEATHER_CACHE_SERVER: "absent",
  WEATHER_LIBRARY_PATH: "/js/weather.js",
  WEATHER_PROVIDER: "",
  WEATHER_PROVIDER_HEADER: "X-Weather-Provider",
  WEATHER_QUOTAS_JSON: '{"open-meteo": 6, "brightsky": 6, "openweathermap": 20}',
  WEATHER_QUOTA_BURST: "10",
  WEATHER_RATE: "30",
};

if (process.env.CI && !withCosmos) {
  throw new Error(`CI must check out the released cosmos into ${cosmos} or name its folder in COSMOS_DIR`);
}

for (const [name, value] of Object.entries(DEFAULTS)) {
  process.env[name] ??= value;
}
