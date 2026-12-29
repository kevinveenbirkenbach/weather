import {AirPainter} from "../../ansible/roles/web-app-weather/files/javascript/render/air/painter.js";
import {spritesOf} from "../../ansible/roles/web-app-weather/files/javascript/render/air/sprites.js";
import {Sight} from "../../ansible/roles/web-app-weather/files/javascript/sky/sight.js";
import {install} from "./browser.mjs";
import {paper} from "./paper.mjs";

const RAD = Math.PI / 180;
export const INKS = ["cloud", "fog", "rain", "snow", "glow", "shade", "drop"];
const TAGS = Object.fromEntries(INKS.map((name) => [name, name]));
const COLORS = Object.fromEntries(INKS.map((name, index) => [name, [index, index, index]]));
const COLOR = /^rgb\((\d+) \d+ \d+ \/ ([\d.e-]+)\)$/;

let sprites = null;

export function stamps() {
  if (!sprites) {
    install({});
    sprites = spritesOf(COLORS);
  }
  return sprites;
}

export const viewAt = (change = {}) => ({azimuth: 180, altitude: 0, fov: 180, horizon: 0.86, ...change});
export const momentAt = (change = {}) => ({t: 1796817600, shift: 0, glided: 0, east: 0, north: 0, home: 180, share: 1, whole: true, ...change});

/**
 * Args:
 *   name: far or near.
 *   levels, view, size, moment: what the painters of that picture take.
 * Returns:
 *   the canvas the picture was painted on, with every drawing call and the ink names in place of colours.
 */
export function airPicture(name, {levels, view = viewAt(), size, moment = momentAt()}) {
  const {canvas, brush} = paper();
  const sight = new Sight();
  brush.inks = TAGS;
  brush.sprites = stamps();
  brush.clear(size.width, size.height);
  sight.aim(view, size.width, size.height);
  new AirPainter()[name](brush, sight, levels, moment);
  brush.done();
  return canvas;
}

function shade(gradient, x, y) {
  const at = Math.min(1, Math.max(0, gradient.share(x, y)));
  const next = Math.max(1, gradient.stops.findIndex(([edge]) => edge >= at));
  const [[low, from], [high, to]] = [gradient.stops[next - 1], gradient.stops[next]].map(([edge, text]) => [edge, COLOR.exec(text)]);
  return {ink: INKS[Number(from[1])], alpha: Number(from[2]) + ((Number(to[2]) - Number(from[2])) * (at - low)) / (high - low)};
}

export function sampled(sprite, u, v) {
  const [x, y] = [(u + 0.5) * sprite.width, (v + 0.5) * sprite.height];
  let [whole, over] = [0, null];
  for (const {area: [left, top, width, height], color, blend} of sprite.drawn) {
    if (x >= left && x <= left + width && y >= top && y <= top + height) {
      const spot = shade(color, x, y);
      if (blend === "source-atop") {
        over = spot;
      } else if (blend === "destination-out") {
        whole *= 1 - spot.alpha;
      } else {
        whole = spot.alpha + whole * (1 - spot.alpha);
      }
    }
  }
  return {alpha: whole, over};
}

function stamped({image, matrix: [a, b, c, d, e, f], area: [left, top, width, height], alpha}, x, y, stack) {
  const [dx, dy, det] = [x - e, y - f, a * d - b * c];
  const [u, v] = [((d * dx - c * dy) / det - left) / width - 0.5, ((a * dy - b * dx) / det - top) / height - 0.5];
  if (Math.abs(u) > 0.5 || Math.abs(v) > 0.5) {
    return;
  }
  const spot = sampled(image, u, v);
  const whole = spot.alpha * alpha;
  const ink = image.drawn[0].color.stops[0][1];
  const over = whole * (spot.over?.alpha ?? 0);
  if (whole > 0) {
    stack.push([INKS[Number(COLOR.exec(ink)[1])], over > 0 ? (whole - over) / (1 - over) : whole]);
    if (over > 0) {
      stack.push([spot.over.ink, over]);
    }
  }
}

function touches({path, width}, x, y) {
  return path.some(({from, to, area}) => {
    if (area) {
      return x >= area[0] && x <= area[0] + area[2] && y >= area[1] && y <= area[1] + area[3];
    }
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const span = dx * dx + dy * dy;
    const along = span === 0 ? 0 : Math.min(1, Math.max(0, ((x - from[0]) * dx + (y - from[1]) * dy) / span));
    return Math.hypot(x - from[0] - along * dx, y - from[1] - along * dy) <= width / 2;
  });
}

export function stackAt(canvas, x, y) {
  const stack = [];
  for (const drawn of canvas.drawn) {
    if (drawn.shape === "drawImage") {
      stamped(drawn, x, y, stack);
    } else if (drawn.shape === "fillRect" || touches(drawn, x, y)) {
      stack.push([drawn.color, drawn.alpha]);
    }
  }
  return stack;
}

export function airRaster(canvas, {width, height}) {
  const stacks = Array.from({length: width * height}, (_, index) => stackAt(canvas, (index % width) + 0.5, Math.floor(index / width) + 0.5));
  return {stacks, width, height};
}

/**
 * Args:
 *   view: where the sky looks, with the desktop lens of cosmos.
 *   size: width and height of the picture.
 *   spot: x and y in the picture.
 * Returns:
 *   the azimuth (0 to 360) and the altitude in degrees the spot shows.
 */
export function skySpot(view, {width, height}, {x, y}) {
  const middle = view.horizon / (1 + (1.88 * view.altitude) / view.fov);
  const side = ((x - width / 2) * view.fov * RAD) / width;
  const rise = ((middle * height - y) * view.fov * RAD) / (1.88 * middle * height);
  const [ahead, right, up] = [Math.cos(rise) * Math.cos(side), Math.cos(rise) * Math.sin(side), Math.sin(rise)];
  const [tilt, turn] = [view.altitude * RAD, view.azimuth * RAD];
  const [along, height3] = [ahead * Math.cos(tilt) - up * Math.sin(tilt), ahead * Math.sin(tilt) + up * Math.cos(tilt)];
  const [north, east] = [along * Math.cos(turn) - right * Math.sin(turn), along * Math.sin(turn) + right * Math.cos(turn)];
  return {azimuth: (Math.atan2(east, north) / RAD + 360) % 360, altitude: Math.asin(Math.min(1, Math.max(-1, height3))) / RAD};
}

export const apart = (first, second) => Math.hypot(((first.azimuth - second.azimuth + 540) % 360) - 180, first.altitude - second.altitude);
