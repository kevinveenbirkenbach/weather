// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {finite, round, wrap} from "./math.js";

export const PLACE_SOURCES = ["attribute", "cosmos", "default"];

export function placeFrom(attributes, cosmos, fallback) {
  const found = [attributes, cosmos, fallback].findIndex(valid);
  if (found < 0) {
    return null;
  }
  const place = [attributes, cosmos, fallback][found];
  return {latitude: Number(place.latitude), longitude: Number(place.longitude), source: PLACE_SOURCES[found]};
}

export function cosmosPlace(settings) {
  return settings && typeof settings === "object" ? {latitude: settings.latitude, longitude: settings.longitude} : null;
}

function valid(place) {
  return Boolean(place) && typeof place === "object" && finite(place.latitude) && finite(place.longitude) && Math.abs(Number(place.latitude)) <= 90;
}

export function cellOf(place) {
  if (!valid(place)) {
    return null;
  }
  const latitude = round(Number(place.latitude), 1);
  const longitude = Math.abs(latitude) === 90 ? 0 : round(wrap(round(Number(place.longitude), 1), -180, 180), 1);
  return {latitude, longitude, key: `${latitude.toFixed(1)}/${longitude.toFixed(1)}`};
}

export function requestUrl(source, cell) {
  return `${String(source).replace(/\/+$/, "")}/current/${cell.key}.json`;
}
