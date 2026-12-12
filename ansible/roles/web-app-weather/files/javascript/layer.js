// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {ask} from "./ask.js";
import {MINUTE} from "./math.js";
import {cellOf, cosmosPlace, placeFrom} from "./place.js";
import {creditLink} from "./providers/index.js";
import {luminance} from "./render/legible.js";
import {EMPTY, levelsKey, levelsOf} from "./render/levels.js";
import {lookKey, readLook} from "./render/look.js";
import {advance, aim, levelsAt, pace, still, visible} from "./render/motion.js";
import {paint} from "./render/paint.js";
import {palette} from "./render/palette.js";
import {scene} from "./render/scene.js";
import {UNKNOWN, frozen, sameValues} from "./state.js";
import {MODES, prefsCookie, readPrefs} from "./ui/cookie.js";
import {Base, cosmosSettings, element, emit, rootSheet, sheet, surfacesCleared} from "./ui/dom.js";
import {HOTKEY, keysLabel} from "./ui/keys.js";
import {Panel} from "./ui/panel.js";
import {MARKS, propsCss} from "./ui/props.js";
import {LAYER_CSS} from "./ui/styles.js";
import {CONDITION_LABELS, describe} from "./ui/words.js";

export const REFRESH_MS = 15 * MINUTE;
export const LOOK_CHECK_MS = MINUTE;
export const GAP_MS = 100;
const NOTHING = Object.freeze({at: -Infinity, levels: levelsKey(EMPTY), look: "", width: 0, height: 0, visible: false});

export class WeatherLayer extends Base {
  static observedAttributes = ["latitude", "longitude", "source", "mode", "hotkey", "cookie-domain"];
  fallback = null;
  #root;
  #canvas = null;
  #panel = null;
  #state = UNKNOWN;
  #asked = {key: null, at: -Infinity};
  #request = null;
  #askTimer = null;
  #frameTimer = null;
  #lookTimer = null;
  #motion = null;
  #painted = NOTHING;
  #tint = null;
  #paints = 0;

  constructor() {
    super();
    this.#root = this.attachShadow({mode: "open"});
    this.#root.adoptedStyleSheets = [sheet(LAYER_CSS)];
  }

  get state() {
    return this.#state;
  }

  get paints() {
    return this.#paints;
  }

  get hotkey() {
    return this.getAttribute("hotkey") || HOTKEY;
  }

  get framed() {
    return window.top !== window;
  }

  get mode() {
    const attribute = this.getAttribute("mode");
    const wanted = readPrefs(document.cookie).mode || (MODES.includes(attribute) ? attribute : "full");
    return this.framed && wanted !== "off" ? "values" : wanted;
  }

  get settings() {
    return {mode: this.mode, open: Boolean(this.#panel?.open)};
  }

  set settings(value) {
    if (!MODES.includes(value?.mode)) {
      return;
    }
    document.cookie = prefsCookie({...readPrefs(document.cookie), mode: value.mode}, this.getAttribute("cookie-domain"), location.protocol === "https:");
    this.refresh();
    emit("change", this.#state);
  }

  connectedCallback() {
    document.addEventListener("visibilitychange", this.#onChange);
    document.addEventListener("cosmos:change", this.#onChange);
    window.addEventListener("resize", this.#onResize);
    this.refresh();
  }

  disconnectedCallback() {
    document.removeEventListener("visibilitychange", this.#onChange);
    document.removeEventListener("cosmos:change", this.#onChange);
    window.removeEventListener("resize", this.#onResize);
    this.#quiet();
    rootSheet().replaceSync("");
    MARKS.forEach((name) => document.documentElement.removeAttribute(name));
  }

  attributeChangedCallback() {
    if (this.isConnected) {
      this.refresh();
    }
  }

  open() {
    if (!this.#panel) {
      this.#panel = new Panel({
        mode: (mode) => (this.settings = {mode}), refresh: () => this.refresh(), focus: () => this.mode,
        opened: () => emit("open", this.settings), closed: () => emit("close", this.settings),
      });
      this.#root.append(this.#panel.node);
    }
    this.#syncPanel(this.hasAttribute("data-covered"));
    this.#panel.show();
  }

  close() {
    this.#panel?.hide();
  }

  toggle() {
    if (this.#panel?.open) {
      this.close();
    } else {
      this.open();
    }
  }

  refresh() {
    if (!this.isConnected) {
      return;
    }
    const mode = this.mode;
    this.dataset.mode = mode;
    document.documentElement.setAttribute("data-weather-mode", mode);
    if (mode === "off") {
      this.#quiet();
      this.#asked = {key: null, at: -Infinity};
      this.#update(UNKNOWN);
      rootSheet().replaceSync("");
      document.documentElement.removeAttribute("data-weather-condition");
      this.#syncPanel(this.hasAttribute("data-covered"));
      return;
    }
    this.#ask();
    this.#show();
  }

  #place() {
    return placeFrom({latitude: this.getAttribute("latitude"), longitude: this.getAttribute("longitude")}, cosmosPlace(cosmosSettings()), this.fallback);
  }

  #still() {
    return this.mode === "still" || Boolean(globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  }

  #ask() {
    window.clearTimeout(this.#askTimer);
    this.#askTimer = null;
    const source = this.getAttribute("source");
    const cell = cellOf(this.#place());
    if (!cell || !source) {
      this.#request?.abort();
      this.#request = null;
      this.#asked = {key: null, at: -Infinity};
      this.#update(UNKNOWN);
      return;
    }
    if (document.visibilityState === "hidden") {
      return;
    }
    const now = Date.now();
    if (cell.key !== this.#asked.key || now - this.#asked.at >= REFRESH_MS) {
      this.#asked = {key: cell.key, at: now};
      this.#fetch(source, cell);
    }
    this.#askTimer = window.setTimeout(() => this.refresh(), this.#asked.at + REFRESH_MS - now);
  }

  #fetch(source, cell) {
    this.#request?.abort();
    const request = new AbortController();
    this.#request = request;
    ask(source, cell, {fetcher: (...args) => globalThis.fetch(...args), signal: request.signal}).then((next) => {
      if (request !== this.#request) {
        return;
      }
      this.#request = null;
      if (next && this.isConnected && this.mode !== "off") {
        this.#update(next);
        this.#show();
      }
    }).catch((error) => console.warn("weather: the new state could not be shown", error));
  }

  #update(next) {
    const changed = !sameValues(this.#state, next);
    this.#state = frozen(next);
    if (changed) {
      emit("change", this.#state);
    }
  }

  #show() {
    rootSheet().replaceSync(propsCss(this.#state));
    document.documentElement.setAttribute("data-weather-condition", this.#state.condition);
    const look = readLook();
    this.dataset.scheme = luminance(look.text) >= 0.5 ? "dark" : "light";
    const explore = cosmosSettings()?.explore === true;
    this.style.opacity = explore ? "0" : "";
    const drawing = this.mode === "full" || this.mode === "still";
    const covered = drawing && !surfacesCleared();
    this.toggleAttribute("data-covered", covered);
    this.#syncPanel(covered);
    window.clearTimeout(this.#lookTimer);
    if (!drawing || covered) {
      this.#stopFrames();
      this.#dropCanvas();
      return;
    }
    const now = Date.now();
    const cell = cellOf(this.#place());
    const levels = cell ? levelsOf(this.#state, cell.latitude) : EMPTY;
    const steady = this.#still();
    const unseen = explore || document.visibilityState === "hidden";
    this.#motion = steady ? still(levels, now) : aim(this.#motion, levels, now);
    if (steady || unseen) {
      this.#stopFrames();
    }
    if (unseen) {
      return;
    }
    if (this.#frameTimer === null && this.#stale(look)) {
      this.#paintSoon();
    } else if (steady && this.#painted.visible) {
      this.#lookTimer = window.setTimeout(() => this.#show(), LOOK_CHECK_MS);
    }
  }

  #stale(look) {
    const target = this.#motion.to;
    if (!visible(target) && !this.#painted.visible) {
      return false;
    }
    if (!this.#still() && pace(this.#motion, Date.now()) > 0) {
      return true;
    }
    return !this.#canvas || levelsKey(target) !== this.#painted.levels || lookKey(look) !== this.#painted.look
      || window.innerWidth !== this.#painted.width || window.innerHeight !== this.#painted.height;
  }

  #paintSoon() {
    window.clearTimeout(this.#frameTimer);
    const gap = this.#still() ? GAP_MS : Math.max(GAP_MS, pace(this.#motion, Date.now()));
    this.#frameTimer = window.setTimeout(() => this.#frame(), Math.max(0, this.#painted.at + gap - Date.now()));
  }

  #frame() {
    this.#frameTimer = null;
    if (!this.isConnected || document.visibilityState === "hidden" || !this.#motion) {
      return;
    }
    const now = Date.now();
    this.#motion = advance(this.#motion, now);
    this.#draw(now);
    if (this.#still()) {
      this.#lookTimer = window.setTimeout(() => this.#show(), LOOK_CHECK_MS);
      return;
    }
    const wait = pace(this.#motion, now);
    if (wait) {
      this.#frameTimer = window.setTimeout(() => this.#frame(), wait);
    }
  }

  #draw(now) {
    if (!this.#canvas) {
      this.#canvas = this.#root.appendChild(element("canvas", {"aria-hidden": "true"}));
    }
    const context = this.#canvas.getContext("2d");
    if (!context) {
      return;
    }
    const [width, height] = [window.innerWidth, window.innerHeight];
    if (this.#canvas.width !== width || this.#canvas.height !== height) {
      this.#canvas.width = width;
      this.#canvas.height = height;
    }
    const look = readLook();
    const key = lookKey(look);
    if (this.#tint?.key !== key) {
      this.#tint = {key, colors: palette(look)};
    }
    const levels = levelsAt(this.#motion, now);
    paint(context, scene(levels, this.#tint.colors, {width, height}, this.#motion.shift, now / 1000), width, height);
    this.#paints += 1;
    this.#painted = {at: now, levels: levelsKey(levels), look: key, width, height, visible: visible(levels)};
  }

  #stopFrames() {
    window.clearTimeout(this.#frameTimer);
    window.clearTimeout(this.#lookTimer);
    this.#frameTimer = null;
    this.#lookTimer = null;
  }

  #dropCanvas() {
    this.#canvas?.remove();
    this.#canvas = null;
    this.#painted = NOTHING;
  }

  #quiet() {
    window.clearTimeout(this.#askTimer);
    this.#askTimer = null;
    this.#request?.abort();
    this.#request = null;
    this.#stopFrames();
    this.#dropCanvas();
    this.#motion = null;
  }

  #syncPanel(covered) {
    if (!this.#panel) {
      return;
    }
    const state = this.#state;
    this.#panel.sync({
      mode: this.mode, condition: state.condition, label: CONDITION_LABELS[state.condition], note: describe(state, {mode: this.mode, covered}),
      credit: state.credit, link: creditLink(state.provider), hint: `${keysLabel(this.hotkey)} opens and closes this panel.`,
    });
  }

  #onChange = () => this.refresh();

  #onResize = () => {
    if (this.#canvas && this.#frameTimer === null && document.visibilityState !== "hidden" && cosmosSettings()?.explore !== true) {
      this.#paintSoon();
    }
  };
}
