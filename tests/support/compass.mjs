const RAD = Math.PI / 180;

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
