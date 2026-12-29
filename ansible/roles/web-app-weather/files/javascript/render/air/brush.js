// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {Brush, FAINT} from "../paint.js";

export class AirBrush extends Brush {
  inks = null;
  sprites = null;
  #width = 0;
  #height = 0;

  clear(width, height) {
    super.clear(width, height);
    this.#width = width;
    this.#height = height;
  }

  wash(ink, alpha) {
    if (alpha > FAINT) {
      this.tint(this.inks[ink]);
      this.rect(0, 0, this.#width, this.#height, alpha);
    }
  }

  stamp(sprite, sight, width, height, alpha) {
    if (alpha > FAINT) {
      this.context.globalAlpha = alpha;
      this.context.setTransform(sight.cos * width, sight.sin * width, -sight.sin * height, sight.cos * height, sight.x, sight.y);
      this.context.drawImage(this.sprites[sprite], -0.5, -0.5, 1, 1);
      this.context.setTransform(1, 0, 0, 1, 0, 0);
    }
  }

  dab(sprite, x, y, size, alpha) {
    if (alpha > FAINT) {
      this.context.globalAlpha = alpha;
      this.context.drawImage(this.sprites[sprite], x - size / 2, y - size / 2, size, size);
    }
  }

  blend(first, second, share) {
    this.context.globalAlpha = 1 - share;
    this.context.drawImage(first, 0, 0);
    this.context.globalCompositeOperation = "lighter";
    this.context.globalAlpha = share;
    this.context.drawImage(second, 0, 0);
    this.context.globalCompositeOperation = "source-over";
  }

  begin() {
    this.context.beginPath();
  }

  streak(x1, y1, x2, y2) {
    this.context.moveTo(x1, y1);
    this.context.lineTo(x2, y2);
  }

  dot(x, y, size) {
    this.context.rect(x - size / 2, y - size / 2, size, size);
  }

  stroke(alpha) {
    this.context.globalAlpha = alpha;
    this.context.stroke();
  }

  fill(alpha) {
    this.context.globalAlpha = alpha;
    this.context.fill();
  }
}
