// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {clamp, round} from "../math.js";

export const EMPTY = Object.freeze({cloud: 0, rain: 0, snow: 0, fog: 0, glow: 0, drift: 0, east: 0, north: 0});
export const FIELDS = Object.keys(EMPTY);
export const FULL_RAIN_MM = 8;
export const FULL_SNOW_CM = 2;
export const LEAST = 0.15;
const SAME = 5e-5;

const NO_FLOOR = Object.freeze({cloud: 0, rain: 0, snow: 0, fog: 0, glow: 0});
const FLOORS = {
  clear: NO_FLOOR,
  unknown: NO_FLOOR,
  cloudy: {...NO_FLOOR, cloud: 0.5},
  fog: {...NO_FLOOR, fog: 0.5},
  rain: {...NO_FLOOR, rain: 0.25, cloud: 0.6},
  snow: {...NO_FLOOR, snow: 0.25, cloud: 0.6},
  thunderstorm: {...NO_FLOOR, cloud: 0.8, glow: 1},
};

const intensity = (value, full) => (value > 0 ? Math.max(LEAST, clamp(Math.sqrt(value / full), 0, 1)) : 0);

export function viewRight(latitude) {
  return (latitude >= 0 ? 180 : 0) + 90;
}

export function drift(wind, latitude) {
  const toward = wind.direction + 180;
  return round(wind.speed * Math.cos(((toward - viewRight(latitude)) * Math.PI) / 180), 3);
}

export function carried(wind) {
  const toward = ((wind.direction + 180) * Math.PI) / 180;
  return {east: round(wind.speed * Math.sin(toward), 3), north: round(wind.speed * Math.cos(toward), 3)};
}

export function levelsOf(state, latitude) {
  if (!Object.hasOwn(FLOORS, state.condition)) {
    throw new TypeError(`levelsOf: condition "${state.condition}" is none of ${Object.keys(FLOORS).join(", ")}; settle the state first`);
  }
  const floor = FLOORS[state.condition];
  return {
    cloud: Math.max(state.cloud, floor.cloud),
    rain: Math.max(intensity(state.rain, FULL_RAIN_MM), floor.rain),
    snow: Math.max(intensity(state.snow, FULL_SNOW_CM), floor.snow),
    fog: Math.max(state.fog, floor.fog),
    glow: Math.max(state.thunder ? 1 : 0, floor.glow),
    drift: drift(state.wind, latitude),
    ...carried(state.wind),
  };
}

export function sameLevels(first, second) {
  return FIELDS.every((name) => Math.abs(first[name] - second[name]) < SAME);
}
