// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {clamp} from "../math.js";
import {EMPTY, FIELDS, sameLevels} from "./levels.js";

export const TWEEN_MS = 12000;
export const FALLING_MS = 100;
export const DRIFTING_MS = 1000;
export const LONGEST_STEP_S = 2;

export function visible(levels) {
  return levels.cloud > 0 || levels.rain > 0 || levels.snow > 0 || levels.fog > 0 || levels.glow > 0;
}

export function interval(levels) {
  if (levels.rain > 0 || levels.snow > 0) {
    return FALLING_MS;
  }
  return visible(levels) ? DRIFTING_MS : 0;
}

export const START = Object.freeze({east: 0, north: 0});

export function still(levels, now, {east, north} = START) {
  return {from: levels, to: levels, begin: now - TWEEN_MS, at: now, shift: 0, east, north};
}

const between = ({from, to}, name, share) => from[name] + (to[name] - from[name]) * share;

export function levelsAt(motion, now, out = {}) {
  const share = clamp((now - motion.begin) / TWEEN_MS, 0, 1);
  for (const name of FIELDS) {
    out[name] = between(motion, name, share);
  }
  return out;
}

export function advance(motion, now, out = {...motion}) {
  const seconds = Math.max(0, now - motion.at) / 1000;
  const seen = Math.min(seconds, LONGEST_STEP_S);
  const share = clamp((now - motion.begin) / TWEEN_MS, 0, 1);
  out.shift = motion.shift + between(motion, "drift", share) * seconds;
  out.east = motion.east + between(motion, "east", share) * seen;
  out.north = motion.north + between(motion, "north", share) * seen;
  out.at = now;
  return out;
}

export function aim(motion, levels, now) {
  const start = motion === null ? still(EMPTY, now, START) : motion;
  const here = advance(start, now);
  return sameLevels(here.to, levels) ? here : {...here, from: levelsAt(here, now), to: levels, begin: now};
}

export function settled(motion, now) {
  return now - motion.begin >= TWEEN_MS;
}

export function pace(motion, now) {
  const next = interval(motion.to);
  const last = settled(motion, now) ? 0 : interval(motion.from);
  return next && last ? Math.min(next, last) : next || last;
}
