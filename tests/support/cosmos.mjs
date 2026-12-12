import {readFileSync} from "node:fs";
import {relative} from "./raster.mjs";

const FIXTURE = JSON.parse(readFileSync(new URL("../fixtures/cosmos-sky.json", import.meta.url), "utf8"));
const BLACK = [0, 0, 0];
const WHITE = [255, 255, 255];

const hex = (text) => [1, 3, 5].map((index) => parseInt(text.slice(index, index + 2), 16));
const mix = (from, to, share) => from.map((value, index) => value + (to[index] - value) * share);
const ratio = (first, second) => {
  const [high, low] = [relative(first), relative(second)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
};

export function cosmosTones(altitude) {
  const level = Math.min(Math.max(altitude, FIXTURE.sky[0][0]), FIXTURE.sky.at(-1)[0]);
  const index = Math.max(FIXTURE.sky.findIndex(([edge]) => edge >= level), 1);
  const [low, lowTop, lowBottom] = FIXTURE.sky[index - 1];
  const [high, highTop, highBottom] = FIXTURE.sky[index];
  const share = (level - low) / (high - low);
  const top = mix(hex(lowTop), hex(highTop), share).map(Math.round);
  const bottom = mix(hex(lowBottom), hex(highBottom), share).map(Math.round);
  const both = (text) => Math.min(ratio(text, top), ratio(text, bottom));
  const light = both(BLACK) >= 4.5 || (both(WHITE) < 4.5 && ratio(BLACK, top) >= ratio(WHITE, top));
  const text = light ? BLACK : WHITE;
  const stage = FIXTURE.stages.find(([edge]) => edge === null || altitude < edge)[1];
  return {top, bottom, text, stage, legible: both(text) >= 4.5 ? "all" : "top"};
}

export function cosmosSettings(name) {
  return structuredClone(FIXTURE.settings[name]);
}

export function sweep(step) {
  return Array.from({length: Math.round(180 / step) + 1}, (_, index) => cosmosTones(-90 + index * step));
}
