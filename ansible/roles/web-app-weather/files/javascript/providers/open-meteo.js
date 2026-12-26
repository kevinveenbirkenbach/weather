// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {finite} from "../math.js";
import {centimetres, code, fog, metres, millimetres, speed, temperature} from "./units.js";

export const CREDIT = "Weather data by Open-Meteo.com";
export const LINK = "https://open-meteo.com/";
export const LICENCE = {licence: "CC BY 4.0", licenceUrl: "https://creativecommons.org/licenses/by/4.0/"};

export const CODES = {
  0: "clear", 1: "clear", 2: "cloudy", 3: "cloudy", 45: "fog", 48: "fog",
  51: "rain", 53: "rain", 55: "rain", 56: "rain", 57: "rain", 61: "rain", 63: "rain", 65: "rain", 66: "rain", 67: "rain",
  71: "snow", 73: "snow", 75: "snow", 77: "snow", 80: "rain", 81: "rain", 82: "rain", 85: "snow", 86: "snow",
  95: "thunderstorm", 96: "thunderstorm", 99: "thunderstorm",
};

const COUNTED = ["interval", "rain", "showers", "snowfall"];

function complete(body) {
  const now = body.current;
  const missing = COUNTED.filter((name) => !finite(now[name])).map((name) => `current.${name}`);
  if (!finite(body.utc_offset_seconds)) {
    missing.push("utc_offset_seconds");
  }
  if (missing.length > 0) {
    throw new TypeError(`Open-Meteo answer lacks ${missing.join(", ")}; the query of WEATHER_PROVIDERS.open-meteo in vars/main.yml asks for each`);
  }
  return now;
}

export function adapt(body) {
  const now = complete(body);
  const units = body.current_units ?? {};
  const hours = Number(now.interval) / 3600;
  const condition = code(CODES, now.weather_code);
  return {
    condition,
    cloud: now.cloud_cover / 100,
    rain: millimetres(units.rain, Number(now.rain) + Number(now.showers)) / hours,
    snow: centimetres(units.snowfall, now.snowfall) / hours,
    wind: {speed: speed(units.wind_speed_10m, now.wind_speed_10m), gust: speed(units.wind_gusts_10m, now.wind_gusts_10m), direction: now.wind_direction_10m},
    fog: fog(metres(units.visibility, now.visibility), condition),
    thunder: condition === "thunderstorm",
    temperature: temperature(units.temperature_2m, now.temperature_2m),
    updated: instant(now.time, body.utc_offset_seconds),
  };
}

function instant(time, offset) {
  const ms = typeof time === "number" ? time * 1000 : Date.parse(`${time}Z`) - Number(offset) * 1000;
  return new Date(ms).toISOString();
}
