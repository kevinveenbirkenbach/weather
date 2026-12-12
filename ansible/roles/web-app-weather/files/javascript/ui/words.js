// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
export const CONDITION_LABELS = {clear: "Clear", cloudy: "Cloudy", fog: "Fog", rain: "Rain", snow: "Snow", thunderstorm: "Thunderstorm", unknown: "Unknown weather"};
export const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

export const MODE_LABELS = {
  full: "Animate the weather",
  still: "Show the weather as one still picture",
  values: "Draw nothing, keep the weather values for the page",
  off: "Switch the weather off",
};

export function compass(direction) {
  return COMPASS[Math.round(direction / 45) % COMPASS.length];
}

export function describe(state, {mode, covered}) {
  if (mode === "off") {
    return "Weather is off.";
  }
  const parts = [CONDITION_LABELS[state.condition]];
  if (state.temperature !== null) {
    parts.push(`${state.temperature.toFixed(1)} °C`);
  }
  if (state.cell) {
    parts.push(`wind ${state.wind.speed.toFixed(1)} m/s from ${compass(state.wind.direction)}`);
  } else {
    parts.push("no place known");
  }
  if (covered) {
    parts.push("this page keeps its own background");
  }
  return parts.join(" · ");
}
