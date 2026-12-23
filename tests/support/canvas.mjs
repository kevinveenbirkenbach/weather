const UNIT = [1, 0, 0, 1, 0, 0];

export class FakeGradient {
  stops = [];

  constructor(share) {
    this.share = share;
  }

  addColorStop(at, color) {
    this.stops.push([at, color]);
  }
}

export class FakeContext {
  globalAlpha = 1;
  globalCompositeOperation = "source-over";
  fillStyle = "#000000";
  strokeStyle = "#000000";
  lineWidth = 1;
  lineCap = "butt";
  #canvas;
  #matrix = UNIT;
  #path = [];

  constructor(canvas) {
    this.#canvas = canvas;
  }

  get canvas() {
    return this.#canvas;
  }

  #count(name) {
    const {calls} = this.#canvas;
    calls[name] = (calls[name] ?? 0) + 1;
  }

  #draw(shape, facts) {
    this.#canvas.drawn.push({shape, alpha: this.globalAlpha, matrix: this.#matrix, blend: this.globalCompositeOperation, ...facts});
  }

  clearRect(...area) {
    this.#canvas.frames.push(Date.now());
    this.#canvas.drawn = [];
    this.#canvas.cleared = area;
  }

  setTransform(...matrix) {
    this.#matrix = matrix;
  }

  createRadialGradient(...circles) {
    const [x, y, inner, x2, y2, radius] = circles;
    this.#count("gradient");
    return new FakeGradient((px, py) => (Math.hypot(px - x, py - y) - inner) / (radius - inner));
  }

  createLinearGradient(x1, y1, x2, y2) {
    this.#count("gradient");
    return new FakeGradient((px, py) => ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / ((x2 - x1) ** 2 + (y2 - y1) ** 2));
  }

  beginPath() {
    this.#count("beginPath");
    this.#path = [];
  }

  moveTo(x, y) {
    this.#count("moveTo");
    this.#path.push({from: [x, y]});
  }

  lineTo(x, y) {
    this.#count("lineTo");
    this.#path.at(-1).to = [x, y];
  }

  rect(...area) {
    this.#count("rect");
    this.#path.push({area});
  }

  ellipse(x, y, rx, ry) {
    this.#count("ellipse");
    this.#path.push({middle: [x, y], radius: [rx, ry]});
  }

  fill() {
    this.#count("fill");
    this.#draw("fill", {color: this.fillStyle, path: this.#path});
  }

  stroke() {
    this.#count("stroke");
    this.#draw("stroke", {color: this.strokeStyle, width: this.lineWidth, cap: this.lineCap, path: this.#path});
  }

  fillRect(...area) {
    this.#count("fillRect");
    this.#draw("fillRect", {color: this.fillStyle, area});
  }

  drawImage(image, ...area) {
    if (image.width === 0 || image.height === 0) {
      throw new Error("InvalidStateError: the image has no pixel");
    }
    this.#count("drawImage");
    this.#draw("drawImage", {image, area});
  }
}

export const FRAME_CALLS = ["fill", "stroke", "fillRect", "drawImage"];

export const work = (canvas) => FRAME_CALLS.reduce((sum, name) => sum + (canvas.calls[name] ?? 0), 0);
