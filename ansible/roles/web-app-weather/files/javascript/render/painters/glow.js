// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
export const GLOW_PERIOD_S = 9;
const RINGS = [1, 0.8, 0.6, 0.4];

export const pulse = (t) => 0.75 + 0.25 * Math.sin((2 * Math.PI * t) / GLOW_PERIOD_S);

export function glow(brush, level, {width, height}, {t}) {
  if (level <= 0) {
    return;
  }
  const alpha = 0.07 * level * pulse(t);
  for (let ring = 0; ring < RINGS.length; ring += 1) {
    brush.oval(width * 0.5, height * 0.62, width * 0.55 * RINGS[ring], height * 0.32 * RINGS[ring], alpha);
  }
}
