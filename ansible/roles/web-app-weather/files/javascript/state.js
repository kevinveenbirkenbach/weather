// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {clamp, finite, round, wrap} from "./math.js";

export const CONDITIONS = ["clear", "cloudy", "fog", "rain", "snow", "thunderstorm", "unknown"];

export const UNKNOWN = frozen({
  condition: "unknown", cloud: 0, rain: 0, snow: 0, wind: {speed: 0, gust: 0, direction: 0}, fog: 0, thunder: false,
  temperature: null, updated: null, cell: null, provider: null, credit: null, creditUrl: null, licence: null, licenceUrl: null,
});

const share = (value) => (finite(value) ? round(clamp(Number(value), 0, 1), 2) : 0);
const amount = (value, digits) => (finite(value) ? round(Math.max(0, Number(value)), digits) : 0);

export function settle(raw) {
  const speed = amount(raw.wind?.speed, 1);
  const updated = Date.parse(raw.updated ?? "");
  return {
    condition: CONDITIONS.includes(raw.condition) ? raw.condition : "unknown",
    cloud: share(raw.cloud),
    rain: amount(raw.rain, 2),
    snow: amount(raw.snow, 2),
    wind: {
      speed,
      gust: Math.max(speed, amount(raw.wind?.gust, 1)),
      direction: finite(raw.wind?.direction) ? round(wrap(Number(raw.wind.direction), 0, 360), 0) % 360 : 0,
    },
    fog: share(raw.fog),
    thunder: raw.thunder === true,
    temperature: finite(raw.temperature) ? round(Number(raw.temperature), 1) : null,
    updated: Number.isFinite(updated) ? new Date(updated).toISOString() : null,
    cell: raw.cell ?? null,
    provider: raw.provider ?? null,
    credit: raw.credit ?? null,
    creditUrl: raw.creditUrl ?? null,
    licence: raw.licence ?? null,
    licenceUrl: raw.licenceUrl ?? null,
  };
}

export function frozen(state) {
  return Object.freeze({...state, wind: Object.freeze({...state.wind})});
}

export function sameValues(first, second) {
  return JSON.stringify({...first, updated: null}) === JSON.stringify({...second, updated: null});
}
