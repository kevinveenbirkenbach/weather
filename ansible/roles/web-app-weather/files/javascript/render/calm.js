// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
export const SHARES = [1, 0.6, 0.35, 0.2];
export const SLOW_FRAMES = 4;
export const SLOW_COST = 25;
export const GOOD_FRAMES = 150;
export const MOST_FALLS = 6;
export const EASE = 0.05;

export class Calm {
  #step = 0;
  #slow = 0;
  #good = 0;
  #falls = 0;
  #share = 1;

  get share() {
    return this.#share;
  }

  note(took, budget) {
    const slow = took > budget;
    this.#slow = slow ? this.#slow + 1 : 0;
    this.#good = slow ? Math.max(0, this.#good - SLOW_COST) : this.#good + 1;
    if (this.#slow >= SLOW_FRAMES) {
      this.#fall();
    } else if (this.#good >= GOOD_FRAMES * Math.max(1, this.#falls)) {
      this.#rise();
    }
    this.#share += Math.max(-EASE, Math.min(EASE, SHARES[this.#step] - this.#share));
  }

  #fall() {
    this.#slow = 0;
    this.#good = 0;
    if (this.#step < SHARES.length - 1) {
      this.#step += 1;
      this.#falls = Math.min(MOST_FALLS, this.#falls + 1);
    }
  }

  #rise() {
    this.#good = 0;
    if (this.#step > 0) {
      this.#step -= 1;
    } else {
      this.#falls = Math.max(0, this.#falls - 1);
    }
  }
}
