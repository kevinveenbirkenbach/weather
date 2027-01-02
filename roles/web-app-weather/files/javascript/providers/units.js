// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {clamp, finite} from "../math.js";

export const SNOW_CM_PER_MM = 0.7;
export const FOG_VISIBILITY = {dense: 200, clear: 5000};

const SPEED = {"m/s": 1, "km/h": 1 / 3.6, mph: 0.44704, "mp/h": 0.44704, kn: 0.514444};
const factor = (table, unit) => (Object.hasOwn(table, unit) ? table[unit] : 1);
const number = (value) => (finite(value) ? Number(value) : null);

export function code(table, value) {
  const key = String(value);
  return Object.hasOwn(table, key) ? table[key] : "unknown";
}

export function speed(unit, value) {
  return finite(value) ? Number(value) * factor(SPEED, unit) : null;
}

export function temperature(unit, value) {
  return finite(value) && unit === "°F" ? ((Number(value) - 32) * 5) / 9 : number(value);
}

export function millimetres(unit, value) {
  return finite(value) && unit === "inch" ? Number(value) * 25.4 : number(value);
}

export function centimetres(unit, value) {
  return finite(value) && unit === "inch" ? Number(value) * 2.54 : number(value);
}

export function metres(unit, value) {
  return finite(value) && unit === "ft" ? Number(value) * 0.3048 : number(value);
}

export function fog(visibility, condition) {
  if (!finite(visibility)) {
    return condition === "fog" ? 1 : 0;
  }
  return clamp((FOG_VISIBILITY.clear - Number(visibility)) / (FOG_VISIBILITY.clear - FOG_VISIBILITY.dense), 0, 1);
}
