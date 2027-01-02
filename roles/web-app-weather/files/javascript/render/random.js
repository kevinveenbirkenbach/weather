// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
const STEP = 0x6d2b79f5;

export function mixed(state) {
  let value = Math.imul(state ^ (state >>> 15), state | 1);
  value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
  return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
}

export function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + STEP) >>> 0;
    return mixed(state);
  };
}

export function scatter(seed, count, fields) {
  const next = seeded(seed);
  return Array.from({length: count}, () => Object.fromEntries(fields.map((name) => [name, next()])));
}
