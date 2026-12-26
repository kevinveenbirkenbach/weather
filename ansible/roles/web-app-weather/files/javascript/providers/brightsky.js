// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {finite} from "../math.js";
import {SNOW_CM_PER_MM, code, fog, speed} from "./units.js";

export const CREDIT = "Source: Deutscher Wetterdienst, via Bright Sky";
export const LINK = "https://brightsky.dev/";
export const LICENCE = {licence: "CC BY 4.0", licenceUrl: "https://creativecommons.org/licenses/by/4.0/"};

export const CODES = {
  "clear-day": "clear", "clear-night": "clear", "partly-cloudy-day": "cloudy", "partly-cloudy-night": "cloudy", cloudy: "cloudy",
  fog: "fog", wind: "cloudy", rain: "rain", sleet: "rain", hail: "rain", snow: "snow", thunderstorm: "thunderstorm",
};

const WINDOWS = [10, 30, 60];
const KMH = "km/h";

const latest = (now, name) => WINDOWS.map((minutes) => now[`${name}_${minutes}`]).find(finite) ?? null;

function hourly(now) {
  const minutes = WINDOWS.find((window) => finite(now[`precipitation_${window}`]));
  return minutes ? (Number(now[`precipitation_${minutes}`]) * 60) / minutes : 0;
}

export function adapt(body) {
  const now = body.weather;
  const condition = code(CODES, now.icon);
  const amount = hourly(now);
  const snowing = condition === "snow";
  return {
    condition,
    cloud: now.cloud_cover / 100,
    rain: snowing ? 0 : amount,
    snow: snowing ? amount * SNOW_CM_PER_MM : 0,
    wind: {speed: speed(KMH, latest(now, "wind_speed")), gust: speed(KMH, latest(now, "wind_gust_speed")), direction: latest(now, "wind_direction")},
    fog: fog(now.visibility, condition),
    thunder: condition === "thunderstorm",
    temperature: now.temperature,
    updated: new Date(now.timestamp).toISOString(),
  };
}
