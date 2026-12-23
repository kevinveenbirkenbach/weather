// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {element} from "../../ui/dom.js";
import {css} from "../paint.js";

const CLOUD = {width: 256, height: 118};
const DISC = 64;
const LOBES = [
  [62, 80, 44], [98, 58, 52], [140, 48, 56], [182, 66, 48], [212, 84, 36], [118, 82, 56], [166, 84, 52], [38, 88, 30],
];

const ink = (color, alpha) => css(color).replace(")", ` / ${alpha})`);

function sheet(width, height) {
  const canvas = element("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function disc(context, [x, y, radius], color, [inner, middle]) {
  const soft = context.createRadialGradient(x, y, 0, x, y, radius);
  soft.addColorStop(0, ink(color, inner));
  soft.addColorStop(0.55, ink(color, middle));
  soft.addColorStop(1, ink(color, 0));
  context.fillStyle = soft;
  context.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
}

function round(color, stops) {
  const canvas = sheet(DISC, DISC);
  disc(canvas.getContext("2d"), [DISC / 2, DISC / 2, DISC / 2], color, stops);
  return canvas;
}

function cloud({cloud: lit, shade}) {
  const canvas = sheet(CLOUD.width, CLOUD.height);
  const context = canvas.getContext("2d");
  LOBES.forEach((lobe) => disc(context, lobe, lit, [0.9, 0.62]));
  const under = context.createLinearGradient(0, CLOUD.height * 0.3, 0, CLOUD.height);
  under.addColorStop(0, ink(shade, 0));
  under.addColorStop(1, ink(shade, 0.9));
  context.globalCompositeOperation = "source-atop";
  context.fillStyle = under;
  context.fillRect(0, 0, CLOUD.width, CLOUD.height);
  return canvas;
}

export function spritesOf(colors) {
  return {cloud: cloud(colors), fog: round(colors.fog, [1, 0.5]), glow: round(colors.glow, [1, 0.4]), flake: round(colors.snow, [1, 0.75])};
}
