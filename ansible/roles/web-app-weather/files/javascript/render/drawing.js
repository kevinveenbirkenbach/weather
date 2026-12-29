// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {Calm} from "./calm.js";
import {EMPTY, sameLevels} from "./levels.js";
import {START, advance, aim, levelsAt, pace, settled, still, visible} from "./motion.js";

export const GAP_MS = 100;
export const LOOK_MS = 1000;
export const LOOK_CHECK_MS = 60000;
export const FRAME_BUDGET_MS = 25;
export const TURN_BUDGET_MS = 45;
export const PAUSE_MS = 1000;
const NOTHING = Object.freeze({at: -Infinity, turned: -Infinity, look: "", visible: false});

export class Drawing {
  #stage;
  #again;
  #calm = new Calm();
  #motion = null;
  #timer = null;
  #check = null;
  #due = 0;
  #facts = {steady: false, unseen: true, clear: false};
  #levels = {...EMPTY};
  #moment = {t: 0, shift: 0, glided: 0, east: 0, north: 0, home: 0, share: 1, whole: true};
  #size = {width: 0, height: 0};
  #look = {key: "", at: -Infinity};
  #painted = {...NOTHING};
  #paints = 0;
  #instant = 0;
  #turned = 0;

  constructor(stage, again) {
    this.#stage = stage;
    this.#again = again;
  }

  get paints() {
    return this.#paints;
  }

  show(levels, facts) {
    const now = Date.now();
    this.#motion = facts.steady ? this.#rest(levels, now) : aim(this.#motion, levels, now);
    Object.assign(this.#facts, facts);
    window.clearTimeout(this.#check);
    if (facts.steady || facts.unseen) {
      this.stop();
    }
    if (facts.unseen) {
      return;
    }
    this.#readLook(now);
    if (this.#timer === null && this.#stale(now)) {
      this.#soon(now);
    } else if (this.#timer === null) {
      this.#lookAgain();
    }
  }

  turn() {
    if (!this.#idle() || !this.#shows() || !this.#stage.turned) {
      return;
    }
    const now = Date.now();
    this.#painted.turned = now;
    this.#paint(now, true);
    if (this.#turned === 0) {
      this.#turned = now;
      window.requestAnimationFrame(this.#next);
    }
  }

  resize() {
    if (!this.#stage.empty && this.#timer === null && this.#idle()) {
      this.#soon(Date.now());
    }
  }

  repaint() {
    this.#painted.look = "";
  }

  stop() {
    window.clearTimeout(this.#timer);
    window.clearTimeout(this.#check);
    this.#timer = null;
    this.#check = null;
  }

  clear() {
    this.stop();
    this.#stage.drop();
    this.#facts.unseen = true;
    Object.assign(this.#painted, NOTHING);
  }

  end() {
    this.clear();
    this.#motion = null;
  }

  #rest(levels, now) {
    const last = this.#motion;
    if (last === null || !sameLevels(last.to, levels)) {
      this.#instant = now / 1000;
    } else if (!this.#facts.steady) {
      this.#instant = this.#moment.t;
    }
    return still(levels, now, last ?? START);
  }

  #idle() {
    return this.#motion !== null && !this.#facts.unseen && document.visibilityState !== "hidden";
  }

  #shows() {
    return this.#painted.visible || visible(this.#motion.to);
  }

  #wait(now) {
    const resting = this.#facts.steady || (this.#facts.clear && this.#stage.docked && settled(this.#motion, now));
    return resting ? 0 : pace(this.#motion, now) / this.#calm.share;
  }

  #readLook(now) {
    this.#look.key = this.#stage.tint();
    this.#look.at = now;
  }

  #stale(now) {
    return this.#shows() && (this.#wait(now) > 0 || this.#stage.empty || this.#stage.turned || this.#look.key !== this.#painted.look
      || !sameLevels(this.#motion.to, this.#levels) || window.innerWidth !== this.#size.width || window.innerHeight !== this.#size.height);
  }

  #lookAgain() {
    window.clearTimeout(this.#check);
    if (this.#painted.visible) {
      this.#check = window.setTimeout(this.#again, LOOK_CHECK_MS);
    }
  }

  #soon(now) {
    this.#plan(now, Math.max(0, this.#painted.at + Math.max(GAP_MS, this.#wait(now)) - now));
  }

  #plan(now, wait) {
    window.clearTimeout(this.#timer);
    this.#due = now + wait;
    this.#timer = window.setTimeout(this.#frame, wait);
  }

  #next = () => {
    const took = Date.now() - this.#turned;
    this.#turned = 0;
    if (took < PAUSE_MS) {
      this.#calm.note(took, TURN_BUDGET_MS);
    }
  };

  #frame = () => {
    this.#timer = null;
    if (!this.#idle()) {
      return;
    }
    const now = Date.now();
    const early = this.#painted.turned + Math.max(GAP_MS, this.#wait(now)) - now;
    if (early > 0) {
      this.#plan(now, early);
      return;
    }
    this.#paint(now, this.#wait(now) === 0);
    this.#calm.note(Date.now() - this.#due, FRAME_BUDGET_MS);
    const wait = this.#wait(now);
    if (wait > 0) {
      this.#plan(now, wait);
    } else {
      this.#lookAgain();
    }
  };

  #paint(now, whole) {
    const motion = this.#motion;
    const moment = this.#moment;
    const size = this.#size;
    const frozen = this.#facts.steady && this.#stage.docked;
    if (!this.#stage.docked || now - this.#look.at >= LOOK_MS) {
      this.#readLook(now);
    }
    if (!frozen) {
      advance(motion, now, motion);
    }
    levelsAt(motion, now, this.#levels);
    moment.t = frozen ? this.#instant : now / 1000;
    moment.shift = motion.shift;
    moment.glided = motion.glided;
    moment.east = motion.east;
    moment.north = motion.north;
    moment.share = this.#facts.steady ? 1 : this.#calm.share;
    moment.whole = whole;
    size.width = window.innerWidth;
    size.height = window.innerHeight;
    if (this.#stage.draw(size, this.#levels, moment)) {
      this.#paints += 1;
      this.#painted.at = now;
      this.#painted.look = this.#look.key;
      this.#painted.visible = visible(this.#levels);
    }
  }
}
