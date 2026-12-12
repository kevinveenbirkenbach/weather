// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {ICONS} from "./icons.js";

export const Base = "HTMLElement" in globalThis ? globalThis.HTMLElement : class {};

export function create(tag) {
  const Defined = globalThis.customElements?.get(tag);
  if (Defined) {
    return new Defined();
  }
  return tag === "svg" || tag === "path" ? document.createElementNS("http://www.w3.org/2000/svg", tag) : document.createElement(tag);
}

export function element(tag, attributes = {}, ...children) {
  const node = create(tag);
  for (const [name, value] of Object.entries(attributes)) {
    node.setAttribute(name, value);
  }
  node.append(...children);
  return node;
}

export function icon(name) {
  return element("svg", {viewBox: "0 0 16 16", "aria-hidden": "true", focusable: "false"}, ...ICONS[name].map((d) => element("path", {d})));
}

export function sheet(text) {
  const styles = new CSSStyleSheet();
  styles.replaceSync(text);
  return styles;
}

export function emit(name, detail) {
  document.dispatchEvent(new CustomEvent(`weather:${name}`, {detail}));
}

let weatherSheet = null;

export function rootSheet() {
  if (!weatherSheet) {
    weatherSheet = new CSSStyleSheet();
  }
  if (!document.adoptedStyleSheets.includes(weatherSheet)) {
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, weatherSheet];
  }
  return weatherSheet;
}

export function transparent(color) {
  return /^transparent$|^rgba\(.*,\s*0\)$|\/\s*0\)$/.test(color);
}

export function surfacesCleared() {
  return [document.documentElement, document.body].every((node) => {
    const style = getComputedStyle(node);
    return style.backgroundImage === "none" && transparent(style.backgroundColor);
  });
}

export function layerElement() {
  return document.querySelector("weather-layer");
}

export function cosmosSettings() {
  return globalThis.cosmos?.settings ?? null;
}
