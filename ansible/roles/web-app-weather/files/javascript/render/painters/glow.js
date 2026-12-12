// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
export const GLOW_PERIOD_S = 9;
const RINGS = [1, 0.8, 0.6, 0.4];

export function glow(level, color, {width, height}, t) {
  if (level <= 0) {
    return [];
  }
  const pulse = 0.75 + 0.25 * Math.sin((2 * Math.PI * t) / GLOW_PERIOD_S);
  return RINGS.map((scale) => ({shape: "ellipse", x: width * 0.5, y: height * 0.62, rx: width * 0.55 * scale, ry: height * 0.32 * scale, color, alpha: 0.07 * level * pulse}));
}
