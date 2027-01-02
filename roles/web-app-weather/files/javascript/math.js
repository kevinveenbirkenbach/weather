// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
export const MINUTE = 60000;

export const clamp = (value, low, high) => Math.min(Math.max(value, low), high);
export const finite = (value) => value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));
export const round = (value, digits) => Math.round(value * 10 ** digits) / 10 ** digits + 0;
export const wrap = (value, low, high) => low + ((((value - low) % (high - low)) + (high - low)) % (high - low));
export const mix = (from, to, share) => from.map((value, index) => value + (to[index] - value) * share);
