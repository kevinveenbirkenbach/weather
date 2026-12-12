// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {creditLink} from "./providers/index.js";
import {UNKNOWN} from "./state.js";
import {element, icon} from "./ui/dom.js";
import {CONDITION_LABELS, describe} from "./ui/words.js";

const api = globalThis.weather;
const mode = () => {
  const settings = api ? api.settings : null;
  return settings ? settings.mode : "off";
};

function show(state) {
  const condition = document.getElementById("condition");
  condition.replaceChildren(icon(state.condition));
  condition.setAttribute("aria-label", CONDITION_LABELS[state.condition]);
  document.getElementById("reading").textContent = describe(state, {mode: mode(), covered: false});
  const link = creditLink(state.provider);
  document.getElementById("credit").replaceChildren(...(state.credit ? [link ? element("a", {href: link, target: "_blank", rel: "noopener noreferrer"}, state.credit) : state.credit] : []));
}

document.addEventListener("weather:change", (event) => show(event.detail));
document.querySelector("weather-layer")?.setAttribute("source", location.origin);
show(api ? api.state : UNKNOWN);
