// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {AirPainter} from "../render/air/painter.js";
import {falls} from "../render/air/scene.js";
import {spritesOf} from "../render/air/sprites.js";
import {lookKey, readLook} from "../render/look.js";
import {css} from "../render/paint.js";
import {palette} from "../render/palette.js";
import {scene} from "../render/scene.js";
import {SLOTS, offersSlots} from "./dock.js";
import {Pane} from "./pane.js";
import {Sight, keepView, readView, restView, sameView} from "./sight.js";

export const SCALE = 0.5;
export const SOFT_SCALE = 0.25;
export const TREMBLE = 0.005;
const NO_TINT = Object.freeze({key: "", colors: null, inks: null, sprites: null});

const reachesNear = ({rain, snow, fog}) => rain > 0 || snow > 0 || fog > 0;

export class Stage {
  #root;
  #panes = null;
  #sky = null;
  #latitude = 0;
  #explore = false;
  #followed = false;
  #sight = new Sight();
  #painter = new AirPainter();
  #drawn = {azimuth: NaN, altitude: NaN, fov: NaN, horizon: NaN};
  #tint = NO_TINT;

  constructor(root) {
    this.#root = root;
  }

  get empty() {
    return this.#panes === null;
  }

  get docked() {
    return this.#sky !== null;
  }

  get raised() {
    return this.docked && this.#explore;
  }

  get follows() {
    return readView(this.#sky) !== null;
  }

  get strayed() {
    return this.follows !== this.#followed;
  }

  get view() {
    return readView(this.#sky) ?? restView(this.#latitude);
  }

  get turned() {
    return this.docked && !sameView(this.view, this.#drawn, this.#explore ? 0 : TREMBLE);
  }

  hang(sky, latitude, explore) {
    const dock = offersSlots(sky) ? sky : null;
    const moved = dock !== this.#sky;
    this.#sky = dock;
    this.#latitude = latitude;
    this.#explore = explore;
    this.#place();
    return moved;
  }

  drop() {
    this.#panes?.far.host.remove();
    this.#panes?.near.host.remove();
    this.#panes = null;
  }

  tint() {
    const look = readLook();
    const tone = lookKey(look);
    if (tone !== this.#tint.key) {
      const colors = palette(look);
      this.#tint = {key: tone, colors, inks: Object.fromEntries(Object.entries(colors).map(([name, color]) => [name, css(color)])), sprites: null};
    }
    return tone;
  }

  draw(size, levels, moment) {
    if (!this.#panes) {
      this.#panes = {far: new Pane(), near: new Pane()};
      this.#place();
    }
    if (size.width < 1 || size.height < 1 || !this.#panes.far.brush) {
      return false;
    }
    if (!this.docked) {
      return this.#drawToday(size, levels, moment);
    }
    this.#ready(moment);
    const both = reachesNear(levels);
    if (!both) {
      this.#panes.near.fit(0, 0);
    }
    return this.#drawAir("far", size, levels, moment) && (!both || this.#drawAir("near", size, levels, moment));
  }

  #ready(moment) {
    this.#tint.sprites ??= spritesOf(this.#tint.colors);
    if (this.turned) {
      this.#painter.forget();
      keepView(this.view, this.#drawn);
    }
    moment.home = restView(this.#latitude).azimuth;
  }

  #place() {
    this.#followed = this.follows;
    for (const [name, slot] of Object.entries(SLOTS)) {
      const pane = this.#panes?.[name];
      pane?.hang(this.#sky ?? this.#root, this.#sky && slot);
      pane?.host.toggleAttribute("data-thin", this.docked && this.#explore && this.follows);
      pane?.host.toggleAttribute("data-gone", this.docked && this.#explore && !this.follows);
    }
  }

  #drawToday(size, levels, moment) {
    const {far: pane, near: spare} = this.#panes;
    spare.fit(0, 0);
    pane.fit(size.width, size.height);
    pane.brush.clear(size.width, size.height);
    scene(pane.brush, levels, this.#tint.inks, size, moment);
    pane.brush.done();
    return true;
  }

  #drawAir(name, size, levels, moment) {
    const pane = this.#panes[name];
    const scale = falls(levels) ? SCALE : SOFT_SCALE;
    pane.fit(Math.ceil(size.width * scale), Math.ceil(size.height * scale));
    if (!pane.brush) {
      return false;
    }
    pane.brush.inks = this.#tint.inks;
    pane.brush.sprites = this.#tint.sprites;
    pane.brush.clear(pane.width, pane.height);
    this.#sight.aim(this.#drawn, pane.width, pane.height);
    this.#painter[name](pane.brush, this.#sight, levels, moment);
    pane.brush.done();
    return true;
  }
}
