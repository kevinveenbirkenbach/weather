// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {BANDS, Fall} from "./fall.js";

export const FAR = new Fall({seed: 37, count: 460, near: 7, far: 30, high: 44, low: -1, fall: 9, ink: "drop", carry: 0.4, blur: 0.1, alpha: 0.6, thick: 0.14, least: 0.6});
export const NEAR = new Fall({seed: 41, count: 240, near: 1.6, far: 4, high: 5, low: -1.2, fall: 7, ink: "rain", carry: 0.4, blur: 0.07, alpha: 0.45, thick: 0.3, least: 1});

export function rain(brush, sight, levels, {t, share}, drops) {
  const {ink, alpha, blur, carry, thick, least} = drops.spec;
  const shown = drops.shown(levels.rain, share);
  if (shown === 0) {
    return;
  }
  brush.pen(brush.inks[ink], Math.max(least, thick * sight.unit));
  for (let band = 0; band < BANDS; band += 1) {
    brush.begin();
    for (let index = band; index < shown; index += BANDS) {
      drops.pick(index, levels, t);
      if (!drops.near || !sight.faces(drops.east, drops.north, drops.up)) {
        continue;
      }
      sight.place(drops.east, drops.north, drops.up);
      const {x, y, side} = sight;
      sight.place(drops.east - levels.east * carry * blur, drops.north - levels.north * carry * blur, drops.up + drops.speed * blur);
      if (Math.abs(side - sight.side) < 90 && (sight.holds(0) || sight.covers(x, y))) {
        brush.streak(x, y, sight.x, sight.y);
      }
    }
    brush.stroke(alpha * (1 - (0.6 * band) / BANDS));
  }
}
