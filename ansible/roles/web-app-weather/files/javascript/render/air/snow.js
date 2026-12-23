// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {BANDS, Fall} from "./fall.js";

export const FAR = new Fall({seed: 53, count: 420, near: 5, far: 16, high: 26, low: -1, fall: 0.9, carry: 0.12, alpha: 0.8, size: 0.34, least: 1});
export const NEAR = new Fall({seed: 59, count: 60, near: 1.6, far: 3.4, high: 7, low: -3, fall: 0.8, carry: 0.12, alpha: 0.75, size: 1.5, least: 3});

const sway = (index, t) => 0.12 * Math.sin(t * 0.7 + index * 2.4);

export function thinSnow(brush, sight, levels, {t, share}) {
  const shown = FAR.shown(levels.snow, share);
  if (shown === 0) {
    return;
  }
  brush.tint(brush.inks.snow);
  for (let band = 0; band < BANDS; band += 1) {
    const size = Math.max(FAR.spec.least, FAR.spec.size * sight.unit * (1 - band * 0.2));
    brush.begin();
    for (let index = band; index < shown; index += BANDS) {
      FAR.pick(index, levels, t);
      sight.place(FAR.east + sway(index, t), FAR.north + sway(index + 1, t), FAR.up);
      if (sight.holds(size)) {
        brush.dot(sight.x, sight.y, size);
      }
    }
    brush.fill(FAR.spec.alpha * (1 - (0.5 * band) / BANDS));
  }
}

export function nearSnow(brush, sight, levels, {t, share}) {
  const shown = NEAR.shown(levels.snow, share);
  for (let index = 0; index < shown; index += 1) {
    NEAR.pick(index, levels, t);
    const size = Math.max(NEAR.spec.least, (NEAR.spec.size * sight.unit * 2) / NEAR.range);
    sight.lean(NEAR.east + sway(index, t), NEAR.north + sway(index + 1, t), NEAR.up);
    if (sight.holds(size)) {
      brush.stamp("flake", sight, size, size, NEAR.spec.alpha);
    }
  }
}
