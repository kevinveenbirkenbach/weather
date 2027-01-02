// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {clamp} from "../math.js";

export const RATIO = 4.5;
export const MARGIN = 1.04;

const LINEAR = Array.from({length: 256}, (_, value) => {
  const channel = value / 255;
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
});

export function luminance(rgb) {
  const [r, g, b] = rgb.map((value) => LINEAR[clamp(Math.round(value), 0, 255)]);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(first, second) {
  const [high, low] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
}

const scaled = (color, share) => color.map((value) => Math.floor(value * share));

function dimmest(color, keeps) {
  let [low, high] = [0, 1];
  for (let step = 0; step < 24; step += 1) {
    const middle = (low + high) / 2;
    if (keeps(scaled(color, middle))) {
      high = middle;
    } else {
      low = middle;
    }
  }
  return scaled(color, high);
}

function brightest(color, keeps) {
  let [low, high] = [0, 1];
  for (let step = 0; step < 24; step += 1) {
    const middle = (low + high) / 2;
    if (keeps(scaled(color, middle))) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return scaled(color, low);
}

export function floorFor(look) {
  const keeps = (color) => contrast(look.text, color) >= RATIO * MARGIN;
  const darkest = look.top.map((value, index) => Math.min(value, look.bottom[index]));
  return keeps(darkest) ? dimmest(darkest, keeps) : look.top.map((value, index) => Math.ceil(Math.max(value, look.bottom[index])));
}

export function legibleColor(color, look) {
  if (luminance(look.text) >= 0.5) {
    const keeps = (candidate) => contrast(look.text, candidate) >= RATIO * MARGIN;
    return keeps(color) ? color.map(Math.round) : brightest(color, keeps);
  }
  const floor = floorFor(look);
  return color.map((value, index) => clamp(Math.max(Math.round(value), floor[index] + 1), 0, 255));
}
