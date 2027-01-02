// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {element} from "../../ui/dom.js";
import {css} from "../paint.js";

const CLOUD = {width: 256, height: 118};
const DISC = 64;
const LOBES = [
  [62, 82, 42], [98, 62, 52], [140, 57, 56], [182, 70, 48], [212, 86, 36], [118, 84, 54], [166, 86, 50], [38, 90, 28],
];
const BASE = 0.78;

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

function veil(context, blend, [from, to], [first, last]) {
  const fade = context.createLinearGradient(0, from, 0, to);
  fade.addColorStop(0, first);
  fade.addColorStop(1, last);
  context.globalCompositeOperation = blend;
  context.fillStyle = fade;
  context.fillRect(0, 0, CLOUD.width, CLOUD.height);
}

function cloud({cloud: lit, shade}) {
  const canvas = sheet(CLOUD.width, CLOUD.height);
  const context = canvas.getContext("2d");
  LOBES.forEach((lobe) => disc(context, lobe, lit, [0.9, 0.62]));
  veil(context, "source-atop", [CLOUD.height * 0.3, CLOUD.height], [ink(shade, 0), ink(shade, 0.9)]);
  veil(context, "destination-out", [CLOUD.height * BASE, CLOUD.height], [ink(shade, 0), ink(shade, 1)]);
  return canvas;
}

export function spritesOf(colors) {
  return {cloud: cloud(colors), fog: round(colors.fog, [1, 0.5]), glow: round(colors.glow, [1, 0.4]), flake: round(colors.snow, [1, 0.75])};
}
