export const WIND = {speed: 6, gust: 9, direction: 250};
export const STATES = {
  clear: {condition: "clear", cloud: 0.05},
  cloudy: {condition: "cloudy", cloud: 0.9},
  fog: {condition: "fog", cloud: 0.3, fog: 0.9},
  rain: {condition: "rain", cloud: 1, rain: 2.5},
  snow: {condition: "snow", cloud: 1, snow: 1.2},
  thunderstorm: {condition: "thunderstorm", cloud: 1, rain: 6, thunder: true},
};
export const SIZES = [{width: 1280, height: 800}, {width: 390, height: 844}];
export const MOMENTS = [{shift: 0, glided: 0, t: 1796817600}, {shift: 137.25, glided: 137.25, t: 1796817634.7}];
export const markOf = (ink) => [...ink].slice(0, 3).map((letter) => letter.charCodeAt(0));
