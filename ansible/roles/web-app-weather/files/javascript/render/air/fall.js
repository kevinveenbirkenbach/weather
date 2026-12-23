// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {seeded} from "../random.js";

export const BANDS = 3;
const TURN = 2 * Math.PI;

export function noise(index, cycle) {
  let value = Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(cycle | 0, 0x85ebca6b);
  value = Math.imul(value ^ (value >>> 15), 0x2c1b3c6d);
  value = Math.imul(value ^ (value >>> 12), 0x297a2d39);
  return ((value ^ (value >>> 15)) >>> 0) / 4294967296;
}

export class Fall {
  east = 0;
  north = 0;
  up = 0;
  range = 0;
  speed = 0;
  #spec;
  #seeds;

  constructor(spec) {
    const next = seeded(spec.seed);
    this.#spec = spec;
    this.#seeds = Float64Array.from({length: spec.count * 3}, next);
  }

  get spec() {
    return this.#spec;
  }

  shown(level, share) {
    return Math.min(this.#spec.count, Math.round(level * share * this.#spec.count));
  }

  pick(index, levels, t) {
    const {near, far, high, low, fall, carry} = this.#spec;
    this.speed = fall * (0.85 + 0.3 * this.#seeds[index * 3]);
    this.range = near + ((far - near) * ((index % BANDS) + this.#seeds[index * 3 + 1])) / BANDS;
    const age = (t * this.speed) / (high - low) + this.#seeds[index * 3 + 2];
    const cycle = Math.floor(age);
    const left = ((1 - age + cycle) * (high - low)) / this.speed;
    const azimuth = TURN * noise(index, cycle);
    this.up = low + left * this.speed;
    this.east = this.range * Math.sin(azimuth) - levels.east * carry * left;
    this.north = this.range * Math.cos(azimuth) - levels.north * carry * left;
  }
}
