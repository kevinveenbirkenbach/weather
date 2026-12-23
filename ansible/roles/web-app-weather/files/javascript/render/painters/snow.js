// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {clamp, wrap} from "../../math.js";
import {scatter} from "../random.js";

export const FLAKES = scatter(53, 140, ["x", "y", "speed", "size", "phase"]);
export const SNOW_FALL = 0.07;
export const SNOW_PX_PER_M = 6;

export function snow(brush, level, {width, height}, {shift, t}) {
  if (level <= 0) {
    return;
  }
  const scale = width / 1000;
  const unit = Math.max(1, height / 500);
  for (let index = 0; index < FLAKES.length; index += 1) {
    const flake = FLAKES[index];
    const weight = clamp(level * FLAKES.length - index, 0, 1);
    const radius = unit * (1 + flake.size);
    const fall = height * SNOW_FALL * (0.7 + 0.6 * flake.speed);
    const sway = width * 0.012 * Math.sin(t * 0.7 + flake.phase * 2 * Math.PI);
    const y = wrap(flake.y * (height + 2 * radius) + fall * t, -radius, height + radius);
    const x = wrap(flake.x * width + shift * SNOW_PX_PER_M * scale + sway, -radius, width + radius);
    brush.oval(x, y, radius, radius, 0.8 * weight);
  }
}
