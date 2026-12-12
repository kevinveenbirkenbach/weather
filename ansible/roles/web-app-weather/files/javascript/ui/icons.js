// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
const CLOUD = "M4.6 12.5h6.8a2.6 2.6 0 0 0 .3-5.2 3.6 3.6 0 0 0-6.9-.9 2.6 2.6 0 0 0-.2 6.1Z";
const SMALL_CLOUD = "M4.6 9.5h6.8a2.3 2.3 0 0 0 .3-4.6 3.3 3.3 0 0 0-6.3-.8 2.3 2.3 0 0 0-.8 5.4Z";

export const ICONS = {
  clear: ["M8 2.5 9.3 6.7 13.5 8 9.3 9.3 8 13.5 6.7 9.3 2.5 8 6.7 6.7Z"],
  cloudy: [CLOUD],
  fog: ["M2.5 5.5h11", "M1.5 8.5h10", "M4.5 11.5h10"],
  rain: [SMALL_CLOUD, "M5.8 11.5l-.8 2.2", "M8.6 11.5l-.8 2.2", "M11.4 11.5l-.8 2.2"],
  snow: [SMALL_CLOUD, "M5.5 12.3v.4", "M8.2 13.6v.4", "M10.9 12.3v.4"],
  thunderstorm: [SMALL_CLOUD, "M8.9 10.2 7.3 12.6h2.2l-1.4 2.4"],
  unknown: ["M8 2a6 6 0 1 0 0 12A6 6 0 1 0 8 2Z", "M6.3 6.4a1.8 1.8 0 1 1 2.4 1.7c-.5.2-.7.6-.7 1.1v.3", "M8 11.2v.3"],
  full: ["M1.5 5.5h7.8a2 2 0 1 0-2-2", "M1.5 8.5h10.6a2 2 0 1 1-2 2", "M1.5 11.5h4.5"],
  still: ["M2.5 3.5h11v9h-11Z", "M2.5 10.5 6 7l3 3 1.5-1.5 3 3"],
  values: ["M3.5 13V8.5", "M8 13V3", "M12.5 13V6"],
  off: ["M8 2a6 6 0 1 0 0 12A6 6 0 1 0 8 2Z", "M3.8 3.8l8.4 8.4"],
  refresh: ["M13 8a5 5 0 1 1-1.6-3.7", "M13 2.5v3h-3"],
  close: ["M4 4l8 8", "M12 4l-8 8"],
};
