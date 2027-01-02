// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {wrap} from "../../math.js";
import {seeded} from "../random.js";

const STEP = {east: 0.7548776662466927, north: 0.5698402909980532};

export class Deck {
  east = 0;
  north = 0;
  range = 0;
  size = 0;
  #spots;

  constructor(seed, count) {
    const next = seeded(seed);
    this.count = count;
    this.#spots = new Float64Array(count * 3);
    for (let index = 0; index < count; index += 1) {
      this.#spots[index * 3] = 2 * ((next() * 0.03 + (index + 1) * STEP.east) % 1) - 1;
      this.#spots[index * 3 + 1] = 2 * ((next() * 0.03 + (index + 1) * STEP.north) % 1) - 1;
      this.#spots[index * 3 + 2] = next();
    }
  }

  pick(index, east, north) {
    this.east = wrap(this.#spots[index * 3] + east, -1, 1);
    this.north = wrap(this.#spots[index * 3 + 1] + north, -1, 1);
    this.size = this.#spots[index * 3 + 2];
    this.range = Math.hypot(this.east, this.north);
  }
}
