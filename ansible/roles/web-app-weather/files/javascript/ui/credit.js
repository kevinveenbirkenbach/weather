// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {element} from "./dom.js";

const outside = (href, text) => element("a", {href, target: "_blank", rel: "noopener noreferrer"}, text);

export function creditLine({credit, creditUrl, licence, licenceUrl}) {
  return credit ? [outside(creditUrl, credit), " (", outside(licenceUrl, licence), ", adapted)"] : [];
}

function fill(node, state) {
  const line = element("span", {}, ...creditLine(state));
  if (node.textContent !== line.textContent) {
    node.replaceChildren(line);
  }
}

export function showCredit(root, state, alone) {
  const offered = [...document.querySelectorAll("[data-weather-credit]")];
  offered.forEach((node) => fill(node, state));
  const line = root.querySelector(".credit-line");
  if (!alone || !state.credit || offered.length > 0) {
    line?.remove();
    return;
  }
  const shown = line ?? element("p", {class: "credit-line", popover: "manual"});
  fill(shown, state);
  if (!line) {
    root.append(shown);
    shown.showPopover?.();
  }
}
