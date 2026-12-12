// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {settle} from "../state.js";
import * as brightsky from "./brightsky.js";
import * as meteo from "./open-meteo.js";
import * as owm from "./openweathermap.js";

export const PROVIDERS = {"open-meteo": meteo, brightsky, openweathermap: owm};

export function adapt(provider, body) {
  if (!Object.hasOwn(PROVIDERS, provider)) {
    return null;
  }
  const adapter = PROVIDERS[provider];
  return settle({...adapter.adapt(body), provider, credit: adapter.CREDIT});
}

export function creditLink(provider) {
  return Object.hasOwn(PROVIDERS, provider ?? "") ? PROVIDERS[provider].LINK : null;
}
