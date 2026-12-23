// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {BANDS, Fall} from "./fall.js";

export const FAR = new Fall({seed: 37, count: 320, near: 8, far: 30, high: 56, low: -1, fall: 9, carry: 0.4, blur: 0.1, alpha: 0.42, thick: 0.14, least: 0.6});
export const NEAR = new Fall({seed: 41, count: 44, near: 1.6, far: 3.6, high: 9, low: -4, fall: 7, carry: 0.4, blur: 0.075, alpha: 0.4, thick: 0.3, least: 1});

export function rain(brush, sight, levels, {t, share}, drops) {
  const {alpha, blur, carry, thick, least} = drops.spec;
  const shown = drops.shown(levels.rain, share);
  if (shown === 0) {
    return;
  }
  brush.pen(brush.inks.rain, Math.max(least, thick * sight.unit));
  for (let band = 0; band < BANDS; band += 1) {
    brush.begin();
    for (let index = band; index < shown; index += BANDS) {
      drops.pick(index, levels, t);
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
