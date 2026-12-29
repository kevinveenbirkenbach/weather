import {AirBrush} from "../../ansible/roles/web-app-weather/files/javascript/render/air/brush.js";
import {scene} from "../../ansible/roles/web-app-weather/files/javascript/render/scene.js";
import {FakeContext} from "./canvas.mjs";

export function paper() {
  const canvas = {frames: [], calls: {}, drawn: []};
  const brush = new AirBrush(new FakeContext(canvas));
  return {canvas, brush};
}

function command({shape, alpha, color, width, path, area}) {
  if (shape === "fillRect") {
    const [x, y, wide, high] = area;
    return {shape: "rect", x, y, width: wide, height: high, color, alpha};
  }
  const [part] = path;
  if (shape === "stroke") {
    return {shape: "line", x1: part.from[0], y1: part.from[1], x2: part.to[0], y2: part.to[1], width, color, alpha};
  }
  return {shape: "ellipse", x: part.middle[0], y: part.middle[1], rx: part.radius[0], ry: part.radius[1], color, alpha};
}

/**
 * Args:
 *   levels, colors, size: what the picture without slots takes.
 *   shift, t: how far the wind has carried the drawing, and the instant in seconds.
 * Returns:
 *   the shapes the picture is made of, in their order.
 */
export function wholePicture(levels, colors, size, shift, t) {
  const {canvas, brush} = paper();
  scene(brush, levels, colors, size, {shift, glided: shift, t});
  return canvas.drawn.map(command);
}
