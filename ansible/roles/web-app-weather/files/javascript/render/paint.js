// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
export const FAINT = 0.002;

export const css = (rgb) => `rgb(${rgb.map((value) => Math.round(value)).join(" ")})`;

export class Brush {
  #context;

  constructor(context) {
    this.#context = context;
  }

  get context() {
    return this.#context;
  }

  clear(width, height) {
    this.#context.setTransform(1, 0, 0, 1, 0, 0);
    this.#context.clearRect(0, 0, width, height);
  }

  done() {
    this.#context.globalAlpha = 1;
  }

  tint(color) {
    this.#context.fillStyle = color;
  }

  pen(color, width) {
    this.#context.strokeStyle = color;
    this.#context.lineWidth = width;
    this.#context.lineCap = "round";
  }

  rect(x, y, width, height, alpha) {
    if (alpha > FAINT) {
      this.#context.globalAlpha = alpha;
      this.#context.fillRect(x, y, width, height);
    }
  }

  line(x1, y1, x2, y2, alpha) {
    if (alpha > FAINT) {
      this.#context.globalAlpha = alpha;
      this.#context.beginPath();
      this.#context.moveTo(x1, y1);
      this.#context.lineTo(x2, y2);
      this.#context.stroke();
    }
  }

  oval(x, y, rx, ry, alpha) {
    if (alpha > FAINT) {
      this.#context.globalAlpha = alpha;
      this.#context.beginPath();
      this.#context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      this.#context.fill();
    }
  }
}
