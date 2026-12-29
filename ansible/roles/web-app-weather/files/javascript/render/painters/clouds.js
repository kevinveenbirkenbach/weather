// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {clamp, wrap} from "../../math.js";
import {scatter} from "../random.js";

export const PUFFS = scatter(11, 14, ["x", "y", "size"]);
export const CLOUD_PX_PER_M = 0.4;
const LOBES = [[0, 0, 1, 1], [-0.55, 0.15, 0.6, 0.75], [0.55, 0.12, 0.65, 0.8]];

export function clouds(brush, level, {width, height}, {glided}) {
  if (level <= 0) {
    return;
  }
  const margin = width * 0.25;
  const offset = (glided * CLOUD_PX_PER_M * width) / 1000;
  for (let index = 0; index < PUFFS.length; index += 1) {
    const puff = PUFFS[index];
    const weight = clamp(level * PUFFS.length - index, 0, 1);
    const rx = width * (0.07 + 0.07 * puff.size);
    const ry = rx * 0.42;
    const x = wrap(puff.x * (width + 2 * margin) + offset, -margin, width + margin);
    const y = height * (0.06 + 0.44 * puff.y);
    for (let lobe = 0; lobe < LOBES.length; lobe += 1) {
      brush.oval(x + LOBES[lobe][0] * rx, y + LOBES[lobe][1] * ry, rx * LOBES[lobe][2], ry * LOBES[lobe][3], 0.5 * weight);
    }
  }
}
