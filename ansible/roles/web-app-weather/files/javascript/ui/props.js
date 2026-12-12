// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
export const MARKS = ["data-weather-condition", "data-weather-mode"];

export const PROPERTIES = [
  ["--weather-cloud", "<number>", "0", (state) => state.cloud],
  ["--weather-rain", "<number>", "0", (state) => state.rain],
  ["--weather-snow", "<number>", "0", (state) => state.snow],
  ["--weather-wind-speed", "<number>", "0", (state) => state.wind.speed],
  ["--weather-wind-direction", "<angle>", "0deg", (state) => `${state.wind.direction}deg`],
  ["--weather-fog", "<number>", "0", (state) => state.fog],
];

export function propsCss(state) {
  const rules = PROPERTIES.map(([name, syntax, initial]) => `@property ${name} { syntax: "${syntax}"; inherits: true; initial-value: ${initial}; }`);
  const values = PROPERTIES.map(([name, , , value]) => `${name}: ${value(state)};`);
  return `${rules.join("\n")}\n:root { ${values.join(" ")} }`;
}
