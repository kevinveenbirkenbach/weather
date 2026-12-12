// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {clouds} from "./painters/clouds.js";
import {fog} from "./painters/fog.js";
import {glow} from "./painters/glow.js";
import {rain} from "./painters/rain.js";
import {snow} from "./painters/snow.js";

export const FAINT = 0.002;

export function scene(levels, colors, size, shift, t) {
  return [
    ...glow(levels.glow, colors.glow, size, t),
    ...clouds(levels.cloud, colors.cloud, size, shift),
    ...fog(levels.fog, colors.fog, size, shift),
    ...rain(levels.rain, levels.drift, colors.rain, size, shift, t),
    ...snow(levels.snow, colors.snow, size, shift, t),
  ].filter((command) => command.alpha > FAINT);
}
