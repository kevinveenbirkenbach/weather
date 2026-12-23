import {tones} from "/cosmos/astro/astro.js";
import {Base, clearDocument, element, emit, fadePage, paintDocument, sheet, surfacesCleared} from "/cosmos/dom.js";
import {Explorer} from "/cosmos/explore/explore.js";
import {lens, paintGround, paintSky, place, skyView} from "/cosmos/view.js";

const CSS = `
:host { position: fixed; inset: 0; z-index: -1; display: block; pointer-events: none; contain: strict; }
canvas, ::slotted(*) { position: absolute; inset: 0; display: block; width: 100%; height: 100%; }
:host(:is([data-mode="colors"], [data-mode="off"], [data-covered])) :is(canvas, slot) { display: none; }
:host([data-explore]) { z-index: 2147483647; pointer-events: auto; cursor: grab; touch-action: none; }
`;
const PLACE = {latitude: 52.5, longitude: 13.4};
const VIEW = ["azimuth", "altitude", "fov"];
const HILLS = Array.from({length: 360}, (_, azimuth) => {
  const wave = (count, phase) => Math.sin(((azimuth * count + phase) * Math.PI) / 180);
  return Math.max(1, 6 + 3.2 * wave(3, 40) + 2 * wave(7, 110) + 0.9 * wave(17, 20) + 0.4 * wave(41, 75));
});

export class CosmosSky extends Base {
  static observedAttributes = ["time", "latitude", "longitude", ...VIEW];
  #stars = element("canvas", {"aria-hidden": "true"});
  #ground = element("canvas", {"aria-hidden": "true"});
  #explorer = null;
  #frame = 0;
  #told = "";
  #stage = "";
  #mode = "full";
  paints = 0;
  blank = false;

  constructor() {
    super();
    const root = this.attachShadow({mode: "open"});
    root.adoptedStyleSheets = [sheet(CSS)];
    root.append(this.#stars, element("slot", {name: "air"}), this.#ground, element("slot", {name: "near"}));
  }

  get slots() {
    return ["air", "ground", "near"];
  }

  get view() {
    const view = this.#view();
    const sight = lens(view, window.innerWidth, window.innerHeight);
    return {azimuth: view.azimuth, altitude: view.altitude, fov: view.fov, horizon: place(sight, 0, view.azimuth).y / window.innerHeight};
  }

  get settings() {
    return {mode: this.#mode, place: "attribute", ...this.#place(), explore: Boolean(this.#explorer)};
  }

  set settings({mode}) {
    this.#mode = mode;
    emit("change", this.settings);
    this.#soon();
  }

  connectedCallback() {
    window.addEventListener("resize", this.#soon);
    this.#stage = "";
    this.#draw();
  }

  disconnectedCallback() {
    window.removeEventListener("resize", this.#soon);
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    clearDocument();
  }

  attributeChangedCallback() {
    if (this.isConnected) {
      this.#soon();
    }
  }

  explore() {
    this.#explorer ??= new Explorer(this, this.#view(), {horizon: () => "on", steer: this.#soon, leave: () => this.leave(), busy: () => false, tap: () => null});
    this.#switch(true);
  }

  leave() {
    this.#explorer?.stop();
    this.#explorer = null;
    this.#switch(false);
  }

  #switch(on) {
    this.toggleAttribute("data-explore", on);
    fadePage(on);
    emit("change", this.settings);
    this.#soon();
  }

  #place() {
    const [latitude, longitude] = ["latitude", "longitude"].map((name) => Number(this.getAttribute(name) ?? PLACE[name]));
    return {latitude, longitude};
  }

  #view() {
    return this.#explorer?.view ?? skyView(Object.fromEntries(VIEW.map((name) => [name, this.getAttribute(name)])), this.#place().latitude, null);
  }

  #soon = () => {
    this.#frame ||= requestAnimationFrame(() => {
      this.#frame = 0;
      this.#draw();
    });
  };

  #draw() {
    this.paints += 1;
    const mode = this.#explorer ? "full" : this.#mode;
    this.dataset.mode = mode;
    this.toggleAttribute("data-covered", !this.#explorer && !surfacesCleared());
    if (mode !== "full" || this.hasAttribute("data-covered")) {
      return;
    }
    this.#tell(this.view);
    if (!this.blank) {
      this.#paint();
    }
  }

  #paint() {
    const [width, height] = [window.innerWidth, window.innerHeight];
    const [ms, where, view] = [Date.parse(this.getAttribute("time") ?? "") || Date.now(), this.#place(), this.#view()];
    const look = tones(ms, where.latitude, where.longitude);
    for (const canvas of [this.#stars, this.#ground]) {
      Object.assign(canvas, {width, height});
    }
    const sight = lens(view, width, height);
    paintDocument(look);
    paintSky(this.#stars.getContext("2d"), {ms, where, look, view, turned: false, bare: true, width, height, land: {profile: HILLS, map: null}, layers: null});
    paintGround(this.#ground.getContext("2d"), sight, place(sight, 0, view.azimuth), look, {profile: HILLS, map: null});
    if (look.stage !== this.#stage) {
      this.#stage = look.stage;
      emit("change", this.settings);
    }
  }

  #tell(view) {
    const told = JSON.stringify(view);
    if (told !== this.#told) {
      this.#told = told;
      emit("view", view);
    }
  }
}

customElements.define("cosmos-sky", CosmosSky);
globalThis.cosmos = {
  get settings() {
    return document.querySelector("cosmos-sky")?.settings ?? null;
  },
  set settings(value) {
    document.querySelector("cosmos-sky").settings = value;
  },
};
if (document.querySelector("script[data-cosmos]") && !document.querySelector("cosmos-sky")) {
  document.body.prepend(element("cosmos-sky"));
}
