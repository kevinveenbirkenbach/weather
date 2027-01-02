// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {clouds} from "./painters/clouds.js";
import {fog} from "./painters/fog.js";
import {glow} from "./painters/glow.js";
import {rain} from "./painters/rain.js";
import {snow} from "./painters/snow.js";

export function scene(brush, levels, colors, size, moment) {
  brush.tint(colors.glow);
  glow(brush, levels.glow, size, moment);
  brush.tint(colors.cloud);
  clouds(brush, levels.cloud, size, moment);
  brush.tint(colors.fog);
  fog(brush, levels.fog, size, moment);
  brush.pen(colors.rain, Math.max(1, size.height / 700));
  rain(brush, levels, size, moment);
  brush.tint(colors.snow);
  snow(brush, levels.snow, size, moment);
}
