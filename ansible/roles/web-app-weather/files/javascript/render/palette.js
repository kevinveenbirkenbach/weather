// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {mix} from "../math.js";
import {legibleColor, luminance} from "./legible.js";

export const NIGHT = ["night", "astronomical", "nautical"];
export const DUSK = ["civil", "golden"];
const SHADE = {day: [96, 106, 122], golden: [104, 96, 110]};
const DROP = {day: [92, 106, 134], golden: [104, 100, 124]};
const WHITE = [255, 255, 255];

function raw(look) {
  const sky = mix(look.top, look.bottom, 0.5);
  if (NIGHT.includes(look.stage)) {
    return {cloud: mix(sky, [150, 158, 178], 0.35), fog: mix(sky, [160, 166, 180], 0.3), rain: mix(look.top, [200, 210, 230], 0.45), snow: [230, 234, 242], glow: mix(look.top, [178, 170, 255], 0.5)};
  }
  if (DUSK.includes(look.stage)) {
    return {cloud: mix(sky, [255, 214, 196], 0.4), fog: mix(look.bottom, [230, 214, 210], 0.45), rain: mix(look.top, [220, 220, 235], 0.5), snow: [245, 240, 240], glow: mix(sky, [255, 200, 170], 0.5)};
  }
  if (luminance(sky) > 0.7) {
    return {cloud: mix(sky, [150, 160, 175], 0.3), fog: mix(sky, [170, 176, 186], 0.3), rain: mix(sky, [110, 120, 140], 0.45), snow: [200, 208, 222], glow: mix(sky, [190, 180, 230], 0.4)};
  }
  return {cloud: mix(look.bottom, WHITE, 0.75), fog: mix(look.bottom, [240, 242, 246], 0.65), rain: mix(look.top, [235, 240, 250], 0.6), snow: WHITE, glow: mix(look.bottom, [255, 244, 228], 0.6)};
}

export function palette(look) {
  const colors = raw(look);
  const [shade, drop] = [mix(colors.cloud, SHADE[look.stage] ?? look.top, 0.45), DROP[look.stage] ?? colors.rain];
  const all = {...colors, shade, drop};
  return Object.fromEntries(Object.entries(all).map(([name, color]) => [name, legibleColor(color, look)]));
}
