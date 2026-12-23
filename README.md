# Weather

The real weather over your visitors as one calm layer in front of the [cosmos](https://github.com/kevinveenbirkenbach/cosmos) sky: clouds, rain, snow, fog, a thunderstorm glow and the wind, in one dependency-free ES module with a readable state.

## Features

- **Real weather**: the current conditions of the visitor's 0.1 degree grid cell (about 11 km), from Open-Meteo, DWD through Bright Sky or OpenWeatherMap, mapped to one state.
- **Private**: the browser asks only the deployment's own weather domain and sends only the grid cell; providers never see the visitor, keys never reach a browser.
- **Readable state**: `window.weather.state`, `weather:*` events, `--weather-*` custom properties and `data-weather-*` marks on `<html>`, so a page can draw nothing and still use the wind.
- **Calm**: modes `full`, `still`, `values` and `off`; reduced motion turns `full` into `still`; nothing flashes, a thunderstorm is a slow glow; at most 10 frames a second for rain and snow, one for clouds and fog, none for a clear sky.
- **Legible**: clouds, fog and glow are clamped so `--cosmos-text` keeps 4.5:1 against every pixel the layer draws.
- **Polite**: a page with its own background keeps it, frames get the values only, the visitor's mode is remembered in one cookie.

## Quick start

```html
<script type="module" src="/_infinito/cdn/roles/web-app-weather/latest/js/weather.js"
        data-weather='{"source": "https://weather.example.org", "cookieDomain": "example.org"}'></script>
```

`Alt+Shift+W` opens the weather panel. Keys, attributes, the state, properties, events and menu hooks: [Embedding.md](./Embedding.md).

## Infinito.Nexus

`ansible/roles/web-app-weather/` becomes the custom role that serves the standalone weather page, runs the cache in front of the selected provider and publishes the library on the CDN for every designed app. Core pins it in its `meta/custom_roles.yml` to a release tag and that tag's commit, like the cosmos and horizon roles.

## Development

- [javascript/](./ansible/roles/web-app-weather/files/javascript/) holds the library: the entry *weather.mjs*, served as *weather.js*, and the sibling modules it imports; *providers/* holds one adapter per provider, *ui/* the element's panel, keys, cookie, styles and DOM helpers, *render/* the Canvas2D drawing as pure functions from the state to draw commands, with one painter per weather layer in *render/painters/*.
- [role](./ansible/roles/web-app-weather/README.md) holds the cache in front of the providers, the standalone page and the CDN publish.
- CI runs the role's [Playwright specs](./ansible/roles/web-app-weather/tests/e2e/playwright/) in Chromium against the page that [tests/e2e/](./tests/e2e/) serves with the role's *?v=* stamps, recorded provider answers and stand-ins for the Infinito.Nexus helpers; no provider is asked. The tests of the cell cache skip there, each with its reason, and run in a core deploy. The run's screenshots are the *playwright* artifact.
- To run them here: `git clone --branch v0.10.0 https://github.com/kevinveenbirkenbach/cosmos tests/e2e/build/cosmos`, then in *tests/e2e* `npm ci`, `npx playwright install chromium`, `node stage.mjs` and `npx playwright test --config playwright.config.cjs`. *COSMOS_DIR* names another cosmos folder, *CHROMIUM_PATH* another browser.
- `node tools/cells.mjs [local copy]` regenerates the role's list of German cells from the pinned Natural Earth file named in [NOTICE.md](./NOTICE.md); `node tools/cells.mjs --fetch <path>` downloads that file and checks its SHA-256.
- `node --test "tests/**/*.test.mjs"` runs the [unit tests](./tests/); [tests/fixtures/](./tests/fixtures/) says where their provider answers come from. With `WEATHER_NATURAL_EARTH=<path>` naming the pinned file they also regenerate the German cells and compare them with the committed list; with `CI` set, that comparison fails instead of skipping when the variable is missing. [ci.yml](./.github/workflows/ci.yml) fetches the file first and names it.
- [docs/requirements/](./docs/requirements/) holds the requirements.

## License

[MIT](./LICENSE); providers and adapted code: [NOTICE.md](./NOTICE.md).
