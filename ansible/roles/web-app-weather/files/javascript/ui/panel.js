// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {MODES} from "./cookie.js";
import {element, icon} from "./dom.js";
import {MODE_LABELS} from "./words.js";

export class Panel {
  node;
  #buttons = {};
  #condition;
  #note;
  #credit;
  #hint;
  #opener = null;

  constructor(act) {
    const button = (name, label, run) => {
      const node = element("button", {type: "button", class: name, title: label, "aria-label": label}, icon(name));
      node.addEventListener("click", run);
      this.#buttons[name] = node;
      return node;
    };
    this.#condition = element("span", {class: "condition", role: "img", "aria-label": "Unknown weather"}, icon("unknown"));
    this.#note = element("p", {class: "note", "aria-live": "polite"});
    this.#credit = element("p", {class: "credit"});
    this.#hint = element("p", {class: "hint"});
    this.node = element("div", {class: "panel", popover: "auto", role: "dialog", "aria-label": "Weather settings"},
      element("header", {}, this.#condition, element("strong", {}, "Weather"),
        button("refresh", "Ask for the current weather again", act.refresh),
        button("close", "Close the weather settings (Esc)", () => this.hide())),
      this.#note,
      element("div", {class: "row", role: "group", "aria-label": "Mode"}, ...MODES.map((mode) => button(mode, MODE_LABELS[mode], () => act.mode(mode)))),
      this.#credit,
      this.#hint);
    this.node.addEventListener("toggle", (event) => {
      if (event.newState === "open") {
        this.#buttons[act.focus()]?.focus();
        act.opened();
        return;
      }
      if (this.#opener?.isConnected && typeof this.#opener.focus === "function") {
        this.#opener.focus();
      }
      this.#opener = null;
      act.closed();
    });
  }

  get open() {
    return this.node.matches(":popover-open");
  }

  show() {
    if (!this.open) {
      this.#opener = document.activeElement;
      this.node.showPopover();
    }
  }

  hide() {
    if (this.open) {
      this.node.hidePopover();
    }
  }

  sync({mode, condition, label, note, credit, link, hint}) {
    for (const name of MODES) {
      this.#buttons[name].setAttribute("aria-pressed", String(name === mode));
    }
    this.#condition.replaceChildren(icon(condition));
    this.#condition.setAttribute("aria-label", label);
    this.#note.textContent = note;
    this.#credit.replaceChildren(...(credit ? [link ? element("a", {href: link, target: "_blank", rel: "noopener noreferrer"}, credit) : credit] : []));
    this.#credit.hidden = !credit;
    this.#hint.textContent = hint;
  }
}
