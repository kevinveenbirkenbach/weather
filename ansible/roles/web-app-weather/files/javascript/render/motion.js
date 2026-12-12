// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {clamp} from "../math.js";
import {EMPTY, FIELDS, sameLevels} from "./levels.js";

export const TWEEN_MS = 12000;
export const FALLING_MS = 100;
export const DRIFTING_MS = 1000;

export function visible(levels) {
  return levels.cloud > 0 || levels.rain > 0 || levels.snow > 0 || levels.fog > 0 || levels.glow > 0;
}

export function interval(levels) {
  if (levels.rain > 0 || levels.snow > 0) {
    return FALLING_MS;
  }
  return visible(levels) ? DRIFTING_MS : 0;
}

export function still(levels, now) {
  return {from: levels, to: levels, begin: now - TWEEN_MS, at: now, shift: 0};
}

export function levelsAt(motion, now) {
  const share = clamp((now - motion.begin) / TWEEN_MS, 0, 1);
  return Object.fromEntries(FIELDS.map((name) => [name, motion.from[name] + (motion.to[name] - motion.from[name]) * share]));
}

export function advance(motion, now) {
  const seconds = Math.max(0, now - motion.at) / 1000;
  return {...motion, at: now, shift: motion.shift + levelsAt(motion, now).drift * seconds};
}

export function aim(motion, levels, now) {
  const start = motion === null ? still(EMPTY, now) : motion;
  const here = advance(start, now);
  return sameLevels(here.to, levels) ? here : {...here, from: levelsAt(here, now), to: levels, begin: now};
}

export function pace(motion, now) {
  if (now - motion.begin >= TWEEN_MS) {
    return interval(motion.to);
  }
  return interval(Object.fromEntries(FIELDS.map((name) => [name, Math.max(motion.from[name], motion.to[name])])));
}
