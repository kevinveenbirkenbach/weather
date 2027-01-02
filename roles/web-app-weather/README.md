# Weather

## Description

[Weather](https://github.com/kevinveenbirkenbach/weather) is the real weather over the viewer as one calm layer in front of the cosmos sky: clouds, rain, snow, fog, a thunderstorm glow and the wind, drawn by the dependency-free `<weather-layer>` element of one native ES module with a readable state.

## Overview

This custom role runs no container. It adds the vhost `weather.<primary domain>` to the front proxy, which serves the standalone weather page and answers `/current/<lat>/<lon>.json` for a 0.1 degree grid cell from the front proxy's shared cache in front of the selected weather provider. It publishes the same library on the shared CDN, from where every designed app loads it same-origin.
The contract for apps and pages that embed the library is [Embedding.md](https://github.com/kevinveenbirkenbach/weather/blob/main/Embedding.md).

## Features

- **One cell, one answer:** `/current/52.5/13.4.json` returns the provider's JSON with `X-Weather-Provider` naming it; the cache keeps each answer 15 minutes. The first request after that asks the provider again and waits for its answer; a request for the same cell arriving meanwhile gets the stored answer. When the provider fails or the miss is refused behind the cache, the stored answer is served, for at most 3 hours after it was fetched. After that the cell gets a new place in the cache, so the role answers as if nobody had ever asked for it, also while the old answer still lies there. No header says whether an answer came from the cache. The status and the speed of an answer can still hint that somebody asked for this cell in the last 3 hours, but never who.
- **Strict path:** a latitude or longitude with more than one decimal, outside ±90 or ±180, a second spelling of one place (`-0.0`, `180.0`, a longitude other than `0.0` at a pole, a trailing newline), or any other path below `/current/` answers 404 before any provider request.
- **Provider by place:** without `WEATHER_PROVIDER` a cell that lies entirely inside Germany, untouched by its border, goes to DWD through Bright Sky and every other cell to Open-Meteo; the list of German cells is generated from the public-domain Natural Earth border by `tools/cells.mjs` of the repository. `WEATHER_PROVIDER` pins `open-meteo`, `brightsky` or `openweathermap` for every cell; an unknown name, or `openweathermap` without `WEATHER_API_KEY`, stops the deploy with a message naming the cause.
- **Private:** providers see the server and a grid cell only; their requests carry `WEATHER_USER_AGENT` and no cookie, authorization, referrer or forwarded client address. `WEATHER_API_KEY` lives in the front proxy's configuration only.
- **Inert answers:** provider bytes reach a browser only in a whole `200` answer (a `Range` request gets the whole answer, `HEAD` the headers), as `application/json` with `X-Content-Type-Options: nosniff` and `Content-Security-Policy: default-src 'none'; sandbox`, and with no other header of the provider. Without a stored answer every other provider status, redirect or error body becomes the role's own `502` with its own JSON body, or `429` when the miss is refused behind the cache or the provider answers 429.
- **No place in a log over HTTPS:** a request below `/current/` gets no access line, whatever its answer is, and the vhost logs errors only at `emerg` level, so no log line of the weather vhost pairs a client address with a cell. The answers tell the browser to send no referrer, and `/favicon.ico`, which a browser that shows an answer asks for, gets no access line either. Every other request, the standalone page included, gets the access line that each site of the deployment writes, so an attack on this address is seen; the line stays the same when the front proxy runs in debug mode. Its fields come from Infinito.Nexus Core 18.1.0 or newer; on an older core the role stops before it writes a file.
- **Own origins only:** a request whose `Origin` matches `WEATHER_CORS_ORIGIN_PATTERN` gets the CORS grant with `X-Weather-Provider` exposed, cross-site or not; a foreign origin gets 403; a request without `Origin` is answered unless the browser marks it `Sec-Fetch-Site: cross-site`, as an image or script tag on a foreign page does.
- **Bounded provider use:** a client is one IPv4 address or one IPv6 /56. Above `WEATHER_RATE` requests a minute and a burst of `WEATHER_BURST` a client gets 429 in front of the cache, so cache hits cost no provider request. Every miss passes a loopback hop of the same front proxy on its registered local port (`services.weather.ports.local.weather`). The hop first allows each client `WEATHER_MISS_RATE` misses a minute with a burst of `WEATHER_MISS_BURST`, keyed by a header the front proxy sets itself, then each provider `WEATHER_QUOTAS` requests a minute. A refused miss answers the cell's stored answer, or 429 when there is none, and cached cells keep answering. With the defaults one client can take 2 of Open-Meteo's 6 requests a minute, a third, after a first burst of 3; three or more clients at their full share, or whoever holds many addresses, can still exhaust the quota, and then every new cell waits. A request that reaches the hop without that header comes from a local process; it has no client share and only the provider quota limits it.
- **Versioned library:** every import of the published library carries `?v=` and the content hash of the whole library, so a cached old module never meets a new one.
- **Standalone page:** the page shows the layer over the cosmos sky, the condition icon, temperature, wind and the provider's credit line, and asks only its own origin.

## Inventory

The role keeps its normal name as a custom role: a host joins the inventory group `web-app-weather`, and `make roles-pull` of core places it under `roles/web-app-weather` at the tag of this inventory pin. Once core lists the role in `meta/official_roles.yml`, that entry holds the pin and both keys below have to go: on a listed name they stop the pull. A tag of the [releases](https://github.com/kevinveenbirkenbach/weather/tags) replaces `<release tag>`.

```yaml
applications:
  web-app-weather:
    custom: true
    source:
      url: https://github.com/kevinveenbirkenbach/weather.git
      version: <release tag>
      path: roles/web-app-weather
```

Up to release `v0.1.1` the role lay at `ansible/roles/web-app-weather`; an inventory that pins one of those tags keeps that `path` until it pins a newer one.

The settings live in `meta/services.yml` below `services.weather`; an inventory changes them there, below `applications.web-app-weather`. `defaults/main.yml` only maps each one to the variable the templates read and says what it means. The key comes from the vault, never as a literal.

## Configuration

| Variable | Setting | Default |
| --- | --- | --- |
| `WEATHER_PROVIDER` | `provider` | empty: Bright Sky for German cells, Open-Meteo for every other cell |
| `WEATHER_API_KEY` | `applications.web-app-weather.secrets.credentials.provider_api_key` | empty; required by `openweathermap` (a key of OpenWeather's Enterprise plan is not supported), switches Open-Meteo to its commercial endpoint |
| `WEATHER_USER_AGENT` | `user_agent` | names the cache, its repository and the primary domain |
| `WEATHER_CORS_ORIGIN_PATTERN` | `origin_pattern` | `https://` plus the primary domain or one of its subdomains |
| `WEATHER_UPSTREAM_CA` | `upstream_ca` | the front proxy image's public CA bundle |
| `WEATHER_RATE` | `limits.client.rate` | 30 requests a minute |
| `WEATHER_BURST` | `limits.client.burst` | 20 requests |
| `WEATHER_MISS_RATE` | `limits.miss.rate` | 2 cache misses a minute per client |
| `WEATHER_MISS_BURST` | `limits.miss.burst` | 2 cache misses |
| `WEATHER_QUOTAS` | `quotas` | provider requests a minute per provider and front proxy instance, cache misses only: 6 for `open-meteo` and `brightsky`, 20 for `openweathermap`, below each documented free quota |
| `WEATHER_LATITUDE`, `WEATHER_LONGITUDE` | `place.latitude`, `place.longitude` | empty; the standalone page's default place |

Open-Meteo's keyless endpoint is for non-commercial use; a commercial deployment sets `WEATHER_API_KEY` or pins another provider. OpenWeather asks for its logo beside the credit line. The role and the library show none, and a deployment that pins it can add the logo on its own pages only, not to the panel or the standalone page, see [NOTICE.md](https://github.com/kevinveenbirkenbach/weather/blob/main/NOTICE.md). The shared cache evicts a cell nobody asked for during 14 days, the inactive limit of the front proxy's cache zone. With the design service on, core loads the cosmos sky into the standalone page; the weather draws into its slots, or in front of it when that cosmos has none.

## Limits

- The quota is counted per front proxy instance: N proxy nodes ask a provider up to N times `WEATHER_QUOTAS`, so a deployment with several nodes divides the quota by their number.
- Capacity: 6 requests a minute keep about 90 Open-Meteo cells fresh per 15 minutes; beyond that, cells in use go stale or answer 429. A provider slower than the cache lock's 5 seconds lets each request waiting for the same new cell ask once more, each charged to the quota.
- The miss path listens on `127.0.0.1` at the registered local port. Under compose the front proxy shares the host's network: every host process can reach the hop and spend the quota, and it gets no client data; the hop drops the provider's `Location`, `Content-Location` and `Link`, so the key reaches it only if a provider echoes its own request URL in a body. A process outside the platform's port registry that holds the port keeps the front proxy from starting, with every vhost. A unix socket would need no port, but its file survives a killed container and would then stop the proxy from starting, so the role stays on the port. Core needs a `PORT_BANDS.local.weather` band holding 8601 for it, outside every other local band; until core has it, core's port lint fails on the role.
- A stale answer is served for at most 3 hours after it was fetched. The first visitor of an expired cell waits for the provider and gets its answer; a second request for that cell during that wait gets the stored answer, or waits for the same answer when the stored one is older than 3 hours. After 3 hours a failing provider gives 502 for that cell.
- The front proxy keeps in 1 MB of memory which cells got an answer within the last 3 hours, without a client. A restart empties it: then every cell is fetched anew, and until its provider answers it has no stored answer.
- Onion visitors arrive from the local Tor daemon and visitors behind a load balancer or CDN from its address, so each such group shares one client key, for the client limit and the miss share alike.
- The cache key carries no version: the role was never deployed, so no cached answer without the fetch stamp exists.
- Onion origins and origins on other domains of the deployment do not match the default `WEATHER_CORS_ORIGIN_PATTERN` and get 403.
- The vhost logs errors only at `emerg` level, so a failing provider, a refused key or a missing file of the page leaves no trace in the front proxy's log; the old instant of a stored answer is the only sign. This is deliberate: no log line pairs a client with a place.

## Further resources

- [Weather repository](https://github.com/kevinveenbirkenbach/weather), licensed under the [MIT License](https://github.com/kevinveenbirkenbach/weather/blob/main/LICENSE)
- [Provider terms, credits and third-party data](https://github.com/kevinveenbirkenbach/weather/blob/main/NOTICE.md)
