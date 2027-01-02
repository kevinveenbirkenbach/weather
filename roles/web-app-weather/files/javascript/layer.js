// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {ask} from "./ask.js";
import {MINUTE} from "./math.js";
import {cellOf, cosmosPlace, placeFrom} from "./place.js";
import {Drawing} from "./render/drawing.js";
import {luminance} from "./render/legible.js";
import {EMPTY, levelsOf} from "./render/levels.js";
import {readLook} from "./render/look.js";
import {SkyWatch, showsSky, skyElement} from "./sky/dock.js";
import {Stage} from "./sky/stage.js";
import {UNKNOWN, frozen, sameValues} from "./state.js";
import {MODES, prefsCookie, readPrefs} from "./ui/cookie.js";
import {creditLine, showCredit} from "./ui/credit.js";
import {Base, cosmosSettings, emit, rootSheet, sheet, surfacesCleared} from "./ui/dom.js";
import {HOTKEY, keysLabel} from "./ui/keys.js";
import {Panel} from "./ui/panel.js";
import {MARKS, propsCss} from "./ui/props.js";
import {LAYER_CSS} from "./ui/styles.js";
import {CONDITION_LABELS, describe} from "./ui/words.js";

export const REFRESH_MS = 15 * MINUTE;
const DRAWN = ["full", "still"];

export class WeatherLayer extends Base {
  static observedAttributes = ["latitude", "longitude", "source", "mode", "hotkey", "cookie-domain", "without-menu"];
  fallback = null;
  #root;
  #stage;
  #drawing;
  #skies = new SkyWatch(() => this.refresh());
  #panel = null;
  #state = UNKNOWN;
  #asked = {key: null, at: -Infinity};
  #request = null;
  #askTimer = null;
  #calmer = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

  constructor() {
    super();
    this.#root = this.attachShadow({mode: "open"});
    this.#root.adoptedStyleSheets = [sheet(LAYER_CSS)];
    this.#stage = new Stage(this.#root);
    this.#drawing = new Drawing(this.#stage, () => this.#show());
  }

  get state() {
    return this.#state;
  }

  get paints() {
    return this.#drawing.paints;
  }

  get hotkey() {
    return this.getAttribute("hotkey") || HOTKEY;
  }

  get menu() {
    return !this.hasAttribute("without-menu");
  }

  get framed() {
    return window.top !== window;
  }

  get mode() {
    const attribute = this.getAttribute("mode");
    const chosen = this.menu ? readPrefs(document.cookie).mode : null;
    const wanted = chosen || (MODES.includes(attribute) ? attribute : "full");
    return this.framed && wanted !== "off" ? "values" : wanted;
  }

  get settings() {
    return {mode: this.mode, open: Boolean(this.#panel?.open)};
  }

  set settings(value) {
    if (!this.menu || !MODES.includes(value?.mode)) {
      return;
    }
    document.cookie = prefsCookie({...readPrefs(document.cookie), mode: value.mode}, this.getAttribute("cookie-domain"), location.protocol === "https:");
    this.refresh();
  }

  connectedCallback() {
    document.addEventListener("visibilitychange", this.#onChange);
    document.addEventListener("cosmos:change", this.#onChange);
    document.addEventListener("cosmos:view", this.#onView);
    window.addEventListener("resize", this.#onResize);
    this.#calmer?.addEventListener("change", this.#onChange);
    this.#skies.start();
    this.refresh();
  }

  disconnectedCallback() {
    document.removeEventListener("visibilitychange", this.#onChange);
    document.removeEventListener("cosmos:change", this.#onChange);
    document.removeEventListener("cosmos:view", this.#onView);
    window.removeEventListener("resize", this.#onResize);
    this.#calmer?.removeEventListener("change", this.#onChange);
    this.#skies.stop();
    this.#quiet();
    rootSheet().replaceSync("");
    MARKS.forEach((name) => document.documentElement.removeAttribute(name));
  }

  attributeChangedCallback() {
    if (!this.menu) {
      this.close();
    }
    if (this.isConnected) {
      this.refresh();
    }
  }

  open() {
    if (!this.menu) {
      return;
    }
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
    const turned = this.dataset.mode !== undefined && this.dataset.mode !== mode;
    const before = this.#state;
    this.dataset.mode = mode;
    document.documentElement.setAttribute("data-weather-mode", mode);
    if (mode === "off") {
      this.#quiet();
      this.#asked = {key: null, at: -Infinity};
      this.#update(UNKNOWN);
      rootSheet().replaceSync("");
      document.documentElement.removeAttribute("data-weather-condition");
      this.#syncPanel(this.hasAttribute("data-covered"));
    } else {
      this.#ask();
      this.#show();
    }
    if (turned && sameValues(before, this.#state)) {
      emit("change", this.#state);
    }
  }

  #place() {
    return placeFrom({latitude: this.getAttribute("latitude"), longitude: this.getAttribute("longitude")}, cosmosPlace(cosmosSettings()), this.fallback);
  }

  #still() {
    return this.mode === "still" || Boolean(this.#calmer?.matches);
  }

  get #hidden() {
    const unwanted = !this.menu && DRAWN.includes(this.mode) && !showsSky(cosmosSettings());
    return unwanted || document.visibilityState === "hidden";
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
    if (this.#hidden) {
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
    this.dataset.scheme = luminance(readLook().text) >= 0.5 ? "dark" : "light";
    const cell = cellOf(this.#place());
    const away = this.#hang(cell?.latitude ?? 0);
    const drawing = DRAWN.includes(this.mode) && (this.menu || showsSky(cosmosSettings()));
    const covered = drawing && !this.#stage.raised && !surfacesCleared();
    this.toggleAttribute("data-covered", covered);
    this.#syncPanel(covered);
    showCredit(this.#root, this.#state, !this.menu && drawing && !covered && !away);
    if (!drawing || covered) {
      this.#drawing.clear();
      return;
    }
    this.#drawing.show(cell ? levelsOf(this.#state, cell.latitude) : EMPTY, {
      steady: this.#still(), unseen: away || document.visibilityState === "hidden", clear: ["clear", "unknown"].includes(this.#state.condition),
    });
  }

  #hang(latitude) {
    const settings = cosmosSettings();
    const explore = settings?.explore === true;
    if (this.#stage.hang(showsSky(settings) ? skyElement() : null, latitude, explore)) {
      this.#drawing.repaint();
    }
    const away = explore && !this.#stage.follows;
    this.style.opacity = away ? "0" : "";
    return away;
  }

  #quiet() {
    window.clearTimeout(this.#askTimer);
    this.#askTimer = null;
    this.#request?.abort();
    this.#request = null;
    this.#drawing.end();
    showCredit(this.#root, UNKNOWN, false);
  }

  #syncPanel(covered) {
    if (!this.#panel) {
      return;
    }
    const state = this.#state;
    this.#panel.sync({
      mode: this.mode, condition: state.condition, label: CONDITION_LABELS[state.condition], note: describe(state, {mode: this.mode, covered}),
      credit: creditLine(state), hint: `${keysLabel(this.hotkey)} opens and closes this panel.`,
    });
  }

  #onChange = () => this.refresh();

  #onView = () => {
    if (this.#stage.strayed && this.mode !== "off") {
      this.#show();
    } else {
      this.#drawing.turn();
    }
  };

  #onResize = () => this.#drawing.resize();
}
