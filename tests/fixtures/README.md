# Test fixtures

## Provider answers

[`ansible/roles/web-app-weather/tests/e2e/playwright/fixtures/berlin/`](../../ansible/roles/web-app-weather/tests/e2e/playwright/fixtures/berlin/)
holds one current-weather answer per provider for the cell `52.5/13.4`. It
lives in the role, because the role's Playwright spec answers the page's
Berlin requests with it in a core deploy, where only the role directory is
present; the unit tests read the same files:

| File | Endpoint the role's cache asks |
| --- | --- |
| `berlin/open-meteo.json` | `https://api.open-meteo.com/v1/forecast?latitude=52.5&longitude=13.4&current=temperature_2m,weather_code,cloud_cover,rain,showers,snowfall,wind_speed_10m,wind_direction_10m,wind_gusts_10m,visibility` |
| `berlin/brightsky.json` | `https://api.brightsky.dev/current_weather?lat=52.5&lon=13.4` (default `dwd` units: km/h, mm, °C, m) |
| `berlin/openweathermap.json` | `https://api.openweathermap.org/data/2.5/weather?lat=52.5&lon=13.4&units=metric&appid=<key>` |

**Recorded: `open-meteo.json` and `brightsky.json`.** Both were fetched
unchanged at 2026-12-11T23:55:44Z, one `curl` call with a generic
User-Agent and no key, cookie or other personal data, from the URLs above;
Open-Meteo names 2026-12-11T23:45 as its instant, Bright Sky
2026-12-11T23:30:00+00:00 (Berlin-Tempelhof): an overcast, dry night. Their
credits and licences are in [NOTICE.md](../../NOTICE.md).

**Written from the documentation: `openweathermap.json`.** Its endpoint needs
an API key, so the file follows the response shape OpenWeatherMap documents,
with plausible values for one rainy noon in Berlin (2026-12-09T12:00:00Z).

No test relies on the weather Berlin had when an answer was recorded. A test
that needs a condition builds it: `tests/support/berlin.mjs` derives one
light-rain noon from each answer for the unit tests, and the role's
Playwright spec sets the rain fields on each answer before it routes it. A
recorded answer itself is only checked for mapping to a known condition, a
temperature and the instant its provider names. Until a recorded
OpenWeatherMap answer for the same instant joins the two, the acceptance
criterion "the recorded answer of each of the three providers ... maps to the
same condition" stays open.

## Cosmos sky

`cosmos-sky.json` copies the sky colour stops and stage edges of cosmos
(MIT, see `NOTICE.md`) at the commit it names. The legibility test uses them
to recreate every sky colour cosmos can put behind the layer; weather itself
never computes or holds them.

Its `settings` hold the shapes of `window.cosmos.settings` the place tests
read: `attribute`, `gps`, `gpsFine` (precision `0.01`) and `none` follow the
public coordinates of the cosmos requirement draft named in
`settingsSource` (`latitude` and `longitude` beside the `place` label,
`null` without a place); `release` is today's release, which publishes the
label only. Once cosmos ships the coordinates, `release` takes the shape of
that release.

## Whole picture

`whole-picture.json` holds, for each condition, the SHA-256 of every canvas
call the library made before it knew the slots of cosmos (the state of `main`
on 2026-12-23): two window sizes and two instants each, in the order of
`tests/support/cases.mjs`. `tests/render/whole.test.mjs` compares today's
calls with them, so a page without the slots keeps its picture. A mark for each
ink stands in place of its colour, so another colour changes no digest.
