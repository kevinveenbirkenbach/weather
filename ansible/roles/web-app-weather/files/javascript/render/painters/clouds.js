// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {clamp, wrap} from "../../math.js";
import {scatter} from "../random.js";

export const PUFFS = scatter(11, 14, ["x", "y", "size"]);
export const CLOUD_PX_PER_M = 0.4;
const LOBES = [[0, 0, 1, 1], [-0.55, 0.15, 0.6, 0.75], [0.55, 0.12, 0.65, 0.8]];

export function clouds(level, color, {width, height}, shift) {
  if (level <= 0) {
    return [];
  }
  const margin = width * 0.25;
  const offset = (shift * CLOUD_PX_PER_M * width) / 1000;
  return PUFFS.flatMap((puff, index) => {
    const weight = clamp(level * PUFFS.length - index, 0, 1);
    const rx = width * (0.07 + 0.07 * puff.size);
    const ry = rx * 0.42;
    const x = wrap(puff.x * (width + 2 * margin) + offset, -margin, width + margin);
    const y = height * (0.06 + 0.44 * puff.y);
    return LOBES.map(([dx, dy, sx, sy]) => ({shape: "ellipse", x: x + dx * rx, y: y + dy * ry, rx: rx * sx, ry: ry * sy, color, alpha: 0.5 * weight}));
  });
}
