import {FakeNode} from "./browser.mjs";

export const REST = {azimuth: 180, altitude: 0, fov: 180, horizon: 0.86};

/**
 * Args:
 *   facts: slots and view as the element offers them; a release without them gets {}.
 * Returns:
 *   an element <cosmos-sky> for the fake page.
 */
export function skyNode(facts = {slots: ["air", "ground", "near"], view: REST}) {
  return Object.assign(new FakeNode("cosmos-sky"), facts);
}

export function turnTo(page, sky, change) {
  sky.view = {...sky.view, ...change};
  page.document.dispatchEvent(Object.assign(new Event("cosmos:view"), {detail: sky.view}));
}

export function reduceMotion(page, on) {
  page.media["(prefers-reduced-motion: reduce)"] = on;
  page.motion.dispatchEvent(new Event("change"));
}

export const paneIn = (parent, slot) => parent.children.find((node) => node.getAttribute("slot") === slot) ?? null;
export const canvasIn = (parent, slot) => paneIn(parent, slot)?.shadowRoot.find("canvas")[0] ?? null;
