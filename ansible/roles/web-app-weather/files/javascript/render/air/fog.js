// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {RAD} from "../../sky/sight.js";
import {edge} from "./clouds.js";
import {Deck} from "./deck.js";

export const FOG_PER_M = 0.0006;
export const FAR = {deck: new Deck(23, 20), veil: 0.34, high: 9, low: 1, alpha: 0.45, width: 56, height: 11};
export const NEAR = {deck: new Deck(29, 9), veil: 0.1, high: -3, low: -9, alpha: 0.24, width: 80, height: 14};

export function fog(brush, sight, level, {east, north}, {deck, veil, high, low, alpha, width, height}) {
  if (level <= 0) {
    return;
  }
  brush.wash("fog", veil * level);
  for (let index = 0; index < deck.count; index += 1) {
    deck.pick(index, east * FOG_PER_M, north * FOG_PER_M);
    if (deck.range < 1) {
      const altitude = low + (high - low) * (1 - deck.range);
      const wide = width * (0.7 + 0.6 * deck.size) * sight.unit;
      sight.lean(deck.east, deck.north, deck.range * Math.tan(altitude * RAD));
      if (sight.holds(wide / 2)) {
        brush.stamp("fog", sight, wide, height * sight.unit, alpha * level * edge(deck.range));
      }
    }
  }
}
