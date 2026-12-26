// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {finite} from "../math.js";
import {SNOW_CM_PER_MM, code, fog} from "./units.js";

export const CREDIT = "Weather data provided by OpenWeather";
export const LINK = "https://openweathermap.org/";
export const LICENCE = {licence: "ODbL 1.0", licenceUrl: "https://opendatacommons.org/licenses/odbl/1-0/"};

const group = (condition, ids) => ids.map((id) => [id, condition]);

export const CODES = Object.fromEntries([
  ...group("thunderstorm", [200, 201, 202, 210, 211, 212, 221, 230, 231, 232, 781]),
  ...group("rain", [300, 301, 302, 310, 311, 312, 313, 314, 321, 500, 501, 502, 503, 504, 511, 520, 521, 522, 531, 611, 612, 613]),
  ...group("snow", [600, 601, 602, 615, 616, 620, 621, 622]),
  ...group("fog", [701, 711, 721, 731, 741, 751, 761, 762]),
  ...group("cloudy", [771, 802, 803, 804]),
  ...group("clear", [800, 801]),
]);

function lastHour(body, kind) {
  const fallen = body[kind];
  if (fallen === undefined || fallen === null || !Object.hasOwn(fallen, "1h")) {
    return 0;
  }
  if (!finite(fallen["1h"])) {
    throw new TypeError(`OpenWeatherMap answer carries a ${kind}.1h that is no number`);
  }
  return Number(fallen["1h"]);
}

export function adapt(body) {
  const condition = code(CODES, body.weather?.[0]?.id);
  return {
    condition,
    cloud: body.clouds?.all / 100,
    rain: lastHour(body, "rain"),
    snow: lastHour(body, "snow") * SNOW_CM_PER_MM,
    wind: {speed: body.wind?.speed, gust: body.wind?.gust, direction: body.wind?.deg},
    fog: fog(body.visibility, condition),
    thunder: condition === "thunderstorm",
    temperature: body.main?.temp,
    updated: new Date(body.dt * 1000).toISOString(),
  };
}
