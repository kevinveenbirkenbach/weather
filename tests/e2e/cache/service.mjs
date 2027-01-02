import { readFileSync } from "node:fs";
import { createServer as control } from "node:http";
import { createServer as serve } from "node:https";

const answer = (name) => JSON.parse(readFileSync(new URL(`answers/${name}.json`, import.meta.url), "utf8"));
const SERVICES = {
  "api.open-meteo.com": { path: "/v1/forecast", latitude: "latitude", longitude: "longitude", body: answer("open-meteo") },
  "customer-api.open-meteo.com": { path: "/v1/forecast", latitude: "latitude", longitude: "longitude", key: "apikey", body: answer("open-meteo") },
  "api.brightsky.dev": { path: "/current_weather", latitude: "lat", longitude: "lon", nearStation: (latitude, longitude) => latitude > 47 && latitude < 55.1 && longitude > 5.8 && longitude < 15.1, body: answer("brightsky") },
  "api.openweathermap.org": { path: "/data/2.5/weather", latitude: "lat", longitude: "lon", key: "appid", body: answer("openweathermap") },
};
const requests = [];
const orders = new Map();
const held = new Map();

const json = (response, status, body, headers = {}) => response.writeHead(status, { "content-type": "application/json", ...headers }).end(JSON.stringify(body));

function reply(order, { request, response, service, count }) {
  const own = `https://${request.headers.host}${request.url}`;
  const replies = {
    answer: () => json(response, 200, { ...service.body, answer: count }, { "set-cookie": "visitor=1", link: `<${own}>`, "x-echo": own }),
    cut: () => request.socket.destroy(),
    fail: () => json(response, 503, { error: own }),
    limit: () => json(response, 429, { error: own }),
    refuse: () => json(response, 401, { cod: 401, message: own }),
    redirect: () => json(response, 302, { moved: own }, { location: own }),
  };
  replies[order]();
}

serve({ key: readFileSync("/tls/service.key"), cert: readFileSync("/tls/service.crt") }, (request, response) => {
  const service = SERVICES[request.headers.host];
  const url = new URL(request.url, "https://service.invalid");
  const cell = service && `${url.searchParams.get(service.latitude)}/${url.searchParams.get(service.longitude)}`;
  requests.push({ host: request.headers.host, path: url.pathname, query: Object.fromEntries(url.searchParams), headers: request.headers, cell });
  if (!service || url.pathname !== service.path || (service.key && !url.searchParams.get(service.key))) {
    json(response, 404, { error: "no such service" });
    return;
  }
  if (service.nearStation && !service.nearStation(...cell.split("/").map(Number))) {
    json(response, 404, { title: "no station near" });
    return;
  }
  const visit = { request, response, service, count: requests.length };
  const order = orders.get(cell) ?? "answer";
  if (order === "hold") {
    held.set(cell, [...(held.get(cell) ?? []), visit]);
  } else {
    reply(order, visit);
  }
}).listen(443);

control(async (request, response) => {
  const url = new URL(request.url, "http://control.invalid");
  const cell = url.searchParams.get("cell");
  if (request.method === "PUT") {
    orders.set(cell, url.searchParams.get("order"));
    for (const visit of held.get(cell) ?? []) {
      reply(orders.get(cell), visit);
    }
    held.delete(cell);
  }
  json(response, 200, requests.filter((entry) => !cell || entry.cell === cell));
}).listen(8080);
