import {readFileSync} from "node:fs";

const FIXTURES = new URL("../../ansible/roles/web-app-weather/tests/e2e/playwright/fixtures/berlin/", import.meta.url);
const NOON = "2026-12-09T12:00:00Z";

export const recorded = (provider) => JSON.parse(readFileSync(new URL(`${provider}.json`, FIXTURES), "utf8"));

const RAINY_NOON = {
  "open-meteo": (body) => {
    body.utc_offset_seconds = 0;
    Object.assign(body.current, {
      time: NOON.slice(0, 16), interval: 900, temperature_2m: 4.1, weather_code: 61, cloud_cover: 100, rain: 0.1, showers: 0, snowfall: 0,
      wind_speed_10m: 18.7, wind_direction_10m: 248, wind_gusts_10m: 40.3, visibility: 9800,
    });
  },
  brightsky: (body) => {
    Object.assign(body.weather, {
      timestamp: NOON, icon: "rain", condition: "rain", cloud_cover: 100, precipitation_10: 0.1, temperature: 4.3, visibility: 12000,
      wind_speed_10: 19.1, wind_direction_10: 250, wind_gust_speed_10: 38.9,
    });
  },
  openweathermap: (body) => {
    Object.assign(body, {
      weather: [{id: 500, main: "Rain", description: "light rain", icon: "10d"}], main: {...body.main, temp: 4.2}, visibility: 10000,
      wind: {speed: 5.1, deg: 240, gust: 11.3}, rain: {"1h": 0.42}, snow: undefined, clouds: {all: 100}, dt: Date.parse(NOON) / 1000,
    });
  },
};

/**
 * Args:
 *   provider: "open-meteo", "brightsky" or "openweathermap".
 * Returns:
 *   the provider's recorded Berlin answer with the fields of one light-rain noon in Berlin (2026-12-09T12:00Z) set,
 *   so the three answers describe the same weather whatever Berlin had when the answer was recorded.
 */
export function rainyNoon(provider) {
  const body = recorded(provider);
  RAINY_NOON[provider](body);
  return body;
}
