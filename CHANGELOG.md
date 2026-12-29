# Changelog

## [0.1.0] - 2026-12-29

Added:

- Weather: clouds, rain, snow, fog, thunderstorm glow and wind of the place
- Weather: lies in the sky of cosmos, or in front of a page without one
- Weather: clouds glide and drift in the true direction of the wind
- Modes: *full*, *still*, *values* and *off*; reduced motion means *still*
- Pages: *window.weather.state*, events and CSS properties to read it
- Providers: Open-Meteo, DWD through Bright Sky and OpenWeatherMap
- Role: a cache that hides visitors from the provider, the key from visitors
- Role: a standalone weather page, and the library on the CDN

Upgrade notes:

- Role: no answer says whether it came from the cache
- Open-Meteo: free for non-commercial use only; else set *WEATHER_API_KEY*
- OpenWeatherMap: asks for its logo, which the library does not show

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): library, role, cache, tests
