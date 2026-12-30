# Embedding

## Load

Infinito.Nexus apps load the library same-origin from the CDN path every vhost serves; the page's Content Security Policy needs the weather origin in `connect-src`:

```html
<script type="module"
        src="/_infinito/cdn/roles/web-app-weather/latest/js/weather.js?v=<version>"
        data-weather='{"source": "https://weather.example.org", "cookieDomain": "example.org"}'></script>
```

- The script tag goes into `<head>`; the module mounts one `<weather-layer>` into `<body>`, right after `<cosmos-sky>` when that exists, and mounts it again after a page replaces its body, with the `mode` attribute the layer before it had, so what a control of the page set holds.
- `?v=` busts the cache of `weather.js` after a release; inside the library every import carries `?v=` and the content hash of the whole library.
- `data-weather` keys, all optional:
  - `source`: the origin of the deployment's weather domain. Without it nothing is requested and the state stays `unknown`.
  - `latitude`, `longitude`: the deployment default place, used only when neither the element nor cosmos knows a place.
  - `cookieDomain`: the parent domain all apps share, so a mode chosen once holds everywhere; without it the mode holds for this host only.
  - `hotkey`: replaces `alt+shift+w`, for example `ctrl+alt+w`.
  - `mode`: the app's default mode (`full`, `still`, `values`, `off`); the visitor's choice wins.
  - `menu`: `false` takes the weather menu away (see Menus), so every visitor sees the app's `mode`.

## Element

| Element | Attributes |
| --- | --- |
| `<weather-layer>` | `latitude`, `longitude` (pin the place), `source`, `mode` (`full`, `still`, `values`, `off`; the visitor's choice wins), `hotkey`, `cookie-domain`, `without-menu` |

`<weather-layer>` is a fixed layer at `z-index: -1`; mounted after `<cosmos-sky>` it paints above the sky and below the page and never takes the pointer. When `<cosmos-sky>` offers its slots, the pictures go in there instead (see Picture). It sets `data-covered` on itself while the page keeps its own background (see below), `data-mode` with the mode in force and `data-scheme` after the cosmos text color.

## Place

The place comes, in this order, from the element's `latitude` and `longitude`, from the `latitude` and `longitude` that `window.cosmos.settings` carries beside its `place` label (cosmos publishes them rounded to its `precision`, 0.1 degree by default, and `null` without a place), and from `data-weather`. The library reads them again on every `cosmos:change`. A cosmos release that publishes only the `place` label counts as no cosmos place. Before any request the library rounds it to a 0.1 degree grid cell; the request is `GET <source>/current/<lat>/<lon>.json`, for example `/current/52.5/13.4.json`, and holds no further digit of the place. The cell's latitude runs from `-90.0` to `90.0` (each pole is one cell, `±90.0/0.0`), its longitude from `-180.0` to `179.9`. Without a place nothing is requested or drawn and the condition is `unknown`. The weather domain names the provider that answered in the response header `X-Weather-Provider` (`open-meteo`, `brightsky` or `openweathermap`).

## Modes

| Mode | Effect |
| --- | --- |
| `full` | Animated: at most 10 frames a second while rain or snow falls, at most one for drifting clouds, fog or a glow, none for a clear sky between refreshes (without the slots of cosmos a clear sky with a few percent of cloud still gets one). While the visitor turns the sky it follows `cosmos:view` (see Picture). `prefers-reduced-motion: reduce` turns it into `still`, also when it is switched on later. |
| `still` | One picture per state; it is redrawn only when the state, the cosmos colors or the view of the sky change. |
| `values` | State, properties and events only; no canvas. A page inside a frame always runs `values`. |
| `off` | No request, no drawing; the properties and `data-weather-condition` are removed and the state is `unknown`. |

The library asks the weather domain at most once in 15 minutes per cell while the document is visible and never while it is hidden; a failed request keeps the last state with its old `updated`. Nothing is drawn while the document is hidden.

## State

`window.weather.state` is a frozen object:

| Key | Value |
| --- | --- |
| `condition` | `clear`, `cloudy`, `fog`, `rain`, `snow`, `thunderstorm` or `unknown` |
| `cloud` | Cloud cover, 0 to 1 |
| `rain` | Rain in mm/h |
| `snow` | Snowfall in cm/h |
| `wind` | `{speed, gust}` in m/s, `direction` in degrees the wind comes from (0 north, 90 east) |
| `fog` | 0 to 1, from the visibility: 1 at 200 m and less, 0 at 5 km and more |
| `thunder` | `true` during a thunderstorm |
| `temperature` | °C, or `null` |
| `updated` | ISO instant of the provider's observation, or `null` |
| `cell` | The grid cell, for example `52.5/13.4`, or `null` |
| `provider` | `open-meteo`, `brightsky`, `openweathermap` or `null` |
| `credit` | The provider's credit line, or `null`; a page that draws the weather itself shows it with the two links below and says that the data was adapted |
| `creditUrl` | The page of the provider the credit line links to, or `null` |
| `licence` | The licence of the data, `CC BY 4.0` or `ODbL 1.0`, or `null`. OpenWeather's Enterprise plan, whose data has its own licence, is not supported: the state would name the ODbL for it |
| `licenceUrl` | The address of the licence text, or `null` |

## Properties

Set on `:root` and registered with `@property`, so they transition:

| Property | Value |
| --- | --- |
| `--weather-cloud` | `<number>`, the state's `cloud` |
| `--weather-rain` | `<number>`, mm/h |
| `--weather-snow` | `<number>`, cm/h |
| `--weather-wind-speed` | `<number>`, m/s |
| `--weather-wind-direction` | `<angle>`, for example `250deg`, where the wind comes from |
| `--weather-fog` | `<number>`, 0 to 1 |

`<html>` also carries `data-weather-condition` and `data-weather-mode`. Weather never writes `--design-*`, `--cosmos-*`, `color-scheme` or the `style` attribute of `<html>`.

## Picture

The layer tints clouds, rain, fog and glow from `--cosmos-sky-top`, `--cosmos-sky-bottom` and `--cosmos-stage`; without cosmos it tints from the page's `color-scheme`. Every color it draws is clamped so `--cosmos-text` keeps 4.5:1 against the drawn pixel while `data-cosmos-legible` is `all`, and no drawn pixel lowers the contrast where it is `top`. A change of weather fades over 12 seconds, so the mean luminance never changes by more than 0.1 within a second.

How it is drawn depends on what `<cosmos-sky>` offers:

| `<cosmos-sky>` | Picture |
| --- | --- |
| `slots` holds `air` and `near` | Two canvases as children of `<cosmos-sky>`. `slot="air"` holds the far picture between the stars and the ground: glow, clouds, fog, thin rain and snow. `slot="near"` holds the near one in front of the ground: few, larger drops and flakes and a breath of fog. |
| no `slots` (up to cosmos 0.10), a cosmos in the mode `colors` or `off`, which shows no sky, or no cosmos | One picture in the layer itself, in front of everything cosmos paints. |

With a `view` (`{azimuth, altitude, fov, horizon}` in degrees, `horizon` as a share of the window height, below 0 or above 1 when the visitor looks far down or up) the weather looks where the sky looks: clouds, rain and snow stay at their place in the sky while the visitor turns, zooms or looks up, and the wind drives them in its true direction as seen from there. The library reads `view` again on every `cosmos:view`; outside the explore mode a change of up to half a percent of `fov` (0.3 degrees at 60) draws nothing, so a phone that trembles in the hand costs no picture. Without one it faces the equator like the default view of cosmos: north of the equator east is on the left, south of it on the right.

While `window.cosmos.settings.explore` is true the weather stays with a `view`, thin enough that a bright star at night keeps 4.5:1 against the sky around it; without one it fades to opacity 0 and stops drawing. A `<cosmos-sky>` that comes later, is replaced or is removed takes the pictures along; nothing has to be called.

Both canvases have half the window's width and height, a quarter while only clouds or fog are drawn. When frames take too long the slot pictures drop rain and snow step by step, down to a fifth, and bring them back when frames are quick again. A still picture keeps them all.

## Showing the weather behind an app

As for cosmos, the layer draws only while both `html` and `body` have a transparent background color and no background image; otherwise it keeps the values, sets `data-covered` on itself and says so in its panel. While the visitor explores a sky with slots, the sky lies in front of the page and shows the weather all the same. An app that clears its background later calls `window.weather.refresh()`.

## Menus

- `Alt+Shift+W` (or `hotkey`) opens and closes the weather panel; it does nothing while focus is in `input`, `textarea`, `select` or a contenteditable element. `Esc` closes the panel.
- Any element with `data-weather-open` opens the panel on click.
- `window.weather.open()`, `close()`, `toggle()`, `refresh()`; `window.weather.settings` reads `{mode, open}` and takes `{mode}` (not without a menu, see below); `window.weather.state` reads the state.
- `weather:open`, `weather:close` and `weather:change` fire on `document`; `weather:change` fires when a state value or the mode in force changes, whatever changed it (the panel, `settings`, the `mode` attribute, the cookie), not when a refresh brings the same values and mode, and carries the state as `detail`.
- The panel is a popover built on its first opening: the condition icon, temperature and wind, the four modes as icon buttons, a refresh button and the provider's credit with the licence of the data.

With `without-menu` on the element, or `"menu": false` in `data-weather`, the page has no weather menu: the key and `data-weather-open` do nothing, `open()` and `toggle()` open no panel, and a mode is neither read from the cookie nor written into it, so `window.weather.settings = {mode}` does nothing: a page changes the `mode` attribute of `<weather-layer>` instead, for example `document.querySelector("weather-layer").setAttribute("mode", "still")`. Beside cosmos the switch of the sky then rules the weather as well: in the cosmos modes `colors` and `off` nothing is drawn. A page without cosmos needs a control of its own that sets `mode`, so that a visitor can stop the motion. While weather is drawn, the library then names the source and the licence of the data itself, in one small line at the lower left edge; the line goes with the weather, also while the visitor explores a sky that gives no `view`. The line lies above everything on the page: a page that fixes a bar to the lower edge, such as a cookie notice, sets the bar's height as `--consent-height` on the root element while the bar is open, and the line stands on top of the bar. A page that has a better place, such as its footer, offers an empty element with `data-weather-credit`; the library fills every such element, with or without a menu, and draws no line. OpenWeather also asks for its logo beside the credit; the library ships no logo.

## Privacy

The visitor's mode lives in one cookie `weather` (`mode=<mode>`, `SameSite=Lax`, `Secure` on HTTPS, on `cookieDomain` when given) and holds no place. The library writes nothing into `localStorage`, `sessionStorage` or `indexedDB`, holds no audio code and never asks for the device position.
