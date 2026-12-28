import {test} from "node:test";
import assert from "node:assert/strict";
import * as weather from "../ansible/roles/web-app-weather/files/javascript/weather.mjs";
import {rainyNoon, recorded} from "./support/berlin.mjs";

const PROVIDERS = ["open-meteo", "brightsky", "openweathermap"];
const SIX = ["clear", "cloudy", "fog", "rain", "snow", "thunderstorm"];
const TOLERANCE = {cloud: 0.15, rain: 0.5, snow: 0.2, fog: 0.2, temperature: 1.5, speed: 1.5, gust: 3, direction: 30};
const DOCUMENTED = {
  "open-meteo": [0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 99],
  brightsky: ["clear-day", "clear-night", "partly-cloudy-day", "partly-cloudy-night", "cloudy", "fog", "wind", "rain", "sleet", "snow", "hail", "thunderstorm"],
  openweathermap: [
    200, 201, 202, 210, 211, 212, 221, 230, 231, 232, 300, 301, 302, 310, 311, 312, 313, 314, 321,
    500, 501, 502, 503, 504, 511, 520, 521, 522, 531, 600, 601, 602, 611, 612, 613, 615, 616, 620, 621, 622,
    701, 711, 721, 731, 741, 751, 761, 762, 771, 781, 800, 801, 802, 803, 804,
  ],
};
const UNDOCUMENTED = {"open-meteo": [4, 100, -1, "constructor", null], brightsky: ["tornado", "constructor", null], openweathermap: [199, 900, "toString", null]};

const RECORDED_INSTANT = {"open-meteo": (body) => `${body.current.time}Z`, brightsky: (body) => body.weather.timestamp};
const turn = (first, second) => Math.abs((((first - second + 540) % 360) + 360) % 360 - 180);

function near(actual, expected, delta, label) {
  assert.ok(Math.abs(actual - expected) <= delta, `${label}: ${actual} is not within ${delta} of ${expected}`);
}

function withCode(provider, code) {
  const body = recorded(provider);
  if (provider === "open-meteo") {
    body.current.weather_code = code;
  } else if (provider === "brightsky") {
    body.weather.icon = code;
  } else {
    body.weather[0].id = code;
  }
  return body;
}

function agree(states, label) {
  const [first, ...others] = states;
  for (const other of others) {
    const pair = `${label} ${first.provider}/${other.provider}`;
    assert.equal(other.condition, first.condition, `${pair} condition`);
    assert.equal(other.thunder, first.thunder, `${pair} thunder`);
    for (const name of ["cloud", "rain", "snow", "fog", "temperature"]) {
      near(other[name], first[name], TOLERANCE[name], `${pair} ${name}`);
    }
    near(other.wind.speed, first.wind.speed, TOLERANCE.speed, `${pair} wind speed`);
    near(other.wind.gust, first.wind.gust, TOLERANCE.gust, `${pair} wind gust`);
    assert.ok(turn(other.wind.direction, first.wind.direction) <= TOLERANCE.direction, `${pair} wind direction`);
    assert.equal(other.updated, first.updated, `${pair} updated`);
  }
}

test("the recorded Berlin answers of Open-Meteo and Bright Sky map to a known condition, a temperature and the instant the provider names", () => {
  for (const [provider, instant] of Object.entries(RECORDED_INSTANT)) {
    const body = recorded(provider);
    const state = weather.adapt(provider, body);
    assert.ok(SIX.includes(state.condition), `${provider}: ${state.condition}`);
    assert.equal(typeof state.temperature, "number", provider);
    assert.equal(state.updated, new Date(instant(body)).toISOString(), provider);
    assert.equal(state.provider, provider);
  }
});

test("the three providers' answers for one rainy noon in Berlin map to one condition and to values within the named tolerances", () => {
  const states = PROVIDERS.map((provider) => weather.adapt(provider, rainyNoon(provider)));
  agree(states, "berlin");
  assert.equal(states[0].condition, "rain");
  for (const [index, state] of states.entries()) {
    assert.equal(state.provider, PROVIDERS[index]);
    assert.equal(typeof state.credit, "string");
    assert.ok(state.credit.length > 0);
    for (const url of [state.creditUrl, state.licenceUrl]) {
      assert.equal(new URL(url).protocol, "https:");
    }
    assert.ok(state.licence.length > 0);
  }
});

test("snow converts to centimetres per hour alike for every provider", () => {
  const meteo = rainyNoon("open-meteo");
  Object.assign(meteo.current, {weather_code: 73, rain: 0, showers: 0, snowfall: 0.175, temperature_2m: -1.2});
  const sky = rainyNoon("brightsky");
  Object.assign(sky.weather, {icon: "snow", condition: "snow", precipitation_10: 1 / 6, temperature: -1});
  const owm = rainyNoon("openweathermap");
  Object.assign(owm, {weather: [{id: 601, main: "Snow", description: "snow", icon: "13d"}], rain: undefined, snow: {"1h": 1}, main: {...owm.main, temp: -1.1}});
  const states = [weather.adapt("open-meteo", meteo), weather.adapt("brightsky", sky), weather.adapt("openweathermap", owm)];
  agree(states, "snow");
  near(states[0].snow, 0.7, 0.01, "open-meteo snow per hour");
  assert.ok(states.every((state) => state.rain === 0));
});

test("Open-Meteo answers in other units map to the same state", () => {
  const metric = recorded("open-meteo");
  const imperial = recorded("open-meteo");
  Object.assign(imperial.current_units, {temperature_2m: "°F", rain: "inch", showers: "inch", wind_speed_10m: "m/s", wind_gusts_10m: "m/s", visibility: "ft"});
  Object.assign(imperial.current, {
    temperature_2m: (metric.current.temperature_2m * 9) / 5 + 32,
    rain: metric.current.rain / 25.4,
    wind_speed_10m: metric.current.wind_speed_10m / 3.6,
    wind_gusts_10m: metric.current.wind_gusts_10m / 3.6,
    visibility: metric.current.visibility / 0.3048,
  });
  assert.deepEqual(weather.adapt("open-meteo", imperial), weather.adapt("open-meteo", metric));
});

test("every weather code a provider documents maps to exactly one of the six conditions", () => {
  for (const provider of PROVIDERS) {
    const table = weather.PROVIDERS[provider].CODES;
    assert.deepEqual(Object.keys(table).sort(), DOCUMENTED[provider].map(String).sort(), `${provider} table`);
    for (const code of DOCUMENTED[provider]) {
      const condition = weather.adapt(provider, withCode(provider, code)).condition;
      assert.ok(SIX.includes(condition), `${provider} ${code}: ${condition}`);
      assert.equal(condition, table[code]);
    }
  }
});

test("an undocumented code maps to unknown", () => {
  for (const provider of PROVIDERS) {
    for (const code of UNDOCUMENTED[provider]) {
      assert.equal(weather.adapt(provider, withCode(provider, code)).condition, "unknown", `${provider} ${code}`);
    }
  }
});

test("thunder is true exactly for thunderstorm codes", () => {
  for (const provider of PROVIDERS) {
    for (const code of DOCUMENTED[provider]) {
      const state = weather.adapt(provider, withCode(provider, code));
      assert.equal(state.thunder, state.condition === "thunderstorm", `${provider} ${code}`);
    }
  }
});

test("an unknown provider name yields no state", () => {
  assert.equal(weather.adapt("darksky", recorded("open-meteo")), null);
  assert.equal(weather.adapt("constructor", recorded("open-meteo")), null);
});

test("settling clamps shares, drops negative amounts and wraps the wind direction", () => {
  const state = weather.settle({condition: "hail", cloud: 1.4, rain: -2, snow: "x", fog: -0.1, wind: {speed: 3, gust: 1, direction: -90}, temperature: "", updated: "never"});
  assert.equal(state.condition, "unknown");
  assert.equal(state.cloud, 1);
  assert.equal(state.rain, 0);
  assert.equal(state.snow, 0);
  assert.equal(state.fog, 0);
  assert.deepEqual(state.wind, {speed: 3, gust: 3, direction: 270});
  assert.equal(state.temperature, null);
  assert.equal(state.updated, null);
});
