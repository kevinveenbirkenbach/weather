// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {ask} from "./ask.js";
import {fallbackPlace, layerAttributes, readConfig} from "./config.js";
import {REFRESH_MS, WeatherLayer} from "./layer.js";
import {cellOf, cosmosPlace, placeFrom, requestUrl} from "./place.js";
import {PROVIDERS, adapt} from "./providers/index.js";
import {contrast, floorFor, legibleColor, luminance} from "./render/legible.js";
import {EMPTY, drift, levelsOf} from "./render/levels.js";
import {lookFrom} from "./render/look.js";
import {advance, aim, glide, interval, levelsAt, pace, still} from "./render/motion.js";
import {palette} from "./render/palette.js";
import {scene} from "./render/scene.js";
import {CONDITIONS, UNKNOWN, sameValues, settle} from "./state.js";
import {COOKIE, MODES, prefsCookie, readPrefs} from "./ui/cookie.js";
import {element, layerElement} from "./ui/dom.js";
import {HOTKEY, parseHotkey, pressed, typing} from "./ui/keys.js";
import {PROPERTIES, propsCss} from "./ui/props.js";
export {ask, fallbackPlace, layerAttributes, readConfig, COOKIE, MODES, prefsCookie, readPrefs, HOTKEY, parseHotkey, pressed, typing};
export {REFRESH_MS, WeatherLayer, cellOf, cosmosPlace, placeFrom, requestUrl, PROPERTIES, propsCss, PROVIDERS, adapt};
export {contrast, floorFor, legibleColor, luminance, EMPTY, drift, levelsOf, lookFrom, advance, aim, glide, interval, levelsAt, pace, still};
export {palette, scene, CONDITIONS, UNKNOWN, sameValues, settle};

function mount() {
  const script = document.querySelector("script[data-weather]");
  if (!script) {
    return;
  }
  const config = readConfig(script.dataset.weather);
  let mounted = null;
  const attach = () => {
    const present = document.querySelector("weather-layer");
    if (present) {
      mounted = present;
    }
    if (!document.body || present) {
      return;
    }
    const attributes = layerAttributes(config);
    if (mounted) {
      for (const name of ["mode", "without-menu"]) {
        delete attributes[name];
        if (mounted.hasAttribute(name)) {
          attributes[name] = mounted.getAttribute(name);
        }
      }
    }
    const layer = element("weather-layer", attributes);
    mounted = layer;
    layer.fallback = fallbackPlace(config);
    const sky = document.querySelector("cosmos-sky");
    if (sky) {
      sky.after(layer);
    } else {
      document.body.prepend(layer);
    }
  };
  const bodyWatch = new MutationObserver(attach);
  let watched = null;
  const follow = () => {
    if (document.body !== watched) {
      bodyWatch.disconnect();
      watched = document.body;
      if (watched) {
        bodyWatch.observe(watched, {childList: true});
      }
    }
    attach();
  };
  new MutationObserver(follow).observe(document.documentElement, {childList: true});
  follow();
}

function wire() {
  globalThis.weather = {
    open: () => layerElement()?.open(),
    close: () => layerElement()?.close(),
    toggle: () => layerElement()?.toggle(),
    refresh: () => layerElement()?.refresh(),
    get state() {
      const layer = layerElement();
      return layer ? layer.state : UNKNOWN;
    },
    get settings() {
      return layerElement()?.settings ?? null;
    },
    set settings(value) {
      const layer = layerElement();
      if (layer) {
        layer.settings = value;
      }
    },
  };
  document.addEventListener("keydown", (event) => {
    const layer = layerElement();
    if (!layer?.menu || event.repeat) {
      return;
    }
    if (event.key === "Escape" && layer.settings.open) {
      layer.close();
      return;
    }
    if (!typing(event.composedPath()[0]) && pressed(parseHotkey(layer.hotkey), event)) {
      event.preventDefault();
      layer.toggle();
    }
  });
  document.addEventListener("click", (event) => {
    if (layerElement()?.menu !== false && event.composedPath().some((node) => typeof node?.hasAttribute === "function" && node.hasAttribute("data-weather-open"))) {
      event.preventDefault();
      globalThis.weather.open();
    }
  });
  customElements.define("weather-layer", WeatherLayer);
  mount();
}

if (globalThis.customElements && !customElements.get("weather-layer")) {
  wire();
}
