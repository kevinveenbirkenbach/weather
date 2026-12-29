// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {element} from "../../ui/dom.js";
import {glide} from "../motion.js";
import {AirBrush} from "./brush.js";
import {backdrop, near, thin} from "./scene.js";

export const KEPT_S = 1;

const canvasOf = (brush) => brush.context.canvas;

function later(levels, moment, seconds) {
  const {east, north} = glide(levels);
  return {...moment, t: moment.t + seconds, east: moment.east + east * seconds, north: moment.north + north * seconds};
}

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
    if (moment.whole) {
      this.forget();
      backdrop(brush, sight, levels, moment);
    } else {
      this.#keep(brush, sight, levels, moment);
      brush.blend(...this.#kept.map(canvasOf), (moment.t - this.#at) / KEPT_S);
    }
    thin(brush, sight, levels, moment);
  }

  #keep(brush, sight, levels, moment) {
    this.#kept ??= [0, 1].map(() => new AirBrush(element("canvas").getContext("2d")));
    const fits = this.#kept.map(canvasOf).every(({width, height}) => width === sight.width && height === sight.height);
    const age = moment.t - this.#at;
    if (!fits || this.#sprites !== brush.sprites || age < 0 || age >= 2 * KEPT_S) {
      this.#at = moment.t;
      this.#sprites = brush.sprites;
      this.#kept.forEach((kept, index) => this.#paint(kept, brush, sight, levels, later(levels, moment, index * KEPT_S)));
    } else if (age >= KEPT_S) {
      this.#at += KEPT_S;
      this.#kept.reverse();
      this.#paint(this.#kept[1], brush, sight, levels, later(levels, moment, this.#at + KEPT_S - moment.t));
    }
  }

  #paint(kept, brush, sight, levels, moment) {
    const canvas = canvasOf(kept);
    if (canvas.width !== sight.width || canvas.height !== sight.height) {
      canvas.width = sight.width;
      canvas.height = sight.height;
    }
    kept.inks = brush.inks;
    kept.sprites = brush.sprites;
    kept.clear(sight.width, sight.height);
    backdrop(kept, sight, levels, moment);
    kept.done();
  }
}
