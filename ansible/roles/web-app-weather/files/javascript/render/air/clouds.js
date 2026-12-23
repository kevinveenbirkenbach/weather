// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {clamp} from "../../math.js";
import {RAD} from "../../sky/sight.js";
import {Deck} from "./deck.js";

export const CLOUDS = new Deck(11, 52);
export const CLOUD_PER_M = 0.0009;
const TOP = 86;
const LOW = 3;

export const edge = (range) => clamp((1 - range) / 0.1, 0, 1) * clamp(range / 0.12, 0, 1);

export function clouds(brush, sight, {cloud}, {east, north}) {
  if (cloud <= 0) {
    return;
  }
  const closed = clamp((cloud - 0.6) / 0.4, 0, 1);
  brush.wash("shade", 0.55 * closed);
  for (let index = 0; index < CLOUDS.count; index += 1) {
    const weight = clamp(cloud * CLOUDS.count - index, 0, 1);
    if (weight === 0) {
      return;
    }
    CLOUDS.pick(index, east * CLOUD_PER_M, north * CLOUD_PER_M);
    if (CLOUDS.range < 1) {
      const altitude = TOP - (TOP - LOW) * CLOUDS.range;
      const width = (22 + 22 * CLOUDS.size) * (1.15 - 0.5 * CLOUDS.range) * (1 + 0.5 * closed) * sight.unit;
      sight.lean(CLOUDS.east, CLOUDS.north, CLOUDS.range * Math.tan(altitude * RAD));
      if (sight.holds(width / 2)) {
        brush.stamp("cloud", sight, index % 2 ? width : -width, width * 0.46, 0.85 * weight * edge(CLOUDS.range));
      }
    }
  }
}
