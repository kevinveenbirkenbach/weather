// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {element} from "../../ui/dom.js";
import {AirBrush} from "./brush.js";
import {backdrop, falls, near, thin} from "./scene.js";

export const KEPT_MS = 1000;

export class AirPainter {
  #kept = null;
  #at = -Infinity;
  #sprites = null;

  forget() {
    this.#at = -Infinity;
  }

  near(brush, sight, levels, moment) {
    near(brush, sight, levels, moment);
  }

  far(brush, sight, levels, moment) {
    if (moment.turning || !falls(levels)) {
      this.forget();
      backdrop(brush, sight, levels, moment);
    } else {
      this.#keep(brush, sight, levels, moment);
      brush.lay(this.#kept.context.canvas);
    }
    thin(brush, sight, levels, moment);
  }

  #keep(brush, sight, levels, moment) {
    this.#kept ??= new AirBrush(element("canvas").getContext("2d"));
    const {canvas} = this.#kept.context;
    const fits = canvas.width === sight.width && canvas.height === sight.height;
    const age = moment.t * 1000 - this.#at;
    if (fits && this.#sprites === brush.sprites && age >= 0 && age < KEPT_MS) {
      return;
    }
    if (!fits) {
      canvas.width = sight.width;
      canvas.height = sight.height;
    }
    this.#at = moment.t * 1000;
    this.#sprites = brush.sprites;
    this.#kept.inks = brush.inks;
    this.#kept.sprites = brush.sprites;
    this.#kept.clear(canvas.width, canvas.height);
    backdrop(this.#kept, sight, levels, moment);
    this.#kept.done();
  }
}
