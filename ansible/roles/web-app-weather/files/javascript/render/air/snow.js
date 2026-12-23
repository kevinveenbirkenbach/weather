// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {clamp} from "../../math.js";
import {BANDS, Fall} from "./fall.js";

export const FAR = new Fall({seed: 53, count: 620, near: 5, far: 18, high: 24, low: -1, fall: 0.9, carry: 0.12, alpha: 0.8, size: 0.34, least: 1});
export const NEAR = new Fall({seed: 59, count: 220, near: 1.6, far: 4, high: 5, low: -1.2, fall: 0.8, carry: 0.12, alpha: 0.75, size: 1.9, least: 3});

const EDGE = 0.6;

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
      if (!FAR.near || !sight.faces(FAR.east, FAR.north, FAR.up)) {
        continue;
      }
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
    if (!NEAR.near || !sight.faces(NEAR.east, NEAR.north, NEAR.up)) {
      continue;
    }
    const size = Math.max(NEAR.spec.least, (NEAR.spec.size * sight.unit * 2) / NEAR.range);
    sight.place(NEAR.east + sway(index, t), NEAR.north + sway(index + 1, t), NEAR.up);
    if (sight.holds(size)) {
      brush.dab("flake", sight.x, sight.y, size, NEAR.spec.alpha * clamp((NEAR.spec.far - NEAR.range) / EDGE, 0, 1));
    }
  }
}
