# 001 - Weather

## User Story

As the operator and designer of Infinito.Nexus, I want the real weather over
the viewer as one calm layer in front of the cosmos sky, delivered as a
standalone-deployable role and as one embeddable library with a readable
state, so that every app, the orchestrator's Harbour and any other page show
and use the same weather without carrying its code or its provider access
twice.

## Decisions (operator-confirmed 2026-12-09; do not re-litigate)

Picked in the Harbour brainstorm (skills requirement 317, 2026-12-09):

1. **Scope**: weather only: clouds, rain, snow, wind, fog and thunderstorm.
   Cosmos stays the single source for everything of the sky itself: sun,
   moon, stars, twilight stages, day and night colors, and the viewer's
   place. Weather holds no astronomy, no time-zone table and no
   geolocation prompt. Rejected: a sun or day and night state in weather,
   which would repeat cosmos.
2. **Repository**: `github.com/kevinveenbirkenbach/weather`, its own
   repository, holding the library and the Infinito.Nexus custom role at
   `ansible/roles/web-app-weather/`, which core pulls like the cosmos and
   horizon roles. The role carries its normal name (core requirement 074);
   no `web-app-cst-` prefix. Rejected: a module inside cosmos, because the
   weather needs a server part and a provider, which cosmos must not get
   ("no network requests").
3. **Form**: one dependency-free ES module, `weather.mjs` served as
   `weather.js`, that defines `<weather-layer>`, keeps `window.weather`,
   fires `weather:*` events and sets `--weather-*` custom properties, so a
   page can draw nothing and still use the values. Rejected: a drawing
   without a public state, because the Harbour needs the wind for sails,
   flags and smoke.
4. **Layer in front of cosmos**: `<weather-layer>` is a fixed layer at
   `z-index: -1`, mounted after `<cosmos-sky>`, so it paints above the sky
   and below the page. It tints clouds, rain and fog from
   `--cosmos-sky-top`, `--cosmos-sky-bottom` and `--cosmos-stage`; without
   cosmos it tints from the page's `color-scheme`. While cosmos is in
   explore mode the layer fades out, so no cloud covers a star the visitor
   picks.
5. **Real weather, selectable provider**: the current conditions come from
   a provider the deployment selects: Open-Meteo, DWD (through Bright Sky)
   or OpenWeatherMap in v1. One adapter per provider maps its answer to
   the one weather state. Rejected: weather derived from machine load,
   random weather, one hard-wired provider.
6. **Fetched and cached on the server**: the role runs an nginx cache in
   front of the selected provider, like the horizon role: the browser asks
   only the deployment's own weather domain, the provider sees the
   server's address and a grid cell, never the visitor. An API key stays
   in the proxy configuration and never reaches a browser. Rejected:
   browsers calling the provider directly (the provider learns the
   visitor's place and address, keys would be public); a container that
   normalizes the answers (one more service for what one adapter function
   per provider does in the library).
7. **Calm by default, configurable**: modes `full` (animated), `still`
   (one static picture), `values` (state and properties only, nothing
   drawn) and `off`. `prefers-reduced-motion: reduce` turns `full` into
   `still`. Nothing flashes: a thunderstorm shows as a slow glow.
   Rejected: lightning flashes, a lively default.
8. **Corporate design**: the layer follows the Infinito.Nexus corporate
   design through the cosmos colors; its six condition icons are
   self-designed stroke icons inlined as SVG paths, like the cosmos icons.
   Weather writes only `--weather-*` properties and `data-weather-*`
   attributes and never touches `--design-*`, `--cosmos-*`, `color-scheme`
   or the `style` attribute of `<html>`.
9. **Timing**: the requirement and the contract are written now; the
   Harbour animates sails, flags and smoke from the wind once the library
   exists (skills requirement 317, decision 17).

Picked 2026-12-09 with the draft: 11 and 12. The rest from 10 on are
proposals the operator may revise:

10. **Licence**: MIT, like cosmos and horizon; `NOTICE.md` names every
    provider's terms and required credit. Rejected: the Infinito.Nexus
    Community License, which limits reuse.
11. **Place**: the library takes the place from, in this order, the
    `latitude` and `longitude` attributes, the `latitude` and `longitude`
    that `window.cosmos.settings` carries beside its `place` label (cosmos
    public coordinates, operator pick 2026-12-09, card e8a950de85591623),
    and the deployment default in `data-weather`. Before any request it
    rounds the place to a 0.1 degree grid cell (about 11 km); only the
    cell leaves the browser, and only to the deployment's weather domain.
    Without a place the state is `unknown` and nothing is requested or
    drawn. Rejected: the exact place, which weather does not need; a place
    stored on the device (§ 25 TDDDG, as horizon decision 3).
12. **Provider by place**: Open-Meteo is the default: no key, one request
    answers every value of the state, worldwide. A cell that lies entirely
    inside Germany is asked from DWD through Bright Sky instead; the role
    decides per cell from a generated list of those cells, built from the
    public-domain Natural Earth border. `WEATHER_PROVIDER` pins one
    provider for every cell. Open-Meteo's keyless endpoint is for
    non-commercial use; a deployment sets `WEATHER_API_KEY` to use the
    commercial endpoint, or pins another provider. Rejected: deciding by
    the visitor's address or language, which says nothing sure about the
    place; a bounding box, which also holds cells of the neighbours.
13. **State**: `condition` (`clear`, `cloudy`, `fog`, `rain`, `snow`,
    `thunderstorm`, `unknown`), `cloud` (0 to 1), `rain` (mm/h), `snow`
    (cm/h), `wind` (`speed` and `gust` in m/s, `direction` in degrees the
    wind comes from), `fog` (0 to 1), `thunder` (true or false),
    `temperature` (°C), `updated` (ISO instant), `cell`, `provider` and
    `credit`. Rejected: a forecast, which no consumer needs yet.
14. **Refresh**: the cache keeps an answer 15 minutes and serves the stale
    one while the provider fails or is being asked; the library asks again
    every 15 minutes while the document is visible and never while it is
    hidden.
15. **Credit**: the standalone page and the settings panel show the
    provider's credit line; `window.weather.state.credit` carries it for
    pages that draw the weather themselves.
16. **Controls**: no floating element. `Alt+Shift+W` opens and closes the
    weather panel, any `[data-weather-open]` element opens it, and
    `window.weather.open()`, `close()`, `toggle()`, `refresh()` and
    `settings` (`{mode}`) work like their cosmos counterparts. The
    visitor's mode lives in one cookie `weather` on the deployment's parent
    domain. Rejected for v1: the weather switches inside the cosmos panel,
    which needs a panel slot in cosmos first (follow-up requirement in
    cosmos).
17. **Rendering**: Canvas2D at device-pixel ratio 1; at most 10 frames a
    second while rain or snow falls, at most one repaint a second for
    drifting clouds and fog, none while the document is hidden; inside a
    frame only `values` runs. A page whose `html` or `body` keeps a
    background is covered, as for cosmos: the layer draws nothing and
    keeps the values.
18. **Legibility**: no drawn weather lowers the contrast of
    `--cosmos-text` against the picture below 4.5:1 while
    `data-cosmos-legible` is `all`; the library clamps the luminance of
    clouds, fog and glow to keep it.
19. **No sound**: the library holds no audio code; the Harbour plays
    weather sounds from the state (317 decision 18), like the music that
    stayed in the orchestrator (cosmos decision 1).
20. **No request log of places**: the cache location writes no access
    log, so no file pairs a visitor's address with a grid cell.
21. **One source, two deliverables**: the role serves a full-screen
    weather page over the cosmos sky at `weather.<DOMAIN_PRIMARY>` with
    condition, temperature, wind and credit, and publishes the same
    library into the CDN tree for every designed app, with `?v=` and the
    content hash on every import (cosmos decision 10).

## Approach

```mermaid
flowchart TD
    subgraph P["🧭 0 · Preparation"]
        P1["📋 Write requirement"] --> P2{"✅ Operator approves, repo created?"}
        P2 -- "✏️ corrections" --> P1
        P2 -- "⚖️ yes" --> P3{"🧾 Provider terms pass the legal check?"}
        P3 -- "🔴 no: drop or replace provider" --> P1
    end
    P3 -- "🟢 yes" --> A1
    subgraph A["🌦️ A · State"]
        A1["🔴 Red unit tests on recorded provider answers"] --> A2["🧩 Adapters, grid cell, state, events, properties"]
        A2 --> A3{"🧪 node --test green?"}
        A3 -- "🔴 no: fix" --> A2
    end
    A3 -- "🟢 yes" --> B1
    subgraph B["🎨 B · Layer"]
        B1["☁️ Clouds, 🌧️ rain, ❄️ snow, 🌫️ fog, 🌩️ glow, 💨 wind drift"] --> B2["🎛️ Modes, panel, cookie, reduced motion"]
        B2 --> B3{"🧪 Contrast, motion and frame-budget tests green?"}
        B3 -- "🔴 no: fix" --> B1
        B3 -- "🟢 yes" --> BF{"💬 Operator feedback on screenshots: six conditions, day and night?"}
        BF -- "✏️ changes" --> B1
    end
    BF -- "👍 fits" --> C1
    subgraph C["🧱 C · Role"]
        C1["🗄️ nginx cache, provider table, key from the vault"] --> C2["📄 Standalone page, CDN publish"]
        C2 --> C3{"🧪 Core role lints green?"}
        C3 -- "🔴 no: fix" --> C1
        C3 -- "🟢 yes" --> C4{"🧪 Queued compose deploy and Playwright green?"}
        C4 -- "🔴 no: fix" --> C1
        C4 -- "🟢 yes" --> CF{"💬 Operator feedback on the deployed page?"}
        CF -- "✏️ changes" --> C1
    end
    CF -- "👍 fits" --> D1["🏁 Review, commit with operator OK, tag, push hand-over"]
    D1 --> E1["🔗 Core injection requirement and ⚓ Harbour wind (skills 317)"]
```

## Acceptance Criteria

### Repository

- [x] `LICENSE` holds the MIT licence; `NOTICE.md` names the terms and the
      required credit of Open-Meteo, DWD with Bright Sky, and
      OpenWeatherMap.
- [ ] `kvb-check-legal` reports no finding for the three providers' terms.
- [x] `ansible/roles/web-app-weather/` is the role: `README.md`,
      `meta/main.yml`, `meta/info.yml`, `meta/services.yml`,
      `meta/domains.yml`, `meta/license.yml`, `vars/main.yml` with
      `application_id: web-app-weather`, `tasks/main.yml`, `templates/`
      and `files/`.
- [x] `docs/requirements/001-weather.md` is this file, and `Embedding.md`,
      linked from the README, documents the load line, the `data-weather`
      keys, the element, the state, the properties, the events and the
      menu hooks.
- [x] No file of the repository computes a sun or moon position, holds a
      star or time-zone table, or calls `navigator.geolocation`
      (`grep` over the library finds none).

### State

- [x] `weather.mjs` loads through `<script type="module">` without any
      import from outside its own directory and defines `<weather-layer>`.
- [x] A script tag that carries `data-weather` (JSON: `source`,
      `latitude`, `longitude`, `cookieDomain`, `hotkey`, `mode`) mounts
      exactly one `<weather-layer>` into `<body>`, after `<cosmos-sky>`
      when that exists, and mounts it again after a page replaces its
      body.
- [ ] The recorded answer of each of the three providers for the same
      instant and place maps to the same `condition`, and to `cloud`,
      `rain`, `snow`, `wind`, `fog`, `thunder` and `temperature` within
      the tolerance the test names per value. Partly done: Open-Meteo and
      Bright Sky answers are recorded (2026-12-11T23:55Z, see
      `tests/fixtures/README.md`); the OpenWeatherMap answer is still
      written from its documentation, because its endpoint needs a key.
- [x] Every weather code a provider documents maps to exactly one
      `condition`; an undocumented code maps to `unknown`.
- [x] 52.5200° N 13.4050° E becomes the cell `52.5/13.4`; the request URL
      holds the cell and no further digit of the place.
- [x] The place comes from the element's attributes first, then from
      `window.cosmos.settings.latitude` and `longitude`, then from
      `data-weather`; without any, no request is sent and `condition` is
      `unknown`.
- [x] `window.weather.state` returns the state of decision 13;
      `weather:change` fires on `document` when a value changes and not
      when a refresh brings the same values.
- [x] `--weather-cloud`, `--weather-rain`, `--weather-snow`,
      `--weather-wind-speed`, `--weather-wind-direction` and
      `--weather-fog` are set on `:root` and registered with `@property`;
      `<html>` carries `data-weather-condition` and `data-weather-mode`.
- [x] After a simulated day of changing weather no property outside
      `--weather-*` and no attribute outside `data-weather-*` changed on
      `<html>`, which carries no `style` attribute from weather.
- [x] With the document visible the library asks at most once in 15
      minutes; with `document.visibilityState` `hidden` it asks never.
- [x] A failed request keeps the last state and marks it with the old
      `updated`; no error reaches the page's console as an uncaught
      rejection.
- [x] `localStorage`, `sessionStorage` and `indexedDB` hold no key written
      by weather; the cookie `weather` holds the mode and no place.

### Layer

- [x] Each of the six conditions draws a picture that differs from
      `clear` (pixel comparison on a fixed state at noon and at night).
- [x] Clouds, rain and snow drift in the direction the wind blows to; a
      wind from the west moves them to the east.
- [x] With rain or snow the canvas repaints at most 10 times a second,
      with only clouds or fog at most once a second, with `clear` not at
      all between refreshes, and never while the document is hidden.
- [x] In no sequence of frames does the mean luminance of the canvas
      change by more than 10 % within one second, a thunderstorm
      included.
- [x] With `prefers-reduced-motion: reduce` the mode `full` draws one
      picture per state and no frame after it.
- [x] Mode `values` and a page inside a frame create no canvas; mode
      `off` also sends no request and removes the properties.
- [x] For every condition at every minute of a day at 0° N 0° E,
      52.5° N 13.4° E and 69.6° N 18.9° E, `--cosmos-text` keeps 4.5:1
      against every drawn pixel while `data-cosmos-legible` is `all`.
- [x] A page whose `body` keeps an opaque background gets no drawing and
      the element carries `data-covered`; the values stay.
- [x] While `window.cosmos.settings.explore` is true the layer's opacity
      is 0.
- [x] `Alt+Shift+W` toggles the panel and `Esc` closes it; the key does
      nothing while focus is in `input`, `textarea`, `select` or a
      contenteditable; `hotkey` replaces it; a click on any
      `[data-weather-open]` element opens it; `window.weather.open()`,
      `close()`, `toggle()`, `refresh()` and `settings` work.
- [x] The panel is a popover built on its first opening; every control is
      an icon button with `title` and `aria-label`, reachable by Tab; it
      shows the provider's credit.
- [x] Choosing a mode writes the cookie `weather` with `SameSite=Lax;
      Secure` on the configured cookie domain, and a page that starts
      with it starts in that mode.
- [x] A page under `default-src 'self'; script-src 'self'; style-src
      'self'; connect-src <weather origin>` shows the weather without a
      CSP violation.
- [x] The library holds no audio code: no `AudioContext`, no `<audio>`
      element, no audio URL.

### Role

- [ ] An inventory group `web-app-weather` with `custom: true` and its
      pinned source makes core's `make roles-pull` place the role; every
      core role lint passes on it.
- [x] `GET https://weather.<DOMAIN_PRIMARY>/current/52.5/13.4.json`
      answers 200 with the provider's JSON and the header
      `X-Weather-Provider`; the second request answers
      `X-Cache-Status: HIT`.
- [x] A path whose latitude or longitude has more than one decimal, or
      lies outside ±90 and ±180, answers 404 without a provider request.
- [x] Without `WEATHER_PROVIDER` the cell `52.5/13.4` (Berlin) answers
      with `X-Weather-Provider: brightsky`, and `48.9/2.3` (Paris),
      `47.6/9.4` (Lake Constance, on the border) and `54.1/7.9`
      (North Sea) answer with `open-meteo`.
- [x] The list of German cells is generated by a tool of the repository
      from the pinned Natural Earth file named in `NOTICE.md`; a cell is
      in it only when its four corners lie inside Germany.
- [ ] `WEATHER_PROVIDER` pins `open-meteo`, `brightsky` or
      `openweathermap` for every cell; an unknown name stops the deploy
      naming it; `openweathermap` without `WEATHER_API_KEY` stops the
      deploy.
- [x] The API key appears in no response header, no response body and no
      URL a browser receives.
- [ ] Provider requests carry the configured User-Agent and no cookie, no
      `Authorization` and no forwarded client address.
- [ ] With the provider unreachable the cache answers the last stored
      answer for the cell.
- [x] A request from an origin outside `WEATHER_CORS_ORIGIN_PATTERN` gets
      403; a client above the rate limit gets 429.
- [ ] No access log line holds a `/current/` path.
- [ ] A deploy publishes the library into
      `lookup('cdn', 'web-app-weather').role.release` with `?v=` and the
      library's content hash on every import;
      `/_infinito/cdn/roles/web-app-weather/latest/js/weather.js` answers
      200 with a JavaScript MIME type on a designed app's vhost.
- [x] The standalone page at `https://weather.<DOMAIN_PRIMARY>/` shows the
      layer over the cosmos sky, the condition icon, temperature, wind
      and the credit line, without a container.

### Integration

- [ ] A core requirement covers the head injection of `weather.js` with
      `data-weather` (`source`, `cookieDomain`) next to the cosmos line
      and the weather origin in `connect-src`; this requirement's
      contract is its input.
- [ ] Skills requirement 317 reads `window.weather.state.wind` for sails,
      flags and smoke and names the weather tag it pins.

### Tests

- **Unit** (`node --test`)
  - [ ] Adapters on recorded answers of the three providers; the code
        tables; an unknown code.
  - [ ] Grid cell rounding at the poles, the date line and negative
        coordinates.
  - [ ] Place order, the missing place, the refresh timer and the hidden
        document.
  - [ ] Contrast over a day for every condition; the luminance step
        limit; the frame budgets.
  - [ ] Hotkey matcher, `data-weather` parsing, cookie codec.
  - [ ] Negative controls: a swapped wind direction, a second decimal in
        the cell, a cloud color outside the clamp and an 11th frame in a
        second each fail their test.
- **Integration**
  - [ ] Core's `make roles-pull` places the role and its lints pass.
  - [ ] A compose deploy answers a cell from the cache, refuses a foreign
        origin and a malformed cell, hides the key and logs no place.
- **E2E**
  - [ ] The role's Playwright spec opens the standalone page with fixed
        states for the six conditions at a fixed noon and night, saves
        the screenshots, and checks the panel, the hotkey, the cookie,
        reduced motion, the framed `values` mode, the covered page and
        the strict CSP.
