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
   `roles/web-app-weather/`, which core pulls like the cosmos and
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
   picks. Amended (owner 2026-12-23): when `<cosmos-sky>` offers the slots
   `air` and `near`, the weather draws two pictures into them: the far one
   (glow, clouds, fog, thin rain and snow) between the stars and the
   ground, the near one (few, larger drops and flakes, a breath of fog) in
   front of the ground. With the sky's `view` the weather stays at its
   place in the sky while the visitor turns, zooms or looks up, the wind
   drives it in its true direction as seen from there, and explore mode
   keeps it, thin enough that a picked star stays readable. Without slots
   the picture stays as it was, pixel for pixel; without a view it faces
   the equator and fades out in explore mode.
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
    commercial endpoint, or pins another provider. The operator's own
    installations pin `brightsky` (operator pick 2026-12-26, card
    ba7dc29f0cc61df3). Rejected: deciding by
    the visitor's address or language, which says nothing sure about the
    place; a bounding box, which also holds cells of the neighbours.
13. **State**: `condition` (`clear`, `cloudy`, `fog`, `rain`, `snow`,
    `thunderstorm`, `unknown`), `cloud` (0 to 1), `rain` (mm/h), `snow`
    (cm/h), `wind` (`speed` and `gust` in m/s, `direction` in degrees the
    wind comes from), `fog` (0 to 1), `thunder` (true or false),
    `temperature` (°C), `updated` (ISO instant), `cell`, `provider`,
    `credit`, `creditUrl`, `licence` and `licenceUrl`, the names the
    credits of cosmos read. Rejected: a forecast, which no consumer needs
    yet.
14. **Refresh**: the cache keeps an answer 15 minutes and serves the stale
    one while the provider fails or is being asked; the library asks again
    every 15 minutes while the document is visible and never while it is
    hidden.
15. **Credit**: the standalone page and the settings panel show the
    provider's credit line with a link to the licence of the data and say
    that it was adapted, because CC BY 4.0 asks for both;
    `window.weather.state.credit` carries it for pages that draw the
    weather themselves. Without a menu the library fills every element
    with `data-weather-credit`, and where a page offers none it draws
    one small line at the lower left edge while weather is drawn.
16. **Controls**: no floating element. `Alt+Shift+W` opens and closes the
    weather panel, any `[data-weather-open]` element opens it, and
    `window.weather.open()`, `close()`, `toggle()`, `refresh()` and
    `settings` (`{mode}`) work like their cosmos counterparts. The
    visitor's mode lives in one cookie `weather` on the deployment's parent
    domain. Rejected for v1: the weather switches inside the cosmos panel,
    which needs a panel slot in cosmos first (follow-up requirement in
    cosmos).
17. **Rendering**: Canvas2D at device-pixel ratio 1; at most 25 frames a
    second, none while the document is hidden; inside a frame only
    `values` runs. Amended (owner 2026-12-28): clouds and fog glide
    instead of one step a second. Over a sky with slots they are painted
    once a second, one second ahead, and the frames between blend from
    one picture to the next. The clouds follow the direction of the wind;
    their speed grows with it, but stays calm: `v / (1 + v / 20)` for a
    wind of `v` m/s. Rain and snow fall with the true wind. A page whose `html` or `body` keeps a
    background is covered, as for cosmos: the layer draws nothing and
    keeps the values. Amended (owner 2026-12-23): over a sky with slots
    none for a clear sky either, even with a few percent of cloud; only
    while the visitor turns the sky may the weather follow each frame, one
    drawing for each `cosmos:view`; outside the explore mode only for a
    turn of more than half a percent of the field of view (0.3 degrees at
    60), so a trembling hand costs none. In the explore mode the sky lies
    in front of the page, so there a covered page gets its pictures too.
    The two pictures of decision 4 have half the window's width and height,
    a quarter while nothing falls. They make no canvas and no gradient per
    frame, and drop rain and snow step by step while frames take too long.
    A test counts the work, never milliseconds.
18. **Legibility**: no drawn weather lowers the contrast of
    `--cosmos-text` against the picture below 4.5:1 while
    `data-cosmos-legible` is `all`; the library clamps the luminance of
    clouds, fog and glow to keep it.
19. **No sound**: the library holds no audio code; the Harbour plays
    weather sounds from the state (317 decision 18), like the music that
    stayed in the orchestrator (cosmos decision 1).
20. **No request log of places**: the cache location writes no access
    log, so no file pairs a visitor's address with a grid cell. No
    header of an answer names the cache either: it would tell anyone
    which cells somebody asked for lately.
21. **One source, two deliverables**: the role serves a full-screen
    weather page over the cosmos sky at `weather.<DOMAIN_PRIMARY>` with
    condition, temperature, wind and credit, and publishes the same
    library into the CDN tree for every designed app, with `?v=` and the
    content hash on every import (cosmos decision 10).

22. **No OpenWeather Enterprise** (proposal 2026-12-26): a key of that plan
    is not supported. Its data comes under a separate commercial licence, and
    neither the answer nor the key tells the library the plan, so it would
    name the ODbL. Rejected: a licence a deployment types in, a new setting
    for a plan no known installation has.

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
      Checked on 2026-12-28 with the terms pages open: none for Open-Meteo
      and none for DWD with Bright Sky. Waits for: the OpenWeather logo,
      which OpenWeather's FAQ asks for and the library does not show. Its
      guide names no logo, but asks to follow OpenWeather's branding
      requirements; whether a credit of text alone suffices is open
      (`NOTICE.md`).
- [x] The panel and the standalone page link the provider and the licence
      of its data and say that the data was adapted; the state carries
      both addresses and the name of the licence
      (`tests/providers.test.mjs`, `tests/layer/layer.test.mjs`,
      `test-page.js` of the role).
- [x] `roles/web-app-weather/` is the role: `README.md`,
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
- [x] The layer mounted again keeps the `mode` attribute of the one before,
      as a page set it or took it away (`tests/layer/menu.test.mjs`:
      "without a menu the mode a page set on the layer stays when the page
      replaces its body", `tests/e2e/specs/sky-credit.spec.js`).
- [ ] The recorded answer of each of the three providers for the same
      instant and place maps to the same `condition`, and to `cloud`,
      `rain`, `snow`, `wind`, `fog`, `thunder` and `temperature` within
      the tolerance the test names per value. Partly done: Open-Meteo and
      Bright Sky answers are recorded (2026-12-11T23:55Z, see
      `tests/fixtures/README.md`); the OpenWeatherMap answer is still
      written from its documentation, because its endpoint needs a key.
      Waits for: an OpenWeatherMap key and one recorded answer.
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
- [x] `weather:change` also fires, once, when the mode in force changes and
      the values stay, whether `settings`, the `mode` attribute or the switch
      to `off` changed it; the same mode again fires nothing
      (`tests/layer/menu.test.mjs`: "weather:change fires once when the mode
      in force changes, ...").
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
- [x] With rain, snow, clouds or fog the canvas repaints at most 25 times
      a second, with `clear` not at all between refreshes, and never while
      the document is hidden.
- [x] Over a sky with slots the clouds take no step a visitor could see:
      from frame to frame the mix of the two pictures moves on by one
      frame's share, and a picture that leaves is the one that was blended
      in (`tests/render/glide.test.mjs`).
- [x] A stronger wind always moves the clouds faster, in the direction the
      wind blows to, and never faster than 20 m/s would
      (`tests/render/glide.test.mjs`).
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
      the element carries `data-covered`; the values stay. Only the explore
      mode over a sky with slots lifts both, because the sky then lies in
      front of the page.
- [x] While `window.cosmos.settings.explore` is true the layer's opacity
      is 0. Amended (owner 2026-12-23): only without a `view` of the sky;
      with one the weather stays, thin.
- [x] Over a sky that offers the slots, clouds lie behind the ground and
      near rain falls in front of it; a sky that comes later, is replaced
      or is removed takes the pictures along (`tests/layer/sky.test.mjs`,
      `tests/e2e/specs/sky-slots.spec.js`).
- [x] Without the slots every canvas call is the call the library made
      before it knew them (`tests/render/whole.test.mjs`).
- [x] Clouds keep their azimuth and altitude while the visitor turns, zooms
      or looks up, and every place lands where the lens of the released
      cosmos puts it (`tests/render/air.test.mjs`,
      `tests/e2e/specs/sky-view.spec.js`).
- [x] A wind from the west drives the clouds to the left for a visitor who
      faces south, to the right for one who faces north, and rain slants
      with it (`tests/render/air.test.mjs`).
- [x] In explore mode a bright star at night keeps 4.5:1 against the sky
      around it through every weather (`tests/render/legible.test.mjs`).
- [x] `--cosmos-text` keeps 4.5:1 with both pictures over each other
      (`tests/render/legible.test.mjs`,
      `tests/e2e/specs/sky-pictures.spec.js`).
- [x] A frame makes no canvas and no gradient and stays below a counted
      number of drawing calls; a device whose frames take too long gets
      fewer drops (`tests/layer/work.test.mjs`,
      `tests/render/calm.test.mjs`).
- [x] `Alt+Shift+W` toggles the panel and `Esc` closes it; the key does
      nothing while focus is in `input`, `textarea`, `select` or a
      contenteditable; `hotkey` replaces it; a click on any
      `[data-weather-open]` element opens it; `window.weather.open()`,
      `close()`, `toggle()`, `refresh()` and `settings` work.
- [x] With `without-menu` (`"menu": false` in `data-weather`) the key,
      `[data-weather-open]`, `open()` and `toggle()` open no panel, an
      open panel closes, and the cookie `weather` is neither read nor
      written; beside cosmos nothing is drawn while cosmos shows no sky
      (`tests/layer/menu.test.mjs`).
- [x] Without a menu one line names the source and the licence while
      weather is drawn; an element with `data-weather-credit` takes the
      credit in its place (`tests/layer/credit.test.mjs`).
- [x] The line goes while the visitor explores a sky without a valid `view`,
      with or without slots, and returns with the weather
      (`tests/layer/credit.test.mjs`, `tests/e2e/specs/sky-credit.spec.js`).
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
      core role lint passes on it. Waits for: a port band for the weather
      in core. An entry in core's `meta/official_roles.yml` takes the
      place of both keys.
- [x] `GET https://weather.<DOMAIN_PRIMARY>/current/52.5/13.4.json`
      answers 200 with the provider's JSON and the header
      `X-Weather-Provider`; the second request gets the stored answer.
- [x] A path whose latitude or longitude has more than one decimal, or
      lies outside ±90 and ±180, answers 404 without a provider request.
- [x] Without `WEATHER_PROVIDER` the cell `52.5/13.4` (Berlin) answers
      with `X-Weather-Provider: brightsky`, and `48.9/2.3` (Paris),
      `47.6/9.4` (Lake Constance, on the border) and `54.1/7.9`
      (North Sea) answer with `open-meteo`.
- [x] The list of German cells is generated by a tool of the repository
      from the pinned Natural Earth file named in `NOTICE.md`; a cell is
      in it only when its four corners lie inside Germany.
- [x] `WEATHER_PROVIDER` pins `open-meteo`, `brightsky` or
      `openweathermap` for every cell; an unknown name stops the deploy
      naming it; `openweathermap` without `WEATHER_API_KEY` stops the
      deploy (`tests/e2e/cache/promises/provider.spec.mjs`).
- [x] The API key appears in no response header, no response body and no
      URL a browser receives.
- [x] Provider requests carry the configured User-Agent and no cookie, no
      `Authorization` and no forwarded client address
      (`tests/e2e/cache/promises/silence.spec.mjs`).
- [x] With the provider unreachable the cache answers the last stored
      answer for the cell (`tests/e2e/cache/promises/stale.spec.mjs`).
- [ ] An answer older than 3 hours changes the status of no later answer:
      a refused miss, a failing provider and many requests at once get
      what they get for a cell nobody asked for, and many at once ask the
      provider once
      (`tests/e2e/cache/promises/stale.spec.mjs`, job `cache` of `ci.yml`).
- [ ] The verify run of core deploys the role. This repository has no
      workflow for it yet: it waits for a core release whose verify workflow
      finds its images when a repository other than core calls it; v18.1.0
      looks for them below the name of the caller and stops before the deploy.
- [x] A request from an origin outside `WEATHER_CORS_ORIGIN_PATTERN` gets
      403; a client above the rate limit gets 429.
- [ ] No access log line holds a `/current/` path. Partly done: over
      HTTPS `tests/e2e/cache/promises/log.spec.mjs` proves it against the
      role rendered into the web server of core 18.1.0, whose redirect
      server on port 80 writes no access log. Waits for: a visit over
      plain HTTP in that spec.
- [ ] A deploy publishes the library into
      `lookup('cdn', 'web-app-weather').role.release` with `?v=` and the
      library's content hash on every import;
      `/_infinito/cdn/roles/web-app-weather/latest/js/weather.js` answers
      200 with a JavaScript MIME type on a designed app's vhost. Waits
      for: a deploy with core.
- [x] The standalone page at `https://weather.<DOMAIN_PRIMARY>/` shows the
      layer over the cosmos sky, the condition icon, temperature, wind
      and the credit line, without a container.

### Integration

- [ ] A core requirement covers the head injection of `weather.js` with
      `data-weather` (`source`, `cookieDomain`) next to the cosmos line
      and the weather origin in `connect-src`; this requirement's
      contract is its input. Waits for: core.
- [ ] Skills requirement 317 reads `window.weather.state.wind` for sails,
      flags and smoke and names the weather tag it pins. Waits for: the
      skills repository.

### Tests

- **Unit** (`node --test`)
  - [ ] Adapters on recorded answers of the three providers; the code
        tables; an unknown code. Waits for: the recorded OpenWeatherMap
        answer; the rest is done in `tests/providers.test.mjs`.
  - [x] Grid cell rounding at the poles, the date line and negative
        coordinates (`tests/place.test.mjs`: "cells round at the poles to
        one cell per pole", "cells wrap at the date line into -180 to
        179.9", "negative coordinates round to the nearest cell without a
        negative zero").
  - [x] Place order, the missing place, the refresh timer and the hidden
        document (`tests/state.test.mjs`: "the place comes from the
        element's attributes, ...", "without any place no request is sent
        and the condition is unknown", "with the document visible the
        library asks at most once in 15 minutes; with the document hidden
        it asks never").
  - [x] Contrast over a day for every condition; the luminance step
        limit; the frame budgets (`tests/render/scene.test.mjs`,
        `tests/render/legible.test.mjs`, `tests/layer/layer.test.mjs`,
        `tests/layer/sky.test.mjs`).
  - [x] Hotkey matcher, `data-weather` parsing, cookie codec
        (`tests/codec.test.mjs`).
  - [x] Negative controls: a swapped wind direction, a second decimal in
        the cell, a cloud color outside the clamp and an 11th frame in a
        second each fail their test (the tests named "negative control" in
        `tests/render/scene.test.mjs`, `tests/place.test.mjs` and
        `tests/layer/layer.test.mjs`).
- **Integration**
  - [ ] Core's `make roles-pull` places the role and its lints pass.
        Waits for: core.
  - [ ] A compose deploy answers a cell from the cache, refuses a foreign
        origin and a malformed cell, hides the key and logs no place.
        Waits for: a deploy with core.
- **Cache server** (proposal 2026-12-24, CI job `cache` on every pull
  request: core's own templates and plugins render the role beside a pinned
  checkout of core, the image core builds its web server from runs the
  result, and one invented TLS server plays the three providers, counts their
  requests and keeps the headers; the network of the run has no way out, so
  no real provider can be asked)
  - [x] The second request for a cell asks no provider and gets the same
        answer with the same headers but for the clock's, and many
        requests at once for a cold cell ask the provider once
        (`tests/e2e/cache/promises/cell.spec.mjs`).
  - [x] A provider request carries the configured User-Agent and none of the
        cookie, referrer, `Authorization` and client address the visitor's
        request brought (`tests/e2e/cache/promises/silence.spec.mjs`).
  - [x] While the provider is down the last stored answer comes back with
        the provider's old instant, which the library shows as `updated`
        (`tests/e2e/cache/promises/stale.spec.mjs`).
  - [x] No line of the access or error log holds the `/current/` path of an
        HTTPS request to the weather domain, whatever the answer: hit, miss,
        refusal or malformed cell; that includes a request on another site's
        connection and the icon a browser asks for on an error page
        (`tests/e2e/cache/promises/log.spec.mjs`).
  - [x] A foreign, a look-alike and a `null` origin get 403 without a CORS
        grant, an own origin gets the grant
        (`tests/e2e/cache/promises/origin.spec.mjs`).
  - [x] Each of the three names in `WEATHER_PROVIDER` sends every cell to that
        provider; an unknown name and `openweathermap` without a key stop the
        rendering and say why; the key stands in no answer, no log line and no
        error page (`tests/e2e/cache/promises/provider.spec.mjs`).
  - [x] A malformed cell answers 404 and reaches no provider; a path with a
        `..` segment answers 400, by the rule core applies to every site, and
        reaches no provider either
        (`tests/e2e/cache/promises/malformed.spec.mjs`).
  - [x] The nine tests of `test-cache.js` that skip without a cache server
        run against this one: seven with the provider chosen by place, "a
        provider's answer other than 200 ..." with Bright Sky pinned and "the
        API key reaches no browser ..." with a key.
- **E2E**
  - [x] The role's Playwright spec opens the standalone page with fixed
        states for the six conditions at a fixed noon and night, saves
        the screenshots, and checks the panel, the hotkey, the cookie,
        reduced motion, the framed `values` mode, the covered page and
        the strict CSP (CI job `e2e` on
        every pull request: `test-page.js`, `test-panel.js` and
        `test-modes.js` of `tests/e2e/playwright` in the role).
