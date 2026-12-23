// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {wrap} from "../../math.js";
import {seeded} from "../random.js";

export const BANDS = 3;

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
    this.#seeds = Float64Array.from({length: spec.count * 2}, next);
  }

  get spec() {
    return this.#spec;
  }

  get near() {
    return this.range >= this.#spec.near && this.range <= this.#spec.far;
  }

  shown(level, share) {
    return Math.min(this.#spec.count, Math.round(level * share * this.#spec.count));
  }

  pick(index, levels, t) {
    const {far, high, low, fall, carry} = this.#spec;
    this.speed = fall * (0.85 + 0.3 * this.#seeds[index * 2]);
    const age = (t * this.speed) / (high - low) + this.#seeds[index * 2 + 1];
    const cycle = Math.floor(age);
    const left = ((1 - age + cycle) * (high - low)) / this.speed;
    this.up = low + left * this.speed;
    this.east = wrap((2 * noise(index, cycle) - 1) * far - levels.east * carry * left, -far, far);
    this.north = wrap((2 * noise(index, cycle + 0x5bd1) - 1) * far - levels.north * carry * left, -far, far);
    this.range = Math.hypot(this.east, this.north);
  }
}
