// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {wrap} from "../../math.js";
import {scatter} from "../random.js";

export const BANKS = scatter(23, 5, ["x", "y", "size"]);
export const FOG_PX_PER_M = 0.25;

export function fog(level, color, {width, height}, shift) {
  if (level <= 0) {
    return [];
  }
  const margin = width * 0.8;
  const offset = (shift * FOG_PX_PER_M * width) / 1000;
  const banks = BANKS.map((bank) => ({
    shape: "ellipse",
    x: wrap(bank.x * (width + 2 * margin) + offset, -margin, width + margin),
    y: height * (0.55 + 0.37 * bank.y),
    rx: width * (0.45 + 0.35 * bank.size),
    ry: height * (0.05 + 0.05 * bank.size),
    color,
    alpha: 0.3 * level,
  }));
  return [{shape: "rect", x: 0, y: 0, width, height, color, alpha: 0.18 * level}, ...banks];
}
