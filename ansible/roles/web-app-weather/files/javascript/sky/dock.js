// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
export const SKY = "cosmos-sky";
export const SLOTS = {far: "air", near: "near"};
const HIDDEN = ["colors", "off"];
const MODE = "data-mode";

const holdsSky = (node) => node.localName === SKY || Boolean(node.querySelector?.(SKY));

export function skyElement() {
  return document.querySelector(SKY);
}

export function offersSlots(sky) {
  const slots = sky?.slots;
  return Array.isArray(slots) && Object.values(SLOTS).every((name) => slots.includes(name));
}

export function showsSky(settings) {
  return settings?.explore === true || !HIDDEN.includes(settings?.mode);
}

export function touchesSky({type, target, oldValue, addedNodes, removedNodes}) {
  if (type === "attributes") {
    return target.localName === SKY && target.getAttribute(MODE) !== oldValue;
  }
  return target.localName === SKY || [...addedNodes, ...removedNodes].some(holdsSky);
}

export class SkyWatch {
  #changed;
  #observer = null;

  constructor(changed) {
    this.#changed = changed;
  }

  start() {
    if (this.#observer) {
      return;
    }
    const observer = new MutationObserver((records) => {
      if (records.some(touchesSky)) {
        this.#changed();
      }
    });
    observer.observe(document.documentElement, {attributeFilter: [MODE], attributeOldValue: true, childList: true, subtree: true});
    this.#observer = observer;
    if (!customElements.get(SKY)) {
      customElements.whenDefined(SKY).then(() => this.#observer === observer && this.#changed());
    }
  }

  stop() {
    this.#observer?.disconnect();
    this.#observer = null;
  }
}
