import "./env.cjs";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const address = new URL(process.env.APP_BASE_URL);
const role = process.env.WEATHER_ROLE_DIR || fileURLToPath(new URL("../../ansible/roles/web-app-weather/", import.meta.url));
const answers = fileURLToPath(new URL("../../ansible/roles/web-app-weather/tests/e2e/playwright/fixtures/berlin/", import.meta.url));
const support = fileURLToPath(new URL("../support/", import.meta.url));
const cosmos = join(process.env.COSMOS_DIR, "ansible/roles/web-app-cst-cosmos/files");
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json" };
const text = (...parts) => readFileSync(join(...parts), "utf8");
const json = (...parts) => JSON.parse(text(...parts));

const modules = json(role, "files/modules.json");
const german = new Set(json(role, "files/german-cells.json"));
const release = createHash("sha256").update([...modules.map(({ src }) => text(role, "files/javascript", src)), text(role, "files/index.css")].join("\n")).digest("hex").slice(0, 12);
const [, versioned] = text(role, "vars/main.yml").match(/^WEATHER_VERSIONED: (".*")$/m);
const stamped = (body) => body.replace(new RegExp(JSON.parse(versioned), "g"), `$1$2?v=${release}$3`);

const files = new Map([["/index.css", join(role, "files/index.css")], ...modules.map(({ src, dest }) => [`/js/${dest}`, join(role, "files/javascript", src)])]);
const skies = {
  "/": existsSync(cosmos) ? '<script type="module" src="/cosmos/cosmos.js" data-cosmos="{}"></script>' : "",
  "/hills": '<script type="module" src="/support/cosmos-sky.mjs" data-cosmos="{}"></script>',
  "/plain": "",
};
const guests = new Map([
  ...(existsSync(cosmos) ? json(cosmos, "modules.json").map(({ src, dest }) => [`/cosmos/${dest}`, join(cosmos, "javascript", src)]) : []),
  ["/support/cosmos-sky.mjs", join(support, "cosmos-sky.mjs")],
]);

function page(path) {
  const config = path === "/" ? {} : { latitude: 52.52, longitude: 13.405 };
  return text(role, "templates/index.html.j2")
    .replace("{{ WEATHER_STYLESHEET }}", "index.css")
    .replace("{{ WEATHER_PAGE_CONFIG | to_json | e }}", JSON.stringify(config).replaceAll('"', "&#34;"))
    .replace("</head>", `${skies[path]}</head>`);
}

function cell(path) {
  const [, key] = /^\/current\/(-?\d{1,2}\.\d\/-?\d{1,3}\.\d)\.json$/.exec(path) ?? [];
  const provider = german.has(key) ? "brightsky" : "open-meteo";
  return key && { body: text(answers, `${provider}.json`), type: types[".json"], headers: { "X-Weather-Provider": provider } };
}

function reply(path) {
  if (Object.hasOwn(skies, path)) {
    return { body: stamped(page(path)), type: types[".html"] };
  }
  if (files.has(path)) {
    return { body: stamped(text(files.get(path))), type: types[extname(path)] };
  }
  if (guests.has(path)) {
    return { body: text(guests.get(path)), type: types[extname(path)] };
  }
  return cell(path);
}

createServer((request, response) => {
  const found = reply(new URL(request.url, "http://localhost").pathname);
  if (!found) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { "content-type": found.type, "cache-control": "no-store", ...found.headers });
  response.end(found.body);
}).listen(address.port, address.hostname);
