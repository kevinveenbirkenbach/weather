// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {wrap} from "../../math.js";
import {scatter} from "../random.js";

export const BANKS = scatter(23, 5, ["x", "y", "size"]);
export const FOG_PX_PER_M = 0.25;

export function fog(brush, level, {width, height}, {glided}) {
  if (level <= 0) {
    return;
  }
  const margin = width * 0.8;
  const offset = (glided * FOG_PX_PER_M * width) / 1000;
  brush.rect(0, 0, width, height, 0.18 * level);
  for (let index = 0; index < BANKS.length; index += 1) {
    const bank = BANKS[index];
    const x = wrap(bank.x * (width + 2 * margin) + offset, -margin, width + margin);
    brush.oval(x, height * (0.55 + 0.37 * bank.y), width * (0.45 + 0.35 * bank.size), height * (0.05 + 0.05 * bank.size), 0.3 * level);
  }
}
