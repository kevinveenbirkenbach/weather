// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {wrap} from "../../math.js";
import {mixed, seeded} from "../random.js";

export const BANDS = 3;

const DROPS = 4096;

function thrown(index, cycle, side) {
  return 2 * mixed(((cycle * 2 + side) * DROPS + index + 1) >>> 0) - 1;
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
    this.east = wrap(thrown(index, cycle, 0) * far - levels.east * carry * left, -far, far);
    this.north = wrap(thrown(index, cycle, 1) * far - levels.north * carry * left, -far, far);
    this.range = Math.hypot(this.east, this.north);
  }
}
