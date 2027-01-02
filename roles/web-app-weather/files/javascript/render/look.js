// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
export const LIGHT_PAGE = {top: [255, 255, 255], bottom: [255, 255, 255], text: [0, 0, 0], stage: "day"};
export const DARK_PAGE = {top: [18, 18, 18], bottom: [18, 18, 18], text: [255, 255, 255], stage: "night"};
export const STAGES = ["night", "astronomical", "nautical", "civil", "golden", "day"];

export function parseColor(text) {
  const value = String(text ?? "").trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex) {
    return [0, 2, 4].map((index) => parseInt(hex[1].slice(index, index + 2), 16));
  }
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*(?:[,/]\s*[\d.]+%?\s*)?\)$/i.exec(value);
  return rgb ? rgb.slice(1, 4).map(Number) : null;
}

export function lookFrom({top, bottom, text, stage, scheme, prefersDark}) {
  const colors = [top, bottom, text].map(parseColor);
  if (colors.every(Boolean)) {
    const named = String(stage ?? "").trim();
    return {top: colors[0], bottom: colors[1], text: colors[2], stage: STAGES.includes(named) ? named : "day"};
  }
  const schemes = String(scheme ?? "").split(/\s+/);
  const dark = schemes.includes("dark") && (!schemes.includes("light") || Boolean(prefersDark));
  return dark ? DARK_PAGE : LIGHT_PAGE;
}

export function readLook() {
  const style = getComputedStyle(document.documentElement);
  return lookFrom({
    top: style.getPropertyValue("--cosmos-sky-top"),
    bottom: style.getPropertyValue("--cosmos-sky-bottom"),
    text: style.getPropertyValue("--cosmos-text"),
    stage: style.getPropertyValue("--cosmos-stage"),
    scheme: style.colorScheme,
    prefersDark: globalThis.matchMedia?.("(prefers-color-scheme: dark)").matches,
  });
}

export function lookKey(look) {
  return [look.top, look.bottom, look.text].map((color) => color.map(Math.round).join(",")).concat(look.stage).join("|");
}
