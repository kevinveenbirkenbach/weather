// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {clamp, wrap} from "../../math.js";
import {scatter} from "../random.js";

export const DROPS = scatter(37, 160, ["x", "y", "speed", "length"]);
export const RAIN_FALL = 0.9;
export const RAIN_PX_PER_M = 20;

export function rain(level, drift, color, {width, height}, shift, t) {
  if (level <= 0) {
    return [];
  }
  const scale = width / 1000;
  const lineWidth = Math.max(1, height / 700);
  return DROPS.map((drop, index) => {
    const weight = clamp(level * DROPS.length - index, 0, 1);
    const fall = height * RAIN_FALL * (0.8 + 0.4 * drop.speed);
    const length = height * (0.02 + 0.015 * drop.length);
    const slant = (drift * RAIN_PX_PER_M * scale) / fall;
    const y = wrap(drop.y * (height + length) + fall * t, -length, height);
    const x = wrap(drop.x * width + shift * RAIN_PX_PER_M * scale, 0, width);
    return {shape: "line", x1: x, y1: y, x2: x + slant * length, y2: y + length, width: lineWidth, color, alpha: 0.45 * weight};
  });
}
