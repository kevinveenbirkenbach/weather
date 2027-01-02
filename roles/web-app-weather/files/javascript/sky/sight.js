// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
export const RAD = Math.PI / 180;
export const REST = Object.freeze({altitude: 0, fov: 180, horizon: 0.86});
export const REACH = 0.94;
const PARTS = ["azimuth", "altitude", "fov", "horizon"];
const LEVEL = 0.005;
const EDGE = 1e-6;
const LEAN = 0.02;
const AHEAD = 181;
const SOUTHWARD = Object.freeze({...REST, azimuth: 180});
const NORTHWARD = Object.freeze({...REST, azimuth: 0});

export function restView(latitude) {
  return latitude >= 0 ? SOUTHWARD : NORTHWARD;
}

function middleOf({horizon, altitude, fov}) {
  const share = 1 + (2 * REACH * altitude) / fov;
  return Math.abs(share) < EDGE ? REST.horizon : horizon / share;
}

export function readView(sky) {
  const view = sky?.view;
  return view && PARTS.every((name) => Number.isFinite(view[name])) && view.fov > 0 ? view : null;
}

/**
 * Args:
 *   first, second: two views as readView returns them.
 *   slack: how far they may lie apart and still count as the same, as a share of the field of view of the first.
 */
export function sameView(first, second, slack) {
  const apart = (name) => Math.abs(first[name] - second[name]);
  const turn = Math.min(apart("azimuth"), 360 - apart("azimuth"));
  return [turn, apart("altitude"), apart("fov"), apart("horizon") * first.fov].every((degrees) => degrees <= slack * first.fov);
}

export function keepView(view, out) {
  for (const name of PARTS) {
    out[name] = view[name];
  }
}

export class Sight {
  x = 0;
  y = 0;
  side = 0;
  cos = 1;
  sin = 0;
  width = 0;
  height = 0;
  kx = 1;
  ky = 1;
  unit = 1;
  #turn = [1, 0];
  #tilt = [1, 0];
  #middle = 0;
  #behind = false;

  aim(view, width, height) {
    const square = Math.abs(view.horizon - 0.5 - view.altitude / view.fov) < LEVEL;
    const middle = square ? 0.5 : middleOf(view);
    this.width = width;
    this.height = height;
    this.ky = square ? height / view.fov : (2 * REACH * middle * height) / view.fov;
    this.kx = square ? this.ky : width / view.fov;
    this.unit = Math.sqrt(this.kx * this.ky);
    this.#middle = middle * height;
    this.#behind = width / this.kx > AHEAD;
    this.#turn[0] = Math.cos(view.azimuth * RAD);
    this.#turn[1] = Math.sin(view.azimuth * RAD);
    this.#tilt[0] = Math.cos(view.altitude * RAD);
    this.#tilt[1] = Math.sin(view.altitude * RAD);
  }

  faces(east, north, up) {
    return this.#behind || this.#tilt[0] * (this.#turn[1] * east + this.#turn[0] * north) + this.#tilt[1] * up > 0;
  }

  place(east, north, up) {
    const across = this.#turn[0] * east - this.#turn[1] * north;
    const along = this.#turn[1] * east + this.#turn[0] * north;
    const depth = this.#tilt[0] * along + this.#tilt[1] * up;
    const rise = this.#tilt[0] * up - this.#tilt[1] * along;
    this.side = Math.atan2(across, depth) / RAD;
    this.x = this.width / 2 + this.kx * this.side;
    this.y = this.#middle - (this.ky * Math.atan2(rise, Math.hypot(across, depth))) / RAD;
  }

  lean(east, north, up) {
    this.place(east, north, up + LEAN * Math.hypot(east, north, up));
    const x = this.x;
    const y = this.y;
    this.place(east, north, up);
    const length = Math.hypot(x - this.x, y - this.y);
    this.cos = length > 0 ? (this.y - y) / length : 1;
    this.sin = length > 0 ? (x - this.x) / length : 0;
  }

  covers(x, y) {
    return x >= 0 && x <= this.width && y >= 0 && y <= this.height;
  }

  holds(margin) {
    return this.x >= -margin && this.x <= this.width + margin && this.y >= -margin && this.y <= this.height + margin;
  }
}
