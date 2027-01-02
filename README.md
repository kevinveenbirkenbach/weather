# Weather

The real weather over your visitors, drawn calmly into the [cosmos](https://github.com/kevinveenbirkenbach/cosmos) sky: clouds, rain, snow, fog, a thunderstorm glow and the wind, in one dependency-free ES module with a readable state.

## Features

- **Real weather**: the current conditions of the visitor's 0.1 degree grid cell (about 11 km), from Open-Meteo, DWD through Bright Sky or OpenWeatherMap, mapped to one state.
- **Private**: the browser asks only the deployment's own weather domain and sends only the grid cell; providers never see the visitor, keys never reach a browser.
- **Readable state**: `window.weather.state`, `weather:*` events, `--weather-*` custom properties and `data-weather-*` marks on `<html>`, so a page can draw nothing and still use the wind.
- **In the sky**: with a cosmos that offers its slots, clouds lie behind the hills and near rain falls in front of them; the weather looks where the sky looks, and the wind blows in its true direction. With an older cosmos, or without one, it is one layer in front of the page's sky.
- **Calm**: modes `full`, `still`, `values` and `off`; reduced motion turns `full` into `still`; nothing flashes, a thunderstorm is a slow glow; at most 25 frames a second, so clouds glide, none for a clear sky; a stronger wind moves the clouds faster, but never hastily; over a sky with slots a slow device gets fewer frames and drops.
- **Legible**: clouds, fog and glow are clamped so `--cosmos-text` keeps 4.5:1 against every pixel the layer draws.
- **Polite**: a page with its own background keeps it, frames get the values only, the visitor's mode is remembered in one cookie.

## Quick start

```html
<script type="module" src="/_infinito/cdn/roles/web-app-weather/latest/js/weather.js"
        data-weather='{"source": "https://weather.example.org", "cookieDomain": "example.org"}'></script>
```

`Alt+Shift+W` opens the weather panel. Keys, attributes, the state, properties, events and menu hooks: [Embedding.md](./Embedding.md).

## Infinito.Nexus

`roles/web-app-weather/` becomes the custom role that serves the standalone weather page, runs the cache in front of the selected provider and publishes the library on the CDN for every designed app. Once core lists it in its `meta/official_roles.yml`, it is pinned there to a release tag and that tag's commit, like the role of cosmos.

## Development

- [javascript/](./roles/web-app-weather/files/javascript/) holds the library: the entry *weather.mjs*, served as *weather.js*, and the sibling modules it imports; *providers/* holds one adapter per provider, *ui/* the element's panel, keys, cookie, styles and DOM helpers, *render/* the Canvas2D drawing: *render/painters/* paint the one picture of a page without slots, *render/air/* the far and the near picture in the sky; *sky/* finds the slots and the view of cosmos and holds the canvases.
- [role](./roles/web-app-weather/README.md) holds the cache in front of the providers, the standalone page and the CDN publish.
- CI runs the role's [Playwright specs](./roles/web-app-weather/tests/e2e/playwright/) in Chromium against the page that [tests/e2e/](./tests/e2e/) serves with the role's *?v=* stamps, recorded provider answers and stand-ins for the Infinito.Nexus helpers; no provider is asked. The tests of the cell cache skip there, each with its reason, and run in the job *cache* below. The [sky specs](./tests/e2e/specs/) run the library over the released cosmos and over [a stand-in with hills](./tests/support/cosmos-sky.mjs) that offers the slots and the view. The run's screenshots are the *playwright* artifact.
- To run them here: `git clone --branch v0.10.0 https://github.com/kevinveenbirkenbach/cosmos tests/e2e/build/cosmos`, then in *tests/e2e* `npm ci`, `npx playwright install chromium`, `node stage.mjs` and `npx playwright test --config playwright.config.cjs`. *COSMOS_DIR* names another cosmos folder, *CHROMIUM_PATH* another browser. With `node serve.mjs` running, `node measure.mjs <out.json> </ or /hills>` prints the drawing time of each condition on a phone-sized page with a processor slowed down 4 times, and `node pictures.mjs <folder> </ or /hills>` saves the pictures of all conditions; *WEATHER_ROLE_DIR* serves another copy of the role to compare with.
- The CI job *cache* proves the cache in front of the providers: *tests/e2e/cache/* renders the role with the templates and plugins of a pinned core, runs the result in the image core builds its web server from, next to one invented TLS server that plays the three providers, and runs its *promises/* and the role's cell cache tests against them. The containers have no way out of their network. One core file is replaced: *roles/svc-stack/tasks/consumer.yml*, which would deploy the whole stack, by [render/consumer.yml](./tests/e2e/cache/render/consumer.yml).
- To run it here you need Docker on Linux with IPv6 (core's web server listens on it), Node 24, Python 3.12 or later, the `openssl` command and Google Chrome: check out *infinito-nexus/core* ([Business Source License 1.1](https://github.com/infinito-nexus/core/blob/v18.1.0/LICENSE.md)) at the commit that [ci.yml](./.github/workflows/ci.yml) names into *tests/e2e/build/core*, then run the job's steps as they stand there, in *tests/e2e*. `docker compose --file cache/compose.yml down` stops the servers.
- `node tools/cells.mjs [local copy]` regenerates the role's list of German cells from the pinned Natural Earth file named in [NOTICE.md](./NOTICE.md); `node tools/cells.mjs --fetch <path>` downloads that file and checks its SHA-256.
- `node --test "tests/*.test.mjs" "tests/{layer,render}/*.test.mjs"` runs the [unit tests](./tests/); [tests/fixtures/](./tests/fixtures/) says where their provider answers come from. With `WEATHER_NATURAL_EARTH=<path>` naming the pinned file they also regenerate the German cells and compare them with the committed list; with `CI` set, that comparison fails instead of skipping when the variable is missing. [ci.yml](./.github/workflows/ci.yml) fetches the file first and names it.
- [docs/requirements/](./docs/requirements/) holds the requirements.

## License

[MIT](./LICENSE); providers and adapted code: [NOTICE.md](./NOTICE.md).
