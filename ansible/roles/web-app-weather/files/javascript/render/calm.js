// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
export const SHARES = [1, 0.6, 0.35, 0.2];
export const SLOW_FRAMES = 4;
export const GOOD_FRAMES = 150;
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
    if (took > budget) {
      this.#slow += 1;
      this.#good = 0;
    } else {
      this.#slow = 0;
      this.#good = took * 2 <= budget ? this.#good + 1 : 0;
    }
    if (this.#slow >= SLOW_FRAMES && this.#step < SHARES.length - 1) {
      this.#step += 1;
      this.#falls += 1;
      this.#slow = 0;
    } else if (this.#good >= GOOD_FRAMES * this.#falls && this.#step > 0) {
      this.#step -= 1;
      this.#good = 0;
    }
    this.#share += Math.max(-EASE, Math.min(EASE, SHARES[this.#step] - this.#share));
  }
}
