# Notice

weather is released under the MIT licence (see `LICENSE`). The library embeds
no third-party data. The role carries one list derived from Natural Earth and,
for its tests alone, one recorded answer of Open-Meteo and one of Bright Sky
(all below). In the browser the library reads the current weather of a 0.1
degree grid cell from the deployment's own weather domain, whose cache asks
one of the providers below; the layer's panel and
`window.weather.state.credit` carry the credit line of the provider that
answered.

## Weather providers

Terms last read on 2026-12-28. The panel and the standalone page show each
credit line with a link to the provider, a link to the licence of the data and
the word "adapted", because the library maps the answer to its own state.

### Open-Meteo

- **Endpoint**: `https://api.open-meteo.com/v1/forecast` with `current=...`
- **URL**: <https://open-meteo.com/>
- **Terms**: <https://open-meteo.com/en/terms>; the keyless endpoint is for
  non-commercial use, a commercial deployment sets `WEATHER_API_KEY` for the
  customer endpoint or pins another provider.
- **Data licence**: Creative Commons Attribution 4.0 (CC BY 4.0),
  <https://open-meteo.com/en/licence>
- **Required credit**: "Weather data by Open-Meteo.com", linked to
  <https://open-meteo.com/>, beside every place that shows the data, with a
  link to the licence and a word on changes
- **Recorded for the tests**:
  `ansible/roles/web-app-weather/tests/e2e/playwright/fixtures/berlin/open-meteo.json`,
  fetched at 2026-12-11T23:55:44Z and kept unchanged; the tests set the
  weather they need on a copy in memory. Weather data by Open-Meteo.com, under
  the licence above.

### DWD through Bright Sky

- **Endpoint**: `https://api.brightsky.dev/current_weather`
- **URL**: <https://brightsky.dev/>; Bright Sky's own code is MIT.
- **Data source**: Deutscher Wetterdienst (DWD) Open Data,
  <https://opendata.dwd.de/>
- **Terms**: Bright Sky is free to use for all purposes and passes on the terms
  of the DWD, which apply to the data,
  <https://www.dwd.de/DE/service/rechtliche_hinweise/rechtliche_hinweise_node.html>,
  in English <https://www.dwd.de/EN/service/legal_notice/legal_notice_node.html>
- **Data licence**: Creative Commons Attribution 4.0 (CC BY 4.0),
  <https://creativecommons.org/licenses/by/4.0/>
- **Required credit**: the DWD as source ("Source: Deutscher Wetterdienst");
  the library shows "Source: Deutscher Wetterdienst, via Bright Sky", linked
  to <https://brightsky.dev/>
- **Recorded for the tests**: `brightsky.json` in the same folder, fetched at
  the same time and used in the same way. Source: Deutscher Wetterdienst, via
  Bright Sky.

### OpenWeatherMap

- **Endpoint**: `https://api.openweathermap.org/data/2.5/weather` with
  `units=metric`; needs `WEATHER_API_KEY`.
- **URL**: <https://openweathermap.org/>
- **Terms**: <https://openweathermap.org/terms> and the terms and conditions
  of sale,
  <https://openweather.co.uk/api/files/file/OpenWeather_T%26C_of_sale.pdf>,
  which name CC BY-SA 4.0 for products and services and the ODbL for data and
  database
- **Data licence**: Open Database License (ODbL 1.0) for every plan but
  Enterprise, as OpenWeather states on <https://openweathermap.org/faq> and
  <https://openweathermap.org/full-price>;
  <https://opendatacommons.org/licenses/odbl/1-0/>
- **Enterprise plan**: not supported. Its data comes under a separate
  commercial licence, the library cannot tell the plans apart and would name
  the ODbL for it
- **Required credit**: "Weather data provided by OpenWeather", linked to
  <https://openweathermap.org/>, and the OpenWeather logo, in a visible part
  of the application (<https://openweathermap.org/faq>, "How should I credit
  OpenWeather?"). The library shows the text and the links and no logo: this
  repository ships none. A deployment that pins this provider can set the logo
  on its own pages only, not into the panel or the standalone page
- **Another reading**: <https://openweathermap.org/guide>, "How to provide
  attribution", recommends "Weather data © OpenWeather" with the licence
  reference and "OpenWeather branding requirements" and names no logo. weather
  does not take this as lifting the logo the FAQ asks for
- **Nothing recorded**: `openweathermap.json` in the same folder is written
  from the documentation and holds made-up values.

## German cells: Natural Earth

- **Name**: Natural Earth 1:10m cultural vectors, Admin 0 Countries
  (`ne_10m_admin_0_countries`)
- **Version**: `nvkelso/natural-earth-vector` commit
  `ca96624a56bd078437bca8184e78163e5039ad19` (`VERSION` file: `5.2.0-pre`),
  file `geojson/ne_10m_admin_0_countries.geojson`
  (SHA-256 `239eec57ac17f100a11e2536cffc56752c318b50ae765b0918ff7aab4ce8f255`).
- **URL**: <https://www.naturalearthdata.com/>,
  <https://github.com/nvkelso/natural-earth-vector>
- **Licence**: public domain: "All versions of Natural Earth raster + vector
  map data found on this website are in the public domain."
- **Licence URL**: <https://www.naturalearthdata.com/about/terms-of-use/>
- **Extracted**: `ansible/roles/web-app-weather/files/german-cells.json`, the
  0.1 degree grid cells (keyed like the library's cells, for example
  `52.5/13.4`) that lie entirely inside the feature with `ADM0_A3` `DEU`: no
  edge of any ring of its MultiPolygon touches the cell, and a corner of the
  cell lies inside, tested even-odd against every ring.
  `node tools/cells.mjs [local copy]` regenerates it, `node tools/cells.mjs
  --fetch <path>` downloads the pinned file, and both refuse a file with
  another checksum. Made with Natural Earth.

## Adapted from cosmos

- **Name**: cosmos, <https://github.com/kevinveenbirkenbach/cosmos>
- **Version**: commit `90a0003e3dd79a1a7dd1cc1da33c15c19b2f6e43`
- **Licence**: MIT, Copyright (c) 2026 Kevin Veen-Birkenbach
- **Adapted parts**:
  - `ui/keys.js`: `parseHotkey`, `pressed`, `typing` and `keysLabel` from
    cosmos `prefs.js` and `math.js`.
  - `ui/cookie.js`: `readPrefs` and `prefsCookie` from cosmos `prefs.js`.
  - `ui/dom.js`: `create`, `element`, `icon`, `sheet`, `emit`, `rootSheet`,
    `transparent`, `surfacesCleared` and `Base` from cosmos `dom.js`.
  - `ui/styles.js`: the host and panel rules of cosmos `SKY_CSS`.
  - `ui/panel.js`: the popover panel with its focus return from cosmos
    `panel.js`.
  - `weather.mjs`: `mount` and `wire` from cosmos `cosmos.mjs`.
  - `render/legible.js`: `luminance` and `contrast` (the WCAG 2 formulas)
    from cosmos `astro.js`.
  - `sky/sight.js`: the lens that maps a place in the sky to the window,
    from `lens` and `place` of cosmos `view.js` at commit
    `a14ce66eae3886a6498a54e63ae606c014f9381f` (v0.10.0).
  - `tests/support/cosmos-sky.mjs`: the paint order and the explore mode of
    cosmos `sky.js` and the host rules of `SKY_CSS` in `dom.js`, at the same
    commit; it imports the released modules.
  - `tests/e2e/`: the shims, `stage.mjs`, `serve.mjs`, the Playwright config
    and the jobs of `.github/workflows/ci.yml`, from cosmos `tests/e2e/` and
    `ci.yml` at the same commit.
  - `tests/render/legible.test.mjs`: the tint of the ground from
    `paintGround` of cosmos `view.js` at the same commit.
  - `tests/fixtures/cosmos-sky.json` and `tests/support/cosmos.mjs`: the sky
    colour stops, the stage edges and the text choice of cosmos `astro.js`,
    used only by the legibility test to recreate the skies cosmos draws.
  - `tests/support/browser.mjs` and `tests/support/platform.mjs`: the browser
    stub of cosmos `tests/mount.test.mjs`, extended.

## mulberry32

- **Used in**: `render/random.js`, the seeded generator that places clouds,
  drops and flakes, and its mixing step alone, which gives each drop a new
  place whenever it falls again (`render/air/fall.js`).
- **Author**: Tommy Ettinger
- **Licence**: public domain
