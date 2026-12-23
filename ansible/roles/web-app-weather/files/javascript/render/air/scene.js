// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {clouds} from "./clouds.js";
import {FAR as BANKS, NEAR as BREATH, fog} from "./fog.js";
import {glow} from "./glow.js";
import {FAR as THIN, NEAR as HEAVY, rain} from "./rain.js";
import {nearSnow, thinSnow} from "./snow.js";

export const falls = ({rain: drops, snow}) => drops > 0 || snow > 0;

export function backdrop(brush, sight, levels, moment) {
  glow(brush, sight, levels.glow, moment);
  clouds(brush, sight, levels, moment);
  fog(brush, sight, levels.fog, moment, BANKS);
}

export function thin(brush, sight, levels, moment) {
  rain(brush, sight, levels, moment, THIN);
  thinSnow(brush, sight, levels, moment);
}

export function near(brush, sight, levels, moment) {
  fog(brush, sight, levels.fog, moment, BREATH);
  rain(brush, sight, levels, moment, HEAVY);
  nearSnow(brush, sight, levels, moment);
}
