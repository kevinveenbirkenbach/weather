// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {finite} from "./math.js";
import {MODES} from "./ui/cookie.js";

export function readConfig(text) {
  if (!text) {
    return {};
  }
  try {
    const config = JSON.parse(text);
    return config && typeof config === "object" && !Array.isArray(config) ? config : {};
  } catch {
    return {};
  }
}

export function layerAttributes(config) {
  const attributes = {};
  if (typeof config.source === "string" && config.source) {
    attributes.source = config.source;
  }
  if (typeof config.cookieDomain === "string" && config.cookieDomain) {
    attributes["cookie-domain"] = config.cookieDomain;
  }
  if (typeof config.hotkey === "string" && config.hotkey) {
    attributes.hotkey = config.hotkey;
  }
  if (config.menu === false) {
    attributes["without-menu"] = "";
  }
  if (MODES.includes(config.mode)) {
    attributes.mode = config.mode;
  }
  return attributes;
}

export function fallbackPlace(config) {
  return finite(config.latitude) && finite(config.longitude) ? {latitude: Number(config.latitude), longitude: Number(config.longitude)} : null;
}
