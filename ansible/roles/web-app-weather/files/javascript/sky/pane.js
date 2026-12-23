// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {AirBrush} from "../render/air/brush.js";
import {element, sheet} from "../ui/dom.js";

export const THIN = 0.4;

const PANE_CSS = `
:host { position: absolute; inset: 0; display: block; pointer-events: none; transition: opacity 600ms ease; }
:host([data-thin]) { opacity: ${THIN}; }
:host([data-gone]) { opacity: 0; }
canvas { display: block; width: 100%; height: 100%; }
@media (prefers-reduced-motion: reduce) { :host { transition: none; } }
`;

export class Pane {
  host = element("div", {"aria-hidden": "true"});
  #canvas = element("canvas");
  #brush = null;

  constructor() {
    const root = this.host.attachShadow({mode: "open"});
    root.adoptedStyleSheets = [sheet(PANE_CSS)];
    root.append(this.#canvas);
  }

  get width() {
    return this.#canvas.width;
  }

  get height() {
    return this.#canvas.height;
  }

  get brush() {
    if (!this.#brush) {
      const context = this.#canvas.getContext("2d");
      this.#brush = context && new AirBrush(context);
    }
    return this.#brush;
  }

  hang(parent, slot) {
    if (this.host.getAttribute("slot") !== slot) {
      if (slot) {
        this.host.setAttribute("slot", slot);
      } else {
        this.host.removeAttribute("slot");
      }
    }
    if (this.host.parentNode !== parent) {
      parent.append(this.host);
    }
  }

  fit(width, height) {
    if (this.#canvas.width !== width || this.#canvas.height !== height) {
      this.#canvas.width = width;
      this.#canvas.height = height;
    }
    return true;
  }
}
